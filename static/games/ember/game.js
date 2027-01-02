// 마지막 불씨 화면. 상태가 올 때마다 다시 그리고, 새 기록(log)을 하나씩 움직임으로 보여 준다.
import { el, button } from "/static/ui.js";
import { burst, buzz, calm, fly, pop, sfx, shake, wait } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import { CELLS, CENTER, GATES, RANGE, TERRAIN, icon, mark } from "./art.js";
import { LETTERS, REGIONS, SIDES, SKILL, TRIBES, about, bigIcon, face, need } from "./cards.js";
import { createDrag } from "./drag.js";

const GIFTS = { 3: ["+1", "동전 1개"], 6: ["♟", "아무 땅에 부대 1"], 9: ["↻", "한 번 더"], 12: ["✕", "상대 망루 하나 무너뜨리기"] };
const HOW = { path: ["불씨가 샛별봉에 닿았어요", "그림자가 불씨를 따라잡았어요"], tribes: ["여섯 종족이 모두 한편이 되었어요"], land: ["일곱 땅에 모두 깃발을 꽂았어요"], end: ["더 많은 땅을 지켰어요"] };
export const width = 1180;

export const rules = `<ul>
  <li>세상의 불이 모두 꺼졌어요. 여명은 마지막 불씨를 샛별봉으로 나르고, 그믐은 그 불씨를 삼키려고 뒤쫓아요. 편은 판마다 무작위이고 그믐이 먼저 해요.</li>
  <li>차례마다 하나를 해요: 덮이지 않은 카드를 가져와 <b>쓰거나 팔기</b>, 또는 <b>명소</b> 차지하기.</li>
  <li>카드 값은 재주 그림이에요. 모자란 재주는 하나에 동전 1개로 때워요. 재주는 써도 없어지지 않아요. 여러 재주가 함께 그려진 카드는 그 가운데 하나로만 써요.</li>
  <li>카드 귀퉁이의 표식이 전에 쓴 카드의 표식과 같으면 공짜예요.</li>
  <li>팔면 1장에서는 1개, 2장에서는 2개, 3장에서는 3개의 동전을 받아요.</li>
  <li><b>길 승리</b>: 불씨가 14칸을 가면 여명이, 그림자가 14칸을 가면 불씨를 따라잡아 그믐이 바로 이겨요. 불씨가 가면 그림자도 실려 가서, 둘 사이는 좁아지기만 해요.</li>
  <li>길의 3, 6, 9, 12번째 칸에서 동전 1개, 아무 땅에 부대 1개, 한 번 더, 상대 망루 하나 무너뜨리기를 받아요.</li>
  <li><b>종족 승리</b>: 서로 다른 여섯 종족을 모으면 바로 이겨요. 같은 종족이 둘이 되면 그 종족의 징표 둘 가운데 하나를, 서로 다른 셋이 되면 한 번만 세 종족의 맨 위 징표 가운데 하나를 골라요.</li>
  <li><b>땅 승리</b>: 일곱 땅에 모두 부대나 망루가 있으면 바로 이겨요. 한 땅에서 만난 두 편의 부대는 하나씩 함께 사라져요. 망루는 싸우지 않아요.</li>
  <li>명소는 그 땅에 망루를 세우고 효과를 줘요. 내 망루 수만큼 동전이 더 들어요.</li>
  <li>3장이 끝날 때까지 승부가 안 나면 더 많은 땅에 있는 편이 이겨요. 같으면 함께 이겨요.</li>
  <li><b>확장 동료와 기운</b>: 비밀 동료 셋과 기운 1을 받아요. 차례마다 한 번, 기운 1로 부르고 나중에 기운 2로 떠나보내며 효과를 써요. 기운은 별이 놓인 카드를 뒤집으면 얻어요.</li>
  <li>카드는 꾹 눌러 내 자리로 끌어다 놓거나, 눌러서 자세히 본 뒤 골라요. 부대도 지도에서 끌어 옮길 수 있어요.</li>
</ul>`;

