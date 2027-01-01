// 달빛 찻집 화면. 상태가 올 때마다 전체를 다시 그린다.
import { button } from "/static/ui.js";
import { buzz, calm, pop, sfx } from "/static/fx.js";
import { createMotion } from "./motion.js";

const GOODS = ["leaf", "yuja", "honey", "jujube", "flower"];
const ALL = [...GOODS, "moon"];
const LABEL = { leaf: "찻잎", yuja: "유자", honey: "꿀", jujube: "대추", flower: "꽃", moon: "달빛" };
const SHELF = ["가벼운 차", "다과", "잔칫상"];
// 색을 구별하기 어려워도 모양으로 알아볼 수 있게 재료마다 윤곽이 다르다.
const ART = {
  leaf: '<path d="M4 20C4 9 11 4 21 3c0 11-5 17-14 16M4 21c3-6 7-9 12-12"/>',
  yuja: '<circle cx="12" cy="14" r="8"/><path d="M12 6c0-3 2-4 5-4-1 3-2 4-5 4"/>',
  honey: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/>',
  jujube: '<ellipse cx="12" cy="13" rx="6" ry="9"/><path d="M12 4V1M10 10c-1 2-1 4 0 6"/>',
  flower: '<circle cx="12" cy="6.5" r="4.2"/><circle cx="17.5" cy="10.5" r="4.2"/><circle cx="15.4" cy="17" r="4.2"/><circle cx="8.6" cy="17" r="4.2"/><circle cx="6.5" cy="10.5" r="4.2"/>',
  moon: '<path d="M15 2a10 10 0 1 0 7 14A9 9 0 0 1 15 2z"/>',
};
let picked = [], giving = [], detail = null, turnKey = "", last = null;
let motion = null, popped = null;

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
function icon(good) {
  const i = h("i", `t-ico ${good}`);
  i.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ART[good]}</svg>`;
  return i;
}
function amount(good, n, cls = "") {
  const s = h("span", `t-amt ${cls}`, icon(good), h("b", "", String(n)));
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

// 메뉴를 열 때는 차를 우려 따르는 동작을 거친다. 움직임을 줄인 기기에서는 바로 연다.
function openMenu(c) {
  const go = () => send({ type: "open", card: c.id });
  if (calm()) { go(); return; }
  detail = null;
  redraw();
  motion.brew(c.name, go);
}

function canPick(v, g) {
  if (!v.supply[g]) return false;
  if (!picked.length) return true;
  if (picked.length === 1 && picked[0] === g) return v.supply[g] >= 4;
  return picked.length < 3 && !picked.includes(g) && new Set(picked).size === picked.length;
}
// 고른 재료를 다시 누르면 하나 더 담고, 더 담을 수 없으면 뺀다.
function tap(v, g) {
  if (canPick(v, g)) { picked.push(g); popped = g; buzz(8); sfx("pick"); }
  else if (picked.includes(g)) picked = picked.filter((x) => x !== g);
  redraw();
  popped = null;
}

function card(c, opts = {}) {
  if (!c) return h("div", "t-card gone");
  const b = btn(`t-card ${c.good}${opts.ready ? " ready" : ""}`, () => { detail = c; redraw(); },
    h("span", "t-top", h("b", "t-pt", c.points ? String(c.points) : ""), icon(c.good)),
    h("span", "t-name", c.name), h("span", "t-cost", ...costs(c.cost)));
  b.setAttribute("aria-label", `${c.name}, ${c.points}점, ${LABEL[c.good]} 할인`);
  b.dataset.card = c.id;
  return b;
}

function guests(v, mine) {
  return h("section", "t-guests", ...v.guests.map((g) => {
    const pick = mine && v.choosing.includes(g.name);
    const make = (...kids) => (pick
      ? btn("t-guest pick", () => send({ type: "guest", guest: g.name }), ...kids) : h("div", "t-guest", ...kids));
    const e = make(h("b", "t-pt", String(g.points)), h("span", "t-name", g.name),
      h("span", "t-cost", ...costs(g.needs)));
    e.dataset.guest = g.name;
    return e;
  }));
}

function shelves(v, mine) {
  const box = h("section", "t-shelves");
  for (const t of [2, 1, 0]) {
    const deck = btn(`t-deck tier${t}`, () => { detail = { deck: t }; redraw(); },
      h("b", "", SHELF[t]), h("small", "", `${v.decks[t]}장`));
    deck.disabled = !v.decks[t];
    deck.dataset.deck = t;
    box.append(h("div", "t-row", deck,
      ...v.shelves[t].map((c) => card(c, { ready: mine && c && v.prices[c.id] }))));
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
    b.disabled = !mine || g === "moon" || v.returning > 0 || v.choosing.length > 0 || (!canPick(v, g) && !n);
    box.append(b);
  }
  return box;
}

function player(v, s, ctx) {
  const p = v.players[s], me = s === ctx.seat;
  const tags = [];
  if (ctx.online && !ctx.online[s]) tags.push("연결 끊김");
  if (p.guests.length) tags.push(`손님 ${p.guests.length}`);
  if (!me && p.kept.length) tags.push(`찜 ${p.kept.length}`);
  const row = h("div", "t-goods", ...ALL.map((g) => {
    const have = p.goods[g], off = p.discount[g] ?? 0;
    const kids = [icon(g), h("b", "", String(have)), off > 0 && h("em", "", `+${off}`)];
    const n = giving.filter((x) => x === g).length;
    const e = me && v.returning && v.turn === s
      ? btn(`t-have${n ? " on" : ""}`, () => {
        if (giving.length < v.returning && n < have) giving.push(g);
        else giving = giving.filter((x) => x !== g);
        redraw();
      }, ...kids, n > 0 && h("small", "", `-${n}`))
      : h("span", `t-have${have || off ? "" : " none"}`, ...kids);
    e.setAttribute("aria-label", `${LABEL[g]} ${have}개, 할인 ${off}`);
    e.dataset.have = g;
    return e;
  }));
  const box = h("section", `t-player${me ? " me" : ""}${v.turn === s ? " turn" : ""}`,
    h("header", "", h("b", "t-who", ctx.names[s] + (me ? " (나)" : "")),
      h("small", "", tags.join(" · ")), h("strong", "", `${p.points}점`)), row);
  box.dataset.seat = s;
  return box;
}

function kept(v, ctx) {
  const mine = v.players[ctx.seat]?.kept ?? [];
  return mine.length > 0 && h("section", "t-kept", h("small", "", "내가 찜한 메뉴"),
    h("div", "t-row", ...mine.map((c) => card(c, { ready: v.prices[c.id] }))));
}

function said(e, ctx) {
  const who = ctx.names[e.seat];
  if (e.type === "gather") return `${who}: ${e.goods.map((g) => LABEL[g]).join(", ")} 가져옴`;
  if (e.type === "keep") return `${who}: ${e.card ?? `${SHELF[e.tier]} 더미에서 한 장`} 찜`;
  if (e.type === "open") return `${who}: ${e.card} 열기`;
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
    msg = `재료는 10개까지예요. 내 재료에서 ${v.returning}개를 골라 돌려놓아 주세요.`;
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
  } else msg = "내 차례예요. 재료나 메뉴를 골라 주세요.";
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
      h("p", "", "맨 위 한 장을 나만 보고 찜해요. 달빛도 하나 받아요."));
    if (canKeep) act.append(btn("primary", () => send({ type: "keep", tier: detail.deck }), "안 보고 찜하기"));
  } else {
    const c = detail, pay = v.prices[c.id], held = me?.kept.some((k) => k.id === c.id);
    box.append(h("h3", "", c.name),
      h("p", "", `${c.points}점 · 열어 두면 ${LABEL[c.good]} 값을 1씩 아껴요`),
      h("div", "t-line", h("small", "", "드는 재료"), ...costs(c.cost)));
    if (me && pay) box.append(h("div", "t-line", h("small", "", "내가 낼 재료"),
      ...(Object.keys(pay).length ? costs(pay) : [h("b", "", "없음")])));
    else if (me && !v.over) {
      const lack = {};
      for (const g of GOODS) {
        const n = (c.cost[g] ?? 0) - me.discount[g] - me.goods[g];
        if (n > 0) lack[g] = n;
      }
      box.append(h("div", "t-line", h("small", "", "모자란 재료"), ...costs(lack)));
    }
    if (canKeep && !held) act.append(btn("plain", () => send({ type: "keep", card: c.id }), "찜하기"));
    if (free && pay) act.append(btn("primary", () => openMenu(c), "메뉴 열기"));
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
  const sky = v.over ? "영업 끝" : `${v.round}라운드`;
  const box = h("div", "t-game",
    h("div", "t-sky", icon("moon"), h("span", "", sky), h("small", "", `목표 ${v.goal}점`)),
    h("div", "t-others", ...others.map((s) => player(v, s, ctx))),
    h("div", "t-table", guests(v, mine), shelves(v, mine), pantry(v, mine), kept(v, ctx)),
    h("div", "t-dock", ctx.seat !== null && player(v, ctx.seat, ctx), bar(v, mine, ctx)),
    detail && sheet(v, mine, ctx));
  root.replaceChildren(box);
}

export const rules = `<ul>
  <li>2~4명이 작은 찻집을 꾸려요. 먼저 15점을 넘기면 그 라운드까지만 하고 끝나요.</li>
  <li>차례마다 하나를 골라요: 재료 가져오기, 메뉴 찜하기, 메뉴 열기.</li>
  <li>재료는 서로 다른 것 3개, 또는 4개 이상 남은 한 가지를 2개 가져와요. 차례가 끝날 때 10개까지만 가질 수 있어요.</li>
  <li>찜하면 그 메뉴는 나만 열 수 있고 달빛도 하나 받아요. 달빛은 어떤 재료로도 써요. 찜은 3장까지예요.</li>
  <li>열어 둔 메뉴는 오른쪽 위에 그려진 재료를 다음부터 하나씩 아껴 줘요.</li>
  <li>손님이 바라는 메뉴를 갖추면 찾아와서 3점을 줘요. 한 차례에 한 명만 오고, 여럿이 올 수 있으면 골라요.</li>
  <li>점수가 같으면 메뉴를 적게 연 사람이 이겨요.</li>
