// Training (this copy's own): Study's doors to the boss fight, the kanji trainer, the prove-it tests, hands-free listening and the themed word
// packs, with the pages that list the tests (#settings/tests) and the packs (#settings/wordpacks). The rules are study/trial.js and
// study/kanji.js; kanji-ui.js and handsfree-ui.js are the other two pages.

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import { icon } from "../lx/icons.js";
import { contentLanguage, onContentChange } from "./content.js";
import { pathLessons } from "./path.js";
import { bossSize, lessonFinished, unitTests } from "./plan.js";
import { BOSS, LIVES, STAR, bossOf, mondayOf } from "./trial.js";
import { dayKey } from "../know/streak.js";
import { mistakeCount } from "./mistakes-now.js";
import { storiesNow } from "./stories.js";
import { bossBeaten, hasStar, kanjiDue, kanjiLearned, onXpChange, speedBest, stars, wonOutfits } from "./xp.js";
import { bossFace } from "./xp-ui.js";

export const KANJI_COUNT = 100;
const THEMED = "path-ja-"; // the themed packs' ids (packs/path-ja-food.json, …)
const TO_STUDY = { href: "#study", label: "Study" };

/** What the doors show, for Study's page to know it's changed. */
export function trainingKey() {
  const lang = contentLanguage();
  return [lang, storiesNow().map((story) => (story.read ? 2 : story.open ? 1 : 0)).join(""), bossBeaten(), Object.values(mistakeCount()).join(), wonOutfits().length, stars(lang), lang === "ja" ? [kanjiLearned(), kanjiDue(dayKey()), speedBest()] : null];
}

function door({ href, art, title, sub, wide = false }) {
  return el("a", { class: "lx-train-door", href, "data-wide": wide ? "" : undefined }, el("span", { class: "lx-train-art", "aria-hidden": "true" }, art), el("span", { class: "lx-train-words" }, el("strong", {}, title), el("small", {}, sub)));
}

/** Study's Training section. */
export function trainingDoors() {
  const lang = contentLanguage();
  const boss = bossOf(mondayOf(dayKey()), wonOutfits());
  const due = kanjiDue(dayKey());
  const learned = kanjiLearned();
  const won = stars(lang);
  const mistakes = mistakeCount();
  const stories = storiesNow();
  const unread = stories.filter((story) => story.open && !story.read).length;
  return el(
    "section",
    { class: "lx-train" },
    ui.sectionHead("Training"),
    el(
      "div",
      { class: "lx-train-doors" },
      door({ href: "#settings/mistakes", art: "📕", title: "Mistake book", sub: mistakes.ready ? `${mistakes.ready} to fix` : mistakes.open ? "All ticked for today" : "Empty. Nice", wide: true }),
      lang === "ja" ? door({ href: "#settings/letters", art: el("span", { class: "lx-train-kanji", lang: "ja" }, "あ"), title: "Letters", sub: "Pictures, gold, real words, lookalikes", wide: true }) : null,
      stories.length ? door({ href: "#settings/stories", art: "📚", title: "Stories", sub: unread ? `${unread} new to read` : stories.some((story) => story.read) ? "More after a few lessons" : "The first opens soon", wide: true }) : null,
      lang === "ja" ? door({ href: "#settings/speed", art: "⏱️", title: "Speed", sub: speedBest() ? `Your best is ${speedBest()}` : "60 seconds of letters" }) : null,
      door({ href: "#study/session/boss", art: bossFace(boss, 48), title: "Boss fight", sub: bossBeaten() ? "Beaten. New one Monday" : `${boss.name}, ${LIVES} lives` }),
      lang === "ja" ? door({ href: "#settings/kanji", art: el("span", { class: "lx-train-kanji", lang: "ja" }, "字"), title: "Kanji", sub: due ? `${due} to review` : learned ? `${learned} of ${KANJI_COUNT}` : "Trace your first 5" }) : null,
      door({ href: "#settings/tests", art: "⭐", title: "Prove it", sub: won ? `${won} gold ${won === 1 ? "star" : "stars"}` : "A test for each unit" }),
      door({ href: "#settings/handsfree", art: "🎧", title: "Hands-free", sub: "Just listen and answer" }),
      lang === "ja" ? door({ href: "#settings/wordpacks", art: "🍜", title: "Word packs", sub: "Food, games, anime and travel" }) : null,
    ),
  );
}

