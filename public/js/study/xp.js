// The game on top of studying (this copy's own): XP for every right answer, a combo, levels, a daily goal, chests. The rules are pure
// functions; what you've won is kept on this device and in your account's copy (sync.js kind "xp"), so every device adds up the same.
//   xp:<id>     what one session won: { at, day, xp }
//   chest:<id>  what a chest held: { at, day, win: "xp" | "boost" | "theme", what: XP, minutes, or a theme's id }
//   buy:<id>    something bought (study/shop.js): { at, day, what, cost }, a bet's daily goal with it
//   table:<day>:<device>  the blackjack table that day on one device (study/table.js): { at, day, hands, bet, pay }, coins staked and paid back
//   boss:<monday>  the week's boss beaten: { at, day, what } (what: the outfit it left, or "" once you have them all; study/trial.js)
//   star:<language>:<unit>  a unit's gold star: { at, day }
//   kanji:<it>  where a kanji stands: { at, day, since, box, due } (since: the day it was first learned; study/kanji.js)
//   tally:<day>:<device>  what a day's quests count, on one device: { at, day, n: { right, combo, … } } (study/quests.js TALLY)
//   quests:<day>  the day's three quests: { at, day, what: ["combo:10", …] }
//   quest:<day>:<id>  one of them done, or "chest": the chest for all three opened: { at, day }
//   speed:<score>  a best speed round: { at, day }
//   fixed:<day>  how many mistakes came out of the mistake book that day: { at, day, n } (study/mistakes.js)
//   goal        the daily goal you chose: { at, xp }
//   wear        what Tinta wears: { at, what } ("" for nothing)
// Coins are worked out from these, never kept: one for every XP ever won, less what was bought, with what the table and bets paid.
// Nothing here changes what you know: the scheduler (progress.js) never reads it.

import { dayKey, isDayKey } from "../know/streak.js";
import { deviceTag, registerSync } from "../sync.js";
import { wearOutfit } from "../character/outfits.js";
import { BOSS, BOSSES, STAR, mondayOf } from "./trial.js";
import { BOXES, isDue } from "./kanji.js";
import { QUEST, SPEED, TALLY, readQuest } from "./quests.js";
import { GRAND, PRIZES } from "./letters.js";
import { FIX } from "./mistakes.js";
import { BET, CHEST, FREEZE, OUTFITS, PRICES, betNow, rankOf, rollBought } from "./shop.js";
import { SECRET_THEMES } from "../lx/theme-presets.js";
import { sampleKey } from "./sample-mode.js";

export const RIGHT_XP = 10;
export const RECALL_XP = 20; // typed, said or written from memory, not picked from what's there
export const HINT_XP = 5;
export const DUE_XP = 5; // on top, for something it was time to bring back
export const FINISH_XP = 20;
export const READ_XP = 5; // a line of a story
export const COMBO_SHOWS = 3; // in a row before it's said
export const COMBO_MOST = 10; // XP a combo adds to an answer, at most
export const GOALS = [
  { xp: 100, name: "Chill" },
  { xp: 200, name: "Normal" },
  { xp: 350, name: "Hard" },
  { xp: 600, name: "Insane" },
];
const GOAL = 200;
export const BOOST_MINUTES = 15;
const CHEST_CHANCE = 0.25;
const CHEST_ANSWERS = 5; // answers a session needs before it can hold one
const DAY_XP_MOST = 1_000_000;

/**
 * What an answer wins: outcome "right" | "hint" | "wrong", combo the right answers in a row with this one. recall: it came from memory (typed,
 * said, written), so it's worth double a tap; due: it was time to bring it back.
 */
export function xpFor(outcome, combo, { double = false, recall = false, due = false } = {}) {
  if (outcome === "wrong") return 0;
  const xp = (outcome === "hint" ? HINT_XP : recall ? RECALL_XP : RIGHT_XP) + (due && outcome === "right" ? DUE_XP : 0) + Math.min(COMBO_MOST, Math.max(0, combo - 1));
  return double ? xp * 2 : xp;
}

/** The XP from a level to the next: quick at first, 1,000 at most. */
export const levelSize = (level) => Math.min(1000, 100 + 50 * (level - 1));

/** The level a total makes: { level, into, size } (into: XP into it; size: what it takes). */
export function levelOf(total) {
  let level = 1;
  let into = Math.max(0, Math.floor(total));
  while (into >= levelSize(level)) into -= levelSize(level++);
  return { level, into, size: levelSize(level) };
}

