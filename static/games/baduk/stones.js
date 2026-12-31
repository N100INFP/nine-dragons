// 바둑과 오목이 함께 쓰는 바둑판: 돌 놓기(힘 조절), 날아가는 돌, 무르기, 기권.
import { el, button } from "/static/ui.js";
import { fly, shake, pop, burst, sfx, buzz, calm } from "/static/fx.js";

const NS = "http://www.w3.org/2000/svg";
const COLORS = ["black", "white"];
const SWING = 650;  // 힘 게이지가 끝까지 차는 시간(ms). 끝에 닿으면 다시 내려온다

function starPoints(size) {
  const a = size === 9 ? 2 : 3, m = size >> 1, b = size - 1 - a;
  const at = size === 19 ? [a, m, b] : [a, b];
  return [...at.flatMap((y) => at.map((x) => [x, y])), ...(size === 19 ? [] : [[m, m]])];
}
function drawGrid(size) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
  svg.setAttribute("aria-hidden", "true");
  let d = "";
  for (let i = 0; i < size; i++) d += `M.5 ${i + 0.5}H${size - 0.5}M${i + 0.5} .5V${size - 0.5}`;
  svg.innerHTML = `<path d="${d}"/>` + starPoints(size).map(([x, y]) => `<circle cx="${x + 0.5}" cy="${y + 0.5}" r="${size / 160 + 0.02}"/>`).join("");
  return svg;
}
export const stone = (color, cls = "") => el("i", `stone ${COLORS[color]} ${cls}`);
export const sideOf = (view, seat) => (seat === view.black ? 0 : 1);
export const seatOf = (view, color) => (color === 0 ? view.black : 1 - view.black);

/**
 * cfg.illegal(view, i, color)  둘 수 없는 이유. 둘 수 있으면 ""
 * cfg.status(view, room, me)   판 위에 보일 글
 * cfg.info(view, seat)         이름 옆에 보일 요소나 글
 * cfg.tools(view, room, ui)    아래쪽 단추들
 * cfg.tap(view, i)             돌 놓기 대신 할 일이 있으면 처리하고 true
 * cfg.paint(view, ui, change)  판 위의 표시를 그리고, 연출에 걸리는 시간(ms)을 돌려준다
 */
