// The stories (#settings/stories, #settings/stories/<id>, this copy's own): a few lines of talk, one at a time, each said aloud in its speaker's
// voice, its English a press away and a word's meaning a tap away. Once in a story you choose what someone says; at its end two questions, then
// the whole of it to hear again. The first time through pays coins, once. study/stories.js says which are open.

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import * as motion from "../lx/motion.js";
import { play as playSound } from "../lx/sound.js";
import { onContentChange } from "./content.js";
import { finishedSession } from "./done.js";
import { storiesNow, storyStar } from "./stories.js";
import { STAR } from "./trial.js";
import { speakCard, stopSpeaking } from "./voice.js";
import { giveStar, xpRun } from "./xp.js";
import { outfitArt, xpSummary } from "./xp-ui.js";

const LANG = "ja";
const HOME = "#settings/stories";
// Who's in them: Tinta, dressed up (character/outfit-art.js).
const WHO = { T: ["", "Tinta"], C: ["cat", "The cat"], S: ["shades", "Your sister"], M: ["kasa", "Your mom"], O: ["oni", "The demon"], W: ["headband", "The waiter"], D: ["gradcap", "The man"], F: ["kitsune", "The fox"] };
const mixed = (list) => list.map((one) => [Math.random(), one]).sort((a, b) => a[0] - b[0]).map(([, one]) => one);

let loading = null;
const loadStories = () =>
  (loading ??= fetch("/stories/ja.json")
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error("no stories"))))
    .then((got) => new Map(got.stories.map((story) => [story.id, story])))
    .catch((error) => {
      loading = null;
      throw error;
    }));

/** The page: the list of them, or one by its id. */
export function storiesPage(page, id) {
  return id ? storyPage(page, id) : listPage(page);
}

function listPage(page) {
  const list = el("div", {});
  const draw = () => {
    const stories = storiesNow();
    if (!stories.length) return list.replaceChildren(ui.emptyState("Stories are in Japanese for now.", { pose: "lounge" }));
    const row = (story) =>
      ui.listRow({
        ...(story.open ? { href: `${HOME}/${story.id}` } : {}),
        art: el("span", { class: "lx-story-art", "data-shut": story.open ? undefined : "", "aria-hidden": "true" }, story.open ? story.art : "🔒"),
        title: story.title,
        sub: story.read ? "Read ✓" : story.open ? `New · ${STAR.pays} coins` : story.after ? `Opens after “${story.after}”` : "Opens later",
      });
    const open = stories.filter((story) => story.open && !story.read);
    const read = stories.filter((story) => story.read);
    const shut = stories.filter((story) => !story.open);
    list.replaceChildren(
      ...[
        open.length ? ui.namedGroup("Ready to read", open.map(row)) : null,
        !open.length && !read.length ? ui.emptyState("Your first story opens after the first few lessons.", { pose: "page" }) : null,
        shut.length ? ui.namedGroup("Coming up", shut.slice(0, 4).map(row)) : null,
        read.length ? ui.namedGroup("Read again", read.map(row)) : null,
      ].filter(Boolean),
    );
  };
  page.replaceChildren(ui.pageTitle("Stories", "Tiny ones, made only of words your lessons have taught you. A new one opens every few lessons."), list);
  draw();
  const off = onContentChange(draw);
  return { title: "Stories", back: { href: "#study", label: "Study" }, dispose: () => off?.() };
}

