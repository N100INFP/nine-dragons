// 육각 지도: 놓을 수 있는 자리 계산(서버 games/arknova.py와 같은 규칙)과 SVG 그림.
import { D, KINDS, CARDS } from "./info.js";
const COLS = 9, ROWS = 6, R = 10, H = Math.sqrt(3) * R;
const axial = (cell) => { const c = Math.floor(cell / 10), r = cell % 10; return [c, r - (c - (c & 1)) / 2]; };
const cellAt = (q, r) => { r += (q - (q & 1)) / 2; return q >= 0 && q < COLS && r >= 0 && r < ROWS ? q * 10 + r : null; };
const CELLS = [];
for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) CELLS.push(c * 10 + r);
const NEAR = {};
for (const c of CELLS) { const [q, r] = axial(c); NEAR[c] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([a, b]) => cellAt(q + a, r + b)).filter((x) => x !== null); }
const mark = (map, cell) => D.maps[map].rows[cell % 10][Math.floor(cell / 10)];
const far = (a, b) => { const [q, r] = axial(a), [s, t] = axial(b); return (Math.abs(q - s) + Math.abs(r - t) + Math.abs(q + r - s - t)) / 2; };

const cache = {};
function places(map, shape) {
  return (cache[`${map}/${shape}`] ??= (() => {
    const found = new Map();
    let cells = D.shapes[shape];
    for (let f = 0; f < 2; f++) {
      for (let t = 0; t < 6; t++) {
        cells = cells.map(([q, r]) => [-r, q + r]);
        for (const at of CELLS) {
          const [q0, r0] = axial(at), spot = cells.map(([q, r]) => cellAt(q0 + q - cells[0][0], r0 + r - cells[0][1]));
          if (spot.every((s) => s !== null && !"~^".includes(mark(map, s)))) { spot.sort((a, b) => a - b); found.set(spot.join(), spot); }
        }
      }
      cells = cells.map(([q, r]) => [r, q]);
    }
    return [...found.values()];
  })());
}
export function touches(map, cells, ch) {
  return new Set(cells.flatMap((c) => NEAR[c]).filter((n) => mark(map, n) === ch)).size;
}
export function spots(p, kind, need = null) {
  const full = new Set(p.build.flatMap((b) => b.cells)), up = p.up.includes("build");
  const kiosks = kind === "kiosk" ? p.build.filter((b) => b.k === "kiosk").map((b) => b.cells[0]) : [];
  return places(p.map, KINDS[kind].shape).filter((cells) =>
    !cells.some((c) => full.has(c))
    && (full.size ? cells.some((c) => NEAR[c].some((n) => full.has(n))) : cells.some((c) => NEAR[c].length < 6))
    && (up || !cells.some((c) => "BW".includes(mark(p.map, c))))
    && !kiosks.some((k) => far(cells[0], k) < 3)
    && (!need || (touches(p.map, cells, "~") >= (need.water ?? 0) && touches(p.map, cells, "^") >= (need.rock ?? 0))));
}
export function kinds(p, sea) {
  const have = new Set(p.build.map((b) => b.k));
  return Object.keys(KINDS).filter((k) => !k.startsWith("fun") && !(KINDS[k].sea && !sea) && !(KINDS[k].up && !p.up.includes("build")) && !(KINDS[k].hold && have.has(k)));
}

const at = (cell) => { const c = Math.floor(cell / 10), r = cell % 10; return [R + c * 1.5 * R, H / 2 + r * H + (c & 1 ? H / 2 : 0)]; };
const hex = (cell, k = 1) => { const [x, y] = at(cell); return Array.from({ length: 6 }, (_, i) => `${(x + Math.cos(i * Math.PI / 3) * R * k).toFixed(2)},${(y + Math.sin(i * Math.PI / 3) * R * k).toFixed(2)}`).join(" "); };
const BONUS = { m: "💰", x: "⚡", r: "⭐", c: "🃏", a: "🎫", W: "🌿" };
const hexes = (cells, extra, k) => cells.map((c) => `<polygon points="${hex(c, k)}" ${extra}/>`).join("");
const middle = (cells) => [0, 1].map((i) => cells.reduce((s, c) => s + at(c)[i], 0) / cells.length);
const pic = (x, y, size, t) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" dominant-baseline="central">${t}</text>`;

