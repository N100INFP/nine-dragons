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
// 앞뒤가 있는 카드. up이면 앞면이 보인다.
const flipper = (k, up) => el("div", up ? "flipper up" : "flipper", el("div", "side", back()), el("div", "side front", face(k)));

// 누르고 있는 동안만 앞면이 들리는 카드. 옆 사람에게 들키지 않고 볼 수 있다.
function peelable(k) {
  const b = button("", "peel", null), card = flipper(k, false);
  b.append(card, el("small", "", "꾹 눌러 엿보기"));
  b.setAttribute("aria-label", `내가 본 카드: ${NAMES[k]}`);
  const show = (on) => () => card.classList.toggle("up", on);
  b.onpointerdown = show(true);
  b.onpointerup = b.onpointerleave = b.onpointercancel = b.onblur = b.onkeyup = show(false);
  b.onkeydown = (e) => { if (e.key === " " || e.key === "Enter") show(true)(); };
  b.oncontextmenu = (e) => e.preventDefault();
  return b;
}

// 소리와 진동
const fx = () => {};

const FORCES = ["살살", "툭", "세게"];
const calm = matchMedia("(prefers-reduced-motion: reduce)");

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
    if (trail.length) {
      const lines = trail.map((t, i) => el("li", i === trail.length - 1 ? "now" : "",
        `${nameOf(t.from)} → ${nameOf(t.to)} `, el("q", "", said(t.claim))));
      const status = phase === "relay"
        ? (turn === room.seat ? "카드를 봤어요. 누구에게 넘길까요?" : `${subject(turn)} 카드를 보고 넘길 사람을 고르고 있어요.`)
        : (turn === room.seat ? "진짜일까요, 거짓말일까요?" : `${subject(turn)} 고민하고 있어요.`);
      arena.replaceChildren(
        el("div", "stage", game.card === null ? back() : peelable(game.card), el("ol", "trail", ...lines)),
        el("p", "status", status));
      return;
    }
    const status = el("p", "status", game.over
      ? (game.loser === room.seat ? "아쉽게 졌어요." : room.seat === null ? `${subject(game.loser)} 졌어요.` : `이겼어요! ${subject(game.loser)} 졌어요.`)
      : turn === room.seat ? "내 차례예요. 내밀 카드를 골라 주세요." : `${subject(turn)} 카드를 고르고 있어요.`);
    if (!last) { arena.replaceChildren(status); return; }
    const why = !game.over ? null : el("p", "", game.reason === "set"
      ? `${NAMES[last.kind]} ${game.limit}장이 모였어요.` : "낼 카드가 다 떨어졌어요.");
    arena.replaceChildren(el("div", "stage", face(last.kind), verdict(last)), status, why ?? "");
  }
  function verdict(last, open = true) {
    return el("div", "result",
      el("p", "", `${nameOf(last.from)}: `, el("q", "", said(last.claim))),
      el("p", "", `${nameOf(last.by)}: `, el("q", "", last.truth ? "진짜!" : "거짓말!")),
      el("b", !open ? "hush" : last.right ? "right" : "wrong", !open ? "과연…" : last.right ? "맞혔어요!" : "틀렸어요!"),
      el("p", open ? "" : "hush", `카드는 ${front(last.taker)}으로`));
  }

  /* 연출 */
  let scene = 0;  // 화면이 닫히면 남은 연출을 멈춘다
  const wait = (ms) => {
    const mine = scene;
    return new Promise((go) => setTimeout(() => { if (mine === scene) go(); }, ms));
  };
  const rowOf = (i) => board.children[i];
  // node를 from 자리에서 to 자리로 날린다. 둘 다 화면 위의 요소다.
  function fly(node, from, to, { ms = 500, spin = 0, land = false } = {}) {
    if (calm.matches) return Promise.resolve();
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const ghost = el("div", "ghost", node);
    root.append(ghost);
    const w = ghost.offsetWidth, h = ghost.offsetHeight;
    const at = (r, scale, turn) => `translate(${r.left + r.width / 2 - w / 2}px, ${r.top + r.height / 2 - h / 2}px) rotate(${turn}deg) scale(${scale})`;
    const small = (r) => Math.min(1, r.width / w, r.height / h);
    const move = ghost.animate(
      [{ transform: at(a, small(a), 0) }, { transform: at(b, small(b), spin) }],
      { duration: ms, easing: land ? "cubic-bezier(.5,0,.9,.6)" : "cubic-bezier(.2,.8,.3,1)", fill: "forwards" });
    return move.finished.catch(() => {}).then(() => ghost.remove());
  }
  const shake = (node, px, ms = 350) => calm.matches || node.animate(
    [0, -1, 1, -.7, .7, -.3, 0].map((x) => ({ transform: `translate(${x * px}px, ${Math.abs(x) * px / 2}px)` })), { duration: ms });

  // 카드가 내민 사람에게서 가운데로 미끄러져 온다. 세기에 따라 빠르기와 울림이 다르다.
  async function playOffer(step) {
    const card = arena.querySelector(".peel, .card"), line = arena.querySelector(".now");
    const ms = [900, 550, 260][step.force];
    card.style.visibility = "hidden";
    line.style.visibility = "hidden";
    fx("slide", step.force);
    await Promise.race([fly(back(), rowOf(step.from), card, { ms, spin: [0, 360, 720][step.force] }), wait(ms + 100)]);
    card.style.visibility = "";
    fx("tap", step.force);
    if (step.force) shake(step.force === 2 ? root : arena, step.force === 2 ? 9 : 3);
    line.style.visibility = "";
    line.classList.add("say");
  }

  // 외친 답이 찍히고, 뜸을 들인 뒤 뒤집혀서, 진 사람 앞으로 날아간다.
  async function playReveal(last) {
    const card = flipper(last.kind, false), stamp = el("div", `stamp ${last.truth ? "" : "lie"}`, last.truth ? "진짜!" : "거짓말!");
    const holder = el("div", "holder", card, stamp), result = verdict(last, false);
    arena.replaceChildren(el("div", "stage", holder, result), el("p", "status", `${nameOf(last.by)}: “${last.truth ? "진짜!" : "거짓말!"}”`));
    panel.replaceChildren();
    fx("tap", 2);
    await wait(450);
    fx("drum");
    card.classList.add("tense");
    await wait(950);
    card.classList.remove("tense");
    stamp.remove();
    card.classList.add("up");
    await wait(380);
    result.replaceWith(verdict(last));
    fx(last.right ? "right" : "wrong");
    if (!last.right) shake(arena, 7);
    await wait(850);
    const cell = rowOf(last.taker).querySelectorAll(".pile span")[last.kind];
    card.style.visibility = "hidden";
    fx("slide", 1);
    await Promise.race([fly(face(last.kind), card, cell, { ms: 450, land: true }), wait(550)]);
    fx("tap", 1);
  }
  const REVEAL = 3200;

  // 진 사람 화면만이 아니라 모두의 화면에 모인 벌레가 기어 나온다.
  function swarm(kind) {
    if (calm.matches) return;
    const box = el("div", "swarm");
    for (let i = 0; i < 14; i++) {
      const b = bug(kind), y = Math.random() * innerHeight, right = i % 2, size = 34 + Math.random() * 40;
      b.style.width = `${size}px`;
      const path = [0, .25, .5, .75, 1].map((t) => {
        const x = -90 + t * (innerWidth + 180), wobble = Math.sin(t * 9 + i) * 40;
        return { transform: `translate(${right ? innerWidth - x : x}px, ${y + wobble}px) rotate(${(right ? -90 : 90) + Math.cos(t * 9 + i) * 25}deg)` };
      });
      box.append(b);
      b.animate(path, { duration: 1600 + Math.random() * 1400, delay: i * 90, fill: "both" });
    }
    root.append(box);
    setTimeout(() => box.remove(), 4400);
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
    const gauge = el("span", "gauge", el("i"));
    const go = button(missing || `${nameOf(pick.to)}에게 "${said(pick.claim)}"`, "primary go", () =>
      send({ type: "offer", to: pick.to, claim: pick.claim, force: forceAt(gauge), ...(phase === "offer" ? { kind: pick.kind } : {}) }));
    if (!missing) {
      go.append(gauge);
      go.setAttribute("aria-label", `${nameOf(pick.to)}에게 "${said(pick.claim)}" 하며 내밀기`);
    }
    go.disabled = !!missing || busy;
    panel.append(go);
    const real = phase === "offer" ? pick.kind : game.card;
    if (!missing) panel.append(el("small", "soft", `${real === pick.claim ? "진짜로 말하는 거예요." : "거짓말이에요. 표정 관리!"} 막대가 멈춘 곳의 세기로 카드가 나가요.`));
  }

  // 막대의 지금 위치로 세기를 정한다: 왼쪽부터 살살, 툭, 세게.
  function forceAt(gauge) {
    const bar = gauge.getBoundingClientRect(), pin = gauge.firstChild.getBoundingClientRect();
    const t = (pin.left + pin.width / 2 - bar.left) / bar.width;
    return Math.max(0, Math.min(FORCES.length - 1, Math.floor(t * FORCES.length)));
  }

  return {
    update(view, nextRoom) {
      const before = game;
      const revealed = before && view.last && view.last.no !== before.last?.no;
      const step = view.trail.at(-1);
      const offered = before && step && (revealed || view.trail.length > before.trail.length);
      const stage = (g) => `${g.phase}/${g.turn}/${g.last?.no}/${g.trail.length}`;
      if (!before || stage(before) !== stage(view)) pick = {};
      game = view;
      room = nextRoom;
      kinds = view.kinds;
      busy = false;
      scene++;

      const settle = async () => {
        drawBoard();
        drawArena();
        drawPanel();
        if (revealed) rowOf(view.last.taker).querySelectorAll(".pile span")[view.last.kind].classList.add("landed");
        if (revealed && view.over) swarm(view.last.kind);
        if (!before) root.classList.add("dealt");
        else root.classList.remove("dealt");
        if (offered) await playOffer(step);
        if (before && !view.over && view.turn === room.seat && before.turn !== view.turn) fx("turn");
      };
      if (revealed) playReveal(view.last).then(settle);
      else settle();
      return (revealed ? REVEAL : 0) + (offered ? 1000 : 0);
    },
    destroy() { scene++; },
  };
}
