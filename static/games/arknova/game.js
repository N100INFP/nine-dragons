// 온누리 동물원 화면. 상태가 올 때마다 전체를 다시 그리고, 바뀐 것은 motion.js가 움직여 보여 준다.
import { el, button } from "/static/ui.js";
import { sfx, buzz } from "/static/fx.js";
import * as I from "./info.js";
import * as M from "./map.js";
import { play, gauge } from "./motion.js";
const { CARDS, KINDS, ACTIONS, ICON, RES } = I;

export const width = 1240;
export const rules = `<ul>
<li><b>목표</b>: 총점 100(설정에 따라 75, 50)에 먼저 닿는 동물원을 만들어요. 총점은 매력 🎫에 보전 🌿을 더한 값인데, 보전은 1이 2점, 10을 넘으면 1이 3점이에요.</li>
<li><b>차례</b>: 행동 카드 다섯 장 가운데 하나를 써요. 놓인 자리(1~5)가 그 행동의 힘이에요. 쓴 카드는 1번 자리로 가고 나머지가 한 칸씩 밀려 세져요. 힘 토큰 ⚡은 하나에 힘 1을 보태요.</li>
<li><b>건설</b>: 힘만큼 큰 건물 하나를 지어요(한 칸에 돈 2). 첫 건물은 지도 가장자리에, 다음부터는 이어서 지어요. 매점은 휴식 때 맞닿은 건물마다 돈 1, 쉼터는 바로 매력 1을 줘요. 매점끼리는 3칸 이상 떨어져야 해요.</li>
<li><b>동물</b>: 힘 2부터. 알맞은 빈 우리가 있으면 돈을 내고 들여요. 그 대륙의 협력 동물원이 있으면 돈 3이 싸요.</li>
<li><b>카드</b>: 덱에서 카드를 뽑아요. 힘이 5면 진열대에서 한 장을 골라 가질 수도 있어요. 휴식이 2칸 다가와요.</li>
<li><b>후원</b>: 힘만큼의 후원 카드를 내거나, 힘만큼 돈을 받고 휴식을 그만큼 당겨요.</li>
<li><b>협회</b>: 직원을 보내 평판(힘 2), 협력 동물원(3), 대학(4), 보전 사업(5)을 해요. 같은 일을 또 하려면 직원이 2명 필요해요.</li>
<li><b>보전 사업</b>: 조건을 채운 단계에 표식을 놓아 보전을 얻어요. 한 단계에 한 사람만, 한 사업에 한 번만이에요. 표식을 하나 뗄 때마다 그 아래 보상도 받아요.</li>
<li><b>휴식</b>: 휴식 칸이 다 차면 손패를 3장으로 줄이고, 매력에 따라 돈을 받고, 직원이 돌아와요.</li>
<li><b>행동 강화</b>: 보전 2, 평판 5, 두 번째 협력 동물원, 두 번째 대학에서 행동 카드를 하나씩 강화해요.</li>
<li><b>끝</b>: 누군가 목표에 닿으면 나머지가 한 번씩 더 하고, 숨겨 둔 마지막 목표까지 더해 총점이 높은 사람이 이겨요.</li>
<li><b>확장</b>: 대기실에서 바다 세계(수족관, 바다 동물, 해양 대학)와 특기 행동(저마다 다른 행동 두 장)을 켤 수 있어요.</li></ul>`;

const COLORS = ["#d9593d", "#2f7fb8", "#8a5bb5", "#c98a12"];
const TABS = { zoo: "동물원", cards: "카드", assoc: "협회와 사업" };
// 비어 있는 자식(null, false, "")은 빼고 붙인다. 기본 append는 그대로 글자로 써 버린다
const put = (node, ...kids) => { node.append(...kids.filter((k) => k != null && k !== false && k !== "")); return node; };
const josa = (word, a, b) => { const code = word.charCodeAt(word.length - 1) - 0xac00; return word + (code >= 0 && code % 28 ? a : b); };

