import { el, button } from "/static/ui.js";
import { KO, RES, GOODS, SEATS, icon, X, Y, ground, bounds, road, house, guard, goblin, serpent, stall } from "./art.js";

import { calm, buzz, sfx, pop, shake } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import { gauge, stageFor, drop, slide, rollTime } from "./motion.js";

export const width = 1240;

const BUILD = { road: "길", ship: "배", village: "마을", city: "고을" };
export const COST = {
  road: { bamboo: 1, clay: 1 }, ship: { bamboo: 1, cotton: 1 },
  village: { bamboo: 1, clay: 1, cotton: 1, rice: 1 }, city: { rice: 2, stone: 3 },
  scroll: { cotton: 1, rice: 1, stone: 1 }, wall: { clay: 2 }, guard: { cotton: 1, stone: 1 },
  promote: { cotton: 1, stone: 1 }, wake: { rice: 1 },
};
export const TRACK = { market: "장터", office: "관아", school: "서당" };
// 지도에서 꼭짓점을 골라 답하는 일
const SPOTS = {
  retreat: "밀려난 장수가 물러날 자리를 골라 주세요.", crown: "명소를 세울 고을을 골라 주세요.",
  pillage: "도적떼에게 내줄 고을을 골라 주세요.", desert: "떠나보낼 장수를 골라 주세요.",
  enlist: "넘어온 장수가 설 자리를 골라 주세요.",
};
const PERK = {
  market: "3단계: 물품 2장을 은행에서 아무거나 1장으로",
  office: "3단계: 장수를 3단까지 승급",
  school: "3단계: 주사위로 아무것도 못 받으면 재료 1장 선택 (7 제외)",
};
// ask: 쓰기 전에 고를 것
export const CARDS = {
  jangseung: ["장승", "훼방꾼을 옮기고 카드 한 장을 가져와요. 장승 셋을 먼저 세우면 2점."],
  paths: ["길닦기", "길이나 배를 두 개까지 공짜로 놓아요."],
  harvest: ["풍년", "은행에서 재료 두 장을 골라 받아요.", "cards"],
  corner: ["매점", "재료 하나를 고르면 모두가 가진 그 재료를 내게 줘요.", "res"],
  feast: ["마을 잔치", "가지고 있으면 1점. 끝날 때까지 남에게는 보이지 않아요."],
  ferry: ["나루터", "이번 차례 동안 고른 카드를 은행과 2:1로 바꿔요.", "kind"],
  levy: ["사재기", "재료 하나를 고르면 모두가 두 장씩 줘요.", "res"],
  tribute: ["공물", "물품 하나를 고르면 모두가 한 장씩 줘요.", "good"],
  broker: ["큰손", "나보다 점수가 높은 사람의 손패를 보고 두 장을 골라 가져와요.", "target"],
  muster: ["출정", "내 장수를 모두 공짜로 깨워요."],
  spy: ["암행", "한 사람의 계책을 모두 보고 하나를 가져와요.", "target"],
  goblinfire: ["도깨비불", "훼방꾼을 옮기고, 그 자리의 모든 상대에게서 한 장씩 가져와요."],
  banquet: ["환갑잔치", "나보다 점수가 높은 사람들이 카드 두 장씩을 골라 줘요."],
  sabotage: ["훼방", "점수가 나 이상인 사람들이 카드 절반을 버려요."],
  canal: ["물길", "내 건물이 닿은 쌀 칸마다 쌀 두 장을 받아요."],
  quarry: ["채석", "내 건물이 닿은 돌 칸마다 돌 두 장을 받아요."],
  together: ["두레", "이번 차례의 다음 발전 비용이 한 장 줄어요."],
  rampart: ["성돌", "고을 하나에 성벽을 공짜로 쌓아요.", "map"],
  tiler: ["기와 장인", "돌 2, 쌀 1만으로 마을을 고을로 키워요.", "map"],
  drill: ["훈련", "장수를 두 번까지 공짜로 승급해요."],
  port: ["교역선", "상대마다 한 번씩 재료 한 장을 건네고 물품 한 장을 받아요. 물품은 상대가 골라요."],
  stall: ["객주", "내 건물 옆 칸에 객주를 앉혀 그 재료를 2:1로 바꿔요. 내 객주가 있는 동안 1점이에요.", "map"],
  defect: ["귀순", "상대가 자기 장수 하나를 내보내고, 나는 같은 단의 장수를 공짜로 들여요.", "target"],
  detour: ["길막이", "끝이 비어 있는 길이나 배 하나를 치워요. 내 것이면 다른 곳에 다시 놓아요.", "map"],
  plot: ["계략", "내 길이 닿은 자리에 선 상대 장수를 밀어내요.", "map"],
  survey: ["풍수", "칸 두 개의 숫자를 맞바꿔요. 2, 6, 8, 12는 안 돼요.", "map"],
  fortune: ["윷점", "주사위를 굴리는 대신 두 눈을 직접 정해요.", "dice"],
};

const costText = (c) => Object.entries(c).map(([k, n]) => `${KO[k]} ${n}`).join(", ");
export const rules = `
<ul>
  <li><b>목표:</b> 마을 1점, 고을 2점. 자기 차례에 목표 점수(기본판 10점)를 먼저 채우면 이겨요.</li>
  <li><b>시작:</b> 차례대로 마을과 길을 놓고, 거꾸로 한 번 더 놓아요. 두 번째 마을 둘레의 재료를 받아요.</li>
  <li><b>차례:</b> 주사위를 굴리면 그 숫자 칸에 닿은 마을은 1장, 고을은 2장을 받아요. 그다음 마음껏 바꾸고 지어요.</li>
  <li><b>짓기:</b> 길(${costText(COST.road)}), 마을(${costText(COST.village)}), 고을(${costText(COST.city)}). 마을은 내 길에 이어서, 다른 건물과 두 칸 이상 떨어져야 해요.</li>
  <li><b>바꾸기:</b> 다른 사람과 자유롭게, 은행과는 4:1. 항구에 지으면 3:1이나 2:1이에요.</li>
  <li><b>7이 나오면:</b> 카드가 8장 이상인 사람은 절반을 버리고, 굴린 사람이 도깨비를 옮겨 한 장을 가져와요. 도깨비가 있는 칸은 재료가 안 나와요.</li>
  <li><b>두루마리:</b> ${costText(COST.scroll)}. 산 다음 차례부터 한 차례에 하나씩 써요.</li>
  <li><b>보너스:</b> 이어진 길 5개부터 가장 긴 사람 2점, 장승 3개부터 가장 많은 사람 2점.</li>
  <li><b>맵 넓이:</b> 대기방에서 골라요. 본섬이 네 명까지는 19, 24, 30칸, 다섯 명부터는 30, 37, 44칸이에요. 자리가 답답하면 넓게 해 보세요.</li>
  <li><b>막바지:</b> 누군가 목표의 60%(기본판 6점)에 닿으면 다음 차례부터 제한 시간이 생겨요. 한 차례에 1분 30초, 고을과 장수에서는 2분이고 대기방에서 바꿀 수 있어요. 시간이 다 되면 주사위는 대신 굴리고, 굴린 뒤라면 차례가 넘어가요.</li>
  <li><b>5~6명:</b> 섬이 넓어지고, 차례가 끝나면 세 자리 건너 사람도 은행 거래와 짓기를 해요.</li>
</ul>
<h3>뱃길 확장 (목표 14점)</h3>
<ul>
  <li>배(${costText(COST.ship)})를 바다에 놓아 바깥 섬으로 가요. 길과 배는 내 건물에서만 이어져요.</li>
  <li>끝에 있는 배 하나는 차례마다 옮길 수 있어요. 새 섬에 처음 지은 마을은 2점을 더 받아요.</li>
  <li>보물섬에서는 원하는 재료를 골라요. 바다의 이무기 옆에는 배를 놓거나 옮길 수 없어요.</li>
</ul>
<h3>고을과 장수 확장 (목표 13점, 뱃길과 함께면 16점)</h3>
<ul>
  <li>두 번째 마을은 고을로 시작해요. 고을은 목화, 돌, 대나무 칸에서 재료 1장과 물품(비단, 놋쇠, 한지) 1장을 받아요.</li>
  <li>물품으로 장터, 관아, 서당을 5단계까지 키워요. 먼저 4단계가 되면 명소를 세워 2점. 5단계에 먼저 닿은 사람이 빼앗을 수 있어요.</li>
  <li>굴릴 때 같은 색 그림이 나오고 빨간 주사위가 내 단계+1 이하면 계책을 받아요. 차례가 끝날 때 네 장까지 가질 수 있어요. 두루마리와 장승 점수는 쓰지 않아요.</li>
  <li>도적떼 그림이 일곱 번 나오면 쳐들어와요. 깨어 있는 장수의 힘이 모든 고을 수보다 적으면, 힘을 가장 적게 보탠 사람이 고을 하나를 잃어요. 막으면 으뜸 공신이 1점, 공이 같으면 계책을 하나씩 골라 받아요.</li>
  <li>장수(${costText(COST.guard)})는 쌀 1로 깨우고, 다음 차례부터 움직이거나 훼방꾼을 쫓아요. 성벽(${costText(COST.wall)})은 7에 버리지 않는 장수를 2장 늘려요.</li>
</ul>`;

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, n]) => n > 0));
const words = (o) => Object.entries(o).map(([k, n]) => `${KO[k]} ${n}`).join(", ");
const svgEl = (tag, attrs) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
};

