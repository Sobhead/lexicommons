// Makes what a free-plan copy deploys: free/dist/ (the app's public files, the library under _library/, and this copy's own
// privacy and terms pages) and free/generated.js (the database's setup and the list of library files).
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSeed, indexStatements } from "../scripts/local/seed.mjs";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIST = join(APP, "free", "dist");

/** A migration's statements: split at semicolons outside quotes and comments, keeping a trigger's BEGIN … END whole. */
export function statements(sql) {
  const out = [];
  let current = "";
  let quote = null;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (quote) {
      current += c;
      if (c === quote) quote = null;
    } else if (c === "-" && sql[i + 1] === "-") {
      while (i < sql.length && sql[i] !== "\n") i++;
      current += "\n";
    } else if (c === "/" && sql[i + 1] === "*") {
      i = sql.indexOf("*/", i + 2) + 1;
      current += " ";
    } else if (c === "'" || c === '"' || c === "`") {
      quote = c;
      current += c;
    } else if (c === ";" && !(/^\s*CREATE\s+(TEMP\s+)?TRIGGER\b/i.test(current) && !/\bEND\s*$/i.test(current))) {
      if (current.trim()) out.push(current.trim());
      current = "";
    } else current += c;
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

const seed = await buildSeed(APP, console.log);

rmSync(DIST, { recursive: true, force: true });
cpSync(join(APP, "public"), DIST, { recursive: true });
const library = {};
const put = (key, bytes) => {
  const path = join(DIST, "_library", key);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  library[key] = { size: bytes.length, etag: sha256.slice(0, 32), sha256 };
};
for (const file of seed.files) put(file.key, file.path ? readFileSync(file.path) : Buffer.from(file.text));
put("catalogue.json", Buffer.from(JSON.stringify(seed.catalogue)));

// The shipped pages name the main site's operator, who isn't this copy's.
for (const [file, title] of [["privacy.html", "Privacy"], ["terms.html", "Terms"]]) {
  writeFileSync(join(DIST, file), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
<h1>${title}</h1>
<p>This is a private copy of Lexicommons, run by one person for their own use, not by the makers of lexicommons.com.</p>
<p>What you type and study is kept on your device and in this copy's Cloudflare account.</p>
<p>The code is AGPL-3.0 and the content CC BY-SA 4.0: <a href="https://github.com/Sobhead/lexicommons">source code</a>.</p>
`);
}

const migrations = readdirSync(join(APP, "migrations")).filter((f) => f.endsWith(".sql")).sort();
const setup = migrations.map((name) => ({ id: name, sql: statements(readFileSync(join(APP, "migrations", name), "utf8")) }));
const index = await indexStatements(APP, seed.catalogue, seed.files, async () => [], async () => null);
// A step per pack, named by what it writes: a release writes only the packs it changed (each row costs the free plan's day about ten).
// The old version's row goes first: a new one takes its number.
const rows = new Map();
for (const sql of index) {
  const id = /^INSERT INTO (?:items|item_versions) \([^)]*\) VALUES \('([a-z0-9-]+)'/.exec(sql)?.[1];
  if (!id) throw new Error(`Not a pack's row: ${sql.slice(0, 120)}`);
  rows.set(id, [...(rows.get(id) ?? [`DELETE FROM item_versions WHERE item_id = '${id}'`]), sql.replace(/;$/, "")]);
}
const packs = [...rows].map(([id, sql]) => ({ id: `pack-${id}-${createHash("sha256").update(sql.join("\n").replace(/\b1[6-9]\d{11}\b/g, "0")).digest("hex").slice(0, 8)}`, sql }));
const first = (one) => (/^pack-(.*-)?ja-/.test(one.id) ? 0 : 1);
packs.sort((a, b) => first(a) - first(b));
writeFileSync(join(APP, "free", "generated.js"), `export const setup = ${JSON.stringify(setup)};\nexport const packs = ${JSON.stringify(packs)};\nexport const library = ${JSON.stringify(library)};\n`);
const large = Object.entries(library).filter(([, f]) => f.size > 25 * 1024 * 1024);
if (large.length) throw new Error(`Too large for a static file: ${large.map(([k]) => k).join(", ")}`);
console.log(`Built ${Object.keys(library).length} library files, ${setup.length} setup steps, ${packs.length} packs for Explore.`);
if (!existsSync(join(DIST, "app", "index.html"))) throw new Error("The app's page is missing.");
