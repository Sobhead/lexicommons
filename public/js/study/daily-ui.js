// New per day (study/daily.js): the row on Study and in Settings → Study, and the sheet it opens, where each number is chosen.

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import { DAILY_CHOICES, kanjiToday, lettersToday, wordsToday } from "./daily.js";
import { decksHere, teachesScript } from "./deck.js";
import { contentLanguage } from "./content.js";
import { getStudySettings, setStudySetting } from "./settings.js";
import { kanjiFirstDays } from "./xp.js";

const scriptPacks = () => decksHere().filter(teachesScript).map((pack) => pack.id);

/** What's chosen and how today stands: [{ id, title, goal, done }], only what this language has. */
export function dailyNow() {
  const scripts = scriptPacks();
  return [
    scripts.length ? { id: "letters", title: "Letters", about: "Hiragana and katakana", ...lettersToday(scripts) } : null,
    contentLanguage() === "ja" ? { id: "kanji", title: "Kanji", ...kanjiToday(kanjiFirstDays()) } : null,
    { id: "words", title: "Words", about: "A lesson brings 5 to 9, so it can go a little over", ...wordsToday() },
  ].filter(Boolean);
}

/** Today in a line: "3 of 10 letters · 7 of 10 words", or what the row is for while nothing's chosen. */
export function dailyLine(all = dailyNow()) {
  const chosen = all.filter((one) => one.goal);
  return chosen.length ? `Today: ${chosen.map((one) => `${one.done}/${one.goal} ${one.id}${one.reached ? "\u00a0✓" : ""}`).join(" · ")}` : `Pick how many ${all.length > 1 ? "letters and words" : "words"} a day`;
}

export function openDaily() {
  const layer = ui.sheetLayer({ label: "New per day", onClose: () => layer.remove() });
  const daily = getStudySettings().daily;
  layer.lxBody.append(
    el(
      "div",
      { class: "lx-stack" },
      el("h2", { class: "lx-sheet-title" }, "New per day"),
      el("p", { class: "lx-small lx-muted" }, "Once you reach it, you only get things you've already seen. The ones you miss always come back first."),
      ui.group(
        null,
        dailyNow().map((one) =>
          ui.choiceRow({
            title: one.title,
            sub: one.about,
            options: DAILY_CHOICES[one.id].map((n) => [n, n ? String(n) : "Any"]),
            value: daily[one.id],
            onchange: (value) => setStudySetting(`daily.${one.id}`, value),
          }),
        ),
      ),
      ui.button("Done", { variant: "go", size: "lg", block: true, onclick: () => layer.lxClose?.() }),
    ),
  );
  layer.lxOpen();
}

export const dailyRow = (extra = {}) => ui.listRow({ ...extra, title: "New per day", sub: dailyLine(), opens: "sheet", onclick: openDaily });
