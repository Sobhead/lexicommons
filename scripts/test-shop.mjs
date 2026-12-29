// Coins, the shop, streak freezes, bets, ranks and the blackjack table (study/shop.js, study/table.js, study/xp.js, know/streak.js).
// `node scripts/test-shop.mjs` (exit 0 = pass).
import assert from "node:assert/strict";
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, String(v)), removeItem: (k) => void store.delete(k) };
const X = await import("../public/js/study/xp.js");
const S = await import("../public/js/study/shop.js");
const T = await import("../public/js/study/table.js");
const { streakOf, dayKey, addDays } = await import("../public/js/know/streak.js");
const { outfit } = await import("../public/js/character/outfits.js");

// A coin for every XP; nothing bought without the coins, and buying takes no XP.
assert.equal(X.coinsNow(), 0);
assert.equal(X.buy("freeze").ok, false);
const win = (sessions) => { for (let i = 0; i < sessions; i++) { const run = X.xpRun(); for (let k = 0; k < 4; k++) run.answer("right"); run.finish(); } };
win(60);
const { total } = X.xpNow();
assert.equal(X.coinsNow(), total);
assert.ok(X.buy("freeze").ok);
assert.equal(X.coinsNow(), total - 500);
assert.equal(X.xpNow().total, total);
assert.equal(X.buy("nothing").ok, false);
// An outfit is worn once bought, off and on again; never bought twice, never worn unbought.
assert.ok(X.buy("outfit:kasa").ok);
assert.equal(outfit(), "kasa");
assert.equal(X.buy("outfit:kasa").ok, false);
X.wear(null);
assert.equal(outfit(), "");
X.wear("crown");
assert.equal(outfit(), "");
// A bet: one at a time.
assert.ok(X.buy("bet").ok);
assert.equal(X.buy("bet").ok, false);
// Everything kept is taken by another device, and crafted records aren't.
const chest = X.buy("chest");
assert.ok(chest.ok && ["theme", "boost", "coins"].includes(chest.chest.win));
assert.ok(X.atTable({ hands: 1, bet: 50 }) && X.atTable({ pay: 100 }));
assert.equal(X.handsToday(), 1);
const records = X.xpSync.records();
for (const [key, record] of Object.entries(records)) assert.ok(X.checkXpRecord(record, key), key);
const day = dayKey(), id = "0123456789abcdef", at = Date.now();
for (const [key, value] of [[`buy:${id}`, { day, what: "outfit:crown", cost: 1 }], [`buy:${id}`, { day, what: "bet", cost: 200 }], [`buy:${id}`, { day, what: "x", cost: 0 }], ["wear", { what: "<svg>" }], [`table:${day}:0123abcd`, { day, hands: 1, bet: 5, pay: -1 }], [`table:2020-01-01:0123abcd`, { day, hands: 1, bet: 5, pay: 5 }], [`chest:${id}`, { day, win: "coins", what: 1e6 }]])
  assert.ok(!X.checkXpRecord({ at, value }, key), `${key} ${JSON.stringify(value)}`);

// A bet: its goal on each of 7 days, its first the day it was made.
const from = "2026-10-01";
const met = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(from, i), 200]));
const bet = { day: from, goal: 200 };
assert.deepEqual(S.betNow(bet, met(7), addDays(from, 6)), { state: "won", met: 7 });
assert.deepEqual(S.betNow(bet, met(3), addDays(from, 3)), { state: "on", met: 3 });
assert.deepEqual(S.betNow(bet, met(3), addDays(from, 4)), { state: "lost", met: 3 });
// A bought chest is never worth buying for its coins.
let coins = 0;
for (let i = 0; i < 40_000; i++) { const c = S.rollBought({ won: [], minutes: 15 }); const d = S.rollBought({ won: ["secret-neon", "secret-sakura", "secret-gold", "secret-galaxy", "secret-yokai", "secret-blood-moon"], minutes: 15 }); assert.ok(d.win !== "theme"); coins += d.win === "coins" ? d.what : 0; assert.ok(c.what); }
assert.ok(coins / 40_000 < S.CHEST.cost * 0.6);
assert.deepEqual([1, 4, 5, 19, 20, 49, 50, 99].map((l) => S.rankOf(l).name), ["Rookie", "Rookie", "Tourist", "Ramen Regular", "Ronin", "Samurai", "Shogun", "Shogun"]);