/** 지도 그림. ghost는 지으려는 자리, rooms는 고를 수 있는 건물 번호, ontap(cell, 건물 번호) */
export function draw(p, { ghost = null, rooms = null, near = null, ontap = null } = {}) {
  const box = document.createElement("div");
  box.className = "z-map";
  const full = new Set(p.build.flatMap((b) => b.cells));
  let s = `<svg viewBox="-1 -1 ${15 * COLS + 7} ${(H * (ROWS + 0.5) + 2).toFixed(1)}" role="img" aria-label="동물원 지도">`;
  for (const c of CELLS) {
    const m = mark(p.map, c), kind = m === "~" ? "water" : m === "^" ? "rock" : "BW".includes(m) ? "deep" : "land", [x, y] = at(c);
    s += `<g data-cell="${c}"><polygon class="h ${kind}" points="${hex(c, 0.97)}"/>`;
    if (kind === "water") s += `<path class="wave" d="M${x - 5} ${y - 1.5}q2.5-2.500 5 0t5 0M${x - 4} ${y + 2.5}q2-2 4 0t4 0"/>`;
    if (kind === "rock") s += `<path class="stone" d="M${x - 5.500} ${y + 4}l3-7 3 3 2-3.500 3 7.500z"/>`;
    if (!full.has(c) && kind === "deep") s += `<text class="up" x="${x}" y="${y + (m === "W" ? 5.4 : 1)}" text-anchor="middle" dominant-baseline="central">강화</text>`;
    if (!full.has(c) && BONUS[m]) s += pic(x, y + (m === "W" ? -2 : 0.5), 7, BONUS[m]);
    s += "</g>";
  }
  p.build.forEach((b, i) => {
    const k = KINDS[b.k], live = b.in.length > 0, [x, y] = middle(b.cells), pen = b.k[0] === "e";
    const cls = pen ? (live ? "pen live" : "pen") : k.hold ? `hall ${k.sp}` : b.k.startsWith("fun") ? "fun" : "shop";
    s += `<g class="b ${cls}${rooms?.includes(i) ? " pick" : ""}" data-b="${i}" data-cell="${b.cells[0]}">${hexes(b.cells, 'class="edge"', 0.93)}${hexes(b.cells, 'class="fill"', 0.93)}`;
    if (pen && live) s += pic(x, y, [0, 12, 14, 16, 18, 20][k.size], CARDS[b.in[0]].pic);
    else if (pen) s += `<text class="size" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${k.size}칸</text>`;
    else if (k.hold) {
      b.in.forEach((a, j) => { const [ax, ay] = at(b.cells[(j + 1) % b.cells.length]); s += pic(ax, ay, 9, CARDS[a].pic); });
      const [hx, hy] = at(b.cells[0]), left = k.hold - b.in.reduce((t, a) => t + CARDS[a].unit, 0);
      if (b.in.length < b.cells.length) s += pic(hx, hy - 1.5, 9, k.pic);
      s += `<text class="room" x="${hx}" y="${hy + 6}" text-anchor="middle">${left ? `빈 ${left}` : "가득"}</text>`;
    } else s += pic(x, y, b.k.startsWith("fun") ? 13 : 11, b.pic ?? k.pic ?? "🎪");
    s += "</g>";
  });
  if (near) s += near.map((c) => `<polygon class="can" points="${hex(c, 0.9)}"/>`).join("");
  if (ghost) s += `<g class="ghost">${hexes(ghost, 'class="edge"', 0.93)}${hexes(ghost, 'class="fill"', 0.93)}</g>`;
  box.innerHTML = `${s}</svg>`;
  if (ontap) {
    box.classList.add("tap");
    box.onclick = (e) => {
      const g = e.target.closest("[data-cell]");
      let cell = g && Number(g.dataset.cell);
      if (!g) {
        // 미리보기 위를 눌렀으면 좌표로 칸을 찾는다
        const svg = box.firstChild, pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
        cell = CELLS.reduce((a, b) => ((at(a)[0] - pt.x) ** 2 + (at(a)[1] - pt.y) ** 2 < (at(b)[0] - pt.x) ** 2 + (at(b)[1] - pt.y) ** 2 ? a : b));
      }
      ontap(cell, g?.dataset.b ? Number(g.dataset.b) : null);
    };
  }
  return box;
}
