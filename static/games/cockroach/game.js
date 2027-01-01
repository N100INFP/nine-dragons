import { el, button } from "/static/ui.js";
import { fly, shake, pop, burst, sfx, buzz, calm } from "/static/fx.js";
import { NAMES, said, bug, face, back, flipper, cell, peelable, grab } from "./cards.js";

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
  <li>카드는 끌어서 사람에게 밀어 주거나, 카드와 사람을 차례로 눌러요. 세게 밀면 모두의 화면에서 탁! 하고 나가요. 승패와는 상관없는 기 싸움이에요.</li>
  <li><b>같은 종류 4장</b>이 앞에 모이거나, 내 차례에 낼 카드가 없으면 져요. 진 사람은 한 명, 나머지는 모두 이겨요.</li>
  <li>둘이 할 때는 10장을 빼고 시작하고, 넘기기는 없고, <b>5장</b>이 모이면 져요.</li>
</ul>`;

export function mount(root, api) {
  const board = el("ul", "board"), arena = el("section", "arena"), panel = el("section", "panel");
  arena.setAttribute("aria-live", "polite");
  board.setAttribute("aria-label", "앞에 놓인 카드");
  root.append(board, arena, panel);

  let game = null, room = null;
  let pick = {};       // 고르는 중인 {kind, to, claim, force}
  let letGo = null;    // 들고 있는 카드를 놓게 하는 함수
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

  // 지금 내가 사람을 고를 수 있는지
  const aiming = () => room.seat !== null && game.turn === room.seat && game.targets.length > 0 && pick.to == null && !busy;

  function drawBoard() {
    const step = game.trail.at(-1);
    board.classList.toggle("many", room.players.length > 4);
    board.replaceChildren(...room.players.map((p, i) => {
      const worst = game.table[i].findIndex((n) => n >= game.limit - 1);
      const mark = game.over ? "" : step?.to === i && game.phase === "respond" ? "받았어요" : game.seen.includes(i) ? "봤어요" : "";
      const small = mark || (worst >= 0 && !game.over ? `${NAMES[worst]} 1장 더면 끝!` : `${i === room.seat ? "나 · " : p.bot ? `${p.bot}단계 · ` : "손패 "}${game.left[i]}장`);
      const row = el("li", "", el("div", "who", el("b", "", p.name), el("small", mark ? "mark" : worst >= 0 ? "alarm" : "", small)),
        el("div", "pile", ...game.table[i].map((n, k) => cell(k, n, game.limit))));
      row.dataset.seat = i;
      row.classList.toggle("turn", game.turn === i);
      row.classList.toggle("lost", game.loser === i);
      row.classList.toggle("me", room.seat === i);
      if (pick.to === i && game.targets.length > 1) row.classList.add("chosen");
      if (aiming() && game.targets.includes(i)) {
        row.classList.add("target");
        if (pick.kind != null || game.phase === "relay") {
          row.classList.add("call");
          row.tabIndex = 0;
          row.setAttribute("role", "button");
          row.onclick = () => aim(i);
          row.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); aim(i); } };
        }
      }
      return row;
    }));
  }
  function aim(seat, force = 1) {
    pick.to = seat;
    pick.force = force;
    sfx("pick");
    redraw();
  }
  function redraw() {
    drawBoard();
    drawArena();
    drawPanel();
  }

  // 말풍선. 무엇이라고 말했는지 그림까지 보여 준다.
  const bubble = (who, k) => el("div", "bubble", el("small", "", who), el("div", `line k${k}`, bug(k), el("q", "", said(k))));

  const handle = (node) => grab(node, {
    scope: root,
    start: () => { node.show?.(false); pick.kind = node.kind ?? pick.kind; board.classList.add("aiming"); },
    zoneAt: (x, y) => document.elementFromPoint(x, y)?.closest?.(".game-cockroach .target") ?? null,
    over: (zone) => board.querySelectorAll("li").forEach((li) => li.classList.toggle("over", li === zone)),
    drop: (zone, force, rect) => {
      aim(+zone.dataset.seat, force);
      const card = arena.querySelector(".peel .card");
      if (card) fly(back(), rect, card, { ms: 220, arc: 0, lift: 1, hide: arena.querySelector(".peel"), scope: root }).then(() => sfx(force === 2 ? "slam" : "place", .5));
    },
  });

  function drawArena() {
    const { phase, trail, last, turn } = game, mine = turn === room.seat && !game.over;
    const chosen = mine && phase !== "respond" && pick.to != null && (phase === "relay" || pick.kind != null);
    if (chosen && phase === "offer") {
      // 내밀 카드를 정하고 뭐라고 말할지 고르는 중. 나에게만 보인다.
      arena.replaceChildren(el("div", "scene", peelable(pick.kind),
        el("div", "bubble", el("small", "", `나 → ${nameOf(pick.to)}`), pick.claim == null ? el("div", "line empty", "이건…") : el("div", `line k${pick.claim}`, bug(pick.claim), el("q", "", said(pick.claim))))));
      return;
    }
    if (trail.length) {
      const now = trail.at(-1), past = trail.slice(0, -1);
      const shown = game.card === null ? back() : peelable(game.card, () => root.classList.add("peeked"));
      if (mine && phase === "relay" && pick.to == null && !busy) letGo = handle(shown);
      const talk = chosen
        ? el("div", "bubble", el("small", "", `나 → ${nameOf(pick.to)}`), pick.claim == null ? el("div", "line empty", "이건…") : el("div", `line k${pick.claim}`, bug(pick.claim), el("q", "", said(pick.claim))))
        : bubble(`${nameOf(now.from)} → ${nameOf(now.to)}`, now.claim);
      if (chosen) past.push(now);
      const status = phase === "relay"
        ? (mine ? (chosen ? "" : "누구에게 넘길까요? 카드를 끌어다 주세요.") : `${subject(turn)} 카드를 몰래 보고 있어요.`)
        : mine ? "진짜일까요, 거짓말일까요?" : `${subject(turn)} 고민하고 있어요.`;
      arena.replaceChildren(
        past.length ? el("ol", "trail", ...past.map((t) => el("li", "", `${nameOf(t.from)}: `, el("q", "", NAMES[t.claim])))) : "",
        el("div", "scene", shown, talk), status ? el("p", "status", status) : "");
      return;
    }
    const status = el("p", "status", game.over
      ? (game.loser === room.seat ? "아쉽게 졌어요." : room.seat === null ? `${subject(game.loser)} 졌어요.` : `살아남았어요! ${subject(game.loser)} 졌어요.`)
      : mine ? "누구를 속여 볼까요?" : `${subject(turn)} 카드를 고르고 있어요.`);
    if (!last) { arena.replaceChildren(status); return; }
    const why = !game.over ? null : el("p", "", game.reason === "set"
      ? `${NAMES[last.kind]} ${game.limit}장이 모였어요.` : "낼 카드가 다 떨어졌어요.");
    arena.replaceChildren(el("div", "scene", face(last.kind), verdict(last)), status, why ?? "");
  }
  // 네 가지 결말: 거짓말이 들켰나, 속았나, 믿어서 맞았나, 괜히 의심했나
  const ending = (last) => (last.right ? (last.truth ? "진짜였어요!" : "거짓말 들통!") : last.truth ? "속았어요!" : "진짜였는데!");
  function verdict(last, open = true) {
    return el("div", "result",
      el("p", "", `${nameOf(last.from)}: `, el("q", "", said(last.claim))),
      el("p", "", `${nameOf(last.by)}: `, el("q", "", last.truth ? "진짜!" : "거짓말!")),
      el("b", !open ? "hush" : last.right ? "right" : "wrong", !open ? "과연…" : ending(last)),
      el("p", open ? "" : "hush", `카드는 ${front(last.taker)}으로`));
  }

  /* 연출 */
  let scene = 0;  // 화면이 닫히면 남은 연출을 멈춘다
  const wait = (ms) => {
    const mine = scene;
    return new Promise((go) => setTimeout(() => { if (mine === scene) go(); }, ms));
  };
  const rowOf = (i) => board.children[i];
  const center = () => arena.querySelector(".peel .card, .scene > .card");
  // 카드가 내민 사람에게서 가운데로 미끄러져 온다. 세기에 따라 빠르기와 울림이 다르다.
  async function playOffer(step) {
    const card = center(), talk = arena.querySelector(".bubble"), { force } = step;
    talk.style.visibility = "hidden";
    if (step.from !== room.seat) {  // 내 카드는 이미 내가 가운데로 밀어 두었다
      sfx(force ? "whoosh" : "card");
      await Promise.race([
        fly(back(), rowOf(step.from).querySelector(".who"), card,
          { ms: [700, 480, 280][force], arc: [10, 40, 90][force], spin: [0, 360, 720][force], hide: arena.querySelector(".peel") ?? card, scope: root }),
        wait(800)]);
    }
    sfx(["card", "place", "slam"][force], .8);
    if (force === 2) { buzz(40); shake(root, .5); }
    talk.style.visibility = "";
    talk.classList.add("say");
    // 나에게 온 카드만 한 번 더 짚어 준다
    if (step.to === room.seat) { pop(card, 1.12); buzz(25); }
  }
  // 누군가 몰래 본다: 카드가 그 사람에게 갔다가 돌아온다. 무엇을 봤는지는 본 사람만 안다.
  async function playPeek(seat) {
    const card = center(), who = rowOf(seat).querySelector(".who");
    const hide = arena.querySelector(".peel") ?? card;
    hide.style.visibility = "hidden";
    sfx("flip");
    await Promise.race([fly(back(), card, who, { ms: 320, arc: 0, scope: root }), wait(450)]);
    pop(who.querySelector("small"), 1.3);
    await wait(200);
    await Promise.race([fly(back(), who, card, { ms: 320, arc: 0, scope: root }), wait(450)]);
    hide.style.visibility = "";
  }

  // 외친 답이 찍히고, 뜸을 들인 뒤 뒤집혀서, 진 사람 앞으로 날아간다.
  // 이번 한 장으로 판이 끝날 수 있는 순간에만 더 길게 뜸을 들인다.
  async function playReveal(last, { edge, alarm }) {
    const card = flipper(last.kind, false), stamp = el("div", `stamp ${last.truth ? "" : "lie"}`, last.truth ? "진짜!" : "거짓말!");
    const holder = el("div", "holder", card, stamp), result = verdict(last, false);
    arena.replaceChildren(el("div", "scene", holder, result), el("p", "status", `${nameOf(last.by)}: “${last.truth ? "진짜!" : "거짓말!"}”`));
    // 자리는 남겨 두어 화면이 위아래로 튀지 않게 한다.
    panel.querySelectorAll(".answers, .hint").forEach((x) => (x.style.visibility = "hidden"));
    sfx("slam");
    buzz(30);
    await wait(450);
    sfx("drum", edge ? 1 : .6);
    card.classList.add("tense");
    if (edge) root.classList.add("edge");
    await wait(edge ? 1500 : 850);
    root.classList.remove("edge");
    card.classList.remove("tense");
    stamp.remove();
    card.classList.add("up");
    sfx("flip");
    await wait(380);
    result.replaceWith(verdict(last));
    sfx(last.right ? "good" : "bad");
    burst(holder, last.right ? { count: 12 } : { count: 12, colors: ["#e2694f", "#ffa08a"] });
    if (last.taker === room.seat) { shake(root, .5); buzz([40, 60, 40]); }
    await wait(850);
    const cell = rowOf(last.taker).querySelectorAll(".pile span")[last.kind];
    sfx("whoosh");
    await Promise.race([fly(card.querySelector(".front .card"), card, cell, { ms: 450, hide: card, scope: root }), wait(600)]);
    card.style.visibility = "hidden";
    sfx("place");
    if (!alarm) return;
    // 한 장만 더 모이면 지는 순간은 모두에게 크게 알린다
    drawBoard();
    const row = rowOf(last.taker);
    row.classList.add("shock");
    shake(row, .7);
    sfx("bad");
    arena.querySelector(".status").replaceWith(el("p", "status warning", `${nameOf(last.taker)}: ${NAMES[last.kind]} ${game.limit - 1}장! 한 장 더면 끝이에요`));
    await wait(1100);
  }
  const REVEAL = 3000;

  // 진 사람 화면만이 아니라 모두의 화면에 모인 벌레가 기어 나온다.
  function swarm(kind) {
    if (calm()) return;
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

  const kindButton = (k, count, onclick) => {
    const b = button("", `kind k${k}`, onclick);
    b.append(bug(k), el("span", "", NAMES[k]), count ? el("i", "", count) : "");
    b.kind = k;
    return b;
  };

  function drawPanel() {
    panel.replaceChildren();
    if (room.seat === null || game.over) return;
    const mine = game.turn === room.seat, { phase } = game;
    const relay = phase === "relay", ready = mine && phase !== "respond" && pick.to != null && (relay || pick.kind != null);

    if (mine && phase === "respond") {
      const row = el("div", "answers",
        button("진짜예요", "primary", () => send({ type: "guess", truth: true })),
        button("거짓말이에요", "primary lie", () => send({ type: "guess", truth: false })));
      if (game.canPeek) row.append(button("몰래 보고 넘기기", "plain peek", () => send({ type: "peek" })));
      row.querySelectorAll("button").forEach((b) => (b.disabled = busy));
      panel.append(row);
    }

    if (ready) {
      const again = button("다시 고르기", "link", () => { pick = {}; redraw(); });
      const box = el("div", "kinds claims", ...NAMES.map((_, k) => {
        const b = kindButton(k, 0, () => { pick.claim = k; sfx("pick"); drawArena(); drawPanel(); panel.querySelectorAll(".claims .kind")[k].focus({ preventScroll: true }); });
        b.classList.toggle("picked", pick.claim === k);
        b.setAttribute("aria-pressed", pick.claim === k);
        b.disabled = busy;
        return b;
      }));
      const real = relay ? game.card : pick.kind;
      const go = button(pick.claim == null ? "뭐라고 말할지 골라 주세요" : `${nameOf(pick.to)}에게 “${said(pick.claim)}”`, "primary go", () =>
        send({ type: "offer", to: pick.to, claim: pick.claim, force: pick.force ?? 1, ...(relay ? {} : { kind: pick.kind }) }));
      go.disabled = pick.claim == null || busy;
      again.disabled = busy;
      panel.append(el("h3", "", "뭐라고 말할까요?", again), box,
        el("small", "hint soft", pick.claim == null ? `진짜는 ${NAMES[real]}예요. 거짓말해도 돼요.`.replace("전갈예요", "전갈이에요") : pick.claim === real ? "진짜로 말하는 거예요." : "거짓말이에요. 표정 관리!"), go);
      return;
    }

    const active = mine && phase === "offer";
    const title = !active ? "내 손패" : pick.kind != null ? "받을 사람을 위에서 눌러 주세요" : "카드를 끌어서 사람에게 밀어 주세요";
    const box = el("div", `kinds hand${active ? " live" : ""}`);
    NAMES.forEach((_, k) => {
      const n = game.hand.filter((x) => x === k).length;
      if (!n) return;
      const b = kindButton(k, n, () => {
        if (b.dataset.dragged) return;
        pick.kind = k;
        sfx("pick");
        if (game.targets.length === 1) pick.to = game.targets[0];
        redraw();
      });
      b.disabled = !active || busy;
      b.classList.toggle("picked", active && pick.kind === k);
      if (!b.disabled) {
        const stop = handle(b), before = letGo;
        letGo = () => { before?.(); stop(); };
      }
      box.append(b);
    });
    panel.append(el("h3", active ? "ask" : "", title), box);
  }

  return {
    update(view, nextRoom) {
      const before = game;
      const revealed = before && view.last && view.last.no !== before.last?.no;
      const step = view.trail.at(-1);
      const offered = before && step && (revealed || view.trail.length > before.trail.length);
      const stage = (g) => `${g.phase}/${g.turn}/${g.last?.no}/${g.trail.length}`;
      letGo?.();
      letGo = null;
      if (!before || stage(before) !== stage(view)) { pick = {}; root.classList.remove("peeked"); }
      game = view;
      room = nextRoom;
      busy = false;
      scene++;
      const peeked = before && !revealed && !offered && before.phase === "respond" && view.phase === "relay";
      const last = view.last, near = view.limit - 1;
      const edge = revealed && [last.from, last.by].some((i) => before.table[i][last.claim] >= near);
      const alarm = revealed && !view.over && view.table[last.taker][last.kind] === near;

      const settle = async () => {
        redraw();
        if (revealed && !alarm) pop(rowOf(last.taker).querySelectorAll(".pile span")[last.kind], 1.9);
        if (revealed && view.over) swarm(last.kind);
        if (offered) await playOffer(step);
        if (peeked) await playPeek(view.turn);
      };
      if (revealed) playReveal(last, { edge, alarm }).then(settle);
      else settle();
      return (revealed ? REVEAL + (edge ? 650 : 0) + (alarm ? 1100 : 0) : 0) + (offered ? 900 : 0) + (peeked ? 950 : 0) + (revealed && view.over ? 1500 : 0);
    },
    destroy() { scene++; letGo?.(); },
  };
}
