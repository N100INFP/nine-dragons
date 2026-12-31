// 낙타와 양탄자 게임판.
import { el, button } from "/static/ui.js";
import { burst, buzz, calm, fly, pop, sfx, shake } from "/static/fx.js";
import { CAMEL, RUGS, RUG_IMAGE, ground } from "./art.js";
import { AROUND, LAY, SETTLE, STEP, TURN, dieTime, gauge, payTime, sidePath, throwDie, unroll } from "./motion.js";

export const width = 1040;
export const rules = `<ul>
<li>차례가 되면 낙타를 <b>왼쪽이나 오른쪽으로 돌리거나 그대로</b> 두고 주사위를 던져요. 뒤로는 못 돌아요.</li>
<li>주사위에는 1, 2, 2, 3, 3, 4가 있어요. 던지는 세기는 눈에 영향을 주지 않아요.</li>
<li>낙타가 시장 끝에 닿으면 샛길을 따라 옆줄로 돌아 들어와요. 샛길은 칸으로 세지 않아요.</li>
<li>낙타가 <b>남의 양탄자</b>에 멈추면 자릿값을 내요. 그 칸과 변으로 이어진 같은 색 칸 수만큼이에요.</li>
<li>그다음 낙타 바로 옆에 내 양탄자를 한 장 깔아요. 남의 것을 덮어도 되지만, 한 장을 통째로 덮을 수는 없어요.</li>
<li>자릿값을 다 못 내면 가진 금화를 모두 주고 탈락해요. 탈락한 사람의 양탄자에는 자릿값이 없어요.</li>
<li>모두 양탄자를 다 깔면 끝나요. <b>금화 1닢과 보이는 양탄자 1칸이 각각 1점</b>이고, 비기면 금화가 많은 사람이 이겨요.</li>
<li>둘이 할 때는 한 사람이 두 색을 써요. 자릿값은 색마다 따로 세요.</li>
</ul>`;

const PAD = 0.6, SPAN = 7 + 2 * PAD;
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const coin = () => el("i", "coin");

// 가장자리 샛길 14개 (한쪽 방향만)
const LOOPS = [];
for (const [a, b] of [[0, 1], [2, 3], [4, 5]]) LOOPS.push([[0, a, 0], [0, b, 2]], [[a, 0, 3], [b, 0, 1]]);
for (const [a, b] of [[1, 2], [3, 4], [5, 6]]) LOOPS.push([[6, a, 2], [6, b, 0]], [[a, 6, 1], [b, 6, 3]]);
LOOPS.push([[0, 6, 0], [0, 6, 3]], [[6, 0, 2], [6, 0, 1]]);
const FLOOR = ground(PAD, LOOPS.map(([a, b]) => sidePath(a, b).points));

function rugNode(color, a, b, cls = "") {
  const cloth = el("div", "cloth"), roll = el("div", "roll");
  cloth.style.backgroundImage = RUG_IMAGE[color];
  roll.style.setProperty("--c", RUGS[color].base);
  roll.style.setProperty("--k", RUGS[color].dark);
  const rug = el("div", `rug ${cls}`, cloth, roll);
  const turn = [[-1, 0, 270], [0, 1, 0], [1, 0, 90], [0, -1, 180]].find(([dr, dc]) => b[0] - a[0] === dr && b[1] - a[1] === dc)[2];
  rug.style.cssText = `--x:${a[1]};--y:${a[0]};transform:rotate(${turn}deg)`;
  return rug;
}

