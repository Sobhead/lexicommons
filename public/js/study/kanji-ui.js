// The kanji trainer (#settings/kanji, this copy's own): 100 kanji in the order the lessons bring them, five at a time. Each is met with a picture,
// what it means, how it's said and a trick to remember it by, traced with a finger, picked out from others, then written from memory; and it comes
// back on the day its box says (study/kanji.js). The strokes are KanjiVG's (CC BY-SA 3.0; public/kanji/ja.json, scripts of its own).

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import * as motion from "../lx/motion.js";
import { play as playSound } from "../lx/sound.js";
import { dayKey } from "../know/streak.js";
import { finishedSession } from "./done.js";
import { KNOWN_BOX, REVIEWS, SET, SIDE, isDue, nextBox, strokeFits } from "./kanji.js";
import { typedWord } from "./typed.js";
import { speakWord, stopSpeaking } from "./voice.js";
import { kanjiToday } from "./daily.js";
import { kanjiAt, kanjiFirstDays, onXpChange, setKanji, xpRun } from "./xp.js";
import { xpSummary } from "./xp-ui.js";

const SVG = "http://www.w3.org/2000/svg";
const ja = (text, cls) => el("span", { lang: "ja", class: cls }, text);
const shuffled = (list) => list.map((one) => [Math.random(), one]).sort((a, b) => a[0] - b[0]).map(([, one]) => one);
let loaded = null;
const load = () =>
  (loaded ??= fetch("/kanji/ja.json")
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error("no kanji"))))
    .then(({ kanji }) => kanji)
    .catch((error) => {
      loaded = null;
      throw error;
    }));

const node = (name, attrs) => {
  const one = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) one.setAttribute(key, value);
  return one;
};
/** The square a kanji is written in, with its cross lines. */
function square(label) {
  const svg = node("svg", { viewBox: `0 0 ${SIDE} ${SIDE}`, class: "lx-kanji-square", role: "img", "aria-label": label });
  svg.append(node("path", { d: `M${SIDE / 2} 3V${SIDE - 3}M3 ${SIDE / 2}H${SIDE - 3}`, class: "lx-kanji-cross" }));
  return svg;
}
/** Draws its strokes one after the other. */
function writeOut(svg, strokes) {
  for (const old of svg.querySelectorAll("[data-shown]")) old.remove();
  let at = 150;
  for (const d of strokes) {
    const path = node("path", { d, class: "lx-kanji-stroke", "data-shown": "", pathLength: "1" });
    path.style.strokeDasharray = "1";
    svg.append(path);
    const ms = 180 + path.getTotalLength() * 5;
    motion.animate(path, [{ strokeDashoffset: 1, opacity: 0 }, { opacity: 1, offset: 0.02 }, { strokeDashoffset: 0, opacity: 1 }], { duration: ms, delay: at, easing: "ease-in-out" });
    at += ms + 110;
  }
}

/**
 * A square to write a kanji in with a finger, stroke by stroke. memory: nothing to follow; a stroke missed twice is shown. done({ misses }) once
 * the last stroke is in.
 */
