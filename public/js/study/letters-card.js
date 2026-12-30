// The letters, up front (this copy's own): two large buttons, Hiragana and Katakana, each starting what that one has for today: the letters that
// are back, and its new ones. On Home and Study above everything else, and at the top of the Letters page (letters-ui.js). When a letter comes back
// is letters.js letterClock; what a session takes is deck.js deckSession.

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import { openDaily } from "./daily-ui.js";
import { lettersToday } from "./daily.js";
import { decksHere, lettersStand } from "./deck.js";

const PACK = "kana-ja";
const FACES = { hiragana: ["あ", "Hiragana"], katakana: ["ア", "Katakana"] };
const packHere = () => decksHere().find((pack) => pack.id === PACK);

/** In how many days, in words. */
export const inDays = (days) => (days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`);

/** What the card shows, as data (null: no letters to learn here), so a page draws it again only when it changes. */
export function lettersNow(now = Date.now()) {
  const pack = packHere();
  if (!pack) return null;
  const { goal, done } = lettersToday([PACK], now);
  const parts = Object.keys(FACES).map((id) => {
    const { comes, ...stand } = lettersStand(pack, id, now);
    const next = Math.min(...[...comes.keys()].filter((days) => days > 0));
    return { id, ...stand, fresh: goal ? stand.fresh : Math.min(5, stand.left), next: Number.isFinite(next) ? { days: next, count: comes.get(next) } : null };
  });
  return { goal, done, parts };
}

function linesOf(part, hiragana) {
  if (!part.known && part.id === "katakana" && hiragana.left) return ["Not started yet"];
  const lines = [part.waiting ? `${part.waiting} to review` : null, part.fresh ? `${part.fresh} new` : null].filter(Boolean);
  if (lines.length) return lines;
  return ["Done today\u00a0✓", part.next ? `${part.next.count} back ${inDays(part.next.days)}` : null].filter(Boolean);
}

/** The two buttons. from: where a session goes back to ("today", "letters"; Study otherwise). */
export function letterTiles(state, from = "") {
  return el(
    "div",
    { class: "lx-kana-tiles" },
    state.parts.map((part) => {
      const [face, name] = FACES[part.id];
      const fill = el("span", {});
      fill.style.width = `${(part.known / part.total) * 100}%`;
      return el(
        "a",
        { class: "lx-kana-tile", "data-script": part.id, href: `#study/session/${part.id}${from ? `?from=${from}` : ""}` },
        el("span", { class: "lx-kana-face", lang: "ja", "aria-hidden": "true" }, face),
        el("strong", {}, name),
        el("span", { class: "lx-kana-lines" }, linesOf(part, state.parts[0]).map((line) => el("span", {}, line))),
        el("span", { class: "lx-kana-bar", "aria-hidden": "true" }, fill),
        el("small", {}, `${part.known} of ${part.total} learned`),
      );
    }),
  );
}

/** New letters today, against the number chosen: a press changes it. */
export const lettersGoal = ({ goal, done }) => el("button", { type: "button", class: "lx-kana-goal", "aria-haspopup": "dialog", onclick: openDaily }, goal ? `New letters today: ${done} of ${goal}${done >= goal ? " ✓" : ""}` : "New letters a day: no limit", el("span", {}, "Change"));

/** The card on Home and Study, or null. */
export function lettersCard(from = "", state = lettersNow()) {
  if (!state) return null;
  return el("section", { class: "lx-kana" }, ui.sectionHead("Japanese letters", { link: { href: "#settings/letters", label: "See all" } }), letterTiles(state, from), lettersGoal(state));
}
