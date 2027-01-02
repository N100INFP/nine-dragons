import { el, button } from "/static/ui.js";
import { fly, shake, pop, burst, wave, sfx, buzz, wait, calm, flip } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import { CARDS, GUNS, KEEP, PEOPLE, ROLES, SUITS, TRIO, freshEvents, groupOf, lengthOf, rankOf } from "./cards.js";
import { badge, icon, portrait } from "./art.js";
import { aimAt, createDrag } from "./drag.js";

const list = (kinds) => kinds.map((k) => `<b>${CARDS[k][0]}</b>: ${CARDS[k][1]}`).join("<br>");
export const rules = `<ul>
  <li><b>정체</b>: 보안관만 공개하고 나머지는 숨겨요. 보안관과 부관은 무법자와 배신자를 모두, 무법자는 보안관을 쓰러뜨리면 이겨요. 배신자는 마지막까지 혼자 살아남아야 해요.</li>
  <li><b>내 차례</b>: 카드 두 장을 뽑고, 원하는 만큼 내고, 손패를 남은 생명 수만큼만 남기고 버려요. 탕!은 한 차례에 한 장이에요.</li>
  <li><b>거리</b>: 옆자리가 1이고, 한 칸 멀어질 때마다 1씩 늘어요. 쓰러진 사람은 세지 않아요. 기본 권총은 거리 1까지 닿아요.</li>
  <li><b>운 보기</b>: 덱 맨 위 한 장을 펼쳐 무늬를 봐요. 나무통과 감옥은 하트면 성공이에요.</li>
  <li><b>쓰러뜨리면</b>: 무법자를 쓰러뜨린 사람은 세 장을 뽑아요. 보안관이 부관을 쓰러뜨리면 보안관은 카드를 모두 버려요.</li>
  <li><b>셋이 할 때</b>: 정체를 모두 공개해요. 부관은 배신자를, 배신자는 무법자를, 무법자는 부관을 직접 쓰러뜨리면 이겨요. 내 목표를 남이 쓰러뜨렸다면 마지막까지 살아남으면 돼요. 누구를 쓰러뜨리든 세 장을 뽑아요.</li>
  <li><b>카드 내기</b>: 카드를 끌어다 상대나 가운데에 놓으면 돼요. 카드를 누른 뒤 단추로 낼 수도 있어요. 탕!을 상대 한가운데에 놓으면 "정조준!"이 나오지만 연출일 뿐, 맞고 안 맞고는 카드로만 정해져요.</li>
  <li><b>한 번 쓰는 카드</b><br>${list(["bang", "miss", "beer", "panic", "kick", "duel", "store", "wolves", "wagon", "safe", "gatling", "feast"])}</li>
  <li><b>앞에 놓는 카드</b> (같은 카드는 한 장씩, 총은 한 자루만)<br>${list(["barrel", "scope", "horse", "jail", "dynamite", "rapid", "long", "double", "rider", "sniper"])}</li>
</ul>`;
export const width = 1000;

// 이름 뒤의 조사. 한글로 끝나지 않으면 받침이 없는 것으로 본다.
function josa(word, withEnd, without) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code >= 0 && code < 11172 && code % 28 ? withEnd : without);
}
export function cardFace(c, tag = "div") {
  if (!c) return el("div", "card back");
  const e = el(tag, `card ${groupOf(c.kind)}`,
    el("span", c.suit === 1 || c.suit === 2 ? "suit red" : "suit", `${SUITS[c.suit]}${rankOf(c.rank)}`),
    GUNS[c.kind] ? el("span", "range", `거리 ${GUNS[c.kind]}`) : null,
    icon(c.kind), el("b", CARDS[c.kind][0].length > 5 ? "long" : "", CARDS[c.kind][0]));
  if (tag === "button") e.type = "button";
  return e;
}

