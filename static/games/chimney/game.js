import { el, button } from "/static/ui.js";
import { fly, pop, burst, shake, wave, sfx, buzz, wait, calm } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import { SEATS, VALE, GOOD, SHOP, good, shop, plot, layout, ground, towns, road, cart, coin, lanterns, pile } from "./art.js";

export const width = 1240;
export const rules = `
<ul>
  <li><b>목표:</b> 세 연대가 끝났을 때 명성이 가장 높은 사람이 이겨요. 같으면 돈이 많은 쪽이에요.</li>
  <li><b>차례:</b> 일을 두 번 해요. 일마다 기별패를 한 장씩 내고, 차례가 끝나면 두 장을 뽑아요. 연대가 시작될 때 여섯 장까지 채워요. 바퀴가 시작될 때마다 2냥에 공방 두 곳당 1냥을 더 받아요.</li>
  <li><b>짓기:</b> 내 길이나 공방이 있는 마을의 빈터에 지어요. 첫 공방은 아무 데나 좋아요. 마을 색과 같은 골, 또는 공방과 같은 물건이 그려진 패를 내야 해요. 둘 다 맞으면 2냥 할인, 맞는 패가 없으면 아무 패나 두 장을 내요. 숯가마 4냥, 베틀집 6냥, 대장간과 가마터는 6냥에 숯 1개. 지으면 물건이 가득 차요.</li>
  <li><b>길 내기:</b> 수레길 3냥. 두 번째 연대부터 4냥과 쇠 1개로 증기길로 바꿔요. 길은 누구의 것이든 함께 써요.</li>
  <li><b>큰물:</b> 두 번째 연대가 끝나면 수레길이 모두 쓸려 가고 증기길만 남아요. 마지막 연대에는 길을 처음부터 증기길로 놓아요(5냥과 쇠 1개).</li>
  <li><b>물건 쓰기:</b> 길로 이어진 물건만 쓸 수 있어요. 내 것부터 쓰고, 남의 것을 쓰면 하나에 2냥을 주인에게 주고 주인은 명성 1을 얻어요. 지을 때 모자란 숯(3냥)과 쇠(4냥)는 봇짐장수에게 저절로 사요.</li>
  <li><b>돌리기:</b> 내 공방을 두 곳까지 다시 가득 채워요. 베틀집은 1냥, 대장간과 가마터는 숯 1개가 들어요.</li>
  <li><b>키우기:</b> 5냥과 쇠 1개로 2단계, 두 번째 연대부터 8냥과 쇠 2개로 3단계. 물건이 늘고 가득 차요.</li>
  <li><b>주문:</b> 두 장까지 받고, 손에는 세 장까지. 적힌 물건을 그 장터까지 이으면 납품해서 명성과 돈을 받아요. 장터에 닿은 내 증기길이 있으면 명성 2를 더 받아요.</li>
  <li><b>돈 마련:</b> 품팔이는 4냥을 벌어요. 빚은 15냥을 바로 받지만 바퀴마다 벌이가 1냥씩 줄고, 끝날 때 명성 2를 잃어요. 세 번까지 낼 수 있어요.</li>
  <li><b>연대가 끝나면:</b> 수레길 1, 증기길 3, 공방은 1단계 1(가마터 2), 2단계 3(숯가마 2), 3단계 5(숯가마 4, 가마터 6)의 명성을 받아요. 공방은 끝까지 남아요.</li>
  <li><b>놀이가 끝나면:</b> 10냥마다 명성 1, 못 채운 주문은 한 장에 2를 잃어요.</li>
</ul>
<p>풀무질의 세기는 재미일 뿐 결과는 같아요.</p>
<h3>확장: 장마와 축제</h3>
<ul>
  <li>바퀴마다 날씨와 소식이 하나씩 와요. 다음 바퀴 소식도 미리 보여요.</li>
  <li>장마: 냇물을 건너는 길이 끊겨요. 축제: 그 장터에 납품하면 명성 2. 품귀: 그 물건 하나마다 명성 1. 나무 풍년: 짓는 값 2냥 할인.</li>
</ul>
<h3>확장: 이름난 장인</h3>
<ul><li>시작할 때 저마다 다른 재주를 하나씩 받아요.</li></ul>`;

