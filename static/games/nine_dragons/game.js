import { el, button } from "/static/ui.js";
import { fly, shake, pop, flip, burst, wave, sfx, buzz, wait, calm } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";

export const rules = `<ul>
  <li>두 사람이 1부터 9까지 타일을 한 장씩 갖고 시작해요. <b>홀수는 흰색, 짝수는 검은색</b>이에요.</li>
  <li>선이 먼저 한 장을 내면 상대에게는 <b>색깔만</b> 보여요. 상대도 한 장을 내요.</li>
  <li>큰 숫자가 이겨요. 단, <b>1은 9를 이겨요.</b></li>
  <li>누가 이겼는지만 알려 주고, 낸 숫자는 판이 끝날 때까지 비밀이에요.</li>
  <li>이긴 사람이 다음 라운드의 선이 돼요. 비기면 점수 없이 선이 그대로예요.</li>
  <li>아홉 라운드 동안 더 많이 이기면 승리! 뒤집을 수 없게 되면 바로 끝나요.</li>
  <li>한 장을 낼 때마다 <b>30초</b>가 있고, 그다음 <b>10초 초읽기</b>가 끝날 때까지 못 내면 점수와 상관없이 져요. 대기방에서 끌 수 있어요.</li>
</ul>`;

const colorOf = (n) => (n % 2 ? "white" : "black");
function tile(t) {
  if (!t) return el("i", "tile empty");
  const e = el("i", `tile ${t.color}${t.n ? "" : " back"}`, t.n ?? "龍");
  e.setAttribute("role", "img");
  e.setAttribute("aria-label", `${t.color === "white" ? "흰색" : "검은색"} ${t.n ?? "뒷면"}`);
  return e;
}

// 이번 승부로 판이 끝날 수도 있는지. 모두에게 공개된 점수만 본다.
export const decisive = (v) => !v.over && Math.abs(v.score[0] - v.score[1]) + 1 > 8 - v.rounds.length;

