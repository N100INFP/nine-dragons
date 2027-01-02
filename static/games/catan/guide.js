// 다도해 개척기의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { calm, sfx, pop } from "/static/fx.js";
import { KO, RES, GOODS, icon, X, Y, ground, bounds, road, house, guard, goblin } from "./art.js";
import { gauge, stageFor, drop, slide, rollTime } from "./motion.js";
import { CARDS, COST, TRACK } from "./game.js";

const sum = (o) => Object.values(o ?? {}).reduce((a, b) => a + b, 0);
const words = (o) => Object.entries(o).map(([k, n]) => `${KO[k]} ${n}`).join(", ");

export const core = [
  "내 숫자가 나오면 <b>재료를 받고</b>, 그 재료로 <b>길과 마을</b>을 지어 땅을 넓혀요.",
  "재료가 모자라면 <b>서로 바꾸세요.</b> 혼자서는 다 모으기 어려워요.",
  "마을은 1점, 고을은 2점. <b>목표 점수를 먼저 채우면</b> 이겨요.",
];

/* ── 튜토리얼 ─────────────────────────────── */

// 일곱 칸짜리 작은 섬
const LAND = [[-1, -3, "bamboo", 5], [1, -3, "stone", 10], [-2, 0, "clay", 9], [0, 0, "rice", 8], [2, 0, "cotton", 4], [-1, 3, "cotton", 11], [1, 3, "bamboo", 6]];
function smallBoard() {
  const verts = [], edges = [], at = new Map();
  const vert = (x, y) => { const k = `${x},${y}`; if (!at.has(k)) { at.set(k, verts.length); verts.push([x, y]); } return at.get(k); };
  const tiles = LAND.map(([x, y, kind, num]) => {
    const v = [[0, -2], [1, -1], [1, 1], [0, 2], [-1, 1], [-1, -1]].map(([a, b]) => vert(x + a, y + b));
    v.forEach((a, i) => { const b = v[(i + 1) % 6]; if (!edges.some((e) => e.includes(a) && e.includes(b))) edges.push([a, b]); });
    return { x, y, kind, num, v };
  });
  return { tiles, verts, edges, harbors: [] };
}
function island(stage) {
  const board = smallBoard(), box = el("section", "map");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", bounds(board).join(" "));
  const layer = () => svg.appendChild(document.createElementNS("http://www.w3.org/2000/svg", "g"));
  const base = layer(), top = layer(), marks = layer();
  base.innerHTML = ground(board);
  box.append(svg);
  stage.append(box);
  const pt = (i) => [X(board.verts[i][0]), Y(board.verts[i][1])];
  const ends = (e) => board.edges[e].map(pt);
  const mid = (e) => { const [a, b] = ends(e); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const put = (html) => { const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.setAttribute("class", "piece"); g.innerHTML = html; top.append(g); return g; };
  // 자리를 보여 주고 하나를 누르면 then(자리)
  const choose = (list, place, then) => {
    marks.innerHTML = list.map((i) => { const [x, y] = place(i); return `<circle class="spot" cx="${x}" cy="${y}" r="11"/>`; }).join("");
    svg.onclick = (event) => {
      const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
      const far = (i) => { const [x, y] = place(i); return Math.hypot(x - p.x, y - p.y); };
      const best = list.reduce((a, b) => (far(a) <= far(b) ? a : b));
      if (far(best) > 42) return;
      svg.onclick = null;
      marks.innerHTML = "";
      then(best);
    };
  };
  const screen = ([x, y]) => { const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM()); return [p.x, p.y]; };
  return { board, svg, pt, ends, mid, put, choose, screen };
}

function settle(stage, done) {
  const m = island(stage);
  m.choose(m.board.tiles[3].v, m.pt, (at) => {
    drop(m.put(house(m.pt(at), { seat: 0 })));
    setTimeout(() => sfx("place", 0.6), 270);
    const near = m.board.edges.map((e, i) => i).filter((i) => m.board.edges[i].includes(at));
    m.choose(near, m.mid, (e) => {
      drop(m.put(road(...m.ends(e), 0, "road")));
      setTimeout(() => sfx("place", 0.3), 270);
      const kinds = m.board.tiles.filter((t) => t.v.includes(at)).map((t) => `${KO[t.kind]} ${t.num}`).join(", ");
      done(`잘했어요! 이 마을은 ${kinds} 칸에 닿아 있어요. 그 숫자가 나올 때마다 재료를 받아요.`);
    });
  });
}

function throwing(stage, done) {
  const m = island(stage), at = m.board.tiles[3].v[0], fx = stageFor(stage);
  m.put(road(...m.ends(m.board.edges.findIndex((e) => e.includes(at))), 0, "road"));
  m.put(house(m.pt(at), { seat: 0 }));
  const n = el("b", "", "0"), card = el("div", "card none", icon("rice"), n, el("small", "", "쌀"));
  const land = () => {
    const t = m.board.tiles[3], to = card.getBoundingClientRect();
    fx.fly("rice", m.screen([X(t.x), Y(t.y)]), [to.left + to.width / 2, to.top + to.height / 2], 0, () => {
      card.classList.remove("none");
      n.textContent = 1;
      pop(card, 1.3);
      sfx("coin");
      done("8이 나와서 8번 쌀 칸에 닿은 마을이 쌀을 받았어요. 남이 굴려도 내 숫자가 나오면 받아요!");
    });
  };
  const roll = async (power) => {
    if (calm()) { card.classList.remove("none"); n.textContent = 1; done("8이 나와서 쌀을 받았어요. 남이 굴려도 내 숫자가 나오면 받아요!"); return true; }
    fx.later(fx.dice([5, 3], power, "쌀 칸의 숫자예요!"), land);
    return true;
  };
  stage.append(el("div", "cards", card), el("div", "acts", calm() ? button("주사위 굴리기", "primary wide", () => roll(50)) : gauge(roll)));
  return () => fx.stop();
}

