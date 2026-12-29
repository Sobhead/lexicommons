// Boss fights and prove-it tests (this copy's own): the rules, pure. Both are sessions with no hints and three lives (plan.js modes "boss" and
// "test"; session.js draws them). A boss is Tinta dressed up, one a week, made of the words you miss most: beat it for coins and what it wears,
// which the shop never sells. A test is a finished unit asked by typing and listening alone, for the unit's gold star. What you've won is kept
// with your XP (study/xp.js: boss:<monday>, star:<language>:<unit>).

import { addDays } from "../know/streak.js";

export const LIVES = 3;
export const QUESTIONS = 10;
/** Right answers a trial of this many questions takes: all but the misses the lives allow. */
export const needOf = (questions) => Math.max(1, questions - (LIVES - 1));

export const BOSS = { pays: 300, least: 6 }; // least: words you've started before there's a boss
export const STAR = { pays: 100, least: 5 }; // least: questions a unit has to give

/** The bosses, in the order they come, and the outfit each leaves behind (character/outfit-art.js draws them). */
export const BOSSES = [
  { id: "kitsune", outfit: "Fox mask", name: "Fox Tinta", ja: "狐", kana: "きつね", means: "fox", says: "Every word you got wrong? I kept it." },
  { id: "tengu", outfit: "Tengu mask", name: "Tengu Tinta", ja: "天狗", kana: "てんぐ", means: "tengu, a long-nosed mountain spirit", says: "I can smell a wrong answer from here." },
  { id: "tanuki", outfit: "Tanuki leaf", name: "Tanuki Tinta", ja: "狸", kana: "たぬき", means: "raccoon dog", says: "One leaf on my head and you forget everything." },
  { id: "ryu", outfit: "Dragon horns", name: "Dragon Tinta", ja: "竜", kana: "りゅう", means: "dragon", says: "Bring rice. You'll be here a while." },
];

/** The Monday a day's week starts on (day keys, know/streak.js). */
export function mondayOf(day) {
  const [y, m, d] = day.split("-").map(Number);
  return addDays(day, -((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7));
}

/** The boss this week: the first whose outfit you haven't won, else one a week in turn. */
export function bossOf(monday, won = []) {
  return BOSSES.find((boss) => !won.includes(boss.id)) ?? BOSSES[Math.floor(Date.parse(`${monday}T00:00:00Z`) / 604_800_000) % BOSSES.length];
}

/** A trial as it goes: answered(right) moves it; over: "won" once enough are right, "lost" once the lives are gone, else null. */
export function trialRun(questions) {
  const need = needOf(questions);
  let hits = 0;
  let lives = LIVES;
  const over = () => (hits >= need ? "won" : lives < 1 ? "lost" : null);
  return {
    need,
    answered(right) {
      if (!over()) right ? hits++ : lives--;
      return over();
    },
    over,
    hits: () => hits,
    lives: () => lives,
  };
}

/**
 * The words a boss is made of, worst first: rows of evidence ({ concept, outcome, at }), each miss worth less the older it is (half after two
 * weeks), a right answer since taking a little off. Only words and phrases.
 */
export function mostMissed(rows, now) {
  const scores = new Map();
  for (const { concept, outcome, at } of rows) {
    if (!/^[wc]:/.test(concept ?? "") || (outcome !== "wrong" && outcome !== "right")) continue;
    const worth = 0.5 ** ((now - at) / (14 * 86_400_000));
    scores.set(concept, (scores.get(concept) ?? 0) + (outcome === "wrong" ? worth : -0.25 * worth));
  }
  return [...scores].filter(([, score]) => score > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([unit]) => unit);
}
