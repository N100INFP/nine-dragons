// 온누리 동물원 화면. 상태가 올 때마다 전체를 다시 그리고, 바뀐 것은 motion.js가 움직여 보여 준다.
import { el, button } from "/static/ui.js";
import { sfx, buzz, pop, shake } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import * as I from "./info.js";
import * as M from "./map.js";
import { play } from "./motion.js";
import { createDrag } from "./drag.js";
const { CARDS, KINDS, ACTIONS, ICON, RES, MAPS } = I;

export const width = 1240;
export const rules = `<ul>
<li><b>목표</b>: 총점 114에 먼저 닿는 동물원을 만들어요. 총점은 매력 🎫에 보전 🌿을 더한 값이고, 보전은 10까지 1이 2점, 그 뒤로는 1이 3점이에요. (원작의 승점은 이 총점에서 114를 뺀 값이에요.)</li>
<li><b>차례</b>: 행동 카드 다섯 장 가운데 하나를 써요. 놓인 자리(1~5)가 그 행동의 힘이에요. 쓴 카드는 1번 자리로 가고 나머지가 한 칸씩 밀려 세져요. 힘 토큰 ⚡은 하나에 힘 1을 보태요.</li>
<li><b>건설</b>: 힘만큼 큰 건물 하나를 지어요(한 칸에 돈 2). 첫 건물은 지도 가장자리에, 다음부터는 이어서 지어요. 매점은 휴식 때 맞닿은 건물마다 돈 1, 쉼터는 바로 매력 1을 줘요. 매점끼리는 3칸 이상 떨어져야 해요. 지도를 다 덮으면 매력 7이에요.</li>
<li><b>동물</b>: 힘 2부터. 알맞은 빈 우리가 있으면 돈을 내고 들여요. 그 대륙의 협력 동물원이 있으면 돈 3이 싸요.</li>
<li><b>카드</b>: 덱에서 카드를 뽑아요. 힘이 5면 대신 진열대에서 한 장을 골라 가질 수도 있어요. 휴식이 2칸 다가와요.</li>
<li><b>후원</b>: 힘만큼의 후원 카드를 내거나, 힘만큼 돈을 받고 휴식을 그만큼 당겨요.</li>
<li><b>협회</b>: 직원을 보내 평판(힘 2), 협력 동물원(3), 대학(4), 보전 사업(5)을 해요. 같은 일을 또 하려면 직원이 2명 필요해요.</li>
<li><b>보전 사업</b>: 조건을 채운 단계에 표식을 놓아 보전을 얻어요. 한 단계에 한 사람만, 한 사업에 한 번만이에요. 표식을 하나 뗄 때마다 그 아래 보상도 받고, 어떤 보상은 휴식마다 또 받아요.</li>
<li><b>휴식</b>: 휴식 칸이 다 차면 손패를 3장으로 줄이고, 매력에 따라 돈을 받고, 직원이 돌아와요. 진열대 앞 두 장은 사라져요.</li>
<li><b>행동 강화</b>: 보전 2, 평판 5, 두 번째 협력 동물원, 두 번째 대학에서 행동 카드를 하나씩 강화해요.</li>
<li><b>이웃에게</b>: 독 ☠️은 그 행동 카드를 쓸 때까지 차례마다 돈 2를 내게 하고, 조이기 ⛓️는 힘을 2 줄여요. 매력이 5보다 낮으면 당하지 않아요.</li>
<li><b>끝</b>: 누군가 총점 114에 닿으면 나머지가 한 번씩 더 해요. 마지막 목표 한 장까지 더해 총점이 높은 사람이 이겨요.</li>
<li><b>확장</b>: 바다 세계는 수족관과 바다 동물, 진열대 카드에 놓는 표식, 물결을 더하고, 특기 행동은 저마다 다른 행동 카드 두 장을 써요.</li></ul>`;

const COLORS = ["#d9593d", "#2f7fb8", "#8a5bb5", "#c98a12"];
const TABS = { zoo: "동물원", cards: "카드", assoc: "협회와 사업" };
const SIDES = { harbor: "⚓ 항구에서 손패 1장 팔기", market: "🤝 돈으로 후원 카드 내기", shift: "🧑‍🌾 직원 불러오기", trade: "⚡와 💰5 맞바꾸기", fame: "⭐ 평판 1 사기", sun: "☀️ 카드 1장 버리고 돈 4", cut: "카드 1장 버리고 단계 2 낮추기", pick: "후원 카드 바꿔 가지기", swap: "카드 1장 버리고 후원 카드 내기" };
// 카드를 고르는 물음: [제목, 고르기 단추, 안 고를 때 단추]
const CARD_ASKS = {
  drop: ["버릴 카드를 골라 주세요", "버리기"], limit: ["휴식 시간이에요. 남는 손패를 버려 주세요", "버리기"], sell: ["손패를 버리고 장마다 돈 4를 받아요", "팔기", "그만두기"],
  pouch: ["손패를 품고 장마다 매력 2를 얻어요", "품기", "그만두기"], glide: ["손패를 버려요. 바다 표시마다 보상을 골라요", "버리기", "그만두기"], harbor: ["항구에서 팔 손패 1장", "팔기"],
  cut: ["버릴 손패 1장. 다음 후원 카드의 단계가 2 낮아져요", "버리기"], swap: ["버릴 손패 1장. 그다음 후원 카드를 골라요", "버리기"], sun: ["버릴 카드 1장", "버리고 돈 4"], pick1: ["버릴 후원 카드 1장", "버리기"],
  snap: ["진열대에서 가질 카드 1장", "가지기"], take: ["진열대의 닿는 카드 1장, 또는 덱에서 뽑기", "가지기", "덱에서 뽑기"], dig: ["바꿀 진열대 카드나 손패 1장", "바꾸기", "그만두기"],
  shark: ["버릴 진열대 동물. 매력의 절반을 얻어요", "버리기", "그만두기"], mark: ["표식을 놓을 진열대 동물", "표식 놓기", "그만두기"], market: ["돈을 내고 바로 낼 후원 카드", "내기", "그만두기"],
  show: ["가질 카드를 골라 주세요", "가지기"], pet: ["버린 카드에서 가질 농장 동물", "가지기"], movein: ["새 특별관으로 옮길 동물", "옮기기", "그만두기"], symb: ["재주를 따라 할 동물", "따라 하기", "그만두기"],
  exped: ["보낼 사람 카드를 고르면 보전 1, 아니면 덱 3장에서 후원 카드를 찾아요", "보내기", "덱에서 찾기"],
};
const SHOWN = ["show", "pet", "movein", "symb", "exped"];
// 비어 있는 자식(null, false, "")은 빼고 붙인다. 기본 append는 그대로 글자로 써 버린다
const put = (node, ...kids) => { node.append(...kids.filter((k) => k != null && k !== false && k !== "")); return node; };
const josa = (word, a, b) => { const code = word.charCodeAt(word.length - 1) - 0xac00; return word + (code >= 0 && code % 28 ? a : b); };

