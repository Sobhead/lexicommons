// The speed round (#settings/speed, this copy's own): a minute of Japanese's letters, as many as you can. A letter, four ways to say it; a wrong
// one shows the right one and costs a moment. A letter right the first time a round asks it counts as studied, once, and one slip counts as nothing: a
// round neither makes gold nor takes it away. The rules are study/quests.js.

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import * as motion from "../lx/motion.js";
import { play as playSound } from "../lx/sound.js";
import { onContentChange } from "./content.js";
import { finishedSession } from "./done.js";
import { ALIKE, isKatakana, letterUnit } from "./letters.js";
import { letterHelp } from "./letters-ui.js";
import { TESTS, record } from "./progress.js";
import { MEDALS, SPEED, medalOf, nextMedal, speedRound } from "./quests.js";
import { lettersMet } from "./quests-now.js";
import { speakCard, stopSpeaking } from "./voice.js";
import { keepSpeed, speedBest, xpRun } from "./xp.js";
import { xpSummary } from "./xp-ui.js";

const LANG = "ja";
const said = (card) => card.means.split(" ")[0];
const STEADY = 140; // ms a new letter takes no press: the second tap of a double one was for the last

export function speedPage(page) {
  let alive = true;
  let round = null; // the one under way
  const title = ui.pageTitle("Speed round", `${SPEED.seconds} seconds. As many letters as you can. A wrong one costs you time.`);
  const body = el("div", { class: "lx-kanji lx-speed" });
  const go = (text, onclick, variant = "go") => ui.button(text, { variant, size: "lg", block: true, onclick });

  const medals = (best) =>
    el(
      "div",
      { class: "lx-speed-medals" },
      MEDALS.map((medal) => el("div", { "data-won": best >= medal.at ? "" : undefined }, el("span", { "aria-hidden": "true" }, medal.mark), el("strong", {}, String(medal.at)), el("small", {}, medal.name))),
    );

  function home() {
    round = null;
    title.hidden = false;
    const all = lettersMet();
    if (!all.length) return body.replaceChildren(ui.emptyState("The letters are on their way to this phone. Come back in a moment.", { pose: "box" }));
    const met = all.filter((one) => one.met).length;
    const best = speedBest();
    if (met < SPEED.least)
      return body.replaceChildren(ui.emptyState(`Meet ${SPEED.least} letters first. You have ${met}.`, { pose: "lounge" }), ui.button("Learn letters", { variant: "go", size: "lg", block: true, href: "#study/session/deck/kana-ja" }));
    body.replaceChildren(
      ...(best ? [el("div", { class: "lx-speed-best" }, el("strong", {}, String(best)), el("span", {}, "Your best"))] : []),
      medals(best),
      go("Start", ready),
      el("p", { class: "lx-muted lx-kanji-note" }, `Only the ${met} letters you've met. A new best pays ${SPEED.pays} coins.`),
    );
  }

  // Three, two, one: the hands get into place.
  function ready() {
    title.hidden = true;
    const big = el("div", { class: "lx-speed-ready", role: "status" }, "3");
    body.replaceChildren(big);
    const mine = (round = { stop: () => {} });
    let n = 3;
    const step = () => {
      if (!alive || round !== mine) return;
      if (n < 1) return play();
      big.textContent = String(n);
      playSound("tile-in");
      motion.animate(big, [{ transform: "scale(1.4)" }, { transform: "none" }], { duration: 260 });
      n--;
      setTimeout(step, 600);
    };
    step();
  }

  function play() {
    const all = lettersMet();
    const pairs = (list) => list.map(({ card }) => [card.text, said(card)]);
    const cards = new Map(all.map(({ card }) => [card.text, card]));
    const next = speedRound(pairs(all.filter((one) => one.met)), {
      others: pairs(all.slice(0, 46).concat(all.filter(({ card }) => isKatakana(card.text)).slice(0, 46))),
      alike: (letter) => ALIKE.filter((group) => group.letters.includes(letter)).flatMap((group) => group.letters),
      kataOf: isKatakana,
    });
    const run = xpRun({ quick: true });
    const rows = new Map(); // letter → its first answer this round
    const missed = new Map();
    let score = 0;
    let asked = 0;
    let endsAt = Date.now() + SPEED.seconds * 1000;
    let pausedAt = 0;
    let timer = 0;
    let ticker = 0;
    let shownAt = 0;
    const count = el("strong", { class: "lx-speed-score", "aria-label": "Score" }, "0");
    const clock = el("span", { class: "lx-speed-clock" }, String(SPEED.seconds));
    const fill = el("span", {});
    const letter = el("div", { class: "lx-speed-letter", lang: LANG });
    const picks = el("div", { class: "lx-speed-picks" });
    body.replaceChildren(
      el("div", { class: "lx-kanji-bar" }, clock, el("div", { class: "lx-kanji-track lx-speed-track" }, fill), count, ui.button("Stop", { size: "sm", variant: "fade", onclick: () => (leave(), home()) })),
      letter,
      picks,
    );
    body.scrollIntoView?.({ block: "nearest" });

    // What a round says about a letter: right the first time, or missed more than once. One slip against the clock says nothing, so it never takes
    // a gold letter away.
    const keep = () => {
      const told = [...rows].filter(([text, right]) => right || missed.get(text) > 1);
      if (told.length) record(told.map(([text, right]) => ({ concept: letterUnit(cards.get(text).id), outcome: right ? "right" : "wrong", activity: "choose", ...TESTS.choose, help: "none", item: `kana-ja/${cards.get(text).id}`, lang: LANG })));
    };
    const quiet = () => {
      clearInterval(ticker);
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onSeen);
      stopSpeaking();
    };
    // Closed before its end: what was answered still counts as studied; the score doesn't.
    function leave() {
      if (round !== mine) return;
      round = null;
      quiet();
      keep();
      run.leave();
    }
    const tick = () => {
      if (pausedAt) return;
      const left = Math.max(0, endsAt - Date.now());
      const text = String(Math.ceil(left / 1000));
      if (clock.textContent !== text) clock.textContent = text;
      fill.style.width = `${(left / (SPEED.seconds * 1000)) * 100}%`;
      body.toggleAttribute("data-late", left <= 10_000);
      if (!left) over();
    };
    // Off the screen (a call, another app): the clock waits.
    function onSeen() {
      if (document.visibilityState === "hidden") pausedAt ||= Date.now();
      else if (pausedAt) {
        endsAt += Date.now() - pausedAt;
        pausedAt = 0;
      }
    }

    function ask() {
      const q = next();
      letter.textContent = q.letter;
      letter.removeAttribute("data-state");
      shownAt = Date.now();
      let done = false;
      const tiles = q.options.map((option) =>
        el(
          "button",
          {
            type: "button",
            class: "lx-letter-read",
            onclick: () => {
              if (done || round !== mine || Date.now() - shownAt < STEADY) return;
              done = true;
              asked++;
              const right = option === q.answer;
              if (!rows.has(q.letter)) rows.set(q.letter, right);
              run.answer(right ? "right" : "wrong");
              if (right) {
                count.textContent = String(++score);
                playSound("match", { step: ((score - 1) % 8) + 1 });
                motion.animate(count, [{ transform: "scale(1.5)" }, { transform: "none" }], { duration: 180 });
                return ask();
              }
              missed.set(q.letter, (missed.get(q.letter) ?? 0) + 1);
              playSound("wrong");
              letter.setAttribute("data-state", "wrong");
              for (const tile of tiles) if (tile.textContent === q.answer) tile.setAttribute("data-right", "");
              tiles[q.options.indexOf(option)].setAttribute("data-wrong", "");
              speakCard({ text: q.letter, lang: LANG });
              timer = setTimeout(ask, SPEED.slip);
            },
          },
          option,
        ),
      );
      picks.replaceChildren(...tiles);
    }

    function over() {
      if (round !== mine) return;
      round = null;
      quiet();
      keep();
      body.removeAttribute("data-late");
      const best = speedBest();
      const won = asked ? keepSpeed(score) : null;
      run.count("speed", score);
      if (asked >= SPEED.counts) finishedSession();
      const winnings = run.finish();
      playSound(won ? "unit-done" : "session-done");
      const medal = medalOf(score);
      const up = nextMedal(score);
      const hard = [...missed].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([text]) => text);
      body.replaceChildren(
        ...[
          el("div", { class: "lx-speed-best", role: "status" }, el("strong", {}, String(score)), el("span", {}, won ? (best ? `New best! It was ${best}` : "Your first best") : `Your best is ${best}`)),
          won ? el("p", { class: "lx-letter-paid" }, `+${won.coins} coins`) : null,
          el("p", { class: "lx-muted lx-speed-next" }, [medal ? `${medal.mark} ${medal.name}` : null, up ? `${up.at - score} more for ${up.name.toLowerCase()} ${up.mark}` : "Nothing left to beat but yourself"].filter(Boolean).join(" · ")),
          go("Again", ready),
          winnings ? xpSummary(winnings) : null,
          hard.length ? el("h2", { class: "lx-letter-head" }, "These got you") : null,
          ...hard.map((text) => el("div", { class: "lx-speed-missed" }, letterHelp(text, { small: true }))),
          go("Done", home, "white"),
        ].filter(Boolean),
      );
      body.firstElementChild.scrollIntoView?.({ block: "center" });
    }

    const mine = (round = { stop: leave });
    document.addEventListener("visibilitychange", onSeen);
    ticker = setInterval(tick, 100);
    tick();
    ask();
  }

  page.replaceChildren(title, body);
  home();
  const off = onContentChange(() => alive && !round && !body.querySelector(".lx-speed-next") && home());
  return {
    title: "Speed round",
    back: { href: "#study", label: "Study" },
    dispose() {
      alive = false;
      const was = round;
      was?.stop();
      round = null;
      stopSpeaking();
      off?.();
    },
  };
}
