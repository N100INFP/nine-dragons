// 살랑 언덕 화면. 산책, 낮잠, 도그쇼는 무대에서 먼저 보여 준 뒤 판을 다시 그린다.
import { el, button } from "/static/ui.js";
import { fly, shake, pop, burst, sfx, buzz, calm } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import { face, toy, weather, TREAT, HEART, COUPON } from "./art.js";
import { art, card, portrait, press, price, GROUPS, TREATS } from "./card.js";
import { createDrag } from "./drag.js";

const SEASONS = ["봄", "여름", "가을", "겨울"];
const SIZES = ["", "작은 개", "중간 개", "큰 개"];
const STATS = ["달리기", "재주", "애교"];
const PARTS = { dogs: "개와 놀이기구", hearts: "하트", end: "끝날 때 묘기", wishes: "비밀 소원", treats: "남은 간식" };

export const width = 1100;
export const rules = `<ul>
  <li>언덕에 개를 입양해 줄 세우고, 계절 넷이 지났을 때 점수가 가장 높으면 이겨요.</li>
  <li><b>간식</b>: 접시 하나를 통째로 가져와요. 남은 접시에는 간식이 하나씩 늘어요.</li>
  <li><b>입양</b>: 간식을 내고 공원의 개를 꾹 눌러 끌어다 원하는 자리에 놓아요. 눌러서 고를 수도 있어요. 모자란 간식은 다른 간식 2개로 대신해요. 하루가 지나면 맨 왼쪽 개가 떠나요.</li>
  <li><b>산책</b>: 깨어 있는 개를 골라 휘파람을 불면 오른쪽으로 줄 길이만큼 걸으며 차례로 묘기를 부려요. 걸은 개는 잠들고, 잠든 개를 만나면 멈춰요. 산책 묘기가 없는 개는 지나쳐요.</li>
  <li>4마리 이상 걸으면 하트 3개, 7마리 이상이면 5개를 더 받아요. 줄은 계절마다 한 마리씩 길어져요.</li>
  <li><b>낮잠</b>: 모두 깨어나고 간식 1개를 골라 받아요.</li>
  <li><b>도그쇼</b>: 계절이 끝날 때 깨어 있는 개로만 겨뤄요. 끝나면 모두 깨어나요.</li>
  <li>점수는 개, 하트, 끝날 때 묘기, 비밀 소원 2장, 남은 간식 3개마다 1점이에요. 같으면 간식이 많은 사람이 이겨요.</li>
  <li>휘파람 세기는 개들이 뛰는 모습만 바꿔요. 점수에는 영향이 없어요.</li>
  <li>확장은 대기방에서 켜요. <b>세계 친구들</b>의 덩달아 묘기는 깨어 있을 때 남의 행동에 반응하고, 내 차례 사이에 한 번 움직여요. <b>놀이터</b>의 놀이기구는 산책이 지나갈 때마다 움직이고 줄 길이를 쓰지 않아요(3개까지). <b>날씨</b>는 계절마다 바뀌어요.</li>
</ul>`;

const amount = (html, n, label) => {
  const s = el("span", "amt", art(html), el("b", "", n));
  s.setAttribute("role", "img");
  s.setAttribute("aria-label", `${label} ${n}`);
  return s;
};
const treatsOf = (list) => list.flatMap((n, i) => (n ? [amount(TREAT[i], n, TREATS[i])] : []));
const at = (node) => node?.getBoundingClientRect();

