// The mistake book (this copy's own): the rules, pure. Everything you got wrong is in it until you've got it right on two different days: one tick
// each. Wrong again, and its ticks start over. Nothing here is kept: it's worked out from your answers (study/progress.js), so it holds what you
// missed before there was a book too. mistakes-now.js reads it for the language you're learning; mistakes-ui.js is the page (#settings/mistakes).

import { dayKey } from "../know/streak.js";

export const TICKS = 2; // days it has to be right on
export const FIX = { pays: 10, most: 20 }; // coins for each one out of the book; most: a day pays for this many
export const FIX_STEPS = 10; // in a session, at most

/**
 * What an answer was about, for the book: { wrong: [keys], right: [keys] }. A key is a word ("w:…"), a phrase ("c:…"), a card ("k:…": a letter)
 * or a sentence ("s:<its id>"). A sentence is in it only when no one word was to blame: its order, or what it says.
 */
export function subjectsOf(rows) {
  const told = rows.filter((row) => row.skill !== "sound" && row.activity !== "marked" && (row.outcome === "right" || row.outcome === "wrong"));
  const of = (outcome, kind) => [...new Set(told.filter((row) => row.outcome === outcome && row.concept?.startsWith(kind)).map((row) => row.concept))];
  // A card: itself, whatever word it's also evidence for. A hint gave the answer, so it's no tick.
  const cards = { wrong: of("wrong", "k:"), right: told.filter((row) => row.help !== "answer" && row.outcome === "right" && row.concept?.startsWith("k:")).map((row) => row.concept) };
  if (cards.wrong.length || cards.right.length) return cards;
  const item = rows.find((row) => row.item)?.item;
  const words = of("wrong", "w:");
  const missed = told.some((row) => row.outcome === "wrong") || rows.some((row) => row.slip);
  const hinted = told.some((row) => row.help === "answer");
  const right = hinted ? [] : of("right", "w:");
  if (item) return { wrong: words.length ? words : missed ? [`s:${item}`] : [], right: missed || hinted || !told.length ? right : [...right, `s:${item}`] };
  return { wrong: [...words, ...of("wrong", "c:")], right: [...right, ...(hinted ? [] : of("right", "c:"))] };
}

/**
 * The book, from one language's answers in time order (normalized rows): { open, fixed, fixes }.
 * open: what's still in it, [{ key, misses (ever), at (the last miss), ticks: [days], said (what you answered, when it's known), item, activity }],
 * newest first. fixed: what's come out and stayed out, the same with fixedAt, newest first. fixes: how many came out on each day { day: n }.
 */
export function bookOf(rows) {
  const answers = new Map();
  for (const row of rows) {
    const key = `${row.at}|${row.item ?? row.concept}`;
    const one = answers.get(key);
    if (one) one.push(row);
    else answers.set(key, [row]);
  }
  const book = new Map();
  const fixes = {};
  for (const answer of answers.values()) {
    const { wrong, right } = subjectsOf(answer);
    if (!wrong.length && !right.length) continue;
    const { at, activity, item } = answer[0];
    const said = answer.find((row) => row.said)?.said ?? null;
    for (const key of wrong) {
      const was = book.get(key);
      book.set(key, { key, misses: (was?.misses ?? 0) + 1, at, ticks: [], said: said ?? (was && !was.fixedAt ? was.said : null), item: item ?? null, activity });
    }
    for (const key of right) {
      const one = book.get(key);
      if (!one || one.fixedAt || wrong.includes(key)) continue;
      const day = dayKey(at);
      if (one.ticks.includes(day)) continue;
      one.ticks.push(day);
      if (one.ticks.length < TICKS) continue;
      one.fixedAt = at;
      fixes[day] = (fixes[day] ?? 0) + 1;
    }
  }
  const all = [...book.values()];
  return { open: all.filter((one) => !one.fixedAt).sort((a, b) => b.at - a.at), fixed: all.filter((one) => one.fixedAt).sort((a, b) => b.fixedAt - a.fixedAt), fixes };
}

/** Whether one can win a tick today: it hasn't had today's. */
export const canTick = (one, today) => !one.ticks.includes(today);

/** What a session asks, of those that can win a tick today: the ones a tick from coming out first, then what you missed most lately. */
export const toFix = (open, today, most = FIX_STEPS) =>
  open
    .filter((one) => canTick(one, today))
    .sort((a, b) => b.ticks.length - a.ticks.length || b.at - a.at)
    .slice(0, most);
