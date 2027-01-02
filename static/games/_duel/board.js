// 장기와 체스가 함께 쓰는 판: 고르기, 끌기, 내려놓는 세기, 말의 움직임, 장군, 무르기와 비김 제안.
// 게임마다 다른 것(말 그림, 판 그림, 글)은 mountDuel에 주는 spec에 있다.
import { el, button } from "/static/ui.js";
import { fly, shake, pop, burst, sfx, buzz, wait, calm } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";

const sideOf = (ch) => (ch === "." ? null : ch === ch.toUpperCase() ? 0 : 1);
const play = (node, frames, options) => (calm() ? Promise.resolve() : node.animate(frames, options).finished.catch(() => {}));
const LIFT = 260;  // 남의 말이 움직이기 전에 들려 있는 시간 (ms)
const FULL = 700;  // 이만큼 누르고 있으면 가장 세다 (ms)

/**
 * spec: cols, rows, background(SVG 글), draw(글자)→요소, sides[이름 둘], counts{글자: 개수}, order(잡은 말 순서),
 *   path(글자)→{arc, ms}, effect(view, from, to)→{taken, castle}, crowns(view, from, to), check, mate(글),
 *   notes(last, view)→[판 위에 찍을 글], ending(view, name)→끝난 까닭, info(view, side)→이름 옆의 글,
 *   weight(글자)→0~1 (잡혔을 때 얼마나 크게 보여 줄지), extras(ctx)→단추들, panel(ctx)→판 아래 특별한 화면이나 null
 */
