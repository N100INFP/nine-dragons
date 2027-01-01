// 어울숲 그림: 토큰, 쌓은 풍경, 무늬, 카드. 좌표는 육각형 한 변이 50인 크기.
import { el, button } from "/static/ui.js";

export const html = (cls, inner, tag = "div") => { const e = el(tag, cls); e.innerHTML = inner; return e; };
export const NAMES = { W: "물", F: "꽃밭", R: "바위", T: "줄기", L: "잎", H: "벽돌" };
const TOP = { W: "#58b4e6", F: "#ffd44d", R: "#b4b9c0", T: "#a8744a", L: "#74bf4d", H: "#e4694c" };
const SIDE = { W: "#2f7fb3", F: "#cf9a1c", R: "#7d838c", T: "#74492a", L: "#4a8a2f", H: "#a83f2a" };
export const COLORS = TOP;
export const SQUASH = 0.78, STEP = 14;
const RX = 35, RY = 26;

const hexPath = (k = 1) => [0, 1, 2, 3, 4, 5].map((i) => {
  const a = (i * Math.PI) / 3;
  return `${(Math.cos(a) * 50 * k).toFixed(1)},${(Math.sin(a) * 50 * k * SQUASH).toFixed(1)}`;
}).join(" ");
export const HEX = hexPath(0.95), HEX_IN = hexPath(0.83);

const DECOR = {
  W: `<path d="M-20 -5q5-5 10 0t10 0 10 0 10 0M-16 6q4-4 8 0t8 0 8 0 8 0" fill="none" stroke="#e4f6ff" stroke-width="3" stroke-linecap="round"/>`,
  F: [[-14, -4], [2, -11], [15, 0], [-3, 7]].map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 0v-7" stroke="#5d8d2c" stroke-width="2.5"/><circle cy="-10" r="5.5" fill="#fff6d0"/><circle cy="-10" r="2.6" fill="#ef8a2c"/></g>`).join(""),
  R: `<path d="M-22 5L-8-19 0-8 8-26 24 6Q0 15-22 5z" fill="#969ca6"/><path d="M8-26L24 6Q14 10 6 10z" fill="#7b818b"/><path d="M8-26l6 12-5-3-5 5-2-6z" fill="#fff"/>`,
  T: `<ellipse rx="22" ry="15" fill="none" stroke="#7a4d2c" stroke-width="2.5"/><ellipse rx="11" ry="7" fill="none" stroke="#7a4d2c" stroke-width="2.5"/>`,
  L: `<g class="leafy"><circle cx="-14" cy="-6" r="15" fill="#4f9a35"/><circle cx="14" cy="-6" r="15" fill="#4f9a35"/><circle cy="-19" r="18" fill="#68b545"/><circle cx="-6" cy="-24" r="6" fill="#92d56b"/><circle cx="8" cy="-12" r="4" fill="#92d56b"/></g>`,
  H: `<path d="M-18-3h36M-14 5h28M-6-11v8M8-11v8M0-3v8" stroke="#a83f2a" stroke-width="3"/>`,
};
const HOUSE = `<path d="M-16-15h32v17q-16 8-32 0z" fill="#fff0d9"/><path d="M-5-8h10v13h-10z" fill="#8c5a37"/><path d="M-23-13L0-35 23-13z" fill="#d1492f"/><path d="M9-32h6v9l-6-6z" fill="#8c3524"/>`;

const disc = (t, y) => `<g transform="translate(0 ${y})"><path d="M-${RX} 0v${STEP - 1}a${RX} ${RY} 0 0 0 ${RX * 2} 0v-${STEP - 1}z" fill="${SIDE[t]}"/><ellipse rx="${RX}" ry="${RY}" fill="${TOP[t]}"/><ellipse rx="${RX - 3}" ry="${RY - 3}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/></g>`;
/** 아래부터 쌓은 토큰. bare면 꼭대기 장식을 뺀다 */
export function stackArt(stack, bare = false) {
  const top = stack.at(-1), y = -(stack.length - 1) * STEP - STEP / 2;
  const decor = top === "H" && stack.length === 2 ? HOUSE : DECOR[top];
  return [...stack].map((t, i) => disc(t, -i * STEP - STEP / 2)).join("") + (bare ? "" : `<g class="decor" transform="translate(0 ${y})">${decor}</g>`);
}
export const topOf = (stack) => (stack ? -(stack.length - 1) * STEP - STEP / 2 : 0);
export const tokenSvg = (t) => `<svg viewBox="-38 -36 76 72" class="token" aria-hidden="true"><g transform="translate(0 7)">${stackArt(t)}</g></svg>`;
export const animal = (face, y, cls = "") => `<g class="pet ${cls}" transform="translate(0 ${y})"><g class="petin"><ellipse rx="21" ry="13" fill="#fffaf0" stroke="#5b4a36" stroke-width="2"/><text y="5" font-size="33" text-anchor="middle">${face}</text></g></g>`;
export const note = (y) => `<g class="note" transform="translate(23 ${y - 6})"><circle r="11" fill="#8a5bd0" stroke="#fff" stroke-width="2"/><text y="5" font-size="13" text-anchor="middle" fill="#fff">♪</text></g>`;

