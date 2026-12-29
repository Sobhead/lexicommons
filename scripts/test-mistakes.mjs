// The mistake book (this copy's own; study/mistakes.js, xp.js fixed:<day>): what a wrong answer puts in it, two different days to get out, wrong
// again starting over, what a session asks first, and what it pays, once. Exit 0 = pass.
import assert from "node:assert/strict";
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, String(v)), removeItem: (k) => void store.delete(k) };
const M = await import("../public/js/study/mistakes.js");
const X = await import("../public/js/study/xp.js");
const { dayKey } = await import("../public/js/know/streak.js");

const DAY = 86_400_000;
const start = new Date(2026, 11, 1, 12).getTime();
const at = (day, minute = 0) => start + day * DAY + minute * 60_000;
const row = (when, concept, outcome, more = {}) => ({ at: when, concept, outcome, skill: "read", test: "pick", activity: "word", help: "none", ...more });
const keys = (list) => list.map((one) => one.key);

// Two ticks the same day are one; the second day's takes it out.
let book = M.bookOf([row(at(0), "w:a", "wrong", { said: "b" }), row(at(0, 1), "w:a", "right"), row(at(0, 2), "w:a", "right")]);
assert.deepEqual([keys(book.open), book.open[0].ticks.length, book.open[0].said], [["w:a"], 1, "b"]);
assert.equal(M.canTick(book.open[0], dayKey(at(0, 9))), false);
assert.equal(M.canTick(book.open[0], dayKey(at(1))), true);
const out = [row(at(0), "w:a", "wrong"), row(at(0, 1), "w:a", "right"), row(at(1), "w:a", "right")];
book = M.bookOf(out);
assert.deepEqual([keys(book.open), keys(book.fixed), book.fixes], [[], ["w:a"], { [dayKey(at(1))]: 1 }]);
// Wrong in between, its ticks start over; wrong after it came out, it's back, and coming out again counts again.
book = M.bookOf([out[0], out[1], row(at(1), "w:a", "wrong"), row(at(2), "w:a", "right")]);
assert.deepEqual([book.open[0].ticks.length, book.open[0].misses], [1, 2]);
book = M.bookOf([...out, row(at(2), "w:a", "wrong"), row(at(3), "w:a", "right"), row(at(4), "w:a", "right")]);
assert.deepEqual([keys(book.open), Object.keys(book.fixes).length], [[], 2]);
// A hint, a meeting, how it sounded and a lesson marked as known: neither a miss nor a tick. Right with nothing missed: nothing.
book = M.bookOf([row(at(0), "w:a", "wrong"), row(at(1), "w:a", "right", { help: "answer" }), row(at(1, 1), "w:a", "met"), row(at(1, 2), "w:a", "right", { activity: "marked" }), row(at(0), "w:s", "wrong", { skill: "sound" }), row(at(0, 5), "w:z", "right")]);
assert.deepEqual([keys(book.open), book.open[0].ticks.length], [["w:a"], 0]);

// A sentence: the word to blame when there's one, else the sentence; a slip that blames nothing is the sentence too.
const of = (rows) => M.subjectsOf(rows);
assert.deepEqual(of([row(1, "p:x", "wrong", { item: "i1" }), row(1, "w:a", "wrong", { item: "i1" }), row(1, "w:b", "met", { item: "i1" })]), { wrong: ["w:a"], right: [] });
assert.deepEqual(of([row(1, "p:x", "wrong", { item: "i1" }), row(1, "w:b", "met", { item: "i1" })]), { wrong: ["s:i1"], right: [] });
assert.deepEqual(of([row(1, "p:x", "met", { item: "i1", slip: true }), row(1, "w:b", "met", { item: "i1" })]).wrong, ["s:i1"]);
assert.deepEqual(of([row(1, "p:x", "right", { item: "i1" }), row(1, "w:b", "right", { item: "i1" })]), { wrong: [], right: ["w:b", "s:i1"] });
assert.deepEqual(of([row(1, "p:x", "met", { item: "i1" })]), { wrong: [], right: [] });
// A letter is itself, never also the word its card happens to be; a deck's Match round is one answer a letter.
assert.deepEqual(of([row(1, "k:kana-ja/a", "wrong", { item: "kana-ja/a" }), row(1, "w:a", "wrong", { item: "kana-ja/a" })]), { wrong: ["k:kana-ja/a"], right: [] });
book = M.bookOf([row(at(0), "k:d/1", "wrong", { item: "d/1" }), row(at(0), "k:d/2", "right", { item: "d/2" }), row(at(0), "k:d/3", "wrong", { item: "d/3" })]);
assert.deepEqual(keys(book.open).sort(), ["k:d/1", "k:d/3"]);

// A session: what's a tick from out first, then the newest; none that had its tick today; ten at most.
const many = M.bookOf([...Array.from({ length: 14 }, (_, i) => row(at(0, i), `w:${i}`, "wrong")), row(at(1), "w:3", "right"), row(at(2), "w:5", "right")]).open;
const asked = keys(M.toFix(many, dayKey(at(2, 5))));
assert.deepEqual([asked.length, asked[0], asked[1], asked.includes("w:5")], [M.FIX_STEPS, "w:3", "w:13", false]);

// Coins for each, once, a day's at most.
const day = dayKey();
const had = X.coinsNow();
assert.deepEqual(X.payFixes(day, 2), { fixed: 2, coins: 20 });
assert.deepEqual(X.payFixes(day, 2), { fixed: 0, coins: 0 });
assert.deepEqual(X.payFixes(day, 3), { fixed: 1, coins: 10 });
assert.equal(X.coinsNow(), had + 30);
assert.equal(X.payFixes(day, 500).fixed, M.FIX.most - 3);
const sent = X.xpSync.records();
assert.ok(X.checkXpRecord(sent[`fixed:${day}`], `fixed:${day}`));
assert.ok(!X.checkXpRecord({ at: 1, value: { day, n: M.FIX.most + 1 } }, `fixed:${day}`));
assert.ok(!X.checkXpRecord({ at: 1, value: { day, n: 1 } }, "fixed:2020-01-01"));
// A button given a page goes there (1.6: ui.button left href out, and Practice letters did nothing).
const { readFileSync } = await import("node:fs");
assert.match(readFileSync(new URL("../public/js/lx/ui.js", import.meta.url), "utf8"), /export function button\(text, \{[^}]*\bhref\b[^}]*\} = \{\}\) \{\s*if \(href\) onclick \?\?= \(\) => \(location\.hash = href\);/);
console.log("ok: the mistake book");