export function mount(root, api) {
  const people = el("section", "people"), stage = el("section", "map"), dock = el("section", "dock"), log = el("ol", "log");
  const clockBar = el("div", "clock", el("b"), el("span", "", el("i")));
  clockBar.hidden = true;
  const status = el("div", "status"), panel = el("div", "panel"), hand = el("div", "hand"), acts = el("div", "acts");
  status.setAttribute("aria-live", "polite");
  log.setAttribute("aria-label", "지난 일");
  dock.append(status, panel, hand, acts);
  root.append(people, clockBar, stage, dock, log);
  const fx = stageFor(root);

  const svg = svgEl("svg", { role: "img", "aria-label": "섬 지도" });
  const base = svgEl("g", {}), top = svgEl("g", {}), marks = svgEl("g", {});
  svg.append(base, top, marks);
  stage.append(svg);

  let v = null, room = null, me = null, drawn = "";
  let tool = null;    // 지도에서 고르는 중인 일: {do, what?, card?, from?}
  let spot = null;    // 고른 자리 (확인 전)
  let open = null;    // 펼친 판: "trade", "town", {card}, {counter}
  let picks = {}, wants = {};  // 카드 고르기
  let rolling = null;  // 주사위가 구르는 동안 미뤄 둔 다음 상태를 보이는 함수
  // 같은 내용이면 다시 그리지 않아 움직이던 것이 끊기지 않는다.
  const last = {};
  const recent = new Set();  // 내 지난 차례 뒤로 남들이 새로 지은 것
  const same = (what, value) => { const k = JSON.stringify(value); if (last[what] === k) return true; last[what] = k; return false; };

  const nameOf = (i) => room.players[i]?.name ?? "";
  const mine = () => room.seat !== null && v.waiting.includes(room.seat);
  const pt = (i) => [X(v.board.verts[i][0]), Y(v.board.verts[i][1])];
  const mid = (e) => { const [a, b] = v.board.edges[e].map(pt); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const reset = () => { tool = spot = open = null; picks = {}; wants = {}; };

  // 보내는 동안 다시 그려도 괜찮도록, 성공하면 고르던 것을 비운다.
  async function send(action) {
    const ok = await api.act(action);
    if (ok) { reset(); render(); }
    return ok;
  }

  /* 지도에서 고르기 */
  function choices() {
    const can = me?.can ?? {};
    if (!mine()) return null;
    if (v.stage === "setup" && v.setup_at === null) return { do: "build", what: "village", at: "v", list: can.village };
    if (v.stage === "setup" || v.pending?.kind === "roads") {
      const what = tool?.what && can[tool.what]?.length ? tool.what : can.road.length ? "road" : "ship";
      return { do: "build", what, at: "e", list: can[what] };
    }
    if (v.pending?.kind === "robber") return { do: "robber", at: "t", list: can.robber };
    if (can[v.pending?.kind] && v.pending.kind in SPOTS) return { do: v.pending.kind, at: "v", list: can[v.pending.kind] };
    if (!tool || v.pending || v.stage !== "main") return null;
    if (tool.do === "build") return { ...tool, at: tool.what in { road: 1, ship: 1 } ? "e" : "v", list: can[tool.what] ?? [] };
    if (tool.do === "play") {
      const at = { stall: "t", survey: "t", detour: "e" }[tool.card] ?? "v";
      return { ...tool, at, list: (me.spots[tool.card] ?? []).filter((i) => i !== tool.from) };
    }
    if (tool.do === "moveship") return { ...tool, at: "e", list: tool.from == null ? can.shipfrom : me.shipto[tool.from] ?? [] };
    if (tool.do === "march") return { ...tool, at: "v", list: tool.from == null ? can.march : me.marchto[tool.from] ?? [] };
    return { ...tool, at: "v", list: can[tool.do] ?? [] };
  }
  const place = (kind, i) => kind === "v" ? pt(i) : kind === "e" ? mid(i) : [X(v.board.tiles[i].x), Y(v.board.tiles[i].y)];

  const twoStep = (c) => c.do === "moveship" || c.do === "march" || c.card === "survey";
  svg.onclick = (event) => {
    const c = choices();
    if (!c?.list.length) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    let best = null, near = c.at === "t" ? 46 : 38;
    for (const i of c.list) {
      const [x, y] = place(c.at, i), d = Math.hypot(x - p.x, y - p.y);
      if (d < near) { near = d; best = i; }
    }
    if (best === null) { spot = null; render(); return; }
    if (twoStep(c) && c.from == null) { tool = { ...tool, from: best }; spot = null; } else spot = best;
    render();
  };
  function confirmSpot(c) {
    const action = { type: c.do, at: spot };
    if (c.what) action.what = c.what;
    if (c.card) action.card = c.card;
    if (c.from != null) action.from = c.from;
    send(action);
  }

  function drawMap() {
    // 풍수로 숫자가 바뀌면 바탕을 다시 그린다.
    const nums = v.board.tiles.map((t) => t.num).join();
    if (drawn !== nums) {
      const box = bounds(v.board);
      svg.setAttribute("viewBox", box.join(" "));
      stage.style.setProperty("--ratio", box[2] / box[3]);
      base.innerHTML = ground(v.board);  // 숫자와 고정된 그림뿐
      drawn = nums;
    }
    let s = "";
    const piece = (key, body) => `<g class="piece" data-k="${key}">${body}</g>`;
    // 내 것은 흰 테두리, 내 지난 차례 뒤로 남이 새로 지은 것은 금빛 테두리
    const halo = (key, seat) => (seat === room.seat ? "mine" : recent.has(key) ? "fresh" : "");
    for (const [e, seat, kind] of v.roads) s += piece(`r${e}`, road(...v.board.edges[e].map(pt), seat, kind, "", halo(`r${e}`, seat)));
    const at = (i) => [X(v.board.tiles[i].x), Y(v.board.tiles[i].y)];
    for (const h of v.houses) s += piece(`h${h.at}`, house(pt(h.at), h, "", halo(`h${h.at}`, h.seat)));
    for (const g of v.guards) s += piece(`g${g.at}`, guard(pt(g.at), g, "", halo(`g${g.at}`, g.seat)));
    if (v.stall) s += piece("stall", stall(...at(v.stall[0]), v.stall[1]));
    s += piece("goblin", goblin(...at(v.robber)));
    if (v.pirate !== null) s += piece("serpent", serpent(...at(v.pirate)));
    if (!same("top", s)) top.innerHTML = s;

    const c = choices();
    let m = "";
    if (c) {
      const seat = room.seat;
      for (const i of c.list) {
        if (i === spot) continue;
        const [x, y] = place(c.at, i);
        m += `<circle class="spot" cx="${x}" cy="${y}" r="${c.at === "t" ? 16 : 11}"/>`;
      }
      if (c.from != null) { const [x, y] = place(c.at, c.from); m += `<circle class="from" cx="${x}" cy="${y}" r="24"/>`; }
      if (spot !== null) {
        const [x, y] = place(c.at, spot);
        m += `<circle class="chosen" cx="${x}" cy="${y}" r="${c.at === "t" ? 42 : 27}"/>`;
        if (c.at === "e") m += road(...v.board.edges[spot].map(pt), seat, c.what ?? "ship", "ghost");
        else if (c.what || c.card === "tiler") m += house([x, y], { seat, city: c.what !== "village" }, "ghost");
        else if (c.do === "guard") m += guard([x, y], { seat, level: 1 }, "ghost");
      }
    }
    marks.innerHTML = m;
    svg.classList.toggle("picking", !!c);
  }

  /* 사람들 */
  function drawPeople() {
    if (same("people", [v.seats, room.players, room.seat, me?.score, v.actor, v.over, v.stage, v.gains, v.route_owner, v.army_owner, v.crown, v.stall])) return;
    people.replaceChildren(...v.seats.map((p, i) => {
      const points = room.seat === i && me ? me.score : p.score, left = v.goal - points;
      const box = el("div", `person${v.actor === i && !v.over ? " turn" : ""}${room.seat === i ? " me" : ""}${left <= 2 ? " near" : ""}`);
      box.style.setProperty("--race", Math.min(1, points / v.goal));
      box.style.setProperty("--c", SEATS[i]);
      const facts = [`카드 ${p.count}`];
      if (v.options.town) facts.push(`계책 ${p.cards}`, `힘 ${p.power}`);
      else {
        if (p.cards) facts.push(`두루마리 ${p.cards}`);
        if (p.army) facts.push(`장승 ${p.army}`);
      }
      facts.push(`길이 ${p.route}`);
      const honors = [];
      if (v.route_owner === i) honors.push("가장 긴 길");
      if (v.army_owner === i) honors.push("장승 으뜸");
      for (const t in TRACK) if (v.crown[t] === i) honors.push(`${TRACK[t]} 명소`);
      if (v.stall?.[1] === i) honors.push("객주");
      if (p.isles) honors.push(`새 섬 ${p.isles}`);
      if (p.hero) honors.push(`공신 ${p.hero}`);
      if (p.stele) honors.push(`비석 ${p.stele}`);
      box.append(
        el("b", "name", avatar(room.players[i]), nameOf(i) + (room.seat === i ? " (나)" : "")),
        el("strong", "score", points),
        el("small", "", facts.join(" · ")),
      );
      if (honors.length) box.append(el("small", "honor", honors.join(" · ")));
      const got = v.stage === "main" && v.gains?.[i];
      if (got && sum(got)) {
        const gain = el("span", "got", ...Object.entries(got).map(([k, n]) => el("span", "", icon(k), `+${n}`)));
        gain.setAttribute("aria-label", `받은 것: ${words(got)}`);
        box.append(gain);
      }
      return box;
    }));
  }

  /* 상태 글 */
  const list = (seats) => seats.map((s) => `${nameOf(s)}님`).join(", ");
  function message() {
    if (v.over) {
      const w = room.winners[0];
      return room.seat === w ? "축하해요! 이겼어요!" : `${nameOf(w)}님이 이겼어요!`;
    }
    const p = v.pending, yes = mine();
    const others = `${list(v.waiting)}을 기다려요.`;
    if (v.stage === "setup") return yes ? (v.setup_at === null ? "마을을 놓을 자리를 골라 주세요." : "이어서 길을 놓아 주세요.") : `${list(v.waiting)}이 자리를 잡고 있어요.`;
    if (p) {
      if (!yes) return others;
      const n = p.need?.[room.seat];
      if (p.kind === "discard") return p.to === null ? `카드 ${n}장을 버려 주세요.` : `${nameOf(p.to)}님에게 줄 카드 ${n}장을 골라 주세요.`;
      return {
        gold: `받을 재료 ${n}장을 골라 주세요.`,
        robber: v.pirate === null ? "도깨비를 옮길 칸을 골라 주세요." : "도깨비는 땅으로, 이무기는 바다로 옮겨 주세요.",
        steal: "누구의 카드를 가져올까요?",
        roads: `공짜로 놓을 길을 골라 주세요. (${p.left}개 남음)`,
        drop: "계책은 네 장까지예요. 하나를 버려 주세요.",
        port: "재료를 건넬 상대와 재료를 골라 주세요.",
        pay: `${nameOf(p.to)}님의 ${KO[p.get]} 1장과 바꿀 물품을 골라 주세요.`,
        peek: p.what === "plans" ? `${nameOf(p.target)}님의 계책 중 하나를 골라 주세요.` : `${nameOf(p.target)}님의 카드 ${p.left}장을 골라 주세요.`,
        deck: "함께 막아 낸 상으로 받을 계책 더미를 골라 주세요.",
        ...SPOTS,
      }[p.kind];
    }
    if (!yes) return v.partner ? `${nameOf(v.actor)}님이 짓고 있어요. (맞은편 차례)` : `${nameOf(v.actor)}님 차례예요.`;
    if (v.stage === "roll") return "내 차례예요. 주사위를 굴려 주세요.";
    const c = choices();
    if (c) {
      if (c.from == null && c.do === "moveship") return "옮길 배를 골라 주세요.";
      if (c.from == null && c.do === "march") return "움직일 장수를 골라 주세요.";
      if (c.card === "survey") return c.from == null ? "숫자를 바꿀 첫 칸을 골라 주세요." : "맞바꿀 다른 칸을 골라 주세요.";
      return "지도에서 자리를 골라 주세요.";
    }
    return v.partner ? "맞은편 차례예요. 은행 거래와 짓기를 할 수 있어요." : "바꾸거나 지은 뒤 차례를 끝내세요.";
  }
  function drawStatus() {
    const line = el("p", "say", message());
    status.replaceChildren();
    if (v.dice) {
      const dice = el("div", "dice", el("i", "red", v.dice[0]), el("i", "", v.dice[1]));
      dice.setAttribute("aria-label", `주사위 ${v.dice[0] + v.dice[1]}`);
      if (v.event) dice.append(el("i", "event", icon(v.event)));
      status.append(dice);
    }
    status.append(line);
    // 좁은 화면에서 칸이 작아지면 지도를 키워 밀어 가며 볼 수 있다
    if (stage.clientWidth * 86 < 46 * svg.viewBox.baseVal.width) {
      status.append(button(stage.classList.contains("big") ? "지도 한눈에" : "지도 크게", "plain small", () => {
        if (stage.classList.toggle("big")) stage.scrollTo((stage.scrollWidth - stage.clientWidth) / 2, (stage.scrollHeight - stage.clientHeight) / 2);
        render();
      }));
    }
    if (v.options.town && !v.over) {
      const guardPower = v.seats.reduce((n, p) => n + p.power, 0);
      status.append(el("p", "raid", icon("raid"), `도적떼까지 ${7 - v.raid}번 · 도적 ${v.raiders} : 장수 ${guardPower}`));
    }
  }

  /* 펼치는 판 */
  function counter(kinds, store, limit) {
    const row = el("div", "counter");
    for (const k of kinds) {
      const n = store[k] ?? 0;
      const less = button("−", "step", () => { store[k] = n - 1; render(); });
      const more = button("+", "step", () => { store[k] = n + 1; render(); });
      less.disabled = !n;
      more.disabled = !limit(k, n);
      less.setAttribute("aria-label", `${KO[k]} 빼기`);
      more.setAttribute("aria-label", `${KO[k]} 더하기`);
      row.append(el("div", `pick${n ? " on" : ""}`, icon(k), el("small", "", KO[k]), el("b", "", n), el("div", "steps", less, more)));
    }
    return row;
  }
  function pickCards(kinds, need, limit, label, make) {
    const go = button(`${label} (${sum(picks)}/${need})`, "primary", () => send(make(clean(picks))));
    go.disabled = sum(picks) !== need;
    panel.append(counter(kinds, picks, (k, n) => sum(picks) < need && limit(k, n)), el("div", "row", go));
  }
  const kinds = () => (v.options.town ? [...RES, ...GOODS] : RES);

  function drawPanel() {
    panel.replaceChildren();
    panel.classList.toggle("ask", !!me && !v.over && mine() && (!!v.pending || (!!v.offer && v.actor !== room.seat)));
    if (!me || v.over) return;
    const p = v.pending;
    if (p && mine()) {
      const n = p.need?.[room.seat];
      if (p.kind === "discard") return pickCards(kinds(), n, (k, c) => c < me.hand[k], p.to === null ? "버리기" : "주기", (cards) => ({ type: "discard", cards }));
      if (p.kind === "gold") return pickCards(RES, n, (k, c) => c < v.bank[k], "받기", (cards) => ({ type: "gold", cards }));
      if (p.kind === "steal") {
        panel.append(el("div", "row", ...p.from.map((s) => button(`${nameOf(s)} (카드 ${v.seats[s].count})`, "plain", () => send({ type: "steal", target: s })))));
        return;
      }
      if (p.kind === "port") {
        const own = RES.filter((k) => me.hand[k]);
        if (!picks.kind || !me.hand[picks.kind]) picks = { kind: own[0] };
        panel.append(el("div", "row", ...own.map((k) => {
          const b = button("", `plain small${picks.kind === k ? " on" : ""}`, () => { picks = { kind: k }; render(); });
          b.append(icon(k), KO[k]);
          return b;
        })), el("div", "row", ...p.left.map((s) => button(`${nameOf(s)}에게 건네기`, "primary small", () => send({ type: "port", target: s, kind: picks.kind }))),
          button("그만하기", "plain small", () => send({ type: "done" }))));
        return;
      }
      if (p.kind === "pay") {
        panel.append(el("div", "row", ...GOODS.filter((k) => me.hand[k]).map((k) => {
          const b = button("", "plain small", () => send({ type: "pay", kind: k }));
          b.append(icon(k), KO[k]);
          return b;
        })));
        return;
      }
      if (p.kind === "deck") {
        panel.append(el("div", "row", ...Object.keys(TRACK).map((t) => button(TRACK[t], "plain", () => send({ type: "deck", track: t })))));
        return;
      }
      if (p.kind === "peek" && p.what === "hand") {
        return pickCards(kinds().filter((k) => p.cards[k]), p.left, (k, c) => c < p.cards[k], "가져오기", (cards) => ({ type: "peek", cards }));
      }
      if (p.kind === "peek") {
        panel.append(...p.cards.map((c) => el("div", "carditem", el("p", "", el("b", "", CARDS[c][0]), ` ${CARDS[c][1]}`), button("가져오기", "plain small", () => send({ type: "peek", card: c })))));
        return;
      }
      if (p.kind === "drop") {
        panel.append(...me.cards.map((c) => el("div", "carditem", el("p", "", el("b", "", CARDS[c][0]), ` ${CARDS[c][1]}`), button("버리기", "plain small", () => send({ type: "drop", card: c })))));
        return;
      }
    }
    const c = choices();
    if (c) return drawChoice(c);
    if (open === "trade" || open?.counter) return drawTrade();
    if (v.offer) drawOffer();
    if (open === "town") return drawTown();
    if (open?.card) return drawCard(open.card);
  }

  function drawChoice(c) {
    const row = el("div", "row"), can = me.can;
    const auto = v.stage === "setup" || v.pending;
    if (auto && c.what && c.at === "e" && can.road.length && can.ship.length) {
      for (const w of ["road", "ship"]) row.append(button(BUILD[w], c.what === w ? "plain on" : "plain", () => { tool = { what: w }; spot = null; render(); }));
    }
    if (!c.list.length) row.append(el("p", "soft", "지금은 놓을 자리가 없어요."));
    if (c.list.length && !(c.from == null && twoStep(c))) {
      const go = button(spot === null ? "자리를 골라 주세요" : c.card ? "여기로 정하기" : c.at === "t" || c.from != null ? "여기로 옮기기" : "여기로 정하기", "primary", () => confirmSpot(c));
      go.disabled = spot === null;
      row.append(go);
    }
    if (v.pending?.kind === "roads") row.append(button("그만 놓기", "plain", () => send({ type: "done" })));
    if (!auto) row.append(button("취소", "plain", () => { reset(); render(); }));
    panel.append(row);
  }

  function drawTrade() {
    const back = open?.counter;  // 다르게 제안하는 중이면 그 제안의 번호
    const give = clean(picks), get = clean(wants);
    panel.append(el("h3", "", "내가 줄 것"), counter(kinds(), picks, (k, n) => n < me.hand[k] && !wants[k]));
    panel.append(el("h3", "", "내가 받을 것"), counter(kinds(), wants, (k, n) => n < 9 && !picks[k]));
    const row = el("div", "row"), ok = sum(give) && sum(get);
    if (back) {
      const b = button("다르게 제안하기", "primary", () => send({ type: "reply", id: back, answer: "counter", give, get }));
      b.disabled = !ok;
      row.append(b);
    } else {
      const [k] = Object.keys(give), one = Object.keys(give).length === 1 && sum(get) === 1 && give[k] === me.rates[k];
      const bank = button("은행과 바꾸기", one ? "primary" : "plain", () => send({ type: "bank", give: k, get: Object.keys(get)[0] }));
      bank.disabled = !one;
      const ask = button("모두에게 묻기", one ? "plain" : "primary", () => send({ type: "offer", give, get }));
      ask.disabled = !ok;
      if (!v.partner) row.append(ask);
      row.append(bank);
    }
    row.append(button("닫기", "plain", () => { reset(); render(); }));
    panel.append(row);
    if (!back) panel.append(el("p", "soft", `은행에 내는 장수: ${kinds().map((k) => `${KO[k]} ${me.rates[k]}`).join(", ")}`));
  }

  const bundle = (o) => el("span", "bundle", ...Object.entries(o).map(([k, n]) => el("span", "", icon(k), `${KO[k]} ${n}`)));
  function drawOffer() {
    const o = v.offer, box = el("div", "offer");
    if (room.seat === v.actor) {
      box.append(el("p", "", "내 제안: ", bundle(o.give), " 주고 ", bundle(o.get), " 받기"));
      room.players.forEach((p, s) => {
        if (s === room.seat) return;
        const r = o.replies[s], line = el("div", "reply", el("b", "", p.name));
        if (!r) line.append(el("span", "soft", "생각 중"));
        else if (r.answer === "no") line.append(el("span", "soft", "싫대요"));
        else if (r.answer === "none") line.append(el("span", "soft", "없대요"));
        else {
          const seen = r.answer === "yes" ? { give: o.give, get: o.get } : { give: r.get, get: r.give };
          line.append(r.answer === "yes" ? el("span", "", "좋대요") : el("span", "", "이렇게 하재요: ", bundle(seen.give), " 주고 ", bundle(seen.get), " 받기"));
          line.append(button("바꾸기", "primary small", () => send({ type: "deal", id: o.id, target: s, seen })));
        }
        box.append(line);
      });
      box.append(el("div", "row", button("제안 거두기", "plain small", () => send({ type: "withdraw" }))));
    } else {
      box.append(el("p", "", el("b", "", `${nameOf(v.actor)}님의 제안`)), el("p", "", "받을 것 ", bundle(o.give), " · 줄 것 ", bundle(o.get)));
      const r = o.replies[room.seat]?.answer;
      const has = Object.entries(o.get).every(([k, n]) => me.hand[k] >= n);
      const yes = button(r === "yes" ? "좋다고 했어요" : "좋아요", "primary small", () => api.act({ type: "reply", id: o.id, answer: "yes" }));
      const no = button(r === "no" ? "싫다고 했어요" : "싫어요", "plain small", () => api.act({ type: "reply", id: o.id, answer: "no" }));
      const none = button(r === "none" ? "없다고 했어요" : "없어요", "plain small", () => api.act({ type: "reply", id: o.id, answer: "none" }));
      none.disabled = r === "none";
      yes.disabled = !has || r === "yes";
      no.disabled = r === "no";
      box.append(el("div", "row", yes, no, none, button(r === "counter" ? "다시 제안하기" : "다르게 제안", "plain small", () => {
        open = { counter: o.id };
        picks = Object.fromEntries(Object.entries(o.get).map(([k, n]) => [k, Math.min(n, me.hand[k])]));
        wants = { ...o.give };
        render();
      })));
    }
    panel.append(box);
  }

  function drawTown() {
    const can = me.can;
    for (const t in TRACK) {
      const lv = v.seats[room.seat].level[t], cost = me.costs[t];
      const bar = el("span", "bar", ...[1, 2, 3, 4, 5].map((i) => el("i", i <= lv ? "on" : "")));
      bar.setAttribute("aria-label", `${lv}단계`);
      const b = button(cost ? `발전: ${words(cost)}` : "끝까지 발전", "plain small", () => send({ type: "improve", track: t }));
      b.dataset.t = t;
      b.disabled = !can.improve?.includes(t);
      panel.append(el("div", `track ${t}`, icon(t), el("div", "", el("b", "", TRACK[t]), bar, el("small", "", PERK[t])), b));
    }
    const row = el("div", "row");
    const add = (label, what, cost) => {
      const b = button(cost ? `${label} (${cost})` : label, "plain small", () => { reset(); tool = { do: what }; render(); });
      b.disabled = !can[what]?.length;
      b.dataset.w = what;
      row.append(b);
    };
    add("성벽 쌓기", "wall", words(COST.wall));
    add("장수 들이기", "guard", words(COST.guard));
    add("깨우기", "wake", words(COST.wake));
    add("승급", "promote", v.free_up ? "공짜" : words(COST.promote));
    add("움직이기", "march");
    add("훼방꾼 쫓기", "chase");
    row.append(button("닫기", "plain small", () => { reset(); render(); }));
    panel.append(row);
  }

  function drawCard(card) {
    const [name, text, ask] = CARDS[card], row = el("div", "row"), play = (more) => send({ type: "play", card, ...more });
    panel.append(el("p", "", el("b", "", name), ` ${text}`));
    const early = card === "fortune";
    const now = mine() && !v.pending && (v.options.town ? v.stage === (early ? "roll" : "main") : !v.played) && me.cards.includes(card) && card !== "feast";
    if (!now) {
      if (card !== "feast") panel.append(el("p", "soft", me.cards.includes(card) ? (early ? "내 차례에 주사위를 굴리기 전에 쓸 수 있어요." : "지금은 쓸 수 없어요.") : "산 다음 차례부터 쓸 수 있어요."));
    } else if (ask === "cards") {
      pickCards(RES, Math.min(2, sum(Object.fromEntries(RES.map((k) => [k, v.bank[k]])))), (k, n) => n < v.bank[k], "받기", (cards) => ({ type: "play", card, cards }));
    } else if (ask === "res" || ask === "good" || ask === "kind") {
      for (const k of { res: RES, good: GOODS, kind: [...RES, ...GOODS] }[ask]) {
        const b = button("", "plain small", () => play({ kind: k }));
        b.append(icon(k), KO[k]);
        row.append(b);
      }
    } else if (ask === "target") {
      room.players.forEach((p, s) => s !== room.seat && row.append(button(`${p.name} (${v.seats[s].score}점)`, "plain small", () => play({ target: s }))));
    } else if (ask === "map") {
      const b = button(me.spots[card]?.length ? "자리 고르기" : "쓸 수 있는 자리가 없어요", "primary small", () => { reset(); tool = { do: "play", card }; render(); });
      b.disabled = !me.spots[card]?.length;
      row.append(b);
    } else if (ask === "dice") {
      for (const key of ["red", "white"]) {
        picks[key] ??= 3;
        panel.append(el("div", "row", el("span", "", key === "red" ? "빨간 눈" : "흰 눈"), ...[1, 2, 3, 4, 5, 6].map((n) => button(n, picks[key] === n ? "plain small on" : "plain small", () => { picks[key] = n; render(); }))));
      }
      row.append(button(`${picks.red + picks.white}으로 정하기`, "primary small", () => play({ red: picks.red, white: picks.white })));
    } else row.append(button("쓰기", "primary small", () => play()));
    if (v.options.town && me.cards.length > 4 && v.actor === room.seat && !v.pending) row.append(button("버리기", "plain small", () => send({ type: "drop", card })));
    row.append(button("닫기", "plain small", () => { reset(); render(); }));
    panel.append(row);
  }

  /* 손패와 단추 */
  function drawHand() {
    if (same("hand", [me?.hand, me?.cards, me?.fresh, open?.card, v.over])) return;
    hand.replaceChildren();
    if (!me) return;
    const row = el("div", "cards");
    for (const k of kinds()) row.append(el("div", `card${me.hand[k] ? "" : " none"}`, icon(k), el("b", "", me.hand[k]), el("small", "", KO[k])));
    hand.append(row);
    const all = [...me.cards, ...me.fresh];
    if (!all.length || v.over) return;
    const names = [...new Set(all)];
    hand.append(el("div", "row", ...names.map((c) => {
      const n = all.filter((x) => x === c).length;
      const b = button(CARDS[c][0] + (n > 1 ? ` ×${n}` : ""), `plain small scroll${open?.card === c ? " on" : ""}`, () => {
        const same = open?.card === c;
        reset();
        if (!same) open = { card: c };
        render();
      });
      b.dataset.card = c;
      return b;
    })));
  }
  let dial = null;
  function drawActs() {
    if (dial?.isConnected && !rolling && me && !v.over && mine() && !v.pending && v.stage === "roll") return;
    acts.replaceChildren();
    if (!me || v.over || !mine() || v.pending || v.stage === "setup") return;
    if (v.stage === "roll") {
      if (rolling) return;
      if (calm()) acts.append(button("주사위 굴리기", "primary wide", () => send({ type: "roll" })));
      // 재미로 고르는 세기일 뿐, 눈은 서버가 고르게 정한다.
      else if (!dial?.isConnected) acts.append((dial = gauge((power) => send({ type: "roll", power }))));
      return;
    }
    const can = me.can;
    const add = (name, label, cost, on, enabled, fn) => {
      const b = button("", `act${on ? " on" : ""}`, () => { reset(); if (!on) fn(); render(); });
      b.append(el("b", "", label));
      b.dataset.w = name;
      if (cost) b.append(el("span", "cost", ...Object.entries(cost).flatMap(([k, n]) => Array.from({ length: n }, () => icon(k)))));
      if (cost) b.setAttribute("aria-label", `${label}: ${words(cost)}`);
      b.disabled = !enabled;
      acts.append(b);
    };
    for (const w in BUILD) {
      if (w === "ship" && !v.options.sea) continue;
      add(w, `${BUILD[w]} ${v.seats[room.seat].left[w]}`, COST[w], tool?.what === w, can[w]?.length, () => (tool = { do: "build", what: w }));
    }
    if (v.options.sea) add("moveship", "배 옮기기", null, tool?.do === "moveship", can.shipfrom?.length, () => (tool = { do: "moveship" }));
    if (v.options.town) add("town", "고을 돌보기", null, open === "town", true, () => (open = "town"));
    else {
      const b = button("", "act", () => send({ type: "scroll" }));
      b.append(el("b", "", `두루마리 ${v.deck}`), el("span", "cost", ...Object.keys(COST.scroll).map((k) => icon(k))));
      b.setAttribute("aria-label", `두루마리 사기: ${words(COST.scroll)}`);
      b.disabled = !can.scroll;
      b.dataset.w = "scroll";
      acts.append(b);
    }
    add("trade", "바꾸기", null, open === "trade", sum(me.hand) > 0, () => (open = "trade"));
    acts.append(button("차례 끝내기", "primary end", () => send({ type: "end" })));
  }

  function drawLog() {
    log.replaceChildren(...v.log.slice().reverse().map((t) => el("li", "", t.replace(/@(\d)/g, (_, i) => nameOf(+i)))));
  }

  // 휴대폰에서 지도나 펼친 판이 화면 밖에 있으면 데려온다.
  let looking = "";
  function follow() {
    const c = choices();
    const now = c ? `map${c.do}${c.what}${c.from}` : open ? `panel${JSON.stringify(open)}` : "";
    if (now === looking) return;
    looking = now;
    if (!now) return;
    if (c && stage.getBoundingClientRect().top < 0) stage.scrollIntoView({ block: "start" });
    else if (!c) panel.scrollIntoView({ block: "nearest" });
  }

  /* 막바지 제한 시간. 다 되면 화면들이 서버에 알리고, 정말 지났는지는 서버가 확인한다. */
  const time = (s) => (s >= 60 ? `${Math.floor(s / 60)}분${s % 60 ? ` ${s % 60}초` : ""}` : `${s}초`);
  let clock = null, told = 0, ticked = -1;
  function drawClock() {
    clockBar.hidden = !clock || v.over;
    if (clockBar.hidden) return;
    const rest = clock.left - (performance.now() - clock.at) / 1000, sec = Math.max(0, Math.min(clock.total, Math.ceil(rest)));
    const me = v.waiting.includes(room.seat), who = me ? "내 시간" : v.waiting.length === 1 ? `${nameOf(v.waiting[0])}님` : "답을 기다려요";
    clockBar.firstChild.textContent = `${who} ${time(sec)}`;
    clockBar.lastChild.firstChild.style.width = `${Math.max(0, Math.min(1, rest / clock.total)) * 100}%`;
    clockBar.classList.toggle("hurry", sec <= 10);
    if (me && sec <= 10 && sec !== ticked && rest > 0) { ticked = sec; sfx("tick", 1); if (sec <= 3) buzz(30); }
    // 당사자의 화면이 먼저, 끊겨 있으면 다른 사람의 화면이 알린다
    if (room.seat !== null && rest <= (me ? -0.3 : -2) && performance.now() - told > 3000) { told = performance.now(); api.act({ type: "timeout", no: clock.no }); }
  }
  const clockTimer = setInterval(() => { if (v) drawClock(); }, 200);

  function render() {
    drawPeople();
    drawMap();
    drawStatus();
    drawPanel();
    drawHand();
    drawActs();
    drawLog();
    follow();
  }

  /* 바뀐 것을 움직임으로 보이기 */
  const center = (e) => { const b = e?.getBoundingClientRect(); return b && [b.left + b.width / 2, b.top + b.height / 2]; };
  const onScreen = ([x, y]) => { const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()); return [p.x, p.y]; };
  // 키운 지도에서 남이 지은 곳이 밖에 있으면 데려온다
  const lookAt = (at) => {
    if (!stage.classList.contains("big")) return;
    const [x, y] = onScreen(at), b = stage.getBoundingClientRect();
    if (x < b.left + 30 || x > b.right - 30 || y < b.top + 30 || y > b.bottom - 30) stage.scrollBy(x - b.left - b.width / 2, y - b.top - b.height / 2);
  };
  const seatAt = (s) => center(people.children[s]);
  // 내 것은 손패로, 남의 것은 그 사람 칸으로
  const purse = (s, k) => {
    const i = s === room.seat ? kinds().indexOf(k) : -1;
    return i < 0 ? people.children[s] : hand.querySelector(".cards")?.children[i];
  };
  const pieceOf = (key) => top.querySelector(`[data-k="${key}"]`);
  const ring = (x, y, r = 46, late = 0, color = "#fffdf2") => {
    const c = svgEl("circle", { cx: x, cy: y, r, class: "ring", stroke: color });
    svg.append(c);
    c.animate([{ transform: "scale(.3)", opacity: 0.9 }, { transform: "scale(1)", opacity: 0 }], { duration: 640, delay: late + 230, fill: "both" }).onfinish = () => c.remove();
  };
  function flyCards(cards, from, seat, delay = 0) {
    let i = 0;
    for (const [k, n] of Object.entries(cards)) for (let j = 0; j < Math.min(n, 5); j++) {
      const to = purse(seat, k);
      fx.fly(k, from, center(to), delay + 90 * i++, () => { sfx("coin"); pop(purse(seat, k), 1.12); });
    }
    return i ? delay + 90 * i + 450 : 0;
  }
  const flyBacks = (n, from, to, delay = 0) => {
    for (let i = 0; i < Math.min(n, 6); i++) fx.fly(null, from, to, delay + 90 * i);
    if (n) sfx("card");
    return n ? 700 : 0;
  };

  function harvest() {
    const total = v.dice[0] + v.dice[1], hot = [];
    v.board.tiles.forEach((t, i) => { if (t.num === total && i !== v.robber) hot.push(t); });
    for (const t of hot) {
      const glow = svgEl("polygon", { points: t.v.map((i) => pt(i).join()).join(" "), class: "glow" });
      svg.append(glow);
      glow.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0.3 }, { opacity: 1 }, { opacity: 0 }], { duration: 1300 }).onfinish = () => glow.remove();
    }
    const source = { silk: "cotton", brass: "stone", paper: "bamboo" };
    let wait = 0;
    // 막힌 칸의 숫자가 나왔으면 훼방꾼이 으스댄다
    const held = v.board.tiles[v.robber];
    if (held.num === total && v.houses.some((h) => held.v.includes(h.at))) { slide(pieceOf("goblin"), 0, 0, 22); ring(X(held.x), Y(held.y), 50); wait = 400; }
    v.gains?.forEach((got, s) => {
      const near = (k) => hot.filter((t) => t.kind === (source[k] ?? k) && v.houses.some((h) => h.seat === s && t.v.includes(h.at)));
      for (const [k, n] of Object.entries(got)) {
        const from = near(k);
        if (s === room.seat && n && from.length) fx.later(700 + 110 * n, () => fx.float(`+${n}`, center(purse(s, k))));
        for (let i = 0; i < n && from.length; i++) {
          const t = from[i % from.length], delay = 250 + 110 * i + 60 * s;
          fx.fly(k, onScreen([X(t.x), Y(t.y)]), center(purse(s, k)), delay, () => { sfx("coin"); pop(purse(s, k), 1.12); });
          wait = Math.max(wait, delay + 350);
        }
      }
    });
    return wait;
  }

  // 지난 상태와 견주어 달라진 말을 움직인다. 다음 상태를 미룰 시간을 돌려준다.
  function animate(old) {
    let wait = 0;
    const hold = (ms) => { wait = Math.max(wait, ms); };
    // 크게 알릴 일이 겹치면 하나씩 차례로 보인다
    let free = 0;
    const tell = (ms, title, text, cls, sound) => { fx.later(free, () => { fx.banner(title, text, cls, ms); sound?.(); }); free += ms + 200; hold(free); };
    // 남이 지은 것은 그 사람 칸에서 지도로 날아온다. 누가 어디에 지었는지 눈이 따라가게.
    const arrive = (g, seat, [x, y], size, loud) => {
      const late = seat === room.seat ? 0 : 430;
      if (late && v.actor !== room.seat) lookAt([x, y]);
      if (late) fx.toss(SEATS[seat], seatAt(seat), onScreen([x, y]), late);
      drop(g, late);
      ring(x, y, size, late, SEATS[seat]);
      fx.later(late + 270, () => sfx("place", loud));
      hold(late + 300);
    };
    // 내 손에서 드나든 카드. 훔친 것이 무엇인지는 두 사람만 안다.
    const moved = (sign) => (me && old.me ? clean(Object.fromEntries(kinds().map((k) => [k, sign * (me.hand[k] - old.me.hand[k])]))) : {});
    const had = new Map(old.roads.map(([e, s, k]) => [e, [s, k]])), has = new Set(v.roads.map(([e]) => e));
    const gone = old.roads.filter(([e, , k]) => k === "ship" && !has.has(e));
    for (const [e, s, k] of v.roads) {
      if (had.has(e)) continue;
      const g = pieceOf(`r${e}`), to = mid(e), from = gone.find((x) => x[1] === s);
      if (k === "ship" && from) { const p = mid(from[0]); slide(g, p[0] - to[0], p[1] - to[1]); ring(...to, 44, 300, SEATS[s]); fx.later(270, () => sfx("place", 0.2)); hold(500); } else arrive(g, s, to, 40, 0.2);
    }
    for (const h of v.houses) {
      const o = old.houses.find((x) => x.at === h.at), g = pieceOf(`h${h.at}`);
      if (!o || o.city !== h.city) arrive(g, h.seat, pt(h.at), h.city ? 78 : 56, h.city ? 1 : 0.6); else if (o.wall !== h.wall || o.crown !== h.crown) { pop(g, 1.6); sfx("good"); ring(...pt(h.at), 64, 0, SEATS[h.seat]); hold(400); }
    }
    const left = old.guards.filter((o) => !v.guards.some((g) => g.at === o.at && g.seat === o.seat));
    for (const g of v.guards) {
      const o = old.guards.find((x) => x.at === g.at && x.seat === g.seat), e = pieceOf(`g${g.at}`), to = pt(g.at);
      if (o) { if (o.level !== g.level || (g.on && !o.on)) { pop(e, 1.7); ring(...to, 44, 0, SEATS[g.seat]); sfx("pick"); } continue; }
      const from = left.find((x) => x.seat === g.seat && x.level === g.level);
      if (from) { const p = pt(from.at); slide(e, p[0] - to[0], p[1] - to[1], 14); ring(...to, 44, 400, SEATS[g.seat]); hold(550); } else arrive(e, g.seat, to, 46, 0.4);
    }
    for (const [key, was, now] of [["goblin", old.robber, v.robber], ["serpent", old.pirate, v.pirate]]) {
      if (was === now) continue;
      const a = v.board.tiles[was], b = v.board.tiles[now];
      slide(pieceOf(key), X(a.x) - X(b.x), Y(a.y) - Y(b.y), key === "goblin" ? 60 : 0);
      fx.later(600, () => { shake(svg, 0.5); buzz(40); sfx("slam", 0.6); });
      hold(750);
    }
    if (v.crops !== old.crops) hold(harvest());
    if (v.stall && String(v.stall) !== String(old.stall)) { drop(pieceOf("stall")); fx.later(270, () => sfx("place", 0.4)); hold(350); }
    if (v.board.tiles.some((t, i) => t.num !== old.board.tiles[i].num)) { shake(svg, 0.4); sfx("good"); }

    const seen = old.shows.at(-1)?.id ?? 0, middle = center(stage);
    for (const x of v.shows) {
      if (x.id <= seen) continue;
      if (x.kind === "take") hold(flyCards(x.cards, middle, x.to));
      if (x.kind === "drop") hold(flyBacks(x.n, seatAt(x.seat), middle));
      if (x.kind === "steal") {
        const loss = x.target === room.seat, mark = loss ? "−" : "+", what = loss || x.to === room.seat ? moved(loss ? -1 : 1) : {};
        if (sum(what) === x.n) {
          for (const [k, n] of Object.entries(what)) {
            const own = center(purse(room.seat, k)), at = wait;
            fx.fly(k, loss ? own : seatAt(x.target), loss ? seatAt(x.to) : own, at);
            fx.later(at + (loss ? 100 : 600), () => fx.float(`${KO[k]} ${mark}${n}`, own, loss ? "loss" : ""));
          }
          sfx("card");
          hold(wait + 900);
        } else hold(flyBacks(x.n, seatAt(x.target), seatAt(x.to), wait));
        if (loss) { shake(hand, 0.6); buzz([30, 40, 30]); sfx("bad"); }
      }
      if (x.kind === "bank") { flyBacks(sum(x.give), seatAt(x.seat), middle); hold(flyCards(x.get, middle, x.seat, 250)); }
      if (x.kind === "trade") { hold(flyCards(x.give, seatAt(x.seat), x.target)); hold(flyCards(x.get, seatAt(x.target), x.seat)); }
      if (x.kind === "card") tell(x.seat === room.seat ? 900 : 1700, CARDS[x.card][0], x.seat === room.seat ? "" : `${nameOf(x.seat)}님이 펼쳤어요. ${CARDS[x.card][1]}`, "scrolled", () => { sfx("flip"); buzz(20); });
      if (x.kind === "rush") {
        tell(2800, "막바지 승부!", `${nameOf(x.seat)}님이 ${v.seats[x.seat].score}점에 닿았어요. 다음 차례부터 한 차례에 ${time(v.limit)}!`, "rush", () => {
          shake(stage, 1); sfx("drum", 1); buzz([80, 60, 80, 60, 160]);
          fx.later(450, () => sfx("drum", 1)); fx.later(900, () => { sfx("slam", 1); shake(people, 0.6); });
        });
      }
      if (x.kind === "raid") {
        tell(2000, "도적떼 침입!", `도적 ${x.foes} : 장수 ${x.power} · ${x.held ? "막아 냈어요!" : "막지 못했어요…"}`, x.held ? "held" : "lost", () => {
          shake(stage, 1); sfx("drum", 0.8); buzz([60, 60, 60, 60, 120]);
          fx.later(1100, () => sfx(x.held ? "good" : "bad"));
        });
      }
    }

    v.seats.forEach((p, s) => {
      const o = old.seats[s];
      if (p.score > o.score) pop(people.children[s]?.querySelector(".score"), 1.9);
      // 무슨 카드인지는 비밀이므로 뒷면만 보인다
      if (p.cards > o.cards) hold(flyBacks(p.cards - o.cards, middle, seatAt(s)));
      for (const t in TRACK) if (p.level[t] > o.level[t]) { fx.fly(t, middle, seatAt(s), 0, () => { pop(people.children[s], 1.06); sfx("good"); }); hold(700); }
      if (p.isles > o.isles) tell(1300, "새 섬에 닿았어요!", `${nameOf(s)}님 +2점`, "honored", () => sfx("good"));
    });
    const who = (s, title) => tell(1300, title, `${nameOf(s)}님 +2점`, "honored", () => sfx("good"));
    if (v.route_owner !== null && v.route_owner !== old.route_owner) who(v.route_owner, "가장 긴 길!");
    if (v.army_owner !== null && v.army_owner !== old.army_owner) who(v.army_owner, "장승 으뜸!");
    for (const t in TRACK) if (v.crown[t] !== null && v.crown[t] !== old.crown[t]) who(v.crown[t], `${TRACK[t]} 명소!`);

    if (v.over && !old.over) { sfx("slam", 1); hold(900); }  // 누가 이겼는지는 공통 틀이 크게 알린다
    // 내 차례가 아닌데 내가 골라야 할 일이 생기면 부른다
    const asked = (x) => x.waiting.includes(room.seat) && x.actor !== room.seat && !x.over && `${x.pending?.kind}${x.offer?.id}`;
    if (asked(v) && v.stage !== "setup" && asked(v) !== asked(old)) {
      fx.later(wait, () => { panel.scrollIntoView({ block: "nearest", behavior: "smooth" }); shake(panel, 0.4); sfx("pick"); buzz([25, 60, 25]); });
    }
    return wait;
  }

  let came = 0;  // 상태가 도착한 때. 주사위가 구르는 동안에도 시간은 흐른다
  function apply(view, nextRoom) {
    const key = (x) => x && JSON.stringify([x.stage, x.setup_at, x.actor, x.partner, x.pending?.kind, x.pending?.left]);
    // 국면이 바뀌면 고르던 것을 비운다. 남이 제안에 답했을 때는 그대로 둔다.
    if (key(v) !== key(view)) reset();
    if (v && nextRoom.seat !== null) {
      if (v.actor === nextRoom.seat && view.actor !== v.actor) recent.clear();
      const note = (k, seat, was) => { if (!was && seat !== nextRoom.seat) recent.add(k); };
      for (const [e, s] of view.roads) note(`r${e}`, s, v.roads.some((x) => x[0] === e));
      for (const h of view.houses) note(`h${h.at}`, h.seat, v.houses.some((x) => x.at === h.at && x.city === h.city));
      for (const g of view.guards) note(`g${g.at}`, g.seat, v.guards.some((x) => x.at === g.at && x.seat === g.seat));
    }
    v = view;
    room = nextRoom;
    me = view.me;
    if (view.clock?.no !== clock?.no) { ticked = -1; told = 0; }
    clock = view.clock && { ...view.clock, at: came };
    drawClock();
    if (open?.counter && open.counter !== v.offer?.id) reset();
    const c = choices();
    if (spot !== null && !c?.list.includes(spot)) spot = null;
    if (me && (open === "trade" || open?.counter)) for (const k in picks) picks[k] = Math.min(picks[k], me.hand[k]);
    render();
  }

  return {
    update(view, nextRoom) {
      came = performance.now();
      rolling?.();
      const old = v;
      if (!old || document.hidden || calm()) { apply(view, nextRoom); return 0; }
      if (view.rolls === old.rolls) { apply(view, nextRoom); return animate(old); }
      // 숫자가 나온 뒤에야 재료와 다음 할 일을 보여 준다.
      const total = view.dice[0] + view.dice[1];
      const time = fx.dice(view.dice, view.power, total === 7 ? (view.options.town && !view.raids ? "도깨비는 아직 잠들어 있어요" : "도깨비가 들썩여요!") : `${nameOf(old.actor)}님이 던졌어요`);
      rolling = () => { rolling = null; apply(view, nextRoom); return animate(old); };
      acts.replaceChildren();
      let extra = 700;
      if (view.shows.some((x) => x.kind === "raid" && x.id > (old.shows.at(-1)?.id ?? 0))) extra = 2100;
      fx.later(time, () => rolling?.());
      return time + extra;
    },
    destroy() { clearInterval(clockTimer); rolling = null; fx.stop(); },
  };
}
