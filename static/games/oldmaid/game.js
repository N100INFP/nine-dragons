import { el, button } from "/static/ui.js";
import { fly, flip, shake, pop, burst, wave, sfx, buzz, calm } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import { face, back, label } from "/static/games/_cards/cards.js";

export const rules = `<ul>
  <li>조커 한 장을 넣은 53장을 모두 나눠 가져요. <b>숫자가 같은 두 장</b>은 시작하자마자 저절로 버려요.</li>
  <li>차례가 되면 바로 앞 차례인 사람의 손에서 <b>보지 않고 한 장</b>을 뽑아요. 짝이 맞으면 버리고, 아니면 손에 넣어요.</li>
  <li>손패를 다 턴 사람은 빠져나가요. <b>끝까지 조커를 들고 있는 사람이 도둑</b>, 진 사람이에요.</li>
  <li><b>뽑을 때:</b> 카드를 한 번 누르면 짚기만 해요. 상대에게도 내 손가락이 보이니 표정을 살펴보세요. 마음을 정하면 그 카드를 <b>아래로 쑥 당겨서</b> 뽑아요. 한 번 더 눌러도 돼요.</li>
  <li><b>뽑힐 때:</b> 내 카드를 누르면 그 카드가 슬쩍 올라와 상대에게도 보여요. 조커를 뽑게 꾀어 보세요.</li>
  <li><b>섞기:</b> 새로 뽑은 카드는 맨 끝에 들어가요. 조커를 받았다면 상대가 자리를 기억하기 전에 섞어 두세요.</li>
  <li>단계가 높은 NPC일수록 카드를 들어 꾀는 버릇을 잘 읽어요.</li>
</ul>`;

const JOKER = "X2";
const withSubject = (name) => {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  return name + (code >= 0 && code < 11172 && code % 28 ? "이" : "가");
};