const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
const SAMPLE = { W: "W", F: "F", R1: "R", R2: "RR", R3: "RRR", L1: "L", L2: "TL", L3: "TTL", H: "RH", H1: "H", T1: "T" };
/** 카드의 무늬. 동물 자리에는 동물을 세운다 */
export function patternSvg(card) {
  const cells = card.group === "shrine" ? [[0, 0, card.order, false]] : card.pattern.map(([path, kind], i) => {
    let q = 0, r = 0;
    for (const d of path) { q += DIRS[d][0]; r += DIRS[d][1]; }
    return [q * 75, (r + q / 2) * 86.6 * SQUASH, SAMPLE[kind], i === 0];
  });
  cells.sort((a, b) => a[1] - b[1]);
  const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
  const left = Math.min(...xs) - 50, right = Math.max(...xs) + 50, top = Math.min(...cells.map((c) => c[1] + topOf(c[2]) - 38)), bottom = Math.max(...ys) + 42;
  // 작은 무늬가 너무 커 보이지 않도록 최소 크기를 둔다
  const w = Math.max(right - left, 180), h = Math.max(bottom - top, 140), cx = (left + right) / 2, cy = (top + bottom) / 2;
  const body = cells.map(([x, y, stack, home]) => `<g transform="translate(${x} ${y})"><polygon points="${HEX}" fill="${home ? "#fff" : "#fff3"}" stroke="${home ? "#d98a1f" : "#0003"}" stroke-width="${home ? 5 : 2}"/>${stackArt(stack, home && !"L".includes(stack.at(-1)))}${home ? animal(card.face, topOf(stack) - (stack.at(-1) === "L" ? 22 : 0)) : ""}</g>`).join("");
  return `<svg viewBox="${cx - w / 2} ${cy - h / 2} ${w} ${h}" aria-hidden="true">${body}</svg>`;
}
const KO = { W: "물", F: "꽃밭", R1: "높이 1 바위", R2: "높이 2 바위", R3: "높이 3 바위", L1: "키 1 나무", L2: "키 2 나무", L3: "키 3 나무", H: "집(두 층)", H1: "벽돌 하나", T1: "줄기 하나" };
export const patternText = (card) => card.pattern.map(([, k], i) => KO[k] + (i ? "" : "(여기에 놓기)")).join(", ");
const dot = (t) => { const i = el("i", "dot"); i.style.background = COLORS[t]; i.title = NAMES[t]; return i; };
/** 카드 한 장. 이름 띠의 색은 동물이 사는 풍경의 색이다. placed는 이미 놓은 수 */
export function cardFace(c, placed = 0, cls = "") {
  const b = button("", `card ${c.group} ${cls}`), title = el("span", "title", c.name);
  if (c.id) b.dataset.card = c.id;
  if (c.pattern) title.style.background = COLORS[c.pattern[0][1][0]];
  b.append(title, html("pattern", patternSvg(c)));
  const foot = el("span", "foot");
  if (c.group === "shrine") foot.append(...[...c.pair].map(dot), el("b", "", "+3"));
  else if (c.group === "spirit") foot.append(el("span", "", "보너스"));
  else if (c.group === "whisper") foot.append(el("span", "", `♪ ${placed}/2`));
  else { foot.classList.toggle("many", c.values.length > 4); foot.append(...c.values.map((n, i) => el("b", i < placed ? "got" : "", n))); }
  b.append(foot);
  return b;
}
