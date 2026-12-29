// Training (public/js/study/trial.js, kanji.js, xp.js; the themed packs): boss fights, prove-it tests, the kanji trainer, fairer XP, and word packs
// whose lessons build on each other. `node scripts/test-training.mjs` (exit 0 = pass).
import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import "./fixtures/worker-env.mjs";
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
const T = await import("../public/js/study/trial.js");
const K = await import("../public/js/study/kanji.js");
const X = await import("../public/js/study/xp.js");
const { PRICES } = await import("../public/js/study/shop.js");
const { outfitSvg } = await import("../public/js/character/outfit-art.js");
const DAY = 86_400_000;

// From memory is worth double a tap, something due a little more, a hint still half.
assert.deepEqual([X.xpFor("right", 1), X.xpFor("right", 1, { recall: true }), X.xpFor("right", 1, { recall: true, due: true }), X.xpFor("hint", 1, { recall: true, due: true }), X.xpFor("wrong", 0, { recall: true, due: true })], [10, 20, 25, 5, 0]);

// A trial: won at all but two right, lost at the third miss, and it stays over.
const run = T.trialRun(10);
assert.equal(run.need, 8);
for (let i = 0; i < 7; i++) assert.equal(run.answered(true), null);
assert.equal(run.answered(false), null);
assert.equal(run.answered(true), "won");
assert.equal(run.answered(false), "won");
const lost = T.trialRun(10);
lost.answered(false), lost.answered(false);
assert.equal(lost.lives(), 1);
assert.equal(lost.answered(false), "lost");

// A boss is this week's misses, the newest weighing most; what you've got right since weighs less.
const now = Date.parse("2026-12-30T12:00:00Z");
const rows = [["w:a", "wrong", 1], ["w:a", "wrong", 1], ["w:b", "wrong", 40], ["w:c", "wrong", 1], ["w:c", "right", 0], ["w:c", "right", 0], ["w:c", "right", 0], ["w:c", "right", 0], ["w:c", "right", 0], ["p:x", "wrong", 1], ["w:d", "met", 1]].map(([concept, outcome, ago]) => ({ concept, outcome, at: now - ago * DAY }));
assert.deepEqual(T.mostMissed(rows, now), ["w:a", "w:b"]);
assert.deepEqual(["2026-12-28", "2026-12-30", "2027-01-03", "2027-01-04"].map(T.mondayOf), ["2026-12-28", "2026-12-28", "2026-12-28", "2027-01-04"]);
assert.equal(T.bossOf("2026-12-28", []).id, "kitsune");
assert.equal(T.bossOf("2026-12-28", ["kitsune"]).id, "tengu");
assert.ok(T.bossOf("2026-12-28", T.BOSSES.map((b) => b.id)));
for (const boss of T.BOSSES) {
  assert.ok(!PRICES.has(`outfit:${boss.id}`), `${boss.id} is on sale`);
  assert.ok(outfitSvg(boss.id).length > outfitSvg("none").length + 100, `${boss.id} isn't drawn`);
}
// Beaten once a week: coins, its outfit, on Tinta; a second time nothing.
const coins = X.coinsNow(now);
assert.deepEqual(X.beatBoss("kitsune", now), { coins: 300, outfit: "kitsune" });
assert.equal(X.beatBoss("kitsune", now), null);
assert.equal(X.beatBoss("kitsune", now + 7 * DAY).outfit, null);
assert.equal(X.coinsNow(now), coins + 600);
assert.ok(X.owned("outfit:kitsune") && X.wearing() === "kitsune" && !X.owned("outfit:ryu"));
assert.deepEqual(X.buy("outfit:ryu"), { ok: false });
// A star once a unit.
assert.deepEqual(X.giveStar("ja", "path-ja/coffee-and-keys", now), { coins: 100 });
assert.equal(X.giveStar("ja", "path-ja/coffee-and-keys", now), null);
assert.ok(X.hasStar("ja", "path-ja/coffee-and-keys") && X.stars("ja") === 1 && X.stars("nl") === 0);

// Kanji come back further apart each time, at once when forgotten.
let at = null;
const waits = [];
for (let i = 0; i < 7; i++) {
  at = K.nextBox(at, true, "2026-01-01");
  waits.push((Date.parse(at.due) - Date.parse("2026-01-01")) / DAY);
}
assert.deepEqual(waits, [1, 3, 7, 16, 35, 90, 90]);
assert.deepEqual(K.nextBox(at, false, "2026-01-01"), { box: 0, due: "2026-01-01" });
assert.deepEqual(K.nextBox({ box: 0, due: "2026-01-01", day: "2026-01-01" }, true, "2026-01-01"), { box: 0, due: "2026-01-02" });
X.setKanji("水", K.nextBox(null, true, "2026-12-30"), now);
assert.deepEqual([X.kanjiDue("2026-12-30"), X.kanjiDue("2026-12-31"), X.kanjiLearned()], [0, 1, 1]);
// Strokes: near enough is right, a finger's shake too; backwards, elsewhere, or a dot for a line isn't.
const line = [[20, 30], [90, 32]];
const shaky = Array.from({ length: 30 }, (_, i) => [24 + i * 2.2, 36 + Math.sin(i) * 4]);
assert.ok(K.strokeFits(shaky, line));
assert.ok(!K.strokeFits([...shaky].reverse(), line));
assert.ok(!K.strokeFits(shaky.map(([x, y]) => [x, y + 40]), line));
assert.ok(!K.strokeFits([[50, 31], [53, 31]], line));
assert.ok(!K.strokeFits([[50, 31]], line));

