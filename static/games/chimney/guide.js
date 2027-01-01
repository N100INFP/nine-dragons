// 굴뚝골의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { burst, calm, sfx, wait, wave } from "/static/fx.js";
import { SEATS, SHOP, VALE, good, goodAt, shop, plot, road, cart, pile } from "./art.js";

export const core = [
  "공방에서 물건을 만들고, 길로 이어진 <b>장터에 납품</b>하면 명성과 돈을 얻어요.",
  "한 차례에 <b>일을 두 번</b> 해요. 일마다 기별패를 한 장 내요.",
  "연대가 끝날 때마다 길과 공방도 명성을 줘요. 세 연대 뒤 <b>명성이 가장 높으면</b> 이겨요.",
];

/* 작은 지도: 왼쪽 마을, 오른쪽 장터 */
const A = [95, 90], M = [320, 90];
const svg = (body) => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 400 180");
  s.setAttribute("class", "tutorial-map");
  s.innerHTML = body;
  return s;
};
const land = `<rect width="400" height="180" rx="16" fill="#a9bd84"/><path d="M${A}L${M}" stroke="#7a6c50" stroke-width="4" stroke-dasharray="3 9" stroke-linecap="round"/>`;
const town = (vale = 3) => `<rect x="38" y="60" width="114" height="60" rx="12" fill="${VALE[vale][1]}" stroke="#6b5836" stroke-width="2"/><text class="label" x="95" y="142">${VALE[vale][0]} 마을</text>`;
const market = `<g transform="translate(${M})"><circle r="32" fill="#7c3328" stroke="#ffd98a" stroke-width="4"/><path d="M-17-3 0-16 17-3z" fill="#ffd98a"/><path d="M-13-2h26v14h-26z" fill="#fbf3e0"/></g><text class="label big" x="320" y="146">남문장</text>`;
const two = (left, right) => left + right;
const scene = ({ stock = 3, line = null, steam = false, built = true } = {}) =>
  land + (line === null ? "" : road(A, M, line, steam)) + town() + two(built ? shop(70, 90, "c", 0, 1, stock, 3) : plot(70, 90, "c"), plot(120, 90, "w")) + market;
const face = ([d, k]) => { const i = el("i"), c = el("span", "card", el("b", "", VALE[d][0]), i); i.innerHTML = good(k); c.style.setProperty("--v", VALE[d][1]); return c; };
const spotOn = (node) => { const r = node.getBoundingClientRect(); return new DOMRect(r.left + r.width * 0.175 - 14, r.top + r.height / 2 - 14, 28, 28); };

// 패를 골라 짓는 쪽
function tryBuild(stage, done) {
  const box = el("div", ""), hand = el("div", "try");
  box.style.width = "100%";
  box.append(svg(scene({ built: false })));
  let used = false;
  for (const c of [[0, "s"], [3, "c"], [1, "w"]]) {
    const b = button("", "hold", () => {
      if (used) return;
      if (c[1] !== "c") { sfx("bad"); b.classList.add("wrong"); return; }
      used = true;
      box.replaceChildren(svg(scene()));
      sfx("slam", 0.6);
      burst(spotOn(box.firstChild), { colors: ["#d8c79c", SEATS[0], "#fbf3e0"] });
      b.classList.add("on");
      done("딱 맞았어요! 골과 물건이 모두 맞는 패라서 2냥이나 싸게 지었어요. 하나만 맞아도 지을 수 있고, 안 맞으면 아무 패나 두 장을 내요.");
    });
    b.append(face(c));
    hand.append(b);
  }
  stage.append(box, hand);
}
// 길을 놓고 납품하는 쪽
function tryDeliver(stage, done) {
  const box = el("div", ""), acts = el("div", "try");
  box.style.width = "100%";
  box.append(svg(scene()));
  const go = button("숯 1개 납품하기", "primary", async () => {
    go.disabled = true;
    const map = svg(scene({ stock: 2, line: 0 })), c = document.createElementNS("http://www.w3.org/2000/svg", "g");
    c.innerHTML = cart("c", false);
    map.append(c);
    box.replaceChildren(map);
    sfx("whoosh");
    const at = ([x, y]) => ({ transform: `translate(${x}px,${y}px)` });
    if (!calm()) await c.animate([at(A), at(M)], { duration: 800, easing: "ease-in-out", fill: "both" }).finished.catch(() => {});
    c.remove();
    if (!map.isConnected) return;
    const r = map.getBoundingClientRect(), there = new DOMRect(r.left + r.width * 0.8 - 20, r.top + r.height / 2 - 20, 40, 40);
    sfx("coin");
    burst(there, { count: 22 });
    wave(there);
    await wait(250);
    done("납품 성공! 명성과 돈을 받았어요. 내 물건이 모자라면 길로 이어진 남의 물건을 2냥에 사서 쓸 수도 있어요.");
  });
  go.disabled = true;
  const lay = button("길 놓기", "primary", () => {
    lay.disabled = true;
    box.replaceChildren(svg(scene({ line: 0 })));
    sfx("place");
    go.disabled = false;
  });
  acts.append(lay, go);
  stage.append(box, acts);
}

