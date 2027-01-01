// 시장 판 하나: 바닥, 양탄자, 낙타, 표시. 게임판과 튜토리얼이 함께 쓴다.
import { el } from "/static/ui.js";
import { buzz, calm, sfx } from "/static/fx.js";
import { CAMEL, RUGS, RUG_IMAGE, ground } from "./art.js";
import { AROUND, STEP, sidePath } from "./motion.js";

const PAD = 0.6;
export const SPAN = 7 + 2 * PAD;
export const same = (a, b) => a[0] === b[0] && a[1] === b[1];

// 가장자리 샛길 14개 (한쪽 방향만)
const LOOPS = [];
for (const [a, b] of [[0, 1], [2, 3], [4, 5]]) LOOPS.push([[0, a, 0], [0, b, 2]], [[a, 0, 3], [b, 0, 1]]);
for (const [a, b] of [[1, 2], [3, 4], [5, 6]]) LOOPS.push([[6, a, 2], [6, b, 0]], [[a, 6, 1], [b, 6, 3]]);
LOOPS.push([[0, 6, 0], [0, 6, 3]], [[6, 0, 2], [6, 0, 1]]);
const FLOOR = ground(PAD, LOOPS.map(([a, b]) => sidePath(a, b).points));

const angle = (a, b) => [[-1, 0, 270], [0, 1, 0], [1, 0, 90], [0, -1, 180]].find(([r, c]) => b[0] - a[0] === r && b[1] - a[1] === c)[2];
const paint = (node, color) => { node.style.setProperty("--c", RUGS[color].base); node.style.setProperty("--k", RUGS[color].dark); return node; };
export const rolled = (color, cls = "") => paint(el("div", `tube ${cls}`), color);

export function rugNode(color, a, b, cls = "") {
  const cloth = el("div", "cloth"), roll = paint(el("div", "roll"), color);
  cloth.style.backgroundImage = RUG_IMAGE[color];
  const rug = el("div", `rug ${cls}`, cloth, roll);
  rug.style.cssText = `--x:${a[1]};--y:${a[0]};transform:rotate(${angle(a, b)}deg)`;
  return rug;
}

