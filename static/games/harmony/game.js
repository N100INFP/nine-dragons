// 어울숲 화면. 서버가 놓을 수 있는 칸(spots, homes)을 알려 주므로 화면은 규칙을 계산하지 않는다.
import { el, button } from "/static/ui.js";
import { fly, shake, pop, flip, burst, sfx, buzz, calm } from "/static/fx.js";
import { NAMES, COLORS, HEX, HEX_IN, SQUASH, stackArt, topOf, tokenSvg, animal, note, patternSvg, patternText } from "./art.js";

export const width = 1240;
export const rules = `<ul>
<li>차례가 오면 가운데 접시 하나에서 <b>토큰 3개를 모두</b> 가져와 내 땅에 놓아요. 한 차례에 한 번, 카드도 1장 고를 수 있어요(최대 4장).</li>
<li><b>쌓기</b>: 바위는 바위 위에 3층까지, 줄기는 2층까지, 잎은 줄기 위에, 벽돌은 줄기·바위·벽돌 하나 위에 올려요. 물과 꽃밭은 빈칸에만 놓아요.</li>
<li>땅의 모습이 카드 무늬와 같아지면(돌리거나 뒤집어도 돼요) 흰 칸 자리에 <b>동물</b>을 놓아요. 동물이 있는 칸에는 더 쌓을 수 없지만, 다른 무늬에는 다시 써도 돼요.</li>
<li><b>나무</b> 키 1·2·3에 1·3·7점 (잎이 있어야 해요)</li>
<li><b>바위산</b> 높이 1·2·3에 1·3·7점 (다른 바위산과 맞닿아야 해요)</li>
<li><b>꽃밭</b> 2칸 이상 이어진 묶음마다 5점</li>
<li><b>집</b> 두 층짜리. 둘레의 색이 3가지 이상이면 5점</li>
<li><b>강</b> 가장 긴 물길 하나. 2칸부터 2·5·8·11·15점, 그 뒤로 한 칸에 4점</li>
<li><b>섬</b> 개인판에서는 강 대신, 물로 나뉜 땅 하나에 5점</li>
<li>누군가 빈칸이 2칸 이하가 되거나 주머니가 비면, 모두 같은 횟수를 하고 끝나요.</li>
<li><b>숲의 정령</b>: 첫 차례에 둘 중 하나를 골라요. 무늬를 만들어 정령을 놓으면 끝날 때 보너스 점수를 줘요.</li>
<li><b>확장 1 세 빛깔 동물</b>: 세 가지 풍경을 쓰는 카드 10장이 섞여요.</li>
<li><b>확장 2 샘터</b>: 그림 순서대로 네 층을 쌓으면 완성. 맞닿은 칸 가운데 두 빛깔과 같은 색마다 3점. 그 빛깔 자리에 놓는 동물의 마지막 한 마리는 무늬 없이 샘터에 놓을 수 있어요. 샘터도 한 차례에 1장 고를 수 있고 카드 4장에 들어가요.</li>
<li><b>확장 2 속삭임</b>: 혼자 있으면 2점, 동물이나 정령과 한 칸에 있으면 5점</li>
<li><b>빈터</b> 개인판: 가운데가 막혀 있고, 집은 둘레 색이 4가지 이상이면 8점. 물은 강으로 세요.</li>
<li><b>마른 땅</b> 개인판: 갈라진 칸의 나무와 꽃밭은 물이 맞닿아야 점수가 돼요. 대신 나무 2·4·9점, 꽃밭 6점. 물은 강으로 세요.</li>
<li><b>혼자 하기</b>: 접시가 3개이고, 차례마다 모두 새로 바뀌어요. 끝나면 40·70·90·110·130·140·150·160점마다 별 하나. 강 개인판이면 별 1개, 정령 없이 하면 2개, 묶음을 세는 정령이면 1개를 더 받아요.</li>
</ul>`;

const NS = "http://www.w3.org/2000/svg";
const PARTS = [["tree", "나무"], ["rock", "바위산"], ["field", "꽃밭"], ["house", "집"], ["water", "물"], ["animals", "동물"], ["spirits", "정령"], ["shrines", "샘터"], ["whispers", "속삭임"]];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const html = (cls, inner, tag = "div") => { const e = el(tag, cls); e.innerHTML = inner; return e; };