/** What a finished session's chest holds, or null: always one when it closed the day's goal, else one in four. */
export function rollChest({ answers, closedGoal, won = [], random = Math.random }) {
  if (answers < CHEST_ANSWERS || (!closedGoal && random() >= CHEST_CHANCE)) return null;
  const left = SECRET_THEMES.filter((theme) => !won.includes(theme.id));
  const roll = random();
  if (left.length && roll < 0.2) return { win: "theme", what: left[Math.floor(random() * left.length)].id };
  if (roll < 0.5) return { win: "boost", what: BOOST_MINUTES };
  return { win: "xp", what: [25, 50, 50, 100][Math.floor(random() * 4)] };
}

// ---------- what's kept ----------

const KEY = sampleKey("lx.xp.v1");
const listeners = new Set();
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (saved && typeof saved === "object") return { things: saved.things ?? {}, goal: saved.goal ?? null, wear: saved.wear ?? null };
  } catch {}
  return { things: {}, goal: null, wear: null };
}
let kept = load();
wearOutfit(kept.wear?.what);
function save() {
  wearOutfit(kept.wear?.what);
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Private browsing: it lasts for this visit.
  }
  for (const fn of listeners) fn();
}
if (typeof addEventListener === "function") {
  addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    kept = load();
    wearOutfit(kept.wear?.what);
    for (const fn of listeners) fn();
  });
}
/** Calls fn whenever it changes (here, in another tab, or from a sync). Returns a function that stops it. */
export function onXpChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const hex16 = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
const worth = (thing) => thing.xp ?? (thing.win === "xp" ? thing.what : 0);

/** When double XP ends (a time), or 0 when it isn't on. */
export function boostUntil(now = Date.now()) {
  let until = 0;
  for (const thing of Object.values(kept.things)) if (thing.win === "boost" && thing.at <= now) until = Math.max(until, thing.at + thing.what * 60_000);
  return until > now ? until : 0;
}

/** The secret themes chests have given you, by id. */
export const wonThemes = () => [...new Set(Object.values(kept.things).filter((thing) => thing.win === "theme").map((thing) => thing.what))];

/** Everything the screens show: { total, today, goal, level, into, size, boost }. */
export function xpNow(now = Date.now()) {
  const day = dayKey(now);
  let total = 0;
  let today = 0;
  for (const thing of Object.values(kept.things)) {
    total += worth(thing);
    if (thing.day === day) today += worth(thing);
  }
  const { level, into, size } = levelOf(total);
  return { total, today, goal: kept.goal?.xp ?? GOAL, level, into, size, rank: rankOf(level).name, boost: boostUntil(now), coins: coinsNow(now) };
}

// ---------- coins (study/shop.js, study/table.js) ----------

// What a star pays: a unit's or a row of letters' the same, a whole script of gold letters more (study/letters.js GRAND).
const grandOf = (key) => GRAND.find((one) => key === `star:ja:${one.id}`);
const starPays = (key) => grandOf(key)?.pays ?? STAR.pays;
const bought = (what) => Object.entries(kept.things).filter(([key, thing]) => key.startsWith("buy:") && thing.what === what).map(([, thing]) => thing);
/** The XP won on each day. */
function perDay() {
  const days = {};
  for (const thing of Object.values(kept.things)) if (worth(thing)) days[thing.day] = (days[thing.day] ?? 0) + worth(thing);
  return days;
}
/** The bet made last, and how it stands: { day, goal, state, met }, or null. */
export function betStands(now = Date.now()) {
  const last = bought(BET.what).sort((a, b) => b.at - a.at)[0];
  return last ? { ...last, ...betNow(last, perDay(), dayKey(now)) } : null;
}
/** The coins you have. */
export function coinsNow(now = Date.now()) {
  let coins = 0;
  for (const [key, thing] of Object.entries(kept.things)) {
    if (key.startsWith("buy:")) coins -= thing.cost;
    else if (key.startsWith("table:")) coins += thing.pay - thing.bet;
    else if (key.startsWith("boss:")) coins += BOSS.pays;
    else if (key.startsWith("star:")) coins += starPays(key);
    else if (key.startsWith("quest:")) coins += key.endsWith(":chest") ? 0 : QUEST.pays;
    else if (key.startsWith("speed:")) coins += SPEED.pays;
    else if (key.startsWith("fixed:")) coins += thing.n * FIX.pays;
    else coins += thing.win === "coins" ? thing.what : worth(thing);
  }
  const bets = bought(BET.what);
  if (bets.length) {
    const days = perDay();
    for (const bet of bets) if (betNow(bet, days, dayKey(now)).state === "won") coins += BET.pays;
  }
  return Math.max(0, coins);
}
/** The days streak freezes were bought on, first first (know/streak.js uses them up). */
export const freezeDays = () => bought(FREEZE.what).map((thing) => thing.day).sort();
/** What's yours of the shop's outfits and themes: "outfit:<id>", "theme:<id>". */
export const owned = (what) => bought(what).length > 0 || (what.startsWith("outfit:") && wonOutfits().includes(what.slice(7)));
/** The outfits bosses left behind, and those gold letters gave, by id. */
export const wonOutfits = () => [...new Set(Object.entries(kept.things).map(([key, thing]) => (key.startsWith("boss:") ? thing.what : grandOf(key)?.outfit)).filter(Boolean))];
export const ownedThemes = () => [...PRICES.keys()].filter((what) => what.startsWith("theme:") && owned(what)).map((what) => what.slice(6));
export const wearing = () => kept.wear?.what || null;

