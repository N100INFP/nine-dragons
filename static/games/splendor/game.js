// 용궁 보물전 화면. 상태가 올 때마다 전체를 다시 그린다.
import { button } from "/static/ui.js";
import { buzz, calm, pop, sfx } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import { gem, treasure } from "./art.js";
import { createDrag } from "./drag.js";
import { createMotion } from "./motion.js";

export const GOODS = ["jade", "amber", "pearl", "coral", "amethyst"];
const ALL = [...GOODS, "orb"];
export const LABEL = { jade: "비취", amber: "호박", pearl: "진주", coral: "산호", amethyst: "자수정", orb: "여의주" };
export const SHELF = ["장신구", "진귀품", "왕실 보물"];
const FACE = {
  "거북 재상": "🐢", "문어 학사": "🐙", "고래 장군": "🐋", "상어 무사": "🦈", "복어 대감": "🐡",
  "소라 악사": "🐚", "꽃게 수문장": "🦀", "물범 상인": "🦭", "은어 공주": "🐟", "새우 시종": "🦐",
};
let picked = [], giving = [], detail = null, turnKey = "", last = null;
let motion = null, drag = null, popped = null;

function h(tag, cls, ...kids) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...kids.filter((k) => k != null && k !== false));
  return e;
}
function btn(cls, onclick, ...kids) {
  const b = button("", cls, onclick);
  b.append(...kids.filter(Boolean));
  return b;
}
export function art(cls, html) {
  const i = h("i", cls);
  i.innerHTML = html;
  return i;
}
export const icon = (good) => art(`t-ico ${good}`, gem(good));
function amount(good, n, cls = "") {
  const s = h("span", `t-amt ${good} ${cls}`, icon(good), h("b", "", String(n)));
  s.setAttribute("aria-label", `${LABEL[good]} ${n}`);
  s.setAttribute("role", "img");
  return s;
}
const costs = (o) => ALL.filter((g) => o[g]).map((g) => amount(g, o[g]));
const redraw = () => render(last.root, last.view, last.ctx);

async function send(move) {
  // 성공하면 새 상태가 오면서 고른 것이 비워진다. 거절되면 그대로 두어 다시 고를 수 있다.
  if (await last.ctx.send(move)) { detail = null; redraw(); }
}

function canPick(v, g) {
  if (!v.supply[g]) return false;
  if (!picked.length) return true;
  if (picked.length === 1 && picked[0] === g) return v.supply[g] >= 4;
  return picked.length < 3 && !picked.includes(g) && new Set(picked).size === picked.length;
}
// 고른 보석을 다시 누르면 하나 더 담고, 더 담을 수 없으면 뺀다.
function tap(v, g) {
  if (canPick(v, g)) { picked.push(g); popped = g; buzz(8); sfx("pick"); }
  else if (picked.includes(g)) picked = picked.filter((x) => x !== g);
  redraw();
  popped = null;
}

// me를 주면 이미 낼 수 있는 몫에는 표시를 달아, 무엇이 모자란지 바로 보이게 한다.
export function card(c, { ready = false, me = null } = {}) {
  if (!c) return h("div", "t-card gone");
  const price = GOODS.filter((g) => c.cost[g]).map((g) => {
    const done = me && me.goods[g] + me.discount[g] >= c.cost[g];
    return amount(g, c.cost[g], done ? "done" : "");
  });
  const b = btn(`t-card ${c.good} tier${c.tier}${ready ? " ready" : ""}`, () => { detail = c; redraw(); },
    h("span", "t-top", h("b", "t-pt", c.points ? String(c.points) : ""), icon(c.good)),
    art("t-art", treasure(c.tier, c.item)), h("span", "t-name", c.name), h("span", "t-cost", ...price));
  b.setAttribute("aria-label", `${c.name}, ${c.points}점, ${LABEL[c.good]} 1개 할인${ready ? ", 지금 얻을 수 있음" : ""}`);
  b.dataset.card = c.id;
  return b;
}

function guests(v, mine, me) {
  return h("section", "t-guests", ...v.guests.map((g) => {
    const pick = mine && v.choosing.includes(g.name);
    const make = (...kids) => (pick
      ? btn("t-guest pick", () => send({ type: "guest", guest: g.name }), ...kids) : h("div", "t-guest", ...kids));
    const needs = GOODS.filter((x) => g.needs[x]).map((x) =>
      amount(x, g.needs[x], me && me.discount[x] >= g.needs[x] ? "done" : ""));
    const e = make(h("span", "t-face", FACE[g.name] ?? "🐠"), h("b", "t-pt", String(g.points)),
      h("span", "t-name", g.name), h("span", "t-cost", ...needs));
    e.dataset.guest = g.name;
    return e;
  }));
}

