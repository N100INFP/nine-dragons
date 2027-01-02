import { el, button } from "/static/ui.js";
import { fly, shake, pop, burst, wave, sfx, buzz, calm } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import { face, back, suit, label } from "/static/games/_cards/cards.js";
import { draggable, forceOf } from "/static/games/_cards/drag.js";

export const rules = `<ul>
  <li>손패를 <b>먼저 다 내면</b> 이겨요. 둘이면 7장, 셋부터는 5장으로 시작해요.</li>
  <li>차례마다 가운데 카드와 <b>무늬나 숫자가 같은</b> 카드를 한 장 내요. 낼 수 없거나 내기 싫으면 한 장 먹어요.</li>
  <li><b>공격:</b> 2는 2장, A는 3장, 스페이드 A는 5장, 흑백 조커는 5장, 컬러 조커는 7장. 맞은 사람은 낼 수 있는 공격 카드 가운데 <b>같거나 더 센 것</b>(2, A, 조커 순서)으로 떠넘길 수 있고, 장수가 쌓여요. 못 막으면 다 먹고 차례가 끝나요.</li>
  <li><b>3:</b> 같은 무늬의 2 공격을 막아요. (대기방에서 끌 수 있어요)</li>
  <li><b>조커:</b> 흑백은 검은 무늬, 컬러는 빨간 무늬 위에 내요. 다음 사람도 그 색이면 아무 무늬나 낼 수 있어요.</li>
  <li><b>7:</b> 무늬를 바꿔요. <b>J:</b> 다음 사람을 건너뛰어요. <b>Q:</b> 방향이 바뀌어요. <b>K:</b> 한 번 더 내요. 둘이 할 때는 J와 Q도 한 번 더예요.</li>
  <li><b>원카드!</b> 누가 한 장 남으면 모두에게 단추가 떠요. 본인이 먼저 누르면 무사하고, 남이 먼저 누르면 한 장 먹어요. 외치지 않고는 마지막 카드를 낼 수 없어요.</li>
  <li>손패가 20장이 되면 파산해서 빠져요. 장수는 대기방에서 바꿀 수 있어요.</li>
  <li>카드를 눌러서 내거나, <b>가운데로 휙 던져서</b> 내요. 빠르게 던질수록 세게 꽂혀요. 먹을 때는 더미에서 한 장을 <b>내 손으로 끌어와요.</b></li>
</ul>`;

const ORDER = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
export const SUITS = { S: "스페이드", H: "하트", C: "클로버", D: "다이아몬드" };
export const rankOf = (c) => (c[0] === "X" ? "X" : c.slice(1));
export const DAMAGE = (c) => ({ X1: 5, X2: 7, SA: 5 })[c] ?? { A: 3, 2: 2 }[rankOf(c)] ?? 0;
const place = (c) => (c[0] === "X" ? 90 + +c[1] : "SHCD".indexOf(c[0]) * 20 + ORDER.indexOf(c.slice(1)));
const PER_ROW = 8;

