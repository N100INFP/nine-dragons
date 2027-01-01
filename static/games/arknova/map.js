// 육각 지도 그림. 놓을 수 있는 자리는 서버가 알려 준다.
import { KINDS, CARDS, MAPS } from "./info.js";
const COLS = 9, R = 10, H = Math.sqrt(3) * R;
// 칸 번호는 games/arknova.py의 CELLS와 같은 차례: 열마다 6칸과 7칸이 번갈아 있다
const CELLS = [];
for (let x = 0; x < COLS; x++) for (let y = 0; y < 13; y++) if ((x + y) % 2) CELLS.push([x, y]);
const ALL = CELLS.map((_, i) => i);
const at = (c) => { const [x, y] = CELLS[c]; return [R + x * 1.5 * R, (y + 1) * H / 2]; };
const hex = (cell, k = 1) => { const [x, y] = at(cell); return Array.from({ length: 6 }, (_, i) => `${(x + Math.cos(i * Math.PI / 3) * R * k).toFixed(2)},${(y + Math.sin(i * Math.PI / 3) * R * k).toFixed(2)}`).join(" "); };
const BONUS = { money: "💰", x: "⚡", rep: "⭐", take: "🃏", clever: "💡", market: "🤝", partner: "🦓", uni: "🎓", worker: "🧑‍🌾", mult: "✖️", free: "🍦", cons: "🌿" };
const PLACE = { 1: "🗼", 2: "🛟", 4: "⚓", 5: "🍽️", 6: "🔬", 8: "🎬" };
const hexes = (cells, extra, k) => cells.map((c) => `<polygon points="${hex(c, k)}" ${extra}/>`).join("");
const middle = (cells) => [0, 1].map((i) => cells.reduce((s, c) => s + at(c)[i], 0) / cells.length);
const pic = (x, y, size, t) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" dominant-baseline="central">${t}</text>`;

const shadow = (cells) => hexes(cells, 'class="edge"', 0.93) + hexes(cells, 'class="fill"', 0.93);
const shape = (cells) => cells.map((c) => at(c).map((x, i) => Math.round(x - at(cells[0])[i])).join()).join(";");

