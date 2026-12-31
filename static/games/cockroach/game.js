import { el, button } from "/static/ui.js";

const NAMES = ["바퀴벌레", "박쥐", "파리", "두꺼비", "쥐", "전갈", "거미", "노린재"];
const said = (k) => (NAMES[k] === "전갈" ? "전갈이에요" : `${NAMES[k]}예요`);

// 엄마가, 현욱이. 한글로 끝나지 않는 이름은 "가"로 둔다.
function withSubject(name) {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  return name + (code >= 0 && code < 11172 && code % 28 ? "이" : "가");
}

export const rules = `<ul>
  <li>벌레와 동물 8종류가 8장씩 있어요. 카드를 모두 나눠 갖고 시작해요.</li>
  <li>차례가 되면 손에서 한 장을 골라 한 사람에게 뒤집어 내밀며 "이건 ○○예요"라고 말해요. <b>거짓말해도 돼요.</b></li>
  <li>받은 사람은 <b>진짜인지 거짓말인지 맞혀요.</b> 맞히면 내민 사람이, 틀리면 받은 사람이 그 카드를 자기 앞에 펼쳐 놓아요.</li>
  <li>맞히는 대신 카드를 <b>몰래 보고 다른 사람에게 넘길 수도</b> 있어요. 이때 이름을 바꿔 말해도 돼요. 이미 본 사람에게는 줄 수 없고, 마지막 사람은 꼭 맞혀야 해요.</li>
  <li>카드를 가져간 사람이 다음 차례예요.</li>
  <li><b>같은 종류 4장</b>이 앞에 모이거나, 내 차례에 낼 카드가 없으면 져요. 진 사람은 한 명, 나머지는 모두 이겨요.</li>
  <li>둘이 할 때는 10장을 빼고 시작하고, 넘기기는 없고, <b>5장</b>이 모이면 져요.</li>
</ul>`;

const SVG = "http://www.w3.org/2000/svg";
let kinds = [];
function bug(k) {
  const svg = document.createElementNS(SVG, "svg"), use = document.createElementNS(SVG, "use");
  svg.setAttribute("class", "bug");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", `/static/games/cockroach/bugs.svg#${kinds[k]}`);
  svg.append(use);
  return svg;
}
const face = (k) => el("div", "card", bug(k), el("b", "", NAMES[k]));
function back() {
  const e = el("div", "card back", "?");
  e.setAttribute("role", "img");
  e.setAttribute("aria-label", "뒤집힌 카드");
  return e;
}

