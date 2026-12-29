// What XP looks like (study/xp.js has the rules): the daily goal's ring and the level on Home, and a finished session's winnings, its chest
// with them. Every number is there at once; only bars and the chest's contents move.

import { outfitSvg } from "../character/outfit-art.js";
import { readInk } from "../character/ink.js";
import { el } from "../lx/ui.js";
import * as ui from "../lx/ui.js";
import * as motion from "../lx/motion.js";
import * as theme from "../lx/theme.js";
import { readyTheme } from "../lx/theme-presets.js";
import { play } from "../lx/sound.js";
import { settleFixes } from "./mistakes-now.js";
import { fixedLine } from "./mistakes-ui.js";
import { settleQuests } from "./quests-now.js";
import { questLines, questsCard } from "./quests-ui.js";
import { GOALS, setGoal, xpNow } from "./xp.js";

const SVG = "http://www.w3.org/2000/svg";
const n = (value) => Math.round(value).toLocaleString();
const share = (part, whole) => Math.min(1, Math.max(0, part / whole));
const clock = (at) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** A coin, drawn. */
export function coin() {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 20 20");
  svg.setAttribute("class", "lx-coin");
  svg.setAttribute("aria-hidden", "true");
  // Round with a square hole, as Japan's old coins were.
  for (const [d, fill] of [["M10 1a9 9 0 1 1 0 18a9 9 0 0 1 0-18z", "#C98A1B"], ["M10 1.500a8 8 0 1 1 0 16a8 8 0 0 1 0-16z", "#F5C542"], ["M10 3.500a6 6 0 1 1 0 12a6 6 0 0 1 0-12zM10 4.600a4.900 4.900 0 1 0 0 9.800a4.900 4.900 0 0 0 0-9.800z", "#D9A02B"], ["M8 7.500h4v4h-4z", "#8A5A0C"]]) {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", d);
    path.setAttribute("fill", fill);
    svg.append(path);
  }
  return svg;
}

/** The day's goal as a ring that closes. */
function goalRing({ today, goal }) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 72 72");
  svg.setAttribute("aria-hidden", "true");
  for (const kind of ["track", "fill"]) {
    const circle = document.createElementNS(SVG, "circle");
    for (const [name, value] of Object.entries({ cx: 36, cy: 36, r: 31, pathLength: 100, class: `lx-xp-ring-${kind}` })) circle.setAttribute(name, value);
    if (kind === "fill") circle.setAttribute("stroke-dasharray", `${share(today, goal) * 100} 200`);
    if (kind === "track" || today) svg.append(circle);
  }
  return el("span", { class: "lx-xp-ring" }, svg, el("strong", {}, today >= goal ? "🎯" : n(today)));
}

/** A level's bar, filled as far as you are into it. */
function levelBar({ into, size }, from = null) {
  const fill = el("span", { class: "lx-xp-bar-fill" });
  fill.style.width = `${share(into, size) * 100}%`;
  if (from !== null) requestAnimationFrame(() => fill.isConnected && motion.animate(fill, [{ width: `${from * 100}%` }, { width: fill.style.width }], { duration: 700 }));
  return el("span", { class: "lx-xp-bar", "aria-hidden": "true" }, fill);
}

/** Choosing the daily goal. */
function openGoals() {
  const layer = ui.sheetLayer({ label: "Daily goal", onClose: () => layer.remove() });
  const { goal } = xpNow();
  layer.lxBody.append(
    el(
      "div",
      { class: "lx-stack" },
      el("h2", { class: "lx-sheet-title" }, "Daily goal"),
      el("p", { class: "lx-small lx-muted" }, "A lesson is about 200 XP. Close the ring and a chest is yours."),
      el(
        "ul",
        { part: "list" },
        GOALS.map((one) =>
          ui.listRow({
            title: one.name,
            sub: `${n(one.xp)} XP a day`,
            value: one.xp === goal ? "✓" : undefined,
            onclick: () => {
              setGoal(one.xp);
              layer.lxClose?.();
            },
          }),
        ),
      ),
    ),
  );
  layer.lxOpen();
}

/** Tinta standing in an outfit, whatever it wears now. */
export function outfitArt(id, size) {
  const holder = el("span", { class: "lx-shop-tinta", "aria-hidden": "true" });
  holder.innerHTML = outfitSvg(id, { palette: readInk(), size });
  holder.firstElementChild.setAttribute("viewBox", "-68 -128 136 136");
  return holder;
}

/** A boss (study/trial.js): Tinta in what it wears, in an ink of its own. */
export function bossFace(boss, size) {
  const holder = el("span", { class: "lx-boss-face", "aria-hidden": "true" });
  holder.innerHTML = outfitSvg(boss.id, { palette: readInk(), size });
  holder.firstElementChild.setAttribute("viewBox", "-68 -128 136 136");
  return holder;
}

/** Home's card: today's ring, your level and how far the next one is. A press chooses the goal. Under it today's quests
 * (quests-now.js questsNow), then the ways to the shop and the table. */
