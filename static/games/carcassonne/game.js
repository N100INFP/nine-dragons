// 고을 잇기 화면. 지도는 SVG 하나이고, 타일은 한 번 그린 뒤 그대로 둔다.
import { el, button } from "/static/ui.js";
import { sfx, buzz, pop, shake, burst, calm, fly, flip } from "/static/fx.js";
import { LINES, KO, tileArt, anchors, turnPoint, man, manIcon, svg } from "./art.js";

export const width = 1240;
export const rules = `<ul>
<li>차례가 오면 타일 1장을 이미 놓인 타일 옆에 놓아요. <b>성은 성끼리, 길은 길끼리, 들판은 들판끼리</b> 이어져야 해요.</li>
<li>놓은 타일에 내 일꾼 1명을 세울 수 있어요. 이어진 성, 길, 들판에 <b>이미 다른 일꾼이 있으면</b> 못 세워요. 따로 만든 곳이 나중에 이어지는 건 괜찮아요.</li>
<li><b>길</b>: 양 끝이 막히면 완성. 타일 1장에 1점</li>
<li><b>성</b>: 성벽이 빈틈없이 둘러지면 완성. 타일 1장에 2점, 깃발 1개에 2점 더</li>
<li><b>암자</b>: 둘레 8칸이 다 차면 완성. 9점</li>
<li>완성되면 일꾼이 돌아와요. 여러 명이 있으면 일꾼이 가장 많은 사람이 점수를 받고, 같으면 모두 받아요.</li>
<li><b>들판</b>: 일꾼이 끝까지 누워 있어요. 놀이가 끝나면 그 들판에 닿은 완성된 성 하나에 3점</li>
<li>타일이 다 떨어지면 끝. 미완성은 성 타일과 깃발 1점씩, 길 타일 1점씩, 암자는 자기와 둘레 타일 1점씩 받아요.</li>
</ul>`;

const NS = "http://www.w3.org/2000/svg";
const g = (cls, inner = "") => { const e = document.createElementNS(NS, "g"); if (cls) e.setAttribute("class", cls); e.innerHTML = inner; return e; };
const KINDS = ["road", "city", "temple", "field"];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const particle = (word) => ((word.charCodeAt(word.length - 1) - 0xac00) % 28 ? "이" : "가");

