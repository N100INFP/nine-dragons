// 온누리 동물원의 움직임: 이동 상자, 공사, 동전, 휴식, 알림 띠.
import { el } from "/static/ui.js";
import { fly, shake, pop, burst, sfx, buzz, wait, calm } from "/static/fx.js";
import { CARDS, ACTIONS, KINDS, RES, RESNAME, ICON, UNIS, tile } from "./info.js";

const run = (n, frames, o) => (calm() ? Promise.resolve() : n.animate(frames, o).finished.catch(() => {}));
const token = (t) => el("span", "z-coin", t);

/** 동물을 들일 때 상자를 내려놓는 놀이. 결과는 재미일 뿐 규칙에는 영향이 없다. */
export async function gauge(root, c) {
  if (calm()) return;
  const needle = el("i", "z-needle"), crate = el("div", "z-crate", "📦"), msg = el("p", "", "초록 칸에서 멈추면 사뿐히!");
  const stop = el("button", "primary", "내려놓기"), back = el("div", "z-back z-drop", el("div", "z-lift", el("h3", "", `${c.name} 도착!`), el("div", "z-sky", crate), el("div", "z-gauge", el("i", "z-zone"), needle), msg, stop));
  stop.type = "button";
  root.firstChild.append(back);
  sfx("whoosh");
  const t0 = performance.now();
  let at = 0, raf = 0, last = 0;
  const step = (t) => {
    const k = ((t - t0) / 1100) % 2; at = k > 1 ? 2 - k : k;
    needle.style.left = `${at * 100}%`;
    crate.style.transform = `translateY(${Math.sin(t / 260) * 5}px) rotate(${Math.sin(t / 330) * 5}deg)`;
    if (t - last > 140) { last = t; sfx("tick", at); }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  await Promise.race([new Promise((r) => { stop.onclick = r; back.onclick = r; }), wait(4000)]);
  cancelAnimationFrame(raf);
  stop.disabled = true;
  const good = Math.abs(at - 0.5) < 0.11;
  await run(crate, [{ transform: "translateY(0)" }, { transform: "translateY(58px)" }], { duration: good ? 420 : 240, easing: good ? "ease-out" : "ease-in", fill: "forwards" });
  sfx(good ? "place" : "slam", 0.7); buzz(good ? 15 : 40);
  if (!good) shake(crate.parentElement, 0.8);
  crate.textContent = c.pic; crate.classList.add("out");
  msg.textContent = good ? "사뿐히 내렸어요! 기분이 좋아 보여요." : "쿵! 깜짝 놀랐지만 괜찮아요.";
  if (good) burst(crate, { colors: ["#ffd166", "#8fce7a", "#fff"], count: 16 });
  await wait(650);
  back.remove();
}

function banner(root, pic, title, text, color, ms) {
  const b = el("div", "z-banner", el("span", "z-pic", pic), el("b", "", title), text && el("small", "", text));
  if (color) b.style.setProperty("--me", color);
  root.firstChild.append(b);
  if (calm()) return wait(ms).then(() => b.remove());
  return b.animate([{ transform: "translate(-50%,24px) scale(.8)", opacity: 0 }, { transform: "translate(-50%,0) scale(1)", opacity: 1, offset: 0.16 }, { transform: "translate(-50%,0) scale(1)", opacity: 1, offset: 0.85 }, { transform: "translate(-50%,-16px) scale(.96)", opacity: 0 }], { duration: ms, easing: "ease-out" })
    .finished.catch(() => {}).then(() => b.remove());
}

/** 방금 일어난 일을 보여 주고, 다음 상태를 미룰 시간(ms)을 돌려준다. */
export function play({ root, v, before, rects, seat, look, nameOf, colors }) {
  const ev = v.ev, find = (k) => ev.find((e) => e.k === k), who = ev.find((e) => e.s !== undefined)?.s, own = who === seat && seat !== null;
  const q = (s) => root.querySelector(s);
  let hold = 350;

  // 행동 카드 자리바꿈
  if (seat !== null) {
    const cards = [...root.querySelectorAll("[data-act]")], step = cards[1] ? cards[1].offsetLeft - cards[0].offsetLeft : 0;
    cards.forEach((n, i) => {
      const x = (before.players[seat].order.indexOf(n.dataset.act) - i) * step;
      if (x) run(n, [{ transform: `translate(${x}px,0)` }, { transform: `translate(${x / 2}px,${x > 0 ? -16 : 0}px)` }, { transform: "none" }], { duration: 420, easing: "ease-in-out" });
    });
  }
  // 공사
  ev.filter((e) => e.k === "build" && e.s === look).forEach((e, i) => {
    const g = [...root.querySelectorAll(".z-map .b")].find((n) => Number(n.dataset.cell) === e.cells[0]);
    if (!g) return;
    g.querySelectorAll("polygon.fill").forEach((h, j) => run(h, [{ transform: "translateY(-26px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, delay: i * 200 + j * 90, easing: "cubic-bezier(.5,0,.8,1)", fill: "backwards" }));
    e.cells.forEach((_, j) => setTimeout(() => sfx("place", 0.3 + j * 0.1), 300 + j * 90));
    setTimeout(() => { buzz(20); if (q(".z-map")) shake(q(".z-map"), 0.12 * e.cells.length); }, 300 + e.cells.length * 90);
    hold = Math.max(hold, 750);
  });
  // 동물과 후원 카드
  const played = find("play");
  if (played) {
    const c = CARDS[played.card], g = c.t === "animal" && played.s === look && root.querySelector(`.z-map [data-b="${played.house}"]`);
    if (own) {
      const from = rects.cards[played.card] ?? { left: innerWidth / 2 - 40, top: innerHeight - 120, width: 80, height: 80 };
      if (g && g.getBoundingClientRect().width) {
        sfx("whoosh");
        fly(token(c.pic), from, g, { arc: 90, spin: 360, ms: 480, scope: root }).then(() => { sfx("good"); buzz([15, 30, 15]); burst(g, { colors: ["#ffd166", "#8fce7a", "#fff"], count: 18 }); });
        const t = [...g.querySelectorAll("text")].at(-1);
        if (t) { t.style.transformBox = "fill-box"; t.style.transformOrigin = "50% 100%"; run(t, [{ transform: "scale(0)" }, { transform: "scale(0)", offset: 0.45 }, { transform: "scale(1.35)", offset: 0.65 }, { transform: "scale(.9)", offset: 0.8 }, { transform: "scale(1)" }], { duration: 1000 }); }
      } else { sfx("card"); sfx("good"); banner(root, c.pic, c.name, c.t === "animal" ? "새 가족이 왔어요!" : "후원을 받아요!", colors[played.s], 1300); }
      hold = 1050;
    } else {
      sfx(c.t === "animal" ? "good" : "card");
      banner(root, c.pic, `${nameOf(played.s)}: ${c.name}`, c.t === "animal" ? "새 가족이 왔어요" : "후원을 받아요", colors[played.s], 1700);
      hold = 1750;
    }
  }
  // 큰 소식
  const news = [];
  const sup = find("support"), free = find("release"), last = find("last"), rest = find("break");
  if (sup) news.push(["🌿", `${nameOf(sup.s)}: ${CARDS[sup.card].name}`, `${free ? `${CARDS[free.card].pic} ${CARDS[free.card].name}, 자연으로! ` : ""}보전 ${sup.n}`, colors[sup.s]]);
  if (rest) news.push(["☕", "휴식 시간", seat === null ? "모두 수입을 받아요" : `돈 ${ev.filter((e) => e.k === "gain" && e.s === seat && e.r === "money").reduce((a, e) => a + e.n, 0)}을 받았어요. 직원도 돌아왔어요`]);
  if (last) news.push(["🔔", "마지막 바퀴!", last.s === undefined ? "이제 한 번씩만 더 해요" : `${nameOf(last.s)} 님이 목표에 닿았어요`]);
  if (!played && !sup && !rest && !own && who !== undefined) {
    const mv = find("move"), pt = find("partner"), un = find("uni"), bd = find("build"), up = find("up"), tl = find("tile"), dn = find("donate"), tk = find("token");
    const line = pt ? ["🤝", `${ICON[pt.land]} 협력 동물원`] : un ? ["🎓", UNIS[un.uni].name] : bd ? ["🔨", `${KINDS[bd.kind].name} 짓기`] : up ? ["✨", `${ACTIONS[up.a].name} 강화`] : tl ? ["🎁", tl.tile === "money" ? "돈 5" : tl.tile === "appeal" ? "매력 1" : tile(tl.tile)]
      : dn ? ["💝", "기부"] : tk ? ["⚡", "힘 토큰 받기"] : mv ? [ACTIONS[mv.a].pic, `${ACTIONS[mv.a].name}, 힘 ${mv.power}`] : null;
    if (line) { sfx("card"); banner(root, line[0], nameOf(who), line[1], colors[who], 1050); hold = Math.max(hold, 1100); }
  }
  const bad = { venom: ["☠️", "독을 퍼뜨렸어요", "독이 묻은 행동 카드를 쓰면 풀려요"], tight: ["⛓️", "꽉 조였어요", "조인 행동은 힘이 2 줄어요"] };
  for (const k in bad) { const hit = ev.filter((e) => e.k === k).map((e) => nameOf(e.v)); if (hit.length) news.push([bad[k][0], `${nameOf(find(k).s)}: ${bad[k][1]}`, `${hit.join(", ")} 님에게. ${bad[k][2]}`, colors[find(k).s]]); }
  ev.filter((e) => e.k === "rob").forEach((e) => news.push(["🐒", `${nameOf(e.s)}: 슬쩍하기`, `${nameOf(e.v)} 님에게서 ${e.r === "card" ? "손패 1장" : "돈 5"}을 가져갔어요`, colors[e.s]]));
  const sick = ev.find((e) => e.k === "sick" && e.s === seat && e.n), again = ev.find((e) => e.k === "again" && e.s === seat);
  if (sick) news.push(["☠️", "독 때문에", `돈 ${sick.n}을 냈어요`]);
  if (again) news.push(["🔁", "한 번 더!", "행동을 이어서 할 수 있어요"]);
  if (find("wave")) news.push(["🌊", "물결이 쳤어요", "진열대 카드가 쓸려 갔어요"]);
  let delay = played ? hold - 100 : 0;
  news.forEach((n) => {
    setTimeout(() => {
      if (!root.firstChild) return;
      sfx(n[0] === "🔔" ? "start" : n[0] === "☕" ? "turn" : "good");
      banner(root, ...n, n[0] === "🌿" || n[0] === "🔔" ? 1600 : 1400);
      if (n[0] === "🌿") burst({ left: innerWidth / 2 - 5, top: innerHeight * 0.35, width: 10, height: 10 }, { colors: ["#8fce7a", "#4c8c4a", "#ffd166"], count: 26, spread: 150 });
    }, delay);
    delay += 900;
  });
  if (news.length) hold = delay + 600;
  if (own && find("up")) { sfx("good"); const n = q(`[data-act="${find("up").a}"]`); if (n) burst(n, { colors: ["#ffd166", "#fff"] }); }
  // 내가 얻은 것들이 아래 칸으로 모인다
  if (seat !== null) {
    let i = 0;
    for (const e of ev) {
      if (e.k === "rob" && e.v === seat) { sfx("bad"); if (q("[data-res=money]")) shake(q("[data-res=money]"), 0.6); }
      if (e.k !== "gain" || e.s !== seat || !RES[e.r]) continue;
      const to = q(`[data-res="${e.r}"]`), from = { left: innerWidth / 2 - 18, top: innerHeight * 0.42, width: 36, height: 36 };
      if (!to) { if (e.r === "draw") sfx("card"); continue; }
      const wait0 = 120 + i++ * 130;
      fly(token(`${RES[e.r]}+${e.n}`), from, to, { delay: wait0, ms: 460, arc: 30, scope: root });
      setTimeout(() => { sfx(e.r === "money" ? "coin" : "pick"); if (to.isConnected) pop(to); }, wait0 + 440);
    }
    // 새로 손에 든 카드
    const had = new Set(before.me?.hand ?? []);
    root.querySelectorAll(".z-cards .z-row:not(.shelf) [data-card]").forEach((n, j) => {
      if (had.has(n.dataset.card)) return;
      run(n, [{ transform: "translateY(-60px) rotateY(180deg)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, delay: Math.min(j, 6) * 60, easing: "cubic-bezier(.2,.9,.3,1.1)", fill: "backwards" });
    });
    const shelf = new Set(before.display);
    root.querySelectorAll(".shelf [data-card]").forEach((n) => { if (!shelf.has(n.dataset.card)) run(n, [{ transform: "translateX(70px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 350, easing: "ease-out", fill: "backwards" }); });
    if (v.turn === seat && before.turn !== seat && !v.over) setTimeout(() => { sfx("turn"); buzz(30); }, hold);
  }
  // 내가 이어서 할 일이 있으면 오래 붙잡지 않는다
  if (own && v.wait.includes(seat) && v.turn === seat) hold = Math.min(hold, 650);
  return calm() ? Math.min(hold, 700) : Math.min(hold, 2600);
}
