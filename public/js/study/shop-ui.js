// The shop (#settings/shop, from Home's XP card): what coins buy (study/shop.js the rules, study/xp.js the purse). A price opens a sheet that
// shows the thing and what you'd have left, so one press never spends anything.

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import * as theme from "../lx/theme.js";
import { SHOP_THEMES } from "../lx/theme-presets.js";
import { play } from "../lx/sound.js";
import { streakNow } from "./done.js";
import { learning } from "./learning.js";
import { BOSSES } from "./trial.js";
import { BET, CHEST, FREEZE, OUTFITS, RANKS, THEME_COST } from "./shop.js";
import { betStands, buy, onXpChange, owned, wear, wearing, xpNow } from "./xp.js";
import { chestNode, coin, outfitArt } from "./xp-ui.js";
import { PRIZES } from "./letters.js";

const n = (value) => Math.round(value).toLocaleString();

const themeArt = (id) => el("img", { class: "lx-shop-theme", src: `/themes/tiles/${id}.webp`, alt: "", decoding: "async" });

/** The sheet a price opens: the thing, its price, what's left after, Buy. done(result) once it's bought. */
function confirmBuy({ what, title, line, cost, art, then }) {
  const { coins } = xpNow();
  const layer = ui.sheetLayer({ label: title, onClose: () => layer.remove() });
  const short = cost - coins;
  const body = el("div", { class: "lx-shop-sheet" });
  const pay = ui.button(short > 0 ? `${n(short)} coins short` : `Buy for ${n(cost)}`, {
    variant: "go",
    size: "lg",
    block: true,
    onclick: () => {
      const result = buy(what);
      if (!result.ok) return layer.lxClose?.();
      play("unit-done", { still: () => body.isConnected });
      if (result.chest) return body.replaceChildren(chestNode(result.chest, { heading: "Your mystery chest" }));
      body.replaceChildren(art?.() ?? "", el("h2", { class: "lx-sheet-title" }, "It's yours!"), el("p", { class: "lx-muted" }, then), ui.button("Nice", { size: "lg", block: true, onclick: () => layer.lxClose?.() }));
    },
  });
  pay.disabled = short > 0;
  body.append(...[art?.(), el("h2", { class: "lx-sheet-title" }, title), el("p", { class: "lx-muted" }, line), el("p", { class: "lx-small lx-muted" }, short > 0 ? `You have ${n(coins)}. A lesson earns about 200.` : `You have ${n(coins)}, so ${n(coins - cost)} left after.`), pay].filter(Boolean));
  layer.lxBody.append(body);
  layer.lxOpen();
}

const price = (cost) => el("span", { class: "lx-shop-price" }, coin(), n(cost));

