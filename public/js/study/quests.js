// Daily quests and the speed round (this copy's own): the rules, pure. Three small quests a day, one of each sort, the same three for the whole
// day on every device; each pays coins as it's done, and all three leave a chest. What counts toward them is a day's tally (study/xp.js
// tally:<day>:<device>), counted as you play. A speed round is a minute of letters: your best is kept, a new best pays, medals mark the way.
// quests-ui.js and speed-ui.js draw them; quests-now.js works out what you can be asked for.

export const QUEST = { pays: 30, count: 3 };

/** What a day counts: "sum" adds up, "most" keeps the best one. */
export const TALLY = { right: "sum", recall: "sum", sessions: "sum", lessons: "sum", letters: "sum", words: "sum", alike: "sum", kanji: "sum", heard: "sum", story: "sum", mended: "sum", combo: "most", speed: "most" };

const s = (n) => (n === 1 ? "" : "s");
// sort: a day has one of each. needs: how many it may ask for. can: what you can do today (quests-now.js), so nothing asks for what isn't open yet.
const KINDS = [
  { id: "right", sort: "work", needs: [20, 30, 40], mark: "✅", say: (n) => `Get ${n} answers right`, href: "#study" },
  { id: "sessions", sort: "work", needs: [2, 3], mark: "🔁", say: (n) => `Finish ${n} sessions`, href: "#study" },
  { id: "lessons", sort: "work", needs: [1], mark: "📘", say: () => "Finish a lesson", href: "#study/session/lesson", can: (can) => can.lesson },
  { id: "combo", sort: "skill", needs: [6, 8, 10, 12], mark: "🔥", say: (n) => `Get ${n} right in a row`, href: "#study" },
  { id: "letters", sort: "skill", needs: [10, 15, 20], mark: "あ", say: (n) => `Get ${n} letters right`, href: "#study/session/deck/kana-ja", can: (can) => can.letters >= 1 || can.deck },
  { id: "recall", sort: "skill", needs: [5, 8], mark: "⌨️", say: (n) => `Type or say ${n} answers`, href: "#study", can: (can) => can.lessons >= 3 },
  { id: "kanji", sort: "skill", needs: [5], mark: "字", say: (n) => `Get ${n} kanji right`, href: "#settings/kanji", can: (can) => can.kanji >= 5 },
  { id: "mended", sort: "skill", needs: [5], mark: "📕", say: (n) => `Get ${n} right from your mistake book`, href: "#settings/mistakes", can: (can) => can.mistakes >= 5 },
  { id: "speed", sort: "game", mark: "⏱️", say: (n) => `Score ${n} in a speed round`, href: "#settings/speed", can: (can) => can.letters >= SPEED.least, needs: [10] },
  { id: "words", sort: "game", needs: [5, 8], mark: "📖", say: (n) => `Read ${n} real words`, href: "#settings/letters", can: (can) => can.letters >= 10 },
  { id: "story", sort: "game", needs: [1], mark: "📚", say: () => "Read a new story", href: "#settings/stories", can: (can) => can.stories >= 1 },
  { id: "alike", sort: "game", needs: [1], mark: "👀", say: (n) => `Finish ${n} lookalikes round${s(n)}`, href: "#settings/letters", can: (can) => can.alike },
  { id: "heard", sort: "game", needs: [8, 12], mark: "🎧", say: (n) => `Listen to ${n} sentences hands-free`, href: "#settings/handsfree", can: (can) => can.lessons >= 3 },
];
const BY_ID = new Map(KINDS.map((kind) => [kind.id, kind]));
const MOST = 200;

/** A quest as it's kept ("combo:10") → { key, id, need, text, mark, href }, or null when it isn't one. */
export function readQuest(kept) {
  const [, id, need] = /^([a-z]{1,12}):(\d{1,3})$/.exec(kept) ?? [];
  const kind = BY_ID.get(id);
  const n = Number(need);
  return kind && n >= 1 && n <= MOST ? { key: kept, id, need: n, text: kind.say(n), mark: kind.mark, href: kind.href } : null;
}