const picture = (html, box = "-27 -27 54 46") => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", box);
  s.setAttribute("class", "pic");
  s.innerHTML = html;
  return s;
};
const PIC = {
  road: () => picture(road([-30, 8], [30, -14], 0, "road")), village: () => picture(house([0, 0], { seat: 0 })),
  city: () => picture(house([0, 0], { seat: 0, city: true })), guard: () => picture(guard([0, 0], { seat: 0, level: 1, on: true })),
};
const price = (cost) => el("span", "cost", ...Object.entries(cost).flatMap(([k, n]) => Array.from({ length: n }, () => icon(k))));
const line = (...kids) => el("div", "line", ...kids);

function haunted(stage) {
  const m = island(stage), from = m.board.tiles[0], to = m.board.tiles[3];
  m.put(house(m.pt(to.v[0]), { seat: 1 }));
  const g = m.put(goblin(X(from.x), Y(from.y)));
  const t = setTimeout(() => {
    g.innerHTML = goblin(X(to.x), Y(to.y));
    if (!calm()) slide(g, X(from.x) - X(to.x), Y(from.y) - Y(to.y), 60);
    setTimeout(() => sfx("slam", 0.5), 600);
  }, 900);
  return () => clearTimeout(t);
}

export const tutorial = [
  {
    title: "빈 섬에 첫 마을을 지어요", text: "숫자 칸이 만나는 모서리가 마을 자리예요. <b>마을 자리를 하나 누르고, 이어서 길 자리를 누르세요.</b>",
    task: true, show: settle,
  },
  {
    title: "주사위가 재료를 줘요", text: "누구의 차례든 주사위 두 개를 굴려요. <b>바늘이 움직일 때 눌러서 던져 보세요.</b> 세기는 구르는 모습만 바꿔요.",
    task: true, show: throwing,
  },
  {
    title: "재료로 땅을 넓혀요", text: "길을 이어 새 마을을 짓고, 마을은 재료를 두 배로 받는 고을로 키워요. 마을끼리는 두 칸 이상 떨어져야 해요.",
    show: (stage) => stage.append(el("div", "lines", ...[["road", "길", "이어 가기"], ["village", "마을", "1점"], ["city", "고을", "2점"]].map(([k, name, what]) =>
      line(PIC[k](), el("b", "", name), price(COST[k]), el("span", "soft", what))))),
  },
  {
    title: "모자라면 바꿔요", text: "내 차례에는 누구에게든 바꾸자고 할 수 있어요. 아무도 안 바꿔 주면 은행에 <b>같은 카드 4장</b>을 내고 1장을 받아요. 항구에 지으면 3장이나 2장이면 돼요.",
    show: (stage) => stage.append(el("div", "lines",
      line(el("b", "", "친구와"), price({ rice: 1 }), el("b", "", "⇄"), price({ clay: 1 })),
      line(el("b", "", "은행과"), price({ cotton: 4 }), el("b", "", "→"), price({ stone: 1 })),
      line(el("b", "", "항구에서"), price({ cotton: 2 }), el("b", "", "→"), price({ stone: 1 })))),
  },
  {
    title: "7이 나오면 도깨비!", text: "굴린 사람이 도깨비를 옮기고 그 칸 옆 사람의 카드 한 장을 가져와요. 도깨비가 앉은 칸은 재료가 안 나와요. 카드가 <b>8장 이상</b>이면 절반을 버리니 쌓아 두지 마세요.",
    show: haunted,
  },
  {
    title: "먼저 10점을 만들면 승리", text: "가장 긴 길(5개부터)과 장승 으뜸(3개부터)은 2점씩인데, 더 잘한 사람이 나오면 빼앗겨요. 확장의 규칙은 켠 판에서 처음 나올 때마다 알려 드려요.",
    show: (stage) => stage.append(el("div", "lines",
      line(PIC.village(), el("b", "", "마을"), el("strong", "", "1점")), line(PIC.city(), el("b", "", "고을"), el("strong", "", "2점")),
      line(PIC.road(), el("b", "", "가장 긴 길"), el("strong", "", "2점")), line(picture(`<g transform="translate(-20 -24) scale(1.7)">${icon("raid").innerHTML}</g>`), el("b", "", "장승 으뜸"), el("strong", "", "2점")))),
  },
];

/* ── 처음 나오는 상황 ─────────────────────────────── */

const asked = ({ view, seat }, kind) => seat !== null && view.pending?.kind === kind && view.waiting.includes(seat);
const now = ({ view, seat }) => seat !== null && !view.over && view.actor === seat && view.stage === "main" && !view.pending;
const idle = (c) => now(c) && !c.find(".panel > *") && !c.find(".spot");       // 아무것도 펼치지 않은 내 차례
const can = (c, what) => idle(c) && c.view.me.can[what]?.length;
const choosing = (c, what) => now(c) && c.find(`.act.on[data-w="${what}"]`) && c.find(".spot");
const setup = (c, n, part) => c.seat !== null && c.view.stage === "setup" && c.view.waiting.includes(c.seat)
  && (c.view.setup_at === null) === (part === "house") && c.view.houses.filter((h) => h.seat === c.seat).length === n;