export function mount(root, api) {
  let view = null, room = null, shown = null;  // shown: 지금 화면에 보이는 판
  let scene = 0, deg = 0, way = 0, first = null, pair = null, busy = false;
  const timers = new Set();

  const people = el("div", "people"), board = el("div", "board"), panel = el("div", "panel"), said = el("p", "said");
  const floor = el("div", "floor"), cloths = el("div", "cloths"), marks = el("div", "marks"), camel = el("div", "camel"), fx = el("div", "fxs");
  floor.innerHTML = FLOOR;
  camel.innerHTML = `<div class="body">${CAMEL}</div>`;
  const body = camel.firstChild;
  const cells = Array.from({ length: 49 }, (_, i) => {
    const b = button("", "cell", (e) => { if (e.detail === 0) tap([Math.floor(i / 7), i % 7]); });
    b.style.cssText = `--x:${i % 7};--y:${Math.floor(i / 7)}`;
    return b;
  });
  board.append(floor, cloths, marks, camel, ...cells, fx);
  said.setAttribute("aria-live", "polite");
  root.append(people, board, el("div", "side", said, panel));

  const nameOf = (s) => (s === room.seat ? "나" : room.players[s].name);
  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const wait = (ms) => new Promise((done) => later(ms, done));
  const seatBox = (s) => people.children[s];
  const mine = () => !view.over && room.phase === "playing" && view.turn === room.seat;
  const colorsOf = (s) => view.owner.flatMap((o, c) => (o === s ? [c] : []));

  /* 그리기 */
  function topColors() {
    const top = new Map();
    for (const [color, a, b] of shown.rugs) { top.set(a[0] * 7 + a[1], color); top.set(b[0] * 7 + b[1], color); }
    return top;
  }
  function drawPeople(turn = view.turn) {
    const seen = Array(room.players.length).fill(0);
    for (const color of topColors().values()) seen[view.owner[color]]++;
    people.replaceChildren(...room.players.map((p, s) => {
      const box = el("div", `who${s === turn ? " on" : ""}${shown.out[s] ? " out" : ""}`);
      const flags = el("span", "flags", ...colorsOf(s).map((c) => {
        const f = el("i", "flag");
        f.style.backgroundImage = RUG_IMAGE[c];
        f.title = RUGS[c].name;
        return f;
      }));
      const money = el("span", "money", coin(), el("b", "", shown.coins[s]));
      money.setAttribute("aria-label", `금화 ${shown.coins[s]}닢`);
      const area = el("span", "area", `${seen[s]}칸`), left = el("span", "left", shown.out[s] ? "탈락" : `${shown.left[s]}장 남음`);
      box.append(flags, el("span", "name", s === room.seat ? `${p.name} (나)` : p.name), money, el("span", "more", area, left));
      return box;
    }));
  }
  function putCamel() {
    const [r, c, h] = shown.camel;
    deg = near(h * 90);
    camel.style.cssText = `--x:${c};--y:${r}`;
    body.style.transform = `rotate(${deg}deg)`;
  }
  const near = (target) => { const d = ((((target - deg) % 360) + 540) % 360) - 180; return deg + d; };
  function drawCloths() { cloths.replaceChildren(...shown.rugs.map(([color, a, b]) => rugNode(color, a, b))); }
  function mark(cell, cls, ...inside) {
    const m = el("div", `mark ${cls}`, ...inside);
    m.style.cssText = `--x:${cell[1]};--y:${cell[0]}`;
    marks.append(m);
    return m;
  }

  function drawControls() {
    panel.replaceChildren();
    marks.replaceChildren();
    board.classList.toggle("laying", mine() && view.phase === "lay");
    const open = mine() && view.phase === "lay" ? view.places.flat() : [];
    cells.forEach((b, i) => {
      const cell = [Math.floor(i / 7), i % 7];
      b.disabled = !open.some((p) => same(p, cell));
      b.setAttribute("aria-label", `${cell[0] + 1}째 줄 ${cell[1] + 1}째 칸`);
    });
    if (view.over) { drawResult(); return; }
    if (!mine()) {
      const p = room.players[view.turn];
      panel.append(el("p", "soft waiting", `${p.name}님이 ${view.phase === "roll" ? "낙타를 몰고 있어요" : "양탄자를 깔고 있어요"}…`));
      return;
    }
    if (view.phase === "roll") drawRoll(); else drawLay();
  }
  function drawRoll() {
    const pickWay = (w) => {
      if (busy || w === way) return;
      way = w;
      sfx("pick");
      const to = near((view.camel[2] + way) * 90);
      if (!calm()) body.animate([{ transform: `rotate(${deg}deg)` }, { transform: `rotate(${to}deg)` }], { duration: 220, easing: "ease-out" });
      deg = to;
      body.style.transform = `rotate(${deg}deg)`;
      drawControls();
    };
    const ways = el("div", "ways", ...[[-1, "↰ 왼쪽"], [0, "그대로"], [1, "오른쪽 ↱"]].map(([w, text]) => {
      const b = button(text, w === way ? "way on" : "way", () => pickWay(w));
      b.setAttribute("aria-pressed", w === way);
      return b;
    }));
    const stops = view.choices.find((c) => c.way === way).stops;
    stops.forEach(({ cell, rent }, i) => {
      if (i && same(stops[i - 1].cell, cell)) return;  // 모서리 샛길은 같은 칸으로 돌아온다
      const steps = stops[i + 1] && same(stops[i + 1].cell, cell) ? `${i + 1}·${i + 2}` : i + 1;
      mark(cell, "stop", el("b", "", steps), rent > 0 && el("span", "", `-${rent}`));
    });
    panel.append(ways, gauge(async (power) => {
      busy = true;
      const ok = await api.act({ type: "roll", way, power });
      if (!ok) busy = false;
      return ok;
    }), el("p", "hint roll-hint", "판의 숫자는 멈출 칸, 빨간 숫자는 낼 자릿값이에요."));
  }
  function drawLay() {
    const color = view.next[room.seat];
    if (pair) {
      cloths.querySelector(".ghost")?.remove();
      cloths.append(rugNode(color, ...pair, "ghost"));
    } else {
      cloths.querySelector(".ghost")?.remove();
      const partners = first && view.places.filter((p) => p.some((x) => same(x, first))).map((p) => p.find((x) => !same(x, first)));
      const list = first ? partners : view.places.flat();
      const unique = list.filter((x, i) => list.findIndex((y) => same(x, y)) === i);
      if (first) mark(first, "picked");
      for (const cell of unique) mark(cell, "open");
    }
    const lay = button("여기에 펼치기", "primary go", confirmLay);
    lay.disabled = !pair || busy;
    const rug = el("i", "hand");
    rug.style.backgroundImage = RUG_IMAGE[color];
    panel.append(el("div", "layrow", rug, lay),
      el("p", "hint", pair ? "다시 고르려면 다른 칸을 눌러요." : first ? "이어서 깔 옆 칸을 골라요." : "밝은 칸을 누르거나, 두 칸을 손가락으로 쓸어 보세요."));
  }
  async function confirmLay() {
    if (!pair || busy) return;
    busy = true;
    if (!(await api.act({ type: "lay", cells: pair }))) { busy = false; drawControls(); }
  }

  /* 양탄자 자리 고르기: 두 칸을 차례로 누르거나 한 번에 쓸기 */
  const legal = (a, b) => view.places.find((p) => (same(p[0], a) && same(p[1], b)) || (same(p[0], b) && same(p[1], a)));
  const canLay = () => view && mine() && view.phase === "lay" && !busy && shown.ready;
  function tap(cell) {
    if (!canLay()) return;
    if (pair?.some((p) => same(p, cell))) { confirmLay(); return; }
    if (first && !pair && legal(first, cell)) choose(first, cell);
    else if (view.places.flat().some((p) => same(p, cell))) { first = first && same(first, cell) ? null : cell; pair = null; sfx("tap"); drawControls(); }
    else { first = pair = null; drawControls(); }
  }
  function choose(a, b) {
    pair = [a, b];
    first = a;
    sfx("card");
    buzz(10);
    drawControls();
  }
  const cellAt = (e) => {
    const box = board.getBoundingClientRect(), u = box.width / SPAN;
    const c = Math.floor((e.clientX - box.left) / u - PAD), r = Math.floor((e.clientY - box.top) / u - PAD);
    return r >= 0 && r < 7 && c >= 0 && c < 7 ? [r, c] : null;
  };
  let press = null;
  board.onpointerdown = (e) => {
    if (!canLay() || !e.isPrimary) return;
    const cell = cellAt(e);
    if (cell) { press = { cell, slid: false }; board.setPointerCapture(e.pointerId); }
  };
  board.onpointermove = (e) => {
    if (!press || !canLay()) return;
    const cell = cellAt(e);
    if (!cell || (same(cell, press.cell) && !press.slid) || !legal(press.cell, cell)) return;
    press.slid = true;
    if (!pair || !same(pair[0], press.cell) || !same(pair[1], cell)) choose(press.cell, cell);
  };
  board.onpointerup = () => { const p = press; press = null; if (p && !p.slid) tap(p.cell); };
  board.onpointercancel = () => { press = null; };

  /* 끝난 판 */
  function drawResult() {
    const order = room.players.map((_, s) => s).sort((a, b) => view.totals[b] - view.totals[a] || view.coins[b] - view.coins[a]);
    const won = room.winners;
    panel.append(el("h2", "", won.length > 1 ? `${won.map(nameOf).join(", ")} 공동 승리!` : won[0] === room.seat ? "내가 이겼어요!" : `${nameOf(won[0])}님이 이겼어요!`),
      el("ol", "result", ...order.map((s) => el("li", won.includes(s) ? "best" : "", el("span", "", nameOf(s)),
        view.out[s] ? el("small", "", "탈락") : el("small", "", `금화 ${view.coins[s]} + 양탄자 ${view.visible[s]}칸`), el("b", "", `${view.totals[s]}점`)))));
  }

  /* 있었던 일 이야기 */
  function tell(e) {
    const who = nameOf(e.seat), sub = who === "나" ? "내가" : `${who}님이`;
    if (e.type === "lay") return `${sub} 양탄자를 깔았어요.`;
    const start = `${sub} ${e.steps}칸 갔어요.`;
    if (e.out) return `${start} 자릿값 ${e.cells.length}닢을 다 못 내고 탈락했어요.`;
    if (e.to !== null) return `${start} ${e.to === room.seat ? "나" : `${nameOf(e.to)}님`}에게 자릿값 ${e.paid}닢!`;
    return e.own ? `${start} 자기 양탄자라 공짜예요.` : start;
  }

  /* 연출. 걸리는 시간은 미리 셈해서 update가 돌려준다. */
  function timeOf(e, turned) {
    if (e.type === "lay") return LAY;
    const walk = e.path.reduce((sum, p) => sum + STEP + (p[3] ? AROUND : 0), 0);
    return (turned ? TURN : 0) + dieTime(e.power) + SETTLE + walk + (e.to !== null ? payTime(e.cells.length) : 250);
  }
  function apply(e) {
    if (e.type === "lay") {
      shown.rugs = [...shown.rugs, [e.color, ...e.cells]];
      shown.left[e.seat]--;
    } else {
      shown.camel = e.path.at(-1).slice(0, 3);
      if (e.to !== null) { shown.coins[e.seat] -= e.paid; shown.coins[e.to] += e.paid; }
      if (e.out) { shown.out[e.seat] = true; shown.left[e.seat] = 0; }
    }
  }
  async function play(list, id) {
    for (const [e, ms] of list) {
      const end = performance.now() + ms;
      await (e.type === "lay" ? playLay(e) : playRoll(e, id));
      if (id !== scene) return;
      await wait(Math.max(0, end - performance.now()));
      if (id !== scene) return;
    }
    if (view.over) await playCount(id);
  }
  async function playLay(e) {
    apply(e);
    const rug = rugNode(e.color, ...e.cells);
    cloths.append(rug);
    unroll(rug, later);
    await wait(680);
    drawPeople(e.seat);
    said.textContent = tell(e);
    pop(seatBox(e.seat).querySelector(".area"));
  }
  async function playRoll(e, id) {
    drawPeople(e.seat);
    const to = near(e.heading * 90);
    if (to !== deg) {
      body.animate([{ transform: `rotate(${deg}deg)` }, { transform: `rotate(${to}deg)` }], { duration: TURN - 80, easing: "ease-in-out", fill: "none" });
      deg = to;
      body.style.transform = `rotate(${deg}deg)`;
      sfx("pick");
      await wait(TURN);
      if (id !== scene) return;
    }
    throwDie(fx, e.steps, e.power, later);
    await wait(dieTime(e.power) + SETTLE);
    if (id !== scene) return;
    let at = [...shown.camel.slice(0, 2), e.heading];
    camel.classList.add("walking");
    for (let i = 0; i < e.path.length; i++) {
      const [r, c, h, around] = e.path[i], u = board.clientWidth / SPAN;
      const ms = STEP + (around ? AROUND : 0);
      const spot = ([x, y]) => `translate(${(x - c - 0.5) * u}px, ${(y - r - 0.5) * u}px)`;
      camel.style.cssText = `--x:${c};--y:${r}`;
      if (around) {
        const { points, sweep } = sidePath(at, [r, c, h]);
        camel.animate(points.map((p) => ({ transform: spot(p) })), { duration: ms });
        body.animate(points.map((p) => ({ transform: `rotate(${deg + p[2]}deg)` })), { duration: ms });
        deg += sweep;
        body.style.transform = `rotate(${deg}deg)`;
        sfx("whoosh");
      } else {
        camel.animate([{ transform: spot([at[1] + 0.5, at[0] + 0.5]) }, { transform: "none" }], { duration: ms, easing: "ease-in-out" });
        body.animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: ms });
      }
      at = [r, c, h];
      await wait(ms);
      if (id !== scene) return;
      sfx("place", 0.1);
      buzz(8);
      const n = el("div", "count", i + 1);
      n.style.cssText = `--x:${c};--y:${r}`;
      fx.append(n);
      later(420, () => n.remove());
    }
    camel.classList.remove("walking");
    const own = e.own && !e.out;
    if (e.to === null) {
      apply(e);
      said.textContent = tell(e);
      if (own) sfx("good");
      return;
    }
    // 이어진 칸을 하나씩 세고, 금화가 건너간다
    const gap = Math.min(90, 1080 / e.cells.length);
    for (let i = 0; i < e.cells.length; i++) {
      mark(e.cells[i], "toll", el("b", "", i + 1));
      sfx("tick", Math.min(1, 0.2 + i * 0.08));
      await wait(gap);
      if (id !== scene) return;
    }
    const from = seatBox(e.seat).querySelector(".coin"), goal = seatBox(e.to).querySelector(".coin");
    shake(seatBox(e.seat), Math.min(1, e.paid / 10));
    buzz(e.seat === room.seat ? [30, 30, 60] : 15);
    const flying = Math.min(e.paid, 10);
    for (let i = 0; i < flying; i++) {
      fly(from, from, goal, { ms: 420, delay: i * 35, arc: 26 + (i % 3) * 14, lift: 1.6 });
      later(420 + i * 35, () => sfx("coin"));
    }
    await wait(430 + flying * 35);
    if (id !== scene) return;
    apply(e);
    drawPeople(e.seat);
    pop(seatBox(e.to).querySelector(".money"));
    said.textContent = tell(e);
    if (e.out) { sfx("bad"); shake(board, 0.8); }
    later(200, () => marks.replaceChildren());
  }
  // 마지막 셈: 한 사람씩 자기 양탄자가 밝아진다
  const COUNT = 700;
  async function playCount(id) {
    sfx("drum", 0.5);
    for (let s = 0; s < room.players.length; s++) {
      if (view.out[s]) continue;
      marks.replaceChildren();
      for (const [i, color] of topColors()) if (view.owner[color] === s) mark([Math.floor(i / 7), i % 7], "mine");
      seatBox(s).querySelector(".left").textContent = `${view.totals[s]}점`;
      pop(seatBox(s).querySelector(".left"));
      sfx("coin");
      await wait(COUNT);
      if (id !== scene) return;
    }
  }

  function settle(turnCame) {
    shown = { ...copy(view), ready: true };
    busy = false;
    way = 0;
    first = pair = null;
    fx.replaceChildren();
    camel.classList.remove("walking");
    drawCloths();
    putCamel();
    drawPeople();
    drawControls();
    if (view.over) {
      room.players.forEach((_, s) => { if (!view.out[s]) seatBox(s).querySelector(".left").textContent = `${view.totals[s]}점`; });
      if (turnCame) room.winners.forEach((s) => burst(seatBox(s)));
    } else if (turnCame && mine() && view.phase === "roll") { sfx("turn"); buzz(20); }
  }
  const copy = (v) => ({ rugs: v.rugs, coins: [...v.coins], left: [...v.left], out: [...v.out], camel: v.camel });

  return {
    update(next, nextRoom) {
      const before = view, seen = before?.events.at(-1)?.no ?? 0;
      const fresh = next.events.filter((e) => e.no > seen);
      view = next;
      room = nextRoom;
      if (before && !fresh.length) {  // 사람이 드나들거나 준비를 눌렀을 뿐이면 고르던 것을 지킨다
        if (shown.ready) { drawPeople(); if (view.over || !mine()) drawControls(); }
        return 0;
      }
      const id = ++scene;
      timers.forEach(clearTimeout);
      timers.clear();
      const last = next.events.at(-1);
      said.textContent = last ? tell(last) : `${nameOf(next.turn)}${next.turn === room.seat ? "부터" : "님부터"} 시작해요.`;
      if (!before || calm() || fresh[0].no !== seen + 1) { settle(!!before); return 0; }
      said.textContent = "";
      shown = copy(before);
      marks.replaceChildren();
      fx.replaceChildren();
      panel.replaceChildren();
      cells.forEach((b) => { b.disabled = true; });
      board.classList.remove("laying");
      drawCloths();
      // 밀린 일이 많으면 마지막 두 가지만 보여 준다
      const skip = Math.max(0, fresh.length - 2);
      fresh.slice(0, skip).forEach(apply);
      if (skip) { drawCloths(); putCamel(); }
      let heading = ((Math.round(deg / 90) % 4) + 4) % 4, total = 0;
      const list = fresh.slice(skip).map((e) => {
        const ms = timeOf(e, e.type === "roll" && e.heading !== heading);
        if (e.type === "roll") heading = e.path.at(-1)[2];
        total += ms;
        return [e, ms];
      });
      if (view.over) total += COUNT * view.out.filter((o) => !o).length;
      drawPeople(list[0][0].seat);
      play(list, id).then(() => { if (id === scene) settle(true); });
      return total + 40;
    },
    destroy() { scene++; timers.forEach(clearTimeout); },
  };
}
