// A copy of Lexicommons on Cloudflare's free plan with no payment card: the app's own Worker, with R2 stood in for (store.ts),
// its database set up on the first visits, and its upload-signing secret made and kept there. free/README.md is the guide.

import worker from "../src/index";
import type { Env } from "../src/env";
import { library, setup } from "./generated.js";
import { store, storeSchema } from "./store";

export { PracticeRoom } from "../src/index";

// D1 on the free plan answers at most 50 queries a request, so setting up takes a few requests; each step is done once.
const PER_REQUEST = 40;

let ready: { secret: string } | null = null;

async function prepare(db: D1Database): Promise<{ secret: string } | { left: number }> {
  if (ready) return ready;
  await db.batch([db.prepare("CREATE TABLE IF NOT EXISTS free_setup (step TEXT PRIMARY KEY, value TEXT)")]);
  const done = await db.prepare("SELECT step, value FROM free_setup").all<{ step: string; value: string | null }>();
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
  return (ready = { secret });
}

const withStores = (env: Env, secret: string): Env => ({
  ...env,
  UPLOADS: store(env.DB, "uploads"),
  LIBRARY: store(env.DB, "library", { assets: env.ASSETS, files: library }),
  UPLOAD_SIGNING_SECRET: env.UPLOAD_SIGNING_SECRET || secret,
});

export default {
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    const state = await prepare(env.DB);
    if ("secret" in state) await worker.scheduled(controller, withStores(env, state.secret), ctx);
  },
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const state = await prepare(env.DB);
    if ("left" in state) {
      const headers = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", Refresh: "2", "Retry-After": "2" };
      return new Response(`Setting up your copy of Lexicommons: ${state.left} steps left. This page reloads by itself.\n`, { status: 503, headers });
    }
    return worker.fetch(request, withStores(env, state.secret), ctx);
  },
} satisfies ExportedHandler<Env>;