</ul>`;
export const width = 1140;

const bits = (o) => ALL.flatMap((g) => Array(o[g] ?? 0).fill(g));

// 새 기록을 앞선 화면(old)과 지금 화면을 견주어 움직임으로 보여 준다. 걸리는 시간(ms)을 돌려준다.
function animate(stage, old, before, v, ctx) {
  const find = (sel) => stage.querySelector(sel);
  const pile = (g) => find(`[data-pile="${g}"]`);
  const events = v.log.filter((e) => e.n > before.n);
  let t = 0;
  for (const e of events) {
    const have = (g) => find(`[data-seat="${e.seat}"] [data-have="${g}"]`);
    const home = find(`[data-seat="${e.seat}"]`);
    const fromPile = (g) => motion.rect(pile(g)), fromHave = (g) => motion.rect(have(g));
    const moon = (at) => (e.moon ? motion.tossAll(["moon"], fromPile, have, at) : at);
    if (e.type === "gather") t = motion.tossAll(e.goods, fromPile, have, t);
    if (e.type === "return") t = motion.tossAll(e.goods, fromHave, pile, t);
    if (e.type === "keep" || e.type === "open") {
      const src = old.cards.get(e.id) ?? (e.type === "keep" ? old.decks.get(e.tier) : null);
      const seen = src?.node ?? (e.id && card({ ...before.known.get(e.id), id: e.id }));
      const paid = e.type === "open" ? bits(e.pay) : [];
      if (paid.length) motion.tossAll(paid.slice(0, 8), fromHave, pile, t);
      const done = motion.lift(seen, src?.at ?? motion.rect(home), motion.rect(home),
        { steam: e.type === "open", delay: t + (paid.length ? 250 : 0) });
      t = moon(Math.max(t, done - 150));
      const mark = have(v.players[e.seat].menus.at(-1)?.good);
      if (e.type === "open" && mark) motion.later(done, () => pop(mark));
    }
    if (e.type === "guest") {
      motion.later(t, () => sfx("good"));
      t = motion.banner("guest", 1500, t, h("b", "", `${e.name} 손님이 왔어요`),
        h("small", "", `${ctx.names[e.seat]} 찻집에 +3점`));
      if (e.seat === ctx.seat) buzz([15, 60, 15]);
    }
  }
  // 새로 펼쳐진 메뉴는 뒤집히며 나타난다.
  stage.querySelectorAll(".t-shelves [data-card]").forEach((e) => {
    if (!old.cards.has(e.dataset.card)) e.animate([
      { transform: "perspective(500px) rotateY(90deg)", opacity: 0 },
      { transform: "perspective(500px) rotateY(0)", opacity: 1 },
    ], { duration: 380, delay: 350, fill: "backwards", easing: "ease-out" });
  });
  v.players.forEach((p, s) => {
    if (p.points > before.points[s]) pop(find(`[data-seat="${s}"] strong`));
  });
  if (v.over) return t;  // 이긴 사람을 축하하는 연출은 공통 화면이 맡는다
  if (v.turn === ctx.seat && before.turn !== ctx.seat) {
    find(".t-dock .t-player")?.animate(
      [{ boxShadow: "0 0 0 0 #ffd98a" }, { boxShadow: "0 0 0 14px #ffd98a00" }],
      { duration: 700, iterations: 2, delay: t });
    motion.later(t, () => { sfx("turn"); buzz(35); });
  }
  return t;
}

export function mount(root, api) {
  picked = []; giving = []; detail = null; turnKey = "";
  const stage = h("div", ""), layer = h("div", "t-fx");
  root.append(stage, layer);
  const mine = motion = createMotion(layer, icon, h);
  let before = null;
  return {
    update(view, room) {
      const old = { cards: new Map(), decks: new Map() };
      if (before && !calm()) {
        const keep = (map, key, e) => map.set(key, { node: e.cloneNode(true), at: motion.rect(e) });
        stage.querySelectorAll("[data-card]").forEach((e) => keep(old.cards, e.dataset.card, e));
        stage.querySelectorAll("[data-deck]").forEach((e) => keep(old.decks, Number(e.dataset.deck), e));
      }
      const ctx = {
        seat: room.seat, names: room.players.map((p) => p.name),
        online: room.players.map((p) => p.online), send: api.act,
      };
      render(stage, view, ctx);
      // 남이 찜해 둔 메뉴는 열기 전까지 모르므로, 방금 연 메뉴에서 찾는다.
      const known = new Map(view.players.flatMap((p) => p.menus).map((c) => [c.id, c]));
      const news = before && !calm() && !document.hidden;
      const time = news ? animate(stage, old, { ...before, known }, view, ctx) : 0;
      before = {
        n: view.log.at(-1)?.n ?? -1, round: view.round, turn: view.turn,
        points: view.players.map((p) => p.points),
      };
      return Math.min(time, 2500);
    },
    destroy() { mine.destroy(); if (motion === mine) motion = null; },
  };
}