export function mountDuel(root, api, spec) {
  const { cols, rows } = spec;
  const top = el("section", "bar"), bottom = el("section", "bar");
  const board = el("div", "board"), marks = el("div", "marks"), men = el("div", "men");
  const frame = el("div", "frame", board);
  const status = el("p", "status"), panel = el("div", "panel"), actions = el("div", "tools");
  board.innerHTML = spec.background;  // 저장소 안의 고정된 그림
  board.append(marks, men);
  board.style.aspectRatio = `${cols} / ${rows}`;
  root.style.setProperty("--cols", cols);
  root.style.setProperty("--rows", rows);
  board.tabIndex = 0;
  board.setAttribute("role", "application");
  board.setAttribute("aria-label", "판. 화살표로 움직이고 엔터로 고르거나 둬요.");
  status.setAttribute("aria-live", "polite");
  frame.append(panel);
  root.append(top, frame, bottom, status, actions);

  let game = null, room = null;
  let at = [];            // 칸마다 놓인 말 {node, ch}
  let picked = null;      // 고른 말의 칸
  let pending = null;     // 서버의 답을 기다리는 내 수 {from, to, landed}
  let crowning = null;    // 무엇으로 바꿀지 고르는 중 {from, to, power, start}
  let grip = null;        // 누르고 있는 손가락
  let cursor = null;      // 키보드로 가리키는 칸
  let resigning = 0;
  let show = 0;           // 지금 보여 주는 연출의 번호

  const flipped = () => room.seat !== null && game.side === 1;
  const spot = (s) => {
    const r = Math.floor(s / cols), c = s % cols;
    return flipped() ? [cols - 1 - c, rows - 1 - r] : [c, r];
  };
  const cell = () => board.clientWidth / cols;
  const myTurn = () => !game.over && game.turn === room.seat && !pending && !crowning && !game.arranging;
  const goals = (s) => game.moves[s] ?? [];
  const nameOf = (seat) => room.players[seat].name;
  const barOf = (side) => (side === (flipped() ? 1 : 0) ? bottom : top);
  function seatAt(node, s) {
    const [x, y] = spot(s);
    node.style.left = `${(x / cols) * 100}%`;
    node.style.top = `${(y / rows) * 100}%`;
  }

  /* 그리기 */
  function man(ch, s) {
    const node = el("div", `man side${sideOf(ch)} k-${ch.toUpperCase()}`, spec.draw(ch));
    seatAt(node, s);
    men.append(node);
    return { node, ch };
  }
  // 판을 text대로 맞춘다. 자리를 옮긴 말은 미끄러지고 새로 놓인 말은 위에서 떨어진다.
  function sync(text, moving = true) {
    for (const m of at) for (const a of m?.node.getAnimations() ?? []) a.cancel();
    const loose = [], open = [];
    [...text].forEach((ch, s) => {
      const m = at[s];
      if (m?.ch === ch) { seatAt(m.node, s); return; }
      if (m) loose.push([m, s]);
      at[s] = null;
      if (ch !== ".") open.push([ch, s]);
    });
    open.forEach(([ch, s], i) => {
      const k = loose.findIndex(([m]) => m.ch === ch);
      if (k < 0) {
        const m = at[s] = man(ch, s);
        if (moving) drop(m.node, Math.min(i, 32) * 22);
        return;
      }
      const [[m, old]] = loose.splice(k, 1), [x0, y0] = spot(old), [x1, y1] = spot(s), u = cell();
      at[s] = m;
      seatAt(m.node, s);
      if (moving) play(m.node, [{ transform: `translate(${(x0 - x1) * u}px,${(y0 - y1) * u}px)` }, { transform: "none" }], { duration: 320, easing: "ease-in-out" });
    });
    for (const [m] of loose) m.node.remove();
  }
  const drop = (node, delay) => play(node, [{ transform: "translateY(-60px) scale(1.5)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, delay, easing: "cubic-bezier(.3,0,.8,1)", fill: "backwards" });

  function drawBar(side) {
    const box = barOf(side), seat = game.sides.indexOf(side), p = room.players[seat];
    const lost = [];
    if (!game.arranging) {
      const left = {};
      for (const ch of game.board) left[ch] = (left[ch] ?? 0) + 1;
      let extra = 0;  // 승진한 만큼 폰이 덜 잡힌 것이다
      for (const kind of spec.order) {
        const ch = side ? kind : kind.toLowerCase(), gone = spec.counts[kind] - (left[ch] ?? 0);  // 내가 잡은 상대의 말
        if (gone < 0) extra -= gone;
        else for (let i = kind === "P" ? extra : 0; i < gone; i++) lost.push(spec.draw(ch));
      }
    }
    box.className = `bar${game.turn === seat && !game.over ? " turn" : ""}`;
    const notes = [spec.sides[side], p.bot ? `NPC ${p.bot}단계` : null, spec.info?.(game, side), p.wins ? `${p.wins}판 이김` : null];
    box.replaceChildren(
      el("i", `sidedot side${side}`),
      el("div", "who", el("b", "", avatar(p), p.name + (room.seat === seat ? " (나)" : "")), el("small", "", notes.filter(Boolean).join(" · "))),
      el("div", "tray", ...lost),
    );
  }
  function drawMarks(hover = null) {
    const list = [];
    const mark = (s, cls) => { const m = el("i", cls); seatAt(m, s); list.push(m); };
    const last = game.last;
    if (pending) { mark(pending.from, "from"); mark(pending.to, "to"); }
    else if (last?.from != null) { mark(last.from, "from"); mark(last.to, "to"); }
    if (game.check != null && !pending) mark(game.check, "danger");
    if (picked !== null) {
      mark(picked, "picked");
      for (const s of goals(picked)) mark(s, `goal${at[s] ? " hit" : ""}${s === hover ? " hover" : ""}`);
    }
    if (cursor !== null) mark(cursor, "cursor");
    marks.replaceChildren(...(trail() ?? []), ...list);
    const free = myTurn();
    frame.classList.toggle("urgent", free && game.check != null);
    at.forEach((m, s) => {
      if (!m) return;
      m.node.classList.toggle("lifted", s === picked);
      m.node.classList.toggle("able", free && goals(s).length > 0);
      m.node.classList.toggle("arrived", !pending && last?.to === s);
    });
  }
  // 상대가 방금 움직인 길. 내가 둘 때까지 남는다
  function trail() {
    const last = game.last;
    if (pending || last?.from == null || last.side === game.side) return null;
    const [x0, y0] = spot(last.from), [x1, y1] = spot(last.to), far = Math.hypot(x1 - x0, y1 - y0);
    const ux = (x1 - x0) / far, uy = (y1 - y0) / far, ex = x1 + 0.5 - ux * 0.5, ey = y1 + 0.5 - uy * 0.5;
    const box = el("div", "trail");
    box.innerHTML = `<svg viewBox="0 0 ${cols} ${rows}"><path d="M${x0 + 0.5} ${y0 + 0.5}L${ex - ux * 0.1} ${ey - uy * 0.1}"/><path class="head" d="M${ex} ${ey}l${-ux * 0.26 - uy * 0.17} ${-uy * 0.26 + ux * 0.17}l${uy * 0.34} ${-ux * 0.34}z"/></svg>`;
    return [box];
  }
  function drawText() {
    const { offer } = game, mine = room.seat !== null;
    const watching = !mine, my = game.turn === room.seat;
    status.classList.toggle("alert", !!offer && mine && offer.seat !== room.seat);
    if (game.over) {
      const who = game.winner === null ? "비겼어요." : watching ? `${nameOf(game.winner)} 승리!` : game.winner === room.seat ? "이겼어요!" : "아쉽게 졌어요.";
      status.textContent = `${who} ${spec.ending(game, game.winner === null ? "" : nameOf(1 - game.winner))}`;
    } else if (offer) {
      const what = offer.kind === "undo" ? "한 수 무르기" : "비기기";
      status.textContent = offer.seat === room.seat ? `${what}를 물어봤어요. 답을 기다리는 중이에요.` : `${nameOf(offer.seat)}님이 ${what}를 부탁했어요.`;
    } else if (crowning) status.textContent = "무엇으로 바꿀까요?";
    else if (pending) status.textContent = " ";
    else if (game.arranging) status.textContent = my ? "내 상차림을 골라 주세요." : `${nameOf(game.turn)}님이 상차림을 고르고 있어요.`;
    else if (my && picked !== null && game.ply < 4) status.textContent = "갈 곳을 누르세요. 꾹 눌렀다 떼면 세게 내려쳐요!";
    else {
      const turn = my ? "내 차례예요." : room.players[game.turn].bot ? `${nameOf(game.turn)} 생각 중…` : `${nameOf(game.turn)}님 차례예요.`;
      status.textContent = `${game.check != null ? `${spec.check} ` : game.bikjang ? "빅장! " : ""}${turn}`;
    }

    const special = crowning ? crownPanel() : game.over ? null : spec.panel?.({ game, room, api, my }) ?? null;
    panel.replaceChildren(...(special ? [special] : []));
    panel.hidden = !special;
    actions.replaceChildren();
    if (!mine || game.over) { actions.append(...(spec.always?.(redraw) ?? [])); return; }
    if (offer) {
      if (offer.seat !== room.seat) actions.append(
        button("좋아요", "primary", () => api.act({ type: "answer", yes: true })),
        button("안 돼요", "plain", () => api.act({ type: "answer", yes: false })));
      return;
    }
    const tool = (text, on, act) => { const b = button(text, "plain small", act); b.disabled = !on; return b; };
    actions.append(
      ...(spec.extras?.({ game, api, free: myTurn() }) ?? []),
      tool("무르기", game.can_undo && !pending, () => api.act({ type: "offer", kind: "undo" })),
      tool("비기기", game.ply > 0 && !pending, () => api.act({ type: "offer", kind: "draw" })),
      tool(resigning ? "정말 기권할까요?" : "기권", true, () => {
        clearTimeout(resigning);
        if (resigning) { resigning = 0; api.act({ type: "resign" }); return; }
        resigning = setTimeout(() => { resigning = 0; drawText(); }, 3000);
        drawText();
      }),
      ...(spec.always?.(redraw) ?? []),
    );
  }
  function render() {
    drawBar(0);
    drawBar(1);
    drawMarks();
    drawText();
  }
  function redraw() {  // 말의 글자 모양을 바꿨을 때
    at.forEach((m) => m?.node.replaceChildren(spec.draw(m.ch)));
    render();
  }
  function crownPanel() {
    const { from, to, power, start } = crowning;
    return el("div", "crown", ...["Q", "R", "B", "N"].map((kind) => {
      const b = button("", "plain", () => { crowning = null; commit(from, to, power, start, kind); });
      b.append(spec.draw(game.side ? kind.toLowerCase() : kind));
      b.setAttribute("aria-label", spec.names[kind]);
      return b;
    }));
  }

  /* 움직임: 말이 날아가 내려앉고, 잡힌 말은 튕겨 나간다. start는 끌던 손가락의 위치(칸에서 떨어진 px) */
  async function travel(last, start = null) {
    const { from, to, power } = last, m = at[from];
    if (!m) return;
    const taken = last.taken != null ? at[last.taken] : null, u = cell();
    if (taken) at[last.taken] = null;
    at[from] = null;
    at[to] = m;
    const [x0, y0] = spot(from), [x1, y1] = spot(to), { arc, ms } = spec.path(m.ch, taken);
    const [dx, dy] = start ?? [(x0 - x1) * u, (y0 - y1) * u], far = Math.hypot(dx, dy) / u;
    for (const a of m.node.getAnimations()) a.cancel();
    m.node.style.transform = "";
    m.node.classList.remove("lifted");
    seatAt(m.node, to);
    m.node.style.zIndex = 5;
    if (last.side !== game.side && !start) {  // 남의 말은 먼저 들어 올려서 어느 말인지 보여 준다
      sfx("pick");
      await play(m.node, [{ transform: `translate(${dx}px,${dy}px)` }, { transform: `translate(${dx}px,${dy - u * 0.25}px) scale(1.25)`, offset: 0.5 }, { transform: `translate(${dx}px,${dy - u * 0.25}px) scale(1.25)` }], { duration: LIFT, easing: "ease-out" });
    }
    if (far > 1.6) sfx("whoosh");
    const rise = (arc + power * 0.5) * u, big = 1.15 + arc * 0.12 + power * 0.25;
    await play(m.node, [
      { transform: `translate(${dx}px,${dy}px) scale(${start ? 1.25 : 1})`, easing: "cubic-bezier(.3,.6,.6,1)" },
      { transform: `translate(${dx * 0.35}px,${dy * 0.35 - rise}px) scale(${big})`, offset: 0.62, easing: "cubic-bezier(.6,0,.9,.5)" },
      { transform: "none" },
    ], { duration: start ? 170 : ms + Math.min(5, far) * 22 });
    m.node.style.zIndex = "";
    land(m, to, taken, power, last);
    if (last.castle) {
      const right = to > from, rook = right ? to + 1 : to - 2, home = right ? to - 1 : to + 1, r = at[rook];
      if (r) {
        at[rook] = null; at[home] = r;
        const gap = (spot(rook)[0] - spot(home)[0]) * u;
        seatAt(r.node, home);
        await play(r.node, [{ transform: `translate(${gap}px,0)` }, { transform: `translate(${gap / 2}px,${-u * 0.9}px) scale(1.2)` }, { transform: "none" }], { duration: 300, easing: "ease-in" });
        sfx("place", 0.6);
      }
    }
    if (last.promo) {
      m.ch = sideOf(m.ch) ? last.promo.toLowerCase() : last.promo;
      m.node.replaceChildren(spec.draw(m.ch));
      sfx("good");
      burst(m.node, { count: 22, spread: 110 });
      pop(m.node, 1.8);
    }
  }
  function land(m, to, taken, power, last) {
    // 큰 말이 잡힐수록 크게. 조용한 수는 조용하게 둔다
    const prize = taken ? spec.weight(taken.ch) : 0, strong = taken ? Math.max(power, 0.45 + prize * 0.55) : power;
    if (taken || power > 0.6) sfx("slam", strong); else sfx("place", power);
    buzz(8 + strong * 30);
    if (strong > 0.55) shake(frame, (strong - 0.4) * 0.7);
    if (prize > 0.5) { burst(m.node, { count: Math.round(10 + prize * 16), spread: 60 + prize * 70 }); ripple(to, prize); }
    burst(m.node, { colors: ["#e9d3a4", "#b98d52"], count: Math.round(4 + strong * 12), spread: 26 + strong * 52, size: 5 });
    // 둘레의 말이 들썩인다
    const [x, y] = spot(to), u = cell();
    if (strong > 0.3) at.forEach((n, s) => {
      if (!n || s === to) return;
      const [a, b] = spot(s), dx = a - x, dy = b - y, d = Math.hypot(dx, dy);
      if (d > 1 + strong * 1.8) return;
      const k = (strong * u * 0.16) / d;
      play(n.node, [{ transform: "none" }, { transform: `translate(${(dx / d) * k}px,${(dy / d) * k - k * 1.4}px) rotate(${dx * strong * 7}deg)` }, { transform: "none" }], { duration: 170 + strong * 130, delay: d * 25, easing: "ease-out" });
    });
    if (taken) {
      const bar = barOf(last.side).querySelector(".tray") ?? barOf(last.side), r = bar.getBoundingClientRect();
      const goal = { left: Math.min(r.right, innerWidth) - 34, top: r.top + r.height / 2 - 12, width: 24, height: 24 };
      const face = taken.node.firstElementChild, from = face.getBoundingClientRect();
      taken.node.remove();
      fly(face, from, goal, { ms: 460, arc: 60 + power * 60, spin: 360 + power * 360, lift: 1.3, scope: root }).then(() => { sfx("tap"); drawBar(last.side); });
    }
  }
  function ripple(s, power) {  // 큰 말을 잡은 자리에서 퍼지는 물결
    const ring = el("i", "ripple");
    seatAt(ring, s);
    men.append(ring);
    play(ring, [{ transform: "scale(.5)", opacity: 1 }, { transform: `scale(${2.4 + power * 1.6})`, opacity: 0 }], { duration: 520, easing: "ease-out" }).then(() => ring.remove());
  }
  function stamp(text, cls = "") {
    const s = el("b", `stamp ${cls}`, text);
    s.setAttribute("aria-hidden", "true");
    frame.append(s);
    play(s, [
      { transform: "translate(-50%,-50%) scale(2.6) rotate(-14deg)", opacity: 0 },
      { transform: "translate(-50%,-50%) scale(1) rotate(-6deg)", opacity: 1, offset: 0.18 },
      { transform: "translate(-50%,-50%) scale(1.04) rotate(-6deg)", opacity: 1, offset: 0.75 },
      { transform: "translate(-50%,-50%) scale(1.15) rotate(-6deg)", opacity: 0 },
    ], { duration: 950 }).then(() => (calm() ? wait(900) : null)).then(() => s.remove());
    sfx("slam", 0.9);
    buzz([30, 30, 50]);
    shake(frame, 0.45);
  }
  // 진 쪽의 궁(킹)이 떨다가 쓰러진다
  async function topple(king) {
    const m = at[king];
    if (!m) return;
    sfx("drum", 0.5);
    await play(m.node, Array.from({ length: 9 }, (_, i) => ({ transform: `translateX(${i % 2 ? 3 : -3}px) rotate(${i % 2 ? 4 : -4}deg)` })), { duration: 700 });
    await play(m.node, [{ transform: "none" }, { transform: "translate(12%,10%) rotate(82deg)", offset: 0.7 }, { transform: "translate(12%,10%) rotate(74deg)", offset: 0.85 }, { transform: "translate(12%,10%) rotate(80deg)" }], { duration: 420, easing: "ease-in", fill: "forwards" });
    sfx("slam", 1);
    burst(m.node, { count: 18 });
  }

  /* 내 수 */
  function pick(s) {
    picked = s;
    if (s !== null) { sfx("pick"); buzz(6); }
    drawMarks();
    drawText();
  }
  async function commit(from, to, power, start = null, promo = null) {
    if (!myTurn()) return;
    picked = null;
    if (!promo && spec.crowns?.(game, from, to)) {
      crowning = { from, to, power, start: null };
      if (start) returnHome(from, start);
      render();
      return;
    }
    const now = show, mine = pending = { from, to };
    const sent = api.act({ type: "move", from, to, power, ply: game.ply, ...(promo ? { promo } : {}) });
    render();
    mine.flight = travel({ from, to, power, promo, side: game.side, taken: at[to] ? to : null, ...spec.effect?.(game, from, to) }, start);
    if (await sent) return;
    await mine.flight;
    if (pending !== mine) return;
    pending = null;
    if (show === now) { sync(game.board); render(); }
  }
  function returnHome(s, [dx, dy]) {
    const m = at[s];
    if (!m) return;
    m.node.style.transform = "";
    play(m.node, [{ transform: `translate(${dx}px,${dy}px) scale(1.25)` }, { transform: "none" }], { duration: 160, easing: "ease-out" });
  }

  /* 손가락: 누르면 고르고, 끌어서 놓거나, 갈 곳을 눌러 세기를 모았다가 뗀다 */
  function under(e) {
    const r = board.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * cols), y = Math.floor(((e.clientY - r.top) / r.height) * rows);
    if (x < 0 || y < 0 || x >= cols || y >= rows) return null;
    return flipped() ? (rows - 1 - y) * cols + cols - 1 - x : y * cols + x;
  }
  function charge(s) {
    const ring = el("i", "charge");
    seatAt(ring, s);
    marks.append(ring);
    const t0 = performance.now(), timers = [];
    ring.animate([{ "--k": "0%" }, { "--k": "100%" }], { duration: FULL, fill: "forwards" });
    for (let i = 1; i <= 5; i++) timers.push(setTimeout(() => sfx("tick", i / 5), (FULL * i) / 5));
    timers.push(setTimeout(() => { ring.classList.add("full"); buzz(15); }, FULL));
    return { to: s, power: () => 0.3 + 0.7 * Math.min(1, Math.max(0, performance.now() - t0 - 110) / (FULL - 110)), stop: () => { timers.forEach(clearTimeout); ring.remove(); } };
  }
  board.onpointerdown = (e) => {
    if (!e.isPrimary || e.button || !game || grip) return;
    cursor = null;
    const s = under(e);
    if (s === null || !myTurn()) return;
    board.setPointerCapture(e.pointerId);
    if (picked !== null && goals(picked).includes(s)) { grip = { charge: charge(s) }; return; }
    if (goals(s).length) {
      grip = { s, again: picked === s, start: [e.clientX, e.clientY], trail: [[e.timeStamp, e.clientX, e.clientY]] };
      pick(s);
      return;
    }
    if (at[s] && sideOf(at[s].ch) === game.side) shake(at[s].node, 0.05);  // 지금은 못 움직이는 말
    if (picked !== null) pick(null);
  };
  board.onpointermove = (e) => {
    if (!grip) return;
    if (grip.charge) { if (under(e) !== grip.charge.to) { grip.charge.stop(); grip = null; } return; }
    const dx = e.clientX - grip.start[0], dy = e.clientY - grip.start[1];
    if (!grip.dragged && Math.hypot(dx, dy) < 7) return;
    grip.dragged = true;
    grip.trail = [...grip.trail.slice(-4), [e.timeStamp, e.clientX, e.clientY]];
    const m = at[grip.s];
    if (!m) return;
    m.node.style.zIndex = 5;
    m.node.style.transform = `translate(${dx}px,${dy - (e.pointerType === "touch" ? cell() * 0.5 : 0)}px) scale(1.25)`;
    const over = under(e);
    if (over !== grip.over) { grip.over = over; drawMarks(over); m.node.classList.add("lifted"); }
  };
  const release = (e, cancelled) => {
    const g = grip;
    grip = null;
    if (!g) return;
    if (g.charge) {
      g.charge.stop();
      if (!cancelled && picked !== null) commit(picked, g.charge.to, g.charge.power());
      return;
    }
    if (!g.dragged) { if (g.again) pick(null); return; }
    const m = at[g.s], over = under(e);
    if (!m) return;
    m.node.style.zIndex = "";
    const lift = e.pointerType === "touch" ? cell() * 0.5 : 0;
    const dx = e.clientX - g.start[0], dy = e.clientY - g.start[1] - lift;
    if (cancelled || !myTurn() || !goals(g.s).includes(over)) { returnHome(g.s, [dx, dy]); drawMarks(); return; }
    const [t0, x0, y0] = g.trail[0], speed = Math.hypot(e.clientX - x0, e.clientY - y0) / Math.max(16, e.timeStamp - t0);
    const [a, b] = spot(g.s), [c, d] = spot(over), u = cell();
    commit(g.s, over, Math.min(1, 0.3 + speed * 0.4), [dx + (a - c) * u, dy + (b - d) * u]);
  };
  board.onpointerup = (e) => release(e, false);
  board.onpointercancel = (e) => release(e, true);
  board.oncontextmenu = (e) => e.preventDefault();
  board.onkeydown = (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
    if (step) {
      e.preventDefault();
      const next = (cursor ?? Math.floor((rows * cols) / 2)) + (flipped() ? -step : step);
      if (next >= 0 && next < rows * cols) cursor = next;
      drawMarks();
    } else if ((e.key === "Enter" || e.key === " ") && cursor !== null && myTurn()) {
      e.preventDefault();
      if (picked !== null && goals(picked).includes(cursor)) commit(picked, cursor, 0.4);
      else pick(goals(cursor).length && cursor !== picked ? cursor : null);
    } else if (e.key === "Escape") pick(null);
  };

  /* 새 수를 보여 준다 */
  async function present(view, flight, now) {
    await flight;
    if (show !== now) return;
    pending = null;
    sync(view.board);  // 연출이 끝난 판은 서버의 판과 늘 같다
    render();
    const notes = spec.notes(view.last, view);
    for (const [i, text] of notes.entries()) {
      if (i) await wait(420);
      if (show !== now) return;
      stamp(text, view.last.side ? "side1" : "side0");
    }
    if (view.over) {
      if (view.reason === "mate" && !calm()) {
        await wait(500);
        if (show === now) await topple(view.check);
      }
    }
  }

  return {
    update(view, nextRoom) {
      const before = game, now = ++show;
      room = nextRoom;
      game = view;
      if (!before || view.ply !== before.ply || view.turn !== before.turn || view.over) { picked = crowning = null; }
      if (grip && (view.ply !== before?.ply || view.over)) {
        grip.charge?.stop();
        if (grip.s != null && at[grip.s]) { at[grip.s].node.style.transform = at[grip.s].node.style.zIndex = ""; }
        grip = null;
      }
      if (!before) {
        const fresh = !view.ply && !view.over;
        sync(view.board, fresh);
        render();
        return 0;
      }
      const stepped = view.ply === before.ply + 1 && view.last;
      if (stepped) {
        clearTimeout(resigning); resigning = 0;
        const rest = view.last.from == null;
        const mine = pending && !rest && pending.from === view.last.from && pending.to === view.last.to;
        let flight = Promise.resolve();
        if (mine) flight = pending.flight;
        else if (!rest) {
          if (pending) { pending = null; sync(before.board, false); }
          drawMarks(); drawText();
          flight = travel(view.last);
        }
        present(view, flight, now);
        const extra = view.over ? (view.reason === "mate" ? 2300 : 900) : spec.notes(view.last, view).length * 420 + (spec.notes(view.last, view).length ? 430 : 0);
        return (mine ? 250 : rest ? 200 : 560 + LIFT) + extra;
      }
      if (view.ply === before.ply && view.board === before.board) {
        // 제안, 기권, 접속 변화. 움직이는 중인 내 수는 그대로 둔다
        if (before.offer?.seat === room.seat && !view.offer && !view.over) api.toast(before.offer.kind === "undo" ? "이번에는 무르지 않기로 했어요." : "비기지 않고 계속하기로 했어요.");
        if (view.offer && !before.offer && view.offer.seat !== room.seat && room.seat !== null) { sfx("good"); buzz(20); }
        if (!pending) render();
        else if (view.over) { pending = null; sync(view.board, false); render(); }
        return view.over && !before.over ? 500 : 0;
      }
      // 무르기, 상차림, 또는 중간을 건너뛴 상태
      if (view.ply < before.ply) sfx("whoosh"); else sfx("place", 0.6);
      pending = null;
      sync(view.board);
      render();
      return 350;
    },
    pick,
    destroy() { show++; clearTimeout(resigning); grip?.charge?.stop(); },
  };
}
