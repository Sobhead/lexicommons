// The letters page (#settings/letters, this copy's own) and the picture every Japanese letter is remembered by: the letter itself drawn into a
// little scene, with a word that starts the way it's said. The deck's cards show it too (deck-steps.js letterHelp). On the page: every letter,
// gold once it's mastered (a whole row of gold pays coins, once), real words to read with the letters you know, and the ones that look
// alike side by side. The rules and the words around them are study/letters.js; the pictures are public/letters/ja.json (the letter shapes are
// KanjiVG's, CC BY-SA 3.0; the drawings are this copy's own).

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import { play as playSound } from "../lx/sound.js";
import { onContentChange } from "./content.js";
import { finishedSession } from "./done.js";
import { lettersStand } from "./deck.js";
import { inDays, letterTiles, lettersGoal, lettersNow } from "./letters-card.js";
import { GOLD, GRAND, MASTER_DAYS, PRIZES, alikeReady, canRead, isKatakana, letterClock, letterUnit, lettersIn, lettersOf, madeLine, madeOf, masteryOf, misreadings, rowsOf, soundOut } from "./letters.js";
import { allPacks } from "./packs.js";
import { TESTS, record, unitEvidence, unitState } from "./progress.js";
import { SPEED } from "./quests.js";
import { STAR } from "./trial.js";
import { typedWord } from "./typed.js";
import { speakCard, speakWord, stopSpeaking } from "./voice.js";
import { giveStar, hasStar, xpRun } from "./xp.js";
import { outfitArt, xpSummary } from "./xp-ui.js";

const SVG = "http://www.w3.org/2000/svg";
const LANG = "ja";
const ROUND = 10; // questions about lookalikes
const WORDS = 8; // words to read in a go
const TYPED = 3; // of them, the last ones, typed
const ja = (text, cls) => el("span", { lang: LANG, class: cls }, text);
const shuffled = (list) => list.map((one) => [Math.random(), one]).sort((a, b) => a[0] - b[0]).map(([, one]) => one);

let data = null;
let loading = null;
/** The pictures and the words, once. */
export const loadLetters = () =>
  (loading ??= fetch("/letters/ja.json")
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error("no letters"))))
    .then((got) => (data = got))
    .catch((error) => {
      loading = null;
      throw error;
    }));

// ---------- the picture ----------

/** A letter's picture, or null when it has none of its own. */
function picture(letter) {
  const one = data?.letters[letter];
  if (!one) return null;
  const svg = document.createElementNS(SVG, "svg");
  for (const [key, value] of Object.entries({ viewBox: "-6 -12 121 121", class: "lx-letter-pic", role: "img", "aria-label": `${letter}. ${one.trick}` })) svg.setAttribute(key, value);
  const add = ([tag, attrs, text]) => {
    const part = document.createElementNS(SVG, tag);
    for (const [key, value] of Object.entries(attrs)) part.setAttribute(key, value);
    if (text) part.textContent = text;
    svg.append(part);
  };
  add(["rect", { x: -6, y: -12, width: 121, height: 121, fill: "#fffaf0" }]);
  one.back.forEach(add);
  for (const d of one.strokes) add(["path", { d, fill: "none", stroke: "#26304d", "stroke-width": 7, "stroke-linecap": "round", "stroke-linejoin": "round" }]);
  one.front.forEach(add);
  return svg;
}

// The two ticks (゛) or the little circle (゜), drawn large.
function markOf(mark) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 40 40");
  const path = document.createElementNS(SVG, "path");
  for (const [key, value] of Object.entries({ d: mark === "゜" ? "M20 8a12 12 0 1 0 .01 0Z" : "M8 10L17 28M23 6L32 24", fill: "none", stroke: "currentColor", "stroke-width": 5, "stroke-linecap": "round" })) path.setAttribute(key, value);
  svg.append(path);
  return el("span", { class: "lx-letter-mark", "aria-hidden": "true" }, svg);
}

const packHere = () => allPacks().find((pack) => pack.id === "kana-ja");
/** How each letter is said, by the deck: letter → { id, means }. */
const cardsByLetter = () => new Map((packHere()?.items ?? []).map((card) => [card.text, card]));

/**
 * How to remember a letter: its picture (or the pictures of what it's made of) with how it's said and the trick. small: a row, for under an
 * answer. onReady: called once it's drawn, when the pictures weren't here yet.
 */
