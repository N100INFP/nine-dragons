import { el, button } from "/static/ui.js";

export const rules = `<ul>
  <li>두 사람이 1부터 9까지 타일을 한 장씩 갖고 시작해요. <b>홀수는 흰색, 짝수는 검은색</b>이에요.</li>
  <li>선이 먼저 한 장을 내면 상대에게는 <b>색깔만</b> 보여요. 상대도 한 장을 내요.</li>
  <li>큰 숫자가 이겨요. 단, <b>1은 9를 이겨요.</b></li>
  <li>누가 이겼는지만 알려 주고, 낸 숫자는 판이 끝날 때까지 비밀이에요.</li>
  <li>이긴 사람이 다음 라운드의 선이 돼요. 비기면 점수 없이 선이 그대로예요.</li>
  <li>아홉 라운드 동안 더 많이 이기면 승리! 뒤집을 수 없게 되면 바로 끝나요.</li>
</ul>`;

function tile(t) {
  if (!t) return el("i", "tile empty");
  const e = el("i", `tile ${t.color}${t.n ? "" : " back"}`, t.n ?? "龍");
  e.setAttribute("role", "img");
  e.setAttribute("aria-label", `${t.color === "white" ? "흰색" : "검은색"} ${t.n ?? "뒷면"}`);
  return e;
}

export function mount(root, api) {
  const them = el("section", "player"), me = el("section", "player");
  const duel = el("div", "duel"), status = el("p", "status"), actions = el("div", "actions");
  const past = el("ol", "history"), hand = el("section", "hand");
  status.setAttribute("aria-live", "polite");
  past.setAttribute("aria-label", "지난 라운드");
  root.append(them, el("section", "arena", duel, status, actions), past, me, hand);

  let game = null, room = null, picked = null;
  let shown = null;  // 타일을 고를 때마다 등장 효과가 되풀이되지 않게 한다

  const nameOf = (i) => room.players[i].name;

  function render() {
    const mine = room.seat ?? 0, theirs = 1 - mine;
    drawPlayer(them, theirs);
    drawPlayer(me, mine);
    drawDuel(mine, theirs);
    drawStatus();
    drawHistory(mine, theirs);
    drawHand();
  }

  function drawPlayer(box, i) {
    const p = room.players[i], info = [];
    if (!game.over) info.push(`남은 타일: 흰색 ${game.left[i].white}, 검은색 ${game.left[i].black}`);
    if (p.wins) info.push(`${p.wins}판 이김`);
    box.classList.toggle("turn", game.turn === i);
    box.replaceChildren(
      el("div", "who", el("div", "name", p.name + (room.seat === i ? " (나)" : "")), el("small", "", info.join(" · "))),
      el("div", "score", game.score[i]),
    );
  }

  function drawDuel(mine, theirs) {
    const last = game.rounds.at(-1);
    duel.replaceChildren(...[mine, theirs].map((i) => {
      let face = null, cls = "";
      if (game.pending) {
        if (game.lead === i) {
          face = game.pending;
          if (shown !== game.rounds.length) cls = "fresh";
        }
      } else if (last) {
        face = last.tiles[i];
        if (last.winner !== null) cls = last.winner === i ? "won" : "lost";
      }
      return el("figure", cls, tile(face), el("figcaption", "", nameOf(i)));
    }));
    shown = game.pending ? game.rounds.length : null;
  }

  function drawStatus() {
    const { seat } = room, watching = seat === null;
    actions.replaceChildren();
    if (game.over) {
      status.textContent = game.winner === null ? "비겼어요!" : watching ? `${nameOf(game.winner)} 승리!` : game.winner === seat ? "이겼어요!" : "아쉽게 졌어요.";
      return;
    }
    const last = game.rounds.at(-1);
    const result = last && !game.pending
      ? (last.winner === null ? "비겼어요. " : watching ? `${nameOf(last.winner)} 승. ` : last.winner === seat ? "이겼어요! " : "졌어요. ") : "";
    status.textContent = result + (game.turn === seat ? "내 차례예요." : `${nameOf(game.turn)}님 차례예요.`);
    if (game.turn !== seat) return;
    const b = button(picked ? `${picked} 내기` : "타일을 골라 주세요", "primary submit", () => api.act({ n: picked }));
    b.disabled = !picked;
    actions.append(b);
  }

  function drawHistory(mine, theirs) {
    past.replaceChildren(...Array.from({ length: 9 }, (_, r) => {
      const round = game.rounds[r];
      const [a, b] = [theirs, mine].map((i) => {
        const t = tile(round?.tiles[i]);
        if (round && round.winner === i) t.classList.add("won");
        return t;
      });
      return el("li", "", a, el("span", "", round && round.winner === null ? "비김" : r + 1), b);
    }));
  }

  function drawHand() {
    hand.hidden = room.seat === null || game.over;
    if (hand.hidden) return;
    hand.replaceChildren(...[[1, 3, 5, 7, 9], [2, 4, 6, 8]].map((row) => el("div", "", ...row.map((n) => {
      const has = game.hand.includes(n);
      const b = button(n, `tile ${n % 2 ? "white" : "black"}${has ? "" : " used"}${picked === n ? " picked" : ""}`, () => {
        picked = picked === n ? null : n;
        render();
        hand.querySelector(".picked")?.focus();
      });
      b.disabled = !has || game.turn !== room.seat;
      b.setAttribute("aria-pressed", picked === n);
      return b;
    }))));
  }

  return {
    update(view, nextRoom) {
      const finishedRound = game && view.rounds.length > game.rounds.length;
      game = view;
      room = nextRoom;
      if (game.turn !== room.seat || !game.hand?.includes(picked)) picked = null;
      render();
      return finishedRound ? 1800 : 0;  // 라운드 결과를 볼 틈을 준 뒤 다음 상태로 넘어간다
    },
  };
}
