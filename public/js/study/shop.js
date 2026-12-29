// The shop's rules (this copy's own), pure: what there is to buy with coins, what a bought chest holds, how a double-or-nothing bet stands,
// and the rank a level has. A coin comes with every XP and spending one never takes XP or a level away. What you've bought is kept with your XP
// (study/xp.js: buy:<id>), so every device works out the same purse. No money buys anything here.

import { SECRET_THEMES, SHOP_THEMES } from "../lx/theme-presets.js";
import { addDays } from "../know/streak.js";

export const FREEZE = { what: "freeze", cost: 500, most: 2 };
export const CHEST = { what: "chest", cost: 400 };
export const BET = { what: "bet", cost: 200, pays: 400, days: 7 };
/** What Tinta can wear (character/outfit-art.js draws them). */
export const OUTFITS = [
  { id: "headband", name: "Ninja headband", cost: 300 },
  { id: "shades", name: "Sunglasses", cost: 400 },
  { id: "kasa", name: "Straw hat", cost: 500 },
  { id: "headphones", name: "Headphones", cost: 600 },
  { id: "cat", name: "Cat ears", cost: 800 },
  { id: "oni", name: "Demon horns", cost: 1000 },
  { id: "kabuto", name: "Samurai helmet", cost: 1500 },
  { id: "crown", name: "Crown", cost: 2000 },
];
/** What each theme only the shop sells costs. */
export const THEME_COST = 1500;

/** Everything on sale, by what it's called in a purchase: "freeze", "chest", "bet", "outfit:<id>", "theme:<id>" → its price. */
export const PRICES = new Map([
  ...[FREEZE, CHEST, BET].map((one) => [one.what, one.cost]),
  ...OUTFITS.map((one) => [`outfit:${one.id}`, one.cost]),
  ...SHOP_THEMES.map((one) => [`theme:${one.id}`, THEME_COST]),
]);

/** What a bought chest holds: a secret theme more often than a found one, else double XP or coins (never worth buying for the coins alone). */
export function rollBought({ won = [], random = Math.random, minutes }) {
  const left = SECRET_THEMES.filter((theme) => !won.includes(theme.id));
  const roll = random();
  if (left.length && roll < 0.4) return { win: "theme", what: left[Math.floor(random() * left.length)].id };
  if (roll < 0.65) return { win: "boost", what: minutes };
  return { win: "coins", what: [200, 300, 300, 600][Math.floor(random() * 4)] };
}

/**
 * How a bet stands: bet { day, goal } (the day it was made, the daily goal then), perDay the XP of each day. The goal met on each of its 7
 * days, the first the day it was made. { state: "on" | "won" | "lost", met: days met }.
 */
export function betNow(bet, perDay, today) {
  let met = 0;
  for (let i = 0; i < BET.days; i++) {
    const day = addDays(bet.day, i);
    if (day > today) break;
    if ((perDay[day] ?? 0) >= bet.goal) met++;
    else if (day < today) return { state: "lost", met };
  }
  return { state: met === BET.days ? "won" : "on", met };
}

export const RANKS = [
  [1, "Rookie"],
  [5, "Tourist"],
  [10, "Ramen Regular"],
  [20, "Ronin"],
  [35, "Samurai"],
  [50, "Shogun"],
];
/** A level's rank, and the next: { name, next: { level, name } | null }. */
export function rankOf(level) {
  const at = RANKS.findLastIndex(([from]) => level >= from);
  const next = RANKS[at + 1];
  return { name: RANKS[Math.max(0, at)][1], next: next ? { level: next[0], name: next[1] } : null };
}