const pairs = (...kinds) => el("div", "try", ...kinds.map((k) => { const s = svg(""); s.setAttribute("viewBox", "-4 -8 52 58"); s.style.width = "62px"; s.innerHTML = shop(22, 22, k, 1, 1, 2, 2); return el("figure", "", s, el("figcaption", "", SHOP[k])); }));

export const tutorial = [
  {
    title: "골짜기에서 가장 이름난 집", text: "빈터에 공방을 세우고 길을 이어, 장터에 물건을 팔아 부와 명성을 쌓아요. 공방은 <b>네 가지</b>이고 아래 동그라미가 남은 물건이에요.",
    show: (stage) => stage.append(pairs("c", "s", "w", "p")),
  },
  {
    title: "패를 내고 지어요", text: "아랫골 마을에 숯가마를 지으려고 해요. 패에는 골과 물건이 그려져 있어요. <b>가장 잘 맞는 패를 눌러 보세요.</b>",
    task: true, show: tryBuild,
  },
  {
    title: "이어서 납품해요", text: "장터가 숯을 기다려요. <b>길을 놓고, 납품해 보세요.</b>",
    task: true, show: tryDeliver,
  },
  {
    title: "다시 가득 채워요", text: "물건이 떨어지면 <b>돌리기</b>로 공방 두 곳까지 다시 채워요. 대장간과 가마터는 숯이 들어요.",
    show: (stage) => stage.append(svg(scene({ stock: 0, line: 0 }))),
  },
  {
    title: "큰물을 조심하세요", text: "두 번째 연대가 끝나면 <b>수레길은 모두 쓸려 가고</b> 쇠로 만든 증기길만 남아요. 중요한 길은 미리 바꿔 두세요.",
    show: (stage) => stage.append(svg(land + road([40, 60], [360, 60], 2, false) + `<text class="label" x="200" y="38">수레길</text>` + road([40, 130], [360, 130], 1, true) + goodAt("s", 200, 130, 34) + `<text class="label" x="200" y="168">증기길</text>`)),
  },
  {
    title: "돈이 모자랄 때", text: "품팔이로 조금 벌거나, 빚을 내서 한꺼번에 15냥을 받아요. 빚은 벌이를 줄이지만, 일찍 내서 크게 지으면 남는 장사예요.",
    show: (stage) => stage.append(el("div", "try", ...[["품팔이", 4, "부담 없음"], ["빚내기", 15, "벌이 1냥, 명성 2 감소"]].map(([name, n, note]) => {
      const coins = el("span", "pile");
      coins.innerHTML = pile(n);
      return el("div", "order money", el("b", "", name), coins, el("em", "", `${n}냥`), el("small", "soft", note));
    }))),
  },
];

/* 처음 만나는 상황마다 한 번씩. 위에 있을수록 먼저 본다 */
const my = ({ view, seat }) => seat !== null && !view.over && view.turn === seat && view.me?.can;
const me = ({ view, seat }) => view.seats[seat];
const shops = ({ view, seat }) => view.slots.filter((s) => s && s[0] === seat);
const roads = ({ view, seat }) => view.roads.filter((r) => r && r[0] === seat);
const did = (c, type) => c.view.events.find((e) => e.seat === c.seat && e.type === type);
const on = (c, tool) => my(c) && c.find(`.tool.on[data-tool="${tool}"]`);
const picked = (c) => c.find(".chosen");
const tool = (t) => `[data-tool="${t}"]`;
const open = (c, t) => my(c) && c.find(`.tool[data-tool="${t}"]:enabled`);
const plays = (c) => c.seat !== null && !c.view.over;

