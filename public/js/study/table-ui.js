// Blackjack against Tinta (#settings/table, from Home's XP card): study/table.js has the rules. The cards are numbered in Japanese and read out
// as they're dealt; a tap on one says it again and shows it in digits. Coins only, and only as many hands as today's studying has earned. A
// hand is kept on the device until it's over, so leaving halfway changes nothing.

import * as ui from "../lx/ui.js";
import { el } from "../lx/ui.js";
import * as motion from "../lx/motion.js";
import { play } from "../lx/sound.js";
import { thingsOn } from "./done.js";
import { sampleKey } from "./sample-mode.js";
import { speakWord, stopSpeaking } from "./voice.js";
import { dayKey } from "../know/streak.js";
import { BETS, HANDS_EACH, HANDS_MOST, bonusOf, cardOf, deal, doubleDown, handsEarned, hit, japanese, paysOf, readings, stand, totalOf } from "./table.js";
import { atTable, coinsNow, handsToday, onXpChange } from "./xp.js";
import { coin } from "./xp-ui.js";

const KEY = sampleKey("lx.table.v1");
const n = (value) => Math.round(value).toLocaleString();
const SVG = "http://www.w3.org/2000/svg";
const ja = (text) => el("span", { lang: "ja" }, text);

const SUIT = {
  flower: ["#D9487D", "M7.8 6.4a4.2 4.2 0 1 0 8.4 0a4.2 4.2 0 1 0-8.4 0zM13.1 10.3a4.2 4.2 0 1 0 8.4 0a4.2 4.2 0 1 0-8.4 0zM11.1 16.5a4.2 4.2 0 1 0 8.4 0a4.2 4.2 0 1 0-8.4 0zM4.5 16.5a4.2 4.2 0 1 0 8.4 0a4.2 4.2 0 1 0-8.4 0zM2.5 10.3a4.2 4.2 0 1 0 8.4 0a4.2 4.2 0 1 0-8.4 0z"],
  moon: ["#B7791F", "M15.500 2.800A9.500 9.500 0 1 0 21.200 15 7.800 7.800 0 0 1 15.500 2.800Z"],
  wave: ["#2F6FB3", "M2 19C4 9 10 4 16 5.500 21 7 21.500 12 18 13 15.500 13.500 14.500 11.500 15.500 10 11 10 9.500 15 13 19Z"],
  leaf: ["#C2412D", "M12 2 14 7.500 18.500 6 17.500 11 22 12.500 17 15.500 17.500 18.500 13 17.500 12.700 22H11.300L11 17.500 6.500 18.500 7 15.500 2 12.500 6.500 11 5.500 6 10 7.500Z"],
};
function suitMark(suit) {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG, "path");
  path.setAttribute("d", SUIT[suit][1]);
  path.setAttribute("fill", SUIT[suit][0]);
  svg.append(path);
  return svg;
}

function cardNode(card, { back = false, fresh = false } = {}) {
  let node;
  if (back) node = el("span", { class: "lx-card", "data-back": "", role: "img", "aria-label": "A card face down" });
  else {
    const c = cardOf(card);
    const digits = el("span", { class: "lx-card-means" }, c.rank > 10 ? "10" : c.means);
    node = el(
      "button",
      {
        type: "button",
        class: "lx-card",
        "data-suit": c.suit,
        "aria-label": `${c.kana}, ${c.means}`,
        onclick: () => {
          node.toggleAttribute("data-told");
          speakWord(c.kana, { lang: "ja" });
        },
      },
      suitMark(c.suit),
      el("span", { class: "lx-card-kanji", lang: "ja" }, c.kanji),
      el("span", { class: "lx-card-kana", lang: "ja" }, c.kana),
      digits,
    );
  }
  if (fresh) requestAnimationFrame(() => node.isConnected && motion.appear(node, { rise: 0 }));
  return node;
}

// The total under a hand: in Japanese, its digits a tap away.
function totalNode(cards) {
  const { n: total } = totalOf(cards);
  const j = japanese(total);
  const digits = el("span", { class: "lx-table-digits" }, String(total));
  const node = el("button", { type: "button", class: "lx-table-total", "aria-label": `${j.kana}, ${total}`, onclick: () => (node.toggleAttribute("data-told"), speakWord(j.kana, { lang: "ja" })) }, ja(j.kanji), el("span", { class: "lx-table-kana", lang: "ja" }, j.kana), digits);
  return node;
}

