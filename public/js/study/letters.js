// Japanese's letters beyond their deck (this copy's own; letters-ui.js draws it): the rows they're learned in, how the marked and combined ones are
// made of the basic 46, the ones that look alike and how to tell them apart, and the real words to read with the letters you know. Pure.

import { addDays, dayKey, dayNumber } from "../know/streak.js";

const DECK = "kana-ja";
export const letterUnit = (id) => `k:${DECK}/${id}`;
/** A gold letter is a mastered one: right on this many different days, within so many days. One wrong answer, whenever it is, and it's to be earned again. */
export const GOLD = 3;
export const MASTER_DAYS = 30;
/**
 * How far a letter is to mastered, from its answers in time order: { mastered, since (when), have (its days so far, 0–3), today (it's had today's),
 * lost (when a mastered one was missed, until it's back) }.
 */
export function masteryOf(rows, now = Date.now()) {
  let days = [];
  let since = null;
  let lost = null;
  const recent = (at) => days.filter((day) => day > addDays(dayKey(at), -MASTER_DAYS));
  for (const row of rows) {
    if (row.skill === "sound" || row.activity === "marked") continue;
    if (row.outcome === "wrong") {
      if (since) lost = row.at;
      since = null;
      days = [];
    } else if (row.outcome === "right" && row.help !== "answer" && !since) {
      const day = dayKey(row.at);
      if (days.includes(day)) continue;
      days = [...recent(row.at), day];
      if (days.length >= GOLD) [since, lost] = [row.at, null];
    }
  }
  const today = days.includes(dayKey(now));
  return { mastered: Boolean(since), since, have: since ? GOLD : recent(now).length, today, lost };
}

/**
 * When a letter comes back by itself, in days (a day starts at 4 am): the day after it's learned, then each time it's right on its day, longer.
 * One wrong answer and it starts over. Going over it before its day (a practice, a game) moves nothing, unless it's wrong.
 */
export const GAPS = [1, 3, 7, 14, 30, 60, 120];
/**
 * A letter's place in that, from its answers in time order: { isNew (never asked), missed (the last answer), right (how many), step (into GAPS),
 * days (until it's back: 0 today or before, negative late), due }.
 */
export function letterClock(rows, now = Date.now()) {
  let step = -1;
  let back = null; // the day it's back, as a number
  let missed = false;
  let right = 0;
  for (const row of rows) {
    if (row.skill === "sound" || row.activity === "marked" || (row.outcome !== "right" && row.outcome !== "wrong")) continue;
    const day = dayNumber(dayKey(row.at));
    if (row.outcome === "wrong" || row.help === "answer") {
      step = -1;
      back = day;
      missed = true;
      continue;
    }
    right++;
    missed = false;
    if (back !== null && day < back) continue;
    step = Math.min(step + 1, GAPS.length - 1);
    back = day + GAPS[step];
  }
  const days = back === null ? null : back - dayNumber(dayKey(now));
  return { isNew: back === null, missed, right, step, days, due: days !== null && days <= 0 };
}

/** The big prizes of the letters page: every basic letter of a script gold leaves an outfit (never sold), and every letter there is, coins. */
export const GRAND = [
  { id: "letters/all-hira", name: "All basic hiragana", script: "hira", sort: "basic", pays: 500, outfit: "gradcap" },
  { id: "letters/all-kata", name: "All basic katakana", script: "kata", sort: "basic", pays: 500, outfit: "topknot" },
  { id: "letters/all", name: "Every single letter", pays: 1000 },
];
export const PRIZES = [
  { id: "gradcap", outfit: "Graduation cap", how: "All hiragana gold" },
  { id: "topknot", outfit: "Samurai topknot", how: "All katakana gold" },
];
/** The letters a big prize takes. */
export const lettersOf = (grand) =>
  [...(grand.script === "kata" ? [] : rowsOf(false)), ...(grand.script === "hira" ? [] : rowsOf(true))].filter((row) => !grand.sort || row.sort === grand.sort).flatMap((row) => row.cells.filter(Boolean));

export const isKatakana = (text) => /^[ァ-ヺー]/.test(text);
export const toHiragana = (text) => text.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
const toKatakana = (text) => text.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