/** Buys one thing. Returns { ok: true, chest? } or { ok: false } when there aren't the coins for it (or it's yours already). */
export function buy(what) {
  const cost = PRICES.get(what);
  if (cost === undefined || coinsNow() < cost) return { ok: false };
  if (what.includes(":") && owned(what)) return { ok: false };
  if (what === BET.what && betStands()?.state === "on") return { ok: false };
  add("buy", { what, cost, ...(what === BET.what ? { goal: kept.goal?.xp ?? GOAL } : {}) });
  let chest = null;
  if (what === CHEST.what) {
    chest = rollBought({ won: wonThemes(), minutes: BOOST_MINUTES });
    add("chest", chest);
  }
  if (what.startsWith("outfit:")) kept.wear = { at: Date.now(), what: what.slice(7) };
  save();
  return { ok: true, chest };
}
/** Puts an outfit of yours on Tinta, or none (null). */
export function wear(id) {
  if (id && !owned(`outfit:${id}`)) return;
  kept.wear = { at: Date.now(), what: id ?? "" };
  save();
}

// ---------- bosses, stars and kanji (study/trial.js, study/kanji.js) ----------

/** Whether this week's boss is beaten. */
export const bossBeaten = (now = Date.now()) => Boolean(kept.things[`boss:${mondayOf(dayKey(now))}`]);
/** This week's boss beaten: its coins, and the outfit it wore when it's new (Tinta puts it on). Returns { coins, outfit } or null when it was already. */
export function beatBoss(id, now = Date.now()) {
  const key = `boss:${mondayOf(dayKey(now))}`;
  if (kept.things[key]) return null;
  const outfit = BOSSES.some((boss) => boss.id === id) && !wonOutfits().includes(id) ? id : "";
  kept.things[key] = { at: now, day: dayKey(now), what: outfit };
  if (outfit) kept.wear = { at: now, what: outfit };
  save();
  return { coins: BOSS.pays, outfit: outfit || null };
}
export const hasStar = (lang, unit) => Boolean(kept.things[`star:${lang}:${unit}`]);
/** A unit's gold star, once. Returns { coins } or null when it's had. */
export function giveStar(lang, unit, now = Date.now()) {
  const key = `star:${lang}:${unit}`;
  if (!THING.test(key) || kept.things[key]) return null;
  kept.things[key] = { at: now, day: dayKey(now) };
  const outfit = grandOf(key)?.outfit;
  if (outfit) kept.wear = { at: now, what: outfit };
  save();
  return { coins: starPays(key) };
}
/** How many gold stars a language has: its units' (a letters row all gold and a story read are kept as ones too, and aren't counted here). */
export const stars = (lang) => Object.keys(kept.things).filter((key) => key.startsWith(`star:${lang}:`) && !/:(letters|stories)\//.test(key)).length;
const kanjiKept = () => Object.entries(kept.things).filter(([key]) => key.startsWith("kanji:"));
/** How many kanji you've learned at all, and how many are due by a day. */
export const kanjiLearned = () => kanjiKept().length;
export const kanjiDue = (today) => kanjiKept().filter(([, one]) => isDue(one, today)).length;
/** XP won outside a session (hands-free listening). */
export function bankXp(xp) {
  add("xp", { xp: Math.round(xp) });
  save();
}
/** The day each kanji was first learned. */
export const kanjiFirstDays = () => kanjiKept().map(([, one]) => one.since).filter(Boolean);
/** Where a kanji stands: { box, due }, or null when it's new. */
export const kanjiAt = (k) => kept.things[`kanji:${k}`] ?? null;
export function setKanji(k, { box, due }, now = Date.now()) {
  const key = `kanji:${k}`;
  if (!THING.test(key)) return;
  kept.things[key] = { at: Math.max(now, (kept.things[key]?.at ?? 0) + 1), day: dayKey(now), since: kept.things[key] ? (kept.things[key].since ?? kept.things[key].day) : dayKey(now), box, due };
  save();
}

// ---------- quests and speed rounds (study/quests.js) ----------

/** What today has counted, on every device: { right, combo, … }. */
export function tallyToday(now = Date.now()) {
  const day = dayKey(now);
  const out = Object.fromEntries(Object.keys(TALLY).map((what) => [what, 0]));
  for (const [key, thing] of Object.entries(kept.things)) {
    if (!key.startsWith(`tally:${day}:`)) continue;
    for (const [what, n] of Object.entries(thing.n)) if (TALLY[what]) out[what] = TALLY[what] === "most" ? Math.max(out[what], n) : out[what] + n;
  }
  return out;
}
const TALLY_MOST = 100_000;
/** Counts toward today's quests: { right: 12, combo: 5, … }. */
export function addTally(counts, now = Date.now()) {
  const more = Object.entries(counts).filter(([what, n]) => TALLY[what] && n > 0);
  if (!more.length) return;
  const day = dayKey(now);
  const key = `tally:${day}:${deviceTag() ?? "00000000"}`;
  const was = kept.things[key] ?? { at: 0, n: {} };
  const n = { ...was.n };
  for (const [what, add] of more) n[what] = Math.min(TALLY_MOST, Math.round(TALLY[what] === "most" ? Math.max(n[what] ?? 0, add) : (n[what] ?? 0) + add));
  kept.things[key] = { at: Math.max(now, was.at + 1), day, n };
  save();
}
/** A day's quests as they were picked (["combo:10", …]), or null. */
export const questsOf = (day) => kept.things[`quests:${day}`]?.what ?? null;
export function keepQuests(day, what, now = Date.now()) {
  if (kept.things[`quests:${day}`]) return;
  kept.things[`quests:${day}`] = { at: now, day, what };
  save();
}
export const questDone = (day, id) => Boolean(kept.things[`quest:${day}:${id}`]);
/** Keeps the quests done now, each once: they've paid. */
export function payQuests(day, ids, now = Date.now()) {
  const fresh = ids.filter((id) => !questDone(day, id));
  for (const id of fresh) kept.things[`quest:${day}:${id}`] = { at: now, day };
  if (fresh.length) save();
}
/** The chest for a day's three quests: what it holds, or null when it's been opened. */
export function openQuestChest(day, now = Date.now()) {
  if (questDone(day, "chest")) return null;
  kept.things[`quest:${day}:chest`] = { at: now, day };
  const chest = rollChest({ answers: CHEST_ANSWERS, closedGoal: true, won: wonThemes() });
  add("chest", chest, now);
  save();
  return chest;
}
/** Your best speed round (0: none yet). */
export const speedBest = () => Object.keys(kept.things).reduce((best, key) => (key.startsWith("speed:") ? Math.max(best, Number(key.slice(6))) : best), 0);
/** A round's score kept, when it's a new best: { coins }, else null. */
export function keepSpeed(score, now = Date.now()) {
  if (score <= speedBest() || score > 999) return null;
  kept.things[`speed:${score}`] = { at: now, day: dayKey(now) };
  save();
  return { coins: SPEED.pays };
}

/** Pays for the mistakes fixed on a day, as many as it now counts, each once: { fixed, coins } just now. */
export function payFixes(day, n, now = Date.now()) {
  const key = `fixed:${day}`;
  const had = kept.things[key]?.n ?? 0;
  const paid = Math.min(FIX.most, n);
  if (paid <= had) return { fixed: 0, coins: 0 };
  kept.things[key] = { at: Math.max(now, (kept.things[key]?.at ?? 0) + 1), day, n: paid };
  save();
  return { fixed: paid - had, coins: (paid - had) * FIX.pays };
}

/** The table today, on every device: hands dealt. */
export const handsToday = (now = Date.now()) => Object.entries(kept.things).reduce((sum, [key, thing]) => (key.startsWith("table:") && thing.day === dayKey(now) ? sum + thing.hands : sum), 0);
/** Coins put down at the table (hands: a hand dealt with them) or paid back, on this device's record for the day. */
export function atTable({ hands = 0, bet = 0, pay = 0 }, now = Date.now()) {
  if (bet > coinsNow(now)) return false;
  const day = dayKey(now);
  const key = `table:${day}:${deviceTag() ?? "00000000"}`;
  const was = kept.things[key] ?? { hands: 0, bet: 0, pay: 0 };
  kept.things[key] = { at: Math.max(now, (was.at ?? 0) + 1), day, hands: was.hands + hands, bet: was.bet + bet, pay: was.pay + pay };
  save();
  return true;
}

/** Chooses the daily goal. */
export function setGoal(xp) {
  kept.goal = { at: Date.now(), xp };
  save();
}

const add = (kind, thing, at = Date.now()) => {
  kept.things[`${kind}:${hex16()}`] = { at, day: dayKey(at), ...thing };
};

/**
 * One session's game: answer() as each is answered; finish() at its summary, or leave() when it's closed before that. count(what, n) counts
 * toward the day's quests (study/quests.js TALLY). quick: a speed round, a tap a second: a few XP each, no combo, no chance of a chest.
 */
export function xpRun({ quick = false } = {}) {
  let combo = 0;
  let best = 0;
  let earned = 0;
  let answers = 0;
  let banked = false;
  const tally = {};
  const count = (what, n = 1) => (tally[what] = TALLY[what] === "most" ? Math.max(tally[what] ?? 0, n) : (tally[what] ?? 0) + n);
  return {
    count,
    /** A story's line read, the first time through (study/stories-ui.js). */
    read() {
      answers++;
      earned += READ_XP * (boostUntil() ? 2 : 1);
    },
    /** Returns { xp, combo }: what this answer won, and how many are right in a row now. */
    answer(outcome, { recall = false, due = false } = {}) {
      answers++;
      if (quick) {
        const xp = outcome === "wrong" ? 0 : SPEED.xp * (boostUntil() ? 2 : 1);
        earned += xp;
        return { xp, combo: 0 };
      }
      combo = outcome === "wrong" ? 0 : combo + 1;
      best = Math.max(best, combo);
      const xp = xpFor(outcome, combo, { double: Boolean(boostUntil()), recall, due });
      earned += xp;
      if (outcome !== "wrong") count("right");
      if (outcome !== "wrong" && recall) count("recall");
      count("combo", combo);
      return { xp, combo };
    },
    combo: () => combo,
    /** Keeps what was won, and rolls for a chest. Returns { earned, best, before, after, closedGoal, chest }. */
    finish() {
      if (banked) return null;
      banked = true;
      const before = xpNow();
      if (!quick) {
        earned += boostUntil() ? FINISH_XP * 2 : FINISH_XP;
        count("sessions");
      }
      if (earned) add("xp", { xp: earned });
      addTally(tally);
      const after = xpNow();
      const closedGoal = before.today < before.goal && after.today >= after.goal;
      const chest = quick && !closedGoal ? null : rollChest({ answers, closedGoal, won: wonThemes() });
      if (chest) add("chest", chest);
      save();
      return { earned, best, before, after, closedGoal, chest };
    },
    leave() {
      if (banked) return;
      banked = true;
      addTally(tally);
      if (!earned) return;
      add("xp", { xp: earned });
      save();
    },
  };
}

// ---------- on your other devices (sync.js) ----------

const THING = /^(?:(xp|chest|buy):[0-9a-f]{16}|(table):\d{4}-\d{2}-\d{2}:[0-9a-f]{8}|(boss):\d{4}-\d{2}-\d{2}|(star):[a-z]{2,3}:[a-z0-9/-]{1,80}|(tally):\d{4}-\d{2}-\d{2}:[0-9a-f]{8}|(quests):\d{4}-\d{2}-\d{2}|(quest):\d{4}-\d{2}-\d{2}:[a-z]{1,12}|(speed):[1-9]\d{0,2}|(fixed):\d{4}-\d{2}-\d{2}|(kanji):\p{Script=Han})$/u;
const whole = (n, most) => Number.isInteger(n) && n > 0 && n <= most;
const only = (value, fields) => value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).sort().join() === fields;

