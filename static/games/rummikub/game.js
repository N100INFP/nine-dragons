import { el, button } from "/static/ui.js";
import { shake, pop, burst, sfx, buzz, calm } from "/static/fx.js";
import { arrange, settle, color, number, isJoker } from "./sets.js";

export const width = 1100;
export const rules = `<ul>
  <li>네 가지 색의 1~13이 두 벌씩, 거기에 조커 2개. 모두 106개예요. 14개씩 갖고 시작해서 <b>손을 먼저 비우면</b> 이겨요.</li>
  <li>묶음은 두 가지예요. <b>같은 색으로 이어지는 숫자</b> 3개 이상, 또는 <b>색이 모두 다른 같은 숫자</b> 3~4개. 13 다음에 1은 안 돼요.</li>
  <li><b>첫 등록:</b> 처음에는 내 타일만으로 만든 묶음의 합이 <b>30점 이상</b>이어야 해요. 그 차례에는 바닥의 타일을 건드릴 수 없어요.</li>
  <li>그다음 차례부터는 바닥의 묶음에 붙이거나, 쪼개고 옮겨서 다시 짤 수 있어요. 마칠 때 모든 묶음이 맞아야 하고, 내 타일을 하나 이상 내야 해요.</li>
  <li><b>조커</b>는 아무 타일이나 될 수 있어요. 바닥의 조커는 그 자리를 채울 타일이 있거나, 조커 없이도 묶음이 될 때 빼낼 수 있어요. 빼낸 조커는 그 차례에 바로 써야 해요.</li>
  <li>낼 수 없거나 내기 싫으면 타일 하나를 뽑고 차례를 마쳐요.</li>
  <li>한 차례는 <b>1분</b>이에요. 시간이 다 되면 맞춰 둔 것은 자동으로 나가고, 덜 맞췄으면 되돌린 뒤 벌로 <b>3개</b>를 가져와요. 대기실에서 바꿀 수 있어요.</li>
  <li>더미가 비고 아무도 못 내면 남은 숫자의 합이 가장 작은 사람이 이겨요. 손에 남은 조커는 30점이에요.</li>
  <li><b>다루는 법:</b> 타일을 끌어서 옮기거나, 눌러서 고른 뒤 놓을 곳을 눌러요. 여러 개를 골라 한 번에 옮길 수 있어요.</li>
</ul>`;

const COLORS = ["빨강", "파랑", "초록", "검정"], SHAPES = ["●", "▲", "■", "◆"];
const SVG = "http://www.w3.org/2000/svg";
const label = (t) => (isJoker(t) ? "조커" : `${COLORS[color(t)]} ${number(t)}`);

function goblin() {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("viewBox", "0 0 24 26");
  svg.setAttribute("aria-hidden", "true");
  for (const [d, fill] of [
    ["M7 7L5 1l6 4zM17 7l2-6-6 4z", "#e0a52e"],
    ["M12 4c6 0 9 4 9 9 0 6-4 11-9 11s-9-5-9-11c0-5 3-9 9-9z", "#7a4bb5"],
    ["M6.500 11.500a2.300 2.300 0 104.600 0 2.300 2.300 0 10-4.600 0zM12.900 11.500a2.300 2.300 0 104.600 0 2.300 2.300 0 10-4.600 0z", "#fff"],
    ["M8 11.700a1.100 1.100 0 102.200 0 1.100 1.100 0 10-2.200 0zM13.800 11.700a1.100 1.100 0 102.200 0 1.100 1.100 0 10-2.200 0z", "#241238"],
    ["M6.500 16.500q5.500 2.500 11 0-1.500 5-5.500 5t-5.500-5z", "#fff"],
  ]) {
    const p = document.createElementNS(SVG, "path");
    p.setAttribute("d", d);
    p.setAttribute("fill", fill);
    svg.append(p);
  }
  return svg;
}
function tile(t, tag = "span") {
  const e = el(tag, `tile ${isJoker(t) ? "joker" : `c${color(t)}`}`, ...(isJoker(t) ? [goblin()] : [el("b", "", number(t)), el("i", "", SHAPES[color(t)])]));
  if (tag === "button") e.type = "button";
  else e.setAttribute("role", "img");
  e.setAttribute("aria-label", label(t));
  e.dataset.id = t;
  return e;
}
const middle = (r) => [r.left + r.width / 2, r.top + r.height / 2];
let sortBy = "color";  // 다음 판에도 이어 쓴다