const ROWS = [
  ["a", "あいうえお"], ["ka", "かきくけこ"], ["sa", "さしすせそ"], ["ta", "たちつてと"], ["na", "なにぬねの"], ["ha", "はひふへほ"], ["ma", "まみむめも"], ["ya", "や ゆ よ"], ["ra", "らりるれろ"], ["wa", "わ   を"], ["n", "ん"],
  ["ga", "がぎぐげご"], ["za", "ざじずぜぞ"], ["da", "だぢづでど"], ["ba", "ばびぶべぼ"], ["pa", "ぱぴぷぺぽ"],
];
const COMBINED = "きしちにひみりぎじびぴ";
/** The rows of one script, in learning order: [{ id, sort: "basic" | "marked" | "combined", cells: [letter or null] }]. */
export function rowsOf(katakana) {
  const write = (text) => (katakana ? toKatakana(text) : text);
  const kind = katakana ? "kata" : "hira";
  return [
    ...ROWS.map(([id, letters], i) => ({ id: `letters/${kind}-${id}`, sort: i < 11 ? "basic" : "marked", cells: [...letters].map((one) => (one === " " ? null : write(one))) })),
    ...[...COMBINED].map((one, i) => ({ id: `letters/${kind}-y${i + 1}`, sort: "combined", cells: ["ゃ", "ゅ", "ょ"].map((small) => write(one + small)) })),
  ];
}

const MARKED = { が: "か", ぎ: "き", ぐ: "く", げ: "け", ご: "こ", ざ: "さ", じ: "し", ず: "す", ぜ: "せ", ぞ: "そ", だ: "た", ぢ: "ち", づ: "つ", で: "て", ど: "と", ば: "は", び: "ひ", ぶ: "ふ", べ: "へ", ぼ: "ほ", ぱ: "は", ぴ: "ひ", ぷ: "ふ", ぺ: "へ", ぽ: "ほ" };
const SMALL = { ゃ: "や", ゅ: "ゆ", ょ: "よ" };
/** What a letter is made of, when it isn't one of the basic ones: { from: [letters with a picture], mark (on the first): "゛" | "゜" | null, small, first } or null. */
export function madeOf(letter) {
  const plain = toHiragana(letter);
  const write = (text) => (isKatakana(letter) ? toKatakana(text) : text);
  if (plain.length === 2) {
    if (!SMALL[plain[1]]) return null;
    // ぎゃ is ぎ and a small ゃ, and ぎ is き with its ticks.
    const own = madeOf(write(plain[0]));
    return { from: [own?.from[0] ?? write(plain[0]), write(SMALL[plain[1]])], mark: own?.mark ?? null, small: write(plain[1]), first: write(plain[0]) };
  }
  const base = MARKED[plain];
  return base ? { from: [write(base)], mark: /[ぱぴぷぺぽ]/.test(plain) ? "゜" : "゛", small: null } : null;
}

const first = (sound) => sound.split(" ")[0];
/** How to remember a letter that has no picture of its own, in words. sound: letter → how it's said (the deck's means). */
export function madeLine(letter, sound) {
  const made = madeOf(letter);
  if (!made) return null;
  const said = first(sound(letter));
  const [base, y] = made.from;
  if (made.small) return `${made.first} (${first(sound(made.first))}) and a small ${y} (${first(sound(y))}), said in one go: ${said}.`;
  if (made.mark === "゜") return `${base} with a little circle. The circle pops like a p: ${said}.`;
  const same = { ぢ: "じ", づ: "ず" }[toHiragana(letter)];
  if (same) return `${base} with two ticks. It sounds just like ${isKatakana(letter) ? toKatakana(same) : same}, and you'll rarely see it.`;
  return `${base} with two ticks. The ticks make it buzz: ${first(sound(base))} turns into ${said}.`;
}