function shelves(v, mine, me) {
  const box = h("section", "t-shelves");
  for (const t of [2, 1, 0]) {
    const deck = btn(`t-deck tier${t}`, () => { detail = { deck: t }; redraw(); },
      h("b", "", SHELF[t]), h("small", "", `${v.decks[t]}장`));
    deck.disabled = !v.decks[t];
    deck.dataset.deck = t;
    box.append(h("div", "t-row", deck,
      ...v.shelves[t].map((c) => card(c, { me, ready: mine && c && v.prices[c.id] }))));
  }
  return box;
}

function pantry(v, mine) {
  const box = h("section", "t-pantry");
  for (const g of ALL) {
    const n = picked.filter((x) => x === g).length;
    const b = btn(`t-pile ${g}${n ? " on" : ""}${popped === g ? " pop" : ""}`, () => tap(v, g), icon(g),
      h("b", "", String(v.supply[g] - n)), h("small", "", LABEL[g]), n > 0 && h("em", "", `+${n}`));
    b.dataset.pile = g;
    b.disabled = !mine || g === "orb" || v.returning > 0 || v.choosing.length > 0 || (!canPick(v, g) && !n);
    box.append(b);
  }
  return box;
}

function player(v, s, ctx) {
  const p = v.players[s], me = s === ctx.seat;
  const tags = [];
  if (ctx.online && !ctx.online[s]) tags.push("연결 끊김");
  if (p.guests.length) tags.push(`손님 ${p.guests.length}`);
  tags.push(`보물 ${p.menus.length}`);
  if (!me) tags.push(`찜 ${p.kept.length}`);
  const row = h("div", "t-goods", ...ALL.map((g) => {
    const have = p.goods[g], off = p.discount[g] ?? 0;
    const kids = [icon(g), h("b", "", String(have)), off > 0 && h("em", "", `+${off}`)];
    const n = giving.filter((x) => x === g).length;
    const e = me && v.returning && v.turn === s
      ? btn(`t-have ${g}${n ? " on" : ""}`, () => {
        if (giving.length < v.returning && n < have) giving.push(g);
        else giving = giving.filter((x) => x !== g);
        redraw();
      }, ...kids, n > 0 && h("small", "", `-${n}`))
      : h("span", `t-have ${g}${have || off ? "" : " none"}`, ...kids);
    e.setAttribute("aria-label", `${LABEL[g]} ${have}개, 할인 ${off}`);
    e.dataset.have = g;
    return e;
  }));
  const box = h("section", `t-player${me ? " me" : ""}${v.turn === s ? " turn" : ""}`,
    h("header", "", h("b", "t-who", avatar(ctx.faces?.[s]), ctx.names[s] + (me ? " (나)" : "")),
      h("small", "", tags.join(" · ")), h("strong", "", String(p.points), h("small", "", `/${v.goal}점`))), row);
  box.dataset.seat = s;
  return box;
}

function kept(v, ctx) {
  const mine = v.players[ctx.seat]?.kept ?? [];
  return mine.length > 0 && h("section", "t-kept", h("small", "", "내가 찜한 보물"),
    h("div", "t-row", ...mine.map((c) => card(c, { me: v.players[ctx.seat], ready: v.prices[c.id] }))));
}

function said(e, ctx) {
  const who = ctx.names[e.seat];
  if (e.type === "gather") return `${who}: ${e.goods.map((g) => LABEL[g]).join(", ")} 가져옴`;
  if (e.type === "keep") return `${who}: ${e.card ?? `${SHELF[e.tier]} 더미에서 한 장`} 찜`;
  if (e.type === "open") return `${who}: ${e.card} 얻음`;
  if (e.type === "return") return `${who}: ${e.goods.map((g) => LABEL[g]).join(", ")} 돌려놓음`;
  if (e.type === "guest") return `${who}: ${e.name} 손님이 찾아옴`;
  return `${who}: 쉬어 감`;
}

