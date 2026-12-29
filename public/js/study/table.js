// Blackjack against Tinta, its cards numbered in Japanese (this copy's own), pure: the cards, the rules and what a hand pays. Played with coins
// (study/xp.js), never money, and only with hands your studying has earned that day (handsEarned).
//   - Dealt from one fresh deck a hand. Face cards count ten, an ace one or eleven. Tinta draws to 17.
//   - A blackjack pays 3 to 2, a win 1 to 1, a tie gives the bet back.
//   - After a win, reading your total right in Japanese adds a fifth of the bet.

export const BETS = [10, 25, 50, 100];
export const HANDS_EACH = 5; // hands each finished lesson, practice or game earns that day
export const HANDS_MOST = 20; // a day, at most
export const handsEarned = (finished) => Math.min(HANDS_MOST, finished * HANDS_EACH);

export const SUITS = ["flower", "moon", "wave", "leaf"];
const DIGIT = [null, ["一", "いち"], ["二", "に"], ["三", "さん"], ["四", "よん"], ["五", "ご"], ["六", "ろく"], ["七", "なな"], ["八", "はち"], ["九", "きゅう"]];
/** A number from 1 to 99 as Japanese writes and reads it: { kanji, kana }. */
export function japanese(n) {
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  const ten = tens ? [tens > 1 ? DIGIT[tens][0] + "十" : "十", tens > 1 ? DIGIT[tens][1] + "じゅう" : "じゅう"] : ["", ""];
  const one = ones ? DIGIT[ones] : ["", ""];
  return { kanji: ten[0] + one[0], kana: ten[1] + one[1] };
}
const FACES = { 11: { kanji: "侍", kana: "さむらい", means: "Samurai, counts 10" }, 12: { kanji: "姫", kana: "ひめ", means: "Princess, counts 10" }, 13: { kanji: "王", kana: "おう", means: "King, counts 10" } };

/** A card (0–51): { rank 1–13, suit, value, kanji, kana, means }. */
export function cardOf(card) {
  const rank = (card % 13) + 1;
  const suit = SUITS[Math.floor(card / 13)];
  if (rank > 10) return { rank, suit, value: 10, ...FACES[rank] };
  return { rank, suit, value: rank, ...japanese(rank), means: rank === 1 ? "1 or 11" : String(rank) };
}

/** A hand's total, an ace as eleven where it fits: { n, soft }. */
export function totalOf(cards) {
  const n = cards.reduce((sum, card) => sum + cardOf(card).value, 0);
  return cards.some((card) => card % 13 === 0) && n <= 11 ? { n: n + 10, soft: true } : { n, soft: false };
}
const blackjack = (cards) => cards.length === 2 && totalOf(cards).n === 21;

export function shuffled(random = Math.random) {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

/** A new hand: { bet, deck (what's left), you, tinta, doubled, result: null }, settled already when either has a blackjack. */
export function deal(bet, random) {
  const deck = shuffled(random);
  const [a, b, c, d] = deck.splice(0, 4);
  const hand = { bet, deck, you: [a, c], tinta: [b, d], doubled: false, result: null };
  return blackjack(hand.you) || blackjack(hand.tinta) ? settle(hand) : hand;
}
/** Another card for you; past 21 the hand is over, at 21 it stands. */
export function hit(hand) {
  if (hand.result) return hand;
  const [card, ...deck] = hand.deck;
  const next = { ...hand, deck, you: [...hand.you, card] };
  const { n } = totalOf(next.you);
  return n > 21 ? settle(next) : n === 21 ? stand(next) : next;
}
/** You stop: Tinta draws to 17, and the hand is settled. */
export function stand(hand) {
  if (hand.result) return hand;
  const deck = [...hand.deck];
  const tinta = [...hand.tinta];
  while (totalOf(tinta).n < 17) tinta.push(deck.shift());
  return settle({ ...hand, deck, tinta });
}
/** Twice the bet, one card more, and you stop. */
export function doubleDown(hand) {
  if (hand.result || hand.you.length !== 2 || hand.doubled) return hand;
  const next = hit({ ...hand, bet: hand.bet * 2, doubled: true });
  return next.result ? next : stand(next);
}
function settle(hand) {
  const you = totalOf(hand.you).n;
  const tinta = totalOf(hand.tinta).n;
  const mine = blackjack(hand.you);
  const his = blackjack(hand.tinta);
  const result = you > 21 ? "bust" : mine && !his ? "blackjack" : his && !mine ? "lose" : tinta > 21 || you > tinta ? "win" : you === tinta ? "tie" : "lose";
  return { ...hand, result };
}
/** What a settled hand gives back, the bet included. */
export const paysOf = ({ bet, result }) => (result === "blackjack" ? bet + Math.floor(bet * 1.5) : result === "win" ? bet * 2 : result === "tie" ? bet : 0);
export const bonusOf = ({ bet }) => Math.ceil(bet / 5);

/** The question after a win: your total's readings, one right: [{ kana, right }] in a mixed order. */
export function readings(n, random = Math.random) {
  const near = [n - 1, n + 1, n - 10, n + 10, n - 2, n + 2].filter((m) => m >= 2 && m <= 29 && m !== n);
  const wrong = [];
  while (wrong.length < 2) wrong.push(near.splice(Math.floor(random() * Math.min(4, near.length)), 1)[0]);
  const all = [n, ...wrong].map((m) => ({ kana: japanese(m).kana, right: m === n }));
  return all.map((one) => [random(), one]).sort((a, b) => a[0] - b[0]).map(([, one]) => one);
}