const CRAFT = {
  collier: ["숯쟁이", "숯가마에 숯이 2개 더 쌓여요"], guide: ["길잡이", "수레길 1냥, 증기길 3냥 할인"],
  broker: ["거간꾼", "납품할 때마다 3냥 더"], carpenter: ["대목", "공방 짓는 값 1냥 할인"],
  singer: ["소리꾼", "물건 3개 이상인 주문은 명성 1 더"], saver: ["알뜰꾼", "품팔이로 3냥 더"],
};
const TOOLS = [["build", "짓기"], ["road", "길 내기"], ["work", "돌리기"], ["take", "주문 받기"], ["upgrade", "키우기"], ["steam", "증기길"], ["deliver", "내 주문"], ["labor", "돈 마련"]];
const NS = "http://www.w3.org/2000/svg";
const html = (tag, cls, s) => { const e = el(tag, cls); e.innerHTML = s; return e; }; // 우리 그림만 넣는다
const g = (cls = "") => { const e = document.createElementNS(NS, "g"); if (cls) e.setAttribute("class", cls); return e; };

export function mount(root, api) {
  const people = el("section", "people"), stage = el("section", "map"), dock = el("section", "dock"), log = el("ol", "log");
  const news = el("p", "news"), say = el("p", "say"), panel = el("div", "panel"), hand = el("div", "orders"), tools = el("div", "tools"), cards = el("div", "cards");
  say.setAttribute("aria-live", "polite");
  log.setAttribute("aria-label", "지난 일");
  const bar = el("div", "bottom", say, panel, cards, tools); // 휴대폰에서는 화면 아래에 붙어 있다
  dock.append(news, hand, bar);
  root.append(people, stage, dock, log);
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 15 700 705");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "골짜기 지도");
  const base = g(), roads = g(), town = g(), shops = g(), fest = g("fest"), marks = g(), fx = g("fx");
  svg.append(base, roads, town, shops, fest, marks, fx);
  stage.append(svg);

  let v, room, L, step = null, tool = null, spots = [], picks = [], alive = true, needle = 0, held = [], busy = false; // busy: 보낸 행동이 화면에 돌아오기 전
  const nameOf = (i) => room.players[i].name;
  const placeName = (p) => (p < v.map.places.length ? v.map.places[p][0] : v.map.markets[p - v.map.places.length][0]);
  const market = (m) => v.map.markets[m][0];
  const slotName = (i) => placeName(v.map.slots[i][0]);
  const edgeName = (e) => v.map.edges[e].map(placeName).join("~");
  const can = () => (busy ? null : v.me?.can);
  const purse = () => v.seats[room.seat].money;
  const mid = (e) => { const [a, b] = v.map.edges[e].map((p) => L.at[p]); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  const spotAt = (i) => (tool === "road" || tool === "steam" ? mid(i) : L.slots[i]);
  const affordable = (t) => [...new Set((can()?.[t] ?? []).filter((x) => x[x.length - 1] <= purse()).map((x) => x[0]))];
  const reset = () => { tool = null; spots = []; picks = []; held = []; cancelAnimationFrame(needle); };
  async function send(action) {
    const before = [tool, spots, picks, held];
    if (held.length) action.cards = held;
    reset();
    busy = true;
    draw();
    if (!(await api.act(action)) && alive) { busy = false; [tool, spots, picks, held] = before; draw(); }
  }

  /* 지도 */
  function drawMap(hide = {}) {
    if (!L) {
      L = layout(v.map);
      base.innerHTML = ground(v.map, L);   // 우리가 지은 이름과 숫자뿐
      town.innerHTML = towns(v.map, L);
    }
    roads.innerHTML = v.roads.map((r, e) => (r && e !== hide.edge ? road(...v.map.edges[e].map((p) => L.at[p]), r[0], r[1]) : "")).join("");
    roads.classList.toggle("rain", v.now?.kind === "rain");
    shops.innerHTML = v.slots.map((s, i) => {
      const [x, y] = L.slots[i];
      return !s || i === hide.slot ? plot(x, y, v.map.slots[i][1], v.map.closed.includes(v.map.slots[i][0])) : `<g class="shop" data-i="${i}">${shop(x, y, s[1], s[0], s[2], s[3], s[4])}</g>`;
    }).join("");
    if (v.now?.kind === "rain") shops.innerHTML += v.map.river.map((e) => { const [x, y] = mid(e); return `<path d="m${x - 11} ${y - 11} 22 22m0-22-22 22" stroke="#c63a26" stroke-width="7" stroke-linecap="round"/>`; }).join("");
  }
  // 축제가 열린 장터, 내 주문이 가는 장터, 방금 누가 손댄 곳
  function drawFest() {
    const M = v.map.places.length, e = v.events.find((x) => x.seat != null);
    let s = v.now?.kind === "fair" ? lanterns(...L.at[M + v.now.what]) : "";
    const mine = {};
    for (const o of v.me && !v.over ? v.me.orders : []) mine[o.market] = (mine[o.market] ?? 0) + 1;
    for (const m in mine) { const [x, y] = L.at[M + +m]; s += `<g class="pinned" transform="translate(${x + 25} ${y - 24})"><path d="M-11-13h22v20h-7l-4 7-4-7h-7z" fill="#fbf3e0" stroke="#7c3328" stroke-width="3"/><text y="3">${mine[m]}</text></g>`; }
    if (e) {
      const at = e.type === "deliver" ? [L.at[M + e.order.market]] : e.edge != null ? [mid(e.edge)] : (e.slots ?? (e.slot != null ? [e.slot] : [])).map((i) => L.slots[i]);
      for (const [x, y] of at) s += `<circle class="last" cx="${x}" cy="${y}" r="${e.type === "deliver" ? 37 : 28}" stroke="${SEATS[e.seat]}"/>`;
    }
    fest.innerHTML = s;
    svg.classList.toggle("raining", v.now?.kind === "rain");
  }
  function drawMarks() {
    const list = can() && ["build", "road", "steam", "upgrade", "work"].includes(tool) ? affordable(tool) : [];
    marks.innerHTML = list.map((i) => { const [x, y] = spotAt(i); return `<circle class="${spots.includes(i) ? "chosen" : "spot"}" cx="${x}" cy="${y}" r="${tool === "road" || tool === "steam" ? 14 : 25}"/>`; }).join("");
    svg.classList.toggle("picking", list.length > 0);
    // 고를 수 있는 공방만 밝게 남긴다
    for (const n of shops.querySelectorAll(".shop")) n.classList.toggle("faint", list.length > 0 && (tool === "upgrade" || tool === "work") && !list.includes(+n.dataset.i));
  }
  svg.onclick = (event) => {
    const list = can() && tool && !["take", "labor", "deliver"].includes(tool) ? affordable(tool) : [];
    if (!list.length) return;
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    let best = null, near = 46;
    for (const i of list) { const [x, y] = spotAt(i), d = Math.hypot(x - p.x, y - p.y); if (d < near) { near = d; best = i; } }
    if (best === null) spots = [];
    else if (tool === "work") spots = spots.includes(best) ? spots.filter((i) => i !== best) : [...spots, best].slice(-2);
    else spots = [best];
    sfx("tap");
    draw();
  };

  /* 사람들 */
  function drawPeople() {
    people.replaceChildren(...v.seats.map((s, i) => {
      const box = el("div", `person${v.turn === i ? " turn" : ""}`, el("b", "name", avatar(room.players[i]), nameOf(i)),
        el("strong", "score", s.score), html("span", "money", `${coin}${s.money}`), el("small", "", `주문${s.orders} 벌이${s.income}${s.loans ? ` 빚${s.loans}` : ""}`));
      box.style.setProperty("--c", SEATS[i]);
      box.append(html("span", "pile", pile(s.money)));
      if (s.craft) { const c = el("small", "craft", CRAFT[s.craft][0]); c.title = CRAFT[s.craft][1]; box.append(c); }
      return box;
    }));
  }
  const weather = (w) => ({ rain: () => "장마 (냇물 건너는 길 끊김)", fair: () => `${market(w.what)} 축제 (납품 명성 +2)`, want: () => `${GOOD[w.what]} 품귀 (하나마다 명성 +1)`, timber: () => "나무 풍년 (짓기 2냥 할인)" })[w.kind]();

  /* 주문 */
  function orderCard(o) {
    const goods = Object.entries(o.goods).map(([k, n]) => good(k).repeat(n)).join("");
    const card = el("div", "order", el("b", "", market(o.market)), html("span", "goods", goods), html("span", "gain", `<em>명성 ${o.points}</em> ${coin}${o.money}`));
    card.setAttribute("aria-label", `${market(o.market)}, ${Object.entries(o.goods).map(([k, n]) => `${GOOD[k]} ${n}개`).join(", ")}, 명성 ${o.points}, ${o.money}냥`);
    return card;
  }
  function handCards() {
    return (v.me && !v.over ? v.me.orders : []).map((o, i) => {
      const card = orderCard(o), ready = can()?.deliver.find((d) => d[0] === i);
      if (ready) {
        const [, cost, points, money] = ready, go = button(cost ? `납품 (${cost}냥 내기)` : "납품", "primary small", () => send({ type: "deliver", order: i }));
        go.disabled = cost > purse();
        go.setAttribute("aria-label", `${market(o.market)} 납품, 명성 ${points}, ${money}냥`);
        card.classList.add("ready");
        card.append(go);
      } else card.append(el("small", "soft", can() ? "이어진 물건이 모자라요" : "내 주문"));
      return card;
    });
  }

  /* 기별패 */
  const cardFace = ([d, k]) => { const c = el("span", "card", el("b", "", VALE[d][0]), html("i", "", good(k))); c.style.setProperty("--v", VALE[d][1]); return c; };
  const fit = ([d, k], slot, kind) => (d === v.map.district[v.map.slots[slot][0]]) + (k === kind);
  function drawCards() {
    cards.replaceChildren(...(v.me && !v.over ? v.me.cards : []).map((c, i) => {
      const b = button("", `hold${held.includes(i) ? " on" : ""}`, () => { held = held.includes(i) ? held.filter((x) => x !== i) : [...held, i].slice(-2); sfx("card"); draw(); });
      b.append(cardFace(c));
      b.setAttribute("aria-label", `${VALE[c[0]][0]} ${GOOD[c[1]]} 패`);
      b.setAttribute("aria-pressed", held.includes(i));
      b.disabled = !can();
      if (tool === "build" && spots.length && !v.map.slots[spots[0]][1].split("").some((k) => fit(c, spots[0], k))) b.classList.add("dim");
      return b;
    }));
  }

  /* 고르는 판 */
  const row = (...x) => el("div", "row", ...x);
  function drawPanel() {
    panel.replaceChildren();
    if (v.over) return drawResult();
    if (tool === "take") {
      const free = v.me ? 3 - v.me.orders.length : 0, max = Math.min(2, free);
      const toggle = (p) => { picks = picks.includes(p) && p !== -1 ? picks.filter((x) => x !== p) : p === -1 && picks.includes(-1) ? picks.filter((x) => x !== -1) : [...picks, p].slice(-max); sfx("card"); draw(); };
      const cards = v.board.map((o, i) => { const c = orderCard(o), b = button("", `pick${picks.includes(i) ? " on" : ""}`, () => toggle(i)); b.append(c); b.disabled = !can() || !max; b.dataset.board = i; return b; });
      const blind = button("가려진 주문 뽑기", `pick blind${picks.includes(-1) ? " on" : ""}`, () => toggle(-1));
      blind.disabled = !can() || !max;
      panel.append(el("div", "board", ...cards, blind));
      if (can()) {
        const go = button(max ? `주문 ${picks.length}장 받기` : "주문은 세 장까지예요", "primary", () => send({ type: "take", picks }));
        go.disabled = !picks.length;
        panel.append(row(go));
      }
      return;
    }
    if (tool === "deliver") return panel.append(v.me.orders.length ? el("div", "orders", ...handCards()) : el("p", "soft", "가진 주문이 없어요."));
    if (!can() || !tool) return;
    if (tool === "labor") {
      const s = v.seats[room.seat], loan = button(`빚내서 15냥 (${s.loans}/3)`, "primary", () => send({ type: "loan" }));
      loan.disabled = s.loans === 3;
      return panel.append(row(button(`품팔이로 ${s.craft === "saver" ? 7 : 4}냥`, "primary", () => send({ type: "labor" })), loan), el("p", "soft", "빚 하나마다 벌이가 1냥 줄고, 끝날 때 명성 2를 잃어요."));
    }
    if (!spots.length) return;
    const cost = (t, i) => can()[t].find((x) => x[0] === i).at(-1);
    if (tool === "build") {
      const list = can().build.filter((b) => b[0] === spots[0]);
      return panel.append(el("p", "soft", `${slotName(spots[0])}에 지을 공방`), row(...list.map(([slot, kind, c]) => {
        const best = Math.max(...(held.length ? held.map((i) => v.me.cards[i]) : v.me.cards).map((x) => fit(x, slot, kind)));
        if (best === 2) c = Math.max(0, c - 2);
        const b = html("button", `primary make${best ? "" : " two"}`, `${good(kind)}<span>${SHOP[kind]} ${c}냥${best ? "" : ", 패 2장"}</span>`);
        b.type = "button";
        b.disabled = c > purse();
        b.onclick = () => send({ type: "build", slot, kind });
        return b;
      })));
    }
    if (tool === "work") return drawBellows(spots.reduce((n, i) => n + cost("work", i), 0));
    const i = spots[0], label = { road: () => `${edgeName(i)} 수레길 놓기`.replace("수레길", v.era === 3 ? "증기길" : "수레길"), steam: () => `${edgeName(i)} 증기길로 바꾸기`, upgrade: () => `${slotName(i)} ${SHOP[v.slots[i][1]]} ${v.slots[i][2] + 1}단계로` }[tool]();
    panel.append(row(button(`${label} (${cost(tool, i)}냥)`, "primary", () => send(tool === "upgrade" ? { type: tool, slot: i } : { type: tool, edge: i }))));
  }
  // 풀무질: 오가는 바늘을 멈추면 불이 붙는다. 세기는 연출만 바꾼다.
  function drawBellows(cost) {
    const pin = el("i", "pin"), bar = el("span", "bar", pin), slots = spots;
    const b = button("", "bellows", async () => {
      cancelAnimationFrame(needle);
      b.disabled = true;
      const power = 1 - Math.abs(at - 0.5) * 2;
      sfx("whoosh");
      sfx("slam", power);
      buzz(20 + power * 30);
      burst(pin, { colors: ["#ff9d3c", "#ffd98a", "#e2604a"], count: 8 + Math.round(power * 16), spread: 50 + power * 80 });
      await wait(calm() ? 0 : 260);
      if (alive) send({ type: "work", slots });
    });
    b.append(el("b", "", `풀무질! ${slots.map(slotName).join(", ")}${cost ? ` (${cost}냥쯤)` : ""}`), bar);
    let at = 0.5;
    cancelAnimationFrame(needle);
    const t0 = performance.now(), swing = (t) => { at = 0.5 + Math.sin((t - t0) / 260) * 0.48; pin.style.left = `${at * 100}%`; needle = requestAnimationFrame(swing); };
    if (!calm()) needle = requestAnimationFrame(swing);
    panel.append(b);
  }
  function drawResult() {
    const parts = [["order", "납품"], ["road", "길"], ["shop", "공방"], ["share", "나눔"], ["debt", "빚"], ["purse", "돈"], ["lost", "못 채운 주문"]];
    const table = el("table", "", el("tr", "", el("th"), ...v.seats.map((_, i) => el("th", "", nameOf(i)))),
      ...parts.map(([k, t]) => el("tr", "", el("th", "", t), ...v.seats.map((s) => el("td", "", s.parts[k] ?? 0)))),
      el("tr", "sum", el("th", "", "명성"), ...v.seats.map((s) => el("td", "", s.score))));
    panel.append(table);
  }

  function message() {
    if (v.over) return `${room.winners.map((i) => `${nameOf(i)}님`).join(", ")}이 골짜기에서 가장 이름난 집이 되었어요!`;
    if (busy) return "일하는 중…";
    if (!can()) return `${nameOf(v.turn)}님 차례예요.`;
    if (tool && !["take", "labor", "deliver"].includes(tool) && !spots.length) return { build: "지을 터를 골라 주세요.", road: "길을 놓을 곳을 골라 주세요.", steam: "바꿀 수레길을 골라 주세요.", upgrade: "키울 공방을 골라 주세요.", work: "돌릴 공방을 두 곳까지 골라 주세요." }[tool];
    return `내 차례예요. 일을 ${v.left}번 할 수 있어요.`;
  }
  function draw() {
    if (tool !== "take" && tool !== "deliver" && !can()) reset();
    root.classList.toggle("done", v.over);
    drawFest();
    drawMarks();
    drawCards();
    cancelAnimationFrame(needle);
    drawPanel();
    hand.replaceChildren(...handCards());
    say.textContent = message();
    news.textContent = [`${v.era}연대 ${v.round}/${v.rounds}바퀴`, v.now && weather(v.now), v.next && !v.over && `다음: ${weather(v.next)}`].filter(Boolean).join(" · ");
    tools.replaceChildren(...(v.over ? [] : TOOLS.filter(([t]) => v.me || t === "take").map(([t, name]) => {
      const b = button(t === "take" && !can() ? "주문판" : t === "road" && v.era === 3 ? "증기길 놓기" : t === "steam" ? "길 바꾸기" : name, `tool${tool === t ? " on" : ""}`, () => { const same = tool === t; reset(); if (!same) tool = t; sfx("tap"); draw(); });
      b.dataset.tool = t;
      if (t === "deliver" && can()?.deliver.some((d) => d[1] <= purse())) b.classList.add("ready");
      b.disabled = t !== "take" && t !== "deliver" && (!can() || (t !== "labor" && !affordable(t).length));
      return b;
    })));
    log.replaceChildren(...v.log.map((e) => el("li", "", sentence(e))));
  }
  function sentence(e) {
    if (e.type === "round") return `${e.era}연대 ${e.round}바퀴${e.weather ? `: ${weather(e.weather)}` : ""}`;
    if (e.type === "era") return `${e.era}연대 결산: ${e.got.map(([a, b], i) => `${nameOf(i)} +${a + b}`).join(", ")}${e.gone?.length ? ". 큰물에 수레길이 쓸려 갔어요" : ""}`;
    return `${nameOf(e.seat)}: ` + {
      build: () => `${slotName(e.slot)}에 ${SHOP[e.kind]} (${e.cost}냥)`, road: () => `${edgeName(e.edge)} 수레길`, steam: () => `${edgeName(e.edge)} 증기길`,
      upgrade: () => `${slotName(e.slot)} 공방을 ${e.level}단계로`, work: () => `${e.slots.map(slotName).join(", ")} 공방을 돌렸어요`,
      take: () => `주문 ${e.orders.length + e.hidden}장을 받았어요`, deliver: () => `${market(e.order.market)}에 납품, 명성 +${e.points}, ${e.money}냥`, labor: () => `품팔이로 ${e.money}냥`, loan: () => `빚을 내서 ${e.money}냥`,
    }[e.type]();
  }

  /* 움직임 */
  async function haul({ route, good: k, slot }, ms) {
    const pts = route.map((p) => L.at[p]);
    if (slot !== null) pts[0] = L.slots[slot];
    if (pts.length === 1) pts.push(L.at[route[0]]);
    const steam = route.some((p, i) => i && v.map.edges.some(([a, b], e) => v.roads[e]?.[1] && ((a === p && b === route[i - 1]) || (b === p && a === route[i - 1]))));
    const c = g();
    c.innerHTML = cart(k, steam);
    fx.append(c);
    sfx(steam ? "whoosh" : "tick", 0.2);
    await c.animate(pts.map(([x, y]) => ({ transform: `translate(${x}px,${y}px)` })), { duration: ms, easing: "ease-in-out", fill: "both" }).finished.catch(() => {});
    c.remove();
  }
  async function float(x, y, text, big) {
    const t = document.createElementNS(NS, "text");
    t.setAttribute("class", big ? "float big" : "float");
    t.textContent = text;
    fx.append(t);
    await t.animate([{ transform: `translate(${x}px,${y}px) scale(.4)`, opacity: 0 }, { transform: `translate(${x}px,${y - 34}px) scale(1.25)`, opacity: 1, offset: 0.3 }, { transform: `translate(${x}px,${y - 62}px)`, opacity: 0 }], { duration: 1000, fill: "both" }).finished.catch(() => {});
    t.remove();
  }
  const screenAt = ([x, y], r = 16) => { const m = svg.getScreenCTM(), p = new DOMPoint(x, y).matrixTransform(m); return new DOMRect(p.x - r, p.y - r, r * 2, r * 2); };
  function coins(from, seat, n) {
    const to = people.children[seat]?.querySelector(".money");
    if (!to) return;
    for (let i = 0; i < Math.min(n, 5); i++) fly(html("span", "", coin), from, to, { ms: 480, delay: i * 70, arc: 50, scope: root });
    sfx("coin");
  }
  async function banner(title, lines) {
    const b = el("div", "banner", el("b", "", title), ...lines.map((x) => el("span", "", x)));
    root.append(b);
    await wait(1250);
    b.remove();
  }
  const carryMs = (e) => (e?.moved?.some((m) => m.route.length) ? Math.min(850, 260 * Math.max(...e.moved.map((m) => m.route.length))) : 0);
  function length(events) {
    if (calm()) return 0;
    return events.reduce((n, e) => n + (e.type === "round" ? (e.weather?.kind === "fair" ? 400 : 0) : e.type === "era" ? 1300 + (e.lost?.length ? 1200 : 0) : carryMs(e) + (e.type === "deliver" && e.points >= 11 ? 950 : 550)), 0);
  }
  // 큰물: 사라진 수레길이 물결에 밀려 내려간다
  async function flood(lost) {
    const all = g();
    all.innerHTML = lost.map(([edge, r]) => `<g class="lost">${road(...v.map.edges[edge].map((p) => L.at[p]), r[0], r[1])}</g>`).join("");
    fx.append(all);
    sfx("whoosh");
    shake(stage, 0.5);
    await Promise.all([...all.children].map((n, i) => n.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${i % 2 ? 60 : -60}px,150px) rotate(${i % 2 ? 14 : -14}deg)`, opacity: 0 }], { duration: 850, delay: i * 30, easing: "ease-in", fill: "both" }).finished.catch(() => {})));
    all.remove();
  }
  async function play(events) {
    for (const e of events) {
      if (!alive) return;
      if (e.type === "era") { sfx("drum", 0.8); await banner(`${e.era}연대가 저물어요`, e.got.map(([a, b], i) => `${nameOf(i)}: 길 ${a} + 공방 ${b}`)); if (e.lost?.length) await flood(e.lost); continue; }
      if (e.type === "round") {
        if (e.weather?.kind === "fair") { const at = L.at[v.map.places.length + e.weather.what]; wave(screenAt(at, 24), { color: "#ffd98a", size: 2.6 }); await wait(400); }
        continue;
      }
      const ms = carryMs(e);
      e.cards?.forEach((c, i) => { const r = stage.getBoundingClientRect(), from = people.children[e.seat]; if (from) fly(cardFace(c), from, new DOMRect(r.left + r.width / 2 - 30 + i * 50, r.top + r.height * 0.42, 60, 44), { ms: 420, delay: i * 60, spin: 10, scope: root }); });
      if (ms) await Promise.all(e.moved.filter((m) => m.route.length).map((m, i) => wait(i * 60).then(() => haul(m, ms))));
      if (!alive) return;
      const box = people.children[e.seat];
      if (e.type === "build" || e.type === "upgrade") {
        drawMap();
        const node = shops.querySelector(`[data-i="${e.slot}"]`);
        node?.animate([{ transform: "translateY(-90px) scale(1.3)", opacity: 0 }, { transform: "translateY(0) scale(1.1,.8)", opacity: 1, offset: 0.6 }, { transform: "none" }], { duration: 380, easing: "ease-in" });
        await wait(230);
        sfx("slam", 0.5);
        buzz(20);
        burst(screenAt(L.slots[e.slot]), { colors: ["#d8c79c", SEATS[e.seat], "#fbf3e0"], count: 12, spread: 48 });
        if (e.level === 3) { sfx("good"); wave(screenAt(L.slots[e.slot]), { size: 3 }); } // 금지붕
        else shake(stage, 0.15);
        await wait(250);
      } else if (e.type === "road" || e.type === "steam") {
        drawMap({ edge: e.edge });
        const [a, b] = v.map.edges[e.edge].map((p) => L.at[p]), n = 6;
        for (let i = 1; i <= n; i++) {
          fx.innerHTML = road(a, [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n], e.seat, e.type === "steam");
          sfx(i % 2 ? "place" : "tick", 0.3);
          await wait(65);
        }
        fx.replaceChildren();
        drawMap();
        burst(screenAt(mid(e.edge)), { colors: [SEATS[e.seat], "#fbf3e0"], count: 8, spread: 36 });
      } else if (e.type === "work") {
        sfx("whoosh");
        for (const i of e.slots) { const n = shops.querySelector(`[data-i="${i}"]`); if (n) pop(n, 1.3); burst(screenAt(L.slots[i]), { colors: ["#ff9d3c", "#ffd98a"], count: 10, spread: 44 }); }
        await wait(420);
      } else if (e.type === "deliver") {
        const at = L.at[v.map.places.length + e.order.market];
        const big = e.points >= 11;
        sfx("good");
        if (big) { sfx("slam", 0.6); shake(stage, 0.35); wave(screenAt(at, 30), { size: 3.2, ms: 800 }); }
        burst(screenAt(at), { count: big ? 34 : 16, spread: big ? 120 : 65 });
        float(...at, `명성 +${e.points}`, big);
        coins(screenAt(at), e.seat, e.money);
        await wait(big ? 900 : 520);
      } else if (e.type === "take") {
        sfx("card");
        const from = dock.querySelector(".board") ?? dock;
        for (let i = 0; i < e.orders.length + e.hidden; i++) {
          const r = from.getBoundingClientRect(), card = e.orders[i] ? orderCard(e.orders[i]) : el("div", "order back", "주문");
          if (box) fly(card, new DOMRect(r.left + 30 + i * 90, r.top + 10, 100, 80), box, { ms: 460, delay: i * 90, spin: 8, scope: root });
        }
        await wait(500);
      } else if (e.type === "labor" || e.type === "loan") {
        coins(dock, e.seat, e.money);
        await wait(480);
      }
    }
  }

  return {
    update(view, info) {
      const fresh = step === null, acted = !fresh && view.step !== step && view.step === step + 1;
      const old = v;
      v = view;
      busy = false;
      room = info;
      if (view.step !== step && old) { fx.replaceChildren(); spots = []; picks = []; held = []; }
      step = view.step;
      const events = acted && !calm() ? v.events : [], first = events[0];
      for (const e of events) if (e.type === "era") e.lost = (e.gone ?? []).map((x) => [x, old.roads[x]]).filter((x) => x[1]);
      drawMap(["build", "upgrade"].includes(first?.type) ? { slot: first.type === "build" ? first.slot : undefined } : { edge: first?.type === "road" || (first?.type === "steam" && !old.roads[first.edge]) ? first.edge : undefined });
      draw();
      if (!events.length) { drawPeople(); return 0; }
      play(events).then(() => { if (alive && v === view) { drawMap(); drawPeople(); if (first.seat != null) pop(people.children[first.seat].querySelector(first.type === "deliver" ? ".score" : ".money")); } });
      return length(events);
    },
    destroy() { alive = false; cancelAnimationFrame(needle); },
  };
}
