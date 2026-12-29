// Daily quests, the speed round and the gold scripts' prizes (this copy's own; study/quests.js, study/xp.js, study/letters.js): three quests a day,
// one of each sort, the same all day, never one that isn't open yet; what counts and what pays, each once; a round's questions; what other devices
// may send. Exit 0 = pass.
import assert from "node:assert/strict";
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, String(v)), removeItem: (k) => void store.delete(k) };
const Q = await import("../public/js/study/quests.js");
const X = await import("../public/js/study/xp.js");
const L = await import("../public/js/study/letters.js");
const { addDays, dayKey } = await import("../public/js/know/streak.js");
const { outfit } = await import("../public/js/character/outfits.js");

const all = { deck: true, letters: 60, alike: true, lesson: true, lessons: 9, stories: 2, mistakes: 9, kanji: 9, best: 20 };
const nothing = { deck: true, letters: 0, alike: false, lesson: true, lessons: 0, stories: 0, mistakes: 0, kanji: 0, best: 0 };
const sortOf = { right: "work", sessions: "work", lessons: "work", combo: "skill", letters: "skill", recall: "skill", kanji: "skill", speed: "game", words: "game", alike: "game", heard: "game", mended: "skill", story: "game" };
const seen = new Set();
let before = [];
for (let i = 0, day = "2026-12-01"; i < 400; i++, day = addDays(day, 1)) {
  const picked = Q.pickQuests(day, all, before).map(Q.readQuest);
  assert.ok(picked.every(Boolean));
  assert.deepEqual(picked.map((quest) => sortOf[quest.id]), ["work", "skill", "game"]);
  assert.deepEqual(Q.pickQuests(day, all, before).map(Q.readQuest), picked);
  assert.ok(picked.every((quest) => !before.some((kept) => kept.startsWith(`${quest.id}:`))), `${day}: a quest from yesterday`);
  for (const quest of picked) seen.add(quest.id);
  before = picked.map((quest) => quest.key);
  // A brand-new learner: three, none about what isn't there.
  const first = Q.pickQuests(day, nothing).map((kept) => Q.readQuest(kept).id);
  assert.equal(new Set(first).size, 3);
  assert.ok(first.every((id) => ["right", "sessions", "lessons", "combo", "letters"].includes(id)), first.join());
}
assert.equal(seen.size, Object.keys(sortOf).length);
assert.ok(Object.keys(sortOf).every((id) => Q.TALLY[id]));
assert.equal(Q.readQuest("combo:0"), null);
assert.equal(Q.readQuest("nope:3"), null);
assert.ok(Q.pickQuests("2026-12-01", { ...all, best: 50 }).every((kept) => !kept.startsWith("speed:") || Number(kept.slice(6)) <= 30));