export function mountStones(root, api, cfg) {
  let view = null, room = null, cells = [], ghost = null, aim = null, charge = null, sending = false, raf = 0, resigning = 0, gone = false;
  const status = el("p", "status"), board = el("div", "board"), marks = el("div", "marks"), stones = el("div", "stones"), cross = el("div", "cross");
  status.setAttribute("aria-live", "polite");
  const seats = [0, 1].map(() => {
    const bowl = el("span", "bowl"), name = el("span", "name"), info = el("span", "info");
    return { bowl, name, info, bar: el("div", "player", bowl, name, info) };
  });
  const drop = button("", "primary drop"), dropLabel = el("span", "", "착수"), tools = el("div", "tools");
  drop.append(el("i", "gauge"), dropLabel);
  board.append(stones, marks, cross);
  board.tabIndex = 0;
  board.setAttribute("role", "application");
  const top = el("div", "top"), bottom = el("div", "bottom");
  root.append(top, status, el("div", "frame", board), bottom, el("div", "controls", drop, tools));

  const me = () => room?.seat ?? null;
  const myTurn = () => view && me() !== null && !view.over && view.turn === me() && view.ask === null;
  const place = (node, i) => {
    node.style.left = `${((i % view.size) + 0.5) / view.size * 100}%`;
    node.style.top = `${(Math.floor(i / view.size) + 0.5) / view.size * 100}%`;
    return node;
  };

  /* 겨누기와 내려놓기 */
  function cellAt(e) {
    const r = board.getBoundingClientRect();
    const x = Math.floor((e.clientX - r.left) / r.width * view.size), y = Math.floor((e.clientY - r.top) / r.height * view.size);
    return x < 0 || y < 0 || x >= view.size || y >= view.size ? null : y * view.size + x;
  }
  function setAim(i) {
    if (i === aim) return;
    aim = i;
    drawAim();
  }
  function drawAim() {
    ghost?.remove();
    ghost = null;
    const on = aim !== null && myTurn() && view.board[aim] === ".";
    cross.hidden = !on;
    drop.disabled = !on;
    if (!on) { aim = null; return; }
    const color = sideOf(view, me());
    const why = cfg.illegal(view, aim, color);
    ghost = place(stone(color, why ? "ghost no" : "ghost"), aim);
    stones.append(ghost);
    cross.style.setProperty("--x", `${((aim % view.size) + 0.5) / view.size * 100}%`);
    cross.style.setProperty("--y", `${(Math.floor(aim / view.size) + 0.5) / view.size * 100}%`);
    drop.disabled = !!why;
    if (why) status.textContent = why;
    else status.textContent = cfg.status(view, room, me());
  }
  const powerOf = (t) => { const k = ((performance.now() - t) / SWING) % 2; return k > 1 ? 2 - k : k; };
  function startCharge() {
    if (charge || sending || !ghost || drop.disabled) return false;
    charge = { at: performance.now(), step: 0 };
    root.classList.add("charging");
    const frame = () => {
      if (!charge) return;
      const p = powerOf(charge.at), step = Math.floor(p * 6);
      root.style.setProperty("--p", p);
      if (step !== charge.step) { charge.step = step; sfx("tick", p); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return true;
  }
  function endCharge(go) {
    if (!charge) return;
    const power = powerOf(charge.at);
    charge = null;
    cancelAnimationFrame(raf);
    root.classList.remove("charging");
    root.style.removeProperty("--p");
    if (go) send(power);
  }
  async function send(power) {
    if (sending || aim === null || !myTurn()) return;
    sending = true;
    drop.disabled = true;
    const ok = await api.act({ type: "play", at: aim, power });
    sending = false;
    if (!ok && !gone) drawAim();
  }

  let press = null;  // 판을 누르고 있는 손가락이나 마우스
  board.addEventListener("pointermove", (e) => {
    if (!view) return;
    if (e.pointerType === "mouse" && !press) { setAim(cellAt(e)); return; }
    if (!press || press.id !== e.pointerId) return;
    const i = cellAt(e);
    if (charge && i !== press.cell) endCharge(false);
    if (!charge && !press.tap) setAim(i ?? aim);
  });
  board.addEventListener("pointerdown", (e) => {
    if (!view || e.button || press) return;
    const i = cellAt(e);
    if (i === null) return;
    press = { id: e.pointerId, cell: i };
    board.setPointerCapture(e.pointerId);
    if (view.scoring) { press.tap = true; return; }
    // 마우스는 바로, 손가락은 겨눈 자리를 한 번 더 누를 때 힘을 모은다
    if (e.pointerType === "mouse") { setAim(i); startCharge(); }
    else if (i === aim) startCharge();
    else { setAim(i); if (ghost) sfx("pick"); }
  });
  board.addEventListener("pointerup", (e) => {
    if (press?.id !== e.pointerId) return;
    const { tap, cell } = press;
    press = null;
    if (tap && cellAt(e) === cell) cfg.tap?.(view, cell);
    endCharge(true);
  });
  board.addEventListener("pointercancel", () => { press = null; endCharge(false); });
  board.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step && myTurn()) {
      e.preventDefault();
      const n = view.size, from = aim ?? (n * n) >> 1;
      let x = from % n, y = Math.floor(from / n);
      do { x += step[0]; y += step[1]; } while (x >= 0 && y >= 0 && x < n && y < n && view.board[y * n + x] !== ".");
      if (x >= 0 && y >= 0 && x < n && y < n) setAim(y * n + x);
    } else if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); startCharge(); }
  });
  board.addEventListener("keyup", (e) => { if (e.key === "Enter" || e.key === " ") endCharge(true); });
  board.addEventListener("contextmenu", (e) => e.preventDefault());
  drop.addEventListener("pointerdown", (e) => { if (!e.button && startCharge()) drop.setPointerCapture(e.pointerId); });
  drop.addEventListener("pointerup", () => endCharge(true));
  drop.addEventListener("pointercancel", () => endCharge(false));
  drop.addEventListener("contextmenu", (e) => e.preventDefault());
  drop.addEventListener("click", (e) => { if (e.detail === 0) send(0.3); });  // 키보드

  /* 돌 */
  function put(i, color) {
    const s = place(stone(color), i);
    stones.append(s);
    cells[i] = s;
    return s;
  }
  function land(s, power) {
    sfx(power > 0.6 ? "slam" : "place", power);
    buzz(10 + power * 35);
    if (power > 0.35) shake(board, power * 0.7);
    if (power > 0.85) burst(s, { colors: ["#e8c98a", "#fff3d6"], count: 10, spread: 46, size: 5 });
    if (!calm()) {
      const ring = place(el("i", "ring"), view.last ?? 0);
      ring.style.setProperty("--k", 1.6 + power * 2.4);
      marks.append(ring);
      setTimeout(() => ring.remove(), 450);
    }
  }
  function dropStone(i, color, mine, power) {
    const s = put(i, color);
    if (calm()) { land(s, power); return 0; }
    if (mine) {
      const ms = 210 - power * 90;
      s.classList.add("falling");
      s.animate([
        { transform: `translate(-50%, ${-90 - power * 130}%) scale(${1.25 + power * 0.5})` },
        { transform: "translate(-50%, -50%) scale(1)" },
      ], { duration: ms, easing: "cubic-bezier(.5,0,1,.6)" }).finished.catch(() => {}).then(() => { s.classList.remove("falling"); if (!gone) land(s, power); });
      return ms + 60;
    }
    const seat = seats[seatOf(view, color)];
    fly(s, seat.bowl, s, { ms: 380, arc: 50 + power * 50, lift: 1.5 + power * 0.6, hide: s }).then(() => { if (!gone) land(s, power); });
    return 440;
  }
  // 따낸 돌은 잡은 사람의 통으로 하나씩 날아간다
  function capture(taken, by, delay) {
    const step = Math.min(70, 600 / taken.length);
    taken.forEach((i, k) => {
      const s = cells[i];
      cells[i] = null;
      setTimeout(async () => {
        if (gone) return;
        const from = s.getBoundingClientRect(), copy = s.cloneNode();
        s.remove();
        if (k % 2 === 0 || taken.length < 6) sfx("pick");
        await fly(copy, from, seats[by].bowl, { ms: 380, arc: 60, scope: root });
        if (k === taken.length - 1 && !gone) { sfx("coin"); pop(seats[by].bowl); }
      }, calm() ? 0 : delay + k * step);
    });
    return calm() ? 0 : delay + taken.length * step + 380;
  }

  function drawTools() {
    tools.replaceChildren();
    const seat = me();
    if (seat === null || view.over) return;
    tools.classList.toggle("wide", view.ask !== null);
    if (view.ask === seat) { tools.append(el("p", "asking", "무르기를 부탁했어요. 답을 기다리는 중…")); return; }
    if (view.ask !== null) {
      tools.append(el("p", "asking", `${room.players[view.ask].name}님이 한 수만 물러 달래요.`),
        button("물러 주기", "primary small", () => api.act({ type: "answer", ok: true })),
        button("안 돼요", "plain small", () => api.act({ type: "answer", ok: false })));
      return;
    }
    tools.append(...(cfg.tools?.(view, room, ui) ?? []));
    if (view.scoring) return;
    const undo = button("무르기", "plain small", () => api.act({ type: "undo" }));
    undo.disabled = !view.can_undo;
    // 잘못 누르지 않게 두 번 눌러야 기권한다
    const resign = button("기권", "plain small", () => {
      if (resign.dataset.sure) { api.act({ type: "resign" }); return; }
      resign.dataset.sure = 1;
      resign.textContent = "정말 기권?";
      clearTimeout(resigning);
      resigning = setTimeout(() => { delete resign.dataset.sure; resign.textContent = "기권"; }, 3000);
    });
    tools.append(undo, resign);
  }
  function drawInfo() {
    seats.forEach((s, i) => {
      s.bar.classList.toggle("turn", !view.over && view.turn === i);
      s.name.textContent = room.players[i].name;
      s.info.replaceChildren(cfg.info?.(view, i) ?? "");
    });
  }

  const ui = { root, board, marks, stones, status, seats, place, el, cell: (i) => cells[i], alive: () => !gone };
  const observer = new ResizeObserver(() => board.style.setProperty("--w", `${board.clientWidth}px`));
  observer.observe(board);

  return {
    update(next, nextRoom) {
      const prev = view;
      view = next;
      room = nextRoom;
      const n = view.size, first = !prev;
      if (first) {
        board.prepend(drawGrid(n));
        board.style.setProperty("--n", n);
        board.setAttribute("aria-label", `${n}줄 바둑판. 화살표로 옮기고 엔터로 놓아요.`);
        const mine = room.seat ?? 0;
        top.append(seats[1 - mine].bar);
        bottom.append(seats[mine].bar);
        [0, 1].forEach((i) => seats[i].bowl.append(stone(sideOf(view, i))));
      }
      endCharge(false);
      root.classList.toggle("scoring", !!view.scoring);
      root.classList.toggle("idle", view.over || room.seat === null);

      // 바뀐 돌 찾기: 새로 놓인 돌, 따낸 돌, 그 밖(무르기, 다시 접속)은 그대로 맞춘다
      const added = [], removed = [];
      for (let i = 0; i < n * n; i++) {
        const was = first ? "." : prev.board[i], now = view.board[i];
        if (was === now && !first) continue;
        if (was !== ".") removed.push(i);
        if (now !== ".") added.push(i);
      }
      const step = !first && view.count === prev.count + 1 && added.length === 1 && added[0] === view.last;
      let ms = 0;
      if (step) {
        const color = +view.board[view.last], seat = seatOf(view, color);
        aim = aim === view.last || seat === room.seat ? null : aim;
        drawAim();
        ms = dropStone(view.last, color, seat === room.seat, view.power);
        if (removed.length) ms = capture(removed, seat, ms);
      } else {
        for (const i of removed) { cells[i]?.remove(); cells[i] = null; }
        for (const i of added) put(i, +view.board[i]);
        if (!first && view.count < prev.count) { sfx("whoosh"); api.toast("한 수 물렀어요."); }
      }
      marks.querySelectorAll(":scope > :not(.ring)").forEach((x) => x.remove());
      if (view.last !== null && !view.scoring) marks.append(place(el("i", `last ${COLORS[+view.board[view.last]]}`), view.last));
      drawAim();
      drawTools();
      status.textContent = cfg.status(view, room, me());
      drop.hidden = room.seat === null || view.over || !!view.scoring || view.ask !== null;
      const change = { first, step, ms, prev, removed };
      ms = Math.max(ms, cfg.paint?.(view, ui, change) ?? 0);
      drawInfo();
      if (!first && !view.over && view.turn === room.seat && prev.turn !== view.turn) setTimeout(() => { if (!gone) sfx("turn"); }, ms + 80);
      if (!first && view.ask !== null && view.ask !== room.seat && prev.ask === null && room.seat !== null) sfx("good");
      return first ? 0 : ms;
    },
    destroy() {
      gone = true;
      observer.disconnect();
      cancelAnimationFrame(raf);
      clearTimeout(resigning);
    },
  };
}
