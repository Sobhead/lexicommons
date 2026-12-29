// The mistake book as it stands for the language you're learning (study/mistakes.js has the rules): what's in it that can be shown and asked here,
// and the coins for what's come out, paid once a day's count grows (study/xp.js fixed:<day>).

import { addDays, dayKey } from "../know/streak.js";
import { CHUNKS, READINGS, WORDS, cardById, itemById, sentence } from "./content.js";
import { learning } from "./learning.js";
import { bookOf, canTick } from "./mistakes.js";
import { isHeavy, shortMeaning } from "./new-words.js";
import { restartOn } from "./path-place.js";
import { allEvidence, evidenceVersion, langOf } from "./progress.js";
import { payFixes } from "./xp.js";

let kept = null; // { key, book }
function book() {
  const lang = learning();
  const since = restartOn(lang);
  const key = `${lang} ${since} ${evidenceVersion()}`;
  if (kept?.key !== key) {
    // Lessons started over: their answers from before don't count, but a letter's do (progress.js).
    kept = { key, book: bookOf(allEvidence().filter((row) => langOf(row) === lang && (row.at >= since || row.concept?.startsWith("k:")))) };
  }
  return kept.book;
}

/** How one reads here: { text, reading, means }, or null when what it's about isn't on this device (a pack that's off). */
function shown(key) {
  const id = key.slice(2);
  if (key.startsWith("w:")) return WORDS[id] === undefined || isHeavy(id) ? null : { text: id, reading: READINGS[id] ?? null, means: shortMeaning(id) || WORDS[id] };
  if (key.startsWith("c:")) return CHUNKS[id] ? { text: CHUNKS[id].text, reading: null, means: CHUNKS[id].en } : null;
  if (key.startsWith("s:")) {
    const item = itemById.get(id);
    return item ? { text: sentence(item), reading: null, means: item.means, item } : null;
  }
  const card = cardById(id);
  return card ? { text: card.text, reading: card.reading ?? null, means: card.means, card } : null;
}
const withText = (list) => list.map((one) => ({ ...one, shown: shown(one.key) })).filter((one) => one.shown);

/** The book: { open, fixed }, each one with what it shows ({ key, ticks, misses, said, shown: { text, reading, means, item?, card? } }). */
export function mistakesNow() {
  const { open, fixed } = book();
  return { open: withText(open), fixed: withText(fixed.slice(0, 30)) };
}

/** How many are in it, and how many of those can win a tick today: { open, ready }. */
export function mistakeCount(now = Date.now()) {
  const open = withText(book().open);
  return { open: open.length, ready: open.filter((one) => canTick(one, dayKey(now))).length };
}

/** Pays for what's come out today (and yesterday, late), each once: { fixed, coins } just now, or null. */
export function settleFixes(now = Date.now()) {
  const { fixes } = book();
  const today = dayKey(now);
  let fixed = 0;
  let coins = 0;
  for (const day of [addDays(today, -1), today]) {
    const paid = payFixes(day, fixes[day] ?? 0, now);
    fixed += paid.fixed;
    coins += paid.coins;
  }
  return fixed ? { fixed, coins } : null;
}