const SAYS = {
  idle: ["Feeling lucky? 😏", "Your coins look better on me.", "Sit down. I don't bite. I'm ink."],
  play: ["Take another. I dare you.", "Hmm. Brave.", "Think. Or don't. I win either way."],
  win: ["Beginner's luck. 😤", "Fine. FINE.", "You counted cards. I saw you."],
  lose: ["Thanks for the coins 💅", "Go do a lesson, you'll need the money.", "I'd say sorry. I'm not."],
  tie: ["Boring. Again.", "We never speak of this."],
};
const RESULT = {
  blackjack: { word: "ブラックジャック", kana: "ブラックジャック", means: "Blackjack!", says: "win" },
  win: { word: "勝ち", kana: "かち", means: "You win", says: "win" },
  tie: { word: "引き分け", kana: "ひきわけ", means: "A tie", says: "tie" },
  lose: { word: "負け", kana: "まけ", means: "You lose", says: "lose" },
  bust: { word: "負け", kana: "まけ", means: "Over 21, you lose", says: "lose" },
};
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export function tablePage(page) {
  let alive = true;
  // { hand, quiz: [{ kana, right }] | null, answer: index | null, bonus }
  let game = null;
  let bet = BETS[1];
  let shown = 0; // how many of both hands' cards are on the table already: the rest come in
  try {
    game = JSON.parse(localStorage.getItem(KEY) ?? "null");
  } catch {}
  const keep = () => {
    try {
      if (game && !game.hand.result) localStorage.setItem(KEY, JSON.stringify(game));
      else localStorage.removeItem(KEY);
    } catch {}
  };

  const purse = el("p", { class: "lx-table-purse" });
  const tinta = ui.character({ size: 76, hidden: true, pokeable: true });
  const bubble = el("p", { class: "lx-table-says", role: "status" }, pick(SAYS.idle));
  const board = el("div", { class: "lx-table-board" });
  const bar = el("div", { class: "lx-table-bar" });
  page.replaceChildren(ui.pageTitle("Blackjack"), purse, el("div", { class: "lx-table-dealer" }, tinta, bubble), board, bar);

  const left = () => Math.max(0, handsEarned(thingsOn(dayKey()).length) - handsToday());
  const cardsOut = () => (game ? game.hand.you.length + game.hand.tinta.length : 0);

  // Over: what it pays, and Tinta's face about it.
  const over = () => {
    const { hand } = game;
    const pay = paysOf(hand);
    if (pay) atTable({ pay });
    const won = pay > hand.bet;
    if (won) game.quiz = readings(totalOf(hand.you).n);
    const { says, kana } = RESULT[hand.result];
    bubble.textContent = pick(SAYS[says]);
    ui.playCharacter(tinta, says === "win" ? "wrong" : says === "lose" ? "right" : "wave");
    play(won ? "session-done" : says === "lose" ? "wrong" : "tile-in");
    setTimeout(() => alive && game?.hand === hand && speakWord(kana, { lang: "ja" }), 700);
  };
  const move = (next) => {
    const was = game.hand;
    game.hand = next;
    if (next.result) over();
    else {
      play("tile-in");
      if (next.you.length > was.you.length) speakWord(japanese(totalOf(next.you).n).kana, { lang: "ja" });
      bubble.textContent = pick(SAYS.play);
    }
    keep();
    draw();
  };
  const start = () => {
    if (left() < 1 || coinsNow() < bet || !atTable({ hands: 1, bet })) return draw();
    stopSpeaking();
    shown = 0;
    game = { hand: deal(bet), quiz: null, answer: null };
    if (game.hand.result) over();
    else {
      play("tile-in");
      speakWord(japanese(totalOf(game.hand.you).n).kana, { lang: "ja" });
      bubble.textContent = pick(SAYS.play);
    }
    keep();
    draw();
  };

  const handNode = (name, cards, { hide = false, from }) =>
    el(
      "section",
      { class: "lx-table-hand", "aria-label": name },
      el("div", { class: "lx-table-line" }, el("h2", {}, name), hide ? null : totalNode(cards)),
      el("div", { class: "lx-table-cards" }, cards.map((card, i) => cardNode(card, { back: hide && i === 1, fresh: i >= from }))),
    );

  // On a small phone what's next may be under the tabs: brought into view, moving only if it has to.
  const showBar = () => requestAnimationFrame(() => alive && bar.scrollIntoView({ block: "nearest", behavior: motion.motionOn() ? "smooth" : "auto" }));

  const draw = () => {
    if (!alive) return;
    const coins = coinsNow();
    const more = left();
    purse.replaceChildren(coin(), el("strong", {}, n(coins)), el("span", { class: "lx-muted" }, `${more} ${more === 1 ? "hand" : "hands"} left today`));
    if (!game) {
      board.replaceChildren(
        el("p", { class: "lx-muted lx-table-how" }, "Get closer to 21 than Tinta without going over. The numbers are in Japanese: tap a card to hear it and see the digits."),
      );
      return drawBets(coins, more);
    }
    const { hand } = game;
    const live = !hand.result;
    const fresh = shown === 0;
    const yours = handNode("You", hand.you, { from: fresh ? 0 : Math.max(0, shown - 2) });
    board.replaceChildren(handNode("Tinta", hand.tinta, { hide: live, from: fresh ? 0 : live ? 99 : 1 }), yours);
    shown = hand.you.length + 2;
    if (live) {
      const canDouble = hand.you.length === 2 && coins >= hand.bet;
      const twice = ui.button("Double", { size: "lg", onclick: () => atTable({ bet: hand.bet }) && move(doubleDown(hand)) });
      twice.disabled = !canDouble;
      bar.replaceChildren(
        el("p", { class: "lx-table-bet" }, "Bet ", coin(), n(hand.bet)),
        el(
          "div",
          { class: "lx-table-buttons" },
          twoLine("Card", "もう一枚", "white", () => move(hit(hand))),
          twoLine("Stop", "ストップ", "gray", () => move(stand(hand))),
          twice,
        ),
      );
      showBar();
      return;
    }
    const result = RESULT[hand.result];
    const net = paysOf(hand) - hand.bet;
    board.append(
      el(
        "section",
        { class: "lx-table-result", "data-won": net > 0 ? "" : undefined },
        el("strong", {}, ja(result.word), result.word === result.kana ? null : el("span", { class: "lx-table-kana", lang: "ja" }, result.kana)),
        el("p", {}, `${result.means} · ${net > 0 ? `+${n(net)}` : net < 0 ? `−${n(-net)}` : "bet back"}${net ? " coins" : ""}`),
      ),
    );
    if (game.quiz) board.append(quizNode());
    drawBets(coins, more);
    showBar();
  };

  const twoLine = (text, japaneseText, variant, onclick) => {
    const node = ui.button(text, { variant, size: "lg", onclick });
    node.append(el("small", { lang: "ja" }, japaneseText));
    return node;
  };

  // After a win: how is your total said? Right adds a fifth of the bet.
  const quizNode = () => {
    const { hand, quiz, answer } = game;
    const total = totalOf(hand.you).n;
    const right = quiz.findIndex((one) => one.right);
    return el(
      "section",
      { class: "lx-table-quiz" },
      el("p", {}, answer === null ? "Bonus: how do you say " : answer === right ? `Right! +${bonusOf(hand)} coins. ` : "Not quite. ", el("strong", { lang: "ja" }, japanese(total).kanji), answer === null ? "?" : ` is ${japanese(total).kana}, ${total}.`),
      el(
        "div",
        { class: "lx-table-answers" },
        quiz.map((one, i) => {
          const b = ui.button(`${one.kana}${answer !== null && one.right ? " ✓" : answer === i ? " ✗" : ""}`, {
            onclick: () => {
              if (game.answer !== null) return;
              game.answer = i;
              if (one.right) atTable({ pay: bonusOf(hand) });
              play(one.right ? "right" : "wrong");
              setTimeout(() => alive && speakWord(japanese(total).kana, { lang: "ja" }), 450);
              draw();
            },
          });
          b.setAttribute("lang", "ja");
          b.disabled = answer !== null;
          return b;
        }),
      ),
    );
  };

  const drawBets = (coins, more) => {
    if (more < 1) {
      const max = handsToday() >= HANDS_MOST;
      return bar.replaceChildren(
        el("p", { class: "lx-table-closed" }, max ? "That's all for today. The table opens again tomorrow." : `Tinta only plays with people who study. Finish a lesson or a game for ${HANDS_EACH} hands.`),
        ...(max ? [] : [ui.button("Study", { variant: "go", size: "lg", block: true, onclick: () => (location.hash = "#study") })]),
      );
    }
    if (coins < BETS[0]) return bar.replaceChildren(el("p", { class: "lx-table-closed" }, "You're out of coins. A lesson earns about 200."));
    if (bet > coins) bet = BETS.findLast((one) => one <= coins);
    bar.replaceChildren(
      el(
        "div",
        { class: "lx-table-bets", role: "group", "aria-label": "Your bet" },
        BETS.map((one) => {
          const chip = el("button", { type: "button", class: "lx-chip-bet", "aria-pressed": String(one === bet), onclick: () => ((bet = one), drawBets(coinsNow(), left())) }, String(one));
          chip.disabled = one > coins;
          return chip;
        }),
      ),
      ui.button(game ? `Again for ${bet}` : `Deal for ${bet}`, { variant: "white", size: "lg", block: true, onclick: start }),
    );
  };

  draw();
  const off = onXpChange(() => {
    // Coins from another device or tab: the purse follows, the hand stays as it is.
    purse.querySelector("strong").textContent = n(coinsNow());
  });
  return {
    title: "Blackjack",
    back: { href: "#today", label: "Home" },
    dispose: () => {
      alive = false;
      off();
      stopSpeaking();
    },
  };
}