// The same words always make the same numbers (0–1), one after another.
function numbersFrom(text) {
  let h = [...text].reduce((sum, c) => Math.imul(sum ^ c.codePointAt(0), 16777619) >>> 0, 2166136261);
  return () => {
    h = (h + 0x6d2b79f5) >>> 0;
    let x = Math.imul(h ^ (h >>> 15), 1 | h);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A day's three quests, as they're kept: one of each sort, from those you can do; a sort with none open gives its place to another. Not one you
 * had yesterday when there's another of its sort. can: { letters: met, deck: the letters are here, alike, lesson, lessons: done, stories: open and unread, mistakes: ready to fix, kanji: learned, best: speed }.
 */
export function pickQuests(day, can, yesterday = []) {
  const random = numbersFrom(day);
  const had = new Set(yesterday.map((kept) => readQuest(kept)?.id));
  const open = KINDS.filter((kind) => !kind.can || kind.can(can)).map((kind) => ({ kind, at: (had.has(kind.id) ? 1 : 0) + random() })).sort((a, b) => a.at - b.at);
  const picked = [];
  for (const sort of ["work", "skill", "game"]) {
    const first = open.find((one) => one.kind.sort === sort);
    if (first) picked.push(first.kind);
  }
  for (const { kind } of open) if (picked.length < QUEST.count && !picked.includes(kind)) picked.push(kind);
  return picked.map((kind) => {
    // A speed round's is a little under your best: hard enough, never out of reach.
    const need = kind.id === "speed" ? Math.max(8, Math.min(30, Math.floor((can.best || 10) * 0.8))) : kind.needs[Math.floor(random() * kind.needs.length)];
    return `${kind.id}:${need}`;
  });
}

// ---------- the speed round ----------

export const SPEED = { seconds: 60, least: 5, xp: 3, pays: 30, counts: 10, slip: 1100 }; // least: letters met before there's a round; slip: ms a wrong answer costs
export const MEDALS = [
  { at: 10, mark: "🥉", name: "Bronze" },
  { at: 20, mark: "🥈", name: "Silver" },
  { at: 30, mark: "🥇", name: "Gold" },
  { at: 40, mark: "💎", name: "Diamond" },
];
/** The medal a score has, or null; and the next one, or null. */
export const medalOf = (score) => MEDALS.findLast((medal) => score >= medal.at) ?? null;
export const nextMedal = (score) => MEDALS.find((medal) => score < medal.at) ?? null;

/**
 * A round's questions without end: next() → { letter, options, answer }. Every letter comes once before any comes twice, never the same twice
 * running. letters: [[letter, how it's said]] you've met; others: more to choose wrong from, when those are few; alike(letter) → its lookalikes.
 */
export function speedRound(letters, { others = [], alike = () => [], kataOf = () => false, random = Math.random } = {}) {
  const mix = (list) => list.map((one) => [random(), one]).sort((a, b) => a[0] - b[0]).map(([, one]) => one);
  let bag = [];
  let last = null;
  return () => {
    if (!bag.length) {
      bag = mix(letters);
      if (bag.length > 1 && bag.at(-1)[0] === last) bag.unshift(bag.pop());
    }
    const [letter, answer] = bag.pop();
    last = letter;
    const near = new Set(alike(letter));
    const wrong = new Set();
    const pool = (list) => mix(list.filter(([one, said]) => one !== letter && said !== answer && kataOf(one) === kataOf(letter)));
    const mine = pool(letters);
    for (const [, said] of [...mine.filter(([one]) => near.has(one)), ...mine, ...pool(others)]) if (wrong.size < 3) wrong.add(said);
    return { letter, answer, options: mix([answer, ...wrong]) };
  };
}