export function shopPage(page) {
  const purse = el("p", { class: "lx-shop-purse", role: "status" });
  const useful = el("div");
  const outfits = el("div", { class: "lx-shop-grid" });
  const themes = el("div", { class: "lx-shop-grid" });
  const ranks = el("div");
  page.replaceChildren(
    ui.pageTitle("Shop", "Every XP is also a coin. Spending never takes your XP or level."),
    purse,
    useful,
    el("section", { part: "section" }, ui.sectionHead("Outfits for Tinta"), outfits),
    el("section", { part: "section" }, ui.sectionHead("Themes"), themes),
    ranks,
  );

  const draw = () => {
    const x = xpNow();
    purse.replaceChildren(coin(), el("strong", {}, n(x.coins)), el("span", {}, x.coins === 1 ? "coin" : "coins"));
    const { freezes } = streakNow();
    const bet = betStands();
    const on = bet?.state === "on";
    useful.replaceChildren(
      ui.group(null, [
        ui.listRow({
          title: "Streak freeze 🧊",
          sub: freezes ? `Saves your streak when you miss a day. You have ${freezes}${freezes >= FREEZE.most ? ", the most you can hold" : ""}.` : "Saves your streak when you miss a day. Used by itself.",
          trailing: freezes >= FREEZE.most ? el("span", { class: "lx-muted" }, "Full") : price(FREEZE.cost),
          opens: "sheet",
          onclick: () => freezes < FREEZE.most && confirmBuy({ what: FREEZE.what, title: "Streak freeze", cost: FREEZE.cost, line: "Miss a day and this gets used up instead of your streak. You can hold 2.", then: "It's waiting. You don't have to do anything." }),
        }),
        ui.listRow({
          title: "Mystery chest 🎁",
          sub: "A secret theme, double XP or up to 600 coins",
          trailing: price(CHEST.cost),
          opens: "sheet",
          onclick: () => confirmBuy({ what: CHEST.what, title: "Mystery chest", cost: CHEST.cost, line: "4 in 10 hold a secret theme, while there's one you don't have. The rest hold double XP or 200 to 600 coins." }),
        }),
        ui.listRow({
          title: "Double or nothing 🎲",
          sub: on
            ? `Day ${bet.met} of ${BET.days} done. Close your ring every day for ${BET.pays} coins.`
            : bet?.state === "won"
              ? `You won the last one: ${BET.pays} coins. Again?`
              : bet?.state === "lost"
                ? "You missed a day and lost the last one. Again?"
                : `Close your daily ring ${BET.days} days in a row and get ${BET.pays} coins back`,
          trailing: on ? el("span", { class: "lx-muted" }, "Running") : price(BET.cost),
          opens: "sheet",
          onclick: () => !on && confirmBuy({ what: BET.what, title: "Double or nothing", cost: BET.cost, line: `Close your daily goal (${n(x.goal)} XP) every day for ${BET.days} days, today included, and you get ${BET.pays} coins. Miss one and the ${BET.cost} are gone. A freeze doesn't help here.`, then: "It's on. Today counts." }),
        }),
      ]),
    );
    const worn = wearing();
    outfits.replaceChildren(
      ...OUTFITS.map((one) => {
        const mine = owned(`outfit:${one.id}`);
        const wearsIt = worn === one.id;
        return el(
          "button",
          {
            type: "button",
            class: "lx-shop-item",
            "data-mine": mine ? "" : undefined,
            "aria-pressed": mine ? String(wearsIt) : undefined,
            onclick: () => (mine ? wear(wearsIt ? null : one.id) : confirmBuy({ what: `outfit:${one.id}`, title: one.name, cost: one.cost, line: "Tinta wears it everywhere in the app.", art: () => outfitArt(one.id, 160), then: "He's wearing it already. Tap it in the shop to take it off." })),
          },
          outfitArt(one.id, 96),
          el("span", { class: "lx-shop-name" }, one.name),
          mine ? el("span", { class: "lx-shop-state" }, wearsIt ? "Wearing ✓" : "Put on") : price(one.cost),
        );
      }),
      // What bosses leave behind (study/trial.js): never sold, so an unwon one goes to the fight.
      ...BOSSES.map((one) => {
        const mine = owned(`outfit:${one.id}`);
        const wearsIt = worn === one.id;
        return el(
          "button",
          { type: "button", class: "lx-shop-item", "data-mine": mine ? "" : undefined, "aria-pressed": mine ? String(wearsIt) : undefined, onclick: () => (mine ? wear(wearsIt ? null : one.id) : (location.hash = "#study/session/boss")) },
          outfitArt(one.id, 96),
          el("span", { class: "lx-shop-name" }, one.outfit),
          el("span", { class: "lx-shop-state" }, mine ? (wearsIt ? "Wearing ✓" : "Put on") : "Beat the boss"),
        );
      }),
    );
    // What a whole script of gold letters gives (study/letters.js GRAND): never sold either. Japanese's, or already yours.
    outfits.append(
      ...PRIZES.filter((one) => learning() === "ja" || owned(`outfit:${one.id}`)).map((one) => {
        const mine = owned(`outfit:${one.id}`);
        const wearsIt = worn === one.id;
        return el(
          "button",
          { type: "button", class: "lx-shop-item", "data-mine": mine ? "" : undefined, "aria-pressed": mine ? String(wearsIt) : undefined, onclick: () => (mine ? wear(wearsIt ? null : one.id) : (location.hash = "#settings/letters")) },
          outfitArt(one.id, 96),
          el("span", { class: "lx-shop-name" }, one.outfit),
          el("span", { class: "lx-shop-state" }, mine ? (wearsIt ? "Wearing ✓" : "Put on") : one.how),
        );
      }),
    );
    const inUse = theme.themeInUse();
    themes.replaceChildren(
      ...SHOP_THEMES.map((one) => {
        const mine = owned(`theme:${one.id}`);
        const used = inUse.kind === "built-in" && inUse.id === one.id;
        return el(
          "button",
          {
            type: "button",
            class: "lx-shop-item",
            "data-mine": mine ? "" : undefined,
            "aria-pressed": mine ? String(used) : undefined,
            onclick: async () => {
              if (!mine) return confirmBuy({ what: `theme:${one.id}`, title: one.name, cost: THEME_COST, line: `${one.about}.`, art: () => themeArt(one.id), then: "Tap it in the shop to use it. It's in Settings → Appearance too." });
              await theme.useTheme(one.id);
              draw();
            },
          },
          themeArt(one.id),
          el("span", { class: "lx-shop-name" }, one.name),
          mine ? el("span", { class: "lx-shop-state" }, used ? "Using ✓" : "Use") : price(THEME_COST),
        );
      }),
    );
    ranks.replaceChildren(
      ui.namedGroup(
        "Ranks",
        RANKS.map(([level, name]) => ui.listRow({ title: name, value: x.rank === name ? "You" : x.level >= level ? "✓" : `Level ${level}` })),
      ),
    );
  };
  draw();
  const off = onXpChange(draw);
  return { title: "Shop", back: { href: "#today", label: "Home" }, dispose: off };
}
