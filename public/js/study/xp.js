// The game on top of studying (this copy's own): XP for every right answer, a combo, levels, a daily goal, chests. The rules are pure
// functions; what you've won is kept on this device and in your account's copy (sync.js kind "xp"), so every device adds up the same.
//   xp:<id>     what one session won: { at, day, xp }
//   chest:<id>  what a chest held: { at, day, win: "xp" | "boost" | "theme", what: XP, minutes, or a theme's id }
//   goal        the daily goal you chose: { at, xp }
// Nothing here changes what you know: the scheduler (progress.js) never reads it.

import { dayKey, isDayKey } from "../know/streak.js";
import { registerSync } from "../sync.js";
import { SECRET_THEMES } from "../lx/theme-presets.js";
import { sampleKey } from "./sample-mode.js";

export const RIGHT_XP = 10;
export const HINT_XP = 5;
export const FINISH_XP = 20;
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

/** What an answer wins: outcome "right" | "hint" | "wrong", combo the right answers in a row with this one. */
export function xpFor(outcome, combo, { double = false } = {}) {
  if (outcome === "wrong") return 0;
  const xp = (outcome === "hint" ? HINT_XP : RIGHT_XP) + Math.min(COMBO_MOST, Math.max(0, combo - 1));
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
    if (saved && typeof saved === "object") return { things: saved.things ?? {}, goal: saved.goal ?? null };
  } catch {}
  return { things: {}, goal: null };
}
let kept = load();
function save() {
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
  return { total, today, goal: kept.goal?.xp ?? GOAL, ...levelOf(total), boost: boostUntil(now) };
}

/** Chooses the daily goal. */
export function setGoal(xp) {
  kept.goal = { at: Date.now(), xp };
  save();
}

const add = (kind, thing, at = Date.now()) => {
  kept.things[`${kind}:${hex16()}`] = { at, day: dayKey(at), ...thing };
};

/** One session's game: answer() as each is answered; finish() at its summary, or leave() when it's closed before that. */
export function xpRun() {
  let combo = 0;
  let best = 0;
  let earned = 0;
  let answers = 0;
  let banked = false;
  return {
    /** Returns { xp, combo }: what this answer won, and how many are right in a row now. */
    answer(outcome) {
      answers++;
      combo = outcome === "wrong" ? 0 : combo + 1;
      best = Math.max(best, combo);
      const xp = xpFor(outcome, combo, { double: Boolean(boostUntil()) });
      earned += xp;
      return { xp, combo };
    },
    combo: () => combo,
    /** Keeps what was won, and rolls for a chest. Returns { earned, best, before, after, closedGoal, chest }. */
    finish() {
      if (banked) return null;
      banked = true;
      const before = xpNow();
      earned += boostUntil() ? FINISH_XP * 2 : FINISH_XP;
      add("xp", { xp: earned });
      const after = xpNow();
      const closedGoal = before.today < before.goal && after.today >= after.goal;
      const chest = rollChest({ answers, closedGoal, won: wonThemes() });
      if (chest) add("chest", chest);
      save();
      return { earned, best, before, after, closedGoal, chest };
    },
    leave() {
      if (banked || !earned) return;
      banked = true;
      add("xp", { xp: earned });
      save();
    },
  };
}

// ---------- on your other devices (sync.js) ----------

const THING = /^(xp|chest):[0-9a-f]{16}$/;
const whole = (n, most) => Number.isInteger(n) && n > 0 && n <= most;
const only = (value, fields) => value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).sort().join() === fields;

/** Whether a record from another device may be taken: exactly what add() and setGoal() write. */
export function checkXpRecord(record, key) {
  if (!record || record.gone || !Number.isFinite(record.at) || record.at <= 0 || record.at > 8.64e15) return false;
  const v = record.value;
  if (key === "goal") return only(v, "xp") && GOALS.some((goal) => goal.xp === v.xp);
  const kind = THING.exec(String(key))?.[1];
  if (!kind || !isDayKey(v?.day)) return false;
  if (kind === "xp") return only(v, "day,xp") && whole(v.xp, DAY_XP_MOST);
  if (!only(v, "day,what,win")) return false;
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
    if (kept.goal) out.goal = { at: kept.goal.at, value: { xp: kept.goal.xp } };
    return out;
  },
  check: checkXpRecord,
  apply(newer) {
    for (const [key, record] of Object.entries(newer)) {
      if (key === "goal") kept.goal = { at: record.at, xp: record.value.xp };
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