const last = (v, kind) => v.shows.slice(-3).findLast((x) => x.kind === kind);
const total = (v) => v.dice && v.dice[0] + v.dice[1];
const own = (c, list) => c.seat !== null && c.view[list].filter((x) => x.seat === c.seat);
const touches = (c, tile) => c.seat !== null && c.view.houses.some((h) => h.seat === c.seat && c.view.board.tiles[tile].v.includes(h.at));
const town = (c) => c.view.options.town, sea = (c) => c.view.options.sea;
const name = (c, s) => c.room.players[s].name.replace(/[&<>"]/g, "");
const has = (c, card) => c.seat !== null && [...c.view.me.cards, ...c.view.me.fresh].includes(card);
const panel = ".panel", map = ".map", goblinAt = '[data-k="goblin"]';
const PERKS = {
  market: "이제 같은 물품 2장을 은행에서 아무 카드 1장으로 바꿀 수 있어요.",
  office: "이제 장수를 3단까지 승급할 수 있어요.",
  school: "이제 주사위로 아무것도 못 받으면 재료 하나를 골라 받아요. 7이 나왔을 때는 아니에요.",
};

// 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다
export const tips = [
  { id: "over", at: ".people", when: ({ view }) => view.over, text: "판이 끝나서 숨겨 둔 점수까지 모두 더했어요. 완성된 섬을 천천히 구경해 보세요." },

  /* 내가 골라야 끝나는 일 */
  { id: "give", do: true, at: panel, when: (c) => asked(c, "discard") && c.view.pending.to !== null, text: (c) => `${name(c, c.view.pending.to)}님의 계책 때문에 카드를 줘야 해요. 가장 아깝지 않은 것으로 고르세요.` },
  { id: "discard", do: true, at: panel, when: (c) => asked(c, "discard"), text: ({ view }) => (total(view) === 7 ? "7이 나왔는데 카드가 너무 많아서 절반을 버려야 해요." : "상대의 '훼방' 계책 때문에 절반을 버려야 해요.") + " 버릴 카드의 +를 누르고 단추를 누르세요." },
  { id: "robberSea", do: true, at: map, when: (c) => asked(c, "robber") && c.view.pirate !== null, text: "땅을 누르면 도깨비가, 바다를 누르면 이무기가 가요. 이무기 옆의 상대 배 주인에게서도 카드를 가져올 수 있어요." },
  { id: "robber", do: true, at: map, when: (c) => asked(c, "robber"), text: "도깨비를 옮길 칸을 누르세요. 그 칸은 재료가 안 나오고, 옆에 지은 상대의 카드 한 장을 가져와요. 앞선 사람의 6이나 8이 좋아요." },
  { id: "steal", do: true, at: panel, when: (c) => asked(c, "steal"), text: "그 칸 옆에 여러 사람이 있어요. 누구의 카드를 뽑을지 고르세요. 무엇이 나올지는 몰라요." },
  { id: "gold", do: true, at: panel, when: (c) => asked(c, "gold"), text: (c) => (sea(c) && town(c) ? "보물섬이나 서당 덕분에" : town(c) ? "서당 3단계 덕분에" : "보물섬의 숫자가 나와서") + " 원하는 재료를 골라 받아요. 지금 가장 모자란 것을 고르세요." },
  { id: "roads", do: true, at: map, when: (c) => asked(c, "roads"), text: "길을 공짜로 놓아요. 자리를 누르고 아래에서 정하세요. 다 놓고 싶지 않으면 그만 놓아도 돼요." },
  { id: "drop", do: true, at: panel, when: (c) => asked(c, "drop"), text: "계책은 네 장까지만 가질 수 있어요. 덜 필요한 하나를 버리세요." },
  { id: "retreat", do: true, at: map, when: (c) => asked(c, "retreat"), text: "더 센 장수에게 밀려났어요. 길로 이어진 빈자리 가운데 물러날 곳을 고르세요." },
  { id: "crownAt", do: true, at: map, when: (c) => asked(c, "crown"), text: "명소를 세울 고을을 고르세요. 명소가 선 고을은 도적떼에게 빼앗기지 않아요." },
  { id: "pillage", do: true, at: map, when: (c) => asked(c, "pillage"), text: "도적떼를 막을 때 힘을 가장 적게 보태서 고을 하나가 마을로 돌아가요. 잃어도 덜 아픈 곳을 고르세요." },
  { id: "desert", do: true, at: map, when: (c) => asked(c, "desert"), text: "상대의 '귀순' 계책이에요. 떠나보낼 내 장수를 고르세요. 상대는 같은 단의 장수를 얻어요." },
  { id: "enlist", do: true, at: map, when: (c) => asked(c, "enlist"), text: "넘어온 장수를 세울 자리예요. 내 길이 닿은 빈 모서리를 고르세요." },
  { id: "deck", do: true, at: panel, when: (c) => asked(c, "deck"), text: "함께 도적떼를 막은 상이에요. 장터는 거래, 관아는 장수와 견제, 서당은 건설에 도움이 되는 계책이 많아요." },
  { id: "port", do: true, at: panel, when: (c) => asked(c, "port"), text: "상대마다 한 번씩, 내 재료 하나를 건네고 물품 하나를 받아요. 넘쳐나는 재료를 쓰세요." },
  { id: "pay", do: true, at: panel, when: (c) => asked(c, "pay"), text: "상대의 교역선이 왔어요. 받은 재료 대신 내줄 물품을 하나 고르세요." },
  { id: "peekHand", do: true, at: panel, when: (c) => asked(c, "peek") && c.view.pending.what === "hand", text: "상대의 손패가 나에게만 보여요. 필요한 카드를 골라 가져오세요." },
  { id: "peekPlans", do: true, at: panel, when: (c) => asked(c, "peek"), text: "상대의 계책이 나에게만 보여요. 하나를 골라 내 것으로 만드세요." },

  { id: "clock", at: ".clock", when: (c) => c.view.clock && !c.view.clock.ask, text: "이제 차례마다 제한 시간이 있어요. 다 되면 차례가 저절로 넘어가요. 다른 사람이 고르는 동안에는 시간이 멈춰요." },
  { id: "clockAsk", at: ".clock", when: (c) => c.view.clock?.ask && c.view.waiting.includes(c.seat), text: "막바지에는 남의 차례에 고르는 일에도 시간이 있어요. 다 되면 저절로 골라져요." },

  /* 거래 */
  { id: "offered", do: true, at: ".offer", when: (c) => c.seat !== null && c.view.offer && c.view.actor !== c.seat && !c.view.offer.replies[c.seat], text: "바꾸자는 제안이 왔어요. 내게 필요하면 '좋아요', 달라는 카드가 없으면 '없어요', 조건을 바꾸고 싶으면 '다르게 제안'을 누르세요. 답해도 상대가 정해야 바뀌어요." },
  { id: "replied", do: true, at: ".offer", when: (c) => now(c) && Object.values(c.view.offer?.replies ?? {}).some((r) => !["no", "none"].includes(r.answer)), text: "답이 왔어요! 마음에 드는 사람의 '바꾸기'를 눌러야 카드가 오가요." },
  { id: "asking", at: ".offer", when: (c) => now(c) && c.find(".offer"), text: "모두에게 물었어요. 답을 기다리는 동안 다른 일을 해도 되고, 제안은 언제든 거둘 수 있어요." },
  { id: "countering", do: true, at: panel, when: (c) => c.view.offer && c.view.actor !== c.seat && c.find(".counter"), text: "조건을 내 마음대로 고치는 곳이에요. 줄 것과 받을 것을 맞추고 '다르게 제안하기'를 누르세요." },
  { id: "trading", do: true, at: panel, when: (c) => now(c) && c.find('.act.on[data-w="trade"]') && !c.view.partner, text: (c) => `위에서 줄 것, 아래에서 받을 것을 고르세요. 다른 사람에게는 '모두에게 묻기', 은행에는 정해진 장수를 한 종류로 내면 돼요.${town(c) ? " 물품도 바꿀 수 있어요." : ""}` },

  /* 처음 자리 잡기 */
  { id: "confirm", do: true, at: ".panel .primary", when: (c) => c.find(".chosen"), text: "자리를 골랐어요. 이 단추를 눌러야 정해져요. 다른 자리를 누르면 바꿀 수 있어요." },
  { id: "setup1", do: true, at: map, when: (c) => setup(c, 0, "house"), text: "첫 마을 자리를 누르세요. 숫자 밑의 점이 많을수록 자주 나와요. <b>빨간 6과 8</b>이 가장 좋고, 여러 재료에 닿으면 더 좋아요." },
  { id: "setup1road", do: true, at: map, when: (c) => setup(c, 1, "road"), text: "방금 지은 마을에서 뻗어 나갈 길을 누르세요. 다음에 마을을 짓고 싶은 쪽이 좋아요." },
  { id: "setup2", do: true, at: map, when: (c) => setup(c, 1, "house"), text: (c) => (town(c) ? "두 번째 집은 처음부터 고을이에요. " : "두 번째 마을이에요. ") + "이번에는 둘레 칸의 재료를 바로 받아요. 첫 마을에 없는 재료를 노려 보세요." },
  { id: "setup2road", do: true, at: map, when: (c) => setup(c, 2, "road"), text: "두 번째 집에서도 길을 하나 놓으세요. 이걸로 준비가 끝나요." },
  { id: "setupWait", at: map, when: (c) => c.view.stage === "setup" && c.view.actor !== c.seat, text: "한 사람씩 자리를 잡고, 거꾸로 돌면서 한 번 더 놓아요. 집과 집 사이는 두 칸 이상 떨어져야 하니 좋은 자리는 금방 없어져요." },

  /* 방금 벌어진 일 */
  { id: "raidHeld", at: ".raid", when: (c) => last(c.view, "raid")?.held, text: "도적떼를 막아 냈어요! 힘을 가장 많이 보탠 사람이 으뜸 공신으로 1점을 받고, 공이 같으면 계책을 하나씩 받아요. 싸운 장수는 모두 잠들어요." },
  { id: "raidLost", at: ".raid", when: (c) => last(c.view, "raid") && !last(c.view, "raid").held, text: "도적떼를 막지 못했어요. 힘을 가장 적게 보탠 사람의 고을 하나가 마을로 돌아가요. 싸운 장수는 모두 잠들어요." },
  { id: "raided", at: goblinAt, when: (c) => town(c) && c.view.raids > 0, text: "도적떼가 한 번 다녀가서 이제부터 7이 나오면 도깨비가 움직여요." },
  { id: "robbed", at: ".hand", when: (c) => c.seat !== null && last(c.view, "steal")?.target === c.seat, text: "카드를 빼앗겼어요. 무엇인지는 나와 가져간 사람만 알아요." },
  { id: "stole", at: ".hand", when: (c) => c.seat !== null && last(c.view, "steal")?.to === c.seat, text: "카드를 가져왔어요. 무엇인지는 나와 빼앗긴 사람만 알아요." },
  { id: "sevenTown", at: goblinAt, when: (c) => town(c) && total(c.view) === 7 && !c.view.raids && c.view.stage === "main", text: "7이지만 도적떼가 처음 오기 전까지는 도깨비가 움직이지 않아요. 카드가 많으면 절반을 버리는 것은 똑같아요." },
  { id: "seven", at: goblinAt, when: (c) => total(c.view) === 7 && c.view.stage === "main" && c.view.pending?.kind !== "discard", text: "7은 아무도 재료를 못 받고, 굴린 사람이 도깨비를 옮겨요. 도깨비가 떠날 때까지 그 칸은 쉬어요." },
  { id: "blocked", at: goblinAt, when: (c) => c.view.stage === "main" && c.view.board.tiles[c.view.robber].num === total(c.view) && touches(c, c.view.robber), text: (c) => `내 숫자가 나왔는데 도깨비가 막고 있어서 못 받았어요. 7이 나오거나 ${town(c) ? "장수로 쫓으면" : "장승 카드를 쓰면"} 옮길 수 있어요.` },
  { id: "isle", at: ".person.me", when: (c) => c.seat !== null && c.view.seats[c.seat].isles > 0, text: "새 섬에 처음 마을을 지어서 2점을 더 받았어요. 섬마다 한 번씩 받을 수 있어요." },
  { id: "route", at: ".honor", when: (c) => c.view.route_owner !== null, text: (c) => `${name(c, c.view.route_owner)}님이 가장 긴 길로 2점을 얻었어요. 더 길게 이으면 빼앗을 수 있어요.${sea(c) ? " 배도 길이에 들어가요." : ""}` },
  { id: "army", at: ".honor", when: (c) => c.view.army_owner !== null, text: (c) => `${name(c, c.view.army_owner)}님이 장승을 가장 많이 세워 2점을 얻었어요. 더 많이 세우면 빼앗을 수 있어요.` },
  { id: "crown", at: ".honor", when: (c) => c.view.crown && Object.values(c.view.crown).some((s) => s !== null), text: "4단계에 먼저 닿으면 명소를 세워 2점을 얻어요. 누가 5단계에 먼저 닿으면 명소를 빼앗겨요. 5단계면 빼앗기지 않아요." },
  { id: "stele", at: ".honor", when: (c) => c.view.seats.some((p) => p.stele), text: "계책 더미에서 비석이 나왔어요. 뽑자마자 1점이고 아무도 빼앗을 수 없어요." },
  { id: "stallAt", at: '[data-k="stall"]', when: (c) => c.view.stall, text: "객주예요. 주인은 이 칸의 재료를 2장에 1장으로 바꾸고 1점을 받아요. 다른 사람이 객주 계책을 쓰면 옮겨 가요." },
  ...Object.entries(TRACK).map(([t, ko]) => ({ id: `perk-${t}`, at: ".person.me", when: (c) => c.seat !== null && town(c) && c.view.seats[c.seat].level[t] >= 3, text: `${ko} 3단계! ${PERKS[t]}` })),
  { id: "eventRaid", at: ".raid", when: (c) => c.find(".raid") && c.view.event === "raid" && c.view.stage === "main", text: "도적떼 그림이 나와서 한 걸음 다가왔어요. 일곱 번이면 쳐들어와요. 도적의 힘은 섬의 모든 고을 수, 우리 힘은 깨어 있는 장수의 단을 더한 값이에요." },
  { id: "eventPlan", at: ".dice", when: (c) => c.view.event in TRACK && c.view.stage === "main", text: (c) => `${TRACK[c.view.event]} 그림이 나왔어요. 이 분야를 발전시킨 사람은 빨간 주사위가 '단계+1' 이하일 때 계책을 받아요.` },
  { id: "raidNear", at: ".raid", when: (c) => town(c) && c.view.raid >= 5, text: "도적떼가 코앞이에요! 장수의 힘이 고을 수보다 적으면 가장 적게 도운 사람이 고을을 잃어요. 장수를 깨워 두세요." },
  { id: "near", at: ".near", when: (c) => c.view.stage !== "setup" && c.find(".person.near"), text: "목표까지 2점 이하로 남은 사람이 있어요. 점수가 금색으로 바뀌어요. 길을 막거나 도깨비로 늦춰 보세요." },
  { id: "hidden", at: ".person.me .score", when: (c) => c.seat !== null && !c.view.over && c.view.me.score > c.view.seats[c.seat].score, text: "이 점수에는 나만 아는 마을 잔치가 들어 있어요. 남에게는 그만큼 낮게 보여요." },
  ...Object.entries(CARDS).map(([k, [ko, text]]) => ({
    id: `saw-${k}`, at: map, when: (c) => { const x = last(c.view, "card"); return x?.card === k && x.seat !== c.seat && !has(c, k); }, text: `<b>${ko}</b> 카드가 나왔어요. ${text}`,
  })),
  ...Object.entries(CARDS).map(([k, [ko, text]]) => ({
    id: `card-${k}`, at: `[data-card="${k}"]`, when: (c) => !c.view.over && has(c, k),
    text: (c) => `<b>${ko}</b> 카드를 얻었어요. ${text} ${k === "feast" ? "" : k === "fortune" ? "주사위를 굴리기 전에 눌러서 써요." : town(c) ? "내 차례에 주사위를 굴린 뒤 눌러서 써요." : "산 다음 차례부터, 한 차례에 하나만 눌러서 써요."} 무엇을 가졌는지는 나만 알아요.`,
  })),

  /* 주사위 */
  { id: "roll", do: true, at: ".gauge, .acts .primary", when: (c) => c.seat !== null && c.view.stage === "roll" && c.view.actor === c.seat && !c.view.pending && c.find(".acts > *"), text: "내 차례는 주사위로 시작해요. 바늘이 움직일 때 눌러서 던지세요. 세기는 구르는 모습만 바꾸고, 나오는 눈에는 영향이 없어요." },
  { id: "goods", at: ".hand", when: (c) => c.seat !== null && c.view.stage === "main" && GOODS.some((k) => c.view.gains?.[c.seat]?.[k]), text: "고을이 물품도 받았어요. 목화 칸은 비단, 돌 칸은 놋쇠, 대나무 칸은 한지가 나와요. 물품으로 고을을 발전시켜요." },
  { id: "harvest", at: ".person.me .got", when: (c) => c.seat !== null && c.view.stage === "main" && sum(c.view.gains?.[c.seat]) > 0, text: "내 숫자가 나와서 재료를 받았어요. 남의 차례에도 받으니 주사위를 눈여겨보세요. 방금 누가 무엇을 받았는지는 여기에 나와요." },
  { id: "short", at: ".log", when: (c) => c.view.log.slice(-6).some((t) => t.includes("모자라 아무도")), text: "은행에 그 재료가 모자라서 이번에는 아무도 못 받았어요. 누군가 써야 다시 나와요." },
  { id: "nothing", at: ".dice", when: (c) => now(c) && c.view.gains && !sum(c.view.gains[c.seat]), text: "이번에는 내 숫자가 아니었어요. 여러 숫자에 걸쳐 지을수록 자주 받아요." },

  /* 지도에서 고르는 중 */
  { id: "pickRoad", do: true, at: map, when: (c) => choosing(c, "road"), text: "내 길이나 건물에서 이어지는 자리예요. 다음 마을 자리로 가거나, 상대의 길을 막을 곳을 누르세요." },
  { id: "pickVillage", do: true, at: map, when: (c) => choosing(c, "village"), text: "내 길이 닿고 다른 집과 두 칸 이상 떨어진 자리예요. 새 숫자나 항구에 닿는 곳이 좋아요." },
  { id: "pickCity", do: true, at: map, when: (c) => choosing(c, "city"), text: "고을로 키울 내 마을을 누르세요. 6이나 8에 닿은 마을이 가장 이득이에요." },
  { id: "pickShip", do: true, at: map, when: (c) => choosing(c, "ship"), text: "바다 위 자리예요. 배는 내 건물이나 다른 배에서 이어져요. 길과 배는 건물이 있어야 서로 이어져요." },
  { id: "pickMove", do: true, at: map, when: (c) => choosing(c, "moveship"), text: "끝에 있는 배를 누르고, 이어서 갈 자리를 누르세요. 한 차례에 한 척만 옮길 수 있어요." },
  { id: "pickSpot", do: true, at: map, when: (c) => now(c) && town(c) && c.find(".say")?.textContent.includes("골라") && c.find(".spot"), text: "빛나는 자리 가운데 하나를 누르세요. 바꾸려면 취소하면 돼요." },

  /* 맞은편 차례 */
  { id: "partner", at: ".acts", when: (c) => now(c) && c.view.partner, text: "다섯 명부터는 건너편 사람의 차례 뒤에도 내게 기회가 와요. 주사위와 사람끼리의 거래는 없고, 은행과 바꾸거나 지을 수 있어요." },

  /* 고을 돌보기 판 */
  { id: "improve", at: ".track", when: (c) => c.find(".track") && c.view.me.can.improve?.length, text: "지금 발전시킬 수 있어요! 단계가 오를수록 계책을 자주 받고, 3단계에는 특별한 힘, 4단계에는 2점짜리 명소가 기다려요." },
  { id: "townPanel", at: panel, when: (c) => c.find(".track"), text: "장터는 비단, 관아는 놋쇠, 서당은 한지로 키워요. 그 아래에서 장수와 성벽을 다뤄요." },

  /* 할 수 있게 된 일. 드문 것부터 */
  { id: "tooMany", at: ".hand", when: (c) => idle(c) && town(c) && c.view.me.cards.length > 4, text: "계책이 네 장을 넘었어요. 차례를 끝내기 전에 하나를 쓰거나 눌러서 버리세요." },
  { id: "discount", at: '[data-w="town"]', when: (c) => idle(c) && c.view.discount, text: "두레 덕분에 이번 차례의 다음 발전은 물품이 한 장 덜 들어요. 여기서 발전시키세요." },
  { id: "freeUp", at: '[data-w="town"]', when: (c) => idle(c) && c.view.free_up, text: "훈련 덕분에 장수를 공짜로 승급할 수 있어요. 여기서 승급을 누르세요." },
  { id: "canImprove", at: '[data-w="town"]', when: (c) => can(c, "improve"), text: "물품이 모여서 고을을 발전시킬 수 있어요. 여기를 누르세요." },
  { id: "chase", at: '[data-w="town"]', when: (c) => can(c, "chase"), text: "내 장수가 도깨비나 이무기 옆에 있어요. 여기서 '훼방꾼 쫓기'로 몰아낼 수 있어요. 쫓고 나면 장수는 잠들어요." },
  { id: "march", at: '[data-w="town"]', when: (c) => can(c, "march"), text: "장수가 내 길을 따라 움직일 수 있어요. 더 약한 상대 장수가 있는 자리로 가면 밀어내요. 움직이면 잠들어요." },
  { id: "wake", at: '[data-w="town"]', when: (c) => can(c, "wake"), text: "회색 장수는 잠들어 있어서 싸우지 못해요. 쌀 1로 깨우세요. 깨운 다음 차례부터 움직일 수 있어요." },
  { id: "promote", at: '[data-w="town"]', when: (c) => can(c, "promote"), text: "장수를 승급시키면 힘이 하나 늘어요. 2단까지 되고, 3단은 관아 3단계가 필요해요." },
  { id: "guard", at: '[data-w="town"]', when: (c) => can(c, "guard"), text: `장수를 들일 수 있어요(${words(COST.guard)}). 도적떼를 막고, 상대의 길을 끊고, 도깨비를 쫓아요.` },
  { id: "wall", at: '[data-w="town"]', when: (c) => can(c, "wall"), text: `고을에 성벽을 쌓을 수 있어요(${words(COST.wall)}). 7이 나와도 버리지 않는 카드가 두 장 늘어요.` },
  { id: "city", at: '[data-w="city"]', when: (c) => can(c, "city"), text: "마을을 고을로 키울 수 있어요! 1점이 늘고, 그 자리에서 재료를 두 배로 받아요." },
  { id: "village", at: '[data-w="village"]', when: (c) => can(c, "village"), text: "새 마을을 지을 수 있어요! 1점이 늘고, 재료를 받는 숫자도 늘어요." },
  { id: "scroll", at: '[data-w="scroll"]', when: (c) => idle(c) && c.view.me.can.scroll, text: "두루마리를 살 수 있어요. 무엇이 나올지는 비밀이에요. 도깨비를 쫓는 장승, 공짜 길, 숨은 점수 같은 것이 들어 있어요." },
  { id: "ship", at: '[data-w="ship"]', when: (c) => can(c, "ship"), text: "배를 놓을 수 있어요. 바다를 건너 새 섬에 마을을 지으면 2점을 더 받아요." },
  { id: "road", at: '[data-w="road"]', when: (c) => can(c, "road"), text: "길을 놓을 수 있어요. 마을은 내 길 끝에만 지을 수 있으니, 좋은 자리까지 먼저 이으세요." },
  { id: "moveship", at: '[data-w="moveship"]', when: (c) => can(c, "shipfrom"), text: "한쪽 끝이 비어 있는 배는 한 차례에 한 척씩 공짜로 옮길 수 있어요. 방금 놓은 배는 안 돼요." },
  { id: "harbor", at: '[data-w="trade"]', when: (c) => idle(c) && RES.some((k) => c.view.me.rates[k] < 4), text: ({ view }) => `은행과 더 싸게 바꿀 수 있어요. ${RES.filter((k) => view.me.rates[k] < 4).map((k) => `${KO[k]} ${view.me.rates[k]}장`).join(", ")}에 아무 카드 1장이에요.` },
  { id: "many", at: ".hand", when: (c) => idle(c) && sum(c.view.me.hand) > 7 + 2 * own(c, "houses").filter((h) => h.wall).length, text: "카드가 많아졌어요! 이대로 7이 나오면 절반을 버려요. 차례를 끝내기 전에 짓거나 바꿔서 줄이세요." },
  { id: "empty", at: ".acts", when: (c) => idle(c) && ["road", "ship", "village", "city"].some((k) => c.view.seats[c.seat].left[k] === 0), text: "다 쓴 말이 있어요. 단추의 숫자가 남은 개수예요. 마을이 모자라면 고을로 키우면 돌아와요." },
  { id: "trade", at: '[data-w="trade"]', when: (c) => idle(c) && sum(c.view.me.hand) > 0 && !c.view.partner, text: "단추의 작은 그림이 필요한 재료예요. 모자란 것은 여기서 다른 사람이나 은행과 바꿔 보세요." },
  { id: "end", at: ".end", when: (c) => idle(c), text: "더 할 일이 없으면 차례를 끝내세요. 재료는 다음 차례까지 남아요." },

  /* 구경하는 동안 */
  { id: "seaMap", at: map, when: (c) => sea(c) && c.view.stage !== "setup", text: "바깥의 작은 섬들이 보이나요? 배로 건너가 처음 마을을 지으면 2점을 더 받아요. 반짝이는 보물섬은 원하는 재료를 줘요." },
  { id: "townSeat", at: ".raid", when: (c) => c.find(".raid") && c.view.stage !== "setup", text: "여기서 도적떼가 얼마나 가까운지 봐요. 고을이 늘수록 도적도 세지니, 모두가 장수를 조금씩 보태야 해요." },
  { id: "halo", at: ".map .halo.fresh, .map .halo.mine", when: (c) => c.seat !== null && c.view.stage !== "setup" && c.find(".halo.fresh"), text: "흰 테두리는 내 것, 금빛 테두리는 내 지난 차례 뒤에 상대가 새로 지은 것이에요." },
  { id: "wait", at: ".person.turn", when: (c) => c.seat !== null && !c.view.over && c.view.stage !== "setup" && c.view.actor !== c.seat, text: "금색 칸이 지금 차례인 사람이에요. 아래 색 띠는 목표 점수까지 얼마나 왔는지 보여 줘요." },
];

/* ── 남의 행동 ─────────────────────────────── */

export const turn = (view) => view.actor;

const BUILT = { road: "길을 놓았어요", ship: "배를 놓았어요" };
export function news(before, view, { seat, room, name: called, who }) {
  const out = [], rolled = view.rolls !== before.rolls;
  // 주사위가 멈춘 뒤에야 그 결과를 말한다
  const after = rolled && !calm() && !document.hidden ? rollTime(view.power) + 300 : 350;
  const seen = before.shows.at(-1)?.id ?? 0;
  // 도적떼의 결과는 침입을 크게 알린 다음에
  const fought = view.shows.some((x) => x.kind === "raid" && x.id > seen) ? 1900 : 0;
  const add = (s, text, at, late = 0) => out.push({ seat: s, text, at, after: after + late });
  const to = (s) => (s === seat ? "나" : `${called(s)}님`);
  const fresh = (list, was, same) => list.filter((x) => !was.some((y) => same(x, y)));
  const person = (s) => `.person:nth-child(${s + 1})`;

  const laid = fresh(view.roads, before.roads, (a, b) => a[0] === b[0]);
  const lost = fresh(before.roads, view.roads, (a, b) => a[0] === b[0]);
  if (view.stage !== "setup") for (const [e, s, kind] of laid) {
    const sailed = kind === "ship" && lost.some((x) => x[1] === s && x[2] === "ship");
    add(s, `${who(s)} ${sailed ? "배를 옮겼어요" : BUILT[kind]}`, `[data-k="r${e}"]`);
  }
  for (const h of view.houses) {
    const o = before.houses.find((x) => x.at === h.at), at = `[data-k="h${h.at}"]`;
    if (!o) add(h.seat, `${who(h.seat)} ${h.city ? "고을을" : "마을을"} 지었어요`, at);
    else if (h.city && !o.city) add(h.seat, `${who(h.seat)} 마을을 고을로 키웠어요`, at);
    else if (!h.city && o.city) add(null, `${to(h.seat)}의 고을 하나가 마을로 돌아갔어요`.replace("나의", "내"), at, fought);
    if (o && h.wall && !o.wall) add(h.seat, `${who(h.seat)} 성벽을 쌓았어요`, at);
  }
  for (const g of view.guards) {
    const o = before.guards.find((x) => x.at === g.at && x.seat === g.seat), at = `[data-k="g${g.at}"]`;
    if (!o) add(g.seat, `${who(g.seat)} 장수를 ${before.guards.some((x) => x.seat === g.seat && !view.guards.some((y) => y.at === x.at && y.seat === x.seat)) ? "움직였어요" : "들였어요"}`, at);
    else if (g.level > o.level) add(g.seat, `${who(g.seat)} 장수를 ${g.level}단으로 승급했어요`, at);
    else if (g.on && !o.on) add(g.seat, `${who(g.seat)} 장수를 깨웠어요`, at);
  }
  if (view.robber !== before.robber) add(before.actor, `${who(before.actor)} 도깨비를 옮겼어요`, goblinAt);
  if (view.pirate !== before.pirate) add(before.actor, `${who(before.actor)} 이무기를 옮겼어요`, '[data-k="serpent"]');

  for (const x of view.shows) {
    if (x.id <= seen) continue;
    if (x.kind === "steal") add(x.to, `${who(x.to)} ${to(x.target)}에게서 카드 ${x.n}장을 가져갔어요`, person(x.target));
    if (x.kind === "late") add(null, `${to(x.seat)}의 시간이 다 돼서 ${{ roll: "주사위를 대신 굴렸어요", main: "차례가 넘어갔어요", pick: "저절로 골랐어요" }[x.what]}`.replace("나의", "내"), person(x.seat));
    if (x.kind === "rush" && calm()) out.push({ big: true, text: "막바지 승부!", sub: "다음 차례부터 제한 시간이 있어요" });
    if (x.kind === "drop") add(x.seat, `${who(x.seat)} 카드 ${x.n}장을 버렸어요`, person(x.seat));
    if (x.kind === "take") add(x.to, `${who(x.to)} ${words(x.cards)}장을 받았어요`, person(x.to));
    if (x.kind === "bank") add(x.seat, `${who(x.seat)} 은행과 바꿨어요: ${words(x.give)} → ${words(x.get)}`, person(x.seat));
    if (x.kind === "trade") add(x.seat, sum(x.get) ? `${called(x.seat)}님과 ${to(x.target)} 바꾸기: ${words(x.give)} ⇄ ${words(x.get)}` : `${who(x.seat)} ${to(x.target)}에게 ${words(x.give)}장을 줬어요`, person(x.seat));
  }
  view.seats.forEach((p, s) => {
    const o = before.seats[s], n = p.cards - o.cards;
    if (n > 0) add(s, `${who(s)} ${view.options.town ? "계책을 얻었어요" : "두루마리를 샀어요"}`, person(s));
    for (const t in TRACK) if (p.level[t] > o.level[t]) add(s, `${who(s)} ${TRACK[t]}${t === "school" ? "을" : "를"} ${p.level[t]}단계로 키웠어요`, person(s));
    if (p.stele > o.stele) add(s, `${who(s)} 비석을 세웠어요. 1점!`, person(s));
    if (p.hero > o.hero) add(s, `${who(s)} 으뜸 공신이 됐어요. 1점!`, person(s), fought);
    // 모두에게 보이는 점수로만 말한다. 숨은 점수가 새지 않게.
    if (!view.over && view.goal - p.score === 1 && view.goal - o.score > 1) out.push({ big: true, text: "1점 남았어요!", sub: `${called(s)}님 ${p.score}점 / 목표 ${view.goal}점` });
  });
  if (view.offer && view.offer.id !== before.offer?.id) add(view.actor, `${who(view.actor)} 바꾸자고 해요: ${words(view.offer.give)} → ${words(view.offer.get)}`, ".offer");
  else if (view.offer && view.actor === seat) {
    for (const [s, r] of Object.entries(view.offer.replies)) {
      if (before.offer.replies[s]?.answer !== r.answer) add(+s, `${who(+s)} ${{ yes: "좋대요", no: "싫대요", none: "없대요", counter: "다르게 하재요" }[r.answer]}`, ".offer");
    }
  }
  return out;
}