export function xpCard(x = xpNow(), quests = null) {
  const line = x.boost ? `⚡ Double XP until ${clock(x.boost)}` : x.today >= x.goal ? "Goal closed. Everything now is extra." : `${n(x.goal - x.today)} XP to close today's ring`;
  const card = el(
    "button",
    { type: "button", class: "lx-xp-card", "aria-haspopup": "dialog", onclick: openGoals },
    goalRing(x),
    el("span", { class: "lx-xp-words" }, el("strong", {}, `Level ${x.level} · ${x.rank}`), levelBar(x), el("span", { class: "lx-xp-line" }, line), el("span", { class: "lx-xp-line" }, `${n(x.size - x.into)} XP to level ${x.level + 1}`)),
  );
  return el(
    "div",
    { class: "lx-xp-block" },
    card,
    ...(quests ? [questsCard(quests)] : []),
    el(
      "div",
      { class: "lx-xp-doors" },
      el("a", { class: "lx-xp-door", href: "#settings/shop?from=today" }, coin(), el("span", {}, el("strong", {}, "Shop"), el("small", {}, `${n(x.coins)} ${x.coins === 1 ? "coin" : "coins"}`))),
      el("a", { class: "lx-xp-door", href: "#settings/table?from=today" }, el("span", { class: "lx-xp-door-card", lang: "ja", "aria-hidden": "true" }, "七"), el("span", {}, el("strong", {}, "Blackjack"), el("small", {}, "Beat Tinta"))),
    ),
  );
}

const PRIZE = {
  xp: (chest) => ({ mark: "💎", title: `+${chest.what} XP`, line: "Already on your total." }),
  boost: (chest) => ({ mark: "⚡", title: "Double XP!", line: `For ${chest.what} minutes, starting now. Go, go, go.` }),
  coins: (chest) => ({ mark: "💰", title: `+${chest.what} coins`, line: "Already in your purse." }),
  theme: (chest) => ({ mark: "🎨", title: `Secret theme: ${readyTheme(chest.what)?.name ?? "new"}`, line: "It's yours for good, in Settings → Appearance.", use: () => theme.useTheme(chest.what) }),
};

/** A chest, shut until it's pressed. What it holds is already yours, opened or not. */
export function chestNode(chest, { heading = "You found a chest" } = {}) {
  const prize = PRIZE[chest.win](chest);
  const node = el("section", { class: "lx-xp-chest", "aria-live": "polite" });
  const open = ui.button("Open it", {
    variant: "go",
    size: "lg",
    onclick: () => {
      play("unit-done", { afterSpeech: true, still: () => node.isConnected });
      const use = prize.use
        ? ui.button("Use it now", {
            size: "lg",
            onclick: () => {
              prize.use();
              use.replaceWith(el("p", { class: "lx-muted" }, "Looking good."));
            },
          })
        : null;
      const mark = el("span", { class: "lx-xp-chest-mark", "aria-hidden": "true" }, prize.mark);
      node.replaceChildren(...[mark, el("strong", {}, prize.title), el("p", { class: "lx-muted" }, prize.line), use].filter(Boolean));
      motion.animate(mark, [{ transform: "scale(0.2)" }, { transform: "scale(1.35)", offset: 0.55 }, { transform: "none" }], { duration: 420 });
    },
  });
  node.append(el("span", { class: "lx-xp-chest-mark", "aria-hidden": "true" }, "🎁"), el("strong", {}, heading), open);
  return node;
}

/** A finished session's winnings (xpRun's finish()), with the quests it finished (paid once, however often its summary is drawn). */
export function xpSummary(winnings) {
  const { earned, best, before, after, closedGoal, chest } = winnings;
  if (!winnings.quests) {
    winnings.fixed = settleFixes();
    winnings.quests = settleQuests();
    if (winnings.quests.length) play("day-counted", { afterSpeech: true });
  }
  const up = after.level > before.level;
  const facts = [closedGoal ? "Daily goal closed 🎯" : after.today < after.goal ? `${n(after.goal - after.today)} XP to today's goal` : null, best >= 5 ? `Best combo ${best} 🔥` : null].filter(Boolean);
  const won = el("strong", { class: "lx-xp-won" });
  motion.countUp(won, earned, { format: (value) => `+${n(value)} XP` });
  return el(
    "div",
    { class: "lx-xp-summary" },
    won,
    el("div", { class: "lx-xp-level" }, el("span", {}, up ? after.rank !== before.rank ? `Level ${after.level}: you're a ${after.rank} now 🎌` : `Level up! You're level ${after.level} 🎉` : `Level ${after.level}`), el("span", {}, `${n(after.into)}/${n(after.size)}`)),
    levelBar(after, up ? 0 : share(before.into, before.size)),
    ...(facts.length ? [el("p", { class: "lx-xp-line" }, facts.join(" · "))] : []),
    ...(winnings.fixed ? [fixedLine(winnings.fixed)] : []),
    ...questLines(winnings.quests),
    ...(chest ? [chestNode(chest)] : []),
  );
}
