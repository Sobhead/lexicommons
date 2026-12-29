// Today's quests as Home shows them, and the ones a session just finished on its summary (study/quests-now.js works them out).

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import { QUEST } from "./quests.js";
import { openQuestChest } from "./xp.js";
import { chestNode, coin } from "./xp-ui.js";

function openChest(day) {
  const chest = openQuestChest(day);
  if (!chest) return;
  const layer = ui.sheetLayer({ label: "Quest chest" });
  layer.lxBody.append(el("div", { class: "lx-shop-sheet" }, chestNode(chest, { heading: "All three quests done" })));
  layer.lxOpen();
}

/** Home's quests: each with how far it is, a press going where it's done; all three, and the chest is there to open. */
export function questsCard({ day, quests, all, chest }) {
  const left = quests.filter((quest) => !quest.done).length;
  return el(
    "section",
    { class: "lx-quests", "aria-label": "Daily quests" },
    el("div", { class: "lx-quests-head" }, el("strong", {}, "Daily quests"), el("span", {}, all ? "New ones tomorrow" : `${left} left for a chest 🎁`)),
    ...quests.map((quest) => {
      const fill = el("span", { class: "lx-xp-bar-fill" });
      fill.style.width = `${(quest.have / quest.need) * 100}%`;
      return el(
        "a",
        { class: "lx-quest", href: quest.href, "data-done": quest.done ? "" : undefined, "aria-label": `${quest.text}. ${quest.done ? "Done" : `${quest.have} of ${quest.need}`}` },
        el("span", { class: "lx-quest-mark", "aria-hidden": "true" }, quest.done ? "✓" : quest.mark),
        el("span", { class: "lx-quest-words" }, el("strong", {}, quest.text), el("span", { class: "lx-xp-bar", "aria-hidden": "true" }, fill)),
        el("span", { class: "lx-quest-count" }, quest.done ? [coin(), `+${QUEST.pays}`] : `${quest.have}/${quest.need}`),
      );
    }),
    ...(chest ? [ui.button(chest === day ? "Open your chest 🎁" : "Open the chest you left 🎁", { variant: "go", size: "lg", block: true, onclick: () => openChest(chest) })] : []),
  );
}

/** The quests a session finished, a line each. */
export function questLines(paid) {
  return paid.map((quest) => el("p", { class: "lx-quest-won" }, el("strong", {}, `Quest done: ${quest.text}`), el("span", {}, coin(), `+${QUEST.pays}`)));
}