export const tips = [
  { id: "over", at: "table", when: ({ view }) => view.over, text: "납품, 길, 공방으로 얻은 명성을 나눠 보여 줘요. 남은 돈 10냥마다 1을 더하고, 못 채운 주문과 빚은 빼요." },
  { id: "flood", at: ".map", when: ({ view }) => view.era === 3, text: "큰물이 지나가 수레길이 모두 사라졌어요. 마지막 연대에는 새 길을 처음부터 증기길로 놓아요. 5냥과 쇠 1개예요." },
  { id: "era2", at: tool("steam"), when: ({ view }) => view.era === 2, text: "두 번째 연대예요. 이제 수레길을 증기길로 바꾸고, 공방을 3단계까지 키울 수 있어요. 수레길은 이 연대가 끝나면 사라져요." },
  { id: "final", at: ".news", when: ({ view }) => !view.over && view.era === 3 && view.round === view.rounds, text: "마지막 바퀴예요. 못 채운 주문은 한 장에 명성 2를 잃으니, 새 주문은 채울 수 있을 때만 받으세요." },
  { id: "closing", at: ".news", when: ({ view }) => !view.over && view.era < 3 && view.round === view.rounds, text: "이 바퀴가 끝나면 연대 결산이에요. 그때 서 있는 길과 공방이 명성을 줘요." },
  { id: "rain", at: ".news", when: ({ view }) => view.now?.kind === "rain", text: "장마예요. 이번 바퀴에는 X 표시가 된 냇물 길로 물건을 나를 수 없어요." },
  { id: "fair", at: ".lanterns", when: ({ view }) => view.now?.kind === "fair", text: "등불이 걸린 장터에 축제가 열렸어요. 이번 바퀴에 여기 납품하면 명성 2를 더 받아요." },
  { id: "want", at: ".news", when: ({ view }) => view.now?.kind === "want", text: "한 물건이 귀해졌어요. 이번 바퀴에 그 물건을 납품하면 하나마다 명성 1을 더 받아요." },
  { id: "timber", at: ".news", when: ({ view }) => view.now?.kind === "timber", text: "나무 풍년이에요. 이번 바퀴에는 공방을 2냥 싸게 지어요." },
  { id: "delivered", at: ".last", when: (c) => plays(c) && did(c, "deliver"), text: "납품했어요! 명성과 돈을 받았어요. 쓴 물건은 공방에서 줄었으니, 비면 돌리기로 채워요." },
  { id: "bonus", at: ".last", when: (c) => plays(c) && did(c, "deliver") && did(c, "deliver").points > did(c, "deliver").order.points, text: "덤으로 명성을 더 받았어요. 그 장터에 닿은 내 증기길은 납품마다 명성 2를 더해 줘요." },
  { id: "peddler", at: ".people", when: (c) => plays(c) && c.view.events.some((e) => e.seat === c.seat && e.moved?.some((m) => m.slot === null)), text: "이어진 곳에 재료가 없어서 봇짐장수에게 저절로 샀어요. 숯은 3냥, 쇠는 4냥이라 직접 만드는 편이 싸요." },
  { id: "share", at: ".people", when: (c) => plays(c) && me(c).parts.share > 0, text: "다른 사람이 내 물건을 가져다 썼어요. 하나마다 2냥과 명성 1을 얻어요. 손해가 아니라 이득이에요." },
  { id: "borrowed", at: ".people", when: (c) => plays(c) && me(c).loans > 0, text: "빚을 냈어요. 하나마다 바퀴 벌이가 1냥 줄고, 끝날 때 명성 2를 잃어요. 갚을 수는 없어요." },
  { id: "two", at: ".make.two", when: (c) => on(c, "build") && c.find(".make.two"), text: "맞는 패가 없어서 두 장을 내야 해요. 패는 차례마다 두 장씩만 늘어나니 아껴 쓰세요." },
  { id: "make", do: true, at: ".make", when: (c) => on(c, "build") && picked(c), text: "값을 보고 눌러서 지어요. 공방은 물건이 가득 찬 채로 시작해요." },
  { id: "site", do: true, at: ".map", when: (c) => on(c, "build") && !picked(c), text: "하얗게 빛나는 빈터를 눌러 주세요. 그려진 물건의 공방만 지을 수 있어요. 첫 공방은 어디든 좋아요." },
  { id: "laysteam", do: true, at: ".map", when: (c) => on(c, "steam"), text: "증기길로 바꿀 내 수레길을 눌러 주세요. 결산 때 명성 3을 주고 큰물에도 남아요." },
  { id: "layroad", do: true, at: ".map", when: (c) => on(c, "road") && !picked(c), text: "점선 위의 하얀 동그라미를 눌러 주세요. 내 공방이나 내 길에서 이어져야 해요." },
  { id: "roadok", do: true, at: ".panel .primary", when: (c) => on(c, "road") && picked(c), text: "이 단추를 누르면 길을 놓아요. 길은 누가 놓았든 모두 함께 써요." },
  { id: "bellows", do: true, at: ".bellows", when: (c) => on(c, "work") && c.find(".bellows"), text: "눌러서 풀무질해요. 한 곳을 더 고른 뒤에 눌러도 돼요. 세기는 재미일 뿐 결과는 같아요." },
  { id: "workpick", do: true, at: ".map", when: (c) => on(c, "work"), text: "물건이 줄어든 내 공방을 두 곳까지 골라 주세요. 숯가마는 공짜, 베틀집은 1냥, 나머지는 숯 1개예요." },
  { id: "grow", do: true, at: ".map", when: (c) => on(c, "upgrade"), text: "키울 공방을 눌러 주세요. 물건이 더 많이 쌓이고, 결산 때 명성도 늘어요. 3단계는 금빛이 돼요." },
  { id: "taking", do: true, at: ".board", when: (c) => on(c, "take"), text: "주문을 두 장까지 골라요. 위는 가져다줄 장터, 가운데는 필요한 물건이에요. 가려진 주문은 나만 볼 수 있어요." },
  { id: "earning", do: true, at: ".panel", when: (c) => on(c, "labor"), text: "품팔이는 적지만 안전해요. 빚은 한꺼번에 15냥을 주는 대신 벌이와 명성이 줄어요." },
  { id: "myorders", at: ".panel", when: (c) => on(c, "deliver"), text: "내 주문이에요. 적힌 물건이 모두 그 장터까지 길로 이어지면 납품 단추가 나타나요." },
  { id: "held", at: ".hold.on", when: (c) => my(c) && c.find(".hold.on"), text: "이 패를 내겠다고 골랐어요. 고르지 않으면 덜 아쉬운 패를 저절로 내요." },
  { id: "ready", do: true, at: `${tool("deliver")}.ready`, when: (c) => my(c) && c.find(".tool.ready"), text: "납품할 수 있는 주문이 생겼어요! 여기를 눌러 주세요." },
  { id: "craft", at: ".craft", when: (c) => plays(c) && me(c).craft, text: "이름난 장인 확장이에요. 사람마다 다른 재주를 하나씩 받았어요. 내용은 방법에 있어요." },
  { id: "first", do: true, at: tool("build"), when: (c) => my(c) && !shops(c).length, text: "먼저 공방을 지어 봐요. <b>짓기</b>를 눌러 주세요. 가진 주문에 그려진 물건을 만들면 좋아요." },
  { id: "second", at: ".say", when: (c) => my(c) && c.view.left === 1, text: "아직 일이 한 번 남았어요. 두 번 하면 차례가 저절로 넘어가요." },
  { id: "cards", at: ".cards", when: (c) => my(c), text: "기별패예요. 일마다 한 장씩 나가요. 지을 때는 마을 색이나 물건이 맞아야 하니, 맞는 패를 아껴 두세요." },
  { id: "orders", at: tool("deliver"), when: (c) => my(c), text: "내 주문은 여기서 봐요. 지도에서 숫자 깃발이 꽂힌 장터가 내 주문이 가는 곳이에요." },
  { id: "road", do: true, at: tool("road"), when: (c) => open(c, "road") && shops(c).length && !roads(c).length, text: "이제 공방에서 장터 쪽으로 길을 이어 봐요. <b>길 내기</b>를 눌러 주세요." },
  { id: "empty", at: tool("work"), when: (c) => open(c, "work") && shops(c).some((s) => !s[3]), text: "물건이 다 떨어진 공방이 있어요. <b>돌리기</b>로 다시 가득 채울 수 있어요." },
  { id: "noorder", at: tool("take"), when: (c) => my(c) && c.view.me.orders.length < 2, text: "주문이 적어요. <b>주문 받기</b>로 두 장까지 더 받아 두세요. 손에는 세 장까지예요." },
  { id: "poor", at: tool("labor"), when: (c) => my(c) && me(c).money < 4, text: "돈이 거의 없어요. <b>돈 마련</b>에서 품팔이를 하거나 빚을 낼 수 있어요." },
  { id: "upgrade", at: tool("upgrade"), when: (c) => open(c, "upgrade") && c.view.round > 1, text: "공방을 키울 수도 있어요. 쇠가 들지만 물건이 늘고 결산 때 명성이 커져요." },
  { id: "income", at: ".person .money", when: (c) => plays(c) && c.view.round > 1, text: "새 바퀴가 시작되면 모두 벌이만큼 돈을 받아요. 공방 두 곳마다 벌이가 1냥씩 늘어요." },
  { id: "weather", at: ".news", when: ({ view }) => view.next, text: "장마와 축제 확장이에요. 다음 바퀴의 소식이 미리 보이니 준비할 수 있어요." },
  { id: "closed", at: ".map", when: (c) => plays(c) && c.view.map.closed.length > 0 && c.view.round > 1, text: "X가 그려진 터에는 지을 수 없어요. 사람이 적어서 닫힌 마을이고, 길은 지나갈 수 있어요." },
  { id: "others", at: ".last", when: (c) => plays(c) && c.view.turn !== c.seat && c.view.events.some((e) => e.seat !== null && e.seat !== c.seat), text: "다른 사람이 방금 손댄 곳은 그 사람 색 테두리로 보여요. 그 사람의 길과 물건은 나도 쓸 수 있어요." },
];