// The kanji chosen for a day: counted by the day each was first learned, a review the next day not counting again.
X.setKanji("水", K.nextBox(X.kanjiAt("水"), true, "2026-12-31"), now + DAY);
assert.deepEqual(X.kanjiFirstDays(), ["2026-12-30"]);

// Every record goes to another device and is taken there; a made-up one isn't.
for (const [key, record] of Object.entries(X.xpSync.records())) assert.ok(X.checkXpRecord(record, key), key);
for (const [key, value] of [["boss:2026-12-29", { day: "2026-12-29", what: "" }], ["boss:2026-12-28", { day: "2026-12-30", what: "crown" }], ["star:ja:Coffee keys", { day: "2026-12-30" }], ["kanji:水", { day: "2026-12-30", box: 9, due: "2026-12-31" }], ["kanji:mizu", { day: "2026-12-30", box: 1, due: "2026-12-31" }]]) assert.ok(!X.checkXpRecord({ at: now, value }, key), key);

// The 100 kanji: each whole, with its strokes and both its word's recordings.
const { kanji, credit } = JSON.parse(await readFile(new URL("../public/kanji/ja.json", import.meta.url), "utf8"));
const clips = JSON.parse(await readFile(new URL("../public/audio/ja/index.json", import.meta.url), "utf8"));
assert.equal(new Set(kanji.map((one) => one.k)).size, 100);
assert.match(credit, /KanjiVG.*CC BY-SA/);
for (const one of kanji) {
  assert.ok(one.means && one.trick && one.pic && (one.on || one.kun) && one.word.includes(one.k) && one.strokes.length, one.k);
  assert.ok(clips[one.kana], `${one.k}: no recording of ${one.kana}`);
}
assert.equal(new Set(kanji.map((one) => one.means + one.kana)).size, 100, "two kanji the trainer asks for in the same words");

// The themed packs: each sentence made of its own lesson's words, the lessons' before it, and the first 27 lessons'; each recorded both ways.
const path = JSON.parse(await readFile(new URL("../packs/path-ja.json", import.meta.url), "utf8"));
const early = new Set(path.lessons.slice(0, 27).flatMap((lesson) => lesson.words.map((word) => word.lemma)));
for (const id of ["food", "games", "anime", "travel"]) {
  const pack = JSON.parse(await readFile(new URL(`../packs/path-ja-${id}.json`, import.meta.url), "utf8"));
  const items = new Map(pack.items.map((item) => [item.id, item]));
  const met = new Set();
  for (const lesson of pack.lessons) {
    const fresh = lesson.words.map((word) => word.lemma);
    for (const word of fresh) met.add(word);
    const used = new Set();
    for (const item of lesson.items.map((one) => items.get(one))) {
      for (const [, lemma] of item.words) {
        used.add(lemma);
        assert.ok(met.has(lemma) || early.has(lemma), `${id} ${item.id}: ${lemma} hasn't come up yet`);
      }
      assert.ok(clips[item.text.replace(/[。、]/g, "")], `${item.text} isn't recorded`);
      await access(new URL(`../public/audio/en/${createHash("sha256").update(`en:${item.means}`).digest("hex").slice(0, 12)}.mp3`, import.meta.url));
    }
    for (const word of fresh) assert.ok(used.has(word), `${id} ${lesson.id}: ${word} is taught and never used`);
  }
}
// The path's own lessons (1.2.4): one point each. No lesson brings more than 4 new things, a word is taught before a sentence uses it, a lesson
// that was split keeps its last part under its old id (so what you finished stays finished), and every sentence is said out loud.
{
  const items = new Map(path.items.map((item) => [item.id, item]));
  const ids = new Set(path.lessons.map((lesson) => lesson.id));
  const met = new Set();
  for (const lesson of path.lessons) {
    const fresh = lesson.words.map((word) => word.lemma).filter((lemma) => !met.has(lemma));
    assert.ok(fresh.length <= 4, `${lesson.id} teaches ${fresh.length} new things`);
    for (const lemma of fresh) met.add(lemma);
    if (/-[a-c]$/.test(lesson.id)) assert.ok(ids.has(lesson.id.slice(0, -2)), `${lesson.id} has no last part`);
    // The very first is the drinks alone: its sentence comes with the next.
    if (lesson.id !== "l000-a") for (const id of lesson.items) for (const { lemma } of items.get(id).words) if (lemma) assert.ok(met.has(lemma), `${lesson.id} ${id}: ${lemma} hasn't come up yet`);
  }
  for (const item of path.items) {
    assert.ok(clips[item.text.replace(/[。、]/g, "")], `${item.text} isn't recorded`);
    await access(new URL(`../public/audio/en/${createHash("sha256").update(`en:${item.means}`).digest("hex").slice(0, 12)}.mp3`, import.meta.url));
  }
}
console.log("test-training: all passed");