export function letterHelp(letter, { small = false, onReady } = {}) {
  const box = el("div", { class: "lx-letter-help", "data-small": small ? "" : undefined });
  const draw = () => {
    const one = data.letters[letter];
    const drawn = picture(letter);
    const made = one ? null : madeOf(letter);
    if (drawn) return box.replaceChildren(drawn, el("div", { class: "lx-letter-words" }, el("strong", {}, one.say), el("p", {}, one.trick)));
    if (!made) return;
    const cards = cardsByLetter();
    const line = madeLine(letter, (text) => cards.get(text)?.means ?? "");
    const plus = () => el("span", { class: "lx-letter-plus", "aria-hidden": "true" }, "+");
    const [base, small] = made.from.map(picture).filter(Boolean);
    const parts = [base, ...(made.mark ? [plus(), markOf(made.mark)] : []), ...(small ? [plus(), small] : [])].filter(Boolean);
    box.replaceChildren(el("div", { class: "lx-letter-made" }, ...parts), el("div", { class: "lx-letter-words" }, el("p", {}, line)));
  };
  if (data) draw();
  else
    loadLetters().then(
      () => {
        draw();
        onReady?.();
      },
      () => box.remove(),
    );
  return box;
}

// ---------- the page ----------

const hear = (letter) => speakCard({ text: letter, lang: LANG });
const dayOf = (at) => new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "long" });
/** How far a letter is to mastered, in words. */
function masteryLine({ mastered, since, have, today, lost }) {
  if (mastered) return `Mastered since ${dayOf(since)}. Get it wrong and you have to earn it again.`;
  const left = GOLD - have;
  const more = `Get it right on ${left === GOLD ? `${GOLD} different days` : left === 1 ? "one more day" : `${left} more days`} to master it.`;
  return [lost && !have ? "You had this one mastered, then missed it." : null, more, today ? "Today's is done." : null].filter(Boolean).join(" ");
}
/** When it comes back by itself. */
const backLine = ({ days, due, missed, right }) => (due || missed || right < 2 ? "Comes up today" : `Comes back ${inDays(days)}`);

// When the letters you know come back: today, tomorrow, and on.
const WHEN = [["Today", 0], ["Tomorrow", 1], ["In 2–3 days", 3], ["In 4–7 days", 7], ["Later", Infinity]];
function comesBack({ comes }) {
  const counts = WHEN.map(() => 0);
  for (const [days, count] of comes) counts[WHEN.findIndex(([, most]) => days <= most)] += count;
  const most = Math.max(1, ...counts);
  return el(
    "div",
    { class: "lx-kana-when" },
    el("h2", { class: "lx-letter-head" }, "When they come back"),
    WHEN.map(([name], i) => {
      const fill = el("span", { class: "lx-xp-bar-fill" });
      fill.style.width = `${(counts[i] / most) * 100}%`;
      return el("p", {}, el("span", {}, name), el("span", { class: "lx-xp-bar", "aria-hidden": "true" }, fill), el("b", {}, String(counts[i])));
    }),
    el("p", { class: "lx-small lx-muted" }, "Right on its day, a letter stays away longer: 1 day, 3, 7, 14, 30, then months. Wrong, and it starts again. Extra practice doesn't make it wait longer."),
  );
}