/* 남의 행동과 모두에게 중요한 순간 */
const NAMES = { rain: "장마가 와서 냇물 길이 끊겨요", want: "귀해진 물건이 있어요", timber: "나무 풍년이라 짓기가 싸요" };
export function news(before, view, { who }) {
  if (view.step === before.step) return null;
  const place = (p) => view.map.places[p]?.[0] ?? view.map.markets[p - view.map.places.length][0];
  const slot = (i) => place(view.map.slots[i][0]), edge = (e) => view.map.edges[e].map(place).join("~"), fair = (m) => view.map.markets[m][0];
  const out = [];
  for (const e of view.events) {
    if (e.type === "round") {
      if (view.era === 3 && e.round === view.rounds) out.push({ big: true, text: "마지막 바퀴!", sub: "이번 바퀴가 끝나면 승부가 나요" });
      else if (e.round === 1) out.push({ big: true, text: `${e.era}연대 시작`, sub: e.era === 2 ? "증기길과 3단계 공방이 열려요" : "수레길은 사라지고 증기길만 남았어요" });
      if (e.weather) out.push({ text: e.weather.kind === "fair" ? `${fair(e.weather.what)}에서 축제가 열려요` : NAMES[e.weather.kind], at: e.weather.kind === "fair" ? ".lanterns" : ".news" });
      continue;
    }
    if (e.type === "era") continue;  // 결산판은 게임이 보여 준다
    const person = `.person:nth-child(${e.seat + 1})`, goods = (n) => `주문 ${n}장을 받았어요`;
    const [text, at] = {
      build: () => [`${slot(e.slot)}에 ${SHOP[e.kind]}${e.kind === "s" ? "을" : e.kind === "w" ? "을" : "를"} 지었어요`, ".last"],
      road: () => [`${edge(e.edge)} 길을 놓았어요`, ".last"],
      steam: () => [`${edge(e.edge)}에 증기길을 깔았어요`, ".last"],
      upgrade: () => [`${slot(e.slot)} 공방을 ${e.level}단계로 키웠어요`, ".last"],
      work: () => [`${[...new Set(e.slots.map(slot))].join(", ")} 공방을 다시 채웠어요`, ".last"],
      take: () => [goods(e.orders.length + e.hidden), person],
      deliver: () => [`${fair(e.order.market)}에 납품해 명성 ${e.points}을 얻었어요`.replace(/(\d+)을/, "$1점을"), ".last"],
      labor: () => [`품팔이로 ${e.money}냥을 벌었어요`, person],
      loan: () => [`빚을 내서 ${e.money}냥을 받았어요`, person],
    }[e.type]();
    out.push({ seat: e.seat, text: `${who(e.seat)} ${text}`, at, after: 60 });
  }
  return out;
}