export function mount(root, api) {
  const foes = el("ul", "foes"), arena = el("section", "arena"), status = el("p", "status"), fan = el("div", "fanbox"), tray = el("div", "tray"), tools = el("div", "tools"), panel = el("section", "panel");
  status.setAttribute("aria-live", "polite");
  arena.append(status, fan, el("div", "foot", tray, tools));
  root.append(foes, arena, panel);

  let game = null, room = null;
  let point = null;      // 내가 짚은 자리. 서버의 답보다 먼저 보인다
  let fanKey = "", handKey = "";
  let playing = false;   // 뽑은 카드를 보여 주는 중
  let drawing = false;   // 뽑기를 보내고 기다리는 중
  let scene = 0;
  const wait = (ms) => { const mine = scene; return new Promise((go) => setTimeout(() => { if (mine === scene) go(); }, ms)); };
  const me = (i) => room.seat !== null && i === room.seat;
  const nameOf = (i) => (me(i) ? "나" : room.players[i].name);
  const subject = (i) => (me(i) ? "내가" : withSubject(room.players[i].name));

  // 손가락을 미끄러뜨리는 동안에는 마지막 자리만 보낸다.
  let sending = false, queued = null;
  async function tellPoint(i) {
    queued = i;
    if (sending) return;
    sending = true;
    while (queued !== null && me(game.turn)) {
      const at = queued;
      queued = null;
      if (at !== game.point) await api.act({ type: "point", i: at, deal: game.deal[game.target] });
      await new Promise((go) => setTimeout(go, 160));
    }
    sending = false;
  }
  function aim(i) {
    if (i === point) return;
    point = i;
    sfx("tick", i / Math.max(1, game.left[game.target] - 1));
    buzz(8);
    mark();
    tellPoint(i);
  }
  async function pull() {
    if (point === null || drawing || !me(game.turn)) return;
    drawing = true;
    queued = null;
    sfx("whoosh");
    if (!(await api.act({ type: "draw", i: point, deal: game.deal[game.target] }))) { drawing = false; point = null; fanKey = ""; drawFan(); mark(); }
  }

  /* 그리기 */
  function drawFoes() {
    const n = room.players.length;
    foes.style.setProperty("--cols", n <= 3 ? n : n === 4 ? 2 : 3);
    foes.replaceChildren(...room.players.map((p, i) => {
      const order = game.safe.indexOf(i), out = order >= 0;
      const state = game.thief === i ? "도둑!" : out ? `${order + 1}등 탈출` : i === game.turn ? "뽑는 중" : i === game.target ? "뽑힐 차례" : "";
      const cls = [i === game.turn && "turn", i === game.target && "target", out && "gone", game.thief === i && "thief"].filter(Boolean).join(" ");
      return el("li", cls,
        el("div", "who", el("b", "", avatar(p), p.name), el("small", "", me(i) ? "나" : p.bot ? `${p.bot}단계` : "")),
        el("div", "cards", el("span", "fan", ...Array.from({ length: Math.min(8, game.left[i]) }, () => el("i"))), el("em", "", out ? "" : `${game.left[i]}장`), el("small", "", state)));
    }));
  }
  function rowsOf(cards, make, most) {
    const rows = Math.max(1, Math.ceil(cards.length / most)), per = Math.ceil(cards.length / rows), box = el("div", "hand");
    for (let r = 0; r < rows; r++) {
      const row = el("div", "row", ...cards.slice(r * per, (r + 1) * per).map((c, k) => make(c, r * per + k)));
      row.style.setProperty("--n", Math.max(2, Math.min(per, cards.length - r * per)));
      box.append(row);
    }
    return box;
  }
  // 지금 뽑히는 사람의 손. 내 손이면 앞면으로 보인다.
  function drawFan() {
    const { target, turn } = game;
    if (game.over) { fan.replaceChildren(); fanKey = ""; return; }
    const key = `${target}/${turn}/${game.deal[target]}/${game.no}`;
    if (key === fanKey) return;
    fanKey = key;
    point = null;
    const own = me(target), cards = own ? game.hand : Array(game.left[target]).fill(null);
    const box = rowsOf(cards, (c, i) => {
      const b = button(null, "pick", null);
      b.append(c ? face(c) : back());
      b.dataset.i = i;
      b.disabled = !own && !me(turn);
      b.setAttribute("aria-label", c ? `${label(c)}, 눌러서 들어 올리기` : `${i + 1}번째 카드`);
      if (own) b.onclick = () => { sfx("pick"); api.act({ type: "raise", i: game.raised === i ? null : i }); };
      else b.onclick = (e) => { if (!e.detail) tapped(i); };
      return b;
    }, 7);
    if (me(turn)) {
      // 옆으로 미끄러뜨리면 짚은 카드가 바뀌고, 아래로 당기면 그 카드가 손가락을 따라 나온다.
      let armed = null, start = null, held = null;
      const at = (e) => { const i = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".pick")?.dataset.i; return i === undefined || !box.isConnected ? null : +i; };
      box.classList.add("mine");
      box.onpointerdown = (e) => {
        if (e.button || drawing) return;
        const i = at(e);
        if (i === null) return;
        armed = i === point ? i : null;
        start = { x: e.clientX, y: e.clientY };
        aim(i);
        try { box.setPointerCapture(e.pointerId); } catch {}
      };
      box.onpointermove = (e) => {
        if (!start) return;
        const dx = e.clientX - start.x, dy = e.clientY - start.y;
        if (!held && dy > 18 && dy > Math.abs(dx)) { held = box.querySelector(`[data-i="${point}"]`); held?.classList.add("held"); sfx("card"); }
        if (held) { held.style.transform = `translate(${dx}px,${dy}px) rotate(${Math.max(-12, Math.min(12, dx / 8))}deg)`; held.classList.toggle("out", dy > 60); return; }
        const i = at(e);
        if (i !== null && i !== point) { armed = null; start = { x: e.clientX, y: e.clientY }; aim(i); }
      };
      const end = (cancelled) => (e) => {
        if (!start) return;
        const far = held && e.clientY - start.y > 60, tap = !held && armed !== null && at(e) === armed;
        if (!cancelled && (far || tap)) pull();
        if (held && !(far && !cancelled)) { held.style.transform = ""; held.classList.remove("held", "out"); }
        start = held = armed = null;
      };
      box.onpointerup = end(false);
      box.onpointercancel = end(true);
    }
    fan.replaceChildren(box);
  }
  function tapped(i) { if (point === i) pull(); else aim(i); }
  // 짚은 카드와 들린 카드는 다시 그리지 않고 표시만 바꿔 부드럽게 움직인다.
  function mark() {
    const shown = me(game.turn) ? point : game.point;
    fan.querySelectorAll(".pick").forEach((b) => {
      const i = +b.dataset.i;
      b.classList.toggle("raised", i === game.raised);
      b.classList.toggle("aimed", i === shown);
      const finger = b.querySelector(".finger");
      if (i === shown && !finger) b.append(el("span", "finger", "👆"));
      if (i !== shown) finger?.remove();
    });
    tools.replaceChildren();
    if (game.over || playing || room.seat === null) return;
    if (me(game.turn)) {
      const b = button(point === null ? "카드를 짚어 보세요" : "이 카드 뽑기", "primary", pull);
      b.disabled = point === null || drawing;
      tools.append(b);
    } else if (me(game.target)) tools.append(mixer("섞기"));
  }
  function mixer(text) {
    return button(text, "plain", () => { sfx("flip"); api.act({ type: "shuffle" }); });
  }
  function drawStatus() {
    const { turn, target } = game;
    if (game.over) return;
    const many = game.point !== null;
    status.className = me(turn) || me(target) ? "status hot" : "status";
    status.textContent = me(turn) ? `${nameOf(target)}의 카드를 짚고 아래로 당겨 뽑아요`
      : me(target) ? (many ? `${subject(turn)} 카드를 짚었어요… 표정 관리!` : `${subject(turn)} 내 카드를 뽑아요. 눌러서 꾀어 보세요`)
      : `${subject(turn)} ${nameOf(target)}의 카드를 ${many ? "짚어 보고 있어요" : "고르고 있어요"}`;
  }
  function drawPanel() {
    const key = JSON.stringify([game.hand, game.target === room.seat, game.over]);
    if (key === handKey) return;
    handKey = key;
    panel.replaceChildren();
    if (room.seat === null || game.over || me(game.target)) return;
    if (!game.hand.length) { panel.append(el("p", "soft center", "손을 다 털었어요! 이제 도둑이 누가 될지 구경해요.")); return; }
    panel.append(el("div", "mine-head", el("span", "soft", "내 손패"), mixer("섞기")),
      rowsOf(game.hand, (c) => { const e = el("div", c === JOKER ? "pick thief" : "pick", face(c)); e.dataset.card = c; return e; }, 10));
    // 조커 이야기는 소리 없이 내 화면에만 적는다. 옆에 앉은 사람이 소리로 눈치채면 안 된다.
    if (game.hand.includes(JOKER)) panel.append(el("p", "secret", "도둑이 내 손에 있어요. 뽑힐 차례에 꾀어서 넘기세요."));
  }
  function drawTray() {
    const n = game.pairs.reduce((a, b) => a + b, 0);
    const shown = game.last?.pair ?? game.firstPairs?.flat(2).slice(-2) ?? null;
    tray.replaceChildren(...(shown && !game.over ? [el("span", "pair", ...shown.map(face))] : []), el("small", "soft", `버린 짝 ${n}쌍`));
  }
  function drawEnd() {
    const t = game.thief, jail = el("div", "jail", face(JOKER), ...Array.from({ length: 5 }, () => el("i")));
    status.className = "status hot";
    status.textContent = me(t) ? "내가 도둑이었어요!" : `도둑은 바로 ${room.players[t].name}!`;
    fan.replaceChildren(jail);
    tools.replaceChildren();
    return jail;
  }

  /* 연출 */
  const seatSpot = (i) => foes.children[i].querySelector(".fan i") ?? foes.children[i].querySelector(".who b");
  async function showDraw(last, from) {
    const { seat, card, pair } = last, mineToo = me(seat);
    const holder = el("div", "show", mineToo ? back() : card && me(last.from) ? face(card) : back());
    fan.replaceChildren(holder);
    tools.replaceChildren();
    status.className = "status hot";
    status.textContent = `${subject(seat)} ${nameOf(last.from)}의 카드를 뽑았어요`;
    sfx("card");
    await Promise.race([fly(holder.firstChild, from ?? seatSpot(last.from), holder, { ms: 380, hide: holder, scope: root }), wait(500)]);
    if (mineToo) {
      sfx("drum", .3);
      holder.classList.add("tense");
      await wait(480);
      holder.classList.remove("tense");
      sfx("flip");
      await Promise.race([flip(holder, () => holder.replaceChildren(face(card)), 300), wait(400)]);
    }
    if (pair) {
      holder.replaceChildren(...pair.map(face));
      holder.classList.add("two");
      status.textContent = `짝이 맞았어요! ${pair[0].slice(1)} 두 장`;
      sfx("good");
      burst(holder, { count: 12 });
      await wait(520);
      sfx("whoosh");
      await Promise.race([fly(holder, holder, tray, { ms: 300, hide: holder, scope: root }), wait(400)]);
      holder.style.visibility = "hidden";
      return;
    }
    // 조커가 오갔다는 것은 두 사람의 화면에만 보인다. 소리, 진동, 걸리는 시간은 다른 카드와 똑같이 둔다.
    sfx("place", .2);
    if (card === JOKER && mineToo) {
      holder.classList.add("joker");
      arena.classList.add("cursed");
      status.textContent = "으악, 도둑이 들어왔어요!";
      wave(holder, { color: "#e2442f", size: 2.6 });
      burst(holder, { colors: ["#c8283a", "#2f7d6b", "#e8b23e"], count: 20 });
    } else if (card === JOKER && me(last.from)) {
      holder.classList.add("freed");
      status.textContent = "휴, 도둑이 나갔어요! 모르는 척하세요";
      wave(holder, { color: "#8fe0a0", size: 2.2 });
    } else if (mineToo) status.textContent = "짝이 없어서 손에 넣어요";
    await wait(mineToo ? 750 : 420);
    arena.classList.remove("cursed");
    const spot = seatSpot(seat);
    await Promise.race([fly(holder.firstChild, holder, spot, { ms: 300, hide: holder, scope: root }), wait(400)]);
    holder.style.visibility = "hidden";
  }
  function lengthOf(last) {
    let t = 500;
    if (me(last.seat)) t += 880;
    return t + (last.pair ? 950 : me(last.seat) ? 1150 : 820);
  }

  function settle(before) {
    playing = drawing = false;
    drawFoes();
    drawFan();
    drawStatus();
    mark();
    drawPanel();
    drawTray();
    arena.classList.toggle("hunted", !game.over && me(game.target));
    if (game.over) {
      const jail = drawEnd();
      if (before) {
        sfx("slam", 1);
        jail.classList.add("drop");
        shake(root, .5);
      }
    } else if (before && before.turn !== game.turn) {
      for (const s of game.last?.safe ?? []) { pop(foes.children[s], 1.15); burst(foes.children[s], { count: 16 }); sfx("good"); }
    }
  }

  return {
    update(view, nextRoom) {
      const before = game, drew = before && view.last && view.last.no !== before.last?.no;
      const from = drew && view.last.no === (before.last?.no ?? 0) + 1 ? fan.querySelector(`[data-i="${view.last.i}"]`)?.getBoundingClientRect() : null;
      game = view;
      room = nextRoom;
      scene++;
      if (!drew) {
        const mixed = before && !view.over && before.target === view.target && before.deal[view.target] !== view.deal[view.target];
        if (before && view.raised !== before.raised && view.raised !== null) sfx("card");
        if (before && !me(view.turn) && view.point !== before.point && view.point !== null) { sfx("tick", .4); if (me(view.target)) buzz(12); }
        settle(before);
        if (mixed) {
          sfx("flip");
          fan.querySelectorAll(".pick").forEach((b, i) => !calm() && b.animate([{ transform: `translateX(${(i % 2 ? -1 : 1) * (30 + i * 6)}px) rotate(${i % 2 ? 8 : -8}deg)` }, { transform: "none" }], { duration: 320, easing: "ease-out" }));
          if (me(view.turn)) api.toast(`${subject(view.target)} 카드를 섞었어요.`);
        }
        return 0;
      }
      playing = true;
      const hold = calm() ? 700 : lengthOf(view.last);
      showDraw(view.last, from);
      const mine = scene;
      setTimeout(() => { if (mine === scene) settle(before); }, hold);
      return hold + (view.over ? 1300 : 30);
    },
    destroy() { scene++; },
  };
}
