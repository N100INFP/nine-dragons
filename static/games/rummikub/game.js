import { el, button } from "/static/ui.js";
import { shake, pop, burst, wave, sfx, buzz, calm } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import { arrange, settle, color, number, isJoker } from "./sets.js";

export const width = 1100;
export const rules = `<ul>
  <li>네 가지 색의 1~13이 두 벌씩, 거기에 조커 2개. 모두 106개예요. 14개씩 갖고 시작해서 <b>손을 먼저 비우면</b> 이겨요.</li>
  <li>묶음은 두 가지예요. <b>같은 색으로 이어지는 숫자</b> 3개 이상, 또는 <b>색이 모두 다른 같은 숫자</b> 3~4개. 13 다음에 1은 안 돼요.</li>
  <li><b>첫 등록:</b> 처음에는 내 타일만으로 만든 묶음의 합이 <b>30점 이상</b>이어야 해요. 그 차례에는 바닥의 타일을 건드릴 수 없어요.</li>
  <li>그다음 차례부터는 바닥의 묶음에 붙이거나, 쪼개고 옮겨서 다시 짤 수 있어요. 마칠 때 모든 묶음이 맞아야 하고, 내 타일을 하나 이상 내야 해요.</li>
  <li><b>조커</b>는 아무 타일이나 될 수 있어요. 바닥의 조커는 그 자리를 채울 타일이 있거나, 조커 없이도 묶음이 될 때 빼낼 수 있어요. 빼낸 조커는 그 차례에 바로 써야 해요.</li>
  <li>낼 수 없거나 내기 싫으면 타일 하나를 뽑고 차례를 마쳐요.</li>
  <li>한 차례는 <b>1분</b>이에요. 시간이 다 되면 맞춰 둔 것은 자동으로 나가고, 덜 맞췄으면 되돌린 뒤 벌로 <b>3개</b>를 가져와요. 대기방에서 바꿀 수 있어요.</li>
  <li>더미가 비고 아무도 못 내면 남은 숫자의 합이 가장 작은 사람이 이겨요. 손에 남은 조커는 30점이에요.</li>
  <li>맞춰 보는 모습은 다른 사람에게도 보여요. 아직 내지 않은 타일은 <b>뒷면으로만</b> 보여요.</li>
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
export function tile(t, tag = "span") {
  if (t < 0) {  // 남이 맞춰 보고 있는, 아직 내지 않은 타일
    const b = el("span", "tile back");
    b.setAttribute("role", "img");
    b.setAttribute("aria-label", "뒤집힌 타일");
    b.dataset.id = t;
    return b;
  }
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
  let learner = api.learning();  // 설명을 읽는 첫 차례에는 시간을 더 받는다
  let split = new Set();      // 저절로 둘로 갈라진 묶음
  let dealing = false;
  const pile = el("span", "pile"), seconds = el("b", "seconds");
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
    split = new Set();
    const lay = (list) => {
      const sets = settle(list);
      if (sets.length > 1) sets.forEach((x) => split.add(x));
      next.push(...sets);
    };
    for (const s of draft) {
      const rest = s.filter((t) => !tiles.includes(t));
      if (s === target) lay([...rest, ...tiles]);
      else if (rest.length === s.length) next.push(s);
      else lay(rest);
    }
    if (target === "new") lay(tiles);
    draft = next;
    share();
    picked.clear();
    fishing = false;
    const good = target !== "rack" && draft.some((s) => tiles.every((t) => s.includes(t)) && arrange(s));
    sfx(target === "rack" ? "card" : "place", good ? .7 : .2);
    if (good) { buzz(12); setTimeout(() => snap(tiles), 190); }
    return true;
  }
  // 맞아떨어진 묶음이 착 달라붙는다
  function snap(tiles) {
    if (calm()) return;
    for (const box of table.querySelectorAll(".set:not(.bad)")) {
      const list = [...box.querySelectorAll(".tile")];
      if (!list.some((e) => tiles.includes(Number(e.dataset.id)))) continue;
      box.classList.add("snap");
      list.forEach((e, i) => e.animate([{ transform: `translateX(${(i - (list.length - 1) / 2) * 5}px)` }, { transform: "none" }], { duration: 170, easing: "ease-in" }));
    }
  }
  // 맞춰 보는 모습을 다른 사람에게도 보여 준다. 아직 내지 않은 타일은 서버가 뒷면으로 바꿔 보낸다.
  let sharing = 0;
  function share() {
    clearTimeout(sharing);
    sharing = setTimeout(() => { if (mine() && !busy) api.act({ type: "arrange", table: draft }); }, 350);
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
    drag.lean = (drag.lean ?? 0) * .7 + Math.max(-14, Math.min(14, e.clientX - (drag.px ?? e.clientX))) * .6;
    drag.px = e.clientX;
    drag.ghost.style.rotate = `${drag.lean}deg`;
    if (set === drag.set) return;
    drag.set = set;
    root.querySelectorAll(".aim").forEach((x) => x.classList.remove("aim", "wrong"));
    if (!set || !root.contains(set)) return;
    const goal = targetAt(set), rest = goal === "new" ? [] : goal.filter((t) => !drag.tiles.includes(t));
    set.classList.add("aim");
    set.classList.toggle("wrong", goal !== "new" && !settle([...rest, ...drag.tiles]).every(arrange));
    sfx("tap");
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
  function glide(change, starts = new Map(), { ms = 200, gap = 0, high = 0, after = 0, hidden = false, show = null } = {}) {
    const old = shownRects();
    change();
    draw();
    if (show) reveal(root.querySelectorAll(show));
    if (calm()) return 0;
    let late = after;
    for (const e of root.querySelectorAll(".table .tile, .rack .tile")) {
      const t = Number(e.dataset.id), start = starts.get(t), a = start ?? old.get(t);
      if (!a?.width) continue;
      const b = e.getBoundingClientRect(), [ax, ay] = middle(a), [bx, by] = middle(b);
      if (!start && Math.hypot(ax - bx, ay - by) < 2) continue;
      const delay = start ? late : 0, k = a.width / b.width;
      if (start) late += gap;
      const jump = start ? high : 0;
      if (start && hidden) turnUp(e, delay + ms);
      e.style.zIndex = 5;
      e.animate([
        { transform: `translate(${ax - bx}px,${ay - by}px) scale(${k})` },
        { transform: `translate(${(ax - bx) * .4}px,${(ay - by) * .4 - jump}px) scale(${1 + (k - 1) * .4 + (jump ? .25 : 0)})`, offset: .6 },
        { transform: "none" },
      ], { duration: start ? ms : Math.min(ms, 420), delay, easing: "cubic-bezier(.3,.7,.3,1)", fill: "backwards" }).finished.catch(() => {}).then(() => (e.style.zIndex = ""));
    }
    return ms + Math.max(0, late - gap);
  }
  // 뒷면으로 날아와 닿는 순간 앞면이 된다
  function turnUp(e, ms) {
    e.classList.add("cover");
    setTimeout(() => {
      e.classList.remove("cover");
      e.animate([{ rotate: "y 85deg" }, { rotate: "y 0deg" }], { duration: 150, easing: "ease-out" });
    }, ms);
  }
  // 바닥이 길어 아래에 가려진 곳이면 보이게 넘긴다
  function reveal(nodes) {
    const rects = [...nodes].map((n) => n.getBoundingClientRect());
    if (!rects.length) return;
    const top = Math.min(...rects.map((r) => r.top)), bottom = Math.max(...rects.map((r) => r.bottom)), floor = dock.getBoundingClientRect().top - 10;
    if (bottom > floor) scrollBy(0, Math.min(bottom - floor, top - 10));
    else if (top < 10) scrollBy(0, top - 10);
  }

  function draw() {
    drawSeats();
    drawTable();
    drawDock();
    drawStatus();
  }
  function drawSeats() {
    seats.replaceChildren(...room.players.map((p, i) => el("li", game.turn === i ? "turn" : "",
      avatar(p), el("b", "", p.name),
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
      const guess = s.some((t) => t < 0);
      const box = el("div", ["set", !guess && !arrange(s) && "bad", guess && "guess", fits && "fits", split.has(s) && "split", s.some((t) => last.has(t)) && "hot"].filter(Boolean).join(" "), ...s.map((t) => {
        const e = tile(t, active ? "button" : "span");
        e.classList.toggle("own", mine() && inHand(t));
        e.classList.toggle("picked", picked.has(t));
        e.classList.toggle("last", last.has(t));
        return e;
      }));
      box.dataset.i = i;
      box.style.setProperty("--n", s.length);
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
    if (dealing) {
      shelf.classList.add("deal");
      [...shelf.children].forEach((e, i) => e.style.setProperty("--i", i));
    }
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
        const go = button(placed().length ? `${placed().length}개 내기` : "내기", "primary go", submit);
        go.disabled = busy || !!problem();
        go.classList.toggle("glow", !go.disabled);
        const undo = button("되돌리기", "plain", () => { sfx("whoosh"); glide(reset, new Map(), { ms: 300 }); share(); });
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
    } else if (game.draft) text = `${nameOf(game.turn)}님이 타일을 맞춰 보고 있어요…`;
    else text = `${story()}${nameOf(game.turn)}님 차례예요.`;
    pile.textContent = `더미 ${game.pool}`;
    pile.classList.toggle("low", game.pool === 0);
    status.replaceChildren(el("span", "", text), ...(game.over ? [] : [el("small", "", pile, seconds)]));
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
    draft = (mine() ? game.table : game.draft ?? game.table).map((s) => [...s]);
    split = new Set();
    picked.clear();
    fishing = false;
  }
  async function act(action, redraw = true) {
    if (busy) return false;
    clearTimeout(sharing);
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
    if (!clock || game.over) { clockBar.hidden = true; seconds.textContent = ""; return; }
    const rest = clock.left - (performance.now() - clock.at) / 1000, sec = Math.ceil(rest);
    clockBar.hidden = false;
    clockBar.firstChild.style.width = `${Math.max(0, Math.min(1, rest / clock.total)) * 100}%`;
    clockBar.classList.toggle("hurry", rest <= 10);
    seconds.textContent = `${Math.max(0, Math.min(sec, clock.total))}초`;
    seconds.classList.toggle("hurry", rest <= 10);
    clockBar.setAttribute("aria-label", `남은 시간 ${Math.max(0, sec)}초`);
    if (mine() && sec <= 10 && sec > 0 && sec !== lastTick) { lastTick = sec; sfx("tick", 1 - sec / 12); pop(seconds); }
    const key = `${clock.at}`;
    if (room.seat === null || busy || asked === key || rest > (mine() ? 0 : -3)) return;
    asked = key;
    const no = game.no, messy = dirty();
    if (mine() && drag?.on) { drag.ghost.remove(); drag = null; table.classList.remove("open"); }
    if (mine() && messy && !problem() && (await submit())) return;
    if (game.no === no) api.act({ type: "timeout", no, messy: messy && mine() });
  }

  // 남이 낸 타일을 보여 주는 시간. games/rummikub.py의 bot_delay가 이보다 길다
  const playTime = (l) => (l.mixed ? 450 : 0) + Math.min(l.tiles.length, 10) * 140 + 400;

  /* 낸 타일이 바닥에 닿을 때마다 딱. 많이 냈으면 마지막에 쿵 */
  function clatter(news, own) {
    const nodes = news.tiles.map((t) => table.querySelector(`[data-id="${t}"]`)).filter(Boolean).sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1));
    const power = Math.min(1, news.tiles.length / 7), gap = own ? 90 : Math.min(140, 1400 / nodes.length), first = own ? 0 : (news.mixed ? 450 : 0) + 400;
    nodes.forEach((n, i) => setTimeout(() => {
      sfx("place", .4 + power * .5);
      pop(n, own ? 1.3 : 1.15);
      if (isJoker(Number(n.dataset.id))) burst(n, { colors: ["#7a4bb5", "#e0a52e", "#fdf7e8"] });
    }, first + i * gap));
    const end = first + nodes.length * gap;
    if (news.tiles.length >= 4 || news.opening) setTimeout(() => {
      sfx("slam", power);
      shake(table, .15 + power * .5);
      buzz(40);
      table.querySelectorAll(".hot").forEach((x) => wave(x, { size: 1.25, ms: 600 }));
      if (own && news.opening) { sfx("good"); burst(table, { count: 26, spread: 170 }); }
    }, end);
    return end;
  }
  // 더미에서 그 사람에게 뒤집힌 타일이 건너간다
  function drop(n, to) {
    const a = pile.getBoundingClientRect(), b = to.getBoundingClientRect();
    for (let i = 0; i < n; i++) {
      const t = el("i", "tile back flying");
      t.style.cssText = `left:${b.left + b.width / 2 - 14}px;top:${b.top + b.height / 2 - 19}px`;
      root.append(t);
      t.animate([
        { transform: `translate(${middle(a)[0] - middle(b)[0]}px,${middle(a)[1] - middle(b)[1]}px) scale(1.3)` }, { transform: "scale(.8)" },
      ], { duration: 440, delay: i * 140, easing: "cubic-bezier(.3,.6,.3,1)", fill: "both" }).finished.catch(() => {}).then(() => { t.remove(); pop(to); });
    }
  }
  // 마지막 타일까지 냈다: 바닥의 타일이 차례로 일어서는 물결
  function ripple(wait) {
    if (calm()) return;
    const all = [...table.querySelectorAll(".tile")], step = Math.min(30, 800 / all.length);
    setTimeout(() => {
      sfx("drum", .5);
      all.forEach((e, i) => e.animate([{ transform: "none" }, { transform: "translateY(-16px) scale(1.15)", filter: "brightness(1.1)" }, { transform: "none" }], { duration: 380, delay: i * step, easing: "ease-in-out" }));
    }, wait);
  }

  return {
    update(view, nextRoom) {
      const before = game, last = view.last;
      const news = before && last && last.no !== before.no ? last : null;
      const still = before && before.no === view.no && before.over === view.over;
      const chip = (i) => seats.children[i].querySelector(".left").getBoundingClientRect();
      const starts = new Map(), own = news && news.seat === nextRoom.seat;

      busy = false;
      clock = view.left === null ? null : { left: view.left, at: performance.now(), total: nextRoom.options.clock || 60 };
      if (still) {  // 누가 드나들었거나, 차례인 사람이 타일을 맞춰 보는 중이다
        const moved = JSON.stringify(view.draft) !== JSON.stringify(before.draft), people = JSON.stringify(nextRoom.players) !== JSON.stringify(room.players);
        game = view;
        room = nextRoom;
        if (moved && !mine()) {
          for (const t of (view.draft ?? []).flat()) if (t < 0 && !(before.draft ?? []).flat().includes(t)) starts.set(t, chip(view.turn));
          sfx("tap");
          glide(reset, starts, { ms: 340, high: 20 });
        } else if (people && !drag?.on) draw();
        return 0;
      }

      if (news?.type === "play" && !own) {
        // 맞춰 보던 뒤집힌 타일이 있으면 그 자리에서, 없으면 그 사람에게서 날아온다
        const backs = [...table.querySelectorAll(".tile.back")].map((e) => e.getBoundingClientRect());
        view.table.flat().filter((t) => news.tiles.includes(t)).forEach((t, i) => starts.set(t, backs[i] ?? chip(news.seat)));
      }
      const pond = from ?? dock.querySelector(".tools .primary")?.getBoundingClientRect() ?? status.getBoundingClientRect();
      if (news?.drawn) for (const t of news.drawn) starts.set(t, pond);
      from = null;
      if (drag?.on) { drag.ghost.remove(); table.classList.remove("open"); }
      drag = null;
      lastTick = 0;
      dealing = !before && !view.last && !view.over;
      const change = () => {
        game = view;
        room = nextRoom;
        fresh = new Set(own ? news.drawn ?? [] : []);
        reset();
        if (!before && mine() && view.draft) draft = view.draft.map((s) => [...s]);
      };
      const begin = () => { if (learner && clock && mine() && !opened()) { learner = false; api.act({ type: "more" }); } };
      if (!before) {
        change();
        draw();
        if (dealing && !calm()) {
          api.turnIn(2000);
          for (let i = 0; i < 7; i++) setTimeout(() => sfx("place", .1), 1150 + i * 110);
        }
        dealing = false;
        begin();
        return 0;
      }

      let hold = 0;
      if (news?.type === "play") {
        const gap = Math.min(140, 1400 / news.tiles.length);
        glide(change, starts, own ? { show: ".hot" } : { ms: 400, gap, high: 40, after: news.mixed ? 450 : 0, hidden: true, show: ".hot" });
        const end = clatter(news, own);
        hold = own ? end + 250 : Math.max(end + 250, playTime(news) + 250);
        pop(seats.children[news.seat].querySelector(".left"), 1.5);
        if (view.over) { ripple(end + 150); hold += 1250; }
      } else if (news) {
        const time = glide(change, starts, { ms: 480, gap: 140, high: 50, hidden: true });
        sfx(news.type === "pass" ? "tap" : "card");
        if (news.late) sfx("bad");
        const left = seats.children[news.seat].querySelector(".left");
        if (!own && news.n && !calm()) drop(news.n, left);
        else pop(left);
        // 조커를 뽑은 기쁨은 내 화면에서만, 소리 없이
        const joker = own && news.drawn?.find(isJoker), node = joker && dock.querySelector(`[data-id="${joker}"]`);
        if (node) setTimeout(() => { wave(node, { color: "#b98af0", size: 2.4 }); burst(node, { colors: ["#7a4bb5", "#e0a52e", "#fdf7e8"] }); }, time);
        hold = Math.max(600, 340 + 140 * (news.n ?? 1)) + 100;  // 누구의 화면에서나, 무엇을 뽑았든 같다
      } else glide(change);
      begin();
      return Math.min(hold, 3600);
    },
    destroy() {
      clearInterval(ticking);
      clearTimeout(sharing);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
    },
  };
}
