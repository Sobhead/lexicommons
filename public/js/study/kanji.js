// The kanji trainer's rules (this copy's own), pure: when a kanji comes back, and whether a stroke drawn with a finger is the one asked for. The
// 100 kanji and their strokes are /kanji/ja.json, in the order the lessons bring them; where each stands is kept with your XP (study/xp.js
// kanji:<it>: { box, due }). study/kanji-ui.js is the page.

import { addDays } from "../know/streak.js";

export const SET = 5; // new ones in a session
export const REVIEWS = 10; // at most in a session
/** Days until it comes back, by box: learned today, tomorrow; then further each time you write it from memory. */
export const BOXES = [1, 3, 7, 16, 35, 90];
export const KNOWN_BOX = 3; // from here it counts as known

/**
 * Where a kanji stands after an answer: { box, due }. Forgotten, it starts again, and it's due at once: before any new ones. Right the same day it
 * was last asked, it doesn't move further: it's back tomorrow.
 */
export function nextBox(was, right, today) {
  if (!right) return { box: 0, due: today };
  const box = was && was.day !== today ? Math.min(BOXES.length - 1, was.box + 1) : 0;
  return { box, due: addDays(today, BOXES[box]) };
}
export const isDue = (one, today) => Boolean(one) && one.due <= today;

// ---------- strokes: points in the kanji's own 109 × 109 square ----------

export const SIDE = 109;
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** A drawn line as n points evenly along it. */
export function evenly(points, n = 16) {
  const along = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + far(points[i - 1], points[i]));
  const total = along.at(-1);
  if (!total) return Array.from({ length: n }, () => points[0]);
  const out = [];
  for (let i = 0, j = 1; i < n; i++) {
    const at = (total * i) / (n - 1);
    while (j < points.length - 1 && along[j] < at) j++;
    const span = along[j] - along[j - 1] || 1;
    const t = Math.min(1, Math.max(0, (at - along[j - 1]) / span));
    out.push([points[j - 1][0] + (points[j][0] - points[j - 1][0]) * t, points[j - 1][1] + (points[j][1] - points[j - 1][1]) * t]);
  }
  return out;
}

/**
 * Whether a drawn stroke is the one asked for: it starts and ends near where that one does (so its direction counts), and keeps near it on the
 * way. Kind to a finger on a small screen; strict: from memory, a little more room, as there's nothing to follow.
 */
export function strokeFits(drawn, wanted, { memory = false } = {}) {
  if (drawn.length < 2 || wanted.length < 2) return false;
  const room = memory ? 1.35 : 1;
  const a = evenly(drawn);
  const b = evenly(wanted);
  if (far(a[0], b[0]) > 24 * room || far(a.at(-1), b.at(-1)) > 26 * room) return false;
  // A dot drawn where a long line goes, or the other way round.
  const length = (line) => line.reduce((sum, point, i) => (i ? sum + far(line[i - 1], point) : 0), 0);
  if (length(a) < length(b) * 0.4 || length(a) > length(b) * 2.2 + 14) return false;
  // Drawn backwards: nearer the other way round.
  if (far(a[0], b.at(-1)) + far(a.at(-1), b[0]) + 4 < far(a[0], b[0]) + far(a.at(-1), b.at(-1))) return false;
  return a.reduce((sum, point, i) => sum + far(point, b[i]), 0) / a.length <= 15 * room;
}