export function createBoard() {
  const timers = new Set();
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const wait = (ms) => new Promise((done) => later(ms, done));
  const node = el("div", "board"), floor = el("div", "floor"), cloths = el("div", "cloths"), marks = el("div", "marks"), camel = el("div", "camel"), fx = el("div", "fxs");
  floor.innerHTML = FLOOR;
  camel.innerHTML = `<div class="body">${CAMEL}</div>`;
  const body = camel.firstChild;
  node.append(floor, cloths, marks, camel, fx);
  let deg = 0;
  const near = (target) => deg + ((((target - deg) % 360) + 540) % 360) - 180;
  const unit = () => node.clientWidth / SPAN;

  function turnTo(heading, ms = 0) {
    const to = near(heading * 90);
    if (ms && to !== deg && !calm()) body.animate([{ transform: `rotate(${deg}deg)` }, { transform: `rotate(${to}deg)` }], { duration: ms, easing: "ease-in-out" });
    deg = to;
    body.style.transform = `rotate(${deg}deg)`;
  }
  function put([r, c, h]) {
    camel.style.setProperty("--x", c);
    camel.style.setProperty("--y", r);
    turnTo(h);
  }
  function mark(cell, cls, ...inside) {
    const m = el("div", `mark ${cls}`, ...inside);
    m.style.cssText = `--x:${cell[1]};--y:${cell[0]}`;
    marks.append(m);
    return m;
  }
  /** 낙타가 path의 칸을 하나씩 걷는다. 도중에 alive()가 거짓이 되면 멈춘다. */
  async function walk(from, path, alive = () => true) {
    let at = from;
    camel.classList.add("walking");
    for (let i = 0; i < path.length; i++) {
      const [r, c, h, around] = path[i], u = unit(), ms = STEP + (around ? AROUND : 0);
      const spot = ([x, y]) => `translate(${(x - c - 0.5) * u}px, ${(y - r - 0.5) * u}px)`;
      const before = deg;
      camel.style.setProperty("--x", c);
      camel.style.setProperty("--y", r);
      if (around) {
        const { points, sweep } = sidePath(at, [r, c, h]);
        deg += sweep;
        body.style.transform = `rotate(${deg}deg)`;
        camel.animate(points.map((p) => ({ transform: spot(p) })), { duration: ms });
        body.animate(points.map((p) => ({ transform: `rotate(${before + p[2]}deg)` })), { duration: ms });
        sfx("whoosh");
      } else {
        camel.animate([{ transform: spot([at[1] + 0.5, at[0] + 0.5]) }, { transform: "none" }], { duration: ms, easing: "ease-in-out" });
        body.animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: ms });
      }
      at = [r, c, h];
      await wait(ms);
      if (!alive()) return;
      sfx("place", 0.1);
      buzz(8);
      const n = el("div", "count", i + 1);
      n.style.cssText = `--x:${c};--y:${r}`;
      fx.append(n);
      later(420, () => n.remove());
    }
    camel.classList.remove("walking");
  }
  const cellAt = (e) => {
    const box = node.getBoundingClientRect(), u = box.width / SPAN;
    const c = Math.floor((e.clientX - box.left) / u - PAD), r = Math.floor((e.clientY - box.top) / u - PAD);
    return r >= 0 && r < 7 && c >= 0 && c < 7 ? [r, c] : null;
  };
  function ghost(color, pair) {
    cloths.querySelector(".ghost")?.remove();
    if (pair) cloths.append(rugNode(color, ...pair, "ghost"));
  }

  /**
   * 말아 둔 양탄자(handle)를 집어 판으로 끌고 간다. 놓을 수 있는 가장 가까운 자리에 미리 펼쳐 보이고,
   * 거기서 손을 떼면 drop(pair)를 부른다. 빗나가면 제자리로 돌아온다.
   */
  function carry(handle, color, places, { scope, start, drop, back, allowed = () => true }) {
    let tube = null, pair = null, lift = 0;
    const aim = (e) => {
      const box = node.getBoundingClientRect(), u = box.width / SPAN, px = e.clientX, py = e.clientY - lift;
      tube.style.left = `${px}px`;
      tube.style.top = `${py}px`;
      const x = (px - box.left) / u - PAD - 0.5, y = (py - box.top) / u - PAD - 0.5;
      let best = null, gap = 1.15;
      for (const p of places) {
        const d = Math.hypot((p[0][1] + p[1][1]) / 2 - x, (p[0][0] + p[1][0]) / 2 - y) - (p === pair ? 0.12 : 0);
        if (d < gap) { gap = d; best = p; }
      }
      if (best === pair) return;
      pair = best;
      ghost(color, pair);
      tube.classList.toggle("over", !!pair);
      if (pair) { tube.style.rotate = `${angle(...pair)}deg`; sfx("tap"); buzz(8); }
    };
    handle.onpointerdown = (e) => {
      if (!e.isPrimary || tube || e.button || !allowed()) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      lift = e.pointerType === "mouse" ? 0 : 46;  // 손가락에 가리지 않게 조금 위에 들고 있는다
      tube = rolled(color, "held");
      tube.style.setProperty("--w", `${unit()}px`);
      scope.append(tube);
      handle.classList.add("taken");
      pair = null;
      start?.();
      sfx("pick");
      buzz(15);
      aim(e);
    };
    handle.onpointermove = (e) => { if (tube && e.isPrimary) aim(e); };
    const end = (e, cancelled) => {
      if (!tube || !e.isPrimary) return;
      const held = tube, chosen = cancelled ? null : pair;
      tube = null;
      if (chosen) { held.remove(); drop(chosen); return; }
      ghost(color, null);
      const a = held.getBoundingClientRect(), b = handle.getBoundingClientRect();
      const home = () => { held.remove(); handle.classList.remove("taken"); back?.(); };
      if (calm()) { home(); return; }
      held.animate([{ translate: "0 0" }, { translate: `${b.left + b.width / 2 - a.left - a.width / 2}px ${b.top + b.height / 2 - a.top - a.height / 2}px` }], { duration: 220, easing: "ease-out" }).finished.then(home, home);
    };
    handle.onpointerup = (e) => end(e, false);
    handle.onpointercancel = (e) => end(e, true);
  }

  return {
    node, cloths, marks, camel, body, fx, later, wait, turnTo, put, mark, walk, cellAt, ghost, carry, unit,
    heading: () => ((Math.round(deg / 90) % 4) + 4) % 4,
    lay(rugs) { cloths.replaceChildren(...rugs.map(([color, a, b]) => rugNode(color, a, b))); },
    saddle(color) { camel.style.setProperty("--saddle", RUGS[color]?.base ?? "#7b2d5b"); },
    clear() { timers.forEach(clearTimeout); timers.clear(); },
  };
}