function pad(one, { memory = false, done }) {
  const svg = square(memory ? `Write the kanji for ${one.means}` : `Trace ${one.k}`);
  svg.classList.add("lx-kanji-pad");
  const guides = one.strokes.map((d) => node("path", { d, class: "lx-kanji-guide" }));
  if (!memory) svg.append(...guides);
  const start = node("circle", { r: "4.5", class: "lx-kanji-start" });
  const ink = node("polyline", { class: "lx-kanji-ink" });
  let at = 0;
  let tries = 0;
  let misses = 0;
  let points = null;
  const wanted = () => {
    const path = guides[at];
    const length = path.getTotalLength();
    return Array.from({ length: 24 }, (_, i) => {
      const p = path.getPointAtLength((length * i) / 23);
      return [p.x, p.y];
    });
  };
  const show = () => {
    for (const guide of guides) guide.removeAttribute("data-now");
    start.remove();
    if (at >= guides.length || (memory && tries < 2)) return;
    if (memory) svg.append(guides[at]);
    guides[at].setAttribute("data-now", "");
    const p = guides[at].getPointAtLength(0);
    start.setAttribute("cx", p.x);
    start.setAttribute("cy", p.y);
    svg.append(start);
  };
  const where = (event) => {
    const box = svg.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * SIDE, ((event.clientY - box.top) / box.height) * SIDE];
  };
  const draw = () => ink.setAttribute("points", points.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" "));
  let finger = null;
  svg.addEventListener("pointerdown", (event) => {
    if (finger !== null || at >= guides.length) return;
    event.preventDefault();
    finger = event.pointerId;
    svg.setPointerCapture?.(finger);
    points = [where(event)];
    svg.append(ink);
    draw();
  });
  svg.addEventListener("pointermove", (event) => {
    if (event.pointerId !== finger) return;
    for (const one of event.getCoalescedEvents?.() ?? [event]) points.push(where(one));
    if (points.length < 2) points.push(where(event));
    draw();
  });
  const lift = (event) => {
    if (event.pointerId !== finger) return;
    finger = null;
    ink.remove();
    const drawn = points;
    points = null;
    if (event.type === "pointercancel") return;
    if (strokeFits(drawn, wanted(), { memory })) {
      const path = node("path", { d: one.strokes[at], class: "lx-kanji-stroke" });
      guides[at].remove();
      svg.append(path);
      at++;
      tries = 0;
      playSound(at === guides.length ? "right" : "tile-in");
      show();
      if (at === guides.length) done({ misses });
      return;
    }
    tries++;
    misses++;
    const wrong = node("polyline", { points: drawn.map((p) => p.join(",")).join(" "), class: "lx-kanji-ink", "data-wrong": "" });
    svg.append(wrong);
    const fade = motion.animate(wrong, [{ opacity: 1 }, { opacity: 0 }], { duration: 380, onEnd: () => wrong.remove() });
    if (!fade) wrong.remove();
    playSound("tile-out");
    show();
  };
  svg.addEventListener("pointerup", lift);
  svg.addEventListener("pointercancel", lift);
  // getTotalLength needs the paths in a drawing: once this one's on the page.
  const holder = node("g", { visibility: "hidden" });
  if (memory) {
    holder.append(...guides);
    svg.append(holder);
  }
  queueMicrotask(show);
  return svg;
}

const readings = (one) =>
  el(
    "p",
    { class: "lx-kanji-readings" },
    ...[one.kun && ["on its own", one.kun], one.on && ["in longer words", one.on]].filter(Boolean).map(([name, text]) => el("span", {}, el("small", {}, name), " ", ja(text))),
  );
const wordLine = (one) =>
  el(
    "button",
    { type: "button", class: "lx-kanji-word", onclick: () => speakWord(one.kana, { lang: "ja" }), "aria-label": `Hear ${one.kana}` },
    el("span", { "aria-hidden": "true" }, "🔊"),
    ja(one.word, "lx-kanji-word-text"),
    ja(one.kana),
    el("span", {}, one.wordMeans),
  );

/** Everything about one kanji: its strokes writing themselves, its picture and trick, its readings and a word with it. */
function card(one) {
  const svg = square(one.k);
  const again = el("button", { type: "button", class: "lx-kanji-big", "aria-label": `${one.k}. Show how it's written again`, onclick: () => writeOut(svg, one.strokes) }, svg);
  requestAnimationFrame(() => svg.isConnected && writeOut(svg, one.strokes));
  return el(
    "div",
    { class: "lx-kanji-card" },
    el("div", { class: "lx-kanji-top" }, again, el("div", { class: "lx-kanji-side" }, el("span", { class: "lx-kanji-pic", "aria-hidden": "true" }, one.pic), el("strong", {}, one.means))),
    el("p", { class: "lx-kanji-trick" }, one.trick),
    readings(one),
    wordLine(one),
  );
}