export function mount(root, api) {
  const board = el("ul", "board"), arena = el("section", "arena"), panel = el("section", "panel");
  arena.setAttribute("aria-live", "polite");
  board.setAttribute("aria-label", "앞에 놓인 카드");
  root.append(board, arena, panel);

  let game = null, room = null;
  let pick = {};       // 고르는 중인 {kind, claim, to}
  let busy = false;    // 보낸 행동의 답을 기다리는 중

  const nameOf = (i) => (i === room.seat ? "나" : room.players[i].name);
  const subject = (i) => (i === room.seat ? "내가" : withSubject(room.players[i].name));
  const front = (i) => (i === room.seat ? "내 앞" : `${room.players[i].name} 앞`);

  async function send(action) {
    if (busy) return;
    busy = true;
    drawPanel();
    if (!(await api.act(action))) { busy = false; drawPanel(); }
  }

  function drawBoard() {
    board.replaceChildren(...room.players.map((p, i) => {
      const cls = [game.turn === i && "turn", game.loser === i && "lost"].filter(Boolean).join(" ");
      return el("li", cls,
        el("div", "who", el("b", "", p.name), el("small", "", `${i === room.seat ? "나 · " : ""}손패 ${game.left[i]}장`)),
        el("div", "pile", ...game.table[i].map((n, k) => {
          const c = el("span", !n ? "none" : n >= game.limit - 1 ? "danger" : "", bug(k), n ? el("i", "", n) : null);
          c.setAttribute("role", "img");
          c.setAttribute("aria-label", `${NAMES[k]} ${n}장`);
          return c;
        })));
    }));
  }

  function drawArena() {
    const { phase, trail, last, turn } = game;
    arena.hidden = false;
    if (trail.length) {
      const lines = trail.map((t, i) => el("li", i === trail.length - 1 ? "now" : "",
        `${nameOf(t.from)} → ${nameOf(t.to)} `, el("q", "", said(t.claim))));
      const status = phase === "relay"
        ? (turn === room.seat ? "카드를 봤어요. 누구에게 넘길까요?" : `${subject(turn)} 카드를 보고 넘길 사람을 고르고 있어요.`)
        : (turn === room.seat ? "진짜일까요, 거짓말일까요?" : `${subject(turn)} 고민하고 있어요.`);
      arena.replaceChildren(
        el("div", "stage", game.card === null ? back() : el("div", "peeked", face(game.card), el("small", "", "본 사람만 보여요")),
          el("ol", "trail", ...lines)),
        el("p", "status", status));
      return;
    }
    const status = el("p", "status", game.over
      ? (game.loser === room.seat ? "아쉽게 졌어요." : room.seat === null ? `${subject(game.loser)} 졌어요.` : `이겼어요! ${subject(game.loser)} 졌어요.`)
      : turn === room.seat ? "내 차례예요. 내밀 카드를 골라 주세요." : `${subject(turn)} 카드를 고르고 있어요.`);
    if (!last) { arena.replaceChildren(status); return; }
    const why = !game.over ? null : el("p", "", game.reason === "set"
      ? `${NAMES[last.kind]} ${game.limit}장이 모였어요.` : "낼 카드가 다 떨어졌어요.");
    arena.replaceChildren(
      el("div", "stage", face(last.kind), el("div", "result",
        el("p", "", `${nameOf(last.from)}: `, el("q", "", said(last.claim))),
        el("p", "", `${nameOf(last.by)}: `, el("q", "", last.truth ? "진짜!" : "거짓말!")),
        el("b", last.right ? "right" : "wrong", last.right ? "맞혔어요" : "틀렸어요"),
        el("p", "", `카드는 ${front(last.taker)}으로`))),
      status, why ?? "");
  }

  // 종류 고르기. counts가 있으면 손패, 없으면 말할 이름.
  function choices(key, counts) {
    const box = el("div", "kinds");
    const active = counts ? game.phase === "offer" && game.turn === room.seat : true;
    NAMES.forEach((name, k) => {
      if (counts && !counts[k]) return;
      const b = button("", pick[key] === k ? "kind picked" : "kind", () => choose(key, k));
      b.append(bug(k), el("span", "", name), counts ? el("i", "", counts[k]) : "");
      b.disabled = !active || busy;
      b.setAttribute("aria-pressed", pick[key] === k);
      b.dataset.key = `${key}${k}`;
      box.append(b);
    });
    return box;
  }
  function choose(key, value) {
    pick[key] = value;
    drawPanel();
    panel.querySelector(`[data-key="${key}${value}"]`)?.focus({ preventScroll: true });
  }

  function drawPanel() {
    panel.replaceChildren();
    if (room.seat === null || game.over) return;
    const mine = game.turn === room.seat, { phase } = game;

    if (mine && phase === "respond") {
      const yes = button("진짜예요", "primary", () => send({ type: "guess", truth: true }));
      const no = button("거짓말이에요", "primary lie", () => send({ type: "guess", truth: false }));
      const row = el("div", "answers", yes, no);
      if (game.canPeek) row.append(button("몰래 보고 넘기기", "plain", () => send({ type: "peek" })));
      row.querySelectorAll("button").forEach((b) => (b.disabled = busy));
      panel.append(row);
      if (game.canPeek) panel.append(el("small", "soft", "카드를 보면 맞힐 수 없고, 꼭 다른 사람에게 넘겨야 해요."));
    }

    const counts = NAMES.map((_, k) => game.hand.filter((x) => x === k).length);
    const hand = el("div", "step", el("h3", "", mine && phase === "offer" ? "1. 내밀 카드" : "내 손패"), choices("kind", counts));
    if (!mine || phase === "respond") { panel.append(hand); return; }

    if (phase === "offer") panel.append(hand);
    panel.append(el("div", "step", el("h3", "", phase === "offer" ? "2. 뭐라고 말할까요?" : "뭐라고 말할까요?"), choices("claim")));
    if (game.targets.length === 1) pick.to = game.targets[0];
    else {
      panel.append(el("div", "step", el("h3", "", phase === "offer" ? "3. 누구에게?" : "누구에게?"),
        el("div", "people", ...game.targets.map((i) => {
          const b = button(room.players[i].name, pick.to === i ? "plain picked" : "plain", () => choose("to", i));
          b.dataset.key = `to${i}`;
          b.disabled = busy;
          b.setAttribute("aria-pressed", pick.to === i);
          return b;
        }))));
    }
    const missing = phase === "offer" && pick.kind == null ? "내밀 카드를 골라 주세요"
      : pick.claim == null ? "말할 이름을 골라 주세요" : pick.to == null ? "받을 사람을 골라 주세요" : "";
    const go = button(missing || `${nameOf(pick.to)}에게 "${said(pick.claim)}"`, "primary go", () =>
      send({ type: "offer", to: pick.to, claim: pick.claim, ...(phase === "offer" ? { kind: pick.kind } : {}) }));
    go.disabled = !!missing || busy;
    panel.append(go);
    if (phase === "offer" && !missing) panel.append(el("small", "soft", pick.kind === pick.claim ? "진짜로 말하고 있어요." : "거짓말이에요. 표정 관리!"));
  }

  return {
    update(view, nextRoom) {
      const revealed = game && view.last && view.last.no !== game.last?.no;
      const stage = (g) => `${g.phase}/${g.turn}/${g.last?.no}/${g.trail.length}`;
      if (!game || stage(game) !== stage(view)) pick = {};
      game = view;
      room = nextRoom;
      kinds = view.kinds;
      busy = false;
      drawBoard();
      drawArena();
      drawPanel();
      arena.classList.toggle("reveal", !!revealed);
      // 뒤집힌 카드를 모두가 볼 틈을 준다. 다음에 낼 사람은 바로 고르기 시작할 수 있다.
      return revealed && view.turn !== room.seat ? 2500 : 0;
    },
  };
}
