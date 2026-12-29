// A copy of Lexicommons on Cloudflare's free plan with no payment card: the app's own Worker, with R2 stood in for (store.ts),
// its database set up on the first visits, and its upload-signing secret made and kept there. free/README.md is the guide.

import worker from "../src/index";
import type { Env } from "../src/env";
import { library, packs, setup } from "./generated.js";
import { store, storeSchema } from "./store";

export { PracticeRoom } from "../src/index";

// D1 on the free plan answers at most 50 queries a request, so setting up takes a few requests; each step is done once.
const PER_REQUEST = 40;

type Ready = { secret: string; vapid: { publicKey: string; privateJwk: string } };

let ready: Ready | null = null;

// The key pair reminders are signed with (as scripts/vapid-keys.mjs makes it).
async function makeVapid() {
  const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
  const raw = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  const publicKey = btoa(String.fromCharCode(...raw)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const { kty, crv, x, y, d } = (await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey;
  return { publicKey, privateJwk: JSON.stringify({ kty, crv, x, y, d }) };
}

const steps = (db: D1Database) => db.prepare("SELECT step, value FROM free_setup").all<{ step: string; value: string | null }>();

// Writing nothing once it's set up: the free plan refuses every write past the day's 100,000 rows, and the app opens all the same.
async function prepare(db: D1Database): Promise<Ready | { left: number }> {
  if (ready) return ready;
  const done = await steps(db).catch(async (e) => {
    if (!/no such table/i.test(String(e))) throw e;
    await db.batch([db.prepare("CREATE TABLE IF NOT EXISTS free_setup (step TEXT PRIMARY KEY, value TEXT)")]);
    return steps(db);
  });
  const have = new Map(done.results.map((row) => [row.step, row.value]));
  const todo = setup.filter((step) => !have.has(step.id));
  let used = 0;
  let finished = 0;
  for (const step of todo) {
    if (used && used + step.sql.length + 1 > PER_REQUEST) break;
    // A step and its mark go in one batch: all of it, or none.
    await db.batch([...step.sql.map((sql) => db.prepare(sql)), db.prepare("INSERT INTO free_setup (step) VALUES (?)").bind(step.id)]);
    used += step.sql.length + 1;
    finished++;
  }
  if (finished < todo.length) return { left: todo.length - finished };
  let secret = have.get("secret");
  if (!secret) {
    await storeSchema(db);
    const made = [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("");
    await db.prepare("INSERT INTO free_setup (step, value) VALUES ('secret', ?) ON CONFLICT DO NOTHING").bind(made).run();
    secret = (await db.prepare("SELECT value FROM free_setup WHERE step = 'secret'").first<string>("value"))!;
  }
  let vapid = have.get("vapid");
  if (!vapid) {
    await db.prepare("INSERT INTO free_setup (step, value) VALUES ('vapid', ?) ON CONFLICT DO NOTHING").bind(JSON.stringify(await makeVapid())).run();
    vapid = (await db.prepare("SELECT value FROM free_setup WHERE step = 'vapid'").first<string>("value"))!;
  }
  return (ready = { secret, vapid: JSON.parse(vapid) });
}

// Explore's rows for the packs this repo ships: a few packs at a time, only those that changed, and never while someone waits.
async function indexPacks(db: D1Database, most: number) {
  try {
    const have = new Set((await steps(db)).results.map((row) => row.step));
    for (const step of packs.filter((one) => !have.has(one.id)).slice(0, most)) {
      await db.batch([...step.sql.map((sql) => db.prepare(sql)), db.prepare("INSERT INTO free_setup (step) VALUES (?) ON CONFLICT DO NOTHING").bind(step.id)]);
    }
  } catch (e) {
    console.warn(JSON.stringify({ index_packs: String((e as Error)?.message ?? e) }));
  }
}

const withStores = (env: Env, { secret, vapid }: Ready): Env => ({
  ...env,
  VAPID_PUBLIC_KEY: env.VAPID_PUBLIC_KEY || vapid.publicKey,
  VAPID_PRIVATE_JWK: env.VAPID_PRIVATE_JWK || vapid.privateJwk,
  UPLOADS: store(env.DB, "uploads"),
  LIBRARY: store(env.DB, "library", { assets: env.ASSETS, files: library }),
  UPLOAD_SIGNING_SECRET: env.UPLOAD_SIGNING_SECRET || secret,
});

export default {
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const state = await prepare(env.DB);
    if (!("secret" in state)) return;
    await worker.scheduled(controller, withStores(env, state), ctx);
    await indexPacks(env.DB, 4);
  },
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    let state;
    try {
      state = await prepare(env.DB);
    } catch (e) {
      console.error(JSON.stringify({ setup_error: String((e as Error)?.message ?? e) }));
      return new Response("This copy of Lexicommons can't reach its database right now. Your progress is kept on your phone. Try again in a while.\n", {
        status: 503,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Retry-After": "600" },
      });
    }
    if ("left" in state) {
      const headers = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", Refresh: "2", "Retry-After": "2" };
      return new Response(`Setting up your copy of Lexicommons: ${state.left} steps left. This page reloads by itself.\n`, { status: 503, headers });
    }
    if (new URL(request.url).pathname === "/app/") ctx.waitUntil(indexPacks(env.DB, 8));
    return worker.fetch(request, withStores(env, state), ctx);
  },
} satisfies ExportedHandler<Env>;