/** The prove-it tests: every unit of the lessons, the ones you can take first in order, each with its star. */
export function testsPage(page) {
  const list = el("div", {});
  const draw = () => {
    const lang = contentLanguage();
    const units = unitTests();
    const row = (unit) => {
      const star = hasStar(lang, unit.id);
      const go = unit.ready ? { href: `#study/session/test/${encodeURIComponent(unit.id)}?from=tests` } : {};
      return ui.listRow({ ...go, art: el("span", { class: "lx-test-star", "data-won": star ? "" : undefined, "aria-hidden": "true" }, star ? "⭐" : "☆"), title: unit.title, sub: star ? "Proved it. Take it again any time" : unit.ready ? `Ready. Win ${STAR.pays} coins and the star` : `${unit.done} of ${unit.lessons} lessons done` });
    };
    const ready = units.filter((unit) => unit.ready);
    const next = units.filter((unit) => !unit.ready);
    list.replaceChildren(
      ...[
        ready.length ? ui.namedGroup("Ready", ready.map(row)) : ui.emptyState("Finish every lesson in a unit and its test opens here.", { pose: "lounge" }),
        next.length ? ui.namedGroup(ready.length ? "Not yet" : "Coming up", next.map(row)) : null,
      ].filter(Boolean),
    );
  };
  page.replaceChildren(ui.pageTitle("Prove it", `Typing and listening only. No hints, no tapping the answer, ${LIVES} lives. Romaji is fine if you can't type kana.`), list);
  draw();
  const stops = [onXpChange(draw), onContentChange(draw)];
  return { title: "Prove it", back: TO_STUDY, dispose: () => stops.forEach((stop) => stop?.()) };
}

/** The themed word packs: each one's lessons in order, every one made of the words before it. */
export function wordPacksPage(page) {
  const list = el("div", { class: "lx-packs-list" });
  const ART = { food: "🍣", travel: "🚄", games: "🎮", anime: "📺" }; // in the order they're shown
  const order = Object.keys(ART);
  const draw = () => {
    const packs = new Map();
    for (const lesson of pathLessons()) {
      if (!lesson.id.startsWith(THEMED) || lesson.full) continue;
      const id = lesson.id.slice(THEMED.length, lesson.id.indexOf("/"));
      if (!packs.has(id)) packs.set(id, { title: lesson.unit.title, lessons: [] });
      packs.get(id).lessons.push(lesson);
    }
    list.replaceChildren(
      ...(packs.size
        ? [...packs].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([id, pack]) => {
            const done = pack.lessons.map((lesson) => lessonFinished(lesson));
            const at = done.indexOf(false);
            return ui.namedGroup(
              `${ART[id] ?? ""} ${pack.title}`.trim(),
              pack.lessons.map((lesson, i) =>
                ui.listRow({
                  href: `#study/session/lesson/${encodeURIComponent(lesson.id)}?from=packs`,
                  art: el("span", { class: "lx-pack-step", "data-done": done[i] ? "" : undefined, "data-next": i === at ? "" : undefined }, done[i] ? icon("check") : String(i + 1)),
                  title: lesson.title,
                  sub: el("span", { lang: contentLanguage() }, lesson.words.map((word) => word.forms?.[0] ?? word.lemma).join("、")),
                }),
              ),
            );
          })
        : [ui.emptyState("The packs are on their way to this phone. Come back in a moment.", { pose: "box" })]),
    );
  };
  page.replaceChildren(ui.pageTitle("Word packs", "About five words at a time. Each lesson only uses words from the ones before it, so go in order. Best after about 20 lessons, when you know the small words."), list);
  draw();
  const stop = onContentChange(draw);
  return { title: "Word packs", back: TO_STUDY, dispose: () => stop?.() };
}

export const bossReady = () => bossSize() >= BOSS.least;