export function lettersPage(page) {
  let alive = true;
  let run = null;
  let katakana = false;
  const title = ui.pageTitle("Letters", "Every letter has a picture hidden in it. Tap one to see it and hear it.");
  const body = el("div", { class: "lx-kanji lx-letters" });
  const go = (text, onclick, variant = "go") => ui.button(text, { variant, size: "lg", block: true, onclick });
  const cards = () => cardsByLetter();
  const soundOf = (letter) => cards().get(letter)?.means ?? "";
  const masteryNow = (card) => masteryOf(unitEvidence(letterUnit(card.id), LANG));
  // 3: mastered (gold). Under that, the days it has so far.
  const levelOf = (card) => masteryNow(card).have;
  // Letters you've met: shown to you at least once.
  const metNow = () => {
    const met = new Set();
    for (const card of cards().values()) {
      const state = unitState(letterUnit(card.id), { lang: LANG });
      if (!state.isNew || state.met) met.add(card.text);
    }
    return met;
  };

  function home() {
    run = null;
    title.hidden = false;
    const all = cards();
    if (!all.size || !data) return;
    const levels = new Map([...all.values()].map((card) => [card.text, levelOf(card)]));
    const gold = [...levels.values()].filter((level) => level >= GOLD).length;
    const met = metNow();
    const known = [...all.values()].filter((card) => !unitState(letterUnit(card.id), { lang: LANG }).isNew).length;
    const stand = lettersStand(packHere());
    const today = lettersNow();
    // A row that's all gold pays once.
    const rows = [...rowsOf(false), ...rowsOf(true)];
    const paid = rows.filter((row) => row.cells.every((cell) => !cell || levels.get(cell) >= GOLD) && !hasStar(LANG, row.id) && giveStar(LANG, row.id));
    // A whole script of gold: once, and its outfit goes on Tinta.
    const goldOf = (letters) => letters.filter((letter) => levels.get(letter) >= GOLD).length;
    const grand = GRAND.map((one) => ({ ...one, letters: lettersOf(one) })).map((one) => ({ ...one, have: goldOf(one.letters) }));
    const won = grand.filter((one) => one.have === one.letters.length && !hasStar(LANG, one.id) && giveStar(LANG, one.id));
    if (paid.length || won.length) playSound("unit-done");
    // The row nearest to gold, from what's known of each letter.
    const near = rows
      .filter((row) => !hasStar(LANG, row.id))
      .map((row) => ({ cells: row.cells.filter(Boolean), row }))
      .map(({ cells }) => ({ cells, have: goldOf(cells), at: cells.reduce((sum, cell) => sum + Math.min(GOLD, levels.get(cell) ?? 0), 0) / (cells.length * GOLD) }))
      .sort((a, b) => b.at - a.at)[0];
    const words = data.words.filter(([word]) => canRead(word, met));
    const alike = alikeReady(met);
    const tab = (text, on) => el("button", { type: "button", class: "lx-letter-tab", "aria-pressed": String(katakana === on), onclick: () => ((katakana = on), home()) }, text);
    const heads = { basic: null, marked: "With ticks or a circle", combined: "Two letters in one" };
    let sort = "basic";
    body.replaceChildren(
      ...[
        ...(today ? [letterTiles(today, "letters"), lettersGoal(today)] : []),
        el("p", { class: "lx-kanji-count" }, el("strong", {}, String(gold)), ` of ${all.size} mastered`),
        paid.length ? el("p", { class: "lx-letter-paid", role: "status" }, el("strong", {}, paid.length === 1 ? "A whole row of gold!" : `${paid.length} rows of gold!`), ` +${paid.length * STAR.pays} coins`) : null,
        ...won.map((one) => el("p", { class: "lx-letter-paid", role: "status" }, el("strong", {}, `${one.name}: gold!`), ` +${one.pays} coins${one.outfit ? `, and Tinta's ${PRIZES.find((prize) => prize.id === one.outfit).outfit.toLowerCase()}` : ""}`)),
        near?.at > 0 ? el("p", { class: "lx-muted lx-kanji-note" }, "Closest to gold: ", el("strong", { lang: LANG }, near.cells.join(" ")), ` (${near.have} of ${near.cells.length})`) : null,
        known ? ui.button(known === 1 ? "Practice the letter I know" : `Practice all ${known} letters I know`, { variant: "gray", size: "lg", block: true, href: "#study/session/letters?from=letters" }) : null,
        el(
          "div",
          { class: "lx-letter-doors" },
          words.length >= 3 ? go("Read real words", () => session("words"), "gray") : null,
          alike.length ? go("Lookalikes", () => session("alike"), "gray") : null,
          met.size >= SPEED.least ? ui.button("Speed round", { variant: "gray", size: "lg", block: true, href: "#settings/speed" }) : null,
        ),
        words.length < 3 ? el("p", { class: "lx-muted lx-kanji-note" }, "Meet あ い う え お and you can read your first real words here.") : null,
        known ? comesBack(stand) : null,
        el("h2", { class: "lx-letter-head" }, "Every letter"),
        el("div", { class: "lx-letter-tabs", role: "group", "aria-label": "Script" }, tab("Hiragana", false), tab("Katakana", true)),
        ...rowsOf(katakana).flatMap((row) => {
          const head = row.sort !== sort ? el("h2", { class: "lx-letter-head" }, heads[row.sort]) : null;
          sort = row.sort;
          return [
            head,
            el(
              "div",
              { class: "lx-letter-row", "data-sort": row.sort, "data-gold": hasStar(LANG, row.id) ? "" : undefined },
              row.cells.map((cell) => {
                if (!cell) return el("span", { "aria-hidden": "true" });
                const level = levels.get(cell) ?? 0;
                const state = level >= GOLD ? "gold" : met.has(cell) ? "met" : "new";
                return el("button", { type: "button", class: "lx-letter-cell", "data-state": state, "data-level": String(level), "aria-haspopup": "dialog", "aria-label": `${cell}, ${soundOf(cell)}, ${state === "new" ? "new" : state === "gold" ? "mastered" : `right on ${level} of ${GOLD} days`}`, onclick: () => look(cell) }, ja(cell), el("small", {}, soundOf(cell).split(" ")[0]));
              }),
            ),
          ].filter(Boolean);
        }),
        el("h2", { class: "lx-letter-head" }, "Big prizes"),
        ...grand.map((one) => {
          const fill = el("span", { class: "lx-xp-bar-fill" });
          fill.style.width = `${(one.have / one.letters.length) * 100}%`;
          const had = hasStar(LANG, one.id);
          return el(
            "div",
            { class: "lx-letter-grand" },
            el("span", { class: "lx-letter-grand-art", "aria-hidden": "true" }, one.outfit ? outfitArt(one.outfit, 64) : "💰"),
            el("div", {}, el("strong", {}, one.name), el("small", {}, had ? "Won ✓" : `${one.pays} coins${one.outfit ? ` and the ${PRIZES.find((prize) => prize.id === one.outfit).outfit.toLowerCase()}` : ""}`), el("span", { class: "lx-xp-bar", "aria-hidden": "true" }, fill), el("small", {}, `${one.have} of ${one.letters.length} gold`)),
          );
        }),
        el("p", { class: "lx-small lx-muted" }, `A letter turns gold when you master it: right on ${GOLD} different days within ${MASTER_DAYS} days. One wrong answer and you have to earn it again. A whole row of gold pays ${STAR.pays} coins. Letter shapes from `, el("a", { href: "https://kanjivg.tagaini.net", target: "_blank", rel: "noopener" }, "KanjiVG"), " by Ulrich Apel, CC BY-SA 3.0. The pictures are for remembering, not real history."),
      ].filter(Boolean),
    );
  }

  function look(letter) {
    const card = cards().get(letter);
    const mastery = masteryNow(card);
    const state = unitState(letterUnit(card.id), { lang: LANG });
    const met = metNow();
    const words = data.words.filter(([word]) => lettersIn(word).includes(letter)).slice(0, 3);
    const layer = ui.sheetLayer({ label: `${letter}, ${card.means}` });
    layer.lxBody.append(
      el(
        "div",
        { class: "lx-letter-sheet" },
        el("button", { type: "button", class: "lx-letter-say", "aria-label": `Hear ${letter}`, onclick: () => hear(letter) }, ja(letter), el("strong", {}, card.means), el("span", { "aria-hidden": "true" }, "🔊")),
        state.isNew
          ? el("p", { class: "lx-muted lx-kanji-note" }, met.has(letter) ? "You've seen this one. Next you'll be asked." : "You haven't met this one yet")
          : el(
              "div",
              { class: "lx-letter-mastery", "data-gold": mastery.mastered ? "" : undefined },
              el("span", { class: "lx-mistake-ticks", role: "img", "aria-label": mastery.mastered ? "Mastered" : `${mastery.have} of ${GOLD} days` }, Array.from({ length: GOLD }, (_, i) => el("i", { "data-on": i < mastery.have ? "" : undefined }, i < mastery.have ? "✓" : ""))),
              el("strong", {}, mastery.mastered ? "Mastered" : `${mastery.have} of ${GOLD}`),
              el("p", {}, masteryLine(mastery)),
              el("p", {}, backLine(letterClock(unitEvidence(letterUnit(card.id), LANG)))),
            ),
        letterHelp(letter),
        words.length ? el("div", { class: "lx-letter-uses" }, words.map(([word, means]) => el("button", { type: "button", class: "lx-kanji-word", "aria-label": `Hear ${word}`, onclick: () => speakWord(word, { lang: LANG }) }, el("span", { "aria-hidden": "true" }, "🔊"), ja(word, "lx-kanji-word-text"), el("span", {}, means)))) : null,
      ),
    );
    layer.lxOpen();
    hear(letter);
  }

  // ---------- a round ----------

  function plan(kind) {
    const met = metNow();
    if (kind === "words") {
      // Words with the letters met last come first: they're the ones that need it.
      const order = [...cards().keys()];
      const newest = (word) => Math.max(...lettersIn(word).map((letter) => order.indexOf(letter)));
      const pool = shuffled(data.words.filter(([word]) => canRead(word, met))).sort((a, b) => newest(b[0]) - newest(a[0]) + (Math.random() - 0.5) * 24);
      const set = shuffled(pool.slice(0, WORDS));
      return set.map(([word, means], i) => ({ kind: "read", word, means, typed: set.length >= WORDS && i >= set.length - TYPED }));
    }
    const groups = shuffled(alikeReady(met));
    const steps = [];
    for (let i = 0; steps.length < ROUND && i < ROUND * 2; i++) {
      const group = groups[i % Math.min(groups.length, 5)];
      const asked = steps.filter((step) => step.group === group).map((step) => step.letter);
      const letter = shuffled(group.letters.filter((one) => asked.at(-1) !== one))[0];
      steps.push({ kind: i % 3 === 2 ? "name" : "find", group, letter });
    }
    return steps;
  }

  function session(kind) {
    const steps = plan(kind);
    if (!steps.length) return;
    const count = steps.length;
    const met = metNow();
    run = xpRun();
    title.hidden = true;
    let index = 0;
    let right = 0;
    const track = el("div", { class: "lx-kanji-track" }, el("span", {}));
    const stage = el("div", { class: "lx-kanji-stage" });
    const foot = el("div", { class: "lx-kanji-foot" });
    body.replaceChildren(el("div", { class: "lx-kanji-bar" }, track, ui.button("Stop", { size: "sm", variant: "fade", onclick: () => (stopSpeaking(), run?.leave(), home()) })), stage, foot);
    title.scrollIntoView?.({ block: "end" });
    const next = () => (++index < steps.length ? draw() : over());
    const ask = (...words) => el("p", { class: "lx-kanji-ask" }, ...words);

    const answered = (correct, { recall = false, more = [] } = {}) => {
      const step = steps[index];
      if (correct && !step.again) right++;
      if (!correct && (step.again ?? 0) < 2) steps.push({ ...step, again: (step.again ?? 0) + 1 });
      if (step.letter) {
        const { id } = cards().get(step.letter);
        record([{ concept: letterUnit(id), outcome: correct ? "right" : "wrong", activity: "choose", ...TESTS.choose, help: "none", item: `kana-ja/${id}`, lang: LANG }]);
      }
      playSound(correct ? "right" : "wrong");
      const won = run.answer(correct ? "right" : "wrong", { recall });
      if (correct) run.count(step.letter ? "letters" : "words");
      foot.replaceChildren(el("div", { class: "lx-kanji-result", role: "status", "data-right": correct ? "" : undefined }, el("strong", {}, `${correct ? "Right" : "Not quite"}${won.xp ? ` +${won.xp} XP` : ""}`), ...more), go("Next", next, "white"));
      foot.scrollIntoView?.({ block: "nearest" });
    };
    const picks = (options, answer, { letters = false, onPick }) => {
      const grid = el(
        "div",
        { class: letters ? "lx-kanji-picks" : "lx-letter-reads" },
        options.map((option) =>
          el(
            "button",
            {
              type: "button",
              class: letters ? "lx-kanji-tile" : "lx-letter-read",
              lang: letters ? LANG : undefined,
              onclick: (event) => {
                const correct = option === answer;
                for (const tile of grid.children) {
                  tile.disabled = true;
                  if (tile.textContent === answer) tile.setAttribute("data-right", "");
                }
                if (!correct) event.currentTarget.setAttribute("data-wrong", "");
                onPick(correct, option);
              },
            },
            option,
          ),
        ),
      );
      return grid;
    };

    function draw() {
      const step = steps[index];
      track.firstElementChild.style.width = `${(index / steps.length) * 100}%`;
      stopSpeaking();
      foot.replaceChildren();
      if (step.kind === "read") {
        const letters = lettersIn(step.word);
        const said = soundOut(letters, soundOf);
        const more = () => [el("span", {}, ja(step.word), ` is ${said}: `, el("b", {}, step.means)), letters.includes("ー") ? el("span", {}, "ー makes the sound before it longer.") : null].filter(Boolean);
        const word = el("button", { type: "button", class: "lx-kanji-read lx-letter-word", lang: LANG, disabled: true, onclick: () => speakWord(step.word, { lang: LANG }) }, step.word);
        const done = (correct, recall) => {
          word.disabled = false;
          speakWord(step.word, { lang: LANG });
          answered(correct, { recall, more: more() });
        };
        const wrong = misreadings(step.word, met, soundOf);
        if (step.typed || wrong.length < 2) {
          const input = el("input", { type: "text", lang: LANG, class: "lx-kanji-type", placeholder: "Type how it's said", autocomplete: "off", autocorrect: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "done", "aria-label": `How do you say ${step.word}?` });
          const check = () => {
            const typed = input.value.trim();
            if (!typed || input.disabled) return;
            const correct = typed.toLowerCase().replace(/\s+/g, "") === said || typedWord(step.word, typed, { lemma: step.word, reading: step.word }).correct;
            input.disabled = true;
            input.setAttribute("data-state", correct ? "right" : "wrong");
            done(correct, true);
          };
          input.addEventListener("keydown", (event) => event.key === "Enter" && check());
          stage.replaceChildren(ask("Read this word"), word, input);
          foot.replaceChildren(go("Check", check, "white"));
          return;
        }
        stage.replaceChildren(ask("How do you read this word?"), word, picks(shuffled([said, ...wrong]), said, { onPick: (correct) => done(correct) }));
        return;
      }
      const { group, letter } = step;
      const more = (correct) => [el("span", {}, group.tip), correct ? null : el("div", { class: "lx-letter-pair" }, group.letters.filter((one) => data.letters[one]).map((one) => el("figure", {}, picture(one), el("figcaption", {}, soundOf(one).split(" ")[0]))))].filter(Boolean);
      const name = (one) => soundOf(one).split(" ")[0];
      if (step.kind === "find") {
        stage.replaceChildren(ask("Which one is ", el("strong", {}, name(letter)), "?"), picks(shuffled(group.letters), letter, { letters: true, onPick: (correct) => answered(correct, { more: more(correct) }) }));
        hear(letter);
      } else {
        stage.replaceChildren(ask("How is this one said?"), ja(letter, "lx-kanji-read"), picks(shuffled(group.letters.map(name)), name(letter), { onPick: (correct) => (hear(letter), answered(correct, { more: more(correct) })) }));
      }
    }

    function over() {
      stopSpeaking();
      finishedSession();
      if (kind === "alike") run.count("alike");
      const won = run.finish();
      run = null;
      playSound("session-done");
      const words = kind === "words";
      const seen = words ? [...new Map(steps.map((step) => [step.word, step])).values()] : [];
      body.replaceChildren(
        ...[
          el("h2", { class: "lx-kanji-over" }, words ? `You read ${count} real Japanese words` : "Lookalikes done"),
          el("p", { class: "lx-muted" }, `${right} of ${count} right the first time`),
          words ? el("div", { class: "lx-letter-uses" }, seen.map(({ word, means }) => el("button", { type: "button", class: "lx-kanji-word", "aria-label": `Hear ${word}`, onclick: () => speakWord(word, { lang: LANG }) }, el("span", { "aria-hidden": "true" }, "🔊"), ja(word, "lx-kanji-word-text"), el("span", {}, means)))) : null,
          won ? xpSummary(won) : null,
          go("Again", () => session(kind), "gray"),
          go("Done", home, "white"),
        ].filter(Boolean),
      );
      body.firstElementChild.scrollIntoView?.({ block: "center" });
    }
    draw();
  }

  page.replaceChildren(title, body);
  const ready = loadLetters().then(
    () => alive && home(),
    () => alive && body.replaceChildren(ui.emptyState("The letters couldn't be loaded. Check your connection and come back.", { pose: "off" })),
  );
  // The letters' deck may still be on its way to this phone.
  const off = onContentChange(() => alive && !run && data && !body.querySelector(".lx-letter-row") && !body.querySelector(".lx-kanji-over") && home());
  return {
    title: "Letters",
    refresh: () => alive && !run && data && home(),
    back: { href: "#study", label: "Study" },
    ready,
    dispose() {
      alive = false;
      run?.leave();
      stopSpeaking();
      off?.();
    },
  };
}