export function mount(root, api) {
  const foes = el("ul", "foes"), table = el("section", "table"), status = el("p", "status"), panel = el("section", "panel");
  const ring = el("div", "ring", el("i"), el("i"), el("i"));
  const deck = button(null, "deck", (e) => { if (!e.detail) take(); }), pile = el("div", "pile"), side = el("div", "side"), calls = el("div", "calls"), note = el("div", "note");
  status.setAttribute("aria-live", "polite");
  table.append(ring, el("div", "middle", deck, pile, side), note, calls);
  root.append(foes, table, status, panel);

  let game = null, room = null, busy = false;
  let choosing = null;  // 무늬를 고르는 중인 7 {card, force, from}
  let thrown = null;    // 내가 던진 카드가 손을 떠난 자리 {card, from}
  let picked = null;    // 더미에서 끌어온 카드를 놓은 자리
  let scene = 0;
  draggable(deck, {
    can: () => mine() && !busy, ghost: back, scope: root,
    move: (dx, dy) => root.classList.toggle("taking", dy > 50),
    drop: ({ dy, tap, from }) => { if (tap || dy > 50) { picked = tap ? null : from; take(); } },
  });
  const wait = (ms) => { const mine = scene; return new Promise((go) => setTimeout(() => { if (mine === scene) go(); }, ms)); };
  const nameOf = (i) => (i === room.seat ? "나" : room.players[i].name);
  const mine = () => room.seat !== null && game.turn === room.seat;

  async function send(action) {
    if (busy) return false;
    busy = true;
    const ok = await api.act(action);
    if (!ok) { busy = false; thrown = picked = null; drawHand(); }  // 됐으면 새 상태가 올 때까지 또 내지 못하게 둔다
    return ok;
  }
  function take() {
    if (!mine()) return;
    choosing = null;
    sfx("tap");
    send({ type: "draw" });
  }
  function play(card, force, from) {
    if (busy) return;
    if (!mine()) { api.toast("아직 내 차례가 아니에요."); drawHand(); return; }
    if (!game.playable.includes(card)) {
      api.toast(game.stack ? "이 카드로는 공격을 막을 수 없어요." : "무늬나 숫자가 맞지 않아요.");
      drawHand();
      shake(panel.querySelector(`[data-card="${card}"]`) ?? panel, .3);
      return;
    }
    if (rankOf(card) === "7" && game.hand.length > 1) {
      choosing = { card, force, from };
      sfx("pick");
      drawHand();
      return;
    }
    thrown = { card, from };
    send({ type: "play", card, force, ...(rankOf(card) === "7" ? { suit: card[0] } : {}) });
  }

  /* 그리기 */
  function drawFoes() {
    foes.classList.toggle("tight", room.players.length !== 4 && room.players.length > 2);
    foes.style.setProperty("--cols", room.players.length <= 3 ? room.players.length : room.players.length === 4 ? 2 : 3);
    foes.replaceChildren(...room.players.map((p, i) => {
      const gone = game.out.includes(i), n = game.left[i];
      const fan = el("span", "fan", ...Array.from({ length: Math.min(n, 8) }, () => el("i")));
      const cls = [game.turn === i && "turn", game.turn === i && game.stack && "hit", gone && "gone", n === 1 && !gone && "one", i === room.seat && "me"].filter(Boolean).join(" ");
      return el("li", cls,
        el("div", "who", el("b", "", avatar(p), p.name), el("small", "", gone ? "파산" : i === room.seat ? "나" : p.bot ? `${p.bot}단계` : "")),
        el("div", "cards", fan, el("em", "", gone ? "" : `${n}장`)));
    }));
  }
  function drawTable() {
    ring.classList.toggle("back", game.dir < 0);
    deck.replaceChildren(back(), el("span", "", `${game.deck}장`));
    deck.disabled = !mine();
    deck.setAttribute("aria-label", `카드 더미 ${game.deck}장${mine() ? ", 눌러서 먹기" : ""}`);
    pile.replaceChildren(...game.pile.map((c, i) => {
      const e = face(c), no = game.played - game.pile.length + i;  // 쌓인 순서마다 늘 같은 각도로 흐트러진다
      e.style.setProperty("--turn", `${((no * 47) % 29) - 14}deg`);
      e.style.setProperty("--dx", `${((no * 31) % 13) - 6}px`);
      return e;
    }));
    const top = game.pile.at(-1), joker = top[0] === "X";
    const need = el("div", "need");
    if (joker) need.append(el("small", "", top === "X2" ? "빨간 무늬" : "검은 무늬"), el("span", "pair", ...(top === "X2" ? ["H", "D"] : ["S", "C"]).map(suit)));
    else need.append(el("small", "", game.suit === top[0] ? "지금 무늬" : "바뀐 무늬"), suit(game.suit));
    need.classList.toggle("changed", !joker && game.suit !== top[0]);
    side.replaceChildren(need);
    if (game.stack) {
      const fire = el("div", "fire", el("small", "", "공격"), el("b", "", `+${game.stack}`));
      fire.style.setProperty("--heat", Math.min(1, game.stack / 15));
      side.append(fire);
    }
  }
  function drawCalls() {
    const can = room.seat !== null && !game.out.includes(room.seat) && !game.over;
    const have = [...calls.children].map((b) => b.dataset.who).join();
    if (have === (can ? game.calls : []).join()) return;  // 누르는 순간 단추가 바뀌지 않게 한다
    calls.replaceChildren(...(can ? game.calls : []).map((who) => {
      const me = who === room.seat;
      const b = button(null, me ? "call me" : "call", null);
      b.append(el("b", "", "원카드!"), el("small", "", me ? "내가 한 장 남았어요" : `${room.players[who].name} 한 장! 먼저 외쳐요`));
      b.dataset.who = who;
      const shout = () => { if (b.disabled) return; b.disabled = true; sfx("slam", .3); api.act({ type: "call", seat: who }); };
      b.onpointerdown = shout;  // 빠르기를 겨루므로 손을 떼기 전에 보낸다
      b.onclick = shout;
      return b;
    }));
  }
  function drawStatus() {
    const { turn, stack, over } = game;
    status.className = ["status", mine() && "mine", stack && "hit"].filter(Boolean).join(" ");
    status.textContent = over ? "" : mine()
      ? stack ? (game.playable.length ? `${stack}장 공격! 막거나 떠넘기세요` : `${stack}장 공격! 막을 카드가 없어요`)
        : game.playable.length ? "내 차례예요" : "낼 카드가 없어요"
      : `${nameOf(turn)} 차례${stack ? ` · ${stack}장 공격을 받는 중` : ""}`;
  }
  function drawHand() {
    panel.replaceChildren();
    if (room.seat === null || !game.hand) return;
    if (game.out.includes(room.seat)) { panel.append(el("p", "soft center", "파산했어요. 남은 판을 구경해요.")); return; }
    if (choosing && (!mine() || !game.playable.includes(choosing.card))) choosing = null;
    if (choosing) {
      const { card, force, from } = choosing;
      panel.append(el("div", "suits",
        el("p", "", "어떤 무늬로 바꿀까요?"),
        ...Object.keys(SUITS).map((s) => {
          const n = game.hand.filter((c) => c !== card && c[0] === s).length;
          const b = button(null, "suit", () => { choosing = null; thrown = { card, from }; send({ type: "play", card, force, suit: s }); });
          b.append(suit(s), el("span", "", SUITS[s]), el("small", "", `내 손에 ${n}장`));
          return b;
        }),
        button("다른 카드 내기", "link", () => { choosing = null; drawHand(); })));
      return;
    }
    const cards = [...game.hand].sort((a, b) => place(a) - place(b));
    const rows = Math.max(1, Math.ceil(cards.length / PER_ROW)), per = Math.ceil(cards.length / rows);
    const hand = el("div", rows > 2 ? "hand many" : "hand");
    for (let r = 0; r < rows; r++) {
      const line = cards.slice(r * per, (r + 1) * per), row = el("div", "row", ...line.map(cardButton));
      row.style.setProperty("--n", Math.max(line.length, 2));
      hand.append(row);
    }
    panel.append(hand);
    if (!game.over) {
      const b = button(game.stack ? `${game.stack}장 먹기` : "한 장 먹기", mine() && !game.playable.length ? "primary glow" : "plain", take);
      b.disabled = !mine();
      panel.append(b);
    }
  }
  function cardButton(c) {
    const ok = game.playable.includes(c);
    const b = button(null, ["hcard", mine() && (ok ? "ok" : "no")].filter(Boolean).join(" "), null);
    b.append(face(c));
    b.dataset.card = c;
    b.setAttribute("aria-label", label(c) + (ok ? ", 낼 수 있음" : ""));
    if (game.over) { b.disabled = true; return b; }
    draggable(b, {
      can: () => !busy,
      move: (dx, dy) => pile.classList.toggle("aim", dy < -45 && ok),
      drop: ({ dy, speed, tap, from }) => {
        if (!tap && dy >= -45) return false;
        play(c, tap ? 1 : forceOf(speed), from);
        return !tap && ok;
      },
    });
    b.onclick = (e) => { if (!e.detail) play(c, 1, b.getBoundingClientRect()); };  // 자판으로 누를 때
    return b;
  }

  /* 연출 */
  const seatSpot = (i) => foes.children[i].querySelector(".fan i") ?? foes.children[i].querySelector(".who b");
  function say(text, cls = "") {
    const e = el("div", `shout ${cls}`, text);
    note.replaceChildren(e);
    setTimeout(() => e.remove(), 1100);
  }
  async function showPlay(ev, from) {
    const top = pile.lastElementChild, hit = DAMAGE(ev.card), { force } = ev;
    if (game.over) {  // 마지막 한 장은 천천히 떠올랐다가 꽂힌다
      sfx("whoosh");
      await Promise.race([fly(face(ev.card), from ?? seatSpot(ev.seat), top, { ms: 750, arc: 130, spin: 720, lift: 1.7, hide: top, scope: root }), wait(900)]);
      sfx("slam", 1);
      buzz(60);
      shake(table, .9);
      wave(top, { size: 3.6, ms: 900 });
      burst(top, { count: 26, spread: 150 });
      return;
    }
    sfx(force ? "whoosh" : "card");
    await Promise.race([fly(face(ev.card), from ?? seatSpot(ev.seat), top, { ms: [480, 340, 230][force], arc: [20, 40, 70][force], spin: [0, 180, 360][force], hide: top, scope: root }), wait(600)]);
    sfx(["card", "place", "slam"][force], .7);
    if (force === 2 || hit) { shake(table, hit ? Math.min(1, game.stack / 12) : .35); buzz(hit ? 45 : 20); }
    if (hit) {
      burst(top, { colors: ["#ff7a2e", "#ffd24a", "#e2442f"], count: 8 + hit * 2 });
      sfx("slam", Math.min(1, game.stack / 10));
      if (game.stack >= 7) wave(top, { color: "#ff7a2e", size: Math.min(3.6, 1.4 + game.stack * 0.1) });
      say(`+${hit}${game.stack > hit ? ` (모두 ${game.stack}장)` : ""}!`, "hot");
    } else if (ev.effect === "shield") { say("막았다!", "cool"); sfx("good"); burst(top, { colors: ["#8fd6ff", "#fff"] }); }
    else if (ev.effect === "reverse") { say("거꾸로!"); sfx("whoosh"); }
    else if (ev.effect === "skip") say(game.turn === ev.seat ? "한 번 더!" : `${nameOf(ev.skipped)} 건너뛰기!`);
    else if (ev.effect === "again") say("한 번 더!");
    else if (ev.effect === "suit") { say(`${SUITS[game.suit]}!`); pop(side.firstChild, 1.5); sfx("pick"); }
  }
  async function showDraw(seat, count, fresh, start) {
    const me = seat === room.seat, n = Math.min(count, 10), gap = Math.min(90, 600 / n);
    const spots = me ? fresh.map((c) => panel.querySelector(`[data-card="${c}"]`)).filter(Boolean) : [];
    spots.forEach((s) => (s.style.visibility = "hidden"));
    if (me && count > 2) buzz([30, 40, 30]);
    const jobs = Array.from({ length: n }, async (_, i) => {
      await wait(i * gap);
      sfx("card");
      const to = spots[i];
      await Promise.race([fly(to ? face(to.dataset.card) : back(), (i === 0 && start) || deck.firstChild, to?.firstChild ?? seatSpot(seat), { ms: 360, arc: 24, scope: root }), wait(480)]);
      if (to) to.style.visibility = "";
    });
    await Promise.all(jobs);
    spots.forEach((s) => (s.style.visibility = ""));
    if (!me) pop(foes.children[seat].querySelector(".cards em"), 1.4);
  }
  async function perform(events, from, fresh, grabbed) {
    for (const ev of events) {
      if (ev.type === "play") await showPlay(ev, from);
      else if (ev.type === "draw") {
        if (ev.hit) { say(`${nameOf(ev.seat)} ${ev.count}장 먹기!`, "hot"); sfx("bad"); shake(foes.children[ev.seat], .4); if (ev.seat === room.seat) shake(panel, .6); }
        await showDraw(ev.seat, ev.count, fresh, ev.seat === room.seat && grabbed);
      } else if (ev.type === "call") {
        const caught = ev.seat !== ev.who;
        say(caught ? `${nameOf(ev.seat)}: 원카드! ${nameOf(ev.who)} 한 장 먹기` : `${nameOf(ev.who)}: 원카드!`, caught ? "hot" : "cool");
        sfx(caught && ev.who === room.seat ? "bad" : "good");
        if (caught) await showDraw(ev.who, 1, fresh);
      } else if (ev.type === "bust") { sfx("slam", 1); shake(foes.children[ev.seat], .9); }  // 글은 guide.js의 news가 모두에게 크게 띄운다
      else if (ev.type === "shuffle") { sfx("flip"); shake(deck, .2); }
    }
  }
  const lengthOf = (events) => events.reduce((t, ev) => t + ({ play: 600, call: ev.seat !== ev.who ? 850 : 500, bust: 900, shuffle: 0 }[ev.type] ?? (ev.hit ? 1050 : 500)), 0);

  return {
    update(view, nextRoom) {
      const before = game;
      const fresh = before?.hand && view.hand ? view.hand.filter((c) => !before.hand.includes(c)) : [];
      const acted = before && view.no > before.no;
      let from = null;
      const last = view.events.find((e) => e.type === "play");
      if (acted && last?.seat === nextRoom.seat && nextRoom.seat !== null) {
        from = thrown?.card === last.card ? thrown.from : panel.querySelector(`[data-card="${last.card}"]`)?.getBoundingClientRect();
      }
      const grabbed = picked;
      if (acted) thrown = picked = null;
      game = view;
      room = nextRoom;
      busy = false;
      scene++;
      drawFoes();
      drawTable();
      drawStatus();
      drawCalls();
      drawHand();
      if (!acted) return 0;
      perform(view.events, from, fresh, grabbed);
      return calm() ? 300 : lengthOf(view.events) + (view.over ? 900 : 0);
    },
    destroy() { scene++; },
  };
}