export function mount(root, api) {
  let v = null, room = null, before = null, shown = null, run = 0, dead = false;
  let tab = "cards", sheet = null, origin = null, askKey = "", held = null, landed = null;
  const stage = el("div", ""), over = el("div", ""), layer = el("div", "e-fx");
  root.append(stage, over, layer);
  const find = (s) => stage.querySelector(s);
  const me = () => room.seat ?? 0;
  const mine = () => !v.over && room.seat !== null && v.turn === room.seat;
  const name = (s) => room.players[s].name;
  const busy = () => shown !== null;
  const redraw = () => { if (!dead) draw(); };
  const now = () => shown ?? snapshot(v);
  const snapshot = (x) => ({
    units: x.people.map((p) => [...p.units]), forts: x.people.map((p) => [...p.forts]),
    step: x.people.map((p) => p.step), coins: x.people.map((p) => p.coins),
    have: x.people.map(({ skills, choices, tribes, tribeCount }) => ({ skills, choices, tribes, tribeCount })),
    chapter: x.chapter, hidden: new Map(),
  });
  // 세 갈래 승리까지 얼마나 왔는지
  const goals = (x, s) => ({
    path: [x.step[s], v.track, "길"], tribes: [x.have[s].tribeCount, 6, "종족"],
    land: [REGIONS.filter((_, r) => x.units[s][r] || x.forts[s][r]).length, 7, "땅"],
  });
  const close = { path: 3, tribes: 1, land: 1 };  // 이만큼 남으면 위험하다

  async function send(action) {
    const ok = await api.act(action);
    if (ok) { sheet = origin = null; redraw(); }
    return ok;
  }

  /* 그리기 */
  function person(s) {
    const p = v.people[s], here = now(), own = here.have[s];
    const stat = (i, n, label, key) => { const e = el("span", "e-stat", icon(i), n); e.title = label; e.dataset[key] = s; e.setAttribute("aria-label", `${label} ${n}`); return e; };
    const box = button("", `e-person s${p.side}${v.turn === s ? " turn" : ""}`, () => { sheet = { who: s }; redraw(); });
    box.dataset.person = s;
    const have = el("div", "e-have",
      ...LETTERS.map((l, k) => { const e = el("span", own.skills[k] ? "" : "none", icon(l), own.skills[k] || null); e.dataset.skill = `${s}/${l}`; e.title = SKILL[l]; return e; }),
      ...own.choices.map((c) => el("span", "two", ...[...c].map((x) => icon(x)))), el("i", "gap"),
      ...TRIBES.map((_, k) => { const e = el("span", own.tribes[k] ? "" : "none", icon(`tribe${k}`), own.tribes[k] > 1 ? own.tribes[k] : null, p.tokens.some((t) => t.tribe === k) && el("i", "e-has", "★")); e.title = TRIBES[k]; e.dataset.tribe = `${s}/${k}`; return e; }));
    box.append(el("div", "e-line", el("b", "", icon(`side${p.side}`), avatar(room.players[s]), ` ${name(s)}${s === room.seat ? " (나)" : ""}`),
      stat("coin", here.coins[s], "동전", "coin"), v.allies && stat("power", p.power, "기운", "power"),
      el("span", "e-goals", ...Object.entries(goals(here, s)).map(([key, [n, all, label]]) => {
        const g = el("span", `e-goal${all - n <= close[key] ? " near" : ""}`, el("small", "", label), ` ${n}`, el("small", "", `/${all}`));
        g.style.setProperty("--got", `${(n / all) * 100}%`);
        g.dataset.goal = `${s}/${key}`;
        return g;
      }))), have);
    return box;
  }

  function track() {
    const long = v.track * 2, at = (k) => `${(k / long) * 100}%`, here = now();
    const box = el("div", "e-track");
    box.innerHTML = RANGE;
    box.append(el("div", "e-rail"));
    const e = v.people.findIndex((p) => p.side === 0);
    // 불씨는 가운데에서 떠나고, 그림자는 불씨와 함께 실려 간다. 그래서 그림자의 선물도 불씨를 따라 움직인다
    const gap = v.track - here.step[1 - e];
    if (gap <= 4 && !v.over) box.classList.add("near");
    const fire = v.track + here.step[e], spot = [fire, here.step[e] + here.step[1 - e]], start = [v.track, here.step[e]];
    for (let k = 0; k <= long; k++) { const d = el("i", `e-spot${k === long ? " end" : ""}`, k === long ? "★" : null); d.style.left = at(k); box.append(d); }
    for (const side of [0, 1]) for (const k of Object.keys(GIFTS).map(Number)) {
      if (here.step[side ? 1 - e : e] >= k) continue;
      const g = el("i", `e-gift s${side}${side ? " up" : ""}`, GIFTS[k][0]);
      g.style.left = at(start[side] + k);
      g.title = `${SIDES[side]}: ${GIFTS[k][1]}`;
      box.append(g);
    }
    for (const side of [1, 0]) {
      const s = side ? 1 - e : e, m = el("span", "e-run", icon(`side${side}`), v.people[s].jam > 0 && el("b", "e-jam", v.people[s].jam));
      m.style.left = at(spot[side]);
      m.dataset.run = s;
      box.append(m);
    }
    box.setAttribute("aria-label", `불씨는 샛별봉까지 ${v.track - here.step[e]}칸, 그림자는 불씨까지 ${v.track - here.step[1 - e]}칸`);
    box.setAttribute("role", "img");
    return box;
  }

  function cardNode(c, s) {
    const b = button("", `e-card ${c.kind}${s?.free ? " free" : ""}`, () => { sheet = { slot: v.slots.indexOf(s) }; sfx("tap"); redraw(); });
    b.append(face(c), need(c));
    if (s && v.forced?.slot === v.slots.indexOf(s)) b.append(el("span", "e-tag no", v.forced.sell ? "팔기만" : "정해짐"));
    else if (s?.free && s.price !== undefined && !v.over) {
      const can = s.price <= v.people[room.seat].coins;
      b.append(el("span", `e-tag ${can ? "ok" : "no"}`, s.price ? `동전 ${s.price}` : "공짜"));
    }
    b.setAttribute("aria-label", `${c.name}. ${about(c)}`);
    return b;
  }
  function deck() {
    const here = now(), dealt = here.chapter === v.chapter;
    const wide = innerWidth >= 900, rows = Math.max(...v.slots.map((s) => s?.row ?? 0), v.chapter === 2 ? 6 : 4);
    const h = wide ? 78 : 66, gap = wide ? (rows > 4 ? 50 : 60) : rows > 4 ? (innerHeight < 740 ? 29 : 42) : innerHeight < 640 ? 44 : 50;
    const box = el("div", `e-deck${mine() && ((!v.acted && !v.ask) || ["toss", "force"].includes(v.ask?.kind)) ? " mine" : ""}`);
    box.style.height = `${gap * rows + h + 2}px`;
    v.slots.forEach((s, i) => {
      if (!s || !dealt) return;
      let e;
      const hidden = here.hidden.has(i);
      if (s.card && !hidden) e = cardNode(s.card, s);
      else { e = el("div", "e-card down", (hidden ? here.hidden.get(i) : s.charm) ? icon("power") : null); e.setAttribute("aria-label", s.charm ? "기운이 놓인 뒤집힌 카드" : "뒤집힌 카드"); }
      e.style.left = `${50 + s.x * (100 / 12)}%`;
      e.style.top = `${s.row * gap}px`;
      e.dataset.slot = i;
      box.append(e);
    });
    return box;
  }
  function sites() {
    return el("div", "e-sites", ...v.sites.map((t) => {
      const barred = room.seat !== null && v.people[room.seat].barred.includes(t.region), can = !barred && (t.price === null || t.price <= v.people[me()].coins);
      const b = button("", "e-site", () => { sheet = { region: t.region }; sfx("tap"); redraw(); });
      b.append(el("span", "", icon("fort"), ` ${t.name}`), need({ ...t, price: 0 }), el("small", can ? "" : "no", barred ? "막혔어요" : t.price === null ? REGIONS[t.region] : `${REGIONS[t.region]} · ${t.price ? `동전 ${t.price}` : "공짜"}`));
      b.dataset.site = t.region;
      return b;
    }));
  }

  // 지금 지도에서 누를 수 있는 땅
  function targets() {
    if (!mine() || !v.ask || busy()) return [];
    const { kind, values } = v.ask;
    if (kind === "move") return origin === null ? [...new Set(values.map((m) => m[0]))] : values.filter((m) => m[0] === origin).map((m) => m[1]);
    return ["units", "kill", "killall", "raze"].includes(kind) ? values : [];
  }
  function touch(r) {
    if (!targets().includes(r)) { if (origin !== null) { origin = null; redraw(); } return; }
    if (v.ask.kind === "move") {
      if (origin === null) { origin = r; sfx("pick"); redraw(); } else send({ type: "pick", value: [origin, r] });
    } else send({ type: "pick", value: r });
  }
  function map() {
    const box = el("div", "e-map"), can = targets(), here = now();
    box.innerHTML = `<svg viewBox="0 0 360 222">${CELLS.map((d, r) => `<path class="e-cell r${r}${can.includes(r) ? " can" : ""}${origin === r ? " from" : ""}" data-r="${r}" d="${d}"${can.includes(r) ? ` role="button" tabindex="0" aria-label="${REGIONS[r]}"` : ""}/>`).join("")}${TERRAIN}</svg>`;
    box.querySelectorAll(".e-cell").forEach((c) => {
      c.onclick = () => touch(+c.dataset.r);
      if (mine() && !busy() && v.ask?.kind === "move") grab(c, +c.dataset.r);
      c.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); touch(+c.dataset.r); } };
    });
    REGIONS.forEach((label, r) => {
      const row = el("span", "");
      row.dataset.zone = r;
      for (const s of [0, 1]) {
        const k = `s${v.people[s].side}`;
        if (here.forts[s][r]) { const f = el("i", `e-fort ${k}`, icon("fort")); f.dataset.fort = `${s}/${r}`; row.append(f); }
        if (here.units[s][r]) { const u = el("i", `e-unit ${k}`, here.units[s][r]); u.dataset.unit = `${s}/${r}`; row.append(u); }
      }
      const z = el("div", "e-zone", el("b", "", label), row);
      z.style.left = `${CENTER[r][0] / 3.6}%`; z.style.top = `${CENTER[r][1] / 2.22}%`;
      box.append(z);
    });
    const choosing = mine() && v.ask?.kind === "block" && !busy();
    for (const [key, at] of Object.entries(GATES)) {
      const [a, b] = key.split("-").map(Number), closed = v.blocks.filter(([e]) => e[0] === a && e[1] === b);
      if (!closed.length && !choosing) continue;
      const g = choosing ? button("", "e-gate can", () => send({ type: "pick", value: [a, b] })) : el("i", "e-gate");
      g.append(closed.length ? "✕" : "·");
      if (closed.length) g.classList.add(`s${v.people[1 - closed[0][1]].side}`);
      g.style.left = `${at[0] / 3.6}%`; g.style.top = `${at[1] / 2.22}%`;
      g.title = `${REGIONS[a]}, ${REGIONS[b]} 사이 길목`;
      g.setAttribute("aria-label", g.title);
      box.append(g);
    }
    return box;
  }

  // 말을 집어 땅에 놓기. from이 null이면 새로 놓는 부대
  function grab(node, from) {
    node.onpointerdown = (ev) => {
      if (!ev.isPrimary || ev.button || held) return;
      const { kind, values, count } = v.ask, to = kind === "move" ? values.filter((m) => m[0] === from).map((m) => m[1]) : values;
      if (!to.length) return;
      let piece = null, over = null;
      const at = (e) => { const c = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".e-cell"); return c && to.includes(+c.dataset.r) ? c : null; };
      const move = (e) => {
        if (!piece) {
          if (Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < 8) return;
          piece = el("i", `e-unit e-held s${v.people[room.seat].side}`, kind === "move" ? 1 : count);
          layer.append(piece);
          stage.querySelectorAll(".e-cell").forEach((c) => { c.classList.toggle("can", to.includes(+c.dataset.r)); c.classList.toggle("from", +c.dataset.r === from); });
          sfx("pick"); buzz(15);
        }
        piece.style.transform = `translate(${e.clientX}px, ${e.clientY - (e.pointerType === "mouse" ? 0 : 34)}px) translate(-50%, -50%)`;
        const c = at(e);
        if (c === over) return;
        over?.classList.remove("over"); c?.classList.add("over");
        if (c) sfx("tap");
        over = c;
      };
      const end = () => {
        held = null;
        removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", cancel);
        piece?.remove();
      };
      const cancel = () => { end(); if (piece) redraw(); };
      const up = async (e) => {
        const c = piece && at(e);
        end();
        if (!piece) return;
        origin = null;
        if (!c) { redraw(); return; }
        const r = +c.dataset.r;
        landed = { x: e.clientX, y: e.clientY - 20, w: 34, h: 34 };
        if (!await send({ type: "pick", value: kind === "move" ? [from, r] : r })) { landed = null; redraw(); }
      };
      held = cancel;
      addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", cancel);
    };
  }

  /* 카드 끌어다 놓기 */
  function zones(e) {
    const slot = +e.dataset.slot, s = v.slots[slot];
    if (!s?.card || !s.free || !mine() || busy()) return null;
    if (["toss", "force"].includes(v.ask?.kind)) return [{ act: "aim", ok: true, title: v.ask.kind === "toss" ? "여기에 놓아 치우기" : "상대에게 떠넘기기" }];
    const order = v.forced?.seat === room.seat ? v.forced : null;
    if (v.ask || v.acted || (order && order.slot !== slot)) return null;
    const money = (sign, n) => el("span", "", icon("coin"), ` ${sign}${n}`), can = s.price <= v.people[room.seat].coins && !order?.sell;
    return [
      { act: "play", ok: can, title: order?.sell ? "팔기만 돼요" : can ? "쓰기" : "동전이 모자라요", more: s.price ? money("−", s.price) : el("span", "", "공짜!") },
      { act: "sell", ok: true, title: "팔기", more: money("+", v.sell) },
    ];
  }
  const drag = createDrag({ stage, layer, h: el, zones, home: () => find(".e-dock"), drop: (act, e) => {
    const slot = +e.dataset.slot;
    return send(act === "aim" ? { type: "pick", value: slot } : { type: "take", slot, how: act });
  } });
  const still = (ev) => { if (held) ev.preventDefault(); };
  stage.addEventListener("touchmove", still, { passive: false });

  function prompt() {
    const ask = v.ask, go = (b) => b;
    if (v.over) {
      const [w] = v.winners, two = v.winners.length > 1, how = HOW[v.how];
      return [two ? "땅의 수가 같아서 함께 이겼어요!" : `${name(w)} 승리! ${v.how === "path" ? how[v.people[w].side] : how[0]}.`];
    }
    if (!mine()) {
      const at = v.ask?.kind, what = ["units", "move"].includes(at) ? "부대를 어디로 보낼지" : at === "token" || at === "top" || at === "anytribe" ? "어떤 징표를 받을지" : at && "무엇을 할지";
      return [what ? `${name(v.turn)}님이 ${what} 고르고 있어요.` : `${name(v.turn)}님 차례예요.${last() ? ` ${last()}` : ""}`];
    }
    if (ask) {
      const n = ask.count, text = {
        units: `부대 ${n}개를 놓을 땅을 고르세요.`, move: origin === null ? `옮길 부대가 있는 땅을 고르세요. (${n}번 남음)` : "옮겨 갈 이웃 땅을 고르세요.",
        kill: `없앨 상대 부대를 고르세요. (${n}번 남음)`, killall: "상대 부대를 모두 없앨 땅을 고르세요.", raze: "무너뜨릴 상대 망루를 고르세요.",
        toss: "치울 카드를 고르세요.", force: "상대가 다음에 가져갈 카드를 고르세요.", block: "막을 길목을 지도에서 고르세요.",
        token: "징표 하나를 고르세요.", revive: "공짜로 쓸 카드를 고르세요.", grey: "버릴 상대 재주 카드를 고르세요.", steal: "빼앗을 상대 재주 카드를 고르세요.", forget: "버릴 상대 징표를 고르세요.",
        fate: "어느 장의 카드를 뽑을까요?", mix: `하나를 고르세요.${n > 1 ? ` (${n}번 남음)` : ""}`, anytribe: "징표를 볼 종족을 고르세요.", top: "맨 위 징표를 받을 종족을 고르세요.",
        lockstack: "상대가 못 가져갈 징표를 고르세요.", locksite: "상대가 못 차지할 명소를 고르세요.", freesite: "공짜로 차지할 명소를 고르세요.", copy: "따라 할 상대 동료를 고르세요.",
      }[ask.kind];
      const out = [text];
      if (ask.kind === "units") { const pile = el("i", `e-unit e-supply s${v.people[room.seat].side}`, n); pile.title = "끌어서 땅에 놓으세요"; grab(pile, null); out.push(pile); }
      if (ask.items.some(Boolean) && !sheet) out.push(go(button("고르기", "primary", () => { sheet = { ask: true }; redraw(); })));
      if (ask.skip) out.push(button("그만", "plain", () => send({ type: "pick", value: null })));
      return out;
    }
    const call = v.callable.length > 0 && button("동료", "plain", () => { sheet = { allies: true }; redraw(); });
    if (v.acted) return ["동료를 부를 수 있어요.", call, button("차례 마치기", "primary", () => send({ type: "end" }))];
    if (v.forced?.seat === room.seat) return [`상대가 정한 카드를 ${v.forced.sell ? "팔아야" : "가져와야"} 해요.`, call];
    return ["카드를 끌어 여기에 놓거나, 명소를 차지하세요.", call];
  }
  function last() {
    const e = v.log.findLast((x) => ["play", "sell", "site"].includes(x.t));
    if (!e) return "";
    if (e.t === "site") return `(${name(e.seat)}: 명소를 차지했어요)`;
    return `(${name(e.seat)}: ${v.cards[e.card].name} ${e.t === "play" ? "쓰기" : "팔기"})`;
  }

  function draw() {
    const foe = 1 - me(), [msg, ...acts] = prompt(), y = scrollY;
    const line = el("p", "", busy() ? "…" : msg);
    line.setAttribute("aria-live", "polite");
    const pick = (t, label) => button(label, tab === t ? "on" : "", () => { tab = t; redraw(); });
    stage.replaceChildren(el("div", `e-game tab-${tab}`,
      person(foe), track(),
      el("div", "e-tabs", pick("cards", `${now().chapter + 1}장 카드`), pick("land", "지도와 명소")),
      el("div", "e-board",
        el("div", "e-cards", deck()),
        el("div", "e-land", map(), sites(), el("div", "e-out", el("span", "", `남은 부대: ${[me(), foe].map((s) => `${name(s)} ${v.people[s].left}`).join(", ")}`),
          el("small", "", "같은 땅에서 만난 부대는 하나씩 함께 사라져요. 일곱 땅에 모두 있으면 이겨요.")))),
      el("div", "e-dock", person(me()), el("div", `e-bar${mine() && !busy() ? " mine" : ""}`, line, ...(busy() ? [] : acts)))));
    if (scrollY !== y) scrollTo(0, y);
    drawSheet();
  }

  /* 아래에서 올라오는 창 */
  function drawSheet() {
    over.replaceChildren();
    if (!sheet) return;
    const box = el("div", "e-sheet"), close = () => { sheet = null; redraw(); };
    const free = mine() && !v.ask && !v.acted, act = el("div", "e-act", button("닫기", "plain", close));
    const item = (i, title, text, right) => el("div", "e-item", i, el("span", "", el("b", "", title), el("small", "", text)), right);
    if (sheet.slot !== undefined) {
      const s = v.slots[sheet.slot], c = s?.card;
      if (!c) { sheet = null; return; }
      const aim = mine() && { toss: "치우기", force: "이 카드로 정하기" }[v.ask?.kind], coins = room.seat !== null ? v.people[room.seat].coins : 0;
      box.append(el("h3", "", bigIcon(c), c.name), el("p", "", about(c)),
        el("div", "e-cost", el("small", "", "값"), need(c), s.price !== undefined && el("small", "", s.linked ? "표식이 이어져 공짜예요" : s.price ? `재주를 빼고 동전 ${s.price}개를 내요` : "내 재주로 충분해요")));
      if (c.gives) box.append(el("small", "", `${mark(c.gives)} 다음 장에서 같은 표식의 카드를 공짜로 써요.`));
      if (c.via) box.append(el("small", "", `${mark(c.via)} 이 표식을 가졌으면 공짜예요.`));
      if (!s.free) box.append(el("small", "", "아직 다른 카드에 덮여 있어요."));
      if (s.free && aim) act.append(button(aim, "primary", () => send({ type: "pick", value: sheet.slot })));
      const order = v.forced?.seat === room.seat ? v.forced : null;
      if (order && order.slot !== sheet.slot && free) box.append(el("small", "", "이번 차례에는 상대가 정한 카드만 가져올 수 있어요."));
      else if (s.free && free) {
        const play = button(s.price ? `쓰기 (동전 ${s.price})` : "공짜로 쓰기", "primary", () => send({ type: "take", slot: sheet.slot, how: "play" }));
        play.disabled = s.price > coins || order?.sell;
        act.append(button(`팔기 (+${v.sell})`, "plain", () => send({ type: "take", slot: sheet.slot, how: "sell" })), play);
      }
    } else if (sheet.region !== undefined) {
      const t = v.sites.find((x) => x.region === sheet.region);
      if (!t) { sheet = null; return; }
      box.append(el("h3", "", icon("fort"), t.name), el("p", "", `${REGIONS[t.region]}에 망루를 세우고, ${t.text}.`),
        el("div", "e-cost", el("small", "", "값"), need({ ...t, price: 0 }), t.price !== null && el("small", "", `지금 동전 ${t.price}개 (내 망루 하나마다 1개씩 더)`)));
      const barred = room.seat !== null && v.people[room.seat].barred.includes(t.region);
      if (barred) box.append(el("small", "", "상대 동료가 막아 두어 차지할 수 없어요."));
      else if (free && v.forced?.seat !== room.seat) {
        const b = button(t.price ? `차지하기 (동전 ${t.price})` : "공짜로 차지하기", "primary", () => send({ type: "site", region: t.region }));
        b.disabled = t.price > v.people[room.seat].coins;
        act.append(b);
      }
    } else if (sheet.who !== undefined) {
      const p = v.people[sheet.who];
      box.append(el("h3", "", icon(`side${p.side}`), `${name(sheet.who)} · ${SIDES[p.side]}`), el("p", "", p.side ? "그림자로 불씨를 뒤쫓아요." : "불씨를 샛별봉으로 날라요."));
      const list = el("div", "e-list", ...p.tokens.map((t) => item(icon(`tribe${t.tribe}`), t.name, t.text)),
        ...p.out.map((a) => item(icon("ally"), a.name, `떠나보낼 때: ${a.leave}`)),
        ...(Array.isArray(p.hand) ? p.hand.map((a) => item(icon("ally"), `${a.name} (숨음)`, `부를 때: ${a.enter} / 떠나보낼 때: ${a.leave}`)) : []));
      if (!Array.isArray(p.hand) && p.hand) list.append(item(icon("ally"), `숨은 동료 ${p.hand}명`, "부르기 전에는 알 수 없어요"));
      if (list.children.length) box.append(list);
      const links = p.cards.filter((c) => c.gives).map((c) => mark(c.gives));
      const shut = [...p.locked.map((k) => `${TRIBES[k]} 징표`), ...p.barred.map((x) => `${REGIONS[x]}의 명소`)];
      if (shut.length) box.append(el("p", "", `상대가 막은 것: ${shut.join(", ")}`));
      if (links.length) box.append(el("p", "", `표식: ${links.join("  ")}`));
      box.append(el("small", "", p.cards.length ? `쓴 카드: ${p.cards.map((c) => c.name).join(", ")}` : "아직 쓴 카드가 없어요."));
    } else if (sheet.allies && mine()) {
      const p = v.people[room.seat];
      const row = (a, out) => { const b = button(out ? "보내기 2" : "부르기 1", "primary", () => send({ type: "ally", ally: a.id })); b.disabled = !v.callable.includes(a.id); return item(icon("ally"), a.name, `부를 때: ${a.enter} / 떠나보낼 때: ${a.leave}`, b); };
      box.append(el("h3", "", icon("power"), `동료 (기운 ${p.power})`), el("p", "", "차례마다 한 번, 기운 1로 부르거나 앞에 있는 동료를 기운 2로 떠나보내요."),
        el("div", "e-list", ...p.hand.map((a) => row(a, false)), ...p.out.map((a) => row(a, true))));
    } else if (sheet.ask && mine() && v.ask) {
      box.append(el("h3", "", prompt()[0]));
      box.append(el("div", "e-list", ...v.ask.items.map((x) => {
        const b = button("", "e-item", () => send({ type: "pick", value: x.value })), c = x.card;
        b.append(c ? bigIcon(c) : icon(x.icon), el("span", "", el("b", "", c ? c.name : x.name), el("small", "", c ? about(c) : x.text)));
        return b;
      })));
    } else { sheet = null; return; }
    box.append(act);
    const back = el("div", "e-back", box);
    back.onclick = (e) => { if (e.target === back) close(); };
    over.append(back);
  }

  /* 움직임 */
  function banner(ms, side, ...kids) {
    const b = el("div", `e-banner${side == null ? "" : ` s${side}`}`, ...kids);
    root.append(b);
    b.animate([{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "scale(1.06)", offset: 0.15 }, { opacity: 1, transform: "scale(1)", offset: 0.82 }, { opacity: 0, transform: "translateY(-20px)" }], { duration: ms, fill: "both", easing: "ease-out" }).finished.catch(() => {}).then(() => b.remove());
    return b;
  }
  function float(at, text) {
    const r = at?.getBoundingClientRect();
    if (!r?.width) return;
    const f = el("span", "e-float", text);
    f.style.left = `${r.left + r.width / 2}px`; f.style.top = `${r.top}px`;
    root.append(f);
    f.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-44px)" }], { duration: 900, easing: "ease-out" }).finished.catch(() => {}).then(() => f.remove());
  }
  const ON_LAND = new Set(["units", "move", "kill", "raze", "fort", "site"]);
  const TIME = { play: 560, sell: 480, site: 1000, units: 620, move: 480, kill: 480, raze: 700, fort: 600, coins: 380, drain: 420, step: 700, token: 1200, ally: 1400, again: 700, reveal: 320, chapter: 1800, revive: 850, grey: 850, forget: 850, toss: 560, say: 1200, power: 350, win: 1600 };
  // 내가 한 일은 짧게, 상대가 한 일은 읽을 수 있게 길게 보여 준다
  const SLOW = { play: 1500, sell: 1000, toss: 1200 };
  const lengthOf = (e) => ((e.seat !== room.seat && SLOW[e.t]) || (TIME[e.t] ?? 0)) + (e.lost?.some(Boolean) ? 330 : 0);

  function clash(zone, e, power) {
    if (!e.lost.some(Boolean)) return;
    sfx("slam", 1); buzz([20, 40, 30]);
    burst(zone, { colors: ["#ffb04a", "#ff6a4d", "#fff"], count: 18, spread: 80 });
    shake(find(".e-map"), 0.4 + power * 0.5);
    float(zone, `${e.lost.map((n, s) => (n ? `${SIDES[v.people[s].side]} −${n}` : "")).filter(Boolean).join("  ")}`);
  }
  // 기록 하나를 보여 준다. shown을 조금씩 고쳐서 결과가 미리 새지 않게 한다. k는 빠르기.
  async function show(e, old, k) {
    const s = e.seat, foe = 1 - s, side = v.people[s].side, t = lengthOf(e) * k, zone = () => find(`[data-zone="${e.region}"]`);
    const home = () => find(`[data-person="${s}"]`), purse = (x) => find(`[data-coin="${x}"]`);
    const token = (cls, ...kids) => el("i", `${cls} s${side}`, ...kids);
    const small = (x) => { const r = x instanceof Element ? x.getBoundingClientRect() : x; return r && { left: r.left + r.width / 2 - 12, top: r.top + r.height / 2 - 12, width: r.width && 24, height: 24 }; };
    const coin = (n, a, b) => { const from = small(a), to = small(b); for (let i = 0; i < Math.min(n, 6); i++) fly(icon("coin"), from, to, { ms: 330 * k + 60, delay: i * 45, scope: root }); if (n) sfx("coin"); };
    if (ON_LAND.has(e.t) && tab !== "land") { tab = "land"; redraw(); }
    if (["play", "sell", "toss", "chapter"].includes(e.t) && tab !== "cards") { tab = "cards"; redraw(); }
    if (e.t === "play" || e.t === "sell" || e.t === "toss") {
      const c = v.cards[e.card], from = old.get(`c${e.slot}`), node = el("div", `e-card ${c.kind}`, face(c), need(c)), own = s === room.seat;
      // 실제 크기로 화면 밖에 붙여 두면 날아가며 커져도 그림이 함께 커진다
      node.style.cssText = `position:fixed;z-index:7;left:-999px;top:0;translate:none;filter:none;transform-origin:0 0;width:${from?.width ?? 56}px;height:${from?.height ?? 60}px`;
      root.append(node);
      const panel = home()?.getBoundingClientRect(), W = own ? 84 : 124;
      const mid = from && { left: innerWidth / 2 - W / 2, top: innerHeight * 0.2, width: W, height: (W * from.height) / from.width };
      const goal = e.t !== "toss" && panel && mid && { left: panel.left + panel.width / 2 - 18, top: panel.top + 6, width: 36, height: (36 * mid.height) / mid.width };
      const pay = () => {
        if (e.pay) { coin(e.pay, purse(s), mid ?? home()); shown.coins[s] -= e.pay; }
        if (e.coins) { shown.coins[s] += e.coins; coin(e.coins, mid ?? home(), purse(s)); }
      };
      sfx("card");
      if (own) {
        // 손에서 놓은 자리에서 바로 이어진다
        pay();
        if (goal) await fly(node, landed && { left: landed.x - landed.w / 2, top: landed.y - landed.h / 2, width: landed.w, height: landed.h } || from, goal, { ms: t * 0.75, scope: root, lift: 1.25, arc: landed ? 10 : 40 });
        landed = null;
        if (e.linked) { burst(home(), { colors: ["#ffe58a", "#fff"], count: 16 }); float(home(), "공짜!"); sfx("good"); } else sfx("place", 0.7);
      } else {
        await fly(node, from, mid, { ms: t * 0.25, scope: root });
        if (mid) { node.style.left = `${mid.left}px`; node.style.top = `${mid.top}px`; node.style.transform = `scale(${mid.width / from.width})`; }
        banner(t * 0.55, side, el("small", "", `${name(s)}님이 ${e.t === "play" ? "쓴" : e.t === "sell" ? "판" : "치운"} 카드`), el("b", "", c.name), el("small", "", e.t === "sell" ? `동전 ${e.coins}개를 받았어요` : e.t === "toss" ? "더는 가져올 수 없어요" : `${e.linked ? "표식이 이어져 공짜! " : ""}${about(c)}`)).classList.add("low");
        sfx("place", 0.6);
        pay();
        await wait(t * 0.5);
        node.style.left = "-999px"; node.style.transform = "";
        if (goal) await fly(node, mid, goal, { ms: t * 0.2, scope: root, lift: 0.7 });
      }
      if (e.t === "toss") burst(mid ?? home(), { colors: ["#ff6a4d", "#f0b84a"], count: 16 });
      node.remove();
      if (dead) return;
      shown.have[s] = snapshot(v).have[s];
      redraw();
      if (e.t === "play" && c.kind === "tribe") { const m = find(`[data-tribe="${s}/${c.tribe}"]`); pop(m, 1.9); burst(m, { count: 14, spread: 55 }); sfx("good"); }
      else if (e.t === "play" && c.kind === "skill") { sfx("pick"); for (const x of new Set(c.skill ?? "")) pop(find(`[data-skill="${s}/${x}"]`), 1.6); }
    } else if (e.t === "site") {
      const from = old.get(`s${e.region}`);
      shown.coins[s] -= e.pay;
      coin(e.pay, purse(s), from ?? home());
      banner(t + 100, side, icon("fort"), el("small", "", `${name(s)}님이 차지한 명소`), el("b", "", e.name ?? `${REGIONS[e.region]}의 명소`), el("small", "", "망루는 무너지기 전까지 그 땅을 지켜요"));
      sfx("start");
      await wait(t);
    } else if (e.t === "fort") {
      const z = zone(), r = z?.getBoundingClientRect();
      if (r) await fly(token("e-fort", icon("fort")), { left: r.left + r.width / 2 - 34, top: r.top - 150, width: 68, height: 68 }, { left: r.left + r.width / 2 - 13, top: r.top, width: 26, height: 26 }, { ms: t * 0.6, arc: 0, scope: root });
      shown.forts[s][e.region] = 1; redraw();
      sfx("slam", 0.8); shake(find(".e-map"), 0.5); burst(zone(), { count: 12, colors: ["#d8d0b8", "#8a8370"] });
      await wait(t * 0.35);
    } else if (e.t === "units") {
      const power = Math.min(1, 0.2 + e.count * 0.25), r = zone()?.getBoundingClientRect();
      const jobs = r ? Array.from({ length: Math.min(e.count, 5) }, (_, i) => fly(token("e-unit", "1"), landed ? box(landed) : find(`[data-person="${s}"]`), { left: r.left + r.width / 2 - 13 + (i - 1) * 12, top: r.top, width: 26, height: 26 }, { ms: 380 * k + 40, delay: i * 65 * k, arc: 60 + power * 90, spin: power * 360, scope: root })) : [];
      sfx("whoosh");
      await Promise.all(jobs);
      landed = null;
      sfx("slam", power); shake(find(".e-map"), power * 0.6);
      shown.units[s][e.region] += e.count; redraw(); pop(find(`[data-unit="${s}/${e.region}"]`));
      await battle(e, power, k);
    } else if (e.t === "move") {
      shown.units[s][e.origin]--; redraw(); sfx("whoosh");
      await fly(token("e-unit", "1"), landed ? box(landed) : box26(find(`[data-zone="${e.origin}"]`)), box26(zone()), { ms: landed ? 140 : t * 0.7, scope: root });
      landed = null;
      shown.units[s][e.region]++; redraw(); sfx("place", 0.4);
      await battle(e, 0.3, k);
    } else if (e.t === "kill") {
      const u = find(`[data-unit="${foe}/${e.region}"]`);
      burst(u ?? zone(), { colors: ["#ff6a4d", "#fff"], count: 12 }); shake(find(".e-map"), 0.3); sfx("slam", 0.4); float(zone(), `−${e.count}`);
      shown.units[foe][e.region] -= e.count; await wait(160 * k); redraw(); await wait(t - 160 * k);
    } else if (e.t === "raze") {
      const f = find(`[data-fort="${foe}/${e.region}"]`);
      sfx("slam", 1); buzz(60); shake(find(".e-map"), 1); if (f) burst(f, { colors: ["#d8d0b8", "#8a8370", "#ff6a4d"], count: 26, spread: 110 });
      shown.forts[foe][e.region] = 0; await wait(220 * k); redraw(); await wait(t - 220 * k);
    } else if (e.t === "step") {
      const fire = v.people.findIndex((p) => p.side === 0), n = Math.max(1, e.to - e.origin);
      if (e.stuck) { banner(t, side, icon("power"), el("b", "", "길이 막혔어요"), el("small", "", `${e.stuck}칸은 기운을 치우는 데 썼어요`)); sfx("bad"); shake(find(".e-track"), 0.5); if (e.to === e.origin) await wait(t); }
      for (let i = e.origin + 1; i <= e.to; i++) {
        shown.step[s] = i;
        for (const [x, run] of [[fire, v.track + shown.step[fire]], [1 - fire, shown.step[0] + shown.step[1]]]) { const m = find(`[data-run="${x}"]`); if (m) m.style.left = `${(run / (v.track * 2)) * 100}%`; }
        const m = find(`[data-run="${s}"]`);
        sfx("tick", i / v.track); pop(m, 1.3);
        if (GIFTS[i]) { sfx("good"); burst(m, { count: 12, spread: 60 }); }
        await wait(t / n);
      }
      redraw();
    } else if (e.t === "coins") { shown.coins[s] += e.count; coin(e.count, home(), purse(s)); await wait(t); redraw(); pop(purse(s));
    } else if (e.t === "drain") { shown.coins[foe] -= e.count; coin(e.count, purse(foe), find(".e-track")); if (e.count) shake(find(`[data-person="${foe}"]`), 0.4); await wait(t); redraw();
    } else if (e.t === "token") {
      const all = v.people[s].tokens.find((x) => x.id === e.token);
      banner(t, side, all && icon(`tribe${all.tribe}`), el("b", "", all?.name ?? "징표"), el("small", "", all?.text ?? "")); sfx("good"); await wait(t);
    } else if (e.t === "ally") {
      const a = v.people[s].out.find((x) => x.id === e.ally) ?? before?.people[s].out.find((x) => x.id === e.ally);
      banner(t, side, icon("ally"), el("small", "", `${name(s)}님이 ${e.enter ? "부른" : "떠나보낸"} 동료`), el("b", "", a?.name ?? "동료"), el("small", "", a ? (e.enter ? `부름: ${a.enter}` : `작별: ${a.leave}`) : "")); sfx("drum", 0.4); buzz(30); await wait(t);
    } else if (e.t === "again") { banner(t, side, el("small", "", `${name(s)}님`), el("b", "", "한 번 더!")); sfx("good"); await wait(t);
    } else if (e.t === "chapter") {
      banner(1000 * k, null, el("b", "", `${e.chapter + 1}장`), el("small", "", ["길을 나서다", "어둠이 짙어지다", "마지막 결전"][e.chapter]));
      sfx("drum", 0.8);
      await wait(900 * k);
      if (dead) return;
      // 카드를 한 장씩 펼쳐 놓는다
      shown.chapter = e.chapter; redraw();
      const all = [...stage.querySelectorAll(".e-deck > .e-card")];
      all.forEach((c, i) => c.animate([{ transform: "translateY(-60px) rotate(8deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260 * k, delay: i * 28 * k, easing: "ease-out", fill: "backwards" }));
      for (let i = 0; i < 6; i++) { sfx("card"); await wait(t * 0.5 / 6 * 0.9); }
    } else if (e.t === "reveal") {
      if (tab !== "cards") { tab = "cards"; redraw(); }
      sfx("flip");
      for (const i of e.slots) shown.hidden.delete(i);
      redraw();
      for (const i of e.slots) find(`[data-slot="${i}"]`)?.animate([{ transform: "perspective(500px) rotateY(90deg)" }, { transform: "none" }], { duration: 300, easing: "ease-out" });
      await wait(t);
    } else if (e.t === "power") { for (const i of e.slots) fly(icon("power"), old.get(`c${i}`), find(`[data-power="${s}"]`), { scope: root, spin: 360 }); sfx("coin"); await wait(t);
    } else if (e.t === "revive" || e.t === "grey") { const c = v.cards[e.card]; banner(t, side, bigIcon(c), el("b", "", c.name), el("small", "", e.t === "revive" ? "버린 카드를 다시 썼어요" : `${name(foe)}님${e.stolen ? "에게서 빼앗았어요" : "이 잃었어요"}`)); sfx(e.t === "revive" ? "good" : "bad"); await wait(t); if (dead) return; shown.have = snapshot(v).have; redraw();
    } else if (e.t === "say") { if (e.region !== undefined && tab !== "land") { tab = "land"; redraw(); } banner(t, side, icon("power"), el("b", "", e.title), el("small", "", e.text)); sfx("drum", 0.3); await wait(t);
    } else if (e.t === "forget") { banner(t, side, el("b", "", "징표가 사라졌어요"), el("small", "", `${name(foe)}님의 징표 하나`)); sfx("bad"); await wait(t);
    } else if (e.t === "win") {
      const how = HOW[e.how], w = e.who;
      buzz([60, 40, 90]); sfx("slam", 1); shake(stage, 0.5);
      if (e.how === "land") find(".e-map")?.animate([{ filter: "brightness(1)" }, { filter: "brightness(1.7)" }, { filter: "brightness(1)" }], { duration: 700 });
      banner(t, w === null ? null : v.people[w].side, w === null ? icon("army") : icon(`side${v.people[w].side}`), el("b", "", how[v.how === "path" ? v.people[w].side : 0]));
      await wait(t);
    }
  }
  const box = (x) => ({ left: x.x - x.w / 2, top: x.y - x.h / 2, width: x.w, height: x.h });
  const box26 = (z) => { const r = z?.getBoundingClientRect(); return r && { left: r.left + r.width / 2 - 13, top: r.top, width: 26, height: 26 }; };
  async function battle(e, power, k) {
    if (e.lost.some(Boolean)) {
      await wait(130 * k);
      clash(zoneOf(e.region), e, power);
      e.lost.forEach((n, s) => { shown.units[s][e.region] -= n; });
      await wait(200 * k); redraw();
    }
    await wait(120 * k);
  }
  const zoneOf = (r) => find(`[data-zone="${r}"]`);

  async function play(events, old, k) {
    const turn = ++run;
    for (const e of events) {
      if (dead || turn !== run) return;
      const was = [0, 1].map((s) => goals(shown, s));
      await show(e, old, k);
      if (dead || turn !== run || !shown) return;
      // 승리에 한 걸음 다가간 자리를 튕겨 준다
      [0, 1].forEach((s) => Object.entries(goals(shown, s)).forEach(([key, [n]]) => { if (n > was[s][key][0]) pop(find(`[data-goal="${s}/${key}"]`), 1.45); }));
    }
    if (dead || turn !== run) return;
    settle();
  }
  // 연출이 끝난 뒤 할 일에 맞는 화면을 연다
  function settle() {
    shown = null;
    const kind = mine() ? v.ask?.kind : null, key = `${v.log.at(-1)?.n}/${kind}`;
    if (["units", "move", "kill", "killall", "raze", "block"].includes(kind)) tab = "land";
    else if (kind || (mine() && !v.over)) tab = "cards";
    if (kind && v.ask.items.some(Boolean) && key !== askKey) sheet = { ask: true };
    askKey = key;
    redraw();
  }

  const onSize = () => { if (v) redraw(); };
  let wide = innerWidth >= 900;
  const onResize = () => { if (wide !== innerWidth >= 900) { wide = !wide; onSize(); } };
  addEventListener("resize", onResize);
  return {
    update(view, r) {
      // 카드를 끌고 있는데 접속 상태만 바뀌었다면 손에서 놓은 뒤에 다시 그린다
      if (drag.active() && v && v.log.at(-1)?.n === view.log.at(-1)?.n) { v = view; room = r; drag.after(redraw); return 0; }
      landed = drag.take() ?? landed;
      held?.();
      const from = v, seen = v?.log.at(-1)?.n ?? -1;
      const old = new Map();
      // 좁은 화면에서는 카드와 명소가 다른 탭에 있으므로, 둘 다 잠깐 펴서 자리를 잰다
      const measure = () => {
        for (const [key, k] of [["slot", "c"], ["site", "s"]]) stage.querySelectorAll(`[data-${key}]`).forEach((e) => {
          const at = e.getBoundingClientRect();
          if (at.width) old.set(k + e.dataset[key], at);
        });
      };
      if (from) {
        const game = find(".e-game"), other = tab === "cards" ? "land" : "cards";
        measure();
        game.className = `e-game tab-${other}`; measure();
        game.className = `e-game tab-${tab}`;
      }
      const news = view.log.filter((e) => e.n > seen);
      before = from && { people: from.people };
      const moving = from && news.length && !calm() && !document.hidden && news.length < 20;
      shown = moving ? snapshot(from) : null;
      if (moving && from.chapter === view.chapter) for (const e of news) if (e.t === "reveal") for (const i of e.slots) shown.hidden.set(i, from.slots[i]?.charm);
      if (!moving) landed = null;
      v = view; room = r; origin = null; run++;
      if (news.length) sheet = null;
      if (!moving) { settle(); return 0; }
      draw();
      const total = news.reduce((sum, e) => sum + lengthOf(e), 0), k = Math.min(1, 4200 / total);
      play(news, old, k);
      return Math.min(4400, total * k + 120);
    },
    destroy() { dead = true; run++; held?.(); drag.destroy(); removeEventListener("resize", onResize); },
  };
}