export function mount(root, api) {
  const seats = el("ul", "posse"), street = el("section", "street"), me = el("section", "me");
  const hand = el("section", "hand"), panel = el("section", "panel"), log = el("ol"), fx = el("div", "fx");
  const history = el("details", "", el("summary", "", "지난 일 보기"), log);
  street.setAttribute("aria-live", "polite");
  hand.setAttribute("aria-label", "내 손패");
  fx.setAttribute("aria-hidden", "true");
  root.append(seats, street, me, hand, panel, history, fx);

  let game = null, room = null, busy = false, playing = false, scene = 0;
  let mode = null;    // null | "discard" | "herb": 손패를 여러 장 고르는 중
  let sel = {};       // {card, to}
  let picked = [];    // 여러 장 고르기, 또는 대답에 낼 카드
  let looking = null; // 살펴보는 자리
  let hp = [];        // 연출 중에 보이는 생명

  const my = () => room.seat;
  const nameOf = (i) => (i === my() ? "나" : room.players[i].name);
  const sub = (i) => (i === my() ? "내가" : josa(room.players[i].name, "이", "가"));
  const top = (i) => (i === my() ? "나는" : josa(room.players[i].name, "은", "는"));
  const seatOf = (i) => root.querySelector(`[data-seat="${i}"]`);

  async function send(action) {
    if (busy || playing) return;
    busy = true;
    drawPanel();
    if (!(await api.act(action))) { busy = false; drag.clear(); draw(); }
  }

  /* 그리기 */
  function bullets(i) {
    const p = game.players[i], box = el("span", "hp");
    for (let k = 0; k < p.max; k++) box.append(el("i", k < (hp[i] ?? p.hp) ? "" : "lost"));
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", `생명 ${p.hp}`);
    return box;
  }
  const gearOf = (p) => el("span", "gear", ...p.table.map((c) => { const i = icon(c.kind); i.dataset.card = c.id; return i; }));
  const classes = (i) => [game.turn === i && "now", game.players[i].role === "sheriff" && "star", game.players[i].alive && !game.over && game.players[i].hp === 1 && "weak", game.ask?.seat === i && "asked", !game.players[i].alive && "dead"].filter(Boolean).join(" ");

  function drawSeats() {
    const n = room.players.length, start = my() ?? -1;
    const order = Array.from({ length: n }, (_, k) => (start + 1 + k) % n).filter((i) => i !== my());
    root.style.setProperty("--cols", order.length === 2 || order.length === 4 ? 2 : 3);
    seats.style.setProperty("--wide", Math.min(order.length, 6));
    const able = targets();
    seats.replaceChildren(...order.map((i) => {
      const p = game.players[i], r = room.players[i];
      const b = button("", `seat ${classes(i)} ${able.includes(i) ? "aimable" : ""} ${sel.to === i ? "aimed" : ""}`, () => tapSeat(i));
      b.dataset.seat = i;
      b.append(el("span", "top", portrait(p.person), avatar(r), el("span", "names", el("b", "", r.name), el("small", "", PEOPLE[p.person][0]), bullets(i))),
        el("span", "facts", el("span", "", `손패 ${p.hand}`), el("span", "", p.alive ? (p.gap ? `거리 ${p.gap}` : `사거리 ${p.reach}`) : ROLES[p.role].name)), gearOf(p));
      if (p.role) b.append(badge(p.role));
      return el("li", "", b);
    }));
  }
  function drawMe() {
    me.hidden = hand.hidden = panel.hidden = my() === null;
    if (my() === null) return;
    const p = game.players[my()];
    me.getAnimations().forEach((a) => a.cancel());  // 쓰러지는 연출이 남긴 기울기
    me.className = `me ${classes(my())}`;
    me.dataset.seat = my();
    const face = portrait(p.person), [who, skill] = PEOPLE[p.person];
    const role = button("", "role", null), hidden = !(game.trio || game.over || !p.alive || p.role === "sheriff");
    const show = (on) => () => role.replaceChildren(...(on ? [badge(p.role), ROLES[p.role].name] : ["내 정체", el("b", "", "꾹 눌러 보기")]));
    show(!hidden)();
    role.setAttribute("aria-label", `내 정체: ${ROLES[p.role].name}`);
    if (hidden) {
      role.onpointerdown = show(true);
      role.onpointerup = role.onpointerleave = role.onpointercancel = role.onblur = role.onkeyup = show(false);
      role.onkeydown = (e) => { if (e.key === " " || e.key === "Enter") show(true)(); };
      role.oncontextmenu = (e) => e.preventDefault();
    } else role.onclick = () => api.toast(goal(p.role));
    me.replaceChildren(face, el("div", "mid", el("div", "facts", el("b", "", who), el("span", "", `사거리 ${p.reach}`)), bullets(my()), el("small", "", skill), p.table.length ? gearOf(p) : null), role);
  }
  const goal = (role) => (game.trio ? `목표: ${josa(TRIO[role], "을", "를")} 직접 쓰러뜨리세요.` : ROLES[role].goal);

  function status() {
    const { ask, turn } = game;
    if (game.over) {
      const won = room.winners.map((i) => room.players[i].name).join(", ");
      const roles = [...new Set(room.winners.map((i) => ROLES[game.players[i].role].name))].join("과 ");
      return `${roles}의 승리! (${won})`;
    }
    if (ask) {
      const mine = ask.seat === my(), by = ask.by == null ? "" : nameOf(ask.by);
      if (ask.kind === "dodge") return mine ? `${by}의 총알이 날아와요!` : `${sub(ask.seat)} 총알을 피할까요?`;
      if (ask.kind === "wolves") return mine ? "늑대가 달려들어요!" : `${sub(ask.seat)} 늑대와 마주쳤어요.`;
      if (ask.kind === "duel") return mine ? `${nameOf(ask.by === my() ? ask.to : ask.by)}와의 결투! 맞받아 쏠까요?` : `결투 중: ${nameOf(ask.seat)}의 차례예요.`;
      if (ask.kind === "save") return mine ? "쓰러지기 직전이에요!" : `${sub(ask.seat)} 비틀거리고 있어요.`;
      if (ask.kind === "store") return mine ? "한 장을 골라 가져가세요." : `${sub(ask.seat)} 고르고 있어요.`;
      return mine ? "어떻게 뽑을까요?" : `${sub(ask.seat)} 카드를 뽑고 있어요.`;
    }
    return turn === my() ? "내 차례예요!" : `${nameOf(turn)}의 차례예요.`;
  }
  function drawStreet() {
    const text = el("p", "say", status());
    const mine = game.ask?.seat === my();
    const shown = game.goods.length ? game.goods : mine && game.ask.cards?.length ? game.ask.cards : null;
    if (shown) {
      street.classList.remove("danger");
      const store = game.goods.length > 0;
      street.replaceChildren(el("div", "say", text, el("div", "goods", ...shown.map((c) => {
        const b = cardFace(c, "button");
        if (mine && store) b.dataset.drag = c.id;
        b.setAttribute("aria-label", `${CARDS[c.kind][0]}. ${CARDS[c.kind][1]}`);
        b.classList.toggle("chosen", sel.card === c.id);
        b.disabled = !mine;
        b.onclick = () => { sel = { card: c.id, good: c, store }; sfx("pick"); draw(); };
        return b;
      }))));
      return;
    }
    const trash = game.trash ? cardFace(game.trash) : el("div", "card none");
    trash.classList.add("trash");
    const deck = el("div", "card back deck"), { ask } = game;
    if (ask && ask.kind !== "draw") text.prepend(clash(ask));
    street.classList.toggle("danger", mine && ask.kind !== "draw");
    street.replaceChildren(el("div", "pile", deck, `덱 ${game.deck}`), text, el("div", "pile", trash, "버린 카드"));
  }

  // 누가 누구에게 무엇을 했는지 한눈에: 공격한 사람, 카드, 당한 사람
  function clash({ kind, seat, by, to }) {
    const rival = kind === "duel" && seat === by ? to : by;
    const one = (i, cls) => el("span", `who ${cls}`, portrait(game.players[i].person), el("small", "", nameOf(i)));
    return el("div", `clash ${kind}`, rival == null ? null : one(rival, "from"),
      el("span", "shot", icon(kind === "dodge" ? "bang" : kind === "save" ? (rival == null ? "dynamite" : "bang") : kind)), one(seat, "to"));
  }

  const asking = () => (game.ask?.seat === my() && my() !== null ? game.ask : null);
  const replying = () => ["dodge", "wolves", "duel", "save"].includes(asking()?.kind);
  function targets() {
    if (asking()?.kind === "draw" && !game.ask.cards.length && game.players[my()].person === "pocket")
      return game.players.flatMap((p, i) => (i !== my() && p.alive && p.hand ? [i] : []));
    if (!game.mine || mode || sel.card == null) return [];
    return game.hand.find((c) => c.id === sel.card)?.to ?? [];
  }
  function tapSeat(i) {
    if (targets().includes(i)) {
      if (asking()) { send({ type: "reply", source: i }); return; }
      sel.to = i;
      looking = null;
      sfx("tick", .6);
    } else { looking = looking === i ? null : i; sfx("tap"); }
    draw();
  }
  const canHerb = () => game.players[my()].person === "herb" && game.players[my()].alive && !game.over
    && game.players[my()].hp < game.players[my()].max && game.hand.length >= 2 && asking()?.kind !== "save";

  function tapCard(c) {
    looking = null;
    if (mode || replying()) {
      const limit = mode === "herb" ? 2 : mode ? game.extra : asking().kind === "save" && game.players[my()].person === "herb" ? 2 : asking().need ?? 1;
      if (replying() && !mode && !asking().usable.includes(c.id)) { sel = { card: c.id }; draw(); return; }
      picked = picked.includes(c.id) ? picked.filter((x) => x !== c.id) : [...picked, c.id].slice(-limit);
    } else sel = sel.card === c.id ? {} : { card: c.id, to: c.to?.length === 1 ? c.to[0] : undefined };
    sfx("pick");
    draw();
  }
  function drawHand() {
    hand.style.setProperty("--n", Math.max(2, game.hand.length));
    hand.replaceChildren(...game.hand.map((c) => {
      const b = cardFace(c, "button"), lit = picked.includes(c.id) || (!mode && !replying() && sel.card === c.id);
      b.dataset.hand = b.dataset.drag = c.id;
      b.classList.toggle("chosen", lit);
      b.classList.toggle("off", !mode && !lit && (replying() ? !asking().usable.includes(c.id) : game.mine && !c.ok));
      b.setAttribute("aria-pressed", lit);
      b.setAttribute("aria-label", `${CARDS[c.kind][0]} ${SUITS[c.suit]}${rankOf(c.rank)}`);
      b.onclick = () => tapCard(c);
      return b;
    }));
  }

  function drawPanel() {
    if (my() === null) return;
    const say = (t) => el("p", "", t), row = (...b) => { b.filter(Boolean).forEach((x) => (x.disabled ||= busy || playing)); return el("div", "row", ...b); };
    const off = (b, cond) => { b.disabled = cond; return b; };
    const ask = asking(), p = game.players[my()], out = [];
    const close = button("닫기", "plain", () => { looking = null; mode = null; sel = {}; picked = []; prepare(); draw(); });
    const herb = canHerb() && !mode ? button("두 장 버리고 회복", "plain", () => { mode = "herb"; picked = []; sel = {}; draw(); }) : null;

    if (looking !== null) {
      const q = game.players[looking], [who, skill] = PEOPLE[q.person];
      out.push(say(`${room.players[looking].name} · ${who}: ${skill}`));
      for (const c of q.table) out.push(say(`${CARDS[c.kind][0]}: ${CARDS[c.kind][1]}`));
      out.push(row(close));
    } else if (game.over) {
      out.push(say("모두의 정체가 공개됐어요."));
    } else if (!p.alive) {
      out.push(say(game.trio || p.role === "renegade" ? "쓰러졌어요. 남은 승부를 지켜봐요." : "쓰러졌어요. 우리 편이 이기면 나도 이겨요."));
    } else if (mode) {
      const need = mode === "herb" ? 2 : game.extra;
      out.push(say(`버릴 카드 ${need}장을 골라 주세요. (${picked.length}/${need})`),
        row(off(button(mode === "herb" ? "버리고 회복" : "버리고 차례 마치기", "primary", () => send({ type: mode === "herb" ? "herb" : "end", cards: picked })), picked.length !== need), close));
    } else if (ask && replying()) {
      const kinds = picked.map((id) => game.hand.find((c) => c.id === id)?.kind), need = ask.need ?? 1;
      const ready = ask.kind === "save" ? picked.length === 2 || (picked.length === 1 && kinds[0] === "beer") : picked.length === need;
      const words = { dodge: ["피하기!", "그냥 맞기"], wolves: ["쏴서 쫓기", "그냥 물리기"], duel: ["맞받아 쏘기!", "포기하기"], save: ["버티기!", "쓰러지기"] }[ask.kind];
      const hint = !ask.usable.length ? "낼 수 있는 카드가 없어요."
        : ask.kind === "dodge" && need > 1 ? `피하려면 ${need}장이 필요해요.`
          : ask.kind === "save" ? (p.person === "herb" ? "국밥 한 장이나 아무 카드 두 장으로 버틸 수 있어요." : "국밥을 먹으면 버틸 수 있어요.") : "낼 카드를 확인하고 눌러 주세요.";
      out.push(say(hint), row(ask.usable.length ? off(button(words[0], "primary fire", () => send({ type: "reply", cards: picked })), !ready) : null,
        button(words[1], "plain", () => send({ type: "reply", cards: [] })), herb));
    } else if (ask?.kind === "store" || (ask?.kind === "draw" && ask.cards.length)) {
      const store = ask.kind === "store";
      out.push(say(sel.good ? CARDS[sel.good.kind].join(": ") : store ? "가져갈 카드를 내 쪽으로 끌어 내리세요. 누르면 설명이 나와요." : "덱에 돌려놓을 한 장을 눌러 주세요. 나머지 두 장을 가져요."),
        row(off(button(store ? "이걸로 가져가기" : "이 카드 돌려놓기", "primary", () => send({ type: "reply", card: sel.card })), !sel.good)));
    } else if (ask) {
      const trash = p.person === "recycle";
      out.push(say(trash ? `첫 장을 버린 카드(${CARDS[game.trash.kind][0]})로 가져올까요?` : "위에서 손패를 가져올 사람을 누르거나, 덱에서 뽑으세요."),
        row(trash ? button(`${CARDS[game.trash.kind][0]} 가져오기`, "primary", () => send({ type: "reply", source: "trash" })) : null,
          button("덱에서 두 장 뽑기", trash ? "plain" : "primary", () => send({ type: "reply", source: "deck" }))));
    } else {
      const c = game.hand.find((x) => x.id === sel.card);
      if (c) out.push(say(CARDS[c.kind].join(": ")));
      if (c && game.mine && !c.ok) out.push(say(c.why));
      if (c?.ok) out.push(...playButtons(c, say, row));
      if (game.mine && !c) out.push(say("카드를 상대나 가운데로 끌어다 놓으세요. 누르면 설명이 나와요."));
      if (!game.mine && !c) out.push(say(game.trio || p.role === "sheriff" ? goal(p.role) : "다른 사람을 누르면 인물의 능력을 볼 수 있어요."));
      const end = game.mine && !c?.ok ? button(game.extra ? `차례 마치기 (${game.extra}장 버리기)` : "차례 마치기", c ? "plain" : "primary", () => {
        if (!game.extra) { send({ type: "end", cards: [] }); return; }
        mode = "discard"; picked = []; sel = {}; draw();
      }) : null;
      if (end || herb) out.push(row(end, herb));
    }
    panel.replaceChildren(...out);
  }
  function playButtons(c, say, row) {
    const go = (extra = {}) => send({ type: "play", card: c.id, ...(c.to ? { to: sel.to } : {}), ...extra });
    if (!c.to) return [row(button(KEEP.has(c.kind) ? "앞에 놓기" : "쓰기", "primary", () => go()))];
    if (sel.to == null) return [say("위에서 상대를 눌러 주세요.")];
    const who = nameOf(sel.to);
    if (c.kind === "bang" || c.kind === "miss") {
      return [row(button(`${who}에게 발사!`, "primary fire", () => go()))];
    }
    if (c.kind === "panic" || c.kind === "kick") {
      const t = game.players[sel.to];
      return [row(t.hand ? button(`손패 아무거나 (${t.hand}장)`, "primary", () => go()) : null,
        ...t.table.map((x) => button(CARDS[x.kind][0], "plain", () => go({ pick: x.id }))))];
    }
    return [row(button({ duel: `${who}에게 결투 신청`, jail: `${josa(who, "을", "를")} 가두기` }[c.kind], "primary", () => go()))];
  }
  /* 끌어다 내기 */
  const drag = createDrag(root, (node) => {
    if (busy || playing || my() === null) return null;
    const id = +node.dataset.drag;
    if (game.goods.length) return { zones: [me, hand], drop: () => send({ type: "reply", card: id }) };
    const c = game.hand.find((x) => x.id === id), again = () => { drag.clear(); draw(); };
    const choose = () => {
      const limit = mode === "discard" ? game.extra : mode === "herb" ? 2 : asking().need ?? 1;
      if (!picked.includes(id)) picked = [...picked, id].slice(-limit);
      return picked.length === limit;
    };
    if (mode) return say(street, "여기에 놓아 버리기", () => { choose(); again(); });
    if (replying()) {
      if (!asking().usable.includes(id)) { api.toast("지금은 낼 수 없는 카드예요."); return null; }
      if (asking().kind === "save" && c.kind !== "beer") return null;
      return say(street, { dodge: "여기에 던져 피하기", save: "먹고 버티기" }[asking().kind] ?? "여기에 내서 맞서기", () => {
        if (asking().kind === "save") picked = [id];
        if (asking().kind === "save" || choose()) send({ type: "reply", cards: picked }); else again();
      });
    }
    if (!game.mine) return null;
    if (!c.ok) { api.toast(c.why); return null; }
    sel = {};
    looking = null;
    if (!c.to) return say(street, KEEP.has(c.kind) ? "여기에 놓아 앞에 두기" : "여기에 놓아 쓰기", () => send({ type: "play", card: id }));
    return { zones: c.to.map(seatOf), drop: (zone, e) => {
      const to = +zone.dataset.seat, t = game.players[to];
      // 무엇을 가져올지 골라야 하면 아래 단추로 이어 간다
      if ((c.kind === "panic" || c.kind === "kick") && t.table.length) {
        if (t.hand || t.table.length > 1) { sel = { card: id, to }; again(); return; }
        send({ type: "play", card: id, to, pick: t.table[0].id });
        return;
      }
      send({ type: "play", card: id, to, aim: aimAt(zone, e) });
    } };
  });
  function say(zone, words, drop) { zone.dataset.drop = words; return { zones: [zone], drop }; }
  function tell(e) {
    const c = e.card ?? e.cards?.[0], card = c ? CARDS[c.kind][0] : "카드";
    const all = (e.cards ?? []).map((x) => (x ? CARDS[x.kind][0] : "카드")).join(", ");
    switch (e.type) {
      case "turn": return `— ${nameOf(e.seat)}의 차례 —`;
      case "play": return `${sub(e.seat)} ${e.to == null ? "" : `${nameOf(e.to)}에게 `}${card}${e.as_ === "bang" && c.kind === "miss" ? "(탕!으로)" : ""}`;
      case "draw": return e.source === "trash" ? `${sub(e.seat)} 버린 더미에서 ${card}` : `${sub(e.seat)} ${e.count}장 뽑음`;
      case "check": return `${nameOf(e.seat)}의 운 보기(${CARDS[e.why][0]}): ${e.cards.map((x) => SUITS[x.suit] + rankOf(x.rank)).join(" ")} ${e.ok ? "성공" : "실패"}`;
      case "dodge": return `${sub(e.seat)} 피함`;
      case "block": return `${sub(e.seat)} 탕!으로 막음`;
      case "hit": return `${nameOf(e.seat)} 생명 -${e.hits}`;
      case "heal": return e.seats.length ? `${e.seats.map(nameOf).join(", ")} 생명 +1` : "아무도 다치지 않아 그대로";
      case "steal": return `${sub(e.seat)} ${nameOf(e.source)}에게서 ${all} 가져감`;
      case "drop": return `${nameOf(e.seat)}의 ${card} 버려짐`;
      case "take": return `${sub(e.seat)} ${card} 고름`;
      case "pass": return `다이너마이트가 ${nameOf(e.to)}에게`;
      case "blast": return "다이너마이트 폭발!";
      case "skip": return `${top(e.seat)} 감옥에서 차례를 쉼`;
      case "die": return `${sub(e.seat)} 쓰러짐. 정체는 ${ROLES[e.role].name}`;
      case "discard": return `${sub(e.seat)} ${e.cards.length}장 버림`;
      case "shuffle": return "버린 카드를 섞어 새 덱으로";
      default: return "";
    }
  }
  function draw() {
    drawSeats(); drawStreet(); drawMe(); drawHand(); drawPanel();
    log.replaceChildren(...game.events.map(tell).filter(Boolean).reverse().map((t) => el("li", "", t)));
  }
  // 대답할 때 낼 카드를 미리 골라 둔다.
  function prepare() {
    if (!replying()) return;
    const { kind, usable, need } = asking();
    if (kind === "save") picked = game.hand.filter((c) => usable.includes(c.id) && c.kind === "beer" && game.players.filter((p) => p.alive).length > 2).slice(0, 1).map((c) => c.id);
    else picked = usable.slice(0, need ?? 1);
  }

  /* 연출 */
  const center = (x) => { const r = x.getBoundingClientRect(); return [r.left + r.width / 2, Math.max(60, Math.min(innerHeight - 40, r.top + r.height / 2))]; };
  function shout(i, text, ms = 650) {
    const at = seatOf(i);
    if (!at) return;
    const [x, y] = center(at), s = el("div", "shout", text);
    s.style.left = `${Math.max(70, Math.min(innerWidth - 70, x))}px`;
    s.style.top = `${y}px`;
    fx.append(s);
    s.animate([{ scale: .3, opacity: 0 }, { scale: 1.25, opacity: 1, offset: .25 }, { scale: 1, opacity: 1, offset: .75 }, { scale: 1, opacity: 0, translate: "0 -24px" }], { duration: ms, fill: "both" });
    setTimeout(() => s.remove(), ms);
  }
  function bullet(from, to, ms) {
    if (calm() || !from || !to) return;
    const [ax, ay] = center(from), [bx, by] = center(to), b = el("i", "bullet"), turn = Math.atan2(by - ay, bx - ax);
    fx.append(b);
    b.animate([ax, bx].map((x, k) => ({ transform: `translate(${x - 34}px, ${(k ? by : ay) - 2}px) rotate(${turn}rad)` })), { duration: ms, fill: "both" }).finished.catch(() => {}).then(() => b.remove());
  }
  function flash() {
    const f = el("div", "redflash");
    fx.append(f);
    f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: "both" });
    setTimeout(() => f.remove(), 500);
  }
  function setHp(i, value) {
    hp[i] = Math.max(0, value);
    seatOf(i)?.querySelector(".hp")?.replaceWith(bullets(i));
  }
  const spot = (sel_) => street.querySelector(sel_) ?? street;
  // 자리는 카드보다 크므로 가운데의 카드만 한 칸에서 칸으로 날린다.
  const slot = (x) => { const [cx, cy] = center(x); return { left: cx - 33, top: cy - 46, width: 66, height: 92 }; };
  const send1 = (c, from, to, options) => { if (from && to) fly(cardFace(c), slot(from), slot(to), { scope: root, ...options }); };

  // 남이 낸 카드: 누가 누구에게 무엇을 냈는지 가운데에서 읽을 틈을 준다
  async function reveal(e, at) {
    const big = cardFace(e.card), box = el("div", "shown", el("small", "", e.to == null ? nameOf(e.seat) : `${nameOf(e.seat)} → ${nameOf(e.to)}`), big);
    const [ax, ay] = center(at), [bx, by] = center(spot(".say"));
    fx.append(box);
    box.style.left = `${bx}px`;
    box.style.top = `${by}px`;
    box.animate([{ translate: `${ax - bx}px ${ay - by}px`, scale: .4, opacity: .4 }, { translate: "0 0", scale: 1, opacity: 1, offset: .4, easing: "ease-out" }, { translate: "0 0", scale: 1 }], { duration: 480, fill: "both" });
    await wait(480);
    box.remove();
  }

  async function act(e) {
    const at = e.seat == null ? null : seatOf(e.seat), mine = e.seat === my();
    switch (e.type) {
      case "turn":
        seats.querySelectorAll(".now").forEach((x) => x.classList.remove("now"));
        me.classList.remove("now");
        at?.classList.add("now");
        break;
      case "look": sfx("flip"); break;
      case "shuffle": sfx("flip"); pop(spot(".deck")); break;
      case "draw":
        sfx("card");
        e.cards.forEach((c, k) => send1(c, spot(e.source === "trash" ? ".trash" : ".deck"), at, { ms: 300, delay: k * 50 }));
        break;
      case "play": {
        const source = (mine && hand.querySelector(`[data-hand="${e.card.id}"]`)) || at, goal_ = e.to != null ? seatOf(e.to) : spot(".trash");
        if (source !== at) source.style.visibility = "hidden";
        if (!mine) { sfx("card"); await reveal(e, at); }
        if (e.as_ === "bang") {
          at?.animate([{ transform: "none" }, { transform: `scale(${1.04 + e.aim * .03})` }, { transform: "none" }], 200);
          await wait(mine ? 120 : 40);
          sfx("slam", .6 + e.aim * .2);
          buzz(30);
          shout(e.seat, e.aim === 2 ? "정조준! 탕!" : e.aim ? "탕!" : "타… 탕!", 520);
          if (at) burst(at, { colors: ["#ffd257", "#e2502f", "#fff"], count: 9 + e.aim * 5, spread: 50 + e.aim * 25 });
          bullet(at, goal_, 330 - e.aim * 70);
        } else if (e.as_ === "gatling") {
          shout(e.seat, "두두두두!", 640);
          const all = game.players.flatMap((p, i) => (p.alive && i !== e.seat ? [seatOf(i)] : []));
          for (let k = 0; k < 6; k++) { sfx("slam", .3); bullet(at, all[k % all.length], 200); await wait(80); }
        } else {
          if (mine) shout(e.seat, CARDS[e.card.kind][0]);
          sfx(KEEP.has(e.card.kind) ? "place" : "whoosh", .6);
          if (e.as_ === "duel" || e.as_ === "wolves") sfx("drum", .4);
          send1(e.card, mine ? source : spot(".say"), KEEP.has(e.card.kind) && e.to == null ? at : goal_, { ms: 380, spin: e.to != null ? 360 : 0 });
          if (e.as_ === "jail") { await wait(370); sfx("slam", .8); if (goal_) shake(goal_, .5); }
          if (e.as_ === "kick") { await wait(360); if (goal_) shake(goal_, .7); }
        }
        break;
      }
      case "check": {
        const cards = e.cards.map(() => el("div", "card back")), word = el("em", "", "…");
        const want = e.why === "dynamite" ? "♠ 2~9가 아니어야 해요" : "♥가 나와야 해요";
        const box = el("div", "luck", el("span", "", `${nameOf(e.seat)} · ${CARDS[e.why][0]}`), el("div", "", ...cards), el("small", "", want), word);
        fx.append(box);
        sfx("drum", .35);
        cards.forEach((c) => c.animate([{ rotate: "-2deg" }, { rotate: "2deg" }], { duration: 90, iterations: 6, direction: "alternate" }));
        await wait(560);
        sfx("flip");
        cards.forEach((c, k) => flip(c, () => { const f = cardFace(e.cards[k]); c.replaceWith(f); return f; }, 240));
        await wait(270);
        word.textContent = e.ok ? "성공!" : "실패!";
        word.className = e.ok ? "ok" : "no";
        pop(word);
        sfx(e.ok ? "good" : "bad");
        await wait(600);
        box.remove();
        break;
      }
      case "dodge":
        sfx("whoosh");
        shout(e.seat, "휙!");
        at?.animate([{ transform: "none" }, { transform: "translateX(-22px) rotate(-7deg)" }, { transform: "translateX(14px) rotate(4deg)" }, { transform: "none" }], { duration: 480, easing: "ease-out" });
        e.cards.forEach((c) => send1(c, at, spot(".trash"), { ms: 380 }));
        break;
      case "block": {
        sfx("slam", .6);
        shout(e.seat, "탕!", 450);
        if (at) burst(at, { colors: ["#ffd257", "#fff"], count: 8, spread: 50 });
        if (e.to != null) bullet(at, seatOf(e.to), 250);
        break;
      }
      case "blast":
        sfx("drum", .25);
        await wait(300);
        sfx("slam", 1);
        buzz([80, 40, 120]);
        shout(e.seat, "콰앙!", 600);
        if (at) burst(at, { colors: ["#ff6a2b", "#ffd257", "#3a2114"], count: 34, spread: 190, size: 13 });
        shake(seats, 1); shake(street, 1);
        break;
      case "hit":
        setHp(e.seat, hp[e.seat] - e.hits);
        sfx("bad");
        shout(e.seat, `-${e.hits}`);
        if (at) { shake(at, .9); wave(at, { color: "#ff4a2a", size: 1.35, ms: 500 }); burst(at, { colors: ["#d9a23d", "#d8200a", "#7a0f05"], count: 12, spread: 70 }); }
        if (mine) { flash(); buzz([60, 30, 60]); }
        break;
      case "heal":
        sfx("good");
        e.seats.forEach((s) => { setHp(s, hp[s] + 1); shout(s, "+1", 440); });
        break;
      case "steal": {
        const from = seatOf(e.source);
        sfx("whoosh");
        e.cards.forEach((c, k) => send1(c, from, at, { ms: 420, arc: 60, delay: Math.min(k, 5) * 30 }));
        break;
      }
      case "drop": case "discard":
        sfx("card");
        e.cards.slice(0, 6).forEach((c, k) => send1(c, at, spot(".trash"), { ms: 340, spin: 180, delay: k * 10 }));
        break;
      case "take": sfx("card"); send1(e.cards[0], street, at, { ms: 380 }); break;
      case "pass": sfx("whoosh"); send1(e.cards[0], at, seatOf(e.to), { ms: 600, arc: 90, spin: 360 }); shout(e.to, "이크!", 650); break;
      case "skip": sfx("lose"); shout(e.seat, "쉬어 갑니다"); break;
      case "die": {
        sfx("drum", .35);
        at?.animate([{ transform: "none", filter: "none" }, { transform: "rotate(-9deg) translateY(10px)", filter: "grayscale(1) brightness(.6)" }], { duration: 500, easing: "ease-in", fill: "forwards" });
        await wait(500);
        const box = el("div", "stamp", `${sub(e.seat)} 쓰러졌어요`, badge(e.role), ROLES[e.role].name);
        fx.append(box);
        box.animate([{ scale: 2.4, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 200, easing: "ease-in" });
        sfx("slam", 1);
        buzz(60);
        shake(seats, .5);
        await wait(1150);
        box.remove();
        break;
      }
    }
  }

  return {
    update(view, nextRoom) {
      const last = game?.events.at(-1)?.no ?? 0, before = game, fresh = freshEvents(before, view);
      const moved = !before || view.events.at(-1)?.no !== last;
      const mine = ++scene;
      room = nextRoom;
      busy = false;
      fx.replaceChildren();
      drag.clear();

      const settle = () => {
        playing = false;
        game = view;
        hp = view.players.map((p) => p.hp);
        if (moved) {
          sel = {}; picked = []; mode = null;
          if (looking !== null && asking()) looking = null;
          prepare();
        }
        draw();
        if (moved && before && asking() && asking().kind !== "store") { sfx("tick", 1); buzz(40); }
      };
      if (!fresh.length) { settle(); return 0; }
      playing = true;
      drawPanel();
      const time = fresh.reduce((n, e) => n + lengthOf(e, my()), 0);
      (async () => {
        for (const e of fresh) {
          const end = wait(lengthOf(e, my()));
          act(e).catch(console.error);
          await end;
          if (mine !== scene) return;
        }
        settle();
      })();
      return time;
    },
    destroy() { scene++; drag.destroy(); },
  };
}