/** 지도 그림. spots와 onmove(cells)를 주면 건물을 끌어서 옮길 수 있다. ghost는 지으려는 자리, rooms는 고를 수 있는 건물 번호, ontap(cell, 건물 번호) */
export function draw(p, { ghost = null, rooms = null, ontap = null, spots = null, onmove = null } = {}) {
  const box = document.createElement("div"), map = MAPS[p.map];
  box.className = "z-map";
  const full = new Set(p.build.flatMap((b) => b.cells));
  let s = `<svg viewBox="-1 -1 ${15 * COLS + 7} ${(H * 7 + 2).toFixed(1)}" role="img" aria-label="동물원 지도">`;
  for (const c of ALL) {
    const m = map.land[c], deep = map.up.includes(c), kind = m === "~" ? "water" : m === "^" ? "rock" : deep ? "deep" : "land", [x, y] = at(c), b = map.bonus[c];
    const here = map.at?.includes(c) && PLACE[map.id];
    s += `<g data-cell="${c}"><polygon class="h ${kind}" points="${hex(c, 0.97)}"/>`;
    if (kind === "water") s += `<path class="wave" d="M${x - 5} ${y - 1.5}q2.5-2.500 5 0t5 0M${x - 4} ${y + 2.5}q2-2 4 0t4 0"/>`;
    if (kind === "rock") s += `<path class="stone" d="M${x - 5.500} ${y + 4}l3-7 3 3 2-3.500 3 7.500z"/>`;
    if (!full.has(c)) {
      const low = deep || here && b;
      if (deep) s += `<text class="up" x="${x}" y="${y + (b ? 5.4 : 1)}" text-anchor="middle" dominant-baseline="central">강화</text>`;
      if (b) {
        s += pic(x - (b[1] > 1 ? 2.5 : 0), y + (low ? -2 : 0.5), 7, BONUS[b[0]]);
        if (b[1] > 1) s += `<text class="num" x="${x + 4.500}" y="${y + (low ? -2 : 0.7)}" text-anchor="middle" dominant-baseline="central">${b[1]}</text>`;
      }
      if (here) s += pic(x, y + (b ? 5 : 0.5), b ? 5 : m === "." ? 7 : 11, here);
    }
    s += "</g>";
  }
  p.build.forEach((b, i) => {
    const k = KINDS[b.k], live = b.in.length > 0, [x, y] = middle(b.cells), pen = b.k[0] === "e";
    const cls = pen ? (live ? "pen live" : "pen") : k.hold ? `hall ${k.sp}` : k.fun ? "fun" : "shop";
    s += `<g class="b ${cls}${rooms?.includes(i) ? " pick" : ""}" data-b="${i}" data-cell="${b.cells[0]}">${hexes(b.cells, 'class="edge"', 0.93)}${hexes(b.cells, 'class="fill"', 0.93)}`;
    if (pen && live) b.in.forEach((a, j) => { s += pic(x + (b.in.length > 1 ? (j ? 6 : -6) : 0), y, b.in.length > 1 ? 11 : [0, 12, 14, 16, 18, 20][k.size], CARDS[a].pic); });
    else if (pen) s += `<text class="size" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central">${k.size}칸</text>`;
    else if (k.hold) {
      b.in.forEach((a, j) => { const [ax, ay] = at(b.cells[(j + 1) % b.cells.length]); s += pic(ax + (j >= b.cells.length ? 4 : 0), ay - (j >= b.cells.length ? 4 : 0), 9, CARDS[a].pic); });
      const [hx, hy] = at(b.cells[0]), left = Math.max(0, k.hold - b.in.reduce((t, a) => t + (CARDS[a].hall[k.sp] ?? 0), 0));
      if (b.in.length < b.cells.length) s += pic(hx, hy - 1.5, 9, k.pic);
      s += `<text class="room" x="${hx}" y="${hy + 6}" text-anchor="middle">${left ? `빈 ${left}` : "가득"}</text>`;
    } else s += pic(x, y, k.fun && k.size > 1 ? 13 : 11, k.pic);
    s += "</g>";
  });
  if (ghost) s += `<g class="ghost">${shadow(ghost)}</g>`;
  box.innerHTML = `${s}</svg>`;
  const point = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(box.firstChild.getScreenCTM().inverse());
  let slid = false;
  if (spots?.length && onmove) {
    let now = ghost, from = null;
    box.classList.add("slide");
    box.onpointerdown = (e) => { slid = false; if (!e.button) { from = e; box.setPointerCapture(e.pointerId); } };
    box.onpointermove = (e) => {
      if (!from || (!slid && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) < 7)) return;
      slid = true;
      const q = point(e), turn = now && shape(now), lift = e.pointerType === "touch" ? 9 : 0;
      const far = (c) => { const [x, y] = middle(c); return Math.hypot(x - q.x, y - q.y + lift) + (turn && shape(c) !== turn ? 14 : 0); };
      const best = spots.reduce((a, b) => (far(b) < far(a) ? b : a));
      if (best.join() === now?.join()) return;
      now = best;
      const g = box.querySelector(".ghost");
      if (g) g.innerHTML = shadow(best);
      onmove(best, false);
    };
    box.onpointerup = () => { from = null; if (slid) onmove(now, true); };
    box.onpointercancel = () => { from = null; };
  }
  if (ontap) {
    box.classList.add("tap");
    box.onclick = (e) => {
      if (slid) { slid = false; return; }
      const g = e.target.closest("[data-cell]");
      // 여러 칸 건물이나 미리보기 위를 눌렀으면 좌표로 칸을 찾는다
      const pt = point(e);
      const cell = ALL.reduce((a, b) => ((at(a)[0] - pt.x) ** 2 + (at(a)[1] - pt.y) ** 2 < (at(b)[0] - pt.x) ** 2 + (at(b)[1] - pt.y) ** 2 ? a : b));
      ontap(cell, g?.dataset.b ? Number(g.dataset.b) : null);
    };
  }
  return box;
}