export function mount(root, api) {
  const board = el("div", "board"), stage = el("div", "stage"), air = el("div", "air"), sheetBox = el("div", "sheetbox");
  stage.hidden = sheetBox.hidden = true;
  root.append(board, stage, air, sheetBox);
  let v = null, room = null, seen = -1, power = 0.5, dead = false;
  let mode = null;   // {kind: "plate"|"place"|"walk"|"nap", ...}
  let sheet = null;  // 열어 둔 설명을 다시 그리는 함수
  let busy = false;  // 무대 연출 중
  let landed = null; // 방금 끌어다 놓은 {key, at}. 움직임이 그 자리에서 이어진다
  const timers = new Set();
  const later = (ms, f) => { const t = setTimeout(() => { timers.delete(t); if (!dead) f(); }, ms); timers.add(t); };

  const mine = () => !v.over && room.seat !== null && v.turn === room.seat && !busy;
  const me = () => v.homes[room.seat];
  const nameOf = (s) => room.players[s].name;
  const set = (m) => { mode = m; sfx("tap"); draw(); };
  const fullToys = () => me().yard.filter((d) => v.cards[d.id].toy).length >= 3;
  const canTake = (id) => !!v.prices[id] && mine() && !(v.cards[id].toy && fullToys());
  async function send(action) { if (await api.act(action)) { closeSheet(); mode = null; if (!busy) draw(); } else landed = null; }

  /* 설명 창 */
  function openSheet(make) { sheet = make; sfx("tap"); drawSheet(); }
  function closeSheet() { sheet = null; sheetBox.hidden = true; sheetBox.replaceChildren(); }
  function drawSheet() {
    if (!sheet) return;
    const kids = sheet();
    if (!kids) { closeSheet(); return; }
    const box = el("div", "sheet", ...kids);
    box.setAttribute("role", "dialog");
    sheetBox.replaceChildren(box);
    sheetBox.hidden = false;
  }
  sheetBox.onclick = (e) => { if (e.target === sheetBox) closeSheet(); };
  const onKey = (e) => { if (e.key === "Escape" && !sheetBox.hidden) sheetBox.querySelector(".acts .plain")?.click(); };
  addEventListener("keydown", onKey);
  const closer = () => button("닫기", "plain", closeSheet);

  function detail(id, spot) {
    return () => {
      const c = v.cards[id];
      if (!c) return null;
      const free = mine(), inPark = v.park.includes(id) && spot == null, inShop = v.toyshop.includes(id) && spot == null;
      const full = inShop && room.seat !== null && fullToys();
      const bill = v.prices[id], acts = el("div", "acts", closer());
      const out = [el("div", "who", portrait(c), el("div", "", el("h3", "", c.name),
        el("p", "soft", c.toy ? "놀이기구" : `${GROUPS[c.group]} · ${SIZES[c.size]} · ${c.points}점`)))];
      out.push(el("p", "trick", c.text));
      if (!c.toy) {
        out.push(el("div", "stats", ...c.stats.map((n, i) => el("span", "", `${STATS[i]} ${n}`))));
        out.push(el("p", "fact", c.fact));
      } else out.push(el("p", "soft", `산책이 지나갈 때마다 움직여요. ${c.points}점`));
      if (inPark || inShop) {
        out.push(el("div", "line", el("small", "", "값"), ...treatsOf(c.cost)));
        if (bill) out.push(el("div", "line", el("small", "", "내가 낼 간식"), ...treatsOf(bill.pay),
          bill.coupon && amount(COUPON, 1, "초대장"), !bill.coupon && !bill.pay.some(Boolean) && el("b", "", "없음")));
        else if (room.seat !== null && !v.over) out.push(el("p", "warn", "아직 간식이 모자라요."));
        if (full && !v.over) out.push(el("p", "warn", "놀이기구는 3개까지 세울 수 있어요."));
        if (free && bill && !full) acts.append(button(c.toy ? "자리 고르기" : "입양하기", "primary", () => {
          closeSheet();
          if (!me().yard.length) send({ type: c.toy ? "build" : "adopt", card: id, at: 0 });
          else { set({ kind: "place", card: id }); board.querySelector(".yard")?.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); }
        }));
      }
      if (free && spot != null && v.walks[spot]) acts.append(button("여기서부터 산책", "primary", () => { closeSheet(); startWalk(spot); }));
      out.push(acts);
      return out;
    };
  }
  const seasonSheet = () => [el("h3", "", "계절마다 열리는 도그쇼"),
    el("ol", "shows", ...v.shows.map((s, i) => el("li", i === v.season && !v.over ? "now" : i < v.season ? "past" : "",
      el("b", "", `${SEASONS[i]} · ${s.name}`), el("small", "", `${s.text}. 1등 하트 ${s.prizes[0]}개, 2등 ${s.prizes[1]}개`)))),
    v.weather && el("p", "", `오늘의 날씨는 ${v.weather.name}. ${v.weather.text}.`), el("div", "acts", closer())];
  const homeSheet = (s) => () => [el("h3", "", `${nameOf(s)}의 언덕`), stock(v.homes[s]), yard(s, true), el("div", "acts", closer())];
  const napSheet = () => mine() && [el("h3", "", "낮잠"), el("p", "", "모두 깨어나요. 꿈에서 받을 간식을 골라 주세요."),
    el("div", "three", ...TREATS.map((t, i) => press("plain", () => send({ type: "nap", treat: i }), art(TREAT[i], "big"), el("span", "", t)))),
    el("div", "acts", closer())];

  /* 산책 고르기 */
  function startWalk(spot) {
    const options = v.walks[spot];
    if (!options) return;
    set({ kind: "walk", at: +spot, pick: 0 });
    dockFocus();
  }
  const dockFocus = () => board.querySelector(".dock .primary")?.focus({ preventScroll: true });
  const plan = () => (mode?.kind === "walk" && mode.at != null ? v.walks[mode.at]?.[mode.pick] : null);
  function resize(delta) {  // options는 [끝까지, 1마리, 2마리, ...]
    const options = v.walks[mode.at], full = options[0].dogs.length;
    const n = Math.min(full, Math.max(1, plan().dogs.length + delta));
    const k = n === full ? 0 : options.findIndex((o, i) => i && o.dogs.length === n);
    if (k >= 0) set({ ...mode, pick: k });
  }
  function whistle() {
    const p = plan(), action = { type: "walk", at: mode.at, count: p.count };
    if (calm()) { send(action); return; }
    // 바늘이 오가는 동안 눌러 세기를 정한다. 뛰는 모습만 달라진다.
    const needle = el("i", "needle"), bar = el("div", "gauge", el("i", "sweet"), needle);
    const word = el("p", "", "초록 칸에서 휘파람을 불어 보세요"), start = performance.now();
    let raf = 0, done = false, last = 0;
    const move = (now) => {
      const x = (1 - Math.cos((now - start) / 330)) / 2;
      needle.style.left = `${x * 100}%`;
      power = 1 - Math.min(1, Math.abs(x - 0.72) / 0.72);
      if (now - last > 160) { last = now; sfx("tick", x); }
      raf = requestAnimationFrame(move);
    };
    const blow = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      word.textContent = power > 0.86 ? "완벽한 휘파람!" : power > 0.5 ? "좋은 소리예요!" : "살짝 불었어요";
      sfx(power > 0.86 ? "good" : "whoosh");
      buzz(30);
      if (power > 0.86) burst(needle, { colors: ["#ffd98a", "#8fce74"] });
      later(350, () => { closeSheet(); send(action); });
    };
    sheet = () => [el("h3", "", "휘파람 불기"), word, bar, el("div", "acts", button("취소", "plain", () => { if (done) return; cancelAnimationFrame(raf); closeSheet(); }), button("휘~익!", "primary", blow))];
    const kids = sheet();
    sheet = null;  // 바늘이 움직이는 동안은 다시 그리지 않는다
    sheetBox.replaceChildren(el("div", "sheet", ...kids));
    sheetBox.hidden = false;
    raf = requestAnimationFrame(move);
  }

  /* 판 그리기 */
  function dogCard(id, awake, opts = {}) { return card(v.cards[id], { awake, ...opts }); }
  function market(ids, title, note) {
    return el("section", "market", el("h4", "", title, el("small", "", note)),
      el("div", "row", ...ids.map((id, i) => {
        const b = dogCard(id, true, {
          cls: `${canTake(id) ? " can" : mine() ? " far" : ""}${mode?.card === id ? " on" : ""}`,
          onclick: () => openSheet(detail(id)),
          foot: el("span", "cost", ...price(v.cards[id].cost, room.seat === null || v.over || v.prices[id] ? null : me().treats)),
        });
        if (!i && !v.cards[id].toy && v.deck > 0) b.append(el("em", "leaving", "곧 떠나요"));
        if (canTake(id)) b.dataset.drag = id;
        return b;
      })));
  }
  function plates() {
    return el("section", "market", el("h4", "", "간식 접시", el("small", "", "하나를 통째로 가져와요")),
      el("div", "plates", ...v.plates.map((p, k) => {
        const b = press(`plate${mode?.plate === k ? " on" : ""}`, () => set(mode?.plate === k ? null : { kind: "plate", plate: k }),
          ...p.flatMap((n, i) => Array.from({ length: n }, () => art(TREAT[i]))));
        b.setAttribute("aria-label", `접시: ${p.map((n, i) => n && `${TREATS[i]} ${n}`).filter(Boolean).join(", ")}`);
        b.dataset.plate = k;
        if (mine()) b.dataset.drag = `plate${k}`;
        b.disabled = !mine();
        return b;
      })));
  }
  function yard(s, still) {
    const h = v.homes[s], free = !still && s === room.seat && mine(), route = !still && plan()?.dogs;
    const placing = free && mode?.kind === "place", box = el("div", `yard${placing ? " placing" : ""}`);
    const gap = (i) => { const g = button("+", "gap", () => send({ type: v.cards[mode.card].toy ? "build" : "adopt", card: mode.card, at: i })); g.setAttribute("aria-label", `${i + 1}번째 자리에 놓기`); return g; };
    h.yard.forEach((d, i) => {
      const can = free && v.walks[i], n = route ? route.indexOf(i) : -1;
      const c = dogCard(d.id, d.awake, {
        cls: `${mode?.kind === "walk" && mode.at == null && can && free ? " can" : ""}${n >= 0 ? " on" : ""}`,
        onclick: () => (free && mode?.kind === "walk" && can ? set({ kind: "walk", at: i, pick: 0 }) : openSheet(detail(d.id, still ? null : i))),
        foot: n >= 0 && el("em", "order", n + 1),
      });
      if (placing) c.disabled = true;
      box.append(el("div", "spot", placing && gap(i), c));
    });
    if (placing) box.append(el("div", "spot", gap(h.yard.length)));
    if (!h.yard.length) box.append(el("p", "soft empty", s === room.seat ? "아직 비어 있어요. 공원에서 첫 친구를 데려와 보세요." : "아직 비어 있어요."));
    return box;
  }
  function stock(h) {
    const row = el("div", "stock", ...h.treats.map((n, i) => { const a = amount(TREAT[i], n, TREATS[i]); a.dataset.treat = i; return a; }),
      amount(HEART, h.hearts, "하트"), h.coupon > 0 && amount(COUPON, h.coupon, "초대장"));
    return row;
  }
  function others() {
    const n = v.homes.length, from = room.seat ?? 0;
    return el("section", "others", ...Array.from({ length: n }, (_, i) => (from + i) % n).filter((s) => s !== room.seat).map((s) => {
      const h = v.homes[s];
      const b = press(`other${v.turn === s ? " turn" : ""}`, () => openSheet(homeSheet(s)),
        el("span", "line", el("b", "who", avatar(room.players[s]), nameOf(s)), el("strong", "", `${h.points}점`)), stock(h),
        el("span", "mini", ...h.yard.map((d) => art(v.cards[d.id].toy ? toy(d.id) : face(v.cards[d.id].look, !d.awake), d.awake ? "" : "off"))),
        !v.over && el("small", "", `지금 도그쇼 ${h.show}점`));
      b.dataset.seat = s;
      return b;
    }));
  }
  function result() {
    const order = v.homes.map((_, s) => s).sort((a, b) => v.homes[b].points - v.homes[a].points);
    const keys = Object.keys(PARTS);
    const table = el("table", "", el("tr", "", el("th", "", ""), ...order.map((s) => el("th", "", nameOf(s)))),
      ...keys.map((k) => el("tr", "", el("td", "", PARTS[k]), ...order.map((s) => el("td", "", v.homes[s].parts[k])))),
      el("tr", "sum", el("td", "", "합계"), ...order.map((s) => el("td", "", v.homes[s].points))));
    return el("section", "result", el("h3", "", `${v.winners.map(nameOf).join(", ")} 승리!`), el("div", "scroll", table),
      ...order.map((s) => el("small", "soft", `${nameOf(s)}의 소원: ${v.homes[s].wishes.map((w) => `${w.name} ${w.points}점`).join(", ")}`)));
  }
  const names = (list) => list.join(", ");
  function said(e) {
    const who = e.seat === null ? "" : nameOf(e.seat);
    const got = (hearts, treats) => names([hearts && `하트 ${hearts}`, ...treats.map((n, i) => n > 0 && `${TREATS[i]} ${n}`)].filter(Boolean)) || "얻은 것 없음";
    if (e.type === "gather") return `${who}: ${got(0, e.treats)} 가져옴`;
    if (e.type === "adopt") return `${who}: ${v.cards[e.card]?.name ?? "개"} 입양`;
    if (e.type === "build") return `${who}: ${v.cards[e.card]?.name ?? "놀이기구"} 세움`;
    if (e.type === "nap") return `${who}: 낮잠. ${got(e.hearts, e.treats)}`;
    if (e.type === "show") return `${v.shows[e.season].name}: ${names(e.prizes.flatMap((p, s) => (p ? [`${nameOf(s)} 하트 ${p}`] : []))) || "받은 사람 없음"}`;
    const sum = [0, 1, 2].map((i) => e.steps.reduce((a, s) => a + s.treats[i], 0));
    return `${who}: ${e.type === "join" ? "덩달아" : "산책"}. ${got(e.steps.reduce((a, s) => a + s.hearts + (s.bonus ?? 0), 0), sum)}`;
  }
  function dock() {
    const acts = el("div", "acts");
    let msg;
    if (v.over) msg = "사계절이 모두 지났어요.";
    else if (!mine()) msg = v.turn === room.seat ? "잠시만요…" : `${nameOf(v.turn)}님 차례예요.`;
    else if (mode?.kind === "plate") {
      msg = "이 접시를 가져올까요?";
      acts.append(button("취소", "plain", () => set(null)), button("가져오기", "primary", () => send({ type: "gather", plate: mode.plate })));
    } else if (mode?.kind === "place") {
      msg = `${v.cards[mode.card].name}, 어디에 둘까요? +를 눌러 주세요.`;
      acts.append(button("취소", "plain", () => set(null)));
    } else if (mode?.kind === "walk") {
      const p = plan();
      msg = p ? `${p.dogs.length}마리 산책: 하트 ${p.hearts}, 간식 ${p.treats}` : "산책을 시작할 개를 골라 주세요.";
      acts.append(button("취소", "plain", () => set(null)));
      if (p) {
        const less = button("−", "plain step", () => resize(-1)), more = button("+", "plain step", () => resize(1));
        less.setAttribute("aria-label", "한 마리 덜"); more.setAttribute("aria-label", "한 마리 더");
        less.disabled = p.dogs.length < 2; more.disabled = mode.pick === 0;
        acts.append(less, more, button("휘파람", "primary", whistle));
      }
    } else {
      msg = "내 차례예요. 하나를 골라 주세요.";
      const walkable = Object.keys(v.walks).length > 0;
      const w = button(`산책 (줄 ${v.leash})`, "primary", () => { set({ kind: "walk" }); board.querySelector(".yard")?.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" }); });
      w.disabled = !walkable;
      acts.append(w, button("낮잠", "plain", () => openSheet(napSheet)));
    }
    const text = el("p", "", msg), last = v.log.at(-1);
    text.setAttribute("aria-live", "polite");
    const h = room.seat === null ? null : me();
    const box = el("section", `dock${mine() ? " mine" : ""}`,
      h && el("div", "line", stock(h), el("strong", "", `${h.points}점`)),
      el("div", "say", text, last && !mode && el("small", "", said(last))), acts.childElementCount > 0 && acts);
    if (h) box.dataset.seat = room.seat;
    return box;
  }
  function draw() {
    const s = v.shows[v.season], h = room.seat === null ? null : me();
    const sky = press("sky", () => openSheet(seasonSheet),
      el("b", "", v.over ? "한 해 끝" : `${SEASONS[v.season]} ${v.day + 1}/${v.days}`),
      el("span", "", `${s.name} `, el("small", "", h ? `나 ${h.show} · 1등 하트 ${s.prizes[0]}` : `1등 하트 ${s.prizes[0]}`)),
      v.weather && art(weather(v.weather.id), "w"));
    const left = el("div", "left", others(), !v.over && plates(), !v.over && market(v.park, "공원", "꾹 눌러 내 언덕으로 끌어와요"),
      !v.over && v.toyshop.length > 0 && market(v.toyshop, "놀이기구", "산책길에 세워요"));
    const right = el("div", "right", v.over && result(), h && el("section", "hill", el("h4", "", "내 언덕", el("small", "", "왼쪽에서 오른쪽으로 산책해요")), yard(room.seat),
      el("div", "wishes", ...h.wishes.map((w) => el("p", "", el("b", "", w.name), ` ${w.text} `, el("em", "", `지금 ${w.points}점`))))));
    const scroll = board.querySelector(".market .row")?.scrollLeft ?? 0;
    board.className = `board season${v.season}`;
    board.dataset.mode = !mine() ? "" : mode ? (mode.kind === "walk" && mode.at == null ? "start" : mode.kind) : "free";
    board.replaceChildren(sky, el("div", "cols", left, right), dock());
    const row = board.querySelector(".market .row");
    if (row) row.scrollLeft = scroll;
  }

  /* 끌어다 놓기: 끄는 동안 손 닿는 아래쪽에 내 언덕을 작게 띄운다 */
  function grab(node) {
    if (!mine()) return null;
    const key = node.dataset.drag;
    mode = null;
    if (key.startsWith("plate")) {
      const spot = el("div", "bowl", "여기에 놓으면 모두 내 간식");
      return { tray: el("div", "tray", spot), slots: [spot], drop: (_, from) => { landed = { key, at: from }; send({ type: "gather", plate: +key.slice(5) }); } };
    }
    const path = el("div", "lane"), slots = [];
    const slot = () => { const s = el("i", "slot"); slots.push(s); return s; };
    path.append(slot());
    me().yard.forEach((d) => path.append(art(v.cards[d.id].toy ? toy(d.id) : face(v.cards[d.id].look, !d.awake), d.awake ? "mate" : "mate off"), slot()));
    return {
      tray: el("div", "tray", el("b", "", "내 언덕", el("small", "", "산책은 왼쪽부터 시작해요")), path), slots,
      drop: (i, from) => { landed = { key, at: from }; send({ type: v.cards[key].toy ? "build" : "adopt", card: key, at: i }); },
    };
  }
  const drag = createDrag({ root: board, layer: air, grab });

  /* 무대 */
  const home = (s) => board.querySelector(`[data-seat="${s}"]`);
  function gains(step) {
    const kids = [];
    const hearts = step.hearts + (step.bonus ?? 0);
    if (hearts) kids.push(el("span", "", art(HEART), `+${hearts}`));
    step.treats.forEach((n, i) => { if (n) kids.push(el("span", "", art(TREAT[i]), n > 0 ? `+${n}` : n)); });
    if (step.coupon) kids.push(el("span", "", art(COUPON), "+1"));
    if (step.wake != null) kids.push(el("span", "", "멍! 일어나"));
    if (step.share) kids.push(el("span", "", "모두 +1"));
    return el("div", "gain", ...kids);
  }
  // 개들이 언덕을 차례로 지나가며 묘기를 부린다. yard는 산책하기 전의 줄이다.
  function parade(e, yardBefore, cards) {
    const each = Math.min(420, 3200 / e.steps.length), hop = e.seat === room.seat ? 0.5 + power : 1;
    const path = el("div", "path"), total = el("div", "total", art(HEART), el("b", "", "0"));
    stage.className = `stage walk season${v.season}`;
    stage.replaceChildren(el("div", "scene", el("p", "", `${nameOf(e.seat)}의 산책`), path, total));
    stage.hidden = false;
    sfx("whoosh");
    let sum = 0;
    e.steps.forEach((step, k) => {
      const card = cards[yardBefore[step.at]?.id];
      if (!card) return;
      const pup = el("div", "pup", gains(step), portrait(card));
      pup.style.left = `${((k + 0.5) / e.steps.length) * 100}%`;
      pup.style.setProperty("--size", `${Math.min(72, 300 / e.steps.length + 14)}px`);
      path.append(pup);
      const body = pup.querySelector(".pic"), gain = pup.querySelector(".gain");
      gain.style.opacity = 0;
      pup.animate([{ transform: "translateX(-60px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, delay: k * 40, fill: "backwards", easing: "ease-out" });
      later(450 + k * each, () => {
        body.animate([{ transform: "none" }, { transform: `translateY(${-34 * hop}px) rotate(${k % 2 ? 12 : -12}deg)` }, { transform: "none" }], { duration: Math.min(380, each + 80), easing: "ease-in-out" });
        gain.animate([{ transform: "translateY(12px) scale(.6)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 200, fill: "forwards" });
        sum += step.hearts + (step.bonus ?? 0);
        total.lastChild.textContent = sum;
        if (step.hearts) pop(total);
        sfx(card.toy ? "slam" : step.hearts ? "pick" : "tap", 0.3 + k / 12);
        if (step.bonus) { burst(pup, { colors: ["#ff7d87", "#ffd98a", "#fff"] }); sfx("good"); shake(path, 0.3); }
      });
    });
    return 900 + each * e.steps.length;
  }
  function night(e) {
    stage.className = "stage night";
    stage.replaceChildren(el("div", "scene", el("i", "moon"), el("p", "", `${nameOf(e.seat)}의 언덕, 낮잠 시간`), el("b", "zzz", "Z z z"), gains(e)));
    stage.hidden = false;
    sfx("flip");
    later(900, () => { sfx("good"); burst(stage.querySelector(".moon")); });
    return 1300;
  }
  function contest(e) {
    const top = Math.max(1, ...e.scores), info = v.shows[e.season];
    const rows = e.scores.map((n, s) => {
      const fill = el("i", "fill"), num = el("b", "", "0"), prize = el("span", "prize");
      return { n, s, fill, num, prize, node: el("div", "entry", el("span", "who", nameOf(s)), el("div", "track", fill), num, prize) };
    });
    stage.className = "stage contest";
    stage.replaceChildren(el("div", "scene", el("p", "", `${SEASONS[e.season]} 도그쇼`), el("h3", "", info.name), ...rows.map((r) => r.node)));
    stage.hidden = false;
    sfx("drum", 0.9);
    rows.forEach((r) => {
      r.fill.animate([{ width: "0%" }, { width: `${(r.n / top) * 100}%` }], { duration: 1300, delay: 250, fill: "both", easing: "ease-in-out" });
      for (let k = 1; k <= 8; k++) later(250 + k * 160, () => (r.num.textContent = Math.round((r.n * k) / 8)));
      later(1750, () => {
        if (!e.prizes[r.s]) return;
        r.prize.append(art(HEART), `+${e.prizes[r.s]}`);
        pop(r.prize);
        if (e.prizes[r.s] === Math.max(...e.prizes)) { r.node.classList.add("best"); burst(r.prize); }
      });
    });
    later(1750, () => { sfx("good"); buzz(40); });
  }
  // 계절이 바뀌는 순간. 모두에게 똑같이 중요한 소식이라 크게 보여 준다.
  function turnSeason(view) {
    const bits = Array.from({ length: 18 }, (_, i) => {
      const b = el("i", "bit");
      b.style.cssText = `left:${(i * 37) % 100}%;animation-delay:${(i % 6) * 0.09}s;scale:${0.7 + (i % 4) * 0.2}`;
      return b;
    });
    stage.className = `stage newSeason season${view.season}`;
    stage.replaceChildren(el("div", "scene", ...bits, el("h3", "", `${SEASONS[view.season]}이 왔어요`), el("p", "", `모두 깨어났어요. 산책 줄 ${view.leash}마리`),
      el("p", "", `이번 도그쇼는 ${view.shows[view.season].name}`), view.weather && el("p", "sun", art(weather(view.weather.id)), view.weather.name)));
    sfx("good");
  }
  // 새 친구를 맞는 기쁨은 데려온 사람에게만 크게 보여 준다.
  function welcome(c, node) {
    const box = el("div", `welcome ${c.group}`, el("small", "", "새 친구가 왔어요!"), portrait(c), el("b", "", c.name), el("p", "", c.fact));
    air.append(box);
    sfx("good");
    buzz([15, 50, 15]);
    burst(box, { colors: ["#ff7d87", "#ffd98a", "#fff6df"], count: 22, spread: 190 });
    later(1500, () => { box.remove(); if (node.isConnected) pop(node, 1.1); });
  }
  // 내가 쓸어 넘겨 화면 밖에 있는 자리로는 화면 가장자리까지만 날아간다
  const inside = (r) => {
    if (!r) return r;
    const top = Math.min(innerHeight - 30, Math.max(8, r.top)), left = Math.min(innerWidth - 30, Math.max(0, r.left));
    return { left, top, width: r.width, height: r.height };
  };

  // 판을 다시 그린 뒤의 짧은 움직임
  function settle(e, old) {
    const to = home(e.seat);
    if (e.type === "gather") {
      let i = 0;
      const from = landed?.key === `plate${e.plate}` ? landed.at : old.plates[e.plate];
      const small = (r) => r && { left: r.left + r.width / 2 - 16, top: r.top + r.height / 2 - 16, width: 32, height: 32 };
      e.treats.forEach((n, k) => {
        for (let j = 0; j < n; j++, i++) {
          const goal = to?.querySelector(`[data-treat="${k}"]`);
          fly(art(TREAT[k], "flying"), small(from), inside(at(goal)), { delay: i * 70, arc: 60, ms: 420, scope: board }).then(() => { sfx("coin"); if (goal?.isConnected) pop(goal); });
        }
      });
    } else if (e.type === "adopt" || e.type === "build") {
      const own = e.seat === room.seat, goal = own ? board.querySelector(`.yard [data-dog="${e.card}"]`) : to?.querySelectorAll(".mini i")[e.at];
      const from = old.dogs.get(e.card);
      const begin = landed?.key === e.card ? landed.at : from?.at, arrive = own ? at(goal) : inside(at(goal));
      if (begin && goal) fly(own ? goal : from.node, begin, arrive, { ms: landed?.key === e.card ? 260 : 620, arc: own ? 50 : 90, lift: own ? 1.15 : 1.5, hide: goal, scope: board })
        .then(() => {
          sfx("place");
          if (dead || !goal.isConnected) return;
          pop(goal, 1.12);
          if (own && e.type === "adopt") welcome(v.cards[e.card], goal);
          else if (own) burst(goal, { colors: ["#ffd98a", "#fff6df"], count: 10 });
        });
      sfx("whoosh");
    } else if (e.type === "join" && to) {
      const g = gains(e.steps[0]);
      g.classList.add("joined");
      const r = at(to), y = Math.min(innerHeight - 60, Math.max(60, r.top));
      g.style.cssText = `left:${r.left + 20}px;top:${y}px`;
      root.append(g);
      later(1300, () => g.remove());
      sfx("pick");
    }
  }

  return {
    update(view, info) {
      const before = v;
      const fresh = seen < 0 ? [] : view.log.filter((e) => e.n > seen);
      seen = view.log.at(-1)?.n ?? 0;
      if (!before && !view.log.length) seen = 0;
      const show = before && !calm() && !document.hidden;
      const old = { plates: [], dogs: new Map() };
      if (show) {
        board.querySelectorAll("[data-plate]").forEach((n) => (old.plates[n.dataset.plate] = at(n)));
        board.querySelectorAll(".market [data-dog]").forEach((n) => old.dogs.set(n.dataset.dog, { at: at(n), node: n.querySelector(".pic").cloneNode(true) }));
      }
      drag.cancel();
      room = info;
      if (before && (view.turn !== before.turn || view.day !== before.day || view.season !== before.season || fresh.some((e) => e.type !== "join"))) mode = null;
      const small = () => { if (show) fresh.filter((e) => !["walk", "nap", "show"].includes(e.type)).forEach((e) => settle(e, old)); };
      let settled = false;
      const finish = () => {
        busy = false;
        stage.hidden = true;
        stage.replaceChildren();
        v = view;
        draw();
        drawSheet();
        if (!settled) small();
        landed = null;
        if (show && room.seat !== null && !v.over) v.homes[room.seat].wishes.forEach((w, i) => {  // 비밀 소원이 가까워진 것은 나만 안다
          const line = board.querySelectorAll(".wishes p")[i];
          if (w.points > before.homes[room.seat].wishes[i].points) later(700, () => { if (line.isConnected) { line.classList.add("closer"); burst(line, { colors: ["#ffe08a"], count: 8, spread: 60, size: 6 }); } });
        });
      };
      const acts = show ? fresh.filter((e) => ["walk", "nap", "show"].includes(e.type)) : [];
      if (!acts.length) { finish(); return !show || !fresh.length ? 0 : fresh.some((e) => e.type === "adopt" && e.seat === room.seat) ? 2100 : 800; }
      busy = true;
      closeSheet();
      let t = 0;
      if (acts[0].type === "show") {  // 방금 한 일을 먼저 보여 주고 도그쇼를 연다
        v = view;
        draw();
        small();
        settled = true;
        t = fresh.some((e) => e.type === "adopt" && e.seat === room.seat) ? 2200 : 900;
      } else draw();
      const cards = { ...before.cards, ...view.cards };
      for (const e of acts) {
        const from = t;
        const length = e.type === "show" ? (e.season < 3 ? 5000 : 3400) : e.type === "nap" ? 1300 : 900 + Math.min(420 * e.steps.length, 3200);
        later(from, () => (e.type === "show" ? contest(e) : e.type === "nap" ? night(e) : parade(e, before.homes[e.seat].yard, cards)));
        if (e.type === "show" && e.season < 3) later(from + 3400, () => turnSeason(view));
        t += length;
      }
      later(t, finish);
      return t + 30;
    },
    destroy() { dead = true; drag.destroy(); timers.forEach(clearTimeout); removeEventListener("keydown", onKey); },
  };
}