// A freeze saves one missed day, that day or a later one; two save two; one bought after the miss is no help, and isn't used.
const things = Object.fromEntries(["01", "02", "03", "05", "06"].map((d) => [`2026-10-${d}`, 1]));
const run = (freezes, more = {}) => streakOf({ things: { ...things, ...more }, today: "2026-10-06", strict: true, freezes });
assert.equal(run([]).days, 2);
const saved = run(["2026-10-02"]);
assert.deepEqual([saved.days, saved.freezes, saved.frozen, saved.statuses["2026-10-04"]], [5, 0, ["2026-10-04"], "rested"]);
assert.deepEqual([run(["2026-10-05"]).days, run(["2026-10-05"]).freezes], [2, 1]);
assert.equal(run(["2026-10-01", "2026-10-02"]).freezes, 1);

// The numbers, as Japanese says them.
assert.deepEqual([1, 4, 7, 9, 10, 14, 20, 21].map((n) => T.japanese(n).kana), ["いち", "よん", "なな", "きゅう", "じゅう", "じゅうよん", "にじゅう", "にじゅういち"]);
assert.equal(T.japanese(26).kanji, "二十六");
const { existsSync, readFileSync } = await import("node:fs");
const clips = JSON.parse(readFileSync(new URL("../public/audio/ja/index.json", import.meta.url)));
for (const said of [...Array.from({ length: 30 }, (_, i) => T.japanese(i + 1).kana), "さむらい", "ひめ", "おう", "かち", "まけ", "ひきわけ", "ブラックジャック"]) assert.ok(existsSync(new URL(`../public/audio/ja/${clips[said]}.mp3`, import.meta.url)), said);
// Totals and results.
assert.deepEqual(T.totalOf([0, 12]), { n: 21, soft: true });
assert.deepEqual(T.totalOf([0, 13, 8]), { n: 21, soft: true });
assert.deepEqual(T.totalOf([0, 12, 8]), { n: 20, soft: false });
assert.deepEqual([["blackjack", 62], ["win", 50], ["tie", 25], ["lose", 0], ["bust", 0]].map(([result, pay]) => T.paysOf({ bet: 25, result }) === pay), [true, true, true, true, true]);
// Thousands of hands, played sensibly: 52 different cards, Tinta always at 17 or more, every hand ends, and the table is close to fair.
let staked = 0, paid = 0;
for (let i = 0; i < 60_000; i++) {
  let hand = T.deal(100);
  if (i < 500) assert.equal(new Set([...hand.deck, ...hand.you, ...hand.tinta]).size, 52);
  const up = Math.min(10, T.cardOf(hand.tinta[0]).value);
  if (!hand.result && [10, 11].includes(T.totalOf(hand.you).n) && up < 10 && up > 1) hand = T.doubleDown(hand);
  while (!hand.result) { const { n, soft } = T.totalOf(hand.you); hand = (soft ? n < 18 : n < 12 || (n < 17 && (up >= 7 || up === 1))) ? T.hit(hand) : T.stand(hand); }
  if (!["bust", "blackjack"].includes(hand.result) && hand.tinta.length > 2) assert.ok(T.totalOf(hand.tinta).n >= 17);
  staked += hand.bet; paid += T.paysOf(hand);
}
assert.ok(paid / staked > 0.96 && paid / staked < 1.02, `pays back ${paid / staked}`);
for (let i = 0; i < 2000; i++) { const n = 4 + (i % 18); const q = T.readings(n); assert.ok(q.length === 3 && new Set(q.map((o) => o.kana)).size === 3 && q.filter((o) => o.right).length === 1 && q.find((o) => o.right).kana === T.japanese(n).kana); }
assert.deepEqual([0, 1, 3, 9].map(T.handsEarned), [0, 5, 15, 20]);
console.log(`test-shop: all passed (the table pays back ${(100 * paid / staked).toFixed(1)}%)`);