function bar(v, mine, ctx) {
  const act = h("div", "t-act");
  let msg;
  if (v.over) {
    const won = v.winners.includes(ctx.seat), names = v.winners.map((s) => ctx.names[s]).join(", ");
    msg = won ? (v.winners.length > 1 ? "함께 이겼어요!" : "이겼어요!") : `${names} 승리!`;
  } else if (!mine) msg = `${ctx.names[v.turn]}님 차례예요.`;
  else if (v.returning) {
    msg = `보석은 10개까지예요. 내 보석에서 ${v.returning}개를 골라 돌려놓아 주세요.`;
    const b = btn("primary", () => send({ type: "return", goods: giving }), "돌려놓기");
    b.disabled = giving.length !== v.returning;
    act.append(b);
  } else if (v.choosing.length) {
    msg = "누구를 맞이할까요?";
    act.append(...v.choosing.map((name) => btn("primary", () => send({ type: "guest", guest: name }), name)));
  } else if (picked.length) {
    msg = `${picked.map((g) => LABEL[g]).join(", ")}`;
    const kinds = Math.min(3, GOODS.filter((g) => v.supply[g]).length);
    const take = btn("primary", () => send({ type: "gather", goods: picked }), "가져오기");
    take.disabled = !(picked.length === kinds || (picked.length === 2 && picked[0] === picked[1]));
    act.append(btn("plain", () => { picked = []; redraw(); }, "취소"), take);
  } else if (v.stuck) {
    msg = "지금은 할 수 있는 일이 없어요.";
    act.append(btn("primary", () => send({ type: "pass" }), "쉬어 가기"));
  } else msg = Object.keys(v.prices).length
    ? "내 차례! 빛나는 보물을 꾹 눌러 끌어오세요." : "내 차례! 가져올 보석을 골라 주세요.";
  const e = v.log.at(-1);
  const p = h("p", "", msg);
  p.setAttribute("aria-live", "polite");
  return h("section", `t-bar${mine ? " mine" : ""}${mine && v.choosing.length ? " many" : ""}`,
    h("div", "t-say", p, e && h("small", "", said(e, ctx))), act);
}

function sheet(v, mine, ctx) {
  const free = mine && !v.returning && !v.choosing.length, me = v.players[ctx.seat];
  const canKeep = free && me.kept.length < 3;
  const close = () => { detail = null; redraw(); };
  const box = h("div", "t-sheet"), act = h("div", "t-act", btn("plain", close, "닫기"));
  if (detail.deck != null) {
    box.append(h("h3", "", `${SHELF[detail.deck]} 더미`),
      h("p", "", "맨 위 한 장을 나만 보고 찜해요. 여의주도 하나 받아요."));
    if (canKeep) act.append(btn("primary", () => send({ type: "keep", tier: detail.deck }), "안 보고 찜하기"));
  } else {
    const c = detail, pay = v.prices[c.id], held = me?.kept.some((k) => k.id === c.id);
    box.append(h("h3", "", c.name), art(`t-show ${c.good}`, treasure(c.tier, c.item)),
      h("p", "", `${c.points}점 · 얻으면 앞으로 ${LABEL[c.good]} 값을 1개씩 깎아 줘요`),
      h("div", "t-line", h("small", "", "값"), ...costs(c.cost)));
    if (me && pay) box.append(h("div", "t-line", h("small", "", "내가 낼 보석"),
      ...(Object.keys(pay).length ? costs(pay) : [h("b", "", "없음")])));
    else if (me && !v.over) {
      const lack = {};
      for (const g of GOODS) {
        const n = (c.cost[g] ?? 0) - me.discount[g] - me.goods[g];
        if (n > 0) lack[g] = n;
      }
      box.append(h("div", "t-line", h("small", "", "모자란 보석"), ...costs(lack)));
    }
    if (canKeep && !held) act.append(btn("plain", () => send({ type: "keep", card: c.id }), "찜하기"));
    if (free && pay) act.append(btn("primary", () => send({ type: "open", card: c.id }), "보물 얻기"));
  }
  if (free && me.kept.length >= 3 && !me.kept.some((k) => k.id === detail.id)) box.append(h("small", "", "찜은 세 장까지 할 수 있어요."));
  box.append(act);
  const back = h("div", "t-back", box);
  back.onclick = (e) => { if (e.target === back) close(); };
  return back;
}

function render(root, v, ctx) {
  last = { root, view: v, ctx };
  const mine = !v.over && ctx.seat !== null && v.turn === ctx.seat;
  const key = `${v.round}/${v.turn}/${v.returning}/${v.choosing.length}`;
  if (key !== turnKey) { turnKey = key; picked = []; giving = []; }
  const there = [...v.shelves.flat(), ...(v.players[ctx.seat]?.kept ?? [])];
  if (detail && detail.deck == null && !there.some((c) => c?.id === detail.id)) detail = null;
  const n = v.players.length, from = ctx.seat ?? 0;
  const others = Array.from({ length: n }, (_, i) => (from + i) % n).filter((s) => s !== ctx.seat);
  const me = ctx.seat === null ? null : v.players[ctx.seat];
  const box = h("div", "t-game",
    h("div", `t-others n${others.length}`, ...others.map((s) => player(v, s, ctx))),
    h("div", "t-table", guests(v, mine, me), shelves(v, mine, me), kept(v, ctx)),
    h("div", "t-dock", pantry(v, mine), me && player(v, ctx.seat, ctx), bar(v, mine, ctx)),
    detail && sheet(v, mine, ctx));
  root.replaceChildren(box);
}