export function kanjiPage(page) {
  let all = [];
  let run = null; // the session's XP, while one is on
  let alive = true;
  const title = ui.pageTitle("Kanji", "100 to start with, in the order your lessons use them.");
  const body = el("div", { class: "lx-kanji" });
  const go = (text, onclick, variant = "go") => ui.button(text, { variant, size: "lg", block: true, onclick });

  // ---------- the page: how far you are, what's due, every kanji ----------
  function home() {
    const leaving = Boolean(run) || Boolean(body.querySelector(".lx-kanji-over"));
    run = null;
    title.hidden = false;
    const today = dayKey();
    const at = new Map(all.map((one) => [one.k, kanjiAt(one.k)]));
    const due = all.filter((one) => isDue(at.get(one.k), today));
    const fresh = all.filter((one) => !at.get(one.k));
    const learned = all.length - fresh.length;
    const daily = kanjiToday(kanjiFirstDays());
    const few = Math.min(SET, fresh.length, daily.reached ? SET : daily.left);
    body.replaceChildren(
      ...[
        el("p", { class: "lx-kanji-count" }, el("strong", {}, String(learned)), ` of ${all.length} learned`),
        due.length ? go(`Review ${Math.min(REVIEWS, due.length)}`, () => session("review", due.slice(0, REVIEWS))) : null,
        fresh.length ? go(daily.reached ? `Learn ${few} more anyway` : `Learn ${few} new`, () => session("learn", fresh.slice(0, few)), due.length || daily.reached ? "gray" : "go") : null,
        daily.goal ? el("p", { class: "lx-muted lx-kanji-note" }, daily.reached ? `That's your ${daily.goal} new kanji for today ✓` : `${daily.done} of ${daily.goal} new today`) : null,
        due.length && fresh.length ? el("p", { class: "lx-muted lx-kanji-note" }, "Best to finish the reviews before new ones.") : null,
        !due.length && learned ? el("p", { class: "lx-muted lx-kanji-note" }, "Nothing to review right now. Each one comes back just before you'd forget it.") : null,
        el(
          "div",
          { class: "lx-kanji-grid" },
          all.map((one) => {
            const box = at.get(one.k)?.box;
            return el("button", { type: "button", class: "lx-kanji-tile", lang: "ja", "data-state": box === undefined ? "new" : box >= KNOWN_BOX ? "known" : "learning", "data-due": isDue(at.get(one.k), today) ? "" : undefined, "aria-label": `${one.k}, ${one.means}`, "aria-haspopup": "dialog", onclick: () => look(one) }, one.k);
          }),
        ),
        el("p", { class: "lx-small lx-muted" }, "Strokes from ", el("a", { href: "https://kanjivg.tagaini.net", target: "_blank", rel: "noopener" }, "KanjiVG"), " by Ulrich Apel, CC BY-SA 3.0. The tricks are for remembering, not real history."),
      ].filter(Boolean),
    );
    // Back from a session: the list from its top.
    if (leaving) title.scrollIntoView({ block: "end" });
  }
  function look(one) {
    const layer = ui.sheetLayer({ label: one.means });
    layer.lxBody.append(card(one));
    layer.lxOpen();
    speakWord(one.kana, { lang: "ja" });
  }

  // ---------- a session ----------
  function session(kind, set) {
    run = xpRun();
    title.hidden = true;
    const due = kind === "review";
    const missed = new Set();
    const steps = due
      ? shuffled(set).flatMap((one) => [{ kind: "write", one }, { kind: "read", one }])
      : [...set.flatMap((one) => [{ kind: "meet", one }, { kind: "trace", one }]), ...shuffled(set).map((one) => ({ kind: "pick", one })), ...shuffled(set).map((one) => ({ kind: "write", one }))];
    let index = 0;
    const track = el("div", { class: "lx-kanji-track" }, el("span", {}));
    const quit = ui.button("Stop", { size: "sm", variant: "fade", onclick: () => (stopSpeaking(), run?.leave(), home()) });
    const stage = el("div", { class: "lx-kanji-stage" });
    const foot = el("div", { class: "lx-kanji-foot" });
    body.replaceChildren(el("div", { class: "lx-kanji-bar" }, track, quit), stage, foot);

    const next = () => {
      index++;
      index < steps.length ? draw() : over();
    };
    const say = (text) => el("p", { class: "lx-kanji-ask" }, text);
    // An answer: what it won, then on.
    const answered = (right, words, { recall = false, more = null } = {}) => {
      const { one } = steps[index];
      if (!right) {
        missed.add(one.k);
        // It comes back before the end, up to twice.
        const { tries = 0 } = steps[index];
        if (tries < 2) steps.push({ ...steps[index], tries: tries + 1 });
      }
      const won = run.answer(right ? "right" : "wrong", { recall, due });
      if (right) run.count("kanji");
      foot.replaceChildren(
        ...[el("p", { class: "lx-kanji-result", role: "status", "data-right": right ? "" : undefined }, el("strong", {}, `${right ? words : "Not quite"}${won.xp ? ` +${won.xp} XP` : ""}`), more), go("Next", next, "white")].filter(Boolean),
      );
      foot.scrollIntoView?.({ block: "nearest" });
      // Its last question answered: where it stands now.
      if (!steps.slice(index + 1).some((step) => step.one === one)) setKanji(one.k, nextBox(kanjiAt(one.k), !missed.has(one.k), dayKey()));
    };
    const hint = (one) => el("p", { class: "lx-kanji-hint" }, el("span", { class: "lx-kanji-pic", "aria-hidden": "true" }, one.pic), el("span", {}, el("strong", {}, one.means), el("small", {}, "as in ", ja(one.kana), `, ${one.wordMeans}`)));

    function draw() {
      const { kind: step, one } = steps[index];
      track.firstElementChild.style.width = `${(index / steps.length) * 100}%`;
      stopSpeaking();
      foot.replaceChildren();
      if (step === "meet") {
        stage.replaceChildren(card(one));
        speakWord(one.kana, { lang: "ja" });
        foot.replaceChildren(go("Trace it", next));
      } else if (step === "trace") {
        stage.replaceChildren(say(`Trace it, stroke by stroke: ${one.means}`), pad(one, { done: ({ misses }) => answered(true, misses ? "Got it" : "Clean") }));
      } else if (step === "write") {
        const shown = () => el("span", {}, one.trick);
        stage.replaceChildren(say("Write it from memory"), hint(one), pad(one, { memory: true, done: ({ misses }) => (speakWord(one.kana, { lang: "ja" }), answered(misses < 3, misses ? "Close enough" : "Perfect", { recall: true, more: misses < 3 ? null : shown() })) }));
        foot.replaceChildren(
          ui.button("I forgot", {
            variant: "fade",
            size: "lg",
            block: true,
            onclick: () => {
              const svg = square(one.k);
              stage.querySelector(".lx-kanji-pad").replaceWith(svg);
              writeOut(svg, one.strokes);
              answered(false, "", { more: shown() });
            },
          }),
        );
      } else if (step === "pick") {
        const others = shuffled(all.filter((other) => other.k !== one.k && (kanjiAt(other.k) || set.includes(other)))).slice(0, 3);
        const grid = el(
          "div",
          { class: "lx-kanji-picks" },
          shuffled([one, ...others]).map((choice) =>
            el("button", { type: "button", class: "lx-kanji-tile", lang: "ja", onclick: (event) => {
              const right = choice === one;
              for (const tile of grid.children) {
                tile.disabled = true;
                if (tile.textContent === one.k) tile.setAttribute("data-right", "");
              }
              if (!right) event.currentTarget.setAttribute("data-wrong", "");
              playSound(right ? "right" : "wrong");
              speakWord(one.kana, { lang: "ja" });
              answered(right, "Right", { more: right ? null : el("span", {}, one.trick) });
            } }, choice.k),
          ),
        );
        stage.replaceChildren(say("Which one is it?"), hint(one), grid);
      } else {
        // How it's said, in its word: typed in kana or romaji.
        const input = el("input", { type: "text", lang: "ja", class: "lx-kanji-type", placeholder: "Kana or romaji", autocomplete: "off", autocorrect: "off", autocapitalize: "off", spellcheck: "false", enterkeyhint: "done", "aria-label": `How do you say ${one.word}?` });
        const check = () => {
          if (!input.value.trim() || input.disabled) return;
          const { correct } = typedWord(one.word, input.value, { lemma: one.word, reading: one.kana });
          input.disabled = true;
          input.setAttribute("data-state", correct ? "right" : "wrong");
          playSound(correct ? "right" : "wrong");
          speakWord(one.kana, { lang: "ja" });
          answered(correct, "Right", { recall: true, more: el("span", {}, ja(one.word), " is ", ja(one.kana), `, ${one.wordMeans}`) });
        };
        input.addEventListener("keydown", (event) => event.key === "Enter" && check());
        stage.replaceChildren(say("How do you say this word?"), ja(one.word, "lx-kanji-read"), input);
        foot.replaceChildren(go("Check", check, "white"));
      }
    }
    function over() {
      stopSpeaking();
      finishedSession();
      const won = run.finish();
      run = null;
      playSound("session-done");
      const again = all.filter((one) => isDue(kanjiAt(one.k), dayKey()));
      body.replaceChildren(
        ...[
          el("h2", { class: "lx-kanji-over" }, due ? "Reviews done" : `${set.length} new kanji`),
          el("div", { class: "lx-kanji-set" }, set.map((one) => el("span", { class: "lx-kanji-tile", lang: "ja", "data-state": "learning", "data-wrong": missed.has(one.k) ? "" : undefined }, one.k))),
          el("p", { class: "lx-muted" }, missed.size ? `The outlined ${missed.size === 1 ? "one is" : "ones are"} up again right away, before anything new.` : due ? "All of them right. They'll wait longer this time." : "They come back tomorrow, so you keep them."),
          won ? xpSummary(won) : null,
          again.length ? go(`Review ${Math.min(REVIEWS, again.length)} more`, () => session("review", again.slice(0, REVIEWS)), "gray") : null,
          go("Done", home, "white"),
        ].filter(Boolean),
      );
    }
    draw();
  }

  page.replaceChildren(title, body);
  const ready = load().then(
    (kanji) => {
      all = kanji;
      if (alive) home();
    },
    () => alive && body.replaceChildren(ui.emptyState("The kanji couldn't be loaded. Check your connection and come back.", { pose: "off" })),
  );
  // Another device's reviews, while this page is just the list.
  const off = onXpChange(() => alive && !run && all.length && body.querySelector(".lx-kanji-grid") && home());
  return {
    title: "Kanji",
    back: { href: "#study", label: "Study" },
    ready,
    dispose() {
      alive = false;
      run?.leave();
      stopSpeaking();
      off();
    },
  };
}
