// Starting a language's lessons over (this copy's own: study/path-place.js restart, done.js, progress.js setRestarted): its lessons are to do again
// and its words new, with nothing deleted; letters, other languages and the streak's days stay; done again, a lesson counts again; taking it back
// brings everything back, what was done since with it; another device's record the same, and a crafted one held to its shape. Exit 0 = pass.
import assert from "node:assert/strict";

const memory = new Map();
globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, String(v)), removeItem: (k) => memory.delete(k) };
const P = await import("../public/js/study/progress.js");
const D = await import("../public/js/study/done.js");
const L = await import("../public/js/study/path-place.js");

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const say = (lang, concept) => P.record([{ concept, lang, outcome: "right", test: "recall", skill: "read" }]);
const isNew = (lang, unit) => P.unitState(unit, { lang }).isNew;
const COFFEE = "w:コーヒー", LETTER = "k:kana-ja/a", KOFFIE = "w:koffie";

say("ja", COFFEE);
say("ja", LETTER);
say("nl", KOFFIE);
D.finishedLesson("path-ja/l000");
D.finishedLesson("path-ja-food/l1");
D.finishedLesson("path-nl/l001");
assert.ok(!isNew("ja", COFFEE) && !isNew("ja", LETTER) && !isNew("nl", KOFFIE));
const days = JSON.stringify(D.thingsPerDay());
const stamp = P.evidenceStamp("ja");
await wait(5);

L.restart("ja");
assert.ok(isNew("ja", COFFEE), "a word is new again");
assert.ok(!isNew("ja", LETTER) && !isNew("nl", KOFFIE), "letters and other languages stay");
assert.deepEqual([...D.lessonsFinished()], ["path-nl/l001"]);
assert.equal(D.lastLessonFinished(), "path-nl/l001");
assert.equal(JSON.stringify(D.thingsPerDay()), days, "the streak's days stay");
assert.equal(P.allEvidence().length, 3, "no answer is deleted");
assert.notEqual(P.evidenceStamp("ja"), stamp, "what was worked out before is no longer its own");
await wait(5);

D.finishedLesson("path-ja/l000");
D.finishedLesson("path-ja/l000");
assert.ok(D.lessonsFinished().has("path-ja/l000") && !D.lessonsFinished().has("path-ja-food/l1"), "done again counts again");
say("ja", "w:お茶");
assert.ok(!isNew("ja", "w:お茶"));

// Another device takes the record, and a crafted one is held to its shape.
const sent = JSON.parse(JSON.stringify(L.pathSync.records().ja));
L.undoRestart("ja");
assert.ok(!isNew("ja", COFFEE) && !isNew("ja", "w:お茶"), "taken back, both count");
assert.deepEqual([...D.lessonsFinished()].sort(), ["path-ja-food/l1", "path-ja/l000", "path-nl/l001"]);
assert.equal(L.restartOn("ja"), 0);
L.pathSync.apply({ ja: sent });
assert.ok(isNew("ja", COFFEE) && !isNew("ja", "w:お茶"));
for (const bad of [{ at: "x" }, { at: -1 }, 7, "now"]) {
  L.pathSync.apply({ ja: { at: Date.now(), value: { lesson: null, restart: bad } } });
  assert.equal(L.restartOn("ja"), 0);
}
L.pathSync.apply({ ja: { at: Date.now(), value: { lesson: null, restart: { at: 5, was: { lesson: {}, marked: [1, "path-ja/l000"], placement: "x" } } } } });
assert.deepEqual(L.pathSync.records().ja.value.restart, { at: 5, was: { lesson: null, marked: ["path-ja/l000"], placement: null } });
console.log("test-restart: all passed");
process.exit(0);
