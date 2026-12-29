// Today's quests as they stand (study/quests.js has the rules, study/xp.js keeps them): picked the first time they're looked at in a day, from
// what you can do by then, and paid as what the day has counted reaches them.

import { addDays, dayKey } from "../know/streak.js";
import { lessonsFinished } from "./done.js";
import { learning } from "./learning.js";
import { alikeReady, letterUnit } from "./letters.js";
import { mistakeCount } from "./mistakes-now.js";
import { allPacks } from "./packs.js";
import { pathLessons } from "./path.js";
import { lessonFinished } from "./plan.js";
import { unitState } from "./progress.js";
import { storiesWaiting } from "./stories.js";
import { QUEST, pickQuests, readQuest } from "./quests.js";
import { keepQuests, kanjiLearned, payQuests, questDone, questsOf, speedBest, tallyToday } from "./xp.js";

/** Japanese's letters as the deck has them, each with whether you've met it: [{ card, met }]; [] until the deck is on this device. */
export function lettersMet() {
  const deck = learning() === "ja" ? allPacks().find((pack) => pack.id === "kana-ja") : null;
  return (deck?.items ?? []).map((card) => {
    const state = unitState(letterUnit(card.id), { lang: "ja" });
    return { card, met: !state.isNew || Boolean(state.met) };
  });
}

/** What you can be asked for today, or null while it can't be known (Japanese's letters still on their way here). */
function canNow() {
  const japanese = learning() === "ja";
  const letters = lettersMet();
  if (japanese && !letters.length) return null;
  const met = new Set(letters.filter((one) => one.met).map((one) => one.card.text));
  return {
    deck: letters.length > 0,
    letters: met.size,
    alike: alikeReady(met).length > 0,
    lesson: pathLessons().some((lesson) => !lesson.full && !lessonFinished(lesson)),
    lessons: lessonsFinished().size,
    stories: storiesWaiting(),
    mistakes: mistakeCount().ready,
    kanji: japanese ? kanjiLearned() : 0,
    best: speedBest(),
  };
}

/** Today's quests, picked if they weren't, and paid where they've been reached. Returns those paid just now: [{ text, … }]. */
export function settleQuests(now = Date.now()) {
  const day = dayKey(now);
  if (!questsOf(day)) {
    const can = canNow();
    if (!can) return [];
    keepQuests(day, pickQuests(day, can, questsOf(addDays(day, -1)) ?? []), now);
  }
  const tally = tallyToday(now);
  const reached = (questsOf(day) ?? []).map(readQuest).filter((quest) => quest && tally[quest.id] >= quest.need && !questDone(day, quest.id));
  if (reached.length) payQuests(day, reached.map((quest) => quest.id), now);
  return reached;
}

const allDone = (day) => {
  const quests = questsOf(day);
  return Boolean(quests?.length) && quests.every((kept) => questDone(day, readQuest(kept)?.id));
};

/** What Home shows: { day, quests: [{ text, mark, href, need, have, done }], chest: the day whose chest waits, or null }, or null before they're picked. */
export function questsNow(now = Date.now()) {
  const day = dayKey(now);
  const kept = questsOf(day);
  if (!kept) return null;
  const tally = tallyToday(now);
  const quests = kept.map(readQuest).filter(Boolean).map((quest) => {
    const done = questDone(day, quest.id);
    return { ...quest, done, have: done ? quest.need : Math.min(quest.need, tally[quest.id]) };
  });
  // A chest nobody opened waits a week.
  const waiting = Array.from({ length: 7 }, (_, i) => addDays(day, -i)).find((one) => allDone(one) && !questDone(one, "chest"));
  return { day, quests, all: quests.length === QUEST.count && quests.every((quest) => quest.done), chest: waiting ?? null };
}
