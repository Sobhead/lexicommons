// The Japanese stories (this copy's own; scripts/stories/ja.txt): what the app has is what the text makes; every word taught by the lesson a story
// comes after, a planted one from later caught; every line with its recording, readings over its kanji and a meaning for each word; answers
// that differ. Exit 0 = pass.
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { VOICES, buildStories } from "./build-stories.mjs";
import { STORIES } from "../public/js/study/stories-list.js";

const at = (path) => new URL(`../${path}`, import.meta.url);
const source = readFileSync(at("scripts/stories/ja.txt"), "utf8");
const { stories, problems } = buildStories(source);
assert.deepEqual(problems, []);
const kept = JSON.parse(readFileSync(at("public/stories/ja.json"), "utf8"));
assert.deepEqual(kept.stories, JSON.parse(JSON.stringify(stories)), "run node scripts/build-stories.mjs");
assert.deepEqual(STORIES, stories.map(({ id, after, title, art }) => [id, after, title, art]));
// Controls: a word from a later lesson, a word there isn't, two answers in place of three.
for (const [from, to, why] of [["T: すみません、 お茶 を 一つ", "T: すみません、 映画 を 一つ", /映画 isn't taught/], ["牛乳。 = Here", "牛入。 = Here", /牛入/], ["| Tea | Coffee | Milk", "| Tea | Coffee", /three answers/]]) {
  assert.ok(source.includes(from), from);
  assert.ok(buildStories(source.replace(from, to)).problems.some((one) => why.test(one)), String(why));
}
for (const story of kept.stories) {
  assert.equal(story.lines.filter((line) => line.asks).length, 1, `${story.id}: one reply to choose`);
  for (const line of story.lines) {
    const text = line.words.map(([word]) => word).join("");
    const clip = at(`public/audio/ja/${line.clip}.mp3`);
    assert.ok(existsSync(clip) && statSync(clip).size > 2000, `${story.id}: ${text} (${line.clip}) has no recording`);
    assert.ok(VOICES[line.who] && line.means);
    for (const [word, reading, gloss] of [line.words, ...(line.wrong ?? [])].flat()) {
      assert.ok(gloss, word);
      assert.ok(!/\p{Script=Han}/u.test(word) || /^[ぁ-ゖー]+$/.test(reading), `${word} ${reading}`);
    }
    if (line.wrong) assert.equal(new Set([text, ...line.wrong.map((words) => words.map(([word]) => word).join(""))]).size, 3);
  }
  for (const { right, wrong } of story.questions) assert.equal(new Set([right, ...wrong]).size, 3);
}
console.log(`ok: ${kept.stories.length} stories`);