export function mount(root, api) {
  let v, room, seat, me, p, tab = "zoo", look = 0, mode = null, picks = [], detail = null, key = "", asked = "", first = true, gone = false, busy = false, sent = -1;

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
  const base = (a) => p.order.indexOf(a) + 1;
  const power = () => (v.cur ? v.cur.left : base(mode.a) + mode.x + (mode.a === "sponsors" ? p.up.includes("sponsors") + p.variants.includes("sponsors2") : 0));
  const near = () => v.display.slice(0, I.reach(p.rep));
  const fee = (id) => (me.hand.includes(id) ? 0 : v.display.indexOf(id) + 1);

  /* 카드를 낼 수 있는지: 이유가 있으면 글, 없으면 "" */
  function why(id) {
    const c = CARDS[id], a = { animal: "animals", sponsor: "sponsors" }[c.t], up = p.up.includes(a);
    if (!me.hand.includes(id) && !(up && near().includes(id))) return v.display.includes(id) ? "먼저 손에 가져와야 해요." : "손에 없는 카드예요.";
    if (me.lack[id]) return me.lack[id];
    if (c.t === "animal" && !me.house[id]?.length) return "알맞은 빈 우리가 없어요.";
    const cost = fee(id) + (c.t === "animal" ? I.animalCost(p, c) : 0);
    if (cost > p.money) return `돈이 ${cost} 필요해요.`;
    if (c.building && !M.spots(p, c.building, c.need).length) return "볼거리를 놓을 자리가 없어요.";
    return "";
  }
  /** 이 카드를 내려면 보태야 할 힘 토큰. 안 되면 null */
  function extra(id) {
    const c = CARDS[id], a = c.t === "animal" ? "animals" : "sponsors";
    if (v.cur) return v.cur.a === a && (c.t === "animal" ? v.cur.left > 0 : c.level <= v.cur.left) ? 0 : null;
    const bonus = a === "sponsors" ? p.up.includes(a) + p.variants.includes("sponsors2") : 0;
    const x = Math.max(mode?.a === a ? mode.x : 0, (c.t === "animal" ? (p.up.includes(a) ? 1 : 2) : c.level) - base(a) - bonus);
    return x <= p.x ? x : null;
  }

  /* ── 카드 ── */
  function badge(k) { return el("i", `z-tag ${k}`, ICON[k]); }
  function card(id, { on = false, dim = false, glow = false, n = null, onclick } = {}) {
    const c = CARDS[id], b = button("", `z-card ${c.t}${c.sp ? ` ${c.sp}` : ""}${on ? " on" : ""}${dim ? " dim" : ""}${glow ? " glowing" : ""}`, onclick ?? (() => { sfx("tap"); detail = id; draw(); }));
    b.dataset.card = id;
    const top = c.t === "animal" ? [el("b", "", `💰${p ? I.animalCost(p, c) : c.cost}`), el("small", "", c.size ? `${c.size}칸` : `관 ${c.unit}`)]
      : c.t === "sponsor" ? [el("b", "", `힘 ${c.level}`), el("small", "", "후원")] : [el("b", "", "보전"), el("small", "", "사업")];
    const gains = c.t === "animal" ? [c.appeal && `🎫${c.appeal}`, c.cons && `🌿${c.cons}`, c.rep && `⭐${c.rep}`].filter(Boolean).join(" ")
      : c.t === "project" ? `🌿${c.levels.at(-1)[1]}~${c.levels[0][1]}` : "";
    const icons = c.t === "animal" ? [c.sp, c.land] : c.icons ?? (c.icon ? [c.icon] : []);
    put(b, el("span", "z-top", ...top), el("span", "z-pic", c.pic), el("span", "z-name", c.name),
      gains && el("span", "z-gain", gains), el("span", "z-tags", ...icons.map(badge)), n !== null && el("em", "z-n", n));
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
      b.append(el("b", "", nameOf(s)), el("span", "", el("strong", "", q.score), el("small", "", "점")),
        el("small", "", `🎫${q.appeal} 🌿${q.cons}`));
      box.append(b);
    });
    const bar = el("div", "z-break", el("span", "", `☕ 휴식까지 ${Math.max(0, v.brkmax - v.brk)}`), el("i", ""), el("span", "", v.last !== null && !v.over ? "마지막 차례" : `목표 ${v.goal}점`));
    bar.children[1].style.setProperty("--f", v.brk / v.brkmax);
    if (v.last !== null) bar.classList.add("last");
    return el("div", "z-head", box, bar);
  }

  /* ── 동물원 ── */
  function zoo() {
    const q = v.players[look], own = look === seat, g = own ? ghostNow() : null;
    const rooms = own && mode?.card && CARDS[mode.card].t === "animal" ? me.house[mode.card] : null;
    const map = M.draw(q, {
      ghost: g?.cells, rooms,
      ontap: g ? (cell) => turn(cell) : rooms ? (_, b) => rooms.includes(b) && house(b) : null,
    });
    const facts = el("div", "z-facts");
    const add = (t) => facts.append(el("span", "", t));
    add(`💰 ${q.money}`); add(`⚡ ${q.x}`); add(`⭐ 평판 ${q.rep}`); add(`휴식 수입 ${q.income}`); add(`🧑‍🌾 ${q.workers - Object.values(q.used).reduce((a, b) => a + b, 0)}/${q.workers}`); add(`🃏 ${q.hand}`);
    q.partners.forEach((x) => add(`🤝 ${ICON[x]}`));
    q.unis.forEach((x) => add(`🎓 ${I.UNIS[x].name}`));
    if (!own) q.order.forEach((a, i) => add(`${i + 1} ${ACTIONS[a].name}${q.up.includes(a) ? "★" : ""}`));
    q.variants.forEach((x) => facts.append(button(`✨ ${I.VARIANTS[x].name}`, "z-chip", () => api.toast(I.VARIANTS[x].text))));
    const tags = el("div", "z-icons", ...Object.entries(q.icons).map(([k, n]) => { const t = badge(k); t.append(` ${n}`); return t; }));
    const cards = el("div", "z-mini", ...q.played.map((id) => {
      const b = button("", `z-small ${CARDS[id].sp ?? "sponsor"}`, () => { sfx("tap"); detail = id; draw(); });
      b.append(el("span", "", CARDS[id].pic), el("small", "", CARDS[id].name));
      return b;
    }));
    return el("section", "z-zoo", el("h3", "", own ? "내 동물원" : `${nameOf(look)}의 동물원`), map, facts, tags, cards);
  }

  /* 지을 자리 미리보기 */
  function ghostNow() {
    const kind = me?.ask?.k === "build" ? me.ask.kind : mode?.a === "build" ? mode.kind : mode?.card && CARDS[mode.card].building;
    if (!kind || !(me.ask?.k === "build" || myTurn())) return null;
    const need = mode?.card ? CARDS[mode.card].need : null, all = M.spots(p, kind, need), id = `${kind}/${v.n}`;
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
  function spin() {
    const g = ghostNow();
    if (g.cells) turn(mode.at !== undefined && g.cells.includes(mode.at) ? mode.at : g.cells[0]);
  }

  /* ── 카드 자리 ── */
  function cardsTab() {
    const box = el("section", "z-cards"), ask = me?.ask;
    const pickHand = ask && ["start", "drop", "limit", "sell", "pouch"].includes(ask.k);
    if (me) {
      const row = el("div", "z-row", ...me.hand.map((id) => {
        if (pickHand) return card(id, { on: picks.includes(id), onclick: () => togglePick(id, ask) });
        const fit = mode && { animals: "animal", sponsors: "sponsor" }[mode.a] === CARDS[id].t;
        return card(id, { glow: fit && !why(id) && extra(id) !== null, dim: mode && ["animals", "sponsors"].includes(mode.a) && (!fit || !!why(id)) });
      }));
      box.append(el("h3", "", `손패 ${me.hand.length}장`, el("small", "", `휴식 때 ${me.limit}장까지 남아요`)), me.hand.length ? row : el("p", "z-none", "손패가 없어요. 카드 행동으로 뽑아 보세요."));
    }
    if (v.phase !== "start") {
      const r = p ? I.reach(p.rep) : 0, snap = ask?.k === "snap", take = mode?.a === "cards" && myTurn();
      box.append(el("h3", "", "진열대", el("small", "", p ? `평판 ${p.rep}: 앞 ${r}장까지 닿아요` : `덱 ${v.deck}장`)),
        el("div", "z-row shelf", ...v.display.map((id, i) => card(id, {
          n: String(i + 1), on: picks.includes(id), dim: p && !snap && !take && i >= r,
          glow: snap || (mode && ["animals", "sponsors"].includes(mode.a) && !why(id) && CARDS[id].t === (mode.a === "animals" ? "animal" : "sponsor") && extra(id) !== null),
          onclick: snap ? () => togglePick(id, { n: 1 }) : take ? () => tapShelf(id) : undefined,
        }))));
    }
    return box;
  }
  function togglePick(id, ask) {
    const most = ask.k === "start" ? 4 : ask.k === "limit" ? me.hand.length - me.limit : ask.n ?? 1;
    if (picks.includes(id)) picks = picks.filter((x) => x !== id);
    else if (picks.length < most) picks.push(id);
    else if (most === 1) picks = [id];
    else { sfx("bad"); return; }
    sfx("pick"); buzz(8); draw();
  }
  function tapShelf(id) {
    const [n] = I.drawOf(p.up.includes("cards"), power()), most = Math.max(p.up.includes("cards") && near().includes(id) ? n : 0, power() >= I.snapAt(p) ? 1 : 0);
    if (picks.includes(id)) picks = picks.filter((x) => x !== id);
    else if (!most) { detail = id; }
    else if (picks.length >= most || (picks.length && !near().includes(picks[0]))) picks = [id];
    else picks.push(id);
    sfx("pick"); draw();
  }

  /* ── 협회와 사업 ── */
  function assoc() {
    const box = el("section", "z-assoc"), on = mode?.a === "assoc" && myTurn(), up = p?.up.includes("assoc");
    const block = (t) => {
      if (!on) return "";
      const used = p.used[t] ?? 0, free = p.workers - Object.values(p.used).reduce((a, b) => a + b, 0);
      if (v.cur?.did.includes(t)) return "이번에 이미 했어요";
      if (used >= 3) return "휴식 뒤에 다시 할 수 있어요";
      if (free < (used ? 2 : 1)) return `직원 ${used ? 2 : 1}명 필요`;
      if (I.taskCost(p, t) > power()) return `힘 ${I.taskCost(p, t)} 필요`;
      return "";
    };
    const task = (t, title, text, ...more) => {
      const no = block(t);
      return el("div", `z-task${on && !no ? " open" : ""}`, el("b", "z-pow", p ? I.taskCost(p, t) : I.TASKS[t]), el("div", "", el("strong", "", title), el("small", "", no || text), ...more));
    };
    const chip = (label, ok, fn) => { const b = button(label, "z-chip", fn); b.disabled = !ok; return b; };
    const repOk = on && !block("rep"), landOk = on && !block("partner") && p.partners.length < (up ? 4 : 2), uniOk = on && !block("uni");
    box.append(el("h3", "", "협회", p && el("small", "", `쉬는 직원 ${p.workers - Object.values(p.used).reduce((a, b) => a + b, 0)}명 / ${p.workers}명`)),
      el("div", "z-tasks",
        task("rep", "이름 알리기", `평판 ${p?.variants.includes("assoc1") ? 3 : 2}`, repOk && chip("평판 쌓기", repOk, () => go({ type: "assoc", task: "rep" }))),
        task("partner", "협력 동물원", up ? "그 대륙 동물이 돈 3 싸져요" : "그 대륙 동물이 돈 3 싸져요 (두 곳까지)",
          el("span", "z-chips", ...I.LANDS.filter((x) => !on || landOk && v.partners.includes(x) && !p.partners.includes(x)).map((x) => chip(ICON[x], landOk && v.partners.includes(x) && !p.partners.includes(x), () => go({ type: "assoc", task: "partner", land: x }))))),
        task("uni", "대학", "연구 표시나 평판을 얻어요",
          el("span", "z-chips", ...["study", "fame", "hand", ...(v.sea ? ["sea"] : [])].filter((x) => !on || uniOk && v.unis.includes(x) && !p.unis.includes(x)).map((x) => chip(`${I.UNIS[x].name}: ${I.UNIS[x].text}`, uniOk && v.unis.includes(x) && !p.unis.includes(x), () => go({ type: "assoc", task: "uni", uni: x }))))),
        el("div", "z-task", el("b", "z-pow", "💝"), el("div", "", el("strong", "", "기부"), el("small", "", `강화한 협회에서 일을 하나 한 뒤, 돈 ${v.donate}로 보전 1`),
          on && up && chip(`돈 ${v.donate} 기부하기`, v.cur?.did.length && !v.cur.did.includes("donate") && p.money >= v.donate, () => go({ type: "assoc", task: "donate" }))))));
    const no = block("project");
    const list = [...v.base, ...v.projects];
    const own = me ? [...me.hand, ...(up ? near() : [])].filter((id) => CARDS[id].t === "project").map((id) => ({ id, by: [null, null, null], own: true })) : [];
    box.append(el("h3", "", "보전 사업", el("small", "", on && no ? no : `힘 ${I.TASKS.project}`)), el("div", "z-projects", ...[...list, ...own].map((t) => project(t, on && !no))));
    box.append(el("h3", "", "보전 보상", el("small", "", "먼저 닿은 사람이 골라요")), el("div", "z-facts", ...[5, 8].flatMap((n) => [el("span", "", `🌿${n}: 돈 5${v.tiles[n].map((t) => `, ${I.TILES[t].name}`).join("")}`)])));
    if (me && !v.over) box.append(el("h3", "", "나만 보는 마지막 목표"), el("div", "z-goals", ...me.finals.map(goal)));
    return box;
  }
  function goal(f) {
    const c = I.FINALS[f.id];
    return el("div", "z-goal", el("strong", "", c.name), el("small", "", `${c.text} ${c.at.join(" / ")}이면 보전 1 / 2 / 3 / 4`), el("em", "", `지금 ${f.n}, 보전 ${f.cons}`));
  }
  function project(t, open) {
    const c = CARDS[t.id], have = me?.tally[t.id] ?? 0, done = seat !== null && t.by.includes(seat);
    const levels = el("div", "z-levels", ...c.levels.map((l, i) => {
      const by = t.by[i], ok = open && by === null && !done && (c.kind === "release" ? have >= l[0] : have >= l[0]);
      const b = button("", `z-level${ok ? " ok" : ""}${mode?.project === t.id && mode.level === i ? " on" : ""}`, () => { sfx("pick"); mode = { ...mode, project: t.id, level: i, slot: null, animal: null }; draw(); });
      b.disabled = !ok;
      put(b, el("small", "", I.levelText(c, l)), el("b", "", `🌿${l[1]}`), l[2] > 0 && el("small", "", `⭐${l[2]}`));
      if (by !== null) { const m = el("i", "z-token", by < 0 ? "🔒" : nameOf(by).slice(0, 2)); if (by >= 0) m.style.background = COLORS[by]; b.append(m); }
      return b;
    }));
    return el("div", `z-project${done ? " done" : ""}`, el("span", "z-pic", c.pic), el("div", "", el("strong", "", c.name, t.own && el("em", "", me.hand.includes(t.id) ? " 손패" : " 진열대")),
      el("small", "", `${I.condition(c)}${me && c.kind !== "release" && c.kind !== "breed" ? ` · 지금 ${have}` : ""}`), levels));
  }

  /* ── 아래: 내 형편, 행동 카드, 지금 할 일 ── */
  function dock() {
    const box = el("section", "z-dock");
    if (v.over) return result();
    if (!me) { box.append(el("p", "z-say", say())); return box; }
    const res = el("div", "z-res", ...[["money", p.money], ["x", p.x], ["rep", p.rep], ["appeal", p.appeal], ["cons", p.cons]].map(([k, n]) => {
      const s = el("span", "", RES[k], el("b", "", n)); s.dataset.res = k; s.title = I.RESNAME[k]; return s;
    }));
    const boost = me.ask?.k === "boost";
    const row = el("div", "z-acts", ...p.order.map((a, i) => {
      const now = v.cur?.a === a || (!v.cur && mode?.a === a && !me.ask);
      const b = button("", `z-act${now ? " on" : ""}${p.up.includes(a) ? " up" : ""}${boost ? " ask" : ""}`, () => (boost ? send({ type: "choose", a }) : start(a)));
      b.dataset.act = a;
      b.disabled = !boost && (!myTurn() || (v.cur && v.cur.a !== a));
      b.append(el("b", "", i + 1), el("span", "", ACTIONS[a].pic), el("small", "", ACTIONS[a].name));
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
    return M.kinds(p, v.sea).map((k) => {
      const cost = I.buildCost(p, k), size = KINDS[k].size;
      const no = v.cur?.did.includes(k) ? "이미 지음" : size > power() ? `힘 ${size}` : cost > p.money ? "돈 부족" : !M.spots(p, k).length ? "자리 없음" : "";
      return { k, cost, no };
    });
  }
  function say() {
    if (v.phase === "start") return `${v.wait.map(nameOf).join(", ")} 님이 첫 카드를 고르고 있어요.`;
    if (v.wait.length && v.wait[0] !== v.turn) return `${v.wait.map(nameOf).join(", ")} 님이 고르고 있어요.`;
    return `${nameOf(v.turn)} 님의 차례예요.`;
  }
  const bar = (...kids) => el("div", "z-bar", ...kids);
  const main = (text, ok, fn) => { const b = button(text, "primary", fn); b.disabled = !ok; return b; };

  function work() {
    if (me.ask) return askPanel(me.ask);
    if (!myTurn()) return el("p", "z-say", say());
    if (!mode) return el("p", "z-say mine", v.last !== null ? "마지막 차례예요! 행동 카드를 골라 주세요." : "내 차례예요. 행동 카드를 골라 주세요.");
    const a = mode.a, up = p.up.includes(a), out = [], head = el("div", "z-line", el("strong", "", `${ACTIONS[a].name} · ${v.cur ? "남은 " : ""}힘 ${a === "animals" && v.cur ? `${v.cur.power}` : power()}`));
    if (!v.cur) {
      const less = button("−", "z-step", () => { mode.x--; picks = []; sfx("tap"); draw(); }), more = button("＋", "z-step", () => { mode.x++; picks = []; sfx("tick", mode.x / 5); draw(); });
      less.disabled = !mode.x; more.disabled = mode.x >= p.x;
      less.setAttribute("aria-label", "힘 토큰 빼기"); more.setAttribute("aria-label", "힘 토큰 보태기");
      head.append(less, el("span", "", `⚡${mode.x}`), more, button("취소", "link", cancel));
    } else head.append(button("마치기", "plain small", () => send({ type: "done" })));
    out.push(head);
    if (a === "build") {
      const list = kindList(), g = ghostNow();
      out.push(el("div", "z-kinds", ...list.map(({ k, cost, no }) => {
        const b = button("", `z-kind${mode.kind === k ? " on" : ""}`, () => { mode.kind = k; sfx("pick"); draw(); });
        b.append(el("b", "", KINDS[k].name), el("small", "", no || `💰${cost}`)); b.disabled = !!no; return b;
      })));
      const chosen = list.find((x) => x.k === mode.kind && !x.no);
      out.push(bar(button("돌리기", "plain", spin), main(chosen ? `짓기 · 돈 ${chosen.cost}` : "짓기", chosen && g?.cells, () => go({ type: "build", kind: mode.kind, cells: mode.cells }))));
    } else if (a === "cards") {
      const [n, drop] = I.drawOf(up, power()), snap = power() >= I.snapAt(p), far = picks.length && !picks.every((c) => near().includes(c));
      const text = picks.length && up && !far ? `${picks.length}장 가져오고 ${n - picks.length}장 뽑기` : `덱에서 ${n}장 뽑기`;
      const b = [];
      if (snap) b.push(main(picks.length === 1 ? "골라 갖기" : "진열대에서 고르기", picks.length === 1, () => go({ type: "cards", snap: picks[0] })));
      b.push(main(text, !far, () => go({ type: "cards", ...(up && picks.length ? { pick: picks } : {}) })));
      out.push(el("small", "z-hint", `${drop ? "뽑은 뒤 1장을 버려요. " : ""}휴식이 2칸 다가와요.`), bar(...b));
    } else if (a === "animals") {
      if (mode.card) out.push(el("p", "z-hint", `${josa(CARDS[mode.card].name, "이", "가")} 살 곳을 지도에서 눌러 주세요.`), bar(button("다른 동물", "plain", () => { mode = { a, x: mode.x }; tab = "cards"; draw(); })));
      else {
        const c = v.cur ? v.cur.left : I.animalCount(up, power());
        out.push(el("p", "z-hint", c ? `빛나는 카드를 누르면 들일 수 있어요. ${c}마리까지예요.` : "힘이 2는 되어야 해요. 힘 토큰을 보태 보세요."));
      }
    } else if (a === "sponsors") {
      if (mode.card) { const g = ghostNow(); out.push(el("p", "z-hint", "볼거리를 놓을 칸을 눌러 주세요."), bar(button("돌리기", "plain", spin), main("후원받기", g?.cells, () => go({ type: "sponsors", card: mode.card, cells: mode.cells })))); }
      else {
        const m = (base(a) + mode.x) * (up ? 2 : 1) + (p.variants.includes("sponsors1") ? 3 : 0);
        out.push(el("p", "z-hint", "빛나는 후원 카드를 누르거나 돈을 받아요."), !v.cur && bar(main(`돈 ${m} 받기 · 휴식 ${base(a) + mode.x}칸`, true, () => go({ type: "sponsors", money: true }))));
      }
    } else out.push(...assocWork());
    if (!v.cur && !mode.card && !mode.project && p.x < 5) out.push(button(`행동 대신 힘 토큰 1개 받기 (${ACTIONS[a].name} 카드는 1번으로)`, "link z-alt", () => send({ type: "token", a })));
    return out;
  }
  function assocWork() {
    if (!mode.project) return [el("p", "z-hint", "위에서 할 일이나 사업의 단계를 눌러 주세요.")];
    const c = CARDS[mode.project], out = [], need = c.levels[mode.level][0];
    if (c.kind === "release") {
      const zoo = p.played.filter((id) => CARDS[id].t === "animal" && CARDS[id].sp === c.icon && I.bulk(CARDS[id]) >= need);
      out.push(el("p", "z-hint", "자연으로 돌려보낼 동물"), el("div", "z-kinds", ...zoo.map((id) => {
        const b = button("", `z-kind${mode.animal === id ? " on" : ""}`, () => { mode.animal = id; sfx("pick"); draw(); });
        b.append(el("b", "", `${CARDS[id].pic} ${CARDS[id].name}`), el("small", "", `매력 -${CARDS[id].appeal}`)); return b;
      })));
    }
    out.push(el("p", "z-hint", "표식을 떼고 받을 보상"), el("div", "z-kinds", ...I.D.slots.map((s, i) => {
      if (p.slots.includes(i)) return null;
      const b = button("", `z-kind${mode.slot === i ? " on" : ""}`, () => { mode.slot = i; sfx("pick"); draw(); });
      b.append(el("b", "", s.name)); return b;
    })), bar(button("다시 고르기", "plain", () => { mode = { a: "assoc", x: mode.x }; draw(); }), main(`후원하기 · 보전 ${c.levels[mode.level][1]}`, mode.slot != null && (c.kind !== "release" || mode.animal),
      () => go({ type: "assoc", task: "project", card: mode.project, level: mode.level, slot: mode.slot, ...(mode.animal ? { animal: mode.animal } : {}) }))));
    return out;
  }

  /* 골라야 하는 일들 */
  function askPanel(e) {
    const title = (t) => el("p", "z-say mine", t), choose = (m) => send({ type: "choose", ...m });
    const rows = (list) => el("div", "z-choices", ...list.map(([t, small, m, off]) => { const b = button("", "z-choice", () => { sfx("pick"); choose(m); }); put(b, el("b", "", t), small && el("small", "", small)); b.disabled = !!off; return b; }));
    if (e.k === "start") return [title("카드에서 남길 4장을 골라 주세요"), bar(main(`이 4장으로 시작 (${picks.length}/4)`, picks.length === 4, () => choose({ ids: me.hand.filter((c) => !picks.includes(c)) })))];
    if (e.k === "drop" || e.k === "limit") {
      const n = e.k === "limit" ? me.hand.length - me.limit : Math.min(e.n, me.hand.length);
      return [title(e.k === "limit" ? `휴식 시간이에요. 손패 ${n}장을 버려 주세요` : `손패 ${n}장을 버려 주세요`), bar(main(`버리기 (${picks.length}/${n})`, picks.length === n, () => choose({ ids: picks })))];
    }
    if (e.k === "sell" || e.k === "pouch") return [title(e.k === "sell" ? `손패를 ${e.n}장까지 버리고 장마다 돈 4` : `손패를 ${e.n}장까지 품고 장마다 매력 2`), bar(main(picks.length ? `${picks.length}장 고르기` : "그만두기", true, () => choose({ ids: picks })))];
    if (e.k === "snap") return [title("진열대에서 가질 카드 1장"), bar(main("가지기", picks.length === 1, () => choose({ ids: picks })))];
    if (e.k === "scout") return [title("이 가운데 1장을 가져요"), el("div", "z-row", ...e.ids.map((id) => card(id, { on: picks.includes(id), onclick: () => togglePick(id, { n: 1 }) }))),
      bar(picks.length === 1 && button("자세히", "plain", () => { detail = picks[0]; draw(); }), main("가지기", picks.length === 1, () => choose({ ids: picks })))];
    if (e.k === "variant") return [title("특기 행동 2장을 골라 주세요"), el("div", "z-choices", ...e.ids.map((id) => {
      const x = I.VARIANTS[id], b = button("", `z-choice${picks.includes(id) ? " on" : ""}`, () => togglePick(id, { n: 2 })); b.append(el("b", "", `${ACTIONS[x.a].pic} ${x.name}`), el("small", "", x.text)); return b;
    })), bar(main(`고르기 (${picks.length}/2)`, picks.length === 2, () => choose({ ids: picks })))];
    if (e.k === "final") return [title("버릴 마지막 목표 1장"), rows(me.finals.map((f) => [I.FINALS[f.id].name, `${I.FINALS[f.id].text} (지금 ${f.n}, 보전 ${f.cons})`, { ids: [f.id] }]))];
    if (e.k === "up") return [title("강화할 행동을 골라 주세요"), rows([...Object.entries(ACTIONS).filter(([a]) => !p.up.includes(a)).map(([a, x]) => [`${x.pic} ${x.name}`, x.up, { a }]), ...(e.worker ? [["🧑‍🌾 직원 한 명 늘리기", "강화 대신 협회에 보낼 직원을 늘려요", { a: "worker" }, p.workers > 3]] : [])])];
    if (e.k === "tile") return [title(`보전 ${e.at}에 닿았어요. 보상을 골라 주세요`), rows([["돈 5", "", { tile: "money" }], ...v.tiles[e.at].map((t) => [I.TILES[t].name, I.effects(I.TILES[t].do), { tile: t }])])];
    if (e.k === "boost") return title("힘 5 자리로 옮길 행동 카드를 위에서 눌러 주세요");
    if (e.k === "partner") return [title("협력 동물원을 골라 주세요"), rows([...v.partners.filter((x) => !p.partners.includes(x)).map((x) => [ICON[x], "", { land: x }]), ["받지 않기", "", { skip: true }]])];
    if (e.k === "uni") return [title("대학을 골라 주세요"), rows([...v.unis.filter((x) => !p.unis.includes(x)).map((x) => [I.UNIS[x].name, I.UNIS[x].text, { uni: x }]), ["받지 않기", "", { skip: true }]])];
    const g = ghostNow();
    return [title(`${josa(KINDS[e.kind].name, "을", "를")} 무료로 지어요. 지도를 눌러 주세요`), bar(button("건너뛰기", "plain", () => choose({ skip: true })), button("돌리기", "plain", spin), main("짓기", g?.cells, () => choose({ cells: mode.cells })))];
  }

  /* 카드 크게 보기 */
  function sheet() {
    if (!detail) return null;
    const id = detail, c = CARDS[id], close = () => { detail = null; draw(); };
    const kids = [el("div", "z-sheethead", el("span", "z-pic", c.pic), el("div", "", el("h3", "", c.name), el("span", "z-tags", ...(c.t === "animal" ? [c.sp, c.land] : c.icons ?? []).map(badge))), c.t === "animal" && el("b", "", `💰${p ? I.animalCost(p, c) : c.cost}`)),
      el("dl", "", ...I.lines(c).flatMap(([a, b]) => [el("dt", "", a), el("dd", "", b)]))];
    const act = el("div", "z-bar", button("닫기", "plain", close));
    if (myTurn() && c.t !== "project" && (me.hand.includes(id) || v.display.includes(id)) && (!v.cur || v.cur.a === (c.t === "animal" ? "animals" : "sponsors"))) {
      const no = why(id), x = no ? 0 : extra(id), more = x - (mode?.x ?? 0);
      if (no || x === null) kids.push(el("p", "z-hint", no || "힘이 모자라요. 힘 토큰도 부족해요."));
      else act.append(main(`${c.t === "animal" ? "들이기" : "후원받기"}${more > 0 ? ` · 힘 토큰 ${x}` : ""}${fee(id) ? ` · 진열대 돈 ${fee(id)}` : ""}`, true, () => use(id, x)));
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
    } else if (c.building) { tab = "zoo"; draw(); show(); }
    else go({ type: "sponsors", card: id });
  }
  async function house(b) {
    const m = { type: "animals", card: mode.card, house: b };
    tab = "zoo"; draw();
    await gauge(root, CARDS[mode.card]);
    if (!gone && !(await go(m))) { mode = v.cur ? { a: v.cur.a, x: 0 } : { a: "animals", x: mode?.x ?? 0 }; tab = "cards"; draw(); }
  }

  function result() {
    const order = v.result.map((_, s) => s).sort((a, b) => v.result[b].score - v.result[a].score);
    return el("section", "z-result", el("h3", "", v.winners?.length ? "" : "마지막 계산"), ...order.map((s, i) => {
      const r = v.result[s];
      const box = el("div", `z-end${room.winners?.includes(s) ? " win" : ""}`, el("div", "z-line", el("strong", "", `${i + 1}. ${nameOf(s)}`), el("b", "", `${r.score}점`)),
        el("small", "", `목표 계산 전 ${r.before}점 · 매력 ${v.players[s].appeal}, 보전 ${v.players[s].cons}`),
        ...r.rows.map((x) => el("small", "", `${I.FINALS[x.id]?.name ?? CARDS[x.id].name}: 보전 ${x.cons}`)));
      box.style.setProperty("--me", COLORS[s]);
      return box;
    }));
  }

  function draw() {
    if (gone) return;
    const keep = ["z-kinds", "z-people"].map((c) => [c, root.querySelector(`.${c}`)?.scrollLeft ?? 0]);
    const y = scrollY;
    const tabs = el("nav", "z-tabs", ...Object.entries(TABS).map(([k, t]) => { const b = button(t, tab === k ? "on" : "", () => { sfx("tap"); tab = k; draw(); }); if (tab === k) b.setAttribute("aria-current", "true"); return b; }));
    const panes = { zoo: zoo(), cards: cardsTab(), assoc: assoc() };
    for (const k in panes) panes[k].classList.toggle("on", k === tab);
    // 좁은 화면에서는 고르는 동안 지도와 카드에 자리를 내준다
    const placing = !v.over && seat !== null && look === seat && tab === "zoo" && mine() && (!!ghostNow() || (mode?.card && CARDS[mode.card].t === "animal"));
    root.replaceChildren(el("div", `z-game${v.over ? " ended" : ""}${placing ? " placing" : myTurn() && mode ? " working" : ""}`, people(), v.over && result(), tabs, el("div", "z-panes", ...Object.values(panes)), !v.over && dock(), sheet()));
    for (const [c, x] of keep) { const e = root.querySelector(`.${c}`); if (e) e.scrollLeft = x; }
    scrollTo(0, y);
  }

  return {
    update(view, r) {
      const before = v, rects = before && {
        cards: Object.fromEntries([...root.querySelectorAll("[data-card]")].map((n) => [n.dataset.card, n.getBoundingClientRect()])),
      };
      v = view; room = r; seat = r.seat; me = view.me; p = seat === null ? null : view.players[seat];
      const now = `${v.n}`, fresh = now !== key;
      if (first) look = seat ?? 0;
      if (fresh) {
        key = now; picks = []; detail = null;
        mode = v.cur && v.turn === seat ? { a: v.cur.a, x: 0 } : null;
        if (mode?.a === "build") mode.kind = kindList().find((k) => !k.no)?.k ?? null;
        const ask = me?.ask ? `${me.ask.k}${v.n}` : "";
        if (ask && ask !== asked) {
          tab = ["start", "drop", "limit", "sell", "pouch", "snap"].includes(me.ask.k) ? "cards" : me.ask.k === "build" ? "zoo" : tab;
          look = me.ask.k === "build" ? seat : look;
          if (me.ask.k === "limit") picks = [];
        }
        asked = ask;
        // 내가 방금 한 일은 내 동물원에서 보여 준다
        if (!me?.ask && v.ev.some((e) => ["build", "play"].includes(e.k) && e.s === seat)) { tab = "zoo"; look = seat; }
      }
      draw();
      if (me?.ask?.k === "build" && fresh) show();
      const quiet = first || !before || !fresh;
      first = false;
      return quiet ? 0 : play({ root, v, before, rects, seat, look, nameOf, colors: COLORS });
    },
    destroy() { gone = true; },
  };
}
