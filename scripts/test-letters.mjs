// The letters page's rules and data (this copy's own; study/letters.js, public/letters/ja.json): every letter of the deck in a row once and with a
// picture, its own or what it's made of; every picture plain shapes; the lookalikes real letters; every word to read sayable, recorded, and offered
// only once its letters are met; the wrong readings never the right one. Exit 0 = pass.
import { readFileSync } from "node:fs";
import { ALIKE, alikeReady, canRead, lettersIn, madeLine, madeOf, masteryOf, misreadings, rowsOf, soundOut } from "../public/js/study/letters.js";

const read = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
const deck = new Map(read("packs/kana-ja.json").items.map((card) => [card.text, card.means]));
const { letters, words } = read("public/letters/ja.json");
const clips = read("public/audio/ja/index.json");
const sound = (letter) => deck.get(letter) ?? "!";
let failed = 0;
const check = (name, bad) => {
  if (bad.length) failed++;
  console.log(`${bad.length ? "FAIL" : "ok  "}  ${name}${bad.length ? `: ${bad.slice(0, 8).join(", ")}` : ""}`);
};
const cells = [...rowsOf(false), ...rowsOf(true)].flatMap((row) => row.cells).filter(Boolean);
check("every letter of the deck is in one row", [...[...deck.keys()].filter((letter) => cells.filter((cell) => cell === letter).length !== 1), ...cells.filter((cell) => !deck.has(cell))]);
check("a row's id can be kept as a star", [...rowsOf(false), ...rowsOf(true)].map((row) => row.id).filter((id, i, all) => !/^[a-z0-9/-]{1,80}$/.test(id) || all.indexOf(id) !== i));
check("every letter has a picture, or is made of ones that do", cells.filter((letter) => !letters[letter] && !(madeOf(letter)?.from.length && madeOf(letter).from.every((one) => letters[one]))));
check("a made letter's line says how it's said", cells.filter((letter) => !letters[letter] && !/^ji|^zu/.test(sound(letter)) && !madeLine(letter, sound).includes(sound(letter))));
check("a picture says how it's said, and its trick", Object.keys(letters).filter((letter) => !letters[letter].trick || !letters[letter].say.startsWith(sound(letter).split(" ")[0]) || !letters[letter].strokes.length));
const SHAPES = new Set(["path", "circle", "ellipse", "rect", "text"]);
const plain = ([tag, attrs]) => SHAPES.has(tag) && Object.entries(attrs).every(([key, value]) => !/^on|href|style/i.test(key) && !/url\(|javascript|NaN/i.test(String(value)));
check("a planted script isn't a plain shape", plain(["script", {}]) || plain(["path", { onclick: "x" }]) ? ["it passed"] : []);
check("pictures are plain shapes", Object.keys(letters).filter((letter) => ![...letters[letter].back, ...letters[letter].front].every(plain)));
check("lookalikes are letters of one script, with a tip", ALIKE.filter((group) => !group.tip || group.letters.length < 2 || !group.letters.every((one) => deck.has(one))).map((group) => group.letters.join("")));
check("a lookalike waits until all of it is met", alikeReady(new Set(["シ"])).length || !alikeReady(new Set(["シ", "ツ"])).length ? ["シツ"] : []);
const all = new Set(cells);
check("every word is recorded and can be sounded out", words.filter(([word, means]) => !means || !clips[word] || !canRead(word, all) || soundOut(lettersIn(word), sound).includes("!")).map(([word]) => word));
check("a word with a letter you haven't met isn't offered", canRead("ねこ", new Set(["ね"])) || !canRead("ねこ", new Set(["ね", "こ"])) ? ["ねこ"] : []);
check("the first row already has words", words.filter(([word]) => canRead(word, new Set("あいうえお"))).length < 4 ? ["too few"] : []);
check("wrong readings: three, none the right one", words.filter(([word]) => { const wrong = misreadings(word, all, sound); return new Set(wrong).size !== 3 || wrong.includes(soundOut(lettersIn(word), sound)); }).map(([word]) => word));
check("コーヒー is koohii", soundOut(lettersIn("コーヒー"), sound) === "koohii" ? [] : [soundOut(lettersIn("コーヒー"), sound)]);
// Mastered: right on three different days within thirty; the same day counts once; a miss, even on day 58, takes it away; a hint is no day.
const DAY = 86_400_000;
const start = new Date(2026, 10, 1, 12).getTime();
const said = (...days) => days.map((day) => ({ at: start + Math.abs(day) * DAY, outcome: Object.is(day, -0) || day < 0 ? "wrong" : "right", skill: "read", help: "none" }));
const stands = (rows, day) => { const { mastered, have, lost } = masteryOf(rows, start + day * DAY); return `${mastered} ${have} ${Boolean(lost)}`; };
for (const [name, rows, day, want] of [
  ["three days", said(0, 3, 10), 58, "true 3 false"], ["the same day three times", said(0, 0.01, 0.02), 1, "false 1 false"], ["three days spread too thin", said(0, 20, 40), 41, "false 2 false"],
  ["missed on day 58", said(0, 3, 10, -58), 58, "false 0 true"], ["earned back", said(0, 3, 10, -58, 59, 60, 61), 61, "true 3 false"], ["a miss before it", said(0, 1, -2, 3), 3, "false 1 false"],
  ["hints", said(0, 3, 10).map((row) => ({ ...row, help: "answer" })), 11, "false 0 false"], ["nothing yet", [], 0, "false 0 false"],
]) check(`mastered: ${name}`, stands(rows, day) === want ? [] : [`${stands(rows, day)}, not ${want}`]);
process.exit(failed ? 1 : 0);