export function mount(root, api) {
  let v = null, room = null;
  let pinned = null;    // 손으로 고른, 들여다볼 사람
  let picked = null;    // 손에서 고른 토큰
  let chosen = null;    // 놓으려고 고른 카드
  let busy = false, power = 0.35, charge = null, scores = [];
  const timers = new Set();
  const people = el("div", "people"), market = el("div", "market"), tally = el("div", "tally");
  const map = el("div", "map"), held = el("div", "cards held"), shelf = el("div", "shelf");
  const dock = el("div", "dock"), minis = el("div", "minis"), result = el("div", "result"), sheet = el("div", "sheet");
  sheet.hidden = true;
  root.append(people, market, el("div", "field", map, tally), el("div", "side", held, shelf, minis), result, dock, sheet);

  const later = (ms, fn) => { const t = setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const mine = () => !busy && !v.over && !v.choosing && room.seat !== null && v.turn === room.seat;
  const nameOf = (s) => room.players[s].name;
  const card = (id) => v.cards[id];
  const watched = () => pinned ?? (v.over ? room.seat ?? 0 : v.turn);
  const cellNode = (c) => map.querySelector(`[data-cell="${c}"]`);
  const chip = (s) => people.children[s];
  // 앞 연출 때문에 새 상태가 늦게 그려지는 동안에는 옛 화면의 단추가 다시 눌리지 않게 한다
  let updates = 0, locked = false;
  const act = async (type, more = {}) => {
    if (locked) return false;
    const n = updates, ok = await api.act({ type, ...more });
    if (ok && n === updates) locked = true;
    return ok;
  };

  /* 땅 */
  function boardSvg(s, big) {
    const me = v.players[s], cubes = new Map(me.cubes), notes = new Map(me.notes), towers = new Map(me.towers.map((t) => [t[0], t]));
    const at = v.cells.map(([q, y2]) => [q * 75, y2 * 43.3 * SQUASH]);
    const xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
    const x0 = Math.min(...xs) - 52, y0 = Math.min(...ys) - 52, w = Math.max(...xs) + 52 - x0, h = Math.max(...ys) + 46 - y0;
    const order = at.map((_, i) => i).sort((a, b) => at[a][1] - at[b][1]);
    const cells = order.map((i) => {
      const stack = me.stacks[i], dry = v.board === "dry" && !v.wet.includes(i), t = towers.get(i);
      let inner = `<polygon points="${HEX}" class="ground${dry ? " dry" : ""}"/>`;
      if (dry && !stack) inner += `<path class="crack" d="M-26-6l14 6 6 14M-12 0l10-14M12 16l6-14 14-4M18 2l-8-12"/>`;
      inner += `<polygon points="${HEX_IN}" class="ring"/>`;
      const pet = cubes.get(i), leaf = stack.at(-1) === "L", top = topOf(stack) - (leaf ? 20 : 0);
      inner += `<g class="pile">${stack ? stackArt(stack, (pet && !leaf) || t) : ""}</g>`;
      if (t) inner += `<g class="spring" transform="translate(0 ${topOf(stack)})"><text y="${t[2].length ? -8 : 8}" font-size="30" text-anchor="middle">⛲</text></g>` + t[2].map((c, k) => animal(card(c).face, top + 8, `t${k}`)).join("");
      if (pet) inner += animal(card(pet).face, top);
      if (notes.has(i)) inner += note(top);
      const label = `${i + 1}번 칸, ${stack ? [...stack].map((k) => NAMES[k]).join(" 위 ") : "빈칸"}${pet ? `, ${card(pet).name}` : ""}`;
      return `<g ${big ? `data-cell="${i}"` : ""} class="cell" transform="translate(${at[i][0]} ${at[i][1]})" aria-label="${label}">${inner}</g>`;
    }).join("");
    return `<svg viewBox="${x0} ${y0} ${w} ${h}" ${big ? "" : 'aria-hidden="true"'}>${cells}</svg>`;
  }
  function drawMap() {
    const s = watched();
    map.innerHTML = boardSvg(s, true);
    map.style.setProperty("--seat", `var(--s${s})`);
    if (s !== room.seat) map.append(el("span", "whose", `${nameOf(s)}님의 땅`));
    const part = v.players[s].score;
    tally.replaceChildren(...PARTS.filter(([k]) => k in part).map(([k, name]) => el("span", part[k] ? "" : "zero", `${name} `, el("b", "", part[k]))));
    markCells();
  }
  // 지금 누를 수 있는 칸: 토큰을 놓을 칸, 또는 동물을 놓을 칸
  function targets() {
    if (!mine() || watched() !== room.seat) return { cells: [] };
    if (chosen && v.homes[chosen]) return { cells: v.homes[chosen], pets: true };
    if (v.hand.length) return { cells: v.spots[picked] ?? [] };
    return { cells: [...new Set(Object.values(v.homes).flat())], pets: true };
  }
  function markCells() {
    map.querySelectorAll(".cell.on").forEach((n) => n.classList.remove("on", "pets"));
    map.querySelectorAll(".hint").forEach((n) => n.remove());
    const { cells, pets } = targets();
    for (const c of cells) {
      const n = cellNode(c);
      n.classList.add("on");
      n.setAttribute("role", "button");
      n.setAttribute("tabindex", "0");
      if (!pets) continue;
      n.classList.add("pets");
      const id = homeCard(c), stack = v.players[room.seat].stacks[c], g = document.createElementNS(NS, "g");
      g.setAttribute("class", "hint");
      g.innerHTML = animal(card(id).face, topOf(stack) - 26);
      n.append(g);
    }
  }
  const homeCard = (c) => (chosen && v.homes[chosen]?.includes(c) ? chosen : Object.keys(v.homes).find((id) => v.homes[id].includes(c)));
  async function useCell(c, force = 0.35) {
    const { cells, pets } = targets();
    if (!cells.includes(c)) return;
    if (pets) { await act("settle", { card: homeCard(c), cell: c }); return; }
    power = force;
    await act("place", { token: picked, cell: c });
  }
  // 칸을 꾹 누르면 토큰이 떠오르고, 놓으면 떨어진다. 세기는 모습과 소리만 바꾼다.
  const cellOf = (e) => { const n = e.target.closest?.("[data-cell]"); return n ? +n.dataset.cell : null; };
  function letGo() {
    if (!charge) return 0;
    clearInterval(charge.timer);
    charge.ghost?.remove();
    const p = clamp((performance.now() - charge.from) / 900, 0.3, 1);
    charge = null;
    return p;
  }
  map.onpointerdown = (e) => {
    const c = cellOf(e), t = targets();
    if (c === null || !t.cells.includes(c) || charge) return;
    charge = { c, from: performance.now(), x: e.clientX, y: e.clientY };
    if (t.pets) return;
    const stack = v.players[room.seat].stacks[c], ghost = document.createElementNS(NS, "g");
    ghost.setAttribute("class", "lifting");
    ghost.innerHTML = stackArt(picked) + `<rect x="-30" y="26" width="60" height="9" rx="4.5" fill="#0009"/><rect class="bar" x="-28" y="28" width="0" height="5" rx="2.5" fill="#ffd44d"/>`;
    cellNode(c).append(ghost);
    const lift = () => {
      const p = clamp((performance.now() - charge.from) / 900, 0, 1), jig = p >= 1 && !calm() ? Math.sin(performance.now() / 20) * 2 : 0;
      ghost.setAttribute("transform", `translate(${jig} ${topOf(stack) - 26 - p * 46})`);
      ghost.querySelector(".bar").setAttribute("width", 56 * p);
    };
    lift();
    charge.ghost = ghost;
    let n = 0;
    charge.timer = setInterval(() => { if (!charge) return; lift(); if (++n % 3 === 0 && performance.now() - charge.from < 900) sfx("tick", n / 24); }, 32);
  };
  map.onpointermove = (e) => { if (charge && Math.hypot(e.clientX - charge.x, e.clientY - charge.y) > 24) letGo(); };
  map.onpointercancel = map.onpointerleave = letGo;
  map.onpointerup = () => { if (!charge) return; const { c } = charge; useCell(c, letGo()); };
  map.oncontextmenu = (e) => e.preventDefault();
  map.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { const c = cellOf(e); if (c !== null) { e.preventDefault(); useCell(c); } } };

  /* 사람들과 접시 */
  function drawPeople() {
    people.replaceChildren(...v.players.map((p, s) => {
      const b = button("", `person${v.turn === s ? " turn" : ""}${watched() === s ? " seen" : ""}`, () => { pinned = pinned === s ? null : s; sfx("tap"); draw(); });
      b.append(el("span", "name", nameOf(s) + (s === room.seat ? " (나)" : "")), el("b", "score", scores[s] ?? p.score.total));
      b.style.setProperty("--c", `var(--s${s})`);
      b.setAttribute("aria-label", `${nameOf(s)}, ${p.score.total}점, 땅 보기`);
      return b;
    }));
    minis.replaceChildren(...v.players.map((p, s) => {
      const b = button("", "mini", () => { pinned = s; draw(); });
      b.innerHTML = boardSvg(s, false);
      b.append(el("span", "", nameOf(s)));
      b.style.setProperty("--c", `var(--s${s})`);
      b.hidden = s === watched();
      return b;
    }));
  }
  function drawMarket() {
    const can = mine() && v.took === null;
    market.hidden = v.over;
    market.classList.toggle("open", can);
    market.replaceChildren(...v.market.map((tokens, i) => {
      const b = button("", "dish", () => act("tokens", { spot: i }));
      b.innerHTML = tokens.map(tokenSvg).join("");
      b.disabled = !can || !tokens.length;
      b.setAttribute("aria-label", tokens.length ? `${tokens.map((t) => NAMES[t]).join(", ")} 가져오기` : "빈 접시");
      return b;
    }), el("div", "bag", html("", "👝", "span"), el("small", "", v.bag)));
    market.lastChild.setAttribute("aria-label", `주머니에 남은 토큰 ${v.bag}개`);
  }

  /* 카드 */
  function face(id, placed = 0, cls = "") {
    const c = card(id), b = button("", `card ${c.group} ${cls}`);
    b.dataset.card = id;
    b.append(el("span", "title", c.name), html("pattern", patternSvg(c)));
    const foot = el("span", "foot");
    if (c.group === "shrine") foot.append(...[...c.pair].map((t) => dot(t)), el("b", "", "+3"));
    else if (c.group === "spirit") foot.append(el("span", "", "보너스"));
    else if (c.group === "whisper") foot.append(el("span", "", `♪ ${placed}/2`));
    else foot.classList.toggle("many", c.values.length > 4), foot.append(...c.values.map((n, i) => el("b", i < placed ? "got" : "", n)));
    b.append(foot);
    return b;
  }
  const dot = (t) => { const i = el("i", "dot"); i.style.background = COLORS[t]; i.title = NAMES[t]; return i; };
  function drawHeld() {
    const s = watched(), me = v.players[s];
    const slots = me.held.map(([id, placed]) => {
      const ready = mine() && s === room.seat && v.homes[id];
      const b = face(id, placed, `${ready ? "ready" : ""}${chosen === id ? " chosen" : ""}`);
      if (ready) b.append(el("span", "badge", "놓기"));
      b.onclick = () => {
        if (!ready) { open(id, placed); return; }
        if (v.homes[id].length === 1) { act("settle", { card: id, cell: v.homes[id][0] }); return; }
        chosen = chosen === id ? null : id;
        sfx("pick");
        draw();
      };
      return b;
    });
    if (slots.length < 4 && mine() && s === room.seat && !v.drafted && v.row.some(Boolean)) {
      slots.push(button("+ 카드 고르기", "slot add", () => shelf.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" })));
    }
    while (slots.length < 4) slots.push(el("div", "slot", "빈자리"));
    held.replaceChildren(...slots);
    held.hidden = v.over;
  }
  function drawShelf() {
    shelf.hidden = v.over;
    const row = (ids, kind) => el("div", `cards row-${kind}`, ...ids.map((id, i) => {
      if (!id) return el("div", "slot", "");
      const b = face(id);
      b.onclick = () => open(id, 0, kind, i);
      return b;
    }));
    const can = mine() && !v.drafted && v.players[room.seat].held.length < 4;
    shelf.replaceChildren(el("div", "label", "숲의 동물들", el("small", "", can ? "한 장 고를 수 있어요" : `남은 카드 ${v.pile}장`)), row(v.row, "card"));
    shelf.classList.toggle("open", can);
    if (v.shrines.length) shelf.append(el("div", "label", "샘터", el("small", "", mine() && !v.shrined ? "따로 한 장 고를 수 있어요" : "")), row(v.shrines, "shrine"));
  }
  // 카드를 크게 보고 고른다
  function open(id, placed, kind, i) {
    const c = card(id), says = {
      animal: () => [patternText(c), `놓을 때마다 ${c.values.join(" → ")}점`],
      trio: () => [patternText(c), `놓을 때마다 ${c.values.join(" → ")}점`],
      whisper: () => [patternText(c), "두 번 놓을 수 있어요. 혼자 있으면 2점, 동물과 같은 칸이면 5점"],
      spirit: () => [patternText(c), `놓으면 끝날 때 ${c.text}`],
      shrine: () => [`아래부터 ${[...c.order].map((t) => NAMES[t]).join(", ")} 순서로 쌓아요.`, `완성하면 맞닿은 ${[...c.pair].map((t) => NAMES[t]).join("·")}마다 3점`],
    }[c.group]();
    const acts = el("div", "acts", button("닫기", "plain", close));
    const mineNow = kind && mine(), full = mineNow && v.players[room.seat].held.length >= 4;
    if (kind === "spirit") acts.append(button("이 정령과 함께하기", "primary", () => { close(); act("spirit", { card: id }); }));
    else if (mineNow && !(kind === "card" ? v.drafted : v.shrined) && !full) acts.append(button("이 카드 고르기", "primary", () => { close(); act(kind, { spot: i }); }));
    if (mineNow && kind === "card" && v.players.length === 1 && !v.drafted && !v.swapped) acts.append(button("다른 카드로 바꾸기", "plain", () => { close(); act("swap", { spot: i }); }));
    const why = full ? "카드 4장이 꽉 찼어요. 한 장을 완성하면 고를 수 있어요." : mineNow && (kind === "card" ? v.drafted : v.shrined) ? "이번 차례에는 이미 골랐어요." : "";
    const box = el("div", "box", html("big", patternSvg(c)), el("div", "say", el("b", "", `${c.group === "animal" || c.group === "trio" ? c.face + " " : ""}${c.name}`), ...says.map((t) => el("p", "", t)), why ? el("p", "soft", why) : null), acts);
    sheet.replaceChildren(box);
    sheet.hidden = false;
    sfx("card");
  }
  function close() { sheet.hidden = true; }
  sheet.onclick = (e) => { if (e.target === sheet) close(); };

  /* 아래 조작판 */
  function drawDock() {
    dock.replaceChildren();
    dock.hidden = v.over;
    if (v.over) return;
    if (v.choosing) {
      if (!v.offer.length) { dock.append(el("p", "say", `${nameOf(v.turn)}님이 정령을 고르고 있어요.`)); return; }
      dock.append(el("p", "say", el("b", "", "함께할 정령을 골라 주세요")), el("div", "cards offer", ...v.offer.map((id) => { const b = face(id); b.append(el("small", "bless", card(id).text)); b.onclick = () => open(id, 0, "spirit"); return b; })));
      return;
    }
    const own = v.turn === room.seat;
    if (!own) {
      if (v.hand.length) dock.append(html("hand small", v.hand.map(tokenSvg).join("")));
      dock.append(el("p", "say", el("b", "", `${nameOf(v.turn)}님 차례예요`), pinned === null || room.seat === null ? "" : el("span", "soft", "가운데 이름을 다시 누르면 따라가요")));
      if (room.seat !== null) dock.append(button(watched() === room.seat ? "따라 보기" : "내 땅 보기", "plain small", () => { pinned = watched() === room.seat ? null : room.seat; draw(); }));
      return;
    }
    if (watched() !== room.seat) { dock.append(el("p", "say", "내 차례예요"), button("내 땅으로", "primary", () => { pinned = null; draw(); })); return; }
    const hand = el("div", "hand");
    v.hand.forEach((t) => {
      const b = button("", `tok${t === picked && !chosen ? " on" : ""}`, () => { picked = t; chosen = null; sfx("pick"); draw(); });
      b.innerHTML = tokenSvg(t);
      b.setAttribute("aria-label", `${NAMES[t]} 토큰`);
      b.setAttribute("aria-pressed", t === picked);
      drag(b, t);
      hand.append(b);
    });
    const homes = Object.keys(v.homes).length;
    const text = v.last ? "마지막 라운드! " : "";
    const say = el("p", "say");
    if (chosen) say.append(el("b", "", `${card(chosen).name}, 어디에 놓을까요?`), el("span", "soft", "빛나는 칸을 눌러 주세요"));
    else if (v.hand.length) say.append(el("b", "", `${text}${NAMES[picked]} 놓기`), el("span", "soft", "빛나는 칸을 꾹 누르면 쿵!"));
    else if (v.took === null) say.append(el("b", "", `${text}내 차례예요`), el("span", "soft", "위에서 접시 하나를 골라 주세요"));
    else say.append(el("b", "", homes ? "동물을 놓을 수 있어요!" : "다 놓았어요"), el("span", "soft", homes ? "빛나는 칸을 누르세요" : v.drafted || v.players[room.seat].held.length > 3 ? "차례를 마쳐 주세요" : "카드도 한 장 고를 수 있어요"));
    const undo = v.canUndo && button("↶", "plain undo", () => act("undo"));
    if (undo) { undo.setAttribute("aria-label", "되돌리기"); undo.append(el("span", "", "되돌리기")); }
    if (v.hand.length) dock.append(hand);
    dock.append(say, el("div", "acts", undo,
      v.took !== null && !v.hand.length ? button("차례 마치기", `primary${homes ? "" : " glow"}`, () => act("end")) : null));
  }
  // 손의 토큰을 땅으로 끌어다 놓기
  function drag(b, t) {
    let from = null, copy = null, over = null;
    b.onpointerdown = (e) => { from = [e.clientX, e.clientY]; b.setPointerCapture(e.pointerId); };
    b.onpointermove = (e) => {
      if (!from || (!copy && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 9)) return;
      if (!copy) {
        picked = t;
        chosen = null;
        markCells();
        copy = html("drag", tokenSvg(t));
        root.append(copy);
        b.classList.add("lifted");
        sfx("pick");
      }
      const up = e.pointerType === "touch" ? 44 : 6;
      copy.style.transform = `translate(${e.clientX - 32}px,${e.clientY - 32 - up}px)`;
      const n = document.elementFromPoint(e.clientX, e.clientY - up)?.closest?.(".cell.on");
      over?.classList.remove("near");
      over = n && map.contains(n) ? n : null;
      over?.classList.add("near");
    };
    b.onpointerup = b.onpointercancel = (e) => {
      from = null;
      if (!copy) return;
      copy.remove();
      copy = null;
      b.classList.remove("lifted");
      const c = over ? +over.dataset.cell : null;
      over = null;
      if (c !== null && e.type === "pointerup") useCell(c, 0.5);
      else later(0, draw);
    };
  }

  function draw() {
    if (picked === null || !v.hand.includes(picked)) picked = v.hand[0] ?? null;
    if (chosen && !v.homes[chosen]) chosen = null;
    drawPeople();
    drawMarket();
    drawMap();
    drawHeld();
    drawShelf();
    drawDock();
  }

  /* 연출. 먼저 새 상태를 그리고, 바뀐 것만 움직인다 */
  const spot = (s) => (watched() === s ? held : chip(s));
  function tag(node, text, cls = "") {
    const r = node.getBoundingClientRect(), m = map.getBoundingClientRect(), t = el("div", `gain ${cls}`, text);
    t.style.left = `${clamp(r.left + r.width / 2 - m.left, 50, m.width - 50)}px`;
    t.style.top = `${clamp(r.top - m.top, 30, m.height)}px`;
    map.append(t);
    later(950, () => t.remove());
  }
  function countUp(before) {
    v.players.forEach((p, s) => {
      const was = before.players[s].score.total;
      if (p.score.total !== was) { const b = chip(s).querySelector(".score"); b.textContent = p.score.total; pop(b); }
    });
  }
  // 휴대폰에서 카드를 보려고 내렸던 화면을 접시가 보이는 곳으로 올린다
  const home = () => scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" });
  function play(before, e) {
    const own = e.seat === room.seat;
    const old = {
      dish: market.children[e.spot]?.getBoundingClientRect(),
      row: shelf.querySelector(`.row-${e.type === "shrine" ? "shrine" : "card"}`)?.children[e.spot]?.getBoundingClientRect(),
      hand: [...dock.querySelectorAll(".hand .token")].map((n) => n.getBoundingClientRect()),
      card: held.querySelector(`[data-card="${e.card}"]`)?.getBoundingClientRect(),
    };
    scores = before.players.map((p) => p.score.total);
    if (own && pinned !== e.seat) pinned = null;
    draw();
    scores = [];
    const seen = watched() === e.seat;
    const step = {
      tokens() {
        sfx("whoosh");
        const to = [...dock.querySelectorAll(".hand .token")];
        e.tokens.forEach((t, i) => {
          const goal = to[i] ?? chip(e.seat);
          fly(html("", tokenSvg(t)).firstChild, old.dish, goal, { ms: 380, delay: i * 70, arc: 50, spin: 360, scope: root, hide: to[i] });
          later(380 + i * 70, () => sfx("tick", 0.3 + i * 0.3));
        });
        return own ? 380 : 620;
      },
      place() {
        if (!seen) { sfx("tick"); countUp(before); return 200; }
        const n = cellNode(e.cell), force = own ? power : 0.4, pile = n.querySelector(".pile");
        // 맨 위 토큰만 떨어지도록 아래층은 따로 둔다
        const stack = v.players[e.seat].stacks[e.cell], parts = [...pile.children].slice(stack.length - 1);
        const land = () => {
          sfx(force > 0.7 ? "slam" : "place", force);
          buzz(Math.round(10 + force * 40));
          shake(map, force * 0.55);
          if (e.token === "W") {
            const wave = document.createElementNS(NS, "g");
            wave.innerHTML = `<ellipse class="wave" rx="34" ry="25"/><ellipse class="wave two" rx="34" ry="25"/>`;
            n.append(wave);
            later(900, () => wave.remove());
          } else burst(pile, { colors: [COLORS[e.token], "#fff6d0"], count: 6 + Math.round(force * 12), spread: 34 + force * 60, size: 6 });
          const leafy = pile.querySelector(".leafy");
          if (leafy && !calm()) leafy.animate([{ transform: "scale(.1)" }, { transform: "scale(1.25,1.15)", offset: 0.6 }, { transform: "scale(1)" }], { duration: 480, easing: "ease-out" });
          countUp(before);
          if (e.shrine) { tag(n, `${card(e.shrine).name} 완성!`, "big"); sfx("good"); burst(n, { colors: ["#8fe3ff", "#fff"], count: 24, spread: 120 }); }
        };
        if (!calm()) for (const p of parts) {
          const base = p.getAttribute("transform")?.match(/-?[\d.]+/g)?.map(Number) ?? [0, 0];
          const y = (d, s = "") => ({ transform: `translate(${base[0]}px,${base[1] - d}px)${s}` });
          p.animate([{ ...y(own ? 40 + force * 60 : 130), easing: "ease-in", opacity: own ? 1 : 0.2 }, { ...y(0, " scale(1.12,.8)"), offset: 0.6, opacity: 1 }, { ...y(5), offset: 0.8 }, y(0)], { duration: 330 });
        }
        later(calm() ? 0 : 190, land);
        return e.shrine ? 1100 : own ? 330 : 520;
      },
      card() {
        if (own) home();
        const goal = (seen && held.querySelector(`[data-card="${e.card}"]`)) || chip(e.seat);
        sfx("card");
        fly(face(e.card), old.row, goal, { ms: 480, arc: 70, spin: own ? 0 : 360, scope: root, wrap: "cards", hide: seen ? goal : null }).then(() => { sfx("place", 0.2); if (seen) pop(goal, 1.12); });
        return own ? 420 : 700;
      },
      settle() {
        const c = card(e.card), n = seen ? cellNode(e.cell) : null;
        if (!n) { sfx("good"); countUp(before); return 300; }
        const pet = c.group === "whisper" ? n.querySelector(".note") : [...n.querySelectorAll(":scope > .pet")].at(-1);
        const runner = html("runner", c.group === "whisper" ? "🎵" : c.face);
        const land = () => {
          sfx("good");
          buzz([15, 30, 25]);
          burst(pet, { colors: ["#ffd44d", "#ff9d7a", "#fff"], count: 16, spread: 75 });
          if (!calm()) pet.querySelector(".petin")?.animate([{ transform: "scale(1.4,.6)" }, { transform: "translateY(-22px) scale(.9,1.15)", offset: 0.4 }, { transform: "scale(1.12,.88)", offset: 0.75 }, { transform: "none" }], { duration: 480 });
          const gain = v.players[e.seat].score.total - before.players[e.seat].score.total;
          tag(pet, e.done ? `${c.name} 완성! +${gain}` : gain ? `+${gain}` : "안녕!", e.done ? "big" : "");
          if (e.done) later(120, () => { sfx("coin"); burst(chip(e.seat), { count: 18 }); });
          countUp(before);
        };
        pet.style.visibility = "hidden";
        sfx("whoosh");
        const c0 = old.card ?? chip(e.seat).getBoundingClientRect(), size = pet.getBoundingClientRect().width;
        fly(runner, { left: c0.left + (c0.width - size) / 2, top: c0.top + 20, width: size, height: size }, pet, { ms: 520, arc: 90, spin: 360, scope: root }).then(() => { pet.style.visibility = ""; land(); });
        return e.done ? 1250 : own ? 700 : 1000;
      },
      end() {
        const dishes = v.players.length === 1 ? v.market.map((_, i) => i) : [e.spot];
        const bag = market.querySelector(".bag span");
        sfx("drum", 0.15);
        if (!calm()) bag.animate([0, -18, 16, -12, 8, 0].map((r) => ({ transform: `rotate(${r}deg)` })), { duration: 330 });
        dishes.forEach((d, k) => [...market.children[d].querySelectorAll(".token")].forEach((t, i) => {
          fly(t, bag, t, { ms: 340, delay: 230 + k * 90 + i * 80, arc: 46, spin: -360, scope: root, hide: t });
          later(560 + k * 90 + i * 80, () => sfx("tick", 0.2 + i * 0.3));
        }));
        v.row.forEach((id, i) => {
          if (!id || before.row[i] === id) return;
          const node = shelf.querySelector(".row-card").children[i], inner = [...node.childNodes];
          node.classList.add("back");
          node.replaceChildren();
          later(300, () => flip(node, () => { node.classList.remove("back"); node.replaceChildren(...inner); }));
          later(300, () => sfx("flip"));
        });
        if (v.last && !before.last) { api.toast("곧 끝나요! 이번이 마지막 라운드예요."); sfx("drum", 0.6); }
        if (mine() || v.turn === room.seat) later(620, () => { sfx("turn"); buzz(30); home(); });
        if (!calm()) map.animate([{ opacity: 0.2, transform: "translateX(24px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "ease-out" });
        return v.turn === room.seat ? 350 : 900;
      },
      undo() { sfx("flip"); countUp(before); return 150; },
      swap() { sfx("flip"); fly(face(e.card), old.row, market.querySelector(".bag span"), { ms: 380, spin: 200, scope: root, wrap: "cards" }); return 300; },
      spirit() { sfx("good"); burst(chip(e.seat), { colors: ["#c9f5a8", "#fff"], count: 14 }); return 350; },
    }[e.type];
    const ms = step ? step() : 0;
    chip(0) && v.players.forEach((_, s) => { if (e.type === "end" || e.type === "tokens" || e.type === "card") chip(s).querySelector(".score").textContent = v.players[s].score.total; });
    return ms;
  }

  /* 끝: 풍경마다 차례로 점수를 센다 */
  function finish(animate) {
    pinned = pinned ?? room.seat ?? v.winners[0] ?? 0;
    draw();
    const parts = PARTS.filter(([k]) => k in v.players[0].score), seats = v.players.map((_, s) => s);
    const title = el("h2"), table = el("table"), sum = el("tr", "sum", el("td", "", "합계"), ...seats.map(() => el("td", "", 0)));
    const head = el("tr", "", el("th"), ...seats.map((s) => { const h = el("th", v.winners.includes(s) ? "best" : "", nameOf(s)); h.style.setProperty("--c", `var(--s${s})`); return h; }));
    const rows = parts.map(([k, name]) => el("tr", "", el("td", "", name), ...seats.map((s) => el("td", "", v.players[s].score[k]))));
    table.append(head, ...rows, sum);
    result.replaceChildren(title, table);
    const total = seats.map(() => 0);
    const showSum = (i) => seats.forEach((s) => { total[s] += v.players[s].score[parts[i][0]]; sum.children[s + 1].textContent = total[s]; });
    const say = () => {
      const all = v.players[0].score.total;
      if (v.players.length === 1) title.textContent = `${all}점, 별 ${v.stars}개 ${"⭐".repeat(v.stars)}`;
      else {
        title.textContent = `${v.winners.map(nameOf).join(", ")}님이 이겼어요!`;
        const best = Math.max(...v.players.map((p) => p.score.total));
        if (v.players.filter((p) => p.score.total === best).length > v.winners.length) title.append(el("small", "", "같은 점수라 동물을 더 많이 놓은 쪽이 이겼어요."));
      }
    };
    if (!animate || calm()) { parts.forEach((_, i) => showSum(i)); say(); return 0; }
    title.textContent = "숲을 둘러보는 중…";
    result.scrollIntoView({ block: "nearest" });
    rows.forEach((r) => (r.style.opacity = 0));
    const each = 420;
    parts.forEach(([k], i) => later(500 + i * each, () => {
      rows[i].style.opacity = 1;
      rows[i].animate([{ transform: "translateX(-20px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 220 });
      showSum(i);
      sfx(seats.some((s) => v.players[s].score[k]) ? "coin" : "tap");
      const glow = k === "animals" ? v.players[watched()].cubes.map((c) => c[0]) : v.players[watched()].marks[k] ?? [];
      map.querySelectorAll(".glowing").forEach((n) => n.classList.remove("glowing"));
      for (const c of glow) cellNode(c)?.classList.add("glowing");
    }));
    const end = 500 + parts.length * each + 250;
    later(end, () => { map.querySelectorAll(".glowing").forEach((n) => n.classList.remove("glowing")); say(); pop(title, 1.1); });
    return end + 50;
  }

  return {
    update(view, r) {
      const before = v, last = view.log.at(-1);
      const fresh = before && last && last.n === (before.log.at(-1)?.n ?? 0) + 1;
      const same = before && last?.n === before.log.at(-1)?.n;
      v = view;
      room = r;
      updates++;
      locked = false;
      letGo();
      if (same) { drawPeople(); drawMap(); drawHeld(); drawDock(); return 0; }  // 접속 상태만 바뀜
      if (last?.seat === r.seat || v.over) close();
      if (v.turn === r.seat && pinned !== r.seat) pinned = null;
      if (v.over) return finish(!!before);
      result.replaceChildren();
      if (fresh) return play(before, last);
      draw();
      if (!before) scrollTo(0, 0);
      return 0;
    },
    destroy() { letGo(); timers.forEach(clearTimeout); },
  };
}
