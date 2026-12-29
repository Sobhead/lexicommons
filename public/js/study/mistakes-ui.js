// The mistake book's page (#settings/mistakes, this copy's own): what you got wrong and haven't put right yet, with what you answered then, its two
// ticks and a session that asks for them; and what's come out lately. The rules are study/mistakes.js.

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import { dayKey } from "../know/streak.js";
import { contentLanguage, onContentChange } from "./content.js";
import { cardPage, openLearn, sentencePage, wordPage } from "./learn-more.js";
import { letterHelp } from "./letters-ui.js";
import { FIX, TICKS, canTick, toFix } from "./mistakes.js";
import { mistakesNow, settleFixes } from "./mistakes-now.js";
import { onProgressChange } from "./progress.js";
import { speakCard } from "./voice.js";
import { coin } from "./xp-ui.js";

const SHOWN = 30; // rows at first
const isLetter = (one) => one.key.startsWith("k:kana-ja/");

/** What a row opens: everything about it, and what you answered. */
function open(one) {
  const { card, item } = one.shown;
  if (isLetter(one)) {
    const lang = contentLanguage();
    const layer = ui.sheetLayer({ label: `${card.text}, ${card.means}` });
    const say = () => speakCard({ text: card.text, lang });
    layer.lxBody.append(
      el(
        "div",
        { class: "lx-letter-sheet" },
        el("button", { type: "button", class: "lx-letter-say", "aria-label": `Hear ${card.text}`, onclick: say }, el("span", { lang }, card.text), el("strong", {}, card.means), el("span", { "aria-hidden": "true" }, "🔊")),
        letterHelp(card.text),
      ),
    );
    layer.lxOpen();
    return say();
  }
  if (card) return openLearn(cardPage(card, { unit: one.key }));
  openLearn(item ? sentencePage(item, { answer: one.said ?? undefined }) : wordPage(one.key));
}

// A sentence with its words' readings over them, where any has one; else as it's written.
const sentenceLabel = (item, text, lang) =>
  item.words.some(([, , reading]) => reading) ? [...item.words.map(([word, , reading]) => (reading && reading !== word ? ui.wordLabel({ text: word, reading }, lang) : word)), item.punct ?? ""] : text;

function row(one, today) {
  const lang = contentLanguage();
  const { text, reading, means, item } = one.shown;
  const done = one.ticks.length;
  const ticks = el("span", { class: "lx-mistake-ticks", role: "img", "aria-label": one.fixedAt ? "Fixed" : `${done} of ${TICKS} ticks` }, Array.from({ length: TICKS }, (_, i) => el("i", { "data-on": i < done ? "" : undefined }, i < done ? "✓" : "")));
  const said = one.said && !one.fixedAt ? el("span", { class: "lx-mistake-said" }, "You said ", el("s", {}, one.said)) : null;
  return el(
    "li",
    { class: "lx-mistake", "data-wait": !one.fixedAt && !canTick(one, today) ? "" : undefined },
    el(
      "button",
      { type: "button", "aria-haspopup": "dialog", onclick: () => open(one) },
      el("span", { class: "lx-mistake-words" }, el("strong", { lang }, item ? sentenceLabel(item, text, lang) : reading ? ui.wordLabel({ text, reading }, lang) : text), el("span", {}, means), ...(said ? [said] : [])),
      ticks,
    ),
  );
}

export function mistakesPage(page) {
  const body = el("div", { class: "lx-mistakes" });
  let all = false;
  const group = (name, note, list) => el("section", {}, ui.sectionHead(name), ...(note ? [el("p", { class: "lx-muted lx-small" }, note)] : []), el("ul", { class: "lx-mistake-list" }, list));
  const draw = () => {
    const today = dayKey();
    const book = mistakesNow();
    const ready = book.open.filter((one) => canTick(one, today));
    const waiting = book.open.filter((one) => !canTick(one, today));
    const many = toFix(book.open, today).length;
    const some = all ? ready : ready.slice(0, SHOWN);
    body.replaceChildren(
      ...[
        many ? ui.button(many === 1 ? "Fix it now" : `Fix ${many} now`, { variant: "go", size: "lg", block: true, href: "#study/session/mistakes?from=mistakes" }) : null,
        !book.open.length ? ui.emptyState(book.fixed.length ? "The book is empty. Everything you got wrong, you've put right." : "Nothing in here yet. What you get wrong lands here by itself.", { pose: "lounge" }) : null,
        !many && waiting.length ? ui.emptyState("Every mistake has today's tick. Come back tomorrow for the next one.", { pose: "lounge" }) : null,
        some.length ? group("To fix", null, some.map((one) => row(one, today))) : null,
        ready.length > some.length ? ui.button(`Show all ${ready.length}`, { variant: "gray", block: true, onclick: () => ((all = true), draw()) }) : null,
        waiting.length ? group("Ticked today", "Get these right once more on another day and they're out.", waiting.map((one) => row(one, today))) : null,
        book.fixed.length ? group("Fixed", null, book.fixed.slice(0, 12).map((one) => row(one, today))) : null,
      ].filter(Boolean),
    );
  };
  page.replaceChildren(
    ui.pageTitle("Mistake book", `Everything you get wrong lands here. Get it right on ${TICKS} different days, anywhere in the app, and it's out.`),
    el("p", { class: "lx-muted lx-small lx-mistake-pays" }, coin(), ` ${FIX.pays} coins for each one you fix`),
    body,
  );
  settleFixes();
  draw();
  const stops = [onContentChange(draw), onProgressChange(draw)];
  return { title: "Mistake book", back: { href: "#study", label: "Study" }, refresh: draw, dispose: () => stops.forEach((stop) => stop?.()) };
}

/** What a session put right, as its summary says it. */
export const fixedLine = ({ fixed, coins }) => el("p", { class: "lx-quest-won" }, el("strong", {}, fixed === 1 ? "1 mistake fixed for good" : `${fixed} mistakes fixed for good`), ...(coins ? [el("span", {}, coin(), `+${coins}`)] : []));

