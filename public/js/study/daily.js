// How much new a day (this copy's own): the letters, kanji and words you chose to learn a day (settings.js daily.*, 0: no limit), and how many
// today has brought. What's new counts once it's been asked, not when it's only been shown. Reaching it stops new ones coming by themselves
// (a script's letters: study/deck.js; words: the plan and Home's next step; kanji: kanji-ui.js); going over what you know never stops.

import { dayKey } from "../know/streak.js";
import { wordEntries } from "../know/word-index.js";
import { learning } from "./learning.js";
import { studiedUnits, unitEvidence, unitState } from "./progress.js";
import { getStudySettings } from "./settings.js";

export const DAILY_CHOICES = {
  letters: [3, 5, 10, 15, 20, 0],
  kanji: [2, 5, 10, 15, 20, 0],
  words: [5, 10, 15, 20, 30, 0],
};
const standing = (goal, done) => ({ goal, done, left: goal ? Math.max(0, goal - done) : Infinity, reached: goal > 0 && done >= goal });

/** Letters: of the packs that teach the language's script (their ids). { goal, done, left, reached } */
export function lettersToday(packIds, now = Date.now()) {
  const { letters: goal } = getStudySettings().daily;
  if (!goal) return standing(0, 0);
  const lang = learning();
  const today = dayKey(now);
  let done = 0;
  for (const unit of studiedUnits(lang)) {
    if (!packIds.some((id) => unit.startsWith(`k:${id}/`))) continue;
    const { firstAt } = unitState(unit, { lang, now });
    if (firstAt && dayKey(firstAt) === today) done++;
  }
  return standing(goal, done);
}

/** Words and phrases first asked today, but for the ones you said you knew (a lesson skipped). { goal, done, left, reached } */
export function wordsToday(now = Date.now()) {
  const { words: goal } = getStudySettings().daily;
  if (!goal) return standing(0, 0);
  const lang = learning();
  const today = dayKey(now);
  const done = wordEntries({ lang }).filter((entry) => entry.firstAt && dayKey(entry.firstAt) === today && unitEvidence(entry.unit, lang).some((row) => (row.outcome === "right" || row.outcome === "wrong") && row.activity !== "marked")).length;
  return standing(goal, done);
}

/** Kanji: learned is each one's first day (study/xp.js kanjiFirstDays). { goal, done, left, reached } */
export function kanjiToday(firstDays, now = Date.now()) {
  const today = dayKey(now);
  return standing(getStudySettings().daily.kanji, firstDays.filter((day) => day === today).length);
}
