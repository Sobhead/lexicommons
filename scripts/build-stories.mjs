// The Japanese stories, from their plain text (scripts/stories/ja.txt says how it's written) to what the app reads (public/stories/ja.json): each
// word with its reading and what it means, taken from the lessons (packs/path-ja.json). A word no lesson has taught by then, or anything
// malformed, stops it. `node scripts/build-stories.mjs [--check]` (--check: exit 1 when the file isn't what the text gives).
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const at = (path) => new URL(`../${path}`, import.meta.url);
const pack = JSON.parse(readFileSync(at("packs/path-ja.json"), "utf8"));
const items = new Map(pack.items.map((item) => [item.id, item]));
const order = pack.lessons.map((lesson) => lesson.id);
const bare = (text) => text.replace(/[、。]/g, "");

// A meaning short enough for a tap: without its examples and notes.
// Every written form with how it's read and its dictionary form, and the first lesson that has it.
const brief = (means) => means.split(/[;:(]|, (?:said|before|after|or let)/)[0].trim();
const forms = new Map();
const meanings = new Map(); // a form as a lesson says it: 飲みます → drink
pack.lessons.forEach((lesson, i) => {
  const see = (text, lemma, reading) => {
    const key = bare(text);
    if (!forms.has(key)) forms.set(key, { from: i, lemma: lemma ?? null, readings: new Map() });
    const form = forms.get(key);
    form.lemma ??= lemma ?? null;
    if (reading) form.readings.set(bare(reading), (form.readings.get(bare(reading)) ?? 0) + 1);
  };
  for (const id of lesson.items) for (const [text, lemma, reading] of items.get(id).words) see(text, lemma, reading);
  for (const word of lesson.words) {
    for (const form of word.forms ?? []) see(form, word.lemma);
    for (const part of (word.means ?? "").split(/;\s*/)) {
      const [, form, means] = /^(\S+) = (.+)$/.exec(part) ?? [];
      if (form && !meanings.has(form)) meanings.set(form, brief(means));
    }
  }
});
// 何 is なん before です and 時, なに before a particle; and what the lessons have as whole phrases.
const READ = [[/^何$/, (next) => (/^(です|時)/.test(next ?? "") ? "なん" : "なに")]];
const PHRASES = { お願いします: "please", すみません: "excuse me, sorry", ありがとうございます: "thank you", けっこうです: "no thanks", こんにちは: "hello", を: "marks what it's done to", は: "marks what it's about", が: "marks who or what does it", に: "to, at, in", で: "at, with", も: "too", の: "of, ’s", と: "and, with", か: "makes it a question", です: "is, are", から: "because, from", だれか: "someone", だれ: "who", 何: "what", 何か: "something", もう: "already, now", 見ました: "saw, looked", 開けましょう: "let's open; with か, shall I open?", 開けて: "open (please)", 手伝って: "help (please)", 止まって: "stop (please)", 急がないで: "don't hurry", 読んで: "read (please)", 飲んで: "drink (please)", ください: "please", 寝ています: "am asleep", 寝たい: "want to sleep", 寝ます: "go to bed", 起きて: "got up, and then", 待っています: "am waiting", 散歩しています: "am taking a walk", 習っています: "am learning", 聞こえました: "heard", 聞きたい: "want to ask", 始まりました: "started", 怖くない: "not scary", 怖かった: "was scary", 見ましょう: "let's watch", どう: "how, how about", 作りましょう: "let's make; with か, shall I make?", 手伝いましょう: "let's help; with か, shall I help?", 飲みましょう: "let's drink", 食べましょう: "let's eat", 帰りましょう: "let's go home", なくしません: "won't lose", 起きません: "won't get up", 準備: "getting ready", あります: "there is, have", 食べたい: "want to eat", 飲みたい: "want to drink", 知っています: "know" };

const problems = [];
function wordsOf(text, after, where) {
  const tokens = text.trim().split(/\s+/);
  return tokens.map((token, i) => {
    const key = bare(token);
    const form = forms.get(key);
    if (!form || form.from > order.indexOf(after)) problems.push(`${where}: ${key} isn't taught by ${after}`);
    const fixed = READ.find(([match]) => match.test(key))?.[1](bare(tokens[i + 1] ?? ""));
    const reading = fixed ?? [...(form?.readings ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (/\p{Script=Han}/u.test(key) && !reading) problems.push(`${where}: ${key} has no reading`);
    const means = PHRASES[key] ?? meanings.get(key) ?? brief(pack.words[form?.lemma] ?? pack.words[key] ?? "");
    if (!means) problems.push(`${where}: ${key} has no meaning`);
    return [token, reading && reading !== key ? reading : null, String(means ?? "")];
  });
}

// Who says what in which voice (Kokoro's), and the name of a line's recording: its voice and its words, so a line that changes gets a new one.
export const VOICES = { T: "jf_alpha", C: "jf_tebukuro", S: "jf_gongitsune", M: "jf_nezumi", F: "jf_gongitsune", O: "jm_kumo", W: "jm_kumo", D: "jm_kumo" };
const clipOf = (who, words) => createHash("sha1").update(`story1:${VOICES[who]}:${words.map(([text]) => text).join("")}`).digest("hex").slice(0, 12);

export function buildStories(source) {
  problems.length = 0;
  const stories = [];
  for (const [n, raw] of source.split("\n").entries()) {
    const line = raw.trim();
    const where = `line ${n + 1}`;
    if (!line || line.startsWith("#")) continue;
    const story = stories.at(-1);
    if (line.startsWith("==")) {
      const [id, after, title, art] = line.slice(2).split("|").map((part) => part.trim());
      if (!order.includes(after) || !/^[a-z]{1,30}$/.test(id) || stories.some((one) => one.id === id)) problems.push(`${where}: ${id} after ${after}`);
      if (story && order.indexOf(after) < order.indexOf(story.after)) problems.push(`${where}: out of order`);
      stories.push({ id, after, title, art, lines: [], questions: [] });
    } else if (line.startsWith("? ")) {
      const [asks, right, ...wrong] = line.slice(2).split("|").map((part) => part.trim());
      if (wrong.length !== 2) problems.push(`${where}: three answers`);
      story.questions.push({ asks, right, wrong });
    } else {
      const [, who, picks, rest] = /^([A-Z])(:|\?)\s*(.+)$/.exec(line) ?? [];
      if (!who) { problems.push(`${where}: ${line}`); continue; }
      const parts = rest.split("|").map((part) => part.trim());
      const asks = picks === "?" ? parts.shift() : null;
      const [text, means] = parts.shift().split(" = ").map((part) => part.trim());
      if (!means || (asks && parts.length !== 2)) problems.push(`${where}: ${line}`);
      if (!VOICES[who]) problems.push(`${where}: who is ${who}?`);
      const words = wordsOf(text, story.after, where);
      story.lines.push({ who, clip: clipOf(who, words), words, means, ...(asks ? { asks, wrong: parts.map((part) => wordsOf(part, story.after, where)) } : {}) });
    }
  }
  for (const story of stories) if (story.lines.length < 5 || story.questions.length !== 2) problems.push(`${story.id}: ${story.lines.length} lines, ${story.questions.length} questions`);
  return { stories, problems: [...problems] };
}

if (process.argv[1]?.endsWith("build-stories.mjs")) {
  const { stories, problems: bad } = buildStories(readFileSync(at("scripts/stories/ja.txt"), "utf8"));
  if (bad.length) {
    console.error(bad.join("\n"));
    process.exit(1);
  }
  const text = `${JSON.stringify({ language: "ja", stories }).replaceAll('{"id"', '\n{"id"')}\n`;
  const list = `// Made by scripts/build-stories.mjs from scripts/stories/ja.txt: [id, the lesson of path-ja it comes after, title, picture].\nexport const STORIES = [\n${stories.map(({ id, after, title, art }) => `  ${JSON.stringify([id, after, title, art])},\n`).join("")}];\n`;
  const same = (path, made) => readFileSync(at(path), "utf8") === made;
  if (process.argv.includes("--check")) process.exit(same("public/stories/ja.json", text) && same("public/js/study/stories-list.js", list) ? 0 : 1);
  mkdirSync(at("public/stories"), { recursive: true });
  writeFileSync(at("public/js/study/stories-list.js"), list);
  writeFileSync(at("public/stories/ja.json"), text);
  console.log(`${stories.length} stories, ${stories.reduce((sum, story) => sum + story.lines.length, 0)} lines, ${text.length} characters`);
}