export function mount(root, api) {
  const them = el("section", "player"), me = el("section", "player");
  const duel = el("div", "duel"), status = el("p", "status"), timer = el("b", "timer"), actions = el("div", "actions");
  const arena = el("section", "arena", timer, duel, status, actions);
  const past = el("ol", "history"), hand = el("section", "hand");
  status.setAttribute("aria-live", "polite");
  past.setAttribute("aria-label", "지난 라운드");
  timer.setAttribute("aria-hidden", "true");
  root.append(them, arena, past, me, hand);

  /* 제한 시간. 시간이 되면 차례인 사람의 화면이 서버에 알리고, 조용하면 상대의 화면이 대신 알린다. */
  let clock = null;    // {left, count, turn, at: 받은 시각}
  let learner = api.learning();  // 설명을 읽는 첫 차례에는 시간을 더 받는다
  let asked = "";      // 마지막으로 청한 일. 답이 올 때까지 또 청하지 않는다
  const ticking = setInterval(tick, 200);
  function tick() {
    const who = clock && room.players[clock.turn];
    if (!who || who.bot || !who.online) { timer.textContent = ""; return; }
    const gone = (performance.now() - clock.at) / 1000;
    const counting = clock.count !== null && clock.count - gone > -5;
    const rest = (counting ? clock.count : clock.left) - gone;
    const text = counting ? String(Math.max(0, Math.ceil(rest))) : rest > 30 || rest <= 0 ? "" : String(Math.ceil(rest));
    if (timer.textContent !== text) {
      timer.textContent = text;
      timer.classList.toggle("count", counting);
      if (counting && text !== "0") { sfx("tick", 1 - rest / 10); pop(timer); if (clock.turn === room.seat) buzz(30); }
    }
    if (room.seat === null || rest > (clock.turn === room.seat ? 0 : -1.5)) return;
    const event = counting ? "timeout" : "call", key = `${event}/${clock.at}`;
    if (asked !== key) { asked = key; api.act({ clock: event }); }
  }
  const still = ({ clock: _, ...rest }) => JSON.stringify(rest);

  let game = null, room = null, picked = null;
  let thrown = null;   // 내가 던져서 서버의 답을 기다리는 타일 {n, power, landed}
  let show = 0;        // 지금 보여 주는 연출의 번호. 바뀌면 앞의 연출은 멈춘다
  let playing = false;
  let wins = [];       // 승부 연출이 끝나기 전에 이긴 횟수가 먼저 바뀌지 않게 따로 둔다

  const nameOf = (i) => room.players[i].name;
  const mine = () => room.seat ?? 0;
  const slotOf = (i) => duel.children[i === mine() ? 0 : 1].firstElementChild;
  const boxOf = (i) => (i === mine() ? me : them);
  const myTurn = () => !game.over && game.turn === room.seat && !thrown;

  // faces를 주면 결과가 나오기 전의 승부 장면을 그린다.
  function render(faces = null) {
    drawPlayer(them, 1 - mine());
    drawPlayer(me, mine());
    drawDuel(faces);
    drawStatus(faces);
    drawHistory();
    drawHand();
  }

  function drawPlayer(box, i) {
    const p = room.players[i], info = [];
    if (!game.over) info.push(`남은 타일: 흰색 ${game.left[i].white}, 검은색 ${game.left[i].black}`);
    if (wins[i]) info.push(`${wins[i]}판 이김`);
    box.classList.toggle("turn", game.turn === i);
    box.replaceChildren(
      el("div", "who", el("div", "name", avatar(p), p.name + (room.seat === i ? " (나)" : "")), el("small", "", info.join(" · "))),
      el("div", "score", game.score[i]),
    );
  }

  function drawDuel(faces) {
    const last = game.rounds.at(-1);
    duel.replaceChildren(...[mine(), 1 - mine()].map((i) => {
      let face = null, cls = "";
      if (faces) face = faces[i];
      else if (game.pending) face = game.lead === i ? game.pending : null;
      else if (thrown) face = null;  // 새 라운드의 첫 타일을 던지는 중
      else if (last) {
        face = last.tiles[i];
        if (last.winner !== null) cls = last.winner === i ? "won" : "lost";
      }
      if (thrown?.landed && i === room.seat && !faces) face = { color: colorOf(thrown.n), n: thrown.n };
      return el("figure", cls, tile(face), el("figcaption", "", nameOf(i)));
    }));
  }

  function drawStatus(faces) {
    const { seat } = room, watching = seat === null;
    actions.replaceChildren();
    if (faces) { status.textContent = "승부!"; return; }
    if (game.over) {
      const late = game.timeout === null ? "" : game.timeout === seat ? "시간이 다 됐어요. " : `${nameOf(game.timeout)}님 시간이 다 됐어요. `;
      status.textContent = late + (game.winner === null ? "비겼어요!" : watching ? `${nameOf(game.winner)} 승리!` : game.winner === seat ? "이겼어요!" : "아쉽게 졌어요.");
      return;
    }
    if (thrown) { status.textContent = " "; return; }
    const last = game.rounds.at(-1);
    const result = last && !game.pending
      ? (last.winner === null ? "비겼어요. " : watching ? `${nameOf(last.winner)} 승. ` : upset(last) ? (last.winner === seat ? "내 1이 9를 잡았어요! " : "내 9가 1에게 잡혔어요. ") : last.winner === seat ? "이겼어요! " : "졌어요. ") : "";
    status.textContent = result + (game.turn === seat ? "내 차례예요." : `${nameOf(game.turn)}님 차례예요.`);
    if (game.turn !== seat) return;
    const b = button(picked ? `${picked} 내기` : "타일을 고르거나 위로 던지세요", "primary submit", () => {
      const from = hand.querySelector(".picked");
      if (from) toss(picked, from, 0.45);
    });
    b.disabled = !picked;
    actions.append(b);
  }

  function drawHistory() {
    past.replaceChildren(...Array.from({ length: 9 }, (_, r) => {
      const round = game.rounds[r];
      const [a, b] = [1 - mine(), mine()].map((i) => {
        const t = tile(round?.tiles[i]);
        if (round && round.winner === i) t.classList.add("won");
        return t;
      });
      return el("li", "", a, el("span", "", round && round.winner === null ? "비김" : r + 1), b);
    }));
  }

  function drawHand() {
    hand.hidden = room.seat === null || game.over;
    if (hand.hidden) { hand.replaceChildren(); return; }
    hand.replaceChildren(...[[1, 3, 5, 7, 9], [2, 4, 6, 8]].map((row) => el("div", "", ...row.map((n) => {
      const has = game.hand.includes(n) && thrown?.n !== n;
      const b = button(n, `tile ${colorOf(n)}${has ? "" : " used"}`, () => dragged || pick(n));
      b.dataset.n = n;
      b.disabled = !has || !myTurn();
      if (!b.disabled) dragging(b, n);
      return b;
    }))));
    showPick();
  }
  function showPick() {
    for (const b of hand.querySelectorAll(".tile")) {
      const on = +b.dataset.n === picked;
      b.classList.toggle("picked", on);
      b.setAttribute("aria-pressed", on);
    }
  }
  function pick(n) {
    picked = picked === n ? null : n;
    sfx("pick");
    showPick();
    drawStatus();
  }

  /* 손가락으로 끌어 위로 던지기. 빠르게 던질수록 세게 부딪힌다. */
  let dragged = false;  // 끈 뒤에 따라오는 click이 타일을 고르지 않게 한다
  function dragging(b, n) {
    let start = null, trail = [];
    b.onpointerdown = (e) => {
      if (!e.isPrimary || e.button) return;
      start = [e.clientX, e.clientY];
      dragged = false;
      trail = [[e.timeStamp, e.clientY]];
      b.setPointerCapture(e.pointerId);
    };
    b.onpointermove = (e) => {
      if (!start) return;
      const dx = e.clientX - start[0], dy = e.clientY - start[1];
      if (!dragged && Math.hypot(dx, dy) < 8) return;
      dragged = true;
      trail = [...trail.slice(-5), [e.timeStamp, e.clientY]];
      b.classList.add("dragged");
      b.style.transform = `translate(${dx}px,${dy}px) rotate(${Math.max(-14, Math.min(14, dx / 9))}deg) scale(1.1)`;
      arena.classList.toggle("aim", dy < -60);
    };
    const finish = (e, cancelled) => {
      if (!start) return;
      const dy = e.clientY - start[1], [t0, y0] = trail[0];
      const speed = (y0 - e.clientY) / Math.max(16, e.timeStamp - t0);  // px/ms, 위쪽이 양수
      start = null;
      arena.classList.remove("aim");
      if (!dragged) return;
      setTimeout(() => (dragged = false));
      if (!cancelled && myTurn() && (dy < -60 || speed > 0.5)) {
        toss(n, b, Math.max(0.25, Math.min(1, speed / 2.2)));
        return;
      }
      b.classList.remove("dragged");
      b.style.transform = "";
    };
    b.onpointerup = (e) => finish(e, false);
    b.onpointercancel = (e) => finish(e, true);
  }

  /* 타일을 내는 순간. 서버의 답을 기다리지 않고 바로 날린다. */
  async function toss(n, from, power) {
    if (!myTurn()) return;
    const start = from.getBoundingClientRect(), face = tile({ color: colorOf(n), n });
    const turn = thrown = { n, power, landed: false };
    picked = null;
    const sent = api.act({ n });
    render();
    turn.flight = land(room.seat, face, start, power).then(() => { turn.landed = true; });
    if (await sent) return;
    await turn.flight;
    if (thrown === turn && !playing) { thrown = null; render(); }
  }
  // seat의 자리에 타일이 날아와 꽂힌다.
  async function land(seat, face, from, power) {
    const now = show;
    const slot = slotOf(seat);
    sfx("whoosh");
    await fly(face, from, slot, { ms: 400 - power * 190, arc: 26, spin: seat === mine() ? -360 * (power > 0.7) : 0, lift: 1.3, scope: root });
    if (show !== now && !thrown) return;
    // 다시 그려진 뒤일 수 있으니 지금의 자리에 놓는다
    slotOf(seat).replaceWith(face);
    sfx("slam", power);
    buzz(10 + power * 30);
    shake(arena, power);
    // 큰 숫자를 낸 손맛은 낸 사람 화면에서만. 한자리에 모여 하니 소리와 진동은 숫자와 상관없이 같다.
    const n = seat === room.seat ? thrown?.n ?? 0 : 0;
    burst(face, { colors: n > 6 ? ["#f0b84a", "#fff3c9"] : ["#a9c4bb", "#2f5a52"], count: 6 + Math.round(power * 10) + n, spread: 50 + power * 60, size: n > 6 ? 8 : 6 });
    if (n > 6) wave(face);
  }
  const above = (seat) => {  // 상대 타일이 출발하는 곳
    const r = boxOf(seat).getBoundingClientRect();
    return { left: r.left + r.width / 2 - 30, top: r.top + r.height / 2 - 41, width: 60, height: 82 };
  };

  /* 승부: 두 타일이 떨다가 부딪히고, 진 타일이 밀려난다. */
  async function clash(round, big) {
    const now = show, tense = big ? 1300 : 700;
    const slots = [mine(), 1 - mine()].map(slotOf);
    if (calm()) { await wait(500); return; }
    sfx("drum", big ? 1 : 0.5);
    arena.classList.toggle("final", big);
    slots.forEach((s, i) => s.animate(
      [{ transform: "none" }, { transform: `translate(${i ? 14 : -14}px,0) rotate(${i ? 5 : -5}deg)` }],
      { duration: tense, easing: "ease-in", fill: "forwards" }));
    duel.classList.add("tense");
    await wait(tense);
    duel.classList.remove("tense");
    arena.classList.remove("final");
    if (show !== now) return;
    const hit = slots.map((s, i) => s.animate(
      [{ transform: `translate(${i ? 14 : -14}px,0) rotate(${i ? 5 : -5}deg)` }, { transform: `translate(${i ? -13 : 13}px,0)` }],
      { duration: 110, easing: "ease-in", fill: "forwards" }).finished);
    await Promise.all(hit).catch(() => {});
    if (show !== now) return;
    sfx("slam", 1);
    buzz([30, 30, 50]);
    shake(big ? root : arena, big ? 1 : 0.9);
    const won = round.winner === null ? -1 : round.winner === mine() ? 0 : 1;
    await Promise.all(slots.map((s, i) => s.animate(
      won === i ? [{ transform: `translate(${i ? -13 : 13}px,0) scale(1.12)` }, { transform: "none" }]
        : won < 0 ? [{ transform: `translate(${i ? -13 : 13}px,0)` }, { transform: `translate(${i ? 20 : -20}px,0)`, offset: 0.4 }, { transform: "none" }]
          : [{ transform: `translate(${i ? -13 : 13}px,0)`, opacity: 1 }, { transform: `translate(${i ? 46 : -46}px,18px) rotate(${i ? 28 : -28}deg)`, opacity: 0.5 }],
      { duration: 300, easing: "cubic-bezier(.1,.8,.3,1)", fill: "forwards" }).finished)).catch(() => {});
  }

  function showResult(round) {
    if (round.winner === null) { sfx("tap"); return; }
    const slot = slotOf(round.winner), score = boxOf(round.winner).querySelector(".score");
    burst(slot, { count: 12, spread: 80 });
    fly(el("i", "point", "+1"), slot, score, { ms: 480, arc: 30, scope: root }).then(() => { if (score.isConnected) { pop(score, 1.7); wave(score, { ms: 450 }); } });
    if (upset(round)) { wave(slotOf(mine()), { color: round.winner === room.seat ? "#f0b84a" : "#e2694f", size: 2.6, ms: 900 }); pop(status, 1.15); }
    if (game.over) return;  // 끝난 판의 소리는 공통 화면이 낸다
    sfx(room.seat === null || round.winner === room.seat ? "good" : "bad");
  }
  // 내 1이 9를 잡았거나, 내 9가 1에게 잡혔다. 내 숫자를 아는 나만 알 수 있으니 내 화면에서만, 소리 없이 알린다.
  const upset = (r) => r && r.winner !== null && room.seat !== null && r.tiles[room.seat].n === (r.winner === room.seat ? 1 : 9);
  function cue() {
    if (!myTurn()) return;
    if (learner && clock && !game.rounds.length) { learner = false; api.act({ clock: "more" }); }
    if (!calm()) me.animate([{ boxShadow: "0 0 0 0 #f0b84acc" }, { boxShadow: "0 0 0 16px #f0b84a00" }], { duration: 700 });
  }

  /* 끝나면 상대가 냈던 숫자를 하나씩 뒤집는다. 판이 끝날 때만 새로 보이는 타일이 있다. */
  const REVEAL = 170;
  function reveal(hidden) {
    const now = show;
    [...past.children].forEach((li, r) => {
      if (!game.rounds[r]) return;
      li.querySelectorAll(".tile").forEach((t, k) => {
        const seat = k ? mine() : 1 - mine();
        if (!hidden(seat)) return;
        const n = t.textContent;
        t.textContent = "龍";
        t.classList.add("back");
        wait(300 + r * REVEAL).then(() => show !== now || (sfx("flip"), flip(t, () => { t.textContent = n; t.classList.remove("back"); }, 300)));
      });
    });
  }

  function deal() {
    const now = show;
    if (calm()) return;
    hand.querySelectorAll(".tile").forEach((t, i) => {
      t.animate([{ transform: "translateY(-150px) rotate(-12deg)", opacity: 0 }, { transform: "none", opacity: 1 }],
        { duration: 320, delay: 500 + i * 60, easing: "cubic-bezier(.2,.9,.3,1.15)", fill: "backwards" });
      wait(500 + i * 60).then(() => show !== now || sfx("card"));
    });
  }

  // 상태 하나를 연출과 함께 보여 준다. 새 상태는 연출이 끝난 뒤에 온다.
  async function play(before, view, round) {
    const now = show;
    const mineThrown = thrown;
    if (mineThrown) await mineThrown.flight;
    if (show !== now) return;
    if (!round) {  // 선이 타일을 냈다
      thrown = null;
      game = view;
      render();
      if (view.lead !== room.seat) {
        const face = tile(view.pending), slot = slotOf(view.lead);
        slot.replaceWith(tile(null));
        await land(view.lead, face, above(view.lead), 0.5);
      }
      if (show !== now) return;
      cue();
      playing = false;
      return;
    }
    // 두 번째 타일이 왔다. 점수와 글은 부딪힌 뒤에 바꾼다.
    const secret = round.tiles.map((t, i) => (i === room.seat || !view.over ? t : { ...t, n: null }));
    const here = secret.map((t, i) => ((before.pending && before.lead === i) || (mineThrown && i === room.seat) ? t : null));
    if (!here.some(Boolean)) here[round.lead] = secret[round.lead];
    render(here);
    for (const i of [round.lead, 1 - round.lead]) if (!here[i]) await land(i, tile(secret[i]), above(i), 0.6);
    if (show !== now) return;
    await clash(round, decisive(before));
    if (show !== now) return;
    thrown = null;
    game = view;
    wins = room.players.map((p) => p.wins);
    render();
    showResult(round);
    if (view.over) reveal((seat) => seat !== room.seat);
    else cue();
    playing = false;
  }

  return {
    update(view, nextRoom) {
      const before = game;
      room = nextRoom;
      const called = clock?.count !== view.clock?.count && view.clock?.count != null;
      clock = view.clock && { ...view.clock, turn: view.turn, at: performance.now() };
      tick();
      // 초읽기가 시작됐을 뿐이면 고르거나 끌던 타일을 그대로 둔다.
      if (called && before && !playing && still(before) === still(view)) { game = view; return 0; }
      if (view.turn !== room.seat || !view.hand?.includes(picked)) picked = null;
      const skip = playing;  // 앞의 연출이 덜 끝났으면 따라잡는다
      const now = ++show;
      playing = false;
      if (!before || skip || view.rounds.length === before.rounds.length) wins = room.players.map((p) => p.wins);
      const round = !skip && before && view.rounds.length > before.rounds.length ? view.rounds.at(-1) : null;
      const led = !skip && before && !round && view.pending && !before.pending;
      if (round || led) {
        playing = true;
        play(before, view, round);
        if (led) return 480;
        if (calm()) return 1800;
        // 맞부딪히기까지 약 1.7초. 다음에 낼 사람이 아니면 결과를 볼 틈을 더 준다.
        const extra = decisive(before) ? 600 : 0;
        return extra + (view.over ? 2300 + view.rounds.length * REVEAL : view.turn === room.seat ? 1700 : 2700);
      }
      game = view;
      // 누가 들어오거나 나갔을 뿐이면 던지는 중인 타일은 그대로 둔다.
      if (skip || (thrown && !(view.hand ?? []).includes(thrown.n))) thrown = null;
      render();
      if (!before && !view.rounds.length && !view.pending) { api.turnIn(1300); deal(); wait(1300).then(() => show !== now || cue()); }
      return 0;
    },
    destroy() { clearInterval(ticking); show++; thrown = null; },
  };
}
