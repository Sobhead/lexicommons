// The Japanese stories you can read (this copy's own): each opens once the lesson that teaches its last words is finished, and stays open once
// it's been read. What there is, is stories-list.js (made with public/stories/ja.json by scripts/build-stories.mjs); stories-ui.js draws them.

import { learning } from "./learning.js";
import { pathLessons } from "./path.js";
import { lessonFinished } from "./plan.js";
import { STORIES } from "./stories-list.js";
import { hasStar } from "./xp.js";

export const storyStar = (id) => `stories/${id}`;

/** Every story in order: { id, title, art, read, open, after: the title of the lesson that opens it }; [] in a language with none. */
export function storiesNow() {
  if (learning() !== "ja") return [];
  const lessons = new Map(pathLessons().map((lesson) => [lesson.id, lesson]));
  return STORIES.map(([id, after, title, art]) => {
    const lesson = lessons.get(`path-ja/${after}`);
    const read = hasStar("ja", storyStar(id));
    return { id, title, art, read, open: read || Boolean(lesson && lessonFinished(lesson)), after: lesson?.title ?? null };
  });
}
/** How many are open and not read yet. */
export const storiesWaiting = () => storiesNow().filter((story) => story.open && !story.read).length;