// 이 카드나 더미를 끌었을 때 놓을 수 있는 곳. 끌 수 없으면 null.
function zones(e) {
  const { view: v, ctx } = last, me = v.players[ctx.seat];
  if (v.over || ctx.seat === null || v.turn !== ctx.seat || v.returning || v.choosing.length) return null;
  const id = e.dataset.card, held = me.kept.some((k) => k.id === id);
  const list = [];
  if (id) {
    const pay = v.prices[id];
    list.push({ act: "open", ok: !!pay, title: pay ? "여기에 놓아 얻기" : "보석이 모자라요",
      more: pay ? h("span", "t-cost", ...(Object.keys(pay).length ? costs(pay) : ["공짜!"])) : null });
  }
  if (!held) {
    const ok = me.kept.length < 3;
    list.push({ act: "keep", ok, title: ok ? "찜해 두기" : "찜이 꽉 찼어요",
      more: ok && v.supply.orb ? h("span", "t-cost", "+", icon("orb")) : null });
  }
  return list;
}
function drop(act, e) {
  const { card: id, deck } = e.dataset;
  return last.ctx.send(id ? { type: act, card: id } : { type: "keep", tier: Number(deck) });
}

export const rules = `<ul>
  <li>2~4명이 바닷속 궁전의 보물을 모아요. 누군가 15점이 되면 그 라운드까지만 하고, 점수가 가장 높은 사람이 이겨요.</li>
  <li>차례마다 하나를 골라요: 보석 가져오기, 보물 찜하기, 보물 얻기.</li>
  <li>보석은 서로 다른 것 3개, 또는 4개 이상 남은 한 가지를 2개 가져와요. 차례가 끝날 때 10개까지만 가질 수 있어요.</li>
  <li>보물은 꾹 눌러 내 자리로 끌어다 놓아요. 값을 치를 수 있으면 얻고, 아니면 찜해 둘 수 있어요. 눌러서 자세히 본 뒤 단추로 해도 돼요.</li>
  <li>찜한 보물은 나만 얻을 수 있고 여의주도 하나 받아요. 여의주는 어떤 보석으로도 써요. 찜은 3장까지예요.</li>
  <li>얻은 보물은 카드 오른쪽 위에 그려진 보석 값을 다음부터 하나씩 깎아 줘요.</li>
  <li>손님이 바라는 보물을 갖추면 찾아와서 3점을 줘요. 한 차례에 한 명만 오고, 여럿이 올 수 있으면 골라요.</li>
  <li>점수가 같으면 보물을 적게 얻은 사람이 이겨요.</li>
</ul>`;
export const width = 1140;

const bits = (o) => ALL.flatMap((g) => Array(o[g] ?? 0).fill(g));

