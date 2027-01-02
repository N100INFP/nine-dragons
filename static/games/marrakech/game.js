// 낙타와 양탄자 게임판.
import { el, button } from "/static/ui.js";
import { burst, buzz, calm, fly, pop, sfx, shake } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import { RUGS, RUG_IMAGE } from "./art.js";
import { createBoard, rolled, rugNode, same } from "./board.js";
import { BIG, LAY, SETTLE, TURN, dieTime, gauge, grows, throwDie, timeOf, unroll } from "./motion.js";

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

const coin = () => el("i", "coin");

export function mount(root, api) {
  let view = null, room = null, shown = null;  // shown: 지금 화면에 보이는 판
  let scene = 0, way = 0, first = null, pair = null, busy = false;

  const people = el("div", "people"), panel = el("div", "panel"), said = el("p", "said"), edge = el("div", "edge");
  const market = createBoard(), { node: board, cloths, marks, fx, later, wait, mark } = market;
  const cells = Array.from({ length: 49 }, (_, i) => {
    const b = button("", "cell", (e) => { if (e.detail === 0) tap([Math.floor(i / 7), i % 7]); });
    b.style.cssText = `--x:${i % 7};--y:${Math.floor(i / 7)}`;
    return b;
  });
  fx.before(...cells);
  said.setAttribute("aria-live", "polite");
  root.append(people, board, el("div", "side", said, panel), edge);

  const nameOf = (s) => (s === room.seat ? "나" : room.players[s].name);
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
      const box = el("div", `who${s === turn ? " on" : ""}${s === room.seat ? " me" : ""}${shown.out[s] ? " out" : ""}`), colors = colorsOf(s);
      box.style.setProperty("--c", RUGS[colors[0]].base);
      const flags = el("span", "flags", ...colors.map((c) => {
        const f = el("i", "flag");
        f.style.backgroundImage = RUG_IMAGE[c];
        return f;
      }));
      const money = el("span", "money", coin(), el("b", "", shown.coins[s]));
      money.setAttribute("aria-label", `금화 ${shown.coins[s]}닢`);
      const area = el("span", "area", el("i", "patch"), el("b", "", seen[s]));
      area.setAttribute("aria-label", `보이는 양탄자 ${seen[s]}칸`);
      const left = el("span", "left", shown.out[s] ? "탈락" : `깔 것 ${shown.left[s]}장`);
      box.append(flags, el("span", "name", avatar(p), s === room.seat ? `${p.name} (나)` : p.name), el("span", "wealth", money, area), left);
      return box;
    }));
    if (turn !== null) market.saddle(colorsOf(turn)[0]);  // 안장 색으로 누가 모는 중인지 보인다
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
    board.classList.toggle("steering", mine() && view.phase === "roll");
    if (!mine()) {
      const p = room.players[view.turn];
      panel.append(el("p", "soft waiting", `${p.name}님이 ${view.phase === "roll" ? "낙타를 몰고 있어요" : "양탄자를 깔고 있어요"}…`));
      return;
    }
    if (view.phase === "roll") drawRoll(); else drawLay();
  }
  function pickWay(w) {
    if (busy) return;
    root.dataset.turned = "1";  // 설명(guide.js)이 본다
    if (w === way) return;
    way = w;
    sfx("pick");
    buzz(8);
    market.turnTo(view.camel[2] + way, 220);
    drawControls();
  }
  function drawRoll() {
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
    }), el("p", "hint roll-hint", "낙타 옆 칸을 눌러도 돌아요. 빨간 숫자는 낼 자릿값이에요."));
  }
  function drawLay() {
    const color = view.next[room.seat];
    market.ghost(color, pair);
    if (!pair) {
      const list = first ? view.places.filter((p) => p.some((x) => same(x, first))).map((p) => p.find((x) => !same(x, first))) : view.places.flat();
      if (first) mark(first, "picked");
      for (const cell of list.filter((x, i) => list.findIndex((y) => same(x, y)) === i)) mark(cell, "open");
    }
    const hand = el("div", "hand", rolled(color), el("span", "", "집어서 판에 놓기"));
    hand.setAttribute("aria-hidden", "true");
    const hint = el("p", "hint", pair ? "다시 고르려면 다른 칸을 눌러요." : first ? "이어서 깔 옆 칸을 골라요." : "양탄자를 끌어다 밝은 칸에 놓아요. 칸을 눌러 골라도 돼요.");
    market.carry(hand, color, view.places, {
      scope: root, allowed: () => canLay(),
      start() { first = pair = null; board.classList.add("carrying"); },
      drop(p) { pair = p; board.classList.remove("carrying"); confirmLay(); },
      back() { board.classList.remove("carrying"); drawControls(); },
    });
    if (!pair) { panel.append(hand, hint); return; }
    const lay = button("여기에 펼치기", "primary go", confirmLay);
    lay.disabled = busy;
    panel.append(el("div", "layrow", hand, lay), hint);
  }
  async function confirmLay() {
    if (!pair || busy) return;
    busy = true;
    if (!(await api.act({ type: "lay", cells: pair }))) { busy = false; pair = null; drawControls(); }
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
  // 낙타의 왼쪽, 앞, 오른쪽을 눌러 돌린다
  function steer([r, c]) {
    const [cr, cc, h] = view.camel, dr = r - cr, dc = c - cc;
    if (!dr && !dc) return;
    const to = Math.abs(dr) > Math.abs(dc) ? (dr < 0 ? 0 : 2) : dc > 0 ? 1 : 3, turn = (to - h + 4) % 4;
    if (turn === 2) { shake(market.camel, 0.1); said.textContent = "낙타는 뒤로 돌 수 없어요."; return; }
    pickWay(turn === 3 ? -1 : turn);
  }
  const canSteer = () => view && mine() && view.phase === "roll" && !busy && shown.ready;
  let press = null;
  board.onpointerdown = (e) => {
    if (!(canLay() || canSteer()) || !e.isPrimary) return;
    const cell = market.cellAt(e);
    if (cell) { press = { cell, slid: false }; board.setPointerCapture(e.pointerId); }
  };
  board.onpointermove = (e) => {
    if (!press || !canLay()) return;
    const cell = market.cellAt(e);
    if (!cell || (same(cell, press.cell) && !press.slid) || !legal(press.cell, cell)) return;
    press.slid = true;
    if (!pair || !same(pair[0], press.cell) || !same(pair[1], cell)) choose(press.cell, cell);
  };
  board.onpointerup = () => { const p = press; press = null; if (p && !p.slid) (canSteer() ? steer : tap)(p.cell); };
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
      await (e.type === "lay" ? playLay(e, id) : playRoll(e, id));
      if (id !== scene) return;
      await wait(Math.max(0, end - performance.now()));
      if (id !== scene) return;
    }
    if (view.over) await playCount(id);
  }
  function glow(kind) {  // 나에게 일어난 큰일: 화면 가장자리가 물든다
    edge.className = "edge";
    void edge.offsetWidth;
    edge.classList.add(kind);
  }
  function stamp(text, cls) {
    const s = el("div", `stamp ${cls}`, text);
    fx.append(s);
    later(1000, () => s.remove());
  }
  /** cell과 이어진 같은 색 칸들, 가까운 것부터 */
  function spread(cell) {
    const top = topColors(), start = cell[0] * 7 + cell[1], color = top.get(start), found = [start];
    for (const i of found) {
      const r = Math.floor(i / 7), c = i % 7;
      for (const [a, b] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
        const k = a * 7 + b;
        if (a >= 0 && a < 7 && b >= 0 && b < 7 && top.get(k) === color && !found.includes(k)) found.push(k);
      }
    }
    return found.map((i) => [Math.floor(i / 7), i % 7]);
  }
  async function playLay(e, id) {
    apply(e);
    const own = e.seat === room.seat, rug = rugNode(e.color, ...e.cells);
    cloths.append(rug);
    unroll(rug, later, own);
    await wait(680);
    if (id !== scene) return;
    drawPeople(e.seat);
    said.textContent = tell(e);
    pop(seatBox(e.seat).querySelector(".area"));
    if (!grows(e)) return;
    // 땅이 넓게 이어졌다: 깐 자리에서부터 번지듯 밝아진다
    await wait(LAY - 680);
    if (id !== scene) return;
    const land = spread(e.cells[0]);
    land.forEach((cell, i) => { mark(cell, "joined").style.animationDelay = `${i * 30}ms`; });
    stamp(`이어진 ${land.length}칸`, "small");
    if (own) { sfx("good"); buzz(20); }
    later(620, () => marks.replaceChildren());
  }
  async function playRoll(e, id) {
    const alive = () => id === scene;
    drawPeople(e.seat);
    if (market.heading() !== e.heading) {
      market.turnTo(e.heading, TURN - 80);
      sfx("pick");
      await wait(TURN);
      if (!alive()) return;
    }
    throwDie(fx, e.steps, e.power, later);
    await wait(dieTime(e.power) + SETTLE);
    if (!alive()) return;
    await market.walk([...shown.camel.slice(0, 2), e.heading], e.path, alive);
    if (!alive()) return;
    if (e.to === null) {
      apply(e);
      said.textContent = tell(e);
      if (e.own) { stamp("내 땅은 공짜!".replace("내", e.seat === room.seat ? "내" : "자기"), "small"); if (e.seat === room.seat) sfx("good"); }
      return;
    }
    // 이어진 칸을 하나씩 세고, 금화가 건너간다. 클수록 크게 보인다.
    const n = e.cells.length, big = n >= BIG, gap = Math.min(90, 1080 / n);
    for (let i = 0; i < n; i++) {
      mark(e.cells[i], "toll", el("b", "", i + 1));
      sfx("tick", Math.min(1, 0.2 + i * 0.08));
      await wait(gap);
      if (!alive()) return;
    }
    stamp(`자릿값 ${n}닢${big ? "!" : ""}`, big ? "big" : "");
    if (big) { sfx("slam", 0.9); shake(board, Math.min(1, n / 14)); }
    if (e.seat === room.seat) { glow("loss"); buzz(big ? [40, 40, 90] : 30); }
    if (big) await wait(500);
    if (!alive()) return;
    const from = seatBox(e.seat).querySelector(".coin"), goal = seatBox(e.to).querySelector(".coin");
    shake(seatBox(e.seat), Math.min(1, e.paid / 10));
    const flying = Math.min(e.paid, 10);
    for (let i = 0; i < flying; i++) {
      fly(from, from, goal, { ms: 420, delay: i * 35, arc: 26 + (i % 3) * 14, lift: 1.6 });
      later(420 + i * 35, () => sfx("coin"));
    }
    await wait(430 + flying * 35);
    if (!alive()) return;
    apply(e);
    drawPeople(e.seat);
    pop(seatBox(e.to).querySelector(".money"));
    pop(seatBox(e.seat).querySelector(".money"), 0.7);
    if (e.to === room.seat) { glow("gain"); burst(seatBox(e.to), { count: big ? 18 : 8, spread: big ? 90 : 55 }); buzz(25); }
    said.textContent = tell(e);
    if (e.out) { sfx("bad"); stamp(`${nameOf(e.seat)} 탈락`, "big loss"); shake(board, 0.8); }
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

  function settle(played) {
    market.clear();  // 남은 연출의 뒷정리가 새로 그린 표시를 지우지 않게
    shown = { ...copy(view), ready: true };
    busy = false;
    way = 0;
    first = pair = null;
    delete root.dataset.turned;
    fx.replaceChildren();
    root.querySelector(".tube.held")?.remove();
    board.classList.remove("carrying");
    market.camel.classList.remove("walking");
    market.lay(shown.rugs);
    market.put(shown.camel);
    drawPeople();
    drawControls();
    if (view.events.at(-1)?.type === "lay" && !view.over) cloths.lastChild.classList.add("latest");  // 방금 깔린 것
    if (view.over) {
      room.players.forEach((_, s) => { if (!view.out[s]) seatBox(s).querySelector(".left").textContent = `${view.totals[s]}점`; });
      if (played) room.winners.forEach((s) => burst(seatBox(s)));
    }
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
      market.clear();
      const last = next.events.at(-1);
      said.textContent = last ? tell(last) : `${nameOf(next.turn)}${next.turn === room.seat ? "부터" : "님부터"} 시작해요.`;
      if (!before || calm() || fresh[0].no !== seen + 1) { settle(!!before); return 0; }
      said.textContent = "";
      shown = copy(before);
      marks.replaceChildren();
      fx.replaceChildren();
      panel.replaceChildren();
      cells.forEach((b) => { b.disabled = true; });
      board.classList.remove("laying", "steering", "carrying");
      market.lay(shown.rugs);
      // 밀린 일이 많으면 마지막 두 가지만 보여 준다
      const skip = Math.max(0, fresh.length - 2);
      fresh.slice(0, skip).forEach(apply);
      if (skip) { market.lay(shown.rugs); market.put(shown.camel); }
      let heading = market.heading(), total = 0;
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
    destroy() { scene++; market.clear(); },
  };
}