// What a session counts, finished or closed early; a day's best combo, not their sum.
const day = dayKey();
const run = X.xpRun();
for (let i = 0; i < 6; i++) run.answer("right", { recall: i < 2 });
run.answer("wrong");
run.answer("right");
run.count("letters", 4);
run.finish();
const early = X.xpRun();
early.answer("right");
early.answer("right");
early.leave();
early.leave();
assert.deepEqual(X.tallyToday(), { right: 9, recall: 2, sessions: 1, lessons: 0, letters: 4, words: 0, alike: 0, kanji: 0, heard: 0, story: 0, mended: 0, combo: 6, speed: 0 });
// Quests pay once; the chest opens once; the day's three are picked once.
X.keepQuests(day, ["right:5", "combo:6", "speed:10"]);
X.keepQuests(day, ["right:9"]);
assert.deepEqual(X.questsOf(day), ["right:5", "combo:6", "speed:10"]);
const coins = X.coinsNow();
X.payQuests(day, ["right", "combo"]);
X.payQuests(day, ["right"]);
assert.equal(X.coinsNow(), coins + 2 * Q.QUEST.pays);
assert.ok(X.openQuestChest(day));
assert.equal(X.openQuestChest(day), null);
// A speed round: little XP, no combo and no session; a best pays only when it's beaten.
const total = X.xpNow().total;
X.setGoal(600);
const quick = X.xpRun({ quick: true });
for (let i = 0; i < 20; i++) quick.answer("right");
quick.count("speed", 20);
const end = quick.finish();
assert.ok(end.earned === 60 || end.earned === 120, String(end.earned)); // doubled when the chest above held double XP
assert.equal(end.chest, null);
assert.equal(X.xpNow().total, total + end.earned);
assert.equal(X.tallyToday().right, 9);
assert.equal(X.tallyToday().speed, 20);
assert.equal(X.keepSpeed(0), null);
assert.deepEqual(X.keepSpeed(20), { coins: Q.SPEED.pays });
assert.equal(X.keepSpeed(20), null);
assert.equal(X.keepSpeed(12), null);
assert.equal(X.speedBest(), 20);
assert.equal(Q.medalOf(9), null);
assert.equal(Q.medalOf(20).name, "Silver");
assert.equal(Q.nextMedal(40), null);
// A round: every letter once before any comes again, four different ways to say it with the right one among them.
const letters = [...L.rowsOf(false).slice(0, 3), ...L.rowsOf(true).slice(0, 1)].flatMap((row) => row.cells).map((one, i) => [one, i === 19 ? "s0" : `s${i % 17}`]);
for (const some of [letters, letters.slice(0, 5)]) {
  const next = Q.speedRound(some, { others: letters, kataOf: L.isKatakana });
  let last = null;
  for (let r = 0; r < 30; r++) {
    const asked = Array.from(some, () => next());
    assert.equal(new Set(asked.map((q) => q.letter)).size, some.length);
    for (const q of asked) {
      assert.notEqual(q.letter, last);
      last = q.letter;
      assert.ok(q.options.includes(q.answer) && new Set(q.options).size === q.options.length && q.options.length === 4);
      assert.equal(some.find(([one]) => one === q.letter)[1], q.answer);
    }
  }
}
// A whole script of gold: its coins and its outfit, once, worn at once; it's no unit's star.
const [hira, , every] = L.GRAND;
assert.equal(L.lettersOf(hira).length, 46);
assert.equal(L.lettersOf(every).length, 208);
const had = X.coinsNow();
assert.ok(!X.owned("outfit:gradcap"));
assert.deepEqual(X.giveStar("ja", hira.id), { coins: 500 });
assert.equal(X.giveStar("ja", hira.id), null);
assert.equal(X.coinsNow(), had + 500);
assert.ok(X.owned("outfit:gradcap") && !X.owned("outfit:topknot"));
assert.equal(outfit(), "gradcap");
assert.equal(X.stars("ja"), 0);
// Everything kept is taken by another device; crafted records aren't.
const records = X.xpSync.records();
assert.ok(["tally:", "quests:", "quest:", "speed:"].every((kind) => Object.keys(records).some((key) => key.startsWith(kind))));
for (const [key, record] of Object.entries(records)) assert.ok(X.checkXpRecord(record, key), key);
const at = Date.now();
for (const [key, value] of [
  [`quest:${day}:nope`, { day }], [`quest:2020-01-01:right`, { day }], [`quests:${day}`, { day, what: ["right:5", "right:5", "right:5", "right:5"] }], [`quests:${day}`, { day, what: ["<b>:5"] }], [`quests:${day}`, { day, what: [{}] }],
  [`tally:${day}:0123abcd`, { day, n: { right: -1 } }], [`tally:${day}:0123abcd`, { day, n: { constructor: 1 } }], [`tally:${day}:0123abcd`, { day, n: null }], ["speed:0", { day }], ["speed:1000", { day }], ["speed:5", { day, xp: 5 }], ["wear", { what: "nope" }],
])
  assert.ok(!X.checkXpRecord({ at, value }, key), `${key} ${JSON.stringify(value)}`);
console.log("ok");