// 새 기록을 앞선 화면(old)과 지금 화면을 견주어 움직임으로 보여 준다. 걸리는 시간(ms)을 돌려준다.
function animate(stage, old, before, v, ctx, dropped) {
  const find = (sel) => stage.querySelector(sel);
  const pile = (g) => find(`[data-pile="${g}"]`);
  const events = v.log.filter((e) => e.n > before.n);
  let t = 0;
  for (const e of events) {
    const have = (g) => find(`[data-seat="${e.seat}"] [data-have="${g}"]`);
    const home = find(`[data-seat="${e.seat}"]`);
    const fromPile = (g) => motion.rect(pile(g)), fromHave = (g) => motion.rect(have(g));
    const moon = (at) => (e.moon ? motion.tossAll(["orb"], fromPile, have, at) : at);
    if (e.type === "gather") t = motion.tossAll(e.goods, fromPile, have, t, e.seat !== ctx.seat);
    if (e.type === "return") t = motion.tossAll(e.goods, fromHave, pile, t);
    if (e.type === "keep" || e.type === "open") {
      const mine = e.seat === ctx.seat, src = old.cards.get(e.id) ?? (e.type === "keep" ? old.decks.get(e.tier) : null);
      // 더미에서 찜한 보물은 본인에게만 앞면을 보여 주고, 남에게는 뒷면만 지나간다.
      const secret = mine && e.type === "keep" && !e.id && v.players[e.seat].kept.at(-1);
      const seen = secret ? card(secret) : src?.node ?? (e.id && card(before.known.get(e.id)));
      const paid = e.type === "open" ? bits(e.pay) : [];
      if (paid.length) motion.tossAll(paid.slice(0, 8), fromHave, pile, t);
      // 내가 끌어다 놓은 카드는 놓은 자리에서, 남이 얻은 카드는 가운데에서 크게 보여 준 뒤 주인에게 간다.
      let from = (mine && dropped) || src?.at || motion.rect(home);
      const size = secret && motion.rect(find(".t-shelves [data-card]"));  // 더미는 좁으므로 카드 크기로 편다
      if (size) from = { ...from, w: size.w, h: size.h };
      const word = secret ? "나만 볼 수 있어요" : "";
      const done = motion.lift(seen, from, motion.rect(home), {
        show: !!secret || !(mine && dropped), word, hold: !mine || !!secret, big: e.type === "open", delay: t + (paid.length ? 200 : 0),
      });
      const mark = have(v.players[e.seat].menus.at(-1)?.good);
      if (e.type === "open" && mark) motion.later(done, () => {
        pop(mark);
        motion.shine(mark, e.tier);
        if (mine) buzz(20 + e.tier * 15);
      });
      t = e.moon ? motion.tossAll(["orb"], fromPile, have, Math.max(t, done - 150)) : done;
    }
    if (e.type === "guest") {
      motion.later(t, () => sfx("good"));
      t = motion.banner("guest", 1500, t, h("span", "t-face", FACE[e.name] ?? "🐠"), h("b", "", `${e.name} 손님이 왔어요`),
        h("small", "", `${ctx.names[e.seat]} 님에게 +3점`));
      if (e.seat === ctx.seat) buzz([15, 60, 15]);
    }
  }
  // 방금 살 수 있게 된 보물은 본인에게만 한 번 반짝인다.
  if (ctx.seat !== null) for (const id of Object.keys(v.prices)) {
    if (!before.prices[id]) motion.later(t, () => pop(find(`[data-card="${id}"]`)));
  }
  // 새로 펼쳐진 보물은 뒤집히며 나타난다.
  stage.querySelectorAll(".t-shelves [data-card]").forEach((e) => {
    if (!old.cards.has(e.dataset.card)) e.animate([
      { transform: "perspective(500px) rotateY(90deg)", opacity: 0 },
      { transform: "perspective(500px) rotateY(0)", opacity: 1 },
    ], { duration: 380, delay: 350, fill: "backwards", easing: "ease-out" });
  });
  v.players.forEach((p, s) => {
    if (p.points > before.points[s]) pop(find(`[data-seat="${s}"] strong`));
  });
  return t;
}

export function mount(root, api) {
  picked = []; giving = []; detail = null; turnKey = "";
  const stage = h("div", ""), layer = h("div", "t-fx");
  root.append(stage, layer);
  drag = createDrag({ stage, layer, h, zones, drop, home: () => stage.querySelector(".t-dock") });
  const mine = motion = createMotion(layer, icon, h);
  let before = null;
  return {
    update(view, room) {
      const ctx = {
        seat: room.seat, names: room.players.map((p) => p.name), faces: room.players,
        online: room.players.map((p) => p.online), send: api.act,
      };
      // 카드를 끌고 있는데 누가 접속만 바꿨다면 손에서 놓은 뒤에 다시 그린다.
      if (drag.active() && before?.n === (view.log.at(-1)?.n ?? -1)) {
        last = { root: stage, view, ctx };
        drag.after(redraw);
        return 0;
      }
      const dropped = drag.take();
      const old = { cards: new Map(), decks: new Map() };
      if (before && !calm()) {
        const keep = (map, key, e) => map.set(key, { node: e.cloneNode(true), at: motion.rect(e) });
        stage.querySelectorAll("[data-card]").forEach((e) => keep(old.cards, e.dataset.card, e));
        stage.querySelectorAll("[data-deck]").forEach((e) => keep(old.decks, Number(e.dataset.deck), e));
      }
      render(stage, view, ctx);
      // 남이 찜해 둔 보물은 얻기 전까지 모르므로, 방금 얻은 보물에서 찾는다.
      const known = new Map(view.players.flatMap((p) => p.menus).map((c) => [c.id, c]));
      const news = before && !calm() && !document.hidden;
      const time = news ? animate(stage, old, { ...before, known }, view, ctx, dropped) : 0;
      before = {
        n: view.log.at(-1)?.n ?? -1, round: view.round, turn: view.turn,
        points: view.players.map((p) => p.points), prices: view.prices,
      };
      return Math.min(time, 4300);
    },
    destroy() { drag.destroy(); mine.destroy(); if (motion === mine) motion = null; },
  };
}