export function mount(root, api) {
  let v = null, room = null, spots = {};
  let shown = [];          // 화면에 보이는 점수. 연출이 끝나야 오른다
  let ghost = null;        // 놓아 보는 타일 {x, y, rot, spot}
  let busy = false;        // 연출 중
  let auto = true;         // 지도를 화면에 맞추는 중. 손으로 움직이면 꺼진다
  let cam = null, camRun = 0;
  const timers = new Set(), tiles = new Map();

  const people = el("div", "people"), dock = el("div", "dock"), result = el("div", "result");
  const board = document.createElementNS(NS, "svg"), world = g("world");
  const openLayer = g("opens"), tileLayer = g("tiles"), glowLayer = g("glows"), ghostLayer = g("ghost"), manLayer = g("men");
  world.append(openLayer, tileLayer, glowLayer, ghostLayer, manLayer);
  board.append(world);
  const fit = button("전체 보기", "plain small fit", () => { auto = true; frame(); });
  const map = el("div", "map", board, fit);
  root.append(el("div", "left", people, map), el("div", "side", dock, result));

  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const info = (kind) => v.catalog[kind];
  const spotsOf = (kind) => (spots[kind] ??= anchors(info(kind)));
  const spotAt = (kind, rot, k) => turnPoint(spotsOf(kind)[k], rot);
  const mine = () => !busy && !v.over && room.seat !== null && v.turn === room.seat;
  const nameOf = (s) => room.players[s].name;
  const movesAt = (x, y) => v.moves.filter((m) => m[0] === x && m[1] === y);
  const place = (e, x, y) => e.setAttribute("transform", `translate(${x * 100} ${y * 100})`);

  /* 지도 움직이기 */
  const size = () => ({ w: board.clientWidth || 340, h: board.clientHeight || 300 });
  function applyCam() {
    const { w, h } = size();
    world.setAttribute("transform", `translate(${w / 2 - cam.x * cam.s} ${h / 2 - cam.y * cam.s}) scale(${cam.s})`);
  }
  function wanted() {
    const { w, h } = size(), cells = v.cells;
    const xs = cells.map((c) => c[0]), ys = cells.map((c) => c[1]);
    const left = Math.min(...xs) - 1.1, right = Math.max(...xs) + 2.1, top = Math.min(...ys) - 1.1, bottom = Math.max(...ys) + 2.1;
    return { x: (left + right) * 50, y: (top + bottom) * 50, s: Math.min(1.1, w / (right - left) / 100, h / (bottom - top) / 100) };
  }
  function frame(now = false) {
    if (!v) return;
    fit.hidden = auto;
    if (!cam) { cam = wanted(); applyCam(); return; }
    if (!auto) { applyCam(); return; }
    const from = { ...cam }, to = wanted(), start = performance.now(), run = ++camRun;
    if (now || calm()) { cam = to; applyCam(); return; }
    const step = (t) => {
      if (run !== camRun) return;
      const k = clamp((t - start) / 350, 0, 1), e = 1 - (1 - k) ** 3;
      for (const key of ["x", "y", "s"]) cam[key] = from[key] + (to[key] - from[key]) * e;
      applyCam();
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  // 손으로 움직인 화면 밖에서 일이 벌어지면 그쪽으로 옮긴다
  function follow(x, y) {
    if (auto) { frame(); return; }
    const { w, h } = size(), px = w / 2 + (x * 100 + 50 - cam.x) * cam.s, py = h / 2 + (y * 100 + 50 - cam.y) * cam.s;
    if (px < 20 || py < 20 || px > w - 20 || py > h - 20) { cam.x = x * 100 + 50; cam.y = y * 100 + 50; applyCam(); }
  }
  function toWorld(cx, cy) {
    const r = board.getBoundingClientRect(), { w, h } = size();
    return [(cx - r.left - w / 2) / cam.s + cam.x, (cy - r.top - h / 2) / cam.s + cam.y];
  }
  function zoom(k, cx, cy) {
    const [wx, wy] = toWorld(cx, cy), s = clamp(cam.s * k, 0.15, 2);
    cam.x = wx + (cam.x - wx) * (cam.s / s);
    cam.y = wy + (cam.y - wy) * (cam.s / s);
    cam.s = s;
  }
  const touch = new Map();
  let moved = 0;
  board.onpointerdown = (e) => {
    if (!cam) return;
    if (!touch.size) moved = 0;
    touch.set(e.pointerId, [e.clientX, e.clientY]);
    board.setPointerCapture(e.pointerId);
  };
  board.onpointermove = (e) => {
    const was = touch.get(e.pointerId);
    if (!was) return;
    const old = [...touch.values()].map((p) => [...p]);
    touch.set(e.pointerId, [e.clientX, e.clientY]);
    moved += Math.hypot(e.clientX - was[0], e.clientY - was[1]);
    if (moved < 9 && touch.size < 2) return;
    camRun++;
    auto = false;
    fit.hidden = false;
    const all = [...touch.values()], n = all.length;
    const mid = (ps) => [ps.reduce((a, p) => a + p[0], 0) / n, ps.reduce((a, p) => a + p[1], 0) / n];
    const [ax, ay] = mid(old), [bx, by] = mid(all);
    cam.x -= (bx - ax) / cam.s;
    cam.y -= (by - ay) / cam.s;
    if (n >= 2) {
      moved = 99;
      const far = (ps) => Math.hypot(ps[0][0] - ps[1][0], ps[0][1] - ps[1][1]) || 1;
      zoom(far(all) / far(old), bx, by);
    }
    applyCam();
  };
  board.onpointerup = (e) => {
    const single = touch.size === 1 && moved < 9 && touch.has(e.pointerId);
    touch.delete(e.pointerId);
    if (single) tapBoard(e.clientX, e.clientY);
  };
  board.onpointercancel = (e) => touch.delete(e.pointerId);
  board.addEventListener("wheel", (e) => {
    if (!cam) return;
    e.preventDefault();
    camRun++;
    auto = false;
    fit.hidden = false;
    zoom(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY);
    applyCam();
  }, { passive: false });

  /* 타일 놓아 보기 */
  function nearest(cx, cy, reach) {
    const [wx, wy] = toWorld(cx, cy);
    let best = null, far = reach;
    for (const [x, y] of v.open) {
      const d = Math.hypot(x * 100 + 50 - wx, y * 100 + 50 - wy);
      if (d < far) { far = d; best = [x, y]; }
    }
    return best;
  }
  function tapBoard(cx, cy) {
    if (!mine()) return;
    const at = nearest(cx, cy, Math.max(75, 30 / cam.s));
    if (!at) return;
    if (ghost && ghost.x === at[0] && ghost.y === at[1]) turn();
    else setGhost(...at);
  }
  function setGhost(x, y, quiet = false) {
    const options = movesAt(x, y);
    if (!options.length) return;
    const keep = options.find((m) => m[2] === ghost?.rot) ?? options[0];
    ghost = { x, y, rot: keep[2], spot: null };
    if (!quiet) { sfx("pick"); buzz(8); }
    drawGhost("in");
    drawOpens();
    drawDock();
  }
  function turn() {
    const options = movesAt(ghost.x, ghost.y);
    if (options.length < 2) { api.toast("이 자리에는 한 방향으로만 맞아요."); shake(dock.querySelector(".hold"), 0.2); return; }
    const i = options.findIndex((m) => m[2] === ghost.rot), next = options[(i + 1) % options.length];
    const by = (next[2] - ghost.rot + 4) % 4;
    ghost = { ...ghost, rot: next[2], spot: null };
    sfx("flip");
    drawGhost("turn", by);
    drawDock(by);
  }
  function pickSpot(k) {
    ghost.spot = ghost.spot === k ? null : k;
    sfx(ghost.spot === null ? "tap" : "place", 0.2);
    buzz(10);
    drawGhost();
    drawDock();
  }
  async function send(power) {
    const { x, y, rot, spot } = ghost;
    slamPower = power;
    if (!(await api.act({ type: "place", x, y, rot, spot }))) slamPower = 0.4;
  }
  let slamPower = 0.4;

  const spin = (node, by) => calm() || node.animate([{ transform: `rotate(${-90 * by}deg)` }, { transform: "rotate(0deg)" }], { duration: 220, easing: "cubic-bezier(.3,1.5,.5,1)" });
  function drawGhost(motion, by) {
    ghostLayer.replaceChildren();
    if (!ghost) return;
    const holder = g("", `<g class="body">${tileArt(v.tile, info(v.tile), ghost.rot)}<rect x="1.5" y="1.5" width="97" height="97" class="edge"/></g>`);
    place(holder, ghost.x, ghost.y);
    if (ghost.spot !== null) holder.append(manNode(room.seat, v.tile, ghost.rot, ghost.spot));
    ghostLayer.append(holder);
    const body = holder.querySelector(".body");
    if (motion === "turn") spin(body, by);
    if (motion === "in" && !calm()) body.animate([{ transform: "scale(1.35)", opacity: 0.4 }, { transform: "scale(1)", opacity: 1 }], { duration: 200, easing: "ease-out" });
  }
  function manNode(seat, kind, rot, k) {
    const [x, y] = spotAt(kind, rot, k), e = g("");
    e.setAttribute("transform", `translate(${x} ${y})`);
    e.append(g("fig", `<g transform="scale(1.05)">${man(seat, info(kind).segs[k] === "field")}</g>`));
    return e;
  }
  function drawOpens() {
    openLayer.replaceChildren();
    if (!v || v.over || busy) return;
    openLayer.setAttribute("class", `opens${mine() ? " mine" : ""}`);
    openLayer.innerHTML = v.open.map(([x, y]) => `<rect x="${x * 100 + 5}" y="${y * 100 + 5}" width="90" height="90" rx="12"/>`).join("");
  }
  function drawTiles() {
    const keep = new Set();
    for (const [x, y, kind, rot] of v.cells) {
      const key = `${x},${y}`;
      keep.add(key);
      if (tiles.has(key)) continue;
      const e = g("tile", `<g class="body">${tileArt(kind, info(kind), rot)}</g>`);
      place(e, x, y);
      tileLayer.append(e);
      tiles.set(key, e);
    }
    for (const [key, e] of tiles) if (!keep.has(key)) { e.remove(); tiles.delete(key); }
  }
  function drawMen(men) {
    manLayer.replaceChildren(...men.map(([seat, x, y, k]) => {
      const [, , kind, rot] = v.cells.find((c) => c[0] === x && c[1] === y);
      const holder = g("");
      place(holder, x, y);
      holder.dataset.man = `${seat},${x},${y},${k}`;
      holder.append(manNode(seat, kind, rot, k));
      return holder;
    }));
  }
  function drawLast() {
    glowLayer.replaceChildren();
    if (!v.last || v.over) return;
    glowLayer.innerHTML = `<rect class="last" x="${v.last.x * 100 + 1.5}" y="${v.last.y * 100 + 1.5}" width="97" height="97" style="stroke:${LINES[v.last.seat]}"/>`;
  }

  /* 사람들 */
  function drawPeople(hands) {
    people.replaceChildren(...v.players.map((p, s) => {
      const men = hands?.[s] ?? p.men;
      const row = el("div", `person${v.turn === s && !busy ? " turn" : ""}`,
        el("span", "name", nameOf(s) + (s === room.seat ? " (나)" : "")), el("b", "score", shown[s]));
      const crew = el("span", "crew");
      crew.innerHTML = manIcon(s);
      crew.append(`×${men}`);
      crew.setAttribute("aria-label", `남은 일꾼 ${men}명`);
      row.append(crew);
      row.style.setProperty("--c", LINES[s]);
      return row;
    }));
  }
  const chip = (s) => people.children[s];

  /* 아래쪽 조작판 */
  function drawDock(turned = 0) {
    dock.replaceChildren();
    dock.hidden = v.over && !busy;
    if (dock.hidden) return;
    const left = el("small", "leftover", `남은 타일 ${v.left}장`);
    if (busy || !v.tile) { dock.append(el("div", "say", el("b", "", v.last ? `${nameOf(v.last.seat)}님이 놓았어요` : ""), left)); return; }
    if (!mine()) {
      const small = el("div", "peek");
      small.innerHTML = svg(tileArt(v.tile, info(v.tile), 0));
      dock.append(el("div", "wait", small, el("div", "say", el("b", "", `${nameOf(v.turn)}님 차례예요`), el("span", "soft", "이 타일을 어디에 놓을까요?"), left)));
      return;
    }
    const hold = el("div", `hold${ghost ? " set" : ""}`);
    const rot = ghost?.rot ?? 0;
    hold.innerHTML = svg(`<g class="body">${tileArt(v.tile, info(v.tile), rot)}</g><g class="marks"></g>`);
    const options = ghost ? movesAt(ghost.x, ghost.y).find((m) => m[2] === rot)[3] : [];
    const canMan = ghost && v.players[room.seat].men > 0;
    const marks = hold.querySelector(".marks");
    if (canMan) for (const k of options) {
      const [x, y] = spotAt(v.tile, rot, k), on = ghost.spot === k;
      const m = g(`mark${on ? " on" : ""}`, on ? `<g transform="scale(1.25)">${man(room.seat, info(v.tile).segs[k] === "field")}</g>` : `<circle r="8.5"/><path d="M-4 0h8M0-4v8"/>`);
      m.setAttribute("transform", `translate(${clamp(x, 10, 90)} ${clamp(y, 10, 90)})`);
      marks.append(m);
    }
    if (turned) spin(hold.querySelector(".body"), turned);
    grab(hold, canMan ? options : []);

    const say = el("div", "say");
    const acts = el("div", "acts");
    if (!ghost) say.append(el("b", "", "내 차례예요"), el("span", "soft", "빛나는 자리를 누르거나, 타일을 지도로 끌어다 놓으세요."), left);
    else {
      const kind = ghost.spot === null ? null : info(v.tile).segs[ghost.spot];
      say.append(el("b", "", kind ? `${KO[kind]}에 일꾼을 세워요` : canMan && options.length ? "일꾼을 세울까요?" : "여기에 놓을까요?"),
        el("span", "soft", kind === "field" ? "들판 일꾼은 끝날 때까지 돌아오지 않아요." : canMan && options.length ? "타일의 동그라미를 누르면 일꾼이 서요. 안 세워도 돼요."
          : canMan ? "세울 수 있는 곳이 없어요." : "남은 일꾼이 없어요."));
      // 같은 자리를 글로도 고를 수 있게 한다
      if (canMan && options.length) {
        const names = options.map((k) => KO[info(v.tile).segs[k]]);
        say.append(el("div", "chips", ...options.map((k, i) => {
          const same = names.filter((n) => n === names[i]).length > 1 ? ` ${names.slice(0, i + 1).filter((n) => n === names[i]).length}` : "";
          const b = button(names[i] + same, `chip${ghost.spot === k ? " on" : ""}`, () => pickSpot(k));
          b.setAttribute("aria-pressed", ghost.spot === k);
          return b;
        })));
      }
      acts.append(button("돌리기", "plain", turn), stamp());
    }
    dock.append(hold, say, acts);
  }
  // 길게 누를수록 세게 놓는다. 세기는 소리와 흔들림만 바꾼다.
  function stamp() {
    const b = button("", "primary stamp", () => { const p = power(); reset(); send(p); });
    b.append(el("i", "gauge"), el("span", "", "놓기", el("small", "", "꾹 누르면 쾅!")));
    let from = 0, timer = 0;
    const power = () => (from ? clamp((performance.now() - from) / 800, 0.25, 1) : 0.4);
    const body = () => ghostLayer.querySelector(".body");
    const reset = () => {
      clearInterval(timer);
      from = 0;
      b.classList.remove("charging");
      b.style.removeProperty("--p");
      body()?.style.removeProperty("transform");
    };
    b.onpointerdown = () => {
      from = performance.now();
      b.classList.add("charging");
      timer = setInterval(() => {
        if (!b.isConnected) { reset(); return; }
        const p = clamp((performance.now() - from) / 800, 0, 1);
        b.style.setProperty("--p", p);
        if (!calm() && body()) body().style.transform = `scale(${1 + p * 0.45}) rotate(${p >= 1 ? Math.sin(performance.now() / 25) * 1.5 : 0}deg)`;
        if (p < 1) sfx("tick", p);
      }, 90);
    };
    b.onpointerleave = b.onpointercancel = reset;
    b.oncontextmenu = (e) => e.preventDefault();
    return b;
  }
  // 손에 든 타일: 누르면 일꾼 자리를 고르고, 끌면 지도 위에 놓아 본다
  function grab(hold, options) {
    let start = null, copy = null;
    hold.onpointerdown = (e) => { start = [e.clientX, e.clientY]; hold.setPointerCapture(e.pointerId); };
    hold.onpointermove = (e) => {
      if (!start || (!copy && Math.hypot(e.clientX - start[0], e.clientY - start[1]) < 10)) return;
      if (!copy) {
        copy = el("div", "drag");
        copy.innerHTML = svg(tileArt(v.tile, info(v.tile), ghost?.rot ?? 0));
        root.append(copy);
        hold.classList.add("lifted");
        sfx("card");
      }
      const s = Math.max(56, cam.s * 100), lift = e.pointerType === "touch" ? 46 : 0;
      copy.style.cssText = `width:${s}px;height:${s}px;transform:translate(${e.clientX - s / 2}px,${e.clientY - s / 2 - lift}px) rotate(-4deg) scale(1.08)`;
      const at = nearest(e.clientX, e.clientY - lift, 130);
      const key = at?.join();
      openLayer.querySelectorAll("rect").forEach((r, i) => r.classList.toggle("near", v.open[i].join() === key));
      hold.at = at;
    };
    const drop = (e) => {
      if (!start) return;
      const was = start;
      start = null;
      if (copy) {
        copy.remove();
        copy = null;
        hold.classList.remove("lifted");
        openLayer.querySelectorAll(".near").forEach((r) => r.classList.remove("near"));
        if (hold.at && e.type === "pointerup" && mine()) setGhost(...hold.at);
        return;
      }
      if (e.type !== "pointerup" || !ghost || !options.length) return;
      const r = hold.getBoundingClientRect(), px = ((was[0] - r.left) / r.width) * 100, py = ((was[1] - r.top) / r.height) * 100;
      const far = (k) => { const [x, y] = spotAt(v.tile, ghost.rot, k); return Math.hypot(x - px, y - py); };
      const best = options.reduce((a, k) => (far(k) < far(a) ? k : a));
      if (far(best) < 28) pickSpot(best);
    };
    hold.onpointerup = hold.onpointercancel = drop;
  }

  /* 연출 */
  function glow(cells, color) {
    const e = g("score");
    e.innerHTML = cells.map(([x, y], i) => `<rect x="${x * 100}" y="${y * 100}" width="100" height="100" style="--c:${color};animation-delay:${Math.min(i * 40, 320)}ms"/>`).join("");
    glowLayer.append(e);
    return e;
  }
  const manAt = (m) => manLayer.querySelector(`[data-man="${m.join()}"]`);
  const word = (e) => KO[e.what];
  function score(e, quick) {
    const seats = e.seats, light = glow(e.cells, LINES[seats[0]]);
    follow(e.cells[0][0], e.cells[0][1]);
    const heads = e.men.map(manAt).filter(Boolean);
    for (const h of heads) if (!calm()) h.querySelector(".fig").animate([{ transform: "none" }, { transform: "translateY(-16px) scale(1.2)" }, { transform: "none" }], { duration: 260, iterations: quick ? 1 : 2 });
    const tag = el("div", "gain", el("b", "", `+${e.points}`), quick ? null : el("span", "", `${word(e)} 완성!`));
    tag.style.setProperty("--c", LINES[seats[0]]);
    const r = heads[0]?.getBoundingClientRect(), m = map.getBoundingClientRect();
    tag.style.left = `${clamp((r ? r.left + r.width / 2 : m.left + m.width / 2) - m.left, 60, m.width - 60)}px`;
    tag.style.top = `${clamp((r ? r.top : m.top + m.height / 2) - m.top, 50, m.height - 10)}px`;
    map.append(tag);
    sfx(quick ? "coin" : "good");
    buzz(quick ? 8 : [20, 30, 40]);
    later(quick ? 170 : 560, () => {
      for (const s of seats) {
        shown[s] += e.points;
        fly(tag, tag, chip(s).querySelector(".score"), { ms: quick ? 220 : 340, arc: 50, scope: root });
      }
      if (!quick) e.men.forEach((m, i) => {
        const h = manAt(m);
        if (!h) return;
        const icon = el("div", "runner");
        icon.innerHTML = manIcon(m[0]);
        fly(icon, h.getBoundingClientRect(), chip(m[0]).querySelector(".crew"), { ms: 380, arc: 70, spin: 360, scope: root });
        h.remove();
      });
      tag.style.visibility = "hidden";
    });
    later(quick ? 390 : 920, () => {
      tag.remove();
      light.remove();
      for (const s of seats) { const b = chip(s).querySelector(".score"); b.textContent = shown[s]; pop(b); }
      if (!quick) sfx("coin");
    });
  }

  function play(before) {
    const move = v.last, own = move.seat === room.seat;
    let t = 0;
    busy = true;
    const start = own ? null : dock.querySelector(".peek")?.getBoundingClientRect();
    ghost = null;
    // 놓기 전 모습에서 시작한다
    shown = before.players.map((p) => p.total);
    drawPeople(before.players.map((p) => p.men));
    const lifted = move.scored.flatMap((e) => e.men);
    const all = [...v.men, ...lifted].filter((m, i, a) => a.findIndex((n) => n.join() === m.join()) === i);
    if (v.over) all.push(...v.final.flatMap((e) => e.men).filter((m) => !all.some((n) => n.join() === m.join())));
    drawTiles();
    drawMen(all);
    openLayer.replaceChildren();
    glowLayer.replaceChildren();
    const node = tiles.get(`${move.x},${move.y}`), body = node.querySelector(".body");
    const fresh = move.spot === null ? null : manAt([move.seat, move.x, move.y, move.spot]);
    tileLayer.append(node);
    follow(move.x, move.y);
    drawDock();
    const power = own ? slamPower : 0.45;
    slamPower = 0.4;
    const land = () => {
      ghostLayer.replaceChildren();
      body.style.visibility = "";
      if (!calm()) body.animate([{ transform: `scale(${1.15 + power * 0.35})` }, { transform: "scale(.96)", offset: 0.55 }, { transform: "scale(1)" }], { duration: 230, easing: "ease-in" });
      later(120, () => {
        sfx(power > 0.6 ? "slam" : "place", power);
        buzz(Math.round(12 + power * 45));
        shake(board, power * 0.7);
        if (power > 0.6) burst(node, { colors: ["#ecd9ae", "#93b85c", "#cbc2b1"], count: 10 + Math.round(power * 10), spread: 50 + power * 60 });
      });
    };
    if (own || calm() || !start) land();
    else {
      body.style.visibility = "hidden";
      const flyer = el("div", "flyer");
      flyer.innerHTML = svg(tileArt(move.tile, info(move.tile), move.rot));
      sfx("whoosh");
      // 화면이 맞춰지는 곳으로 날아가도록 잠깐 기다린다
      later(auto ? 360 : 0, () => fly(flyer, start, node, { ms: 380, arc: 60, spin: 360, scope: root }));
      t += auto ? 720 : 360;
      later(t, land);
    }
    t += 260;
    if (fresh) {
      const fig = fresh.querySelector(".fig");
      if (!own) {
        fig.style.visibility = "hidden";
        later(t, () => {
          fig.style.visibility = "";
          if (!calm()) fig.animate([{ transform: "translateY(-90px) scale(1.5)", opacity: 0 }, { transform: "scale(1.25,.7)", opacity: 1, offset: 0.6 }, { transform: "translateY(-10px)", offset: 0.8 }, { transform: "none" }], { duration: 380, easing: "ease-in" });
          later(200, () => sfx("place", 0.2));
        });
        t += 400;
      }
    }
    const step = clamp(2400 / (move.scored.length || 1), 600, 980);
    for (const e of move.scored) { later(t, () => score(e, false)); t += step; }
    if (move.skipped?.length) { later(t, () => api.toast(`놓을 곳이 없는 타일 ${move.skipped.length}장을 뺐어요.`)); }
    if (v.over) {
      t += 150;
      later(t, () => { sfx("drum", 0.5); api.toast("타일이 다 떨어졌어요. 남은 땅의 점수를 세요!"); });
      t += 550;
      const each = clamp(2600 / (v.final.length || 1), 90, 420);
      for (const e of v.final) { later(t, () => score(e, true)); t += each; }
      t += 450;
    }
    later(t, () => settle(true));
    return t + 20;
  }

  function settle(moving) {
    busy = false;
    ghost = null;
    shown = v.players.map((p) => p.total);
    ghostLayer.replaceChildren();
    root.classList.toggle("over", v.over);
    drawTiles();
    drawMen(v.over ? v.final.flatMap((e) => e.men) : v.men);
    drawLast();
    drawPeople();
    drawOpens();
    drawDock();
    drawResult();
    frame(!moving);
    if (!moving || v.over) return;
    if (mine()) { sfx("turn"); buzz(30); }
    const card = dock.querySelector(".hold, .peek");
    if (card) {
      const face = card.innerHTML;
      card.classList.add("back");
      card.innerHTML = "";
      flip(card, () => { card.classList.remove("back"); card.innerHTML = face; }, 300);
      sfx("flip");
    }
  }

  function drawResult() {
    result.replaceChildren();
    if (!v.over) return;
    const names = v.winners.map(nameOf), last = names.at(-1);
    const order = v.players.map((_, s) => s).sort((a, b) => v.players[b].total - v.players[a].total);
    const table = el("table", "", el("tr", "", el("th", "", ""), ...KINDS.map((k) => el("th", "", KO[k])), el("th", "", "합계")),
      ...order.map((s) => {
        const name = el("td", "who", nameOf(s));
        name.style.setProperty("--c", LINES[s]);
        return el("tr", v.winners.includes(s) ? "best" : "", name, ...KINDS.map((k) => el("td", "", v.players[s].points[k])), el("td", "sum", v.players[s].total));
      }));
    result.append(el("h2", "", `${names.join(", ")}${/[가-힣]$/.test(last) ? particle(last) : "님이"} 이겼어요!`), table);
  }

  const watch = new ResizeObserver(() => cam && frame(true));
  watch.observe(map);

  return {
    update(view, r) {
      const before = v;
      const same = before && (view.last?.n ?? 0) === (before.last?.n ?? 0);
      v = view;
      room = r;
      if (same) { drawPeople(); if (!mine()) drawDock(); return 0; }  // 접속 상태만 바뀜: 놓아 보던 타일은 그대로
      if (before && view.last?.n === (before.last?.n ?? 0) + 1) return play(before);
      settle(false);
      return 0;
    },
    destroy() { timers.forEach(clearTimeout); watch.disconnect(); camRun++; },
  };
}