/** Whether a record from another device may be taken: exactly what add() and setGoal() write. */
export function checkXpRecord(record, key) {
  if (!record || record.gone || !Number.isFinite(record.at) || record.at <= 0 || record.at > 8.64e15) return false;
  const v = record.value;
  if (key === "goal") return only(v, "xp") && GOALS.some((goal) => goal.xp === v.xp);
  if (key === "wear") return only(v, "what") && (v.what === "" || [...OUTFITS, ...BOSSES, ...PRIZES].some((outfit) => outfit.id === v.what));
  const named = THING.exec(String(key));
  const kind = named?.slice(1).find(Boolean);
  if (!kind || !isDayKey(v?.day)) return false;
  if (kind === "xp") return only(v, "day,xp") && whole(v.xp, DAY_XP_MOST);
  if (kind === "buy") return PRICES.get(v.what) === v.cost && (v.what === BET.what ? only(v, "cost,day,goal,what") && GOALS.some((goal) => goal.xp === v.goal) : only(v, "cost,day,what"));
  if (kind === "boss") return only(v, "day,what") && mondayOf(key.slice(5)) === key.slice(5) && mondayOf(v.day) === key.slice(5) && (v.what === "" || BOSSES.some((boss) => boss.id === v.what));
  if (kind === "star" || kind === "speed") return only(v, "day");
  if (kind === "fixed") return only(v, "day,n") && key === `fixed:${v.day}` && whole(v.n, FIX.most);
  if (kind === "quest") return only(v, "day") && key.startsWith(`quest:${v.day}:`) && (key.endsWith(":chest") || Boolean(readQuest(`${key.slice(17)}:1`)));
  if (kind === "quests") return only(v, "day,what") && key === `quests:${v.day}` && Array.isArray(v.what) && v.what.length >= 1 && v.what.length <= QUEST.count && v.what.every((one) => typeof one === "string" && readQuest(one));
  if (kind === "tally") return only(v, "day,n") && key.startsWith(`tally:${v.day}:`) && v.n && typeof v.n === "object" && !Array.isArray(v.n) && Object.entries(v.n).every(([what, n]) => Object.hasOwn(TALLY, what) && whole(n, TALLY_MOST));
  if (kind === "kanji") return (only(v, "box,day,due") || (only(v, "box,day,due,since") && isDayKey(v.since))) && Number.isInteger(v.box) && v.box >= 0 && v.box < BOXES.length && isDayKey(v.due);
  if (kind === "table") return only(v, "bet,day,hands,pay") && key.startsWith(`table:${v.day}:`) && [v.hands, v.bet, v.pay].every((n) => n === 0 || whole(n, 1_000_000));
  if (!only(v, "day,what,win")) return false;
  if (v.win === "coins") return whole(v.what, 600);
  if (v.win === "theme") return SECRET_THEMES.some((theme) => theme.id === v.what);
  return v.win === "xp" ? whole(v.what, 100) : v.win === "boost" && v.what === BOOST_MINUTES;
}

let applying = false;
export const xpSync = {
  id: "xp",
  label: "Your XP",
  icon: "flame",
  counted: (n) => `${n.toLocaleString()} ${n === 1 ? "win" : "wins"}`,
  records() {
    const out = {};
    for (const [key, { at, ...value }] of Object.entries(kept.things)) if (THING.test(key)) out[key] = { at, value };
    if (kept.wear) out.wear = { at: kept.wear.at, value: { what: kept.wear.what } };
    if (kept.goal) out.goal = { at: kept.goal.at, value: { xp: kept.goal.xp } };
    return out;
  },
  check: checkXpRecord,
  apply(newer) {
    for (const [key, record] of Object.entries(newer)) {
      if (key === "goal") kept.goal = { at: record.at, xp: record.value.xp };
      else if (key === "wear") kept.wear = { at: record.at, what: record.value.what };
      else if (THING.test(key)) kept.things[key] = { at: record.at, ...record.value };
    }
    applying = true;
    try {
      save();
    } finally {
      applying = false;
    }
    return [];
  },
  onChange: (fn) => onXpChange(() => applying || fn()),
};
registerSync(xpSync);
