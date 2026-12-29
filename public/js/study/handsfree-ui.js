// Hands-free (#settings/handsfree, this copy's own): a sentence is said, there's time to answer out loud, then the answer is said, and on to the
// next, with nothing to press: for the bus, or bed. Sentences you can read, the least known first. The screen is kept on while it plays (a phone
// stops a web page's timers once its screen is off) and it stops by itself. It records no evidence: nobody checked your answer.

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import * as motion from "../lx/motion.js";
import { finishedSession } from "./done.js";
import { learningName } from "./learning.js";
import { handsfreeItems } from "./plan.js";
import { sampleKey } from "./sample-mode.js";
import { speakEnglish, speakItem, stopSpeaking } from "./voice.js";
import { addTally, bankXp } from "./xp.js";

const KEY = sampleKey("lx.handsfree.v1");
export const HEARD_XP = 2; // a sentence
export const HEARD_MOST = 60; // XP from one go
const COUNTS = 10; // sentences that make it something you did today
const PAUSES = { short: 0.8, normal: 1.4, long: 2.4 };

export function handsfreePage(page) {
  let set = { way: "ja", pause: "normal", minutes: 10 };
  try {
    set = { ...set, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {}
  const keep = (change) => {
    Object.assign(set, change);
    try {
      localStorage.setItem(KEY, JSON.stringify(set));
    } catch {}
  };
  let items = [];
  let at = 0;
  let run = 0; // the go under way: anything still waiting from an earlier one stops at its number
  let playing = false;
  let heard = 0;
  let endsAt = 0;
  let lock = null;

  const said = el("p", { class: "lx-hf-said", role: "status" });
  const first = el("p", { class: "lx-hf-line" });
  const second = el("p", { class: "lx-hf-line lx-hf-answer" });
  const bar = el("span", { class: "lx-hf-wait" });
  const count = el("p", { class: "lx-muted lx-hf-count" });
  const play = ui.button("Start", { variant: "go", size: "lg", block: true, onclick: () => (playing ? stop("Paused") : start()) });
  const next = ui.button("Skip", { size: "lg", onclick: () => playing && go(++at) });
  const stage = el("section", { class: "lx-hf-stage" }, said, first, second, el("span", { class: "lx-hf-track" }, bar), count);

  const awake = async () => {
    try {
      lock = await navigator.wakeLock?.request("screen");
    } catch {
      // Not allowed now (low battery): it plays on until the phone sleeps.
    }
  };
  const sleep = () => {
    lock?.release?.().catch(() => {});
    lock = null;
  };
  const onSeen = () => document.visibilityState === "visible" && playing && awake();
  document.addEventListener("visibilitychange", onSeen);

  // A sound, over when it's over; nothing to play it: a moment to read it instead.
  const hear = (make, mine) =>
    new Promise((resolve) => {
      const began = Date.now();
      const sound = make();
      const over = () => mine === run && resolve(Math.max(900, Date.now() - began));
      if (sound?.done) sound.done.then(over);
      else setTimeout(over, 1800);
    });
  const wait = (ms, mine, show = false) =>
    new Promise((resolve) => {
      if (show) motion.animate(bar, [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], { duration: ms, easing: "linear" });
      setTimeout(() => mine === run && resolve(), ms);
    });

  async function go(index) {
    const mine = ++run;
    stopSpeaking();
    if (Date.now() >= endsAt) return stop("Time's up. Nice one.");
    if (index >= items.length) at = 0;
    const item = items[at];
    const target = () => speakItem(item);
    const english = () => speakEnglish(item.means);
    const fromTarget = set.way === "ja";
    const node = ui.spokenLine(item.words.map(([text, , reading], i) => { const shown = i === item.words.length - 1 ? text + item.punct : text; return reading ? { text: shown, reading } : shown; }), null);
    const [a, b] = fromTarget ? [node, item.means] : [item.means, node];
    first.replaceChildren(a);
    second.replaceChildren(b);
    second.style.visibility = "hidden";
    said.textContent = "Listen";
    count.textContent = heard ? `${heard} ${heard === 1 ? "sentence" : "sentences"} so far` : "";
    const took = await hear(fromTarget ? target : english, mine);
    said.textContent = fromTarget ? "Say what it means" : `Say it in ${learningName()}`;
    await wait(Math.max(1500, took * PAUSES[set.pause] + 700), mine, true);
    second.style.visibility = "visible";
    said.textContent = "Answer";
    await hear(fromTarget ? english : target, mine);
    await wait(500, mine);
    // Once more in the language: the last thing you hear is how it's said.
    await hear(target, mine);
    heard++;
    await wait(1100, mine);
    at++;
    go(at);
  }
  function start() {
    items = items.length ? items : handsfreeItems();
    if (!items.length) return;
    playing = true;
    endsAt = Date.now() + set.minutes * 60_000;
    play.textContent = "Pause";
    options.hidden = true;
    stage.hidden = false;
    next.hidden = false;
    awake();
    go(at);
  }
  let banked = 0;
  let tallied = 0;
  function bank() {
    const xp = Math.min(HEARD_MOST, heard * HEARD_XP) - banked;
    if (xp > 0) bankXp(xp);
    addTally({ heard: heard - tallied });
    tallied = heard;
    if (heard >= COUNTS && banked < COUNTS * HEARD_XP) finishedSession();
    banked += Math.max(0, xp);
  }
  function stop(words) {
    if (!playing) return;
    playing = false;
    run++;
    stopSpeaking();
    sleep();
    bank();
    said.textContent = words;
    count.textContent = heard ? `${heard} ${heard === 1 ? "sentence" : "sentences"} · +${banked} XP` : "";
    play.textContent = "Go on";
    next.hidden = true;
    options.hidden = false;
  }

  const options = el(
    "div",
    { class: "lx-hf-options" },
    el("div", {}, el("h2", { class: "lx-h3" }, "You hear"), ui.segmented([["ja", learningName()], ["en", "English"]], set.way, (way) => keep({ way }), "You hear")),
    el("div", {}, el("h2", { class: "lx-h3" }, "Time to answer"), ui.segmented([["short", "Short"], ["normal", "Normal"], ["long", "Long"]], set.pause, (pause) => keep({ pause }), "Time to answer")),
    el("div", {}, el("h2", { class: "lx-h3" }, "Stops after"), ui.segmented([["10", "10 min"], ["20", "20 min"], ["30", "30 min"]], String(set.minutes), (minutes) => keep({ minutes: Number(minutes) }), "Stops after")),
  );
  stage.hidden = true;
  next.hidden = true;
  items = handsfreeItems();
  page.replaceChildren(
    ui.pageTitle("Hands-free", "It says a sentence, waits for you to answer out loud, then tells you. Leave the screen on."),
    ...(items.length ? [stage, el("div", { class: "lx-hf-buttons" }, play, next), options] : [ui.emptyState(`Do your first ${learningName()} lesson, then come back.`, { pose: "lounge" })]),
  );
  return {
    title: "Hands-free",
    back: { href: "#study", label: "Study" },
    dispose() {
      stop("");
      document.removeEventListener("visibilitychange", onSeen);
    },
  };
}
