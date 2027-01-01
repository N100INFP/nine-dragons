// 마지막 불씨의 그림. 모두 이 게임을 위해 그린 것이다. 색은 style.css의 변수에서 온다.
import { el } from "/static/ui.js";

export const CELLS = ["M73 191L70 190L50 174L33 159L15 147L12 127L4 110L7 91L20 75L32 59L53 45L63 39Z", "M110 205L92 195L73 191L63 39L68 35L98 19L121 13L134 80Z", "M134 80L121 13L123 13L151 10L180 11L209 12L239 16L264 18L270 21L217 71Z", "M129 211L121 211L110 205L134 80L217 71L189 146Z", "M189 146L217 71L270 21L288 31L309 44L270 118Z", "M270 193L263 195L237 212L210 215L180 209L151 213L129 211L189 146L270 118Z", "M346 110L346 127L334 145L332 163L313 174L290 187L270 193L270 118L309 44L315 47L322 60L343 74L344 92Z"];
export const CENTER = [[38, 86], [90, 118], [184, 47], [166, 124], [243, 92], [226, 169], [308, 133]];
// 이웃한 두 땅의 경계 가운데. 길목을 막은 표시가 놓인다
export const GATES = {"0-1": [68, 115], "1-2": [128, 47], "1-3": [122, 142], "2-3": [176, 75], "2-4": [244, 46], "3-4": [203, 108], "3-5": [159, 179], "4-5": [229, 132], "4-6": [289, 81], "5-6": [270, 155]};

const ART = {
  // 재주
  S: '<path d="M4 9h11V4H4zM8 9v12h4V9"/>',
  W: '<path d="M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14"/>',
  C: '<path d="M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5zM12 7v9M8.500 11h7"/>',
  T: '<path d="M3 7c6-3 12-3 18 0 0 7-3 11-6 11-2 0-2-2-3-2s-1 2-3 2C6 18 3 14 3 7zM7 11h3M14 11h3"/>',
  L: '<path d="M12 21C5 16 2 12 3 8c1-4 7-5 9 0 2-5 8-4 9 0 1 4-2 8-9 13z"/>',
  // 카드 갈래
  coin: '<circle cx="12" cy="12" r="9"/><path d="M9 9h6v6H9z"/>',
  path: '<path d="M5 4l7 8-7 8M13 4l7 8-7 8"/>',
  army: '<path d="M6 22V2l13 5-13 5"/>',
  trick: '<path d="M13 2L5 13h6l-1 9 9-12h-6z"/>',
  fort: '<path d="M5 22V9H3V3h4v3h3V3h4v3h3V3h4v6h-2v13h-5v-6h-4v6z"/>',
  power: '<path d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/>',
  ally: '<circle cx="12" cy="7" r="5"/><path d="M2 22c0-6 4-9 10-9s10 3 10 9z"/>',
  // 두 편
  side0: '<path d="M12 1c1 5 7 7 7 14a7 7 0 0 1-14 0c0-4 3-5 3-9 2 1 3 2 4 4 1-3 1-6 0-9z"/>',
  side1: '<path d="M15 2a10 10 0 1 0 7 14A9 9 0 0 1 15 2z"/>',
  // 부족: 사슴 곰 여우 수달 부엉이 두꺼비
  tribe0: '<path d="M7 11C3 10 2 6 3 2M4 6l-3-1M17 11c4-1 5-5 4-9M20 6l3-1M7 11h10l-2 8-3 3-3-3z"/><path class="eye" d="M10 14v1M14 14v1"/>',
  tribe1: '<circle cx="5" cy="6" r="3"/><circle cx="19" cy="6" r="3"/><circle cx="12" cy="13" r="9"/><path class="eye" d="M9 11v1M15 11v1M11 16h2"/>',
  tribe2: '<path d="M3 2l6 5h6l6-5-1 11-8 9-8-9z"/><path class="eye" d="M8.500 12l2 1M15.500 12l-2 1"/>',
  tribe3: '<circle cx="5" cy="8" r="2"/><circle cx="19" cy="8" r="2"/><ellipse cx="12" cy="12" rx="8" ry="9"/><path class="eye" d="M9 10v1M15 10v1M12 14v2M8 15l-6-1M8 17l-5 2M16 15l6-1M16 17l5 2"/>',
  tribe4: '<path d="M4 2l4 3h8l4-3v12c0 5-4 8-8 8s-8-3-8-8z"/><path class="eye" d="M8.500 9v2M15.500 9v2M12 13v2"/>',
  tribe5: '<circle cx="6" cy="6" r="4"/><circle cx="18" cy="6" r="4"/><ellipse cx="12" cy="14" rx="11" ry="8"/><path class="eye" d="M6 5v2M18 5v2M6 15c4 3 8 3 12 0"/>',
};
export function icon(name, cls = "") {
  const i = el("i", `e-ico ${name} ${cls}`);
  i.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ART[name]}</svg>`;
  return i;
}
// 이어지는 카드의 표식. 같은 글자끼리 짝이다
const MARKS = { a: "●", b: "▲", c: "■", d: "◆", e: "★", f: "✚", g: "◐", h: "▼", i: "⬟", j: "◎", k: "✦", l: "◗", m: "⬢", n: "✖", o: "♣", p: "♠", q: "♦" };
export const mark = (id) => (MARKS[id] ?? id) + "\uFE0E";