export function mount(root, api) {
  let v, room, seat, me, p, tab = "zoo", look = 0, mode = null, picks = [], detail = null, key = "", asked = "", landed = null, first = true, gone = false, busy = false, sent = -1;

  const nameOf = (s) => room.players[s]?.name ?? "?";
  const send = async (m) => {
    if (busy || sent === v.n) return false;  // 보낸 결과가 그려지기 전에 또 누른 것
    busy = true;
    const n = v.n;
    try { const ok = await api.act(m); if (ok && v.n === n) sent = n; return ok; } finally { busy = false; }
  };
  const go = (m) => send({ ...m, ...(!v.cur && mode?.x ? { x: mode.x } : {}) });
  const mine = () => seat !== null && !v.over && v.wait.includes(seat);
  const myTurn = () => mine() && !me.ask && v.turn === seat;
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  const idle = (q) => q.workers - sum(q.used);
  const own = () => v.cur?.own ?? v.allow?.own ?? seat;  // 지금 쓰는 행동 카드의 주인 (최면이면 남의 카드)
  const isUp = (a) => (me.up ?? p.up).includes(a);
  const alt = (a) => me.alt?.[a] ?? 0;
  const limit = (a = mode.a, x = mode?.x ?? 0) => (v.cur ? v.cur.left : me.power[a][x]);
  const force = () => (v.cur ? v.cur.power : me.base[mode.a][mode.x]);
  const near = () => me?.near ?? [];
  const slotNo = (id) => v.display.indexOf(id) + 1;

  /* 카드를 낼 수 있는지: 이유가 있으면 글, 없으면 "" */
  function why(id) {
    const a = id[0] === "a" ? "animals" : "sponsors";
    if (!me.hand.includes(id) && !(isUp(a) && near().includes(id))) return v.display.includes(id) ? "먼저 손에 가져와야 해요." : "손에 없는 카드예요.";
    return me.play[id].no;
  }
  /** 이 카드를 내려면 보태야 할 힘 토큰. 안 되면 null */
  function extra(id) {
    const a = id[0] === "a" ? "animals" : "sponsors", need = id[0] === "a" ? 1 : me.play[id].size;
    if (v.cur) return v.cur.a === a && v.cur.left >= need && !(a === "sponsors" && v.cur.did.length && !isUp(a)) ? 0 : null;
    if (!me.power || v.allow && !v.allow.only.includes(a)) return null;
    for (let x = mode?.a === a ? mode.x : 0; x <= p.x; x++) if (me.power[a][x] >= need) return x;
    return null;
  }

  /** 행동을 고르기 전에도 지금 낼 수 있는 카드를 알려 준다 */
  const canPlay = (id) => id[0] !== "p" && myTurn() && !mode && me.hand.includes(id) && !why(id) && extra(id) !== null;

  /* ── 카드 ── */
  function badge(k) { return el("i", `z-tag ${k}`, ICON[k]); }
  const iconsOf = (c) => (c.t === "animal" ? [...c.sp, ...c.land, ...Array(c.rock ?? 0).fill("rock"), ...Array(c.water ?? 0).fill("water")] : c.icons ?? (c.icon ? [c.icon] : []));
  const costOf = (id) => me?.play[id]?.cost ?? CARDS[id].cost;
  function card(id, { on = false, dim = false, glow = false, n = null, onclick } = {}) {
    const c = CARDS[id], b = button("", `z-card ${c.t}${c.sp ? ` ${c.sp[0]}` : ""}${on ? " on" : ""}${dim ? " dim" : ""}${glow ? " glowing" : ""}${canPlay(id) ? " can" : ""}`, onclick ?? (() => { sfx("tap"); detail = id; draw(); }));
    b.dataset.card = id;
    const halls = { rept: "파충류관", bird: "새장", farm: "농장", sea: "수족관" };
    const top = c.t === "animal" ? [el("b", "", `💰${costOf(id)}`), el("small", "", c.only ? halls[Object.keys(c.hall)[0]] : `${c.size}칸`)]
      : c.t === "sponsor" ? [el("b", "", `힘 ${me?.play[id]?.size ?? c.level}`), el("small", "", "후원")] : [el("b", "", "보전"), el("small", "", "사업")];
    const gains = c.t === "animal" ? [c.appeal && `🎫${c.appeal}`, c.cons && `🌿${c.cons}`, c.rep && `⭐${c.rep}`].filter(Boolean).join(" ")
      : c.t === "project" ? (c.levels.at(-1)[1] === c.levels[0][1] ? `🌿${c.levels[0][1]}` : `🌿${c.levels.at(-1)[1]}~${c.levels[0][1]}`) : "";
    put(b, el("span", "z-top", ...top), el("span", "z-pic", c.pic), el("span", "z-name", c.name),
      gains && el("span", "z-gain", gains), el("span", "z-tags", ...iconsOf(c).map(badge)), n !== null && el("em", "z-n", n));
    if (v.marks[id] !== undefined) { const m = el("em", "z-mark", nameOf(v.marks[id]).slice(0, 2)); m.style.background = COLORS[v.marks[id]]; b.append(m); }
    b.setAttribute("aria-label", c.name);
    return b;
  }

  /* ── 위쪽: 사람들과 휴식 칸 ── */
  function people() {
    const box = el("section", "z-people");
    v.players.forEach((q, s) => {
      const b = button("", `z-who${s === look ? " look" : ""}${v.wait.includes(s) && !v.over ? " now" : ""}`, () => { sfx("tap"); look = s; tab = "zoo"; draw(); });
      b.style.setProperty("--me", COLORS[s]);
      b.dataset.who = s;
      b.append(el("b", "", avatar(room.players[s]), nameOf(s)), el("span", "", el("strong", "", q.score), el("small", "", "점")),
        el("small", "", `🎫${q.appeal} 🌿${q.cons}`));
      box.append(b);
    });
    const bar = el("div", "z-break", el("span", "", `☕ 휴식까지 ${Math.max(0, v.brkmax - v.brk)}`), el("i", ""), el("span", "", v.last !== null && !v.over ? "마지막 차례" : `목표 ${v.goal}점`));
    bar.children[1].style.setProperty("--f", v.brk / v.brkmax);
    if (v.last !== null) bar.classList.add("last");
    return el("div", "z-head", box, bar);
  }

  /* ── 동물원 ── */
  const TOKS = { market: "후원 표", ignore: "조건 표", shift: "직원 표", icon: "표시 표", hand: "손패 +" };
  function zoo() {
    const q = v.players[look], mineToo = look === seat, g = mineToo ? ghostNow() : null;
    const rooms = mineToo && (me?.ask?.rooms ?? (mode?.card?.[0] === "a" ? me.house[mode.card] : null));
    const map = M.draw(q, {
      ghost: g?.cells, rooms, spots: g?.all,
      onmove: g && ((cells, end) => { mode.cells = cells; mode.at = undefined; if (end) { sfx("place", 0.3); draw(); } else { sfx("tick", 0.4); buzz(5); } }),
      ontap: g ? (cell) => turn(cell) : rooms ? (_, b) => rooms.includes(b) && (me.ask ? send({ type: "choose", b }) : house(b)) : null,
    });
    const facts = el("div", "z-facts");
    const add = (t) => facts.append(el("span", "", t));
    add(`💰 ${q.money}`); add(`⚡ ${q.x}`); add(`⭐ 평판 ${q.rep}`); add(`휴식 수입 ${q.income}`); add(`🧑‍🌾 ${idle(q)}/${q.workers}`); add(`🃏 ${q.hand}`);
    q.partners.forEach((x) => add(`🤝 ${ICON[x]}`));
    q.unis.forEach((x) => add(`🎓 ${I.UNIS[x].name}`));
    for (const [k, n] of Object.entries(q.tok)) if (n) add(`🎟️ ${TOKS[k]} ${n}`);
    const wild = sum(q.wild);
    if (wild) add(`만능 표식 ${wild}`);
    if (q.cubes) add(`오카피 표식 ${q.cubes}`);
    if (q.waza) add(`특별 임무: ${q.waza === "S" ? "작은" : "큰"} 동물만`);
    if (!mineToo) q.order.forEach((a, i) => add(`${i + 1} ${ACTIONS[a].name}${q.up.includes(a) ? "★" : ""}${marksOn(q, a)}`));
    q.variants.forEach((x) => facts.append(button(`✨ ${I.VARIANTS[x].name}`, "z-chip", () => api.toast(I.VARIANTS[x].text))));
    const tags = el("div", "z-icons", ...Object.entries(q.icons).filter(([, n]) => n).map(([k, n]) => { const t = badge(k); t.append(` ${n}`); return t; }));
    const cards = el("div", "z-mini", ...q.played.map((id) => {
      const b = button("", `z-small ${CARDS[id].sp?.[0] ?? "sponsor"}`, () => { sfx("tap"); detail = id; draw(); });
      b.append(el("span", "", CARDS[id].pic), el("small", "", CARDS[id].name));
      return b;
    }));
    const m = MAPS[q.map];
    return el("section", "z-zoo", el("h3", "", mineToo ? "내 동물원" : `${nameOf(look)}의 동물원`, el("small", "", `${m.name}${m.text ? `: ${m.text}` : ""}`)), map, facts, tags, cards);
  }
  const marksOn = (q, a) => `${q.venom.includes(a) ? "☠️" : ""}${"⛓️".repeat(q.tight[a] ?? 0)}${q.mult[a] ? `✖${q.mult[a] + 1}` : ""}`;

  /* 지을 자리 미리보기 */
  function ghostNow() {
    const e = me?.ask;
    let all, kind;
    if (e?.spots) { all = e.spots; kind = e.kind; }
    else if (e?.grow) { all = e.grow.map((x) => x[1]); kind = "grow"; }
    else if (myTurn() && mode?.a === "build" && mode.kind) { kind = mode.kind; all = me.kinds.find((k) => k.k === kind)?.spots ?? []; }
    else return null;
    const id = `${kind}/${v.n}`;
    if (mode?.ghost !== id) mode = { ...(mode ?? {}), ghost: id, cells: all[0] ?? null };
    return { kind, all, cells: mode.cells };
  }
  // 누른 칸을 덮는 자리들을 차례로 돌려 본다
  function turn(cell) {
    const g = ghostNow(), can = g.all.filter((c) => c.includes(cell));
    if (!can.length) { sfx("bad"); api.toast("그 칸에는 놓을 수 없어요. 지은 곳에 이어서 놓아 주세요."); return; }
    const i = can.findIndex((c) => c.join() === g.cells?.join());
    mode.cells = can[(i + 1) % can.length]; mode.at = cell;
    sfx("pick"); buzz(8); draw();
  }
  function spinner() { const b = button("돌리기", "plain", spin); b.disabled = !ghostNow()?.cells; return b; }
  function spin() {
    const g = ghostNow();
    if (g.cells) turn(mode.at !== undefined && g.cells.includes(mode.at) ? mode.at : g.cells[0]);
  }

  /* ── 카드 자리 ── */
  function cardsTab() {
    const box = el("section", "z-cards"), ask = me?.ask, pool = ask?.pool && !SHOWN.includes(ask.k) ? ask.pool : null;
    const fitKind = mode && { animals: "animal", sponsors: "sponsor" }[mode.a];
    const ready = (id) => fitKind === CARDS[id].t && !why(id) && extra(id) !== null;
    if (me) {
      const row = el("div", "z-row", ...me.hand.map((id) => {
        if (pool && (ask.k === "start" || pool.includes(id))) return card(id, { on: picks.includes(id), onclick: () => togglePick(id, ask) });
        return card(id, { glow: ready(id), dim: pool ? !pool.includes(id) && pool.some((c) => me.hand.includes(c)) : fitKind && !ready(id) });
      }));
      box.append(el("h3", "", `손패 ${me.hand.length}장`, el("small", "", `휴식 때 ${me.limit}장까지 남아요`)), me.hand.length ? row : el("p", "z-none", "손패가 없어요. 카드 행동으로 뽑아 보세요."));
    }
    if (v.phase !== "start") {
      const r = p ? I.reach(p.rep) : 0, take = mode?.a === "cards" && myTurn();
      box.append(el("h3", "", "진열대", el("small", "", p ? `평판 ${p.rep}: 앞 ${r}칸까지 닿아요` : `덱 ${v.deck}장`)),
        el("div", "z-row shelf", ...v.display.map((id, i) => (id === null ? el("div", "z-hole", el("em", "z-n", `${i + 1}`)) : card(id, {
          n: String(i + 1), on: picks.includes(id), dim: pool ? !pool.includes(id) : p && !take && i >= r,
          glow: pool ? pool.includes(id) : ready(id),
          onclick: pool?.includes(id) ? () => togglePick(id, ask) : take ? () => tapShelf(id) : undefined,
        })))));
    }
    // 진열대에서 골라야 하면 진열대를 먼저 보여 준다
    if (pool && me && !pool.some((id) => me.hand.includes(id))) box.append(...[...box.children].slice(0, 2));
    return box;
  }
  function togglePick(id, ask) {
    const most = ask.hi;
    if (picks.includes(id)) picks = picks.filter((x) => x !== id);
    else if (picks.length < most) picks.push(id);
    else if (most === 1) picks = [id];
    else { sfx("bad"); return; }
    sfx("pick"); buzz(8); draw();
  }
  function tapShelf(id) {
    const [n] = I.drawOf(isUp("cards"), force()), most = Math.max(isUp("cards") && near().includes(id) ? n : 0, force() >= me.snapat ? 1 : 0);
    if (picks.includes(id)) picks = picks.filter((x) => x !== id);
    else if (!most) { detail = id; }
    else if (picks.length >= most || (picks.length && !near().includes(picks[0]))) picks = [id];
    else picks.push(id);
    sfx("pick"); draw();
  }

  /* ── 협회와 사업 ── */
  function assoc() {
    const box = el("section", "z-assoc"), on = mode?.a === "assoc" && myTurn(), up = p && (me ? isUp("assoc") : p.up.includes("assoc")), help = on ? mode.help ?? 0 : 0;
    const costOfTask = (t) => Math.max(0, (me?.tasks?.[t] ?? I.TASKS[t]) - 2 * help);
    const block = (t) => {
      if (!on) return "";
      const used = p.used[t] ?? 0;
      if (v.cur?.did.includes("donate") || v.cur?.did.length && !up) return "더 할 수 없어요";
      if (v.cur?.did.includes(t)) return "이번에 이미 했어요";
      if (used >= 3) return "휴식 뒤에 다시 할 수 있어요";
      if (idle(p) < (used ? 2 : 1) + help) return `직원 ${(used ? 2 : 1) + help}명 필요`;
      if (costOfTask(t) > limit()) return `힘 ${costOfTask(t)} 필요`;
      return "";
    };
    const act = (m) => go({ type: "assoc", ...m, ...(help ? { help } : {}) });
    const task = (t, title, text, ...more) => {
      const no = block(t);
      return el("div", `z-task${on && !no ? " open" : ""}`, el("b", "z-pow", p ? costOfTask(t) : I.TASKS[t]), put(el("div", ""), el("strong", "", title), el("small", "", no || text), ...more));
    };
    const chip = (label, ok, fn) => { const b = button(label, "z-chip", fn); b.disabled = !ok; return b; };
    const ok = (t) => on && !block(t);
    const lands = me?.partner ?? v.partners, unis = me?.uni ?? v.unis;
    const uniChips = mode?.uni ? v.kindleft.map((k) => chip(ICON[k], ok("uni"), () => act({ task: "uni", uni: "kind", kind: k })))
      : (on ? unis : v.unis).map((x) => chip(`${I.UNIS[x].name}: ${I.UNIS[x].text}`, ok("uni"), () => (x === "kind" ? (mode.uni = 1, draw()) : act({ task: "uni", uni: x }))));
    box.append(el("h3", "", "협회", p && el("small", "", `쉬는 직원 ${idle(p)}명 / ${p.workers}명`)),
      el("div", "z-tasks",
        task("rep", "이름 알리기", "평판 2", ok("rep") && chip("평판 쌓기", true, () => act({ task: "rep" }))),
        task("partner", "협력 동물원", up ? "그 대륙 동물이 돈 3 싸져요" : "그 대륙 동물이 돈 3 싸져요 (두 곳까지)", el("span", "z-chips", ...(on ? lands : v.partners).map((x) => chip(ICON[x], ok("partner"), () => act({ task: "partner", land: x }))))),
        task("uni", "대학", mode?.uni ? "연구할 종을 골라 주세요" : "연구 표시나 평판을 얻어요 (세 곳까지)", el("span", "z-chips", ...uniChips)),
        el("div", "z-task", el("b", "z-pow", "💝"), put(el("div", ""), el("strong", "", "기부"), el("small", "", "강화한 협회에서 일을 하나 한 뒤 보전 1을 얻어요"),
          on && up && chip(`돈 ${me.donate} 기부하기`, v.cur?.did.length && !v.cur.did.includes("donate") && p.money >= me.donate, () => go({ type: "assoc", task: "donate" })),
          on && up && alt("assoc") === 4 && chip("기부 대신 카드 1장", v.cur?.did.length && !v.cur.did.includes("donate"), () => go({ type: "assoc", task: "donate", card: 1 }))))));
    const no = block("project");
    const list = [...v.base, ...v.projects];
    const extraCards = me ? [...me.hand, ...(up ? near() : [])].filter((id) => CARDS[id].t === "project").map((id) => ({ id, by: [null, null, null], own: true })) : [];
    put(box, el("h3", "", "보전 사업", el("small", "", on && no ? no : `힘 ${costOfTask("project")}`)),
      on && !no && !up && alt("assoc") === 2 && p.workers < 4 && idle(p) > 1 && chip("사업 대신 직원 1명 늘리기", true, () => act({ task: "project", hire: 1 })),
      el("div", "z-projects", ...[...list, ...extraCards].map((t) => project(t, on && !no))));
    box.append(el("h3", "", "보전 보상", el("small", "", "먼저 닿은 사람이 골라요")), el("div", "z-facts", ...[5, 8].map((n) => el("span", "", `🌿${n}: 돈 5${v.tiles[n].map((t) => ` / ${I.tile(t)}`).join("")}`)),
      ...(v.tiles[16]?.length ? [el("span", "", `⭐15를 넘으면: ${I.tile(v.tiles[16][0])}`)] : [])));
    if (me && !v.over) box.append(el("h3", "", "나만 보는 마지막 목표"), el("div", "z-goals", ...me.finals.map(goal)));
    return box;
  }
  function goal(f) {
    const c = I.FINALS[f.id];
    return el("div", "z-goal", el("strong", "", c.name), el("small", "", `${c.text} ${c.now.join(" / ")}이면 보전 1 / 2 / 3 / 4`), el("em", "", `지금 ${f.n}, 보전 ${f.cons}`));
  }
  function project(t, open) {
    const c = CARDS[t.id], have = me?.tally[t.id] ?? 0, done = seat !== null && t.by.includes(seat);
    const levels = el("div", "z-levels", ...c.levels.map((l, i) => {
      const fits = me?.levels?.[t.id]?.[i], by = t.by[i], ok = open && by === null && (Array.isArray(fits) ? fits.length > 0 : fits) && (!done || c.kind === "release" && p.played.includes("s224"));
      const b = button("", `z-level${ok ? " ok" : ""}${mode?.project === t.id && mode.level === i ? " on" : ""}`, () => { sfx("pick"); mode = { ...mode, project: t.id, level: i, slot: null, animal: null }; draw(); });
      b.disabled = !ok;
      put(b, el("small", "", I.levelText(c, l)), el("b", "", `🌿${l[1]}`), l[2] > 0 && el("small", "", `⭐${l[2]}`), l[3] && el("small", "", I.effects(l[3])));
      if (by !== null) { const m = el("i", "z-token", by < 0 ? "🔒" : nameOf(by).slice(0, 2)); if (by >= 0) m.style.background = COLORS[by]; b.append(m); }
      return b;
    }));
    const row = el("div", `z-project${done ? " done" : ""}`, el("span", "z-pic", c.pic), el("div", "", el("strong", "", c.name, t.own && el("em", "", me.hand.includes(t.id) ? " 손패" : ` 진열대 (돈 ${slotNo(t.id)})`)),
      el("small", "", `${I.condition(c)}${me && !["release", "breed"].includes(c.kind) ? ` · 지금 ${have}` : ""}`), levels));
    row.dataset.project = t.id;
    return row;
  }

  /* ── 아래: 내 형편, 행동 카드, 지금 할 일 ── */
  function dock() {
    const box = el("section", "z-dock");
    if (v.over) return result();
    if (!me) { box.append(el("p", "z-say", say())); return box; }
    const res = el("div", "z-res", ...[["money", p.money], ["x", p.x], ["rep", p.rep], ["appeal", p.appeal], ["cons", p.cons]].map(([k, n]) => {
      const s = el("span", "", RES[k], el("b", "", n)); s.dataset.res = k; s.title = I.RESNAME[k]; return s;
    }));
    const q = v.players[own()], back = v.allow?.back;
    const row = el("div", "z-acts", ...q.order.map((a, i) => {
      const now = v.cur?.a === a || (!v.cur && mode?.a === a && !me.ask);
      const b = button("", `z-act${now ? " on" : ""}${q.up.includes(a) ? " up" : ""}`, () => start(a));
      b.dataset.act = a;
      b.disabled = !myTurn() || back || (v.cur && v.cur.a !== a) || (v.allow && !v.allow.only.includes(a));
      put(b, el("b", "", i + 1), el("span", "", ACTIONS[a].pic), el("small", "", ACTIONS[a].name), marksOn(q, a) && el("em", "z-curse", marksOn(q, a)));
      return b;
    }));
    box.append(res, row, el("div", "z-work", ...[work()].flat().filter(Boolean)));
    return box;
  }
  function start(a) {
    if (mode?.a === a && !v.cur) { cancel(); return; }
    sfx("pick"); buzz(10);
    mode = { a, x: 0 }; picks = []; look = seat;
    tab = { build: "zoo", cards: "cards", animals: "cards", sponsors: "cards", assoc: "assoc" }[a];
    if (a === "build") mode.kind = kindList().find((k) => !k.no)?.k ?? null;
    draw();
    show();
  }
  // 할 일이 있는 자리를 화면 위로 올린다
  function show() {
    const wide = innerWidth >= 900, at = wide ? (tab === "assoc" ? root.querySelector(".z-assoc") : document.body) : root;
    scrollTo({ top: Math.max(0, at.getBoundingClientRect().top + scrollY - 6), behavior: "smooth" });
  }
  function cancel() { mode = v.cur ? { a: v.cur.a, x: 0 } : null; picks = []; sfx("tap"); draw(); }
  function kindList() {
    return me.kinds.map((k) => ({ ...k, no: k.how !== "plain" && k.how ? (k.cost > p.money ? "돈 부족" : k.spots.length ? "" : "자리 없음")
      : k.no ? (v.cur ? (v.cur.did.includes(k.k) ? "이미 지음" : `힘 ${k.size}`) : `힘 ${k.size}`) : k.size > limit("build") ? `힘 ${k.size}` : k.cost > p.money ? "돈 부족" : k.spots.length ? "" : "자리 없음" }));
  }
  function say() {
    if (v.phase === "start") return `${v.wait.map(nameOf).join(", ")} 님이 첫 카드를 고르고 있어요.`;
    if (v.wait.length && v.wait[0] !== v.turn) return `${v.wait.map(nameOf).join(", ")} 님이 고르고 있어요.`;
    return `${nameOf(v.turn)} 님의 차례예요.`;
  }
  const bar = (...kids) => el("div", "z-bar", ...kids);
  const main = (text, ok, fn) => { const b = button(text, "primary", fn); b.disabled = !ok; return b; };

  function sides() {
    return (me.sides ?? []).length > 0 && el("div", "z-sides", ...me.sides.map((k) => button(SIDES[k], "z-chip", () => send({ type: "side", k }))));
  }
  function work() {
    if (me.ask) return askPanel(me.ask);
    if (!myTurn()) return el("p", "z-say", say());
    if (v.allow?.back) return [el("p", "z-say mine", "배수 표식으로 힘 토큰을 1개 더 받을 수 있어요"), bar(button("그만두기", "plain", () => send({ type: "done" })), main("힘 토큰 받기", true, () => send({ type: "token", a: v.allow.only[0] })))];
    if (!mode) {
      const text = v.allow ? (v.allow.own != null ? `${nameOf(v.allow.own)} 님의 행동 카드 하나를 쓸 수 있어요.` : `${v.allow.only.map((a) => ACTIONS[a].name).join(", ")} 행동을 한 번 더 할 수 있어요.`)
        : v.last !== null ? "마지막 차례예요! 행동 카드를 골라 주세요." : "행동 카드를 고르거나, 밝은 카드를 끌어다 놓으세요.";
      return [el("p", "z-say mine", text), v.allow && bar(button("하지 않기", "plain", () => send({ type: "done" }))), sides()];
    }
    const a = mode.a, up = isUp(a), out = [], head = el("div", "z-line", el("strong", "", `${ACTIONS[a].name} · 힘 ${v.cur && a !== "animals" && a !== "cards" ? `${v.cur.left} 남음` : a === "animals" || a === "cards" ? force() : limit()}`));
    if (!v.cur) {
      const less = button("−", "z-step", () => { mode.x--; picks = []; sfx("tap"); draw(); }), more = button("＋", "z-step", () => { mode.x++; picks = []; sfx("tick", mode.x / 5); draw(); });
      less.disabled = !mode.x; more.disabled = mode.x >= p.x;
      less.setAttribute("aria-label", "힘 토큰 빼기"); more.setAttribute("aria-label", "힘 토큰 보태기");
      head.append(less, el("span", "", `⚡${mode.x}`), more, button("취소", "link", cancel));
    } else if (a !== "cards") head.append(button("마치기", "plain small", () => send({ type: "done" })));
    out.push(head);
    if (a === "build") {
      const list = kindList(), g = ghostNow();
      out.push(el("div", "z-kinds", ...list.map(({ k, cost, no, how }) => {
        const b = button("", `z-kind${mode.kind === k ? " on" : ""}`, () => { mode.kind = k; sfx("pick"); draw(); });
        b.append(el("b", "", KINDS[k].name), el("small", "", no || `💰${cost}${how === "bonus" ? " 특기" : how === "twin" ? " 하나 더" : ""}`)); b.disabled = !!no; return b;
      })));
      const chosen = list.find((x) => x.k === mode.kind && !x.no), wet = chosen && alt("build") === 4 && g?.cells?.some((c) => MAPS[p.map].land[c] !== "." );
      const cost = chosen && chosen.cost + (wet && !p.played.includes("s219") ? (up ? -2 : 2) : 0);
      out.push(bar(spinner(), main(chosen ? `짓기 · 돈 ${cost}` : "짓기", chosen && g?.cells, () => go({ type: "build", kind: mode.kind, cells: mode.cells }))));
    } else if (a === "cards") {
      const [n, drop0] = I.drawOf(up, force()), drop = alt("cards") === 1 ? 0 : drop0, snap = force() >= me.snapat, far = picks.length && !picks.every((c) => near().includes(c));
      if (alt("cards") === 2 && !v.cur) out.push(bar(main("먼저 카드 뒤적이기", true, () => go({ type: "cards" }))));
      else {
        const text = picks.length && up && !far ? `${picks.length}장 가져오고 ${n - picks.length}장 뽑기` : `덱에서 ${n}장 뽑기`, b = [];
        if (snap) b.push(main(picks.length === 1 ? "골라 갖기" : "진열대에서 고르기", picks.length === 1, () => go({ type: "cards", snap: picks[0] })));
        b.push(main(text, !far, () => go({ type: "cards", ...(up && picks.length ? { pick: picks } : {}) })));
        out.push(el("small", "z-hint", `${drop ? "뽑은 뒤 1장을 버려요. " : ""}휴식이 2칸 다가와요.`), bar(...b));
      }
    } else if (a === "animals") {
      if (mode.card) out.push(el("p", "z-hint", `${josa(CARDS[mode.card].name, "이", "가")} 살 곳을 지도에서 눌러 주세요.`), bar(button("다른 동물", "plain", () => { mode = { a, x: mode.x }; tab = "cards"; draw(); })));
      else {
        const c = limit();
        out.push(el("p", "z-hint", c ? `빛나는 카드를 꾹 눌러 우리로 끌어오세요. ${v.cur?.plus ? "작은 동물 " : ""}${c}마리까지예요.` : "힘이 2는 되어야 해요. 힘 토큰을 보태 보세요."));
      }
    } else if (a === "sponsors") {
      const m = (v.cur ? v.cur.power : force()) * (up ? 2 : 1);
      if (!v.cur || v.cur.left > 0 && !(v.cur.did.length && !up)) out.push(el("p", "z-hint", v.cur?.did.length ? "후원 카드를 더 낼 수 있어요." : "빛나는 후원 카드를 끌어 올리거나 돈을 받아요."));
      if (!v.cur || !v.cur.did.length) out.push(bar(alt(a) > 0 && alt(a) !== 2 && !v.cur && button("특기 먼저", "plain", () => go({ type: "sponsors", open: 1 })), main(`돈 ${m} 받기 · 휴식 ${v.cur ? v.cur.power : force()}칸`, true, () => go({ type: "sponsors", money: true }))));
    } else out.push(...assocWork());
    out.push(sides());
    if (!v.cur && !mode.card && !mode.project && p.x < 5 && (!v.allow || v.allow.own != null)) out.push(button(`행동 대신 힘 토큰 1개 받기 (${ACTIONS[a].name} 카드는 1번으로)`, "link z-alt", () => send({ type: "token", a })));
    return out;
  }
  function assocWork() {
    if (!mode.project) {
      const out = [el("p", "z-hint", "협회 칸에서 할 일이나 사업의 단계를 눌러 주세요.")], help = mode.help ?? 0;
      if (alt("assoc") === 2 && isUp("assoc")) {
        const less = button("−", "z-step", () => { mode.help = help - 1; draw(); }), more = button("＋", "z-step", () => { mode.help = help + 1; draw(); });
        less.disabled = !help; more.disabled = help + 1 >= idle(p);
        out.push(el("div", "z-line", el("strong", "", "직원 더 보내기 (힘 2씩 덜 들어요)"), less, el("span", "", `${help}`), more));
      }
      if (alt("assoc") === 4 && !isUp("assoc") && !v.cur && force() >= 5) out.push(bar(main("이 카드를 1번에 두고 다른 행동 하기", true, () => go({ type: "assoc", task: "swap" }))));
      return out;
    }
    const c = CARDS[mode.project], out = [], slots = MAPS[p.map].slots;
    if (c.kind === "release") {
      const zoo = me.levels[mode.project][mode.level];
      out.push(el("p", "z-hint", "자연으로 돌려보낼 동물"), el("div", "z-kinds", ...zoo.map((id) => {
        const b = button("", `z-kind${mode.animal === id ? " on" : ""}`, () => { mode.animal = id; sfx("pick"); draw(); });
        b.append(el("b", "", `${CARDS[id].pic} ${CARDS[id].name}`), el("small", "", `매력 -${CARDS[id].appeal}`)); return b;
      })));
    }
    out.push(el("p", "z-hint", "표식을 떼고 받을 보상"), el("div", "z-kinds", ...slots.map((s, i) => {
      if (p.slots.includes(i)) return null;
      const b = button("", `z-kind${mode.slot === i ? " on" : ""}`, () => { mode.slot = i; sfx("pick"); draw(); });
      b.append(el("b", "", I.effects(s.do)), el("small", "", s.every ? "지금과 휴식마다" : "한 번")); return b;
    })), bar(button("다시 고르기", "plain", () => { mode = { a: "assoc", x: mode.x }; draw(); }), main(`후원하기 · 보전 ${c.levels[mode.level][1]}`, mode.slot != null && (c.kind !== "release" || mode.animal),
      () => go({ type: "assoc", task: "project", card: mode.project, level: mode.level, slot: mode.slot, ...(mode.animal ? { animal: mode.animal } : {}), ...(mode.help ? { help: mode.help } : {}) }))));
    return out;
  }

  /* 골라야 하는 일들 */
  // 글로 고르는 물음: [제목, 보기 하나의 [이름, 설명], 건너뛰기 단추]
  function optAsk(e) {
    const res = (x) => [x === "x" ? "힘 토큰 1개 내기" : "돈 5 내기"], act = (a) => [`${ACTIONS[a].pic} ${ACTIONS[a].name}`, `지금 ${p.order.indexOf(a) + 1}번 자리`];
    return {
      map: () => ["동물원 지도를 골라 주세요", (x) => { const m = MAPS.find((q) => q.id === x); return [m.name, m.text]; }],
      pick: () => ["가질 특기 카드 1장. 나머지는 옆 사람에게 가요", (x) => [`${ACTIONS[I.VARIANTS[x].a].pic} ${I.VARIANTS[x].name}`, I.VARIANTS[x].text]],
      up: () => ["강화할 행동을 골라 주세요", (x) => (x === "worker" ? ["🧑‍🌾 직원 한 명 늘리기", "강화 대신 협회에 보낼 직원을 늘려요"] : [`${ACTIONS[x].pic} ${ACTIONS[x].name}`, ACTIONS[x].up])],
      tile: () => [e.at === 16 ? "평판이 끝에 닿았어요. 보상을 골라 주세요" : `보전 ${e.at}에 닿았어요. 보상을 골라 주세요`, (x) => [x === "money" ? "돈 5" : x === "appeal" ? "매력 1" : I.tile(x)]],
      partner: () => ["협력 동물원을 골라 주세요", (x) => [ICON[x]], "받지 않기"],
      uni: () => ["대학을 골라 주세요", (x) => { const [u, k] = x.split(":"); return [`${I.UNIS[u].name}${k ? `: ${ICON[k]}` : ""}`, k ? "" : I.UNIS[u].text]; }, "받지 않기"],
      posture: () => ["무료로 지을 건물", (x) => [KINDS[x].name], "짓지 않기"],
      boost: () => [`${ACTIONS[e.a]?.name} 카드를 옮길 수 있어요`, (x) => [`${x}번 자리로`], "그대로 두기"],
      clever: () => [`1번 자리로 옮길 행동 카드${e.fee ? ` (돈 ${e.fee})` : ""}`, act, "그대로 두기"],
      mult: () => ["배수 표식을 놓을 행동 카드", act, "놓지 않기"],
      pilfer: () => [`${nameOf(e.to)} 님에게 무엇을 줄까요?`, (x) => [x === "card" ? "손패 1장 (무작위)" : "돈 5"]],
      trade: () => ["무엇을 내고 맞바꿀까요?", (x) => [x === "x" ? "힘 토큰 1개 내고 돈 5 받기" : "돈 5 내고 힘 토큰 1개 받기"], "그만두기"],
      fame: () => ["평판 1을 무엇으로 살까요?", res, "그만두기"],
      treat: () => ["돈 2로 매력 1을 살까요?", () => ["돈 2 내기"], "그만두기"],
      gift: () => ["기부할까요?", () => ["돈을 내고 보전 1 얻기"], "그만두기"],
      based: () => ["가져올 보전 사업", (x) => [CARDS[x].name, I.condition(CARDS[x])], "받지 않기"],
      shift: () => ["불러올 직원이 간 곳", (x) => [{ rep: "이름 알리기", partner: "협력 동물원", uni: "대학", project: "보전 사업" }[x]], "그만두기"],
      waza: () => ["어느 쪽 동물을 맡을까요? 다른 쪽은 더 들일 수 없어요", (x) => (x === "S" ? ["작은 동물", "들일 때마다 매력 2"] : ["큰 동물", "들일 때마다 매력 4"])],
      bonus: () => ["더 받을 칸 보상", (x) => [I.effect(MAPS[p.map].bonus[x])], "받지 않기"],
      glided: () => ["바다 표시 하나의 보상", (x) => [{ rep: "평판 1", appeal: "매력 2", kiosk: "무료 매점" }[x]], "그만두기"],
      symbone: () => ["따라 할 재주", (x) => [I.effect(CARDS[e.card].do[x])], "그만두기"],
    }[e.k]?.() ?? ["하나를 골라 주세요", (x) => [x], "건너뛰기"];
  }
  function askPanel(e) {
    const title = (t) => el("p", "z-say mine", t), choose = (m) => send({ type: "choose", ...m });
    const row = (t, small, fn, on) => { const b = button("", `z-choice${on ? " on" : ""}`, fn); put(b, el("b", "", t), small && el("small", "", small)); return b; };
    const skip = (t) => button(t, "plain", () => choose({ skip: true })), ok = picks.length >= e.lo && picks.length <= e.hi;
    if (e.k === "start") return [title("카드에서 남길 4장을 골라 주세요"), bar(main(`이 4장으로 시작 (${picks.length}/4)`, picks.length === 4, () => choose({ ids: me.hand.filter((c) => !picks.includes(c)) })))];
    if (e.k === "variant") return [title("쓸 특기 행동 2장을 골라 주세요. 서로 다른 행동이어야 해요"), el("div", "z-choices", ...e.ids.map((id) => {
      const x = I.VARIANTS[id]; return row(`${ACTIONS[x.a].pic} ${x.name}`, x.text, () => togglePick(id, e), picks.includes(id));
    })), bar(main(`고르기 (${picks.length}/2)`, picks.length === 2 && I.VARIANTS[picks[0]].a !== I.VARIANTS[picks[1]].a, () => choose({ ids: picks })))];
    if (e.k === "final") return [title(`버릴 마지막 목표 ${e.lo}장`), el("div", "z-choices", ...me.finals.filter((f) => e.pool.includes(f.id)).map((f) => row(I.FINALS[f.id].name, `${I.FINALS[f.id].text} ${I.FINALS[f.id].now.join("/")} (지금 ${f.n}, 보전 ${f.cons})`, () => togglePick(f.id, e), picks.includes(f.id)))),
      bar(main(`버리기 (${picks.length}/${e.lo})`, ok, () => choose({ ids: picks })))];
    if (e.pool) {
      const [t, yes, none] = CARD_ASKS[e.k] ?? ["카드를 골라 주세요", "고르기", "그만두기"], out = [title(`${t}${e.hi > 1 && e.hi < 9 ? ` (${e.hi}장${e.lo < e.hi ? "까지" : ""})` : ""}`)];
      if (SHOWN.includes(e.k)) out.push(el("div", "z-row", ...(e.k === "show" ? e.ids : e.pool).map((id) => card(id, { on: picks.includes(id), dim: !e.pool.includes(id), onclick: e.pool.includes(id) ? () => togglePick(id, e) : undefined }))));
      const cost = e.k === "market" && picks[0] ? ` · 돈 ${me.play[picks[0]].size}` : "";
      out.push(bar(picks.length === 1 && button("자세히", "plain", () => { detail = picks[0]; draw(); }), main(!picks.length && none ? none : `${yes}${cost}${e.hi > 1 && e.hi < 9 ? ` (${picks.length}/${e.hi})` : ""}`, ok, () => choose({ ids: picks }))));
      return out;
    }
    if (e.opts) { const [t, say1, none] = optAsk(e); return [title(t), el("div", "z-choices", ...e.opts.map((x) => { const [a, b] = say1(x); return row(a, b, () => { sfx("pick"); choose({ v: x }); }); })), none && bar(skip(none))]; }
    if (e.rooms) return [title(e.k === "move" ? "옮길 건물을 지도에서 눌러 주세요" : "없앨 빈 우리를 지도에서 눌러 주세요"), bar(skip("그만두기"))];
    const g = ghostNow();
    if (e.grow) return [title("1칸 키울 우리를 지도에서 골라 주세요"), bar(skip("그만두기"), main("키우기", g?.cells, () => choose({ v: e.grow.findIndex((x) => x[1].join() === g.cells.join()) })))];
    return [title(`${josa(KINDS[e.kind].name, "을", "를")} ${e.k === "put" ? "놓을 곳을 눌러 주세요" : "무료로 지어요. 그림자를 끌어 옮기세요"}`), bar(!e.must && skip("건너뛰기"), spinner(), main("짓기", g?.cells, () => choose({ cells: mode.cells })))];
  }

  /* 카드 크게 보기 */
  function sheet() {
    if (!detail) return null;
    const id = detail, c = CARDS[id], close = () => { detail = null; draw(); };
    const kids = [el("div", "z-sheethead", el("span", "z-pic", c.pic), el("div", "", el("h3", "", c.name), el("span", "z-tags", ...iconsOf(c).map(badge))), c.t === "animal" && el("b", "", `💰${costOf(id)}`)),
      el("dl", "", ...I.lines(c).flatMap(([a, b]) => [el("dt", "", a), el("dd", "", b)]))];
    const act = el("div", "z-bar", button("닫기", "plain", close));
    if (myTurn() && c.t !== "project" && (me.hand.includes(id) || v.display.includes(id)) && (!v.cur || v.cur.a === (c.t === "animal" ? "animals" : "sponsors"))) {
      const no = why(id), x = no ? 0 : extra(id), more = x - (mode?.x ?? 0);
      if (no || x === null) kids.push(el("p", "z-hint", no || "힘이 모자라요. 힘 토큰도 부족해요."));
      else act.append(main(`${c.t === "animal" ? "들이기" : "후원받기"}${more > 0 ? ` · 힘 토큰 ${x}` : ""}${costOf(id) ? ` · 돈 ${costOf(id)}` : ""}`, true, () => use(id, x)));
    } else if (myTurn() && c.t === "project" && me.hand.includes(id)) kids.push(el("p", "z-hint", "협회 행동의 보전 사업으로 쓸 수 있어요."));
    const back = el("div", "z-back", el("div", "z-sheet", ...kids, act));
    back.onclick = (e) => { if (e.target === back) close(); };
    return back;
  }
  function use(id, x) {
    const c = CARDS[id], a = c.t === "animal" ? "animals" : "sponsors";
    detail = null; look = seat;
    mode = { a, x: v.cur ? 0 : x, card: id };
    if (c.t === "animal") {
      if (me.house[id].length === 1) { house(me.house[id][0]); return; }
      tab = "zoo"; draw(); show();
    } else go({ type: "sponsors", card: id });
  }
  async function house(b) {
    const m = { type: "animals", card: mode.card, house: b };
    tab = "zoo"; draw();
    if (!gone && !(await go(m))) { mode = v.cur ? { a: v.cur.a, x: 0 } : { a: "animals", x: mode?.x ?? 0 }; tab = "cards"; draw(); }
  }

  /* ── 끌어서 놓기 ── */
  // 카드를 집었을 때 놓을 곳. 놓을 수 없는 카드면 까닭을 알려 준다
  function plan(node) {
    const id = node.dataset.card, c = CARDS[id], e = me?.ask;
    if (detail || !mine() || !c || node.closest(".z-work")) return null;
    const box = (pic, title, drop) => {
      const spot = el("div", "z-spot", el("span", "z-pic", pic), el("b", "", title));
      return { zone: el("div", "z-dropzone", spot), spots: () => [{ node: spot, value: 0 }], drop: (_, rect) => { landed = rect; drop(); } };
    };
    if (e) {
      if (!e.pool?.includes(id) || e.k === "start") return null;
      const yes = CARD_ASKS[e.k]?.[1] ?? "고르기", pic = { 가지기: "🖐️", 버리기: "🗑️", 팔기: "💰", "버리고 돈 4": "💰", "표식 놓기": "📍", 내기: "🤝", 품기: "🎫", 바꾸기: "🔄" }[yes] ?? "👇";
      if (e.hi > 1) return picks.includes(id) ? null : box(pic, `${yes} (${picks.length + 1}/${e.hi})`, () => togglePick(id, e));
      return box(pic, yes, () => send({ type: "choose", ids: [id] }));
    }
    const no = (text) => { sfx("bad"); shake(node, 0.5); api.toast(text); return null; };
    const shelf = v.display.includes(id);
    if (shelf && (mode?.a === "cards" || !isUp(c.t === "animal" ? "animals" : "sponsors") || c.t === "project")) {
      const x = mode?.a === "cards" ? mode.x : 0;
      if (v.cur && v.cur.a !== "cards" || v.allow && !v.allow.only.includes("cards")) return null;
      if (isUp("cards") && near().includes(id)) return picks.includes(id) ? null : box("🖐️", "가져올 카드로 고르기", () => { if (mode?.a !== "cards") start("cards"); tapShelf(id); });
      if ((v.cur ? v.cur.power : me.base.cards[x]) < me.snapat) return no(`진열대 카드는 카드 행동의 힘이 ${me.snapat}일 때 가져올 수 있어요.`);
      return box("🖐️", "내 손패로", () => { mode = { a: "cards", x }; go({ type: "cards", snap: id }); });
    }
    if (c.t === "project") {
      if (v.cur && v.cur.a !== "assoc" || !me.levels[id]?.some((x) => (Array.isArray(x) ? x.length : x))) return no("아직 이 사업의 조건을 채우지 못했어요.");
      return box("🌿", "보전 사업으로 내기", () => { if (mode?.a !== "assoc") start("assoc"); tab = "assoc"; draw(); root.querySelector(`[data-project="${id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" }); });
    }
    const reason = why(id), x = reason ? 0 : extra(id);
    if (reason || x === null) return no(reason || "힘이 모자라요. 힘 토큰도 부족해요.");
    const cost = costOf(id) ? ` · 💰${costOf(id)}` : "", more = !v.cur && x ? ` · ⚡${x}` : "";
    if (c.t === "sponsor") return box("🤝", `후원받기${cost}${more}`, () => use(id, x));
    const map = M.draw(p, { rooms: me.house[id] });
    return {
      zone: el("div", "z-dropzone map", el("b", "", `${c.name}: 빛나는 우리에 내려놓으세요${cost}${more}`), map),
      spots: () => [...map.querySelectorAll(".pick")].map((n) => ({ node: n, value: Number(n.dataset.b) })),
      drop: (b, rect) => { landed = rect; look = seat; mode = { a: "animals", x: v.cur ? 0 : x, card: id }; house(b); },
      miss: () => api.toast("빛나는 우리 위에서 놓아 주세요."),
    };
  }
  const drag = createDrag(root, plan);

  function result() {
    const order = v.result.map((_, s) => s).sort((a, b) => v.result[b].score - v.result[a].score);
    return el("section", "z-result", el("h3", "", v.winners?.length ? "" : "마지막 계산"), ...order.map((s, i) => {
      const r = v.result[s];
      const box = el("div", `z-end${room.winners?.includes(s) ? " win" : ""}`, el("div", "z-line", el("strong", "", `${i + 1}. ${nameOf(s)}`), el("b", "", `${r.score}점`)),
        el("small", "", `마지막 계산 전 ${r.before}점 · 원작 승점 ${r.score - 114} · 매력 ${v.players[s].appeal}, 보전 ${v.players[s].cons}`),
        ...r.rows.map((x) => el("small", "", `${I.FINALS[x.id]?.name ?? CARDS[x.id].name}: ${[x.cons && `보전 ${x.cons}`, x.appeal && `매력 ${x.appeal}`].filter(Boolean).join(", ") || "없음"}`)));
      box.style.setProperty("--me", COLORS[s]);
      return box;
    }));
  }

  function draw() {
    if (gone) return;
    drag.cancel();
    const keep = ["z-kinds", "z-people"].map((c) => [c, root.querySelector(`.${c}`)?.scrollLeft ?? 0]);
    const y = scrollY;
    const tabs = el("nav", "z-tabs", ...Object.entries(TABS).map(([k, t]) => { const b = button(t, tab === k ? "on" : "", () => { sfx("tap"); tab = k; draw(); }); if (tab === k) b.setAttribute("aria-current", "true"); return b; }));
    const panes = { zoo: zoo(), cards: cardsTab(), assoc: assoc() };
    for (const k in panes) panes[k].classList.toggle("on", k === tab);
    // 좁은 화면에서는 고르는 동안 지도와 카드에 자리를 내준다
    const placing = !v.over && seat !== null && look === seat && tab === "zoo" && mine() && (!!ghostNow() || !!me.ask?.rooms || (mode?.card && CARDS[mode.card].t === "animal"));
    root.replaceChildren(el("div", `z-game${v.over ? " ended" : ""}${placing ? " placing" : myTurn() && mode ? " working" : ""}`, people(), v.over && result(), tabs, el("div", "z-panes", ...Object.values(panes)), !v.over && dock(), sheet()));
    for (const [c, x] of keep) { const e = root.querySelector(`.${c}`); if (e) e.scrollLeft = x; }
    scrollTo(0, y);
  }

  return {
    update(view, r) {
      const before = v, rects = before && {
        cards: Object.fromEntries([...root.querySelectorAll("[data-card]")].map((n) => [n.dataset.card, n.getBoundingClientRect()])),
      };
      if (v?.sea !== view.sea) I.setSea(view.sea);
      v = view; room = r; seat = r.seat; me = view.me; p = seat === null ? null : view.players[seat];
      const now = `${v.n}`, fresh = now !== key;
      if (first) look = seat ?? 0;
      if (fresh) {
        key = now; picks = []; detail = null;
        mode = v.cur && v.turn === seat ? { a: v.cur.a, x: 0 } : null;
        if (mode?.a === "build" && me.kinds) mode.kind = kindList().find((k) => !k.no)?.k ?? null;
        const ask = me?.ask ? `${me.ask.k}${v.n}` : "";
        if (ask && ask !== asked) {
          const onMap = me.ask.spots || me.ask.rooms || me.ask.grow;
          tab = me.ask.pool && !SHOWN.includes(me.ask.k) && !["final", "variant"].includes(me.ask.k) ? "cards" : onMap ? "zoo" : tab;
          look = onMap ? seat : look;
        }
        asked = ask;
        // 내가 방금 한 일은 내 동물원에서 보여 준다
        if (!me?.ask && v.ev.some((e) => ["build", "play"].includes(e.k) && e.s === seat)) { tab = "zoo"; look = seat; }
      }
      draw();
      if ((me?.ask?.spots || me?.ask?.rooms || me?.ask?.grow) && fresh) show();
      // 내 차례가 아닌데 내가 골라야 하면 아래 칸을 한 번 튕겨 알린다
      if (fresh && me?.ask && v.turn !== seat && !first) { sfx("pick"); pop(root.querySelector(".z-work")); }
      const from = landed;
      if (fresh) landed = null;
      const quiet = first || !before || !fresh;
      first = false;
      return quiet ? 0 : play({ root, v, before, rects, seat, look, nameOf, colors: COLORS, landed: from });
    },
    destroy() { gone = true; drag.destroy(); },
  };
}