/** The letters that look alike, a few at a time, with how to tell them apart. */
export const ALIKE = [
  ["あお", "お has the extra dot on the right: the olive's stone flying out."],
  ["いり", "In い the left line is the long one. In り the right one is."],
  ["きさ", "き has two lines across, like a key's teeth. さ has one."],
  ["さち", "さ has a bowl at the bottom, open on the right. ち has a round belly on the right."],
  ["けはほ", "は ends in a loop, け doesn't. ほ is は with one more line on top."],
  ["こに", "に is こ with a sword on the left."],
  ["たな", "た ends in two short lines. な ends in a loop."],
  ["ぬめ", "ぬ ends in a loop, a noodle hanging out. め doesn't."],
  ["ねれわ", "Look at the end. ね curls into a tail, れ kicks out, わ is just round."],
  ["るろ", "る has the ruby in its loop. ろ was robbed."],
  ["うら", "う is one smooth curve under its hat. ら goes straight down first."],
  ["まも", "ま ends in a loop. も ends in a hook."],
  ["くへ", "く stands up, a beak open to the right. へ lies down, a hedgehog's back."],
  ["はばぱ", "Two ticks buzz: ば is ba. The little circle pops: ぱ is pa. は alone is ha."],
  ["シツ", "シ's two eyes line up on the left, and its long line goes up. ツ's two drops line up on top, and its line comes down."],
  ["ソン", "ソ's long line comes down from the top. ン's goes up from the bottom."],
  ["シン", "シ has two short lines, ン has one."],
  ["ツソ", "ツ has two drops, ソ has one needle."],
  ["ノソ", "ノ is one line alone. ソ has the needle beside it."],
  ["アマ", "ア's tail slides down to the left. マ's tail is short and points right."],
  ["ウワフ", "ウ wears a hat, ワ lost it, and フ has no left side either."],
  ["クケタ", "ク is open. ケ has its line sticking out to the right. タ has a short line inside, the taco's filling."],
  ["コユヨ", "ユ's bottom line sticks out past the corner, コ's doesn't. ヨ has one more line in the middle."],
  ["ヌスメ", "ス is a hanger with a leg. ヌ crosses it with a chopstick. メ is just the two swords."],
  ["ラヲ", "ラ's top line floats free. ヲ's is joined to the rest."],
  ["チテ", "テ has two flat lines and a tail under them. In チ the line goes right through."],
  ["ルレ", "レ is one check mark. ル has another line on the left."],
  ["サセ", "サ has two lines going down. セ has one, and it turns at the bottom."],
  ["ナメ", "ナ is a flat line with a tusk through it. メ is an X."],
  ["ロコ", "ロ is closed. コ is open on the left."],
].map(([letters, tip]) => ({ letters: [...letters], tip }));

/** The groups you can drill: every letter of them met. */
export const alikeReady = (met) => ALIKE.filter((group) => group.letters.every((letter) => met.has(letter)));

/** A word's letters as the deck has them (しゃ is one); the long mark (ー) and small っ stay as they are. */
export const lettersIn = (word) => word.match(/[ぁ-ゖァ-ヺ][ゃゅょャュョ]|[ぁ-ゖァ-ヺー]/g) ?? [];
/** Whether you can read a word: every letter of it met. The long mark (ー) is explained as it comes up. */
export const canRead = (word, met) => lettersIn(word).every((letter) => letter === "ー" || met.has(letter));
/** How a word is said, letter by letter, in the deck's own spelling; ー doubles the vowel before it. */
export function soundOut(letters, sound) {
  let out = "";
  for (const letter of letters) out += letter === "ー" ? out.slice(-1) : first(sound(letter));
  return out;
}

/** Three wrong ways to read a word: one of its letters taken for another, one that looks like it when there is one. pick: random 0–1. */
export function misreadings(word, met, sound, random = Math.random) {
  const letters = lettersIn(word);
  const right = soundOut(letters, sound);
  const out = new Set();
  const swaps = [];
  letters.forEach((letter, at) => {
    if (letter === "ー") return;
    const alike = new Set(ALIKE.filter((group) => group.letters.includes(letter)).flatMap((group) => group.letters));
    for (const other of met) if (other !== letter && isKatakana(other) === isKatakana(letter) && other.length === letter.length) swaps.push([alike.has(other) ? random() : 1 + random(), at, other]);
  });
  for (const [, at, other] of swaps.sort((a, b) => a[0] - b[0])) {
    const said = soundOut(letters.map((one, i) => (i === at ? other : one)), sound);
    if (said !== right) out.add(said);
    if (out.size === 3) break;
  }
  return [...out];
}
