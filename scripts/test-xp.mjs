// XP, combos, levels, the daily goal and chests (public/js/study/xp.js), the streak with no mercy (know/streak.js strict), and the evening's last
// call about it (src/reminders.ts, PUSHY_REMINDERS). `node scripts/test-xp.mjs` (exit 0 = pass).
import assert from "node:assert/strict";
import "./fixtures/worker-env.mjs";
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const X = await import("../public/js/study/xp.js");
const S = await import("../public/js/know/streak.js");
const R = await import("../src/reminders.ts");
const { SECRET_THEMES } = await import("../public/js/lx/theme-presets.js");

// An answer: 10, half with a hint, a combo's extra up to 10, doubled, none when wrong.
assert.deepEqual([X.xpFor("right", 1), X.xpFor("right", 5), X.xpFor("right", 50), X.xpFor("hint", 1), X.xpFor("wrong", 0), X.xpFor("right", 2, { double: true })], [10, 14, 20, 5, 0, 22]);
// Levels.
assert.deepEqual(X.levelOf(0), { level: 1, into: 0, size: 100 });
assert.deepEqual(X.levelOf(100), { level: 2, into: 0, size: 150 });
assert.equal(X.levelOf(1e6).size, 1000);
// A chest: never on a short session, always as the goal closes, one in four else; a won theme never comes twice.
const at = (...rolls) => () => rolls.shift() ?? 0.99;
assert.equal(X.rollChest({ answers: 4, closedGoal: true }), null);
assert.equal(X.rollChest({ answers: 9, closedGoal: false, random: at(0.5) }), null);
assert.equal(X.rollChest({ answers: 9, closedGoal: false, random: at(0.1, 0.1, 0) }).what, SECRET_THEMES[0].id);
assert.equal(X.rollChest({ answers: 9, closedGoal: true, won: SECRET_THEMES.map((t) => t.id), random: at(0.1) }).win, "boost");
assert.equal(X.rollChest({ answers: 9, closedGoal: true, random: at(0.9, 0.9) }).what, 100);
// A session: its combo, a miss ending it, kept once.
const run = X.xpRun();
assert.deepEqual(run.answer("right"), { xp: 10, combo: 1 });
assert.deepEqual(run.answer("right"), { xp: 11, combo: 2 });
assert.deepEqual(run.answer("wrong"), { xp: 0, combo: 0 });
const end = run.finish();
assert.equal(end.earned, 41);
assert.equal(end.best, 2);
assert.equal(end.chest, null);
assert.equal(run.finish(), null);
run.leave();
assert.equal(X.xpNow().total, 41);
// Closed before its end, it still counts; with nothing answered, nothing's kept.
const left = X.xpRun();
left.answer("right");
left.leave();
X.xpRun().leave();
assert.equal(X.xpNow().today, 51);
X.setGoal(100);
assert.equal(X.xpNow().goal, 100);
// What it syncs, it takes; anything else it doesn't.
const records = X.xpSync.records();
assert.equal(Object.keys(records).length, 3);
for (const [key, record] of Object.entries(records)) assert.ok(X.checkXpRecord(record, key), key);
const day = S.dayKey();
const id = "0123456789abcdef";
for (const [key, value] of [["goal", { xp: 5 }], [`xp:${id}`, { day, xp: -1 }], [`xp:${id}`, { day, xp: 1.5 }], [`xp:${id}`, { day, xp: 1, more: 1 }], [`chest:${id}`, { day, win: "theme", what: "nope" }], [`chest:${id}`, { day, win: "boost", what: 9999 }], ["__proto__", { day, xp: 1 }]])
  assert.ok(!X.checkXpRecord({ at: Date.now(), value }, key), `${key} ${JSON.stringify(value)}`);
// A boost from another device doubles answers here.
X.xpSync.apply({ [`chest:${id}`]: { at: Date.now() - 1000, value: { day, win: "boost", what: X.BOOST_MINUTES } } });
assert.ok(X.xpNow().boost > Date.now());
assert.equal(X.xpRun().answer("right").xp, 20);
assert.equal(X.boostUntil(Date.now() + 16 * 60_000), 0);

// The streak with no mercy: a missed day ends it, though the same days are forgiven otherwise; a pause holds it; no rest days.
const eight = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 9].map((n) => [`2026-10-0${n}`, 2]));
assert.equal(S.streakOf({ things: eight, today: "2026-10-09" }).days, 8);
const hard = S.streakOf({ things: eight, today: "2026-10-09", strict: true });
assert.deepEqual([hard.days, hard.longest, hard.rest, hard.nextRestIn, hard.statuses["2026-10-08"]], [1, 7, 0, null, "missed"]);
assert.equal(S.streakOf({ things: eight, pauses: [{ from: "2026-10-08", to: "2026-10-08" }], today: "2026-10-09", strict: true }).days, 8);
assert.equal(S.dayLeft(new Date(2026, 9, 5, 22, 0).getTime()), 6 * 3_600_000);
assert.equal(S.dayLeft(new Date(2026, 9, 5, 3, 30).getTime()), 30 * 60_000);

// The last call: once, about an hour before quiet hours, after the day's reminder; none once today's studied, paused, or on the main site's copy.
const settings = R.readSettings({});
const state = { ...R.EMPTY_STATE, studied: ["2026-10-03", "2026-10-04"], openedAt: 1 };
const evening = (from, { pushy = true, to = 24 * 4 } = {}) => {
  let s = from;
  let look = Date.parse("2026-10-05T12:00:00Z");
  const sent = [];
  for (let i = 0; i < to; i++) {
    const now = Date.parse("2026-10-05T12:00:00Z") + i * 15 * 60_000;
    if (now < look) continue;
    const out = R.decide(settings, s, [], now, pushy);
    s = out.state;
    look = out.nextAt;
    for (const m of out.messages) sent.push(`${new Date(now).toISOString().slice(11, 16)} ${m.title}`);
  }
  return sent;
};
assert.deepEqual(evening(state), ["19:00 Time for your language 🙂", "20:15 Your 2-day streak dies tonight 💀"]);
assert.deepEqual(evening({ ...state, studied: [...state.studied, "2026-10-05"] }), []);
assert.deepEqual(evening({ ...state, pauses: [{ from: "2026-10-05", to: "2026-10-05" }] }), []);
assert.equal(evening(state, { pushy: false }).length, 1);
assert.equal(evening({ ...state, studied: ["2026-10-04"] }).length, 1);
console.log("test-xp: all passed");