export function mount(root, api) {
  const seats = el("ul", "seats"), status = el("p", "status"), clockBar = el("div", "clock", el("i"));
  const table = el("section", "table"), dock = el("section", "dock");
  seats.setAttribute("aria-label", "참가자");
  table.setAttribute("aria-label", "바닥");
  status.setAttribute("aria-live", "polite");
  root.append(seats, el("div", "line", status, clockBar), table, dock);

  let game = null, room = null;
  let draft = [];             // 내가 맞추고 있는 바닥. 내 차례가 아니면 서버의 바닥 그대로
  let picked = new Set();     // 눌러서 고른 타일
  let fresh = new Set();      // 방금 뽑은 타일
  let busy = false, fishing = false, from = null;  // from: 뽑기로 고른 뒤집힌 타일의 자리
  let clock = null, asked = "", lastTick = 0;
  let drag = null;

  const mine = () => !game.over && game.turn === room.seat;
  const inHand = (t) => game.hand.includes(t);
  const placed = () => draft.flat().filter(inHand);
  const rack = () => {
    const down = new Set(draft.flat()), key = sortBy === "color"
      ? (t) => (isJoker(t) ? 999 : color(t) * 20 + number(t)) : (t) => (isJoker(t) ? 999 : number(t) * 10 + color(t));
    return game.hand.filter((t) => !down.has(t)).sort((a, b) => key(a) - key(b) || a - b);
  };
  const same = (a, b) => a.length === b.length && a.every((t) => b.includes(t));
  const dirty = () => mine() && (placed().length > 0 || draft.length !== game.table.length || !game.table.every((s) => draft.some((d) => same(s, d))));
  const opened = () => room.seat !== null && game.opened[room.seat];
  const points = () => draft.filter((s) => s.every(inHand)).reduce((sum, s) => sum + (arrange(s)?.points ?? 0), 0);
  const nameOf = (i) => (i === room.seat ? "나" : room.players[i].name);

  // 낼 수 없는 까닭. 낼 수 있으면 빈 글
  function problem() {
    if (!draft.every(arrange)) return "빨간 묶음을 맞춰 주세요.";
    if (!placed().length) return "내 타일을 하나 이상 내야 해요.";
    if (!opened() && points() < 30) return `첫 등록 ${points()}점. 30점부터 낼 수 있어요.`;
    return "";
  }

  /* 타일 옮기기 */
  function move(tiles, target) {
    // 첫 등록 전에는 바닥에 있던 것을 건드리지 않는다
    const locked = !opened() && (tiles.some((t) => !inHand(t)) || (Array.isArray(target) && !target.every(inHand)));
    if (locked) { api.toast("첫 등록은 내 타일만으로 해요."); sfx("bad"); return false; }
    if (target === "rack") tiles = tiles.filter(inHand);
    if (!tiles.length) return false;
    const next = [];
    for (const s of draft) {
      const rest = s.filter((t) => !tiles.includes(t));
      if (s === target) next.push(...settle([...rest, ...tiles]));
      else next.push(...(rest.length === s.length ? [s] : settle(rest)));
    }
    if (target === "new") next.push(...settle(tiles));
    draft = next;
    picked.clear();
    fishing = false;
    const good = target !== "rack" && draft.some((s) => tiles.every((t) => s.includes(t)) && arrange(s));
    sfx(target === "rack" ? "card" : "place", good ? .7 : .2);
    if (good) buzz(12);
    return true;
  }
  const targetAt = (node) => {
    const set = node?.closest?.(".set");
    if (set && root.contains(set)) return set.classList.contains("new") ? "new" : draft[set.dataset.i];
    if (node?.closest?.(".rack") && root.contains(node)) return "rack";
    return table.contains(node) ? "new" : null;
  };
  function tap(node) {
    if (!mine() || busy) return;
    const held = node.closest(".tile"), t = held && Number(held.dataset.id), target = targetAt(node);
    const elsewhere = Array.isArray(target) ? !target.some((x) => picked.has(x)) : target === "new" || (target === "rack" && !held);
    if (picked.size && elsewhere && target) { glide(() => move([...picked], target)); return; }
    if (!held) return;
    if (!inHand(t) && !opened()) { api.toast("첫 등록을 마치면 바닥의 타일도 옮길 수 있어요."); return; }
    if (!picked.delete(t)) picked.add(t);
    sfx("pick");
    draw();
  }

  root.addEventListener("pointerdown", (e) => {
    if (drag || e.button || !game || !mine() || busy) return;
    const node = e.target;
    if (!table.contains(node) && !node.closest(".rack")) return;
    drag = { id: e.pointerId, node, x: e.clientX, y: e.clientY, on: false };
  });
  function lift() {
    const held = drag.node.closest(".tile"), t = held && Number(held.dataset.id);
    if (!held || (!inHand(t) && !opened())) { drag = null; return; }
    if (!picked.has(t)) picked = new Set([t]);
    drag.on = true;
    drag.tiles = [...picked];
    drag.ghost = el("div", "ghost", ...drag.tiles.map((x) => tile(x)));
    drag.ghost.style.setProperty("--w", `${Math.max(34, held.offsetWidth)}px`);
    root.append(drag.ghost);
    for (const x of drag.tiles) root.querySelector(`.table .tile[data-id="${x}"], .rack .tile[data-id="${x}"]`)?.classList.add("gone");
    table.classList.add("open");
    sfx("pick");
    scrolling();
  }
  // 끄는 손가락이 화면 끝에 가면 바닥을 천천히 넘긴다.
  function scrolling() {
    if (!drag?.on) return;
    const bottom = dock.getBoundingClientRect().top;
    if (drag.py < 70) scrollBy(0, -7);
    else if (drag.py > bottom - 40 && drag.py < bottom) scrollBy(0, 7);
    requestAnimationFrame(scrolling);
  }
  function onMove(e) {
    if (e.pointerId !== drag?.id) return;
    drag.py = e.clientY;
    if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) lift();
    if (!drag?.on) return;
    // 손가락에 가리지 않게 조금 위에 띄운다
    const up = e.pointerType === "touch" ? 34 : 0;
    drag.ghost.style.transform = `translate(${e.clientX}px,${e.clientY - up}px) translate(-50%,-50%)`;
    drag.over = document.elementFromPoint(e.clientX, e.clientY - up);
    const set = drag.over?.closest?.(".set");
    root.querySelectorAll(".aim").forEach((x) => x.classList.toggle("aim", x === set));
    if (set && root.contains(set)) set.classList.add("aim");
  }
  function onUp(e) {
    if (e.pointerId !== drag?.id) return;
    const d = drag;
    drag = null;
    if (!d.on) {
      if (e.type === "pointerup") tap(d.node);
      return;
    }
    const tiles = [...d.ghost.children].map((c) => c.getBoundingClientRect());
    d.ghost.remove();
    table.classList.remove("open");
    picked.clear();
    const target = e.type === "pointerup" ? targetAt(d.over) : null, moved = target && mine() && !busy;
    glide(() => moved && move(d.tiles, target), new Map(d.tiles.map((t, i) => [t, tiles[i]])));
  }
  addEventListener("pointermove", onMove);
  addEventListener("pointerup", onUp);
  addEventListener("pointercancel", onUp);
  // 자판으로 누른 것만 여기서 받는다. 손가락과 마우스는 위에서 처리했다.
  root.addEventListener("click", (e) => { if (e.detail === 0 && e.target.closest(".tile, .set")) tap(e.target); });

  /* 그리기 */
  const shownRects = () => new Map([...root.querySelectorAll(".table .tile, .rack .tile")].map((e) => [Number(e.dataset.id), e.getBoundingClientRect()]));
  // 바꾸고 다시 그린 뒤, 타일이 있던 자리에서 새 자리로 미끄러지게 한다. 걸린 시간을 돌려준다.
  function glide(change, starts = new Map(), { ms = 200, gap = 0, high = 0 } = {}) {
    const old = shownRects();
    change();
    draw();
    if (calm()) return 0;
    let late = 0;
    for (const e of root.querySelectorAll(".table .tile, .rack .tile")) {
      const t = Number(e.dataset.id), start = starts.get(t), a = start ?? old.get(t);
      if (!a?.width) continue;
      const b = e.getBoundingClientRect(), [ax, ay] = middle(a), [bx, by] = middle(b);
      if (Math.hypot(ax - bx, ay - by) < 2) continue;
      const delay = start ? late : 0, k = a.width / b.width;
      if (start) late += gap;
      const jump = start ? high : 0;
      e.style.zIndex = 5;
      e.animate([
        { transform: `translate(${ax - bx}px,${ay - by}px) scale(${k})` },
        { transform: `translate(${(ax - bx) * .4}px,${(ay - by) * .4 - jump}px) scale(${1 + (k - 1) * .4 + (jump ? .2 : 0)})`, offset: .6 },
        { transform: "none" },
      ], { duration: ms, delay, easing: "cubic-bezier(.3,.7,.3,1)", fill: "backwards" }).finished.catch(() => {}).then(() => (e.style.zIndex = ""));
    }
    return ms + Math.max(0, late - gap);
  }

  function draw() {
    drawSeats();
    drawTable();
    drawDock();
    drawStatus();
  }
  function drawSeats() {
    seats.replaceChildren(...room.players.map((p, i) => el("li", game.turn === i ? "turn" : "",
      el("b", "", p.name),
      el("small", "", [i === room.seat ? "나" : p.bot ? `${p.bot}단계` : "", game.opened[i] ? "" : "등록 전"].filter(Boolean).join(" · ") || "등록 완료"),
      el("span", game.counts[i] <= 3 ? "left few" : "left", String(game.counts[i])))));
  }
  function drawTable() {
    const active = mine() && !busy, choosing = active && picked.size > 0;
    table.classList.toggle("active", active);
    table.classList.toggle("roomy", draft.flat().length <= 40);
    const last = game.last?.type === "play" && !dirty() ? new Set(game.last.tiles) : new Set();
    const sets = draft.map((s, i) => {
      const fits = choosing && !s.some((t) => picked.has(t)) && (opened() || s.every(inHand)) && settle([...s, ...picked]).every(arrange);
      const box = el("div", ["set", !arrange(s) && "bad", fits && "fits"].filter(Boolean).join(" "), ...s.map((t) => {
        const e = tile(t, active ? "button" : "span");
        e.classList.toggle("own", mine() && inHand(t));
        e.classList.toggle("picked", picked.has(t));
        e.classList.toggle("last", last.has(t));
        return e;
      }));
      box.dataset.i = i;
      return box;
    });
    if (active) sets.push(el("div", choosing ? "set new fits" : "set new", choosing ? "여기에 새 묶음" : "끌어다 놓는 곳"));
    else if (!sets.length) sets.push(el("p", "empty", "아직 바닥에 아무것도 없어요."));
    table.replaceChildren(...sets);
  }
  function drawDock() {
    dock.replaceChildren();
    if (game.over) { dock.append(results()); return; }
    if (room.seat === null) return;
    const tiles = rack(), many = tiles.length;
    const shelf = el("div", "rack", ...tiles.map((t) => {
      const e = tile(t, mine() && !busy ? "button" : "span");
      e.classList.toggle("picked", picked.has(t));
      e.classList.toggle("fresh", fresh.has(t));
      return e;
    }));
    shelf.style.setProperty("--n", many <= 16 ? 8 : many <= 30 ? 10 : 13);
    shelf.setAttribute("aria-label", "내 타일");
    const sort = (key, text) => {
      const b = button(text, sortBy === key ? "plain small on" : "plain small", () => { sfx("card"); glide(() => (sortBy = key), new Map(), { ms: 320 }); });
      b.setAttribute("aria-pressed", sortBy === key);
      return b;
    };
    const tools = el("div", "tools", sort("color", "색깔순"), sort("number", "숫자순"));
    if (mine()) {
      if (dirty()) {
        const go = button(placed().length ? `${placed().length}개 내기` : "내기", "primary", submit);
        go.disabled = busy || !!problem();
        const undo = button("되돌리기", "plain", () => { sfx("whoosh"); glide(reset, new Map(), { ms: 300 }); });
        undo.disabled = busy;
        tools.append(undo, go);
      } else {
        const go = button(game.pool ? "타일 뽑기" : "이번엔 쉬기", "primary", () => {
          if (!game.pool) { act({ type: "draw" }); return; }
          fishing = !fishing;
          sfx("dice");
          draw();
        });
        go.disabled = busy;
        if (fishing) { go.textContent = "안 뽑을래요"; go.className = "plain"; }
        tools.append(go);
      }
    }
    if (fishing && mine()) dock.append(pond());
    dock.append(shelf, tools);
  }
  // 엎어 놓은 더미에서 마음에 드는 하나를 집는다.
  function pond() {
    const box = el("div", "pond", el("p", "", "하나를 골라 집으세요."));
    for (let i = 0; i < Math.min(7, game.pool); i++) {
      const b = button("", "tile back", async () => {
        if (busy) return;
        from = b.getBoundingClientRect();
        b.classList.add("grab");
        sfx("whoosh");
        if (!(await act({ type: "draw" }, false))) from = null;
      });
      b.setAttribute("aria-label", `${i + 1}번째 타일`);
      b.style.setProperty("--tilt", `${((i * 37) % 11) - 5}deg`);
      box.append(b);
    }
    return box;
  }
  function drawStatus() {
    let text;
    if (game.over) {
      const won = room.winners.map(nameOf).join(", ");
      text = game.reason === "out" ? `루미! ${room.winners.includes(room.seat) ? "" : `${won} 승리! `}손을 모두 비웠어요.` : `더미가 비고 아무도 못 냈어요. 남은 점수가 가장 작은 ${won} 승리!`;
    } else if (mine()) {
      text = dirty() ? problem() || "다 맞았어요. 내기를 눌러 주세요."
        : opened() ? "내 차례예요. 타일을 내거나 하나 뽑아요." : "내 차례예요. 내 타일로 30점 이상을 만들어 등록해요.";
    } else text = `${story()}${nameOf(game.turn)} 차례예요.`;
    status.textContent = text;
    if (!game.over) status.append(el("small", "", `더미 ${game.pool}개`));
  }
  function story() {
    const l = game.last;
    if (!l) return "";
    const who = nameOf(l.seat);
    if (l.type === "play") return `${who}: ${l.tiles.length}개 냈어요${l.opening ? " (첫 등록)" : l.mixed ? " (바닥을 다시 짰어요)" : ""}. `;
    if (l.type === "pass") return `${who}: 쉬었어요. `;
    return `${who}: ${l.late ? "시간이 다 되어 " : ""}${l.n}개 뽑았어요. `;
  }
  function results() {
    const order = room.players.map((_, i) => i).sort((a, b) => game.scores[b] - game.scores[a]);
    return el("ol", "results", ...order.map((i) => el("li", room.winners.includes(i) ? "won" : "",
      el("b", "", room.players[i].name), el("strong", "", `${game.scores[i] > 0 ? "+" : ""}${game.scores[i]}점`),
      el("div", "", ...[...game.hands[i]].sort((a, b) => a - b).map((t) => tile(t))))));
  }

  /* 행동 */
  function reset() {
    draft = game.table.map((s) => [...s]);
    picked.clear();
    fishing = false;
  }
  async function act(action, redraw = true) {
    if (busy) return false;
    busy = true;
    if (redraw) draw();
    const ok = await api.act(action);
    if (!ok) { busy = false; draw(); }
    return ok;
  }
  const submit = () => act({ type: "play", table: draft });

  /* 제한 시간: 차례인 사람의 화면이 알리고, 조용하면 다른 화면이 대신 알린다 */
  const ticking = setInterval(tick, 200);
  async function tick() {
    if (!clock) { clockBar.hidden = true; return; }
    const rest = clock.left - (performance.now() - clock.at) / 1000, sec = Math.ceil(rest);
    clockBar.hidden = false;
    clockBar.firstChild.style.width = `${Math.max(0, Math.min(1, rest / clock.total)) * 100}%`;
    clockBar.classList.toggle("hurry", rest <= 10);
    clockBar.setAttribute("aria-label", `남은 시간 ${Math.max(0, sec)}초`);
    if (mine() && sec <= 10 && sec > 0 && sec !== lastTick) { lastTick = sec; sfx("tick", 1 - sec / 12); }
    const key = `${clock.at}`;
    if (room.seat === null || busy || asked === key || rest > (mine() ? 0 : -3)) return;
    asked = key;
    const no = game.no, messy = dirty();
    if (mine() && drag?.on) { drag.ghost.remove(); drag = null; table.classList.remove("open"); }
    if (mine() && messy && !problem() && (await submit())) return;
    if (game.no === no) api.act({ type: "timeout", no, messy: messy && mine() });
  }

  return {
    update(view, nextRoom) {
      const before = game, last = view.last;
      const news = before && last && last.no !== before.no ? last : null;
      const still = before && before.no === view.no && before.over === view.over;
      const ended = before && !before.over && view.over;
      const chip = (i) => seats.children[i].querySelector(".left").getBoundingClientRect();
      const starts = new Map(), mineNews = news && news.seat === nextRoom.seat;
      if (news?.type === "play" && !mineNews) for (const t of news.tiles) starts.set(t, chip(news.seat));
      const pond = from ?? dock.querySelector(".tools .primary")?.getBoundingClientRect() ?? status.getBoundingClientRect();
      if (news?.drawn) for (const t of news.drawn) starts.set(t, pond);
      from = null;

      busy = false;
      clock = view.left === null ? null : { left: view.left, at: performance.now(), total: nextRoom.options.clock || 60 };
      if (still) {  // 누가 드나들었을 뿐이면 맞추던 것을 그대로 둔다
        game = view;
        room = nextRoom;
        if (!drag?.on) draw();
        return 0;
      }
      if (drag?.on) { drag.ghost.remove(); table.classList.remove("open"); }
      drag = null;
      lastTick = 0;
      const change = () => {
        game = view;
        room = nextRoom;
        fresh = new Set(mineNews ? news.drawn ?? [] : []);
        reset();
      };
      if (!before) { change(); draw(); return 0; }

      const time = glide(change, starts, news?.type === "play" ? { ms: 560, gap: 90, high: 40 } : { ms: 480, gap: 140, high: 50 });
      let hold = 0;
      if (news?.type === "play") {
        const nodes = news.tiles.map((t) => table.querySelector(`[data-id="${t}"]`)).filter(Boolean), power = Math.min(1, news.tiles.length / 7);
        const land = mineNews ? 0 : 430;
        nodes.forEach((n, i) => setTimeout(() => {
          sfx("place", .3 + power * .6);
          if (mineNews) pop(n, 1.25);
          if (isJoker(Number(n.dataset.id))) burst(n, { colors: ["#7a4bb5", "#e0a52e", "#fdf7e8"] });
        }, land + i * 90));
        if (news.tiles.length >= 4) setTimeout(() => { sfx("slam", power); shake(table, power * .6); buzz(40); }, land + nodes.length * 90);
        hold = (mineNews ? 0 : time) + nodes.length * (mineNews ? 90 : 0) + 250;
      } else if (news) {
        sfx(news.type === "pass" ? "tap" : "card");
        if (news.late) sfx("bad");
        if (news.type === "draw" && !mineNews) { pop(seats.children[news.seat].querySelector(".left")); }
        hold = mineNews ? time + 100 : 250;
      }
      if (!view.over && view.turn === nextRoom.seat && before.turn !== view.turn) setTimeout(() => { sfx("turn"); buzz(20); }, hold);
      return Math.min(hold + (ended ? 900 : 0), 2200);
    },
    destroy() {
      clearInterval(ticking);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
    },
  };
}
