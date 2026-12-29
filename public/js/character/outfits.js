// What Tinta wears (this copy's own): an outfit from the shop (study/shop.js OUTFITS), by its id, or nothing. Kept on the device by itself, so
// the first Tinta of a start has it on before anything else has loaded; study/xp.js says which one, from what you've bought and chosen.
// character/outfit-art.js draws them; this file loads without any drawing (firsts.js reads it to know one first frame from another).

const KEY = "lx.tinta.outfit.v1";
let now = "";
try {
  const saved = localStorage.getItem(KEY);
  if (/^[a-z]{1,20}$/.test(saved ?? "")) now = saved;
} catch {}
const listeners = new Set();

/** The outfit on now, by its id ("" for none). */
export const outfit = () => now;
export function onOutfit(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function wearOutfit(id) {
  const next = id || "";
  if (next === now) return;
  now = next;
  try {
    if (next) localStorage.setItem(KEY, next);
    else localStorage.removeItem(KEY);
  } catch {}
  for (const fn of listeners) fn();
}
