// The two R2 buckets the app expects, without R2 (which needs a payment card): what's written goes to D1 in pieces, and the
// library this repo ships is read from static files (free/build.mjs puts them at /_library/). Only the calls src/ makes are here.

export interface Shipped { size: number; etag: string; sha256: string }

const CHUNK = 900_000; // a D1 row holds 2 MB at most
const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS free_blobs (bucket TEXT, key TEXT, size INTEGER, etag TEXT, version TEXT, uploaded INTEGER, content_type TEXT, sha256 TEXT, PRIMARY KEY (bucket, key))",
  "CREATE TABLE IF NOT EXISTS free_parts (bucket TEXT, key TEXT, version TEXT, n INTEGER, data BLOB, PRIMARY KEY (bucket, key, version, n))",
];
export const storeSchema = (db: D1Database) => db.batch(SCHEMA.map((sql) => db.prepare(sql)));

interface Head { size: number; etag: string; version: string; uploaded: number; content_type: string | null; sha256: string }
const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const unhex = (text: string) => new Uint8Array((text.match(/../g) ?? []).map((pair) => parseInt(pair, 16))).buffer;

export function store(db: D1Database, bucket: string, shipped?: { assets: Fetcher; files: Record<string, Shipped> }): R2Bucket {
  async function find(key: string): Promise<{ head: Head; own: boolean } | null> {
    const row = await db.prepare("SELECT size, etag, version, uploaded, content_type, sha256 FROM free_blobs WHERE bucket = ? AND key = ?").bind(bucket, key).first<Head>();
    if (row) return { head: row, own: true };
    const file = shipped?.files[key];
    return file ? { head: { size: file.size, etag: file.etag, version: file.etag, uploaded: 0, content_type: null, sha256: file.sha256 }, own: false } : null;
  }

  async function bytes(key: string, head: Head, own: boolean): Promise<Uint8Array> {
    if (!own) {
      const path = key.split("/").map(encodeURIComponent).join("/");
      const response = await shipped!.assets.fetch(`https://assets.local/_library/${path}`);
      if (!response.ok) throw new Error(`The library file ${key} is missing from this deploy.`);
      return new Uint8Array(await response.arrayBuffer());
    }
    const parts = await db.prepare("SELECT data FROM free_parts WHERE bucket = ? AND key = ? AND version = ? ORDER BY n").bind(bucket, key, head.version).all<{ data: ArrayBuffer | number[] }>();
    const out = new Uint8Array(head.size);
    let at = 0;
    for (const part of parts.results) {
      const piece = new Uint8Array(part.data as ArrayBuffer);
      out.set(piece, at);
      at += piece.length;
    }
    return out;
  }

  const meta = (key: string, head: Head) => ({
    key,
    size: head.size,
    etag: head.etag,
    httpEtag: `"${head.etag}"`,
    version: head.version,
    uploaded: new Date(head.uploaded),
    httpMetadata: head.content_type ? { contentType: head.content_type } : {},
    checksums: { sha256: unhex(head.sha256) },
  });

  const body = (key: string, head: Head, data: Uint8Array) => ({
    ...meta(key, head),
    body: new Response(data).body!,
    arrayBuffer: async () => data.slice().buffer,
    text: async () => new TextDecoder().decode(data),
    json: async () => JSON.parse(new TextDecoder().decode(data)),
  });

  return {
    async head(key: string) {
      const found = await find(key);
      return found ? meta(key, found.head) : null;
    },

    async get(key: string, options?: { onlyIf?: Headers; range?: Headers }) {
      const found = await find(key);
      if (!found) return null;
      const { head, own } = found;
      const known = options?.onlyIf?.get("If-None-Match");
      if (known && known.split(",").some((tag) => tag.trim().replace(/^W\//, "") === `"${head.etag}"`)) return meta(key, head);
      const data = await bytes(key, head, own);
      const asked = /^bytes=(\d*)-(\d*)$/.exec(options?.range?.get("Range") ?? "");
      if (asked && (asked[1] || asked[2])) {
        const offset = asked[1] ? Number(asked[1]) : Math.max(0, data.length - Number(asked[2]));
        const end = asked[1] && asked[2] ? Math.min(Number(asked[2]) + 1, data.length) : data.length;
        if (offset < end) return { ...body(key, head, data.subarray(offset, end)), size: head.size, range: { offset, length: end - offset } };
      }
      return body(key, head, data);
    },

    async put(key: string, value: ReadableStream | ArrayBuffer | ArrayBufferView | string, options?: { httpMetadata?: { contentType?: string }; onlyIf?: Headers | { etagMatches?: string } }) {
      const data = new Uint8Array(await new Response(value as BodyInit).arrayBuffer());
      const current = await find(key);
      const only = options?.onlyIf;
      if (only instanceof Headers) {
        if (only.get("If-None-Match") === "*" && current) return null;
      } else if (only?.etagMatches !== undefined && current?.head.etag !== only.etagMatches) return null;
      const sha256 = hex(await crypto.subtle.digest("SHA-256", data));
      const head: Head = { size: data.length, etag: sha256.slice(0, 32), version: crypto.randomUUID(), uploaded: Date.now(), content_type: options?.httpMetadata?.contentType ?? null, sha256 };
      for (let n = 0; n * CHUNK < data.length; n++) {
        await db.prepare("INSERT INTO free_parts (bucket, key, version, n, data) VALUES (?, ?, ?, ?, ?)").bind(bucket, key, head.version, n, data.slice(n * CHUNK, (n + 1) * CHUNK)).run();
      }
      // The head moves last, and only from what was read above: two writes at once can't both win a conditional put.
      const own = current?.own ? current.head.version : null;
      const written = own
        ? await db.prepare("UPDATE free_blobs SET size = ?, etag = ?, version = ?, uploaded = ?, content_type = ?, sha256 = ? WHERE bucket = ? AND key = ? AND version = ?")
            .bind(head.size, head.etag, head.version, head.uploaded, head.content_type, head.sha256, bucket, key, own).run()
        : await db.prepare("INSERT INTO free_blobs (bucket, key, size, etag, version, uploaded, content_type, sha256) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING")
            .bind(bucket, key, head.size, head.etag, head.version, head.uploaded, head.content_type, head.sha256).run();
      const lost = !written.meta.changes;
      const drop = lost ? head.version : own;
      if (drop) await db.prepare("DELETE FROM free_parts WHERE bucket = ? AND key = ? AND version = ?").bind(bucket, key, drop).run();
      if (!lost) return meta(key, head);
      if (only) return null;
      throw new Error(`Two writes to ${key} at once; try again.`);
    },

    async delete(keys: string | string[]) {
      for (const key of [keys].flat()) {
        await db.batch([
          db.prepare("DELETE FROM free_blobs WHERE bucket = ? AND key = ?").bind(bucket, key),
          db.prepare("DELETE FROM free_parts WHERE bucket = ? AND key = ?").bind(bucket, key),
        ]);
      }
    },
  } as unknown as R2Bucket;
}
