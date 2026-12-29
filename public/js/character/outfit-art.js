// The outfits drawn (this copy's own), on Tinta's body as it moves: rig/inkdrop/inkdrop.js drawDrop() asks dress() for what to draw over each
// body, with where that body is: eyes (the middle of its eyes) and at(h) (the body's middle at a height h, 33 its widest, 93 where the curl
// starts), each a place { x, y, deg, sx, sy }. Each outfit is flat shapes in its own units, y down, drawn at that place.

import { dressWith, sizeAt } from "./rig/inkdrop/inkdrop.js";
import { outfit } from "./outfits.js";
import { stillSvg } from "./rig/inkdrop/tinta.js";

const f = (v) => v.toFixed(2);
const put = ({ x, y, deg, sx, sy }, art) => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(deg)}) scale(${f(sx)} ${f(sy)})">${art}</g>`;
// A body's half width at a height, as designed: what each hat below is drawn to.
const W = sizeAt;

const DRAW = {
  headband: ({ at }) => {
    const w = W(57);
    return put(at(57), `<path d="M${w - 2} -4 q12 -9 20 -4 q-6 4 -8 9 q7 0 9 6 q-13 3 -21 -6 z" fill="#8E1B24"/><path d="M${-w - 1.5} -4 Q0 9 ${w + 1.5} -4 L${w - 6} -15 Q0 -4 ${-w + 6} -15 Z" fill="#D8303B"/><path d="M${-w - 1.5} -4 Q0 9 ${w + 1.5} -4 L${w + 0.2} -7 Q0 5.5 ${-w - 0.2} -7 Z" fill="#A81F2A"/><rect x="-13" y="-10.5" width="26" height="12" rx="2.5" fill="#D9DEE5"/><path d="M-13 -1 v0 a2.500 2.500 0 0 0 2.500 2.500 h21 a2.500 2.500 0 0 0 2.500 -2.500 z" fill="#A7B0BC"/><path d="M-5 -1.500 L5 -7.500" stroke="#4B5563" stroke-width="1.800" stroke-linecap="round"/><circle cx="-10" cy="-4.500" r="1" fill="#6B7280"/><circle cx="10" cy="-4.500" r="1" fill="#6B7280"/>`);
  },
  shades: ({ eyes }) =>
    put({ ...eyes, sx: eyes.sx * 1.1, sy: eyes.sy * 1.15 }, `<g transform="translate(0 -4)"><path d="M-45 -9 Q0 -14 45 -9 L44.500 -3 Q0 -8 -44.500 -3 Z" fill="#15161A"/><path d="M-43 -9 h36 q2 0 1.600 3 q-2 20 -19 20 q-17 0 -20 -20 q-.400 -3 1.400 -3 z M43 -9 h-36 q-2 0 -1.600 3 q2 20 19 20 q17 0 20 -20 q.400 -3 -1.400 -3 z" fill="#15161A"/><path d="M-37 -5 l9 0 l-9 12 q-3.500 -5 -3.500 -11 z M13 -5 l9 0 l-9 12 q-3.500 -5 -3.500 -11 z" fill="#5C6476"/></g>`),
  kasa: ({ at }) =>
    put(at(64), `<path d="M-50 9 Q0 26 50 9 L6 -23 Q0 -27 -6 -23 Z" fill="#D9A95B"/><path d="M-50 9 Q0 26 50 9 L46.500 6.200 Q0 21 -46.500 6.200 Z" fill="#A9762F"/><path d="M-27 13.800 L-4 -23.500 M0 17 V-25 M27 13.800 L4 -23.500" stroke="#B98438" stroke-width="1.600" fill="none"/><path d="M-32 -4 Q0 7.500 32 -4 M-18 -14.400 Q0 -8 18 -14.400" stroke="#B98438" stroke-width="1.600" fill="none"/>`),
  headphones: ({ at, eyes }) =>
    put(at(70), `<path d="M${-W(70) - 21} 28 Q${-W(70) - 12} -13 0 -13 Q${W(70) + 12} -13 ${W(70) + 21} 28" fill="none" stroke="#23252D" stroke-width="7" stroke-linecap="round"/><path d="M${-W(70) - 18.500} 18 Q${-W(70) - 9} -13 0 -13 Q${W(70) + 9} -13 ${W(70) + 18.500} 18" fill="none" stroke="#4A4F5E" stroke-width="2"/>`) +
    put(eyes, `<rect x="-57" y="-15" width="13" height="27" rx="6" fill="#FF4F7B"/><rect x="44" y="-15" width="13" height="27" rx="6" fill="#FF4F7B"/><rect x="-60" y="-9" width="6" height="15" rx="3" fill="#23252D"/><rect x="54" y="-9" width="6" height="15" rx="3" fill="#23252D"/>`),
  cat: ({ at }) => {
    const w = W(64);
    return put(at(64), [-1, 1].map((m) => `<g transform="scale(${m} 1)"><path d="M8 -9 Q${w * 0.8} -40 ${w + 9} -35 Q${w + 14} -14 ${w + 4} 11 Z" fill="#2B2D36"/><path d="M15 -10 Q${w * 0.85} -30 ${w + 5} -28 Q${w + 8} -12 ${w + 1} 3 Z" fill="#FF9DB8"/></g>`).join(""));
  },
  oni: ({ at }) => {
    const w = W(62);
    return put(at(62), [-1, 1].map((m) => `<g transform="scale(${m} 1)"><path d="M10 -6 Q${w - 6} -14 ${w + 7} -39 Q${w + 15} -10 ${w + 3} 7 Q${w - 8} 7 10 -6 Z" fill="#F4E3B5"/><path d="M${w + 7} -39 Q${w + 15} -10 ${w + 3} 7 Q${w} 7.400 ${w - 3} 6.200 Q${w + 9} -10 ${w + 7} -39 Z" fill="#CDB06B"/><path d="M12 -4.500 Q${w - 7} 9 ${w + 3} 7 L${w + 4.500} 1.500 Q${w - 6} 3 16 -7.500 Z" fill="#8A2A20"/></g>`).join(""));
  },
  kabuto: ({ at }) => {
    const w = W(58);
    return put(at(58), `<path d="M-9 -20 Q-34 -26 -36 -54 Q-22 -34 -4 -31 Z M9 -20 Q34 -26 36 -54 Q22 -34 4 -31 Z" fill="#F2C14E"/><path d="M${-w - 4} 4 Q${-w - 3} -34 0 -36 Q${w + 3} -34 ${w + 4} 4 Q0 -9 ${-w - 4} 4 Z" fill="#2C3140"/><path d="M-19 -29 Q-16 -14 -17 -2 M0 -36 V-5 M19 -29 Q16 -14 17 -2" stroke="#4A5166" stroke-width="1.800" fill="none"/><path d="M${-w - 3} 1 L${-w - 17} 8 Q${-w - 16} 20 ${-w - 10} 27 L${-w - 2} 13 Z M${w + 3} 1 L${w + 17} 8 Q${w + 16} 20 ${w + 10} 27 L${w + 2} 13 Z" fill="#B3262E"/><path d="M${-w - 9} 4.500 L${-w - 6} 20 M${w + 9} 4.500 L${w + 6} 20" stroke="#7E151C" stroke-width="1.800"/><path d="M${-w - 6} 6 Q0 -10 ${w + 6} 6 L${w + 4} -1.500 Q0 -17 ${-w - 4} -1.500 Z" fill="#F2C14E"/><circle cx="0" cy="-19" r="7.500" fill="#F2C14E"/><circle cx="0" cy="-19" r="4" fill="#B3262E"/>`);
  },
  // What the bosses leave behind (study/trial.js): never sold.
  kitsune: ({ at }) => {
    const w = W(66);
    return put(at(66), `<g transform="translate(${w * 0.42} -6) rotate(14)"><path d="M-23 -16 L-19 -38 L-6 -24 Q0 -26 6 -24 L19 -38 L23 -16 Q22 6 0 17 Q-22 6 -23 -16 Z" fill="#FBF7EE"/><path d="M-17.500 -20 L-16.500 -30 L-9 -22.500 Z M17.500 -20 L16.500 -30 L9 -22.500 Z M-17 -9 Q-10 -13 -5 -5 Q-12 -6 -17 -9 Z M17 -9 Q10 -13 5 -5 Q12 -6 17 -9 Z M0 -19 L3 -12 L0 -8 L-3 -12 Z" fill="#D8303B"/><path d="M-3.500 8 Q0 5.500 3.500 8 Q2 12.500 0 12.500 Q-2 12.500 -3.500 8 Z" fill="#23252D"/><path d="M-20 3 L-11 2 M-18 8 L-10 5.500 M20 3 L11 2 M18 8 L10 5.500" stroke="#D8303B" stroke-width="2" stroke-linecap="round"/></g>`);
  },
  tengu: ({ eyes, at }) =>
    put(at(70), `<path d="M-13 -4 L-10 -19 H10 L13 -4 Q0 3 -13 -4 Z" fill="#23252D"/><path d="M-13 -4 Q0 3 13 -4 L12.300 -8 Q0 -2 -12.300 -8 Z" fill="#F2C14E"/>`) +
    put(eyes, `<g transform="translate(-3 5) rotate(13) scale(0.86)"><path d="M-9 9 Q-2 4 6 7 L47 1 Q53 1 52.500 6.500 Q52 11 46 11.500 L8 19 Q-5 21 -9 9 Z" fill="#D8303B"/><path d="M-7.500 14 Q0 18 8 15.500 L51 8.500 Q50 11.200 46 11.500 L8 19 Q-3 21 -7.500 14 Z" fill="#A81F2A"/></g><path d="M-35 -21 Q-22 -31 -9 -20 Q-22 -23 -34 -14 Z M35 -21 Q22 -31 9 -20 Q22 -23 34 -14 Z" fill="#FBF7EE"/>`),
  tanuki: ({ at }) =>
    put(at(80), `<path d="M-30 6 Q-34 -22 0 -34 Q34 -22 30 6 Q16 -4 0 -2 Q-16 -4 -30 6 Z" fill="#4E9B4B"/><path d="M0 -34 Q34 -22 30 6 Q16 -4 0 -2 Z" fill="#3B7D3A"/><path d="M0 -40 V-3 M0 -12 L-19 -7 M0 -12 L19 -7 M0 -22 L-15 -19 M0 -22 L15 -19" fill="none" stroke="#BFE3A6" stroke-width="2.200" stroke-linecap="round"/>`),
  ryu: ({ at, eyes }) => {
    const w = W(64);
    return (
      put(at(64), [-1, 1].map((m) => `<g transform="scale(${m} 1)"><path d="M9 -7 Q14 -26 20 -33 L12 -46 Q22 -42 25 -35 Q33 -40 40 -52 Q41 -36 28 -25 Q${w - 8} -14 ${w - 9} -2 Z" fill="#E9B949"/><path d="M28 -25 Q${w - 8} -14 ${w - 9} -2 L${w - 15} -4 Q20 -18 25 -35 Q33 -40 40 -52 Q41 -36 28 -25 Z" fill="#C08B22"/></g>`).join("")) +
      put(eyes, [-1, 1].map((m) => `<path transform="scale(${m} 1)" d="M13 14 Q30 9 38 20 Q46 30 57 20" fill="none" stroke="#E9B949" stroke-width="4" stroke-linecap="round"/>`).join(""))
    );
  },
  // What a whole script of gold letters gives (study/letters.js PRIZES): never sold.
  gradcap: ({ at }) => {
    const w = W(66) - 3;
    return put(at(66), `<path d="M${-w} -13 L${-w - 1} 5 Q0 15 ${w + 1} 5 L${w} -13 Z" fill="#23263A"/><path d="M0 -33 L46 -17 L0 1 L-46 -17 Z" fill="#363B58"/><path d="M-46 -17 L0 1 L46 -17 V-13.500 L0 4.500 L-46 -13.500 Z" fill="#191B2B"/><path d="M0 -17 Q22 -16 34 -10 V9" fill="none" stroke="#F5C542" stroke-width="2.600" stroke-linecap="round"/><path d="M30.500 8 h7 l1.500 13 h-10 z" fill="#F5C542"/><path d="M34 11 v10" stroke="#C98A1B" stroke-width="1.400"/><circle cx="0" cy="-17" r="3" fill="#F5C542"/>`);
  },
  topknot: ({ at }) => {
    const w = W(62);
    return put(at(62), `<path d="M${-w - 1.5} 6 Q${-w - 1} -28 0 -31 Q${w + 1} -28 ${w + 1.5} 6 Q${w - 4} -9 ${w * 0.5} -12 Q0 -4 ${-w * 0.5} -12 Q${-w + 4} -9 ${-w - 1.5} 6 Z" fill="#1D1B22"/><path d="M-6 -29 L-8 -40 Q-24 -46 -20 -55 Q-8 -62 5 -56 Q15 -50 8 -40 L6 -29 Z" fill="#1D1B22"/><path d="M-8.500 -41 Q0 -37 8.500 -41 L7.500 -34 Q0 -30.500 -7.500 -34 Z" fill="#F2C14E"/><path d="M-14 -52 Q-4 -57 5 -52" fill="none" stroke="#4A4656" stroke-width="2" stroke-linecap="round"/>`);
  },
  crown: ({ at }) => {
    const w = W(66) + 1;
    return put(at(66), `<path d="M${-w} 5 L${-w - 6} -22 L${-w * 0.45} -8 L0 -29 L${w * 0.45} -8 L${w + 6} -22 L${w} 5 Q0 13 ${-w} 5 Z" fill="#F5C542"/><path d="M${-w} 5 Q0 13 ${w} 5 L${w - 0.8} -1.500 Q0 6.500 ${-w + 0.8} -1.500 Z" fill="#D49A1E"/><circle cx="${-w - 6}" cy="-23" r="3" fill="#F5C542"/><circle cx="${w + 6}" cy="-23" r="3" fill="#F5C542"/><circle cx="0" cy="-30" r="3.400" fill="#F5C542"/><circle cx="0" cy="-3.500" r="4" fill="#E0365A"/><circle cx="${-w * 0.55}" cy="-1.800" r="2.800" fill="#3BA7F0"/><circle cx="${w * 0.55}" cy="-1.800" r="2.800" fill="#3BA7F0"/>`);
  },
};

let trying = null;
dressWith((places) => DRAW[trying ?? outfit()]?.(places) ?? "");

/** Tinta standing still in an outfit, as a whole SVG (the shop's shelf), whatever is on now. */
export function outfitSvg(id, { palette, size = 96 } = {}) {
  trying = id;
  try {
    return stillSvg("idle", { palette, size });
  } finally {
    trying = null;
  }
}