function storyPage(page, id) {
  let alive = true;
  let run = null;
  let stopAll = null;
  let story = null;
  const body = el("div", { class: "lx-kanji lx-story" });
  const go = (text, onclick, variant = "go") => ui.button(text, { variant, size: "lg", block: true, onclick });

  const textOf = (words) => words.map(([text]) => text).join("");
  const say = (line) => (options) => speakCard({ text: textOf(line.words), src: `/audio/ja/${line.clip}.mp3`, lang: LANG }, options);
  const shown = (words) => words.map(([text, reading]) => (reading ? { text, reading } : text));

  /** One line as it's said: who, the words (each with its meaning a tap away), its sound, its English shown or a press away. */
  function lineNode(line, { english = false } = {}) {
    const [outfit, name] = WHO[line.who];
    const spoken = ui.spokenLine(shown(line.words), say(line), { lang: LANG, label: "Hear it" });
    spoken.addEventListener("click", (event) => {
      const word = event.target.closest?.('[data-part="spoken-word"]');
      if (!word) return;
      const [text, reading, gloss] = line.words[Number(word.dataset.at)];
      const bare = text.replace(/[、。]/g, "");
      ui.wordPopover(body, word, ui.wordMeaning({ said: bare, reading: reading ?? undefined, gloss }, { lang: LANG }));
    });
    const means = el("p", { class: "lx-story-means", hidden: !english }, line.means);
    const show = english
      ? null
      : el(
          "button",
          {
            type: "button",
            class: "lx-story-show",
            onclick: () => {
              means.hidden = false;
              show.remove();
            },
          },
          "Show English",
        );
    const node = el("div", { class: "lx-story-line", "data-me": line.who === "T" ? "" : undefined }, el("div", { class: "lx-story-who" }, outfitArt(outfit, 52), el("small", {}, name)), el("div", { class: "lx-story-bubble" }, ...[spoken, means, show].filter(Boolean)));
    node.lxLine = spoken;
    return node;
  }

  /** Choices that stay until the right one's pressed; done(first) says whether it was the first press. */
  function choices(options, draw, done) {
    let first = true;
    const box = el(
      "div",
      { class: "lx-story-picks" },
      mixed(options).map((option) =>
        el(
          "button",
          {
            type: "button",
            class: "lx-letter-read",
            onclick: (event) => {
              const tile = event.currentTarget;
              if (option.right) {
                for (const one of box.children) one.disabled = true;
                tile.setAttribute("data-right", "");
                playSound("right");
                return done(first);
              }
              first = false;
              tile.disabled = true;
              tile.setAttribute("data-wrong", "");
              playSound("wrong");
            },
          },
          ...draw(option),
        ),
      ),
    );
    return box;
  }

  function read() {
    const info = storiesNow().find((one) => one.id === id);
    const fresh = !info?.read;
    run = xpRun({ quick: !fresh });
    const total = story.lines.length + story.questions.length;
    let at = 0;
    let hits = 0;
    let asked = 0;
    const track = el("div", { class: "lx-kanji-track" }, el("span", {}));
    const talk = el("div", { class: "lx-story-talk" });
    const foot = el("div", { class: "lx-kanji-foot" });
    body.replaceChildren(el("div", { class: "lx-kanji-bar" }, track, el("strong", { class: "lx-story-name" }, `${story.art} ${story.title}`)), talk, foot);
    const see = () => foot.scrollIntoView?.({ block: "nearest", behavior: motion.motionOn() ? "smooth" : "auto" });
    const answered = (first) => {
      asked++;
      if (first) hits++;
      run.answer(first ? "right" : "wrong");
    };

    function put(line) {
      const node = lineNode(line);
      talk.append(node);
      motion.appear(node);
      stopSpeaking();
      node.lxLine.lxPlay();
      if (fresh) run.read();
      foot.replaceChildren(go(at < story.lines.length ? "Next" : "Finish with two questions", next));
      see();
    }
    function next() {
      track.firstElementChild.style.width = `${(at / total) * 100}%`;
      if (at >= story.lines.length) return question(0);
      const line = story.lines[at++];
      if (!line.asks) return put(line);
      stopSpeaking();
      const options = [{ words: line.words, right: true }, ...line.wrong.map((words) => ({ words }))];
      foot.replaceChildren(
        el("p", { class: "lx-story-ask" }, line.asks, el("small", {}, ` What does ${line.who === "T" ? "Tinta" : WHO[line.who][1].replace(/^[TY]/, (c) => c.toLowerCase())} say?`)),
        choices(options, (option) => [el("span", { lang: LANG, class: "lx-story-option" }, ...option.words.map(([text, reading]) => ui.wordLabel(reading ? { text, reading, lang: LANG } : text)))], (first) => {
          answered(first);
          setTimeout(() => alive && run && put(line), 350);
        }),
      );
      see();
    }
    function question(n) {
      const q = story.questions[n];
      if (!q) return over();
      stopSpeaking();
      track.firstElementChild.style.width = `${((story.lines.length + n) / total) * 100}%`;
      foot.replaceChildren(
        el("p", { class: "lx-story-ask" }, q.asks),
        choices([{ text: q.right, right: true }, ...q.wrong.map((text) => ({ text }))], (option) => [option.text], (first) => {
          answered(first);
          setTimeout(() => alive && run && question(n + 1), 500);
        }),
      );
      see();
    }
    function over() {
      stopSpeaking();
      finishedSession();
      const paid = giveStar(LANG, storyStar(id));
      if (paid) run.count("story");
      const won = run.finish();
      run = null;
      playSound(paid ? "unit-done" : "session-done");
      const whole = story.lines.map((line) => lineNode(line, { english: true }));
      const after = storiesNow().find((one) => one.open && !one.read);
      const all = ui.button("Hear it all", { variant: "gray", size: "lg", icon: "play", block: true, onclick: () => (stopAll ? stopAll() : hearAll(whole, all)) });
      body.replaceChildren(
        ...[
          el("h2", { class: "lx-kanji-over" }, paid ? "You read a story in Japanese" : "Read again"),
          el("p", { class: "lx-muted" }, `${story.art} ${story.title} · ${hits} of ${asked} right the first time`),
          paid ? el("p", { class: "lx-letter-paid", role: "status" }, el("strong", {}, "First time through!"), ` +${paid.coins} coins`) : null,
          won ? xpSummary(won) : null,
          after ? ui.button(`Next: ${after.title}`, { variant: "go", size: "lg", block: true, href: `${HOME}/${after.id}` }) : null,
          ui.button("Done", { variant: "white", size: "lg", block: true, href: HOME }),
          el("h2", { class: "lx-letter-head" }, "The whole story"),
          all,
          el("div", { class: "lx-story-talk" }, whole),
        ].filter(Boolean),
      );
      body.firstElementChild.scrollIntoView?.({ block: "center" });
    }
    next();
  }

  /** Every line in turn, the one being said in view. */
  async function hearAll(nodes, button) {
    let on = true;
    const label = button.textContent;
    stopAll = () => {
      on = false;
      stopAll = null;
      stopSpeaking();
      button.textContent = label;
      for (const node of nodes) node.removeAttribute("data-now");
    };
    button.textContent = "Stop";
    for (const [i, node] of nodes.entries()) {
      if (!on || !alive) return;
      nodes[i - 1]?.removeAttribute("data-now");
      node.setAttribute("data-now", "");
      node.scrollIntoView?.({ block: "center", behavior: motion.motionOn() ? "smooth" : "auto" });
      await say(story.lines[i])()?.done;
      await new Promise((resolve) => setTimeout(resolve, 450));
    }
    if (on) stopAll?.();
  }

  page.replaceChildren(body);
  let ready = null;
  const start = () => {
    const info = storiesNow().find((one) => one.id === id);
    if (!info?.open) return body.replaceChildren(ui.emptyState(info?.after ? `This one opens after the lesson “${info.after}”.` : "This story isn't open yet.", { pose: "box" }), ui.button("All stories", { size: "lg", block: true, href: HOME }));
    return (ready = loadStories().then(
      (stories) => {
        story = stories.get(id);
        if (alive && story) read();
      },
      () => alive && body.replaceChildren(ui.emptyState("The story couldn't be loaded. Check your connection and come back.", { pose: "off" })),
    ));
  };
  start();
  // Opened before the lessons are on this phone: it looks again as they come.
  const off = onContentChange(() => alive && !ready && start());
  return {
    title: "Story",
    back: { href: HOME, label: "Stories" },
    ready,
    dispose() {
      alive = false;
      run?.leave();
      run = null;
      stopAll?.();
      stopSpeaking();
      ui.closeWordPopover();
      off?.();
    },
  };
}
