// 다도해 개척기의 움직임: 힘 게이지, 주사위, 날아가는 카드, 알림.
// 규칙에는 손대지 않는다. 움직임을 줄이도록 설정한 기기에서는 쓰지 않는다.
import { el } from "/static/ui.js";
import { buzz, sfx } from "/static/fx.js";
import { icon } from "./art.js";

const rand = (a, b) => a + Math.random() * (b - a);

// 좌우로 오가는 바늘. 누른 순간의 세기(0~100)를 넘겨준다.
export function gauge(onthrow) {
  const needle = el("i", "needle"), fill = el("i", "fill"), word = el("b", "", "눌러서 던지기!");
  const b = el("button", "gauge", el("span", "", "살살"), el("span", "track-bar", fill, needle), el("span", "", "세게"), word);
  b.type = "button";
  b.setAttribute("aria-label", "주사위 던지기");
  let power = 0, thrown = false, step = 0;
  const born = performance.now();
  const move = () => {
    if (thrown || (!b.isConnected && power)) return;
    const t = (performance.now() / 850) % 2;
    const x = t < 1 ? t : 2 - t;
    power = Math.max(1, Math.round((x * x * (3 - 2 * x)) * 100));
    // 바늘 소리는 처음 몇 초만 낸다. 오래 고민해도 시끄럽지 않게.
    if (Math.floor(power / 20) !== step) {
      step = Math.floor(power / 20);
      if (performance.now() - born < 7000) sfx("tick", power / 100);
    }
    needle.style.left = `${power}%`;
    fill.style.clipPath = `inset(0 ${100 - power}% 0 0)`;
    requestAnimationFrame(move);
  };
  requestAnimationFrame(move);
  b.onclick = async () => {
    if (thrown) return;
    thrown = true;
    b.classList.add("thrown");
    word.textContent = power > 85 ? "온 힘을 다해!" : power > 45 ? "힘차게!" : power > 15 ? "가볍게!" : "살포시…";
    buzz(Math.round(15 + power / 3));
    sfx("whoosh");
    if (!(await onthrow(power)) && b.isConnected) {
      thrown = false;
      b.classList.remove("thrown");
      word.textContent = "눌러서 던지기!";
      move();
    }
  };
  return b;
}

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
const TURN = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
function cube(red) {
  return el("div", `cube${red ? " red" : ""}`, ...[1, 2, 3, 4, 5, 6].map((n) =>
    el("div", `face f${n}`, ...Array.from({ length: 9 }, (_, i) => el("i", PIPS[n].includes(i + 1) ? "pip" : "")))));
}

// 주사위를 다 보여 주는 데 걸리는 시간(ms)
export const rollTime = (power) => 1850 + 9 * power;

export function stageFor(root) {
  const layer = el("div", "fx");
  layer.setAttribute("aria-hidden", "true");
  root.append(layer);
  const timers = new Set();
  const later = (ms, fn) => {
    const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
    timers.add(t);
    return t;
  };

  // 두 주사위를 던진다. 셀수록 오래, 멀리, 많이 구른다. 다 보여 주는 데 걸리는 시간을 돌려준다.
  function dice([red, white], power, label) {
    const w = innerWidth, h = innerHeight, size = Math.min(84, w * 0.2), p = power / 100;
    const roll = 850 + 900 * p, tray = el("div", "tray");
    tray.style.setProperty("--d", `${size}px`);
    layer.append(tray);
    const cy = h * 0.42, side = Math.random() < 0.5 ? 1 : -1;
    [red, white].forEach((n, i) => {
      const body = cube(i === 0), shade = el("div", "shade"), box = el("div", "die", shade, body);
      tray.append(box);
      const end = [w / 2 + (i ? 1 : -1) * size * 0.78, cy];
      const wall = [w / 2 + side * (0.12 + 0.3 * p) * Math.min(w, 760) + (i ? 24 : -24), cy - (0.02 + 0.3 * p) * h];
      const back = [w / 2 - side * 0.22 * p * Math.min(w, 760) + (i ? 34 : -34), cy + 0.13 * p * h];
      const at = ([x, y]) => `translate(${x - size / 2}px, ${y - size / 2}px)`;
      box.animate([
        { transform: at([w / 2 + (i ? 30 : -30), h + size]), easing: "ease-out" },
        { transform: at(wall), offset: 0.36, easing: "ease-in-out" },
        { transform: at(back), offset: 0.68, easing: "ease-out" },
        { transform: at(end) },
      ], { duration: roll, delay: i * 45, fill: "both" });
      // 튀어 오르는 높이: 몸은 커지고 그림자는 멀어진다
      const hop = (k) => `scale(${1 + k})`;
      body.parentNode.style.setProperty("--n", i);
      const [rx, ry] = TURN[n], spin = Math.round(1 + 3 * p) * 360;
      body.animate([
        { transform: `scale(1.5) rotateX(${rx - spin - 360 - rand(0, 180)}deg) rotateY(${ry + spin + rand(0, 180)}deg)` },
        { transform: `${hop(0)} rotateX(${rx - spin * 0.6 - 90}deg) rotateY(${ry + spin * 0.55 + 40}deg)`, offset: 0.36 },
        { transform: `${hop(0.35 * p + 0.1)} rotateX(${rx - spin * 0.35 - 40}deg) rotateY(${ry + spin * 0.3 + 60}deg)`, offset: 0.52 },
        { transform: `${hop(0)} rotateX(${rx - spin * 0.12 - 60}deg) rotateY(${ry + spin * 0.1}deg)`, offset: 0.7 },
        { transform: `${hop(0.12)} rotateX(${rx - 35}deg) rotateY(${ry + 12}deg)`, offset: 0.84 },
        { transform: `scale(1) rotateX(${rx}deg) rotateY(${ry}deg)` },
      ], { duration: roll, delay: i * 45, fill: "both", easing: "linear" });
      shade.animate([{ opacity: 0 }, { opacity: 0.5, offset: 0.36 }, { opacity: 0.2, offset: 0.52 }, { opacity: 0.5 }], { duration: roll, fill: "both" });
    });
    later(roll * 0.36, () => { buzz(Math.round(12 + 18 * p)); sfx("dice"); });
    later(roll * 0.52, () => sfx("dice"));
    later(roll * 0.7, () => { buzz(10); sfx("dice"); });
    later(roll * 0.86, () => sfx("dice"));
    later(roll + 90, () => {
      const total = red + white;
      const sumup = el("div", `total${total === 7 ? " seven" : ""}`, el("b", "", total), el("span", "", label));
      sumup.style.top = `${cy + size * 0.85}px`;
      tray.append(sumup);
      sfx(total === 7 ? "bad" : "slam", 0.3 + 0.6 * p);
      buzz(total === 7 ? [40, 50, 90] : 35);
    });
    later(roll + 950, () => tray.classList.add("gone"));
    later(roll + 1250, () => tray.remove());
    return rollTime(power);
  }

  // 그림 하나가 from에서 to까지 포물선으로 날아간다. 좌표는 화면 기준.
  function fly(what, from, to, delay = 0, land) {
    if (!from || !to) return;
    const card = el("div", what ? "token" : "token hidden-card", what ? icon(what) : null);
    layer.append(card);
    const lift = -40 - Math.hypot(to[0] - from[0], to[1] - from[1]) * 0.16;
    const frames = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8, x = from[0] + (to[0] - from[0]) * t, y = from[1] + (to[1] - from[1]) * t + 4 * lift * t * (1 - t);
      return { transform: `translate(${x - 17}px, ${y - 21}px) scale(${1.25 - 0.5 * t}) rotate(${(what ? 14 : 200) * t}deg)`, opacity: t === 0 ? 0.2 : 1 };
    });
    const a = card.animate(frames, { duration: 620, delay, fill: "both", easing: "cubic-bezier(.35,.1,.5,1)" });
    const done = () => { card.remove(); land?.(); };
    a.onfinish = done;
    a.oncancel = () => card.remove();
  }

  // 말 하나가 사람 칸에서 지도로 날아간다
  function toss(color, from, to, ms) {
    if (!from || !to) return;
    const dot = el("i", "toss");
    dot.style.background = color;
    layer.append(dot);
    const at = ([x, y], s) => `translate(${x - 11}px, ${y - 11}px) scale(${s})`;
    const top = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 30];
    dot.animate([{ transform: at(from, 0.6) }, { transform: at(top, 1.5) }, { transform: at(to, 1) }], { duration: ms, easing: "ease-in-out", fill: "both" }).onfinish = () => dot.remove();
  }

  // 늘거나 준 만큼이 떠오르는 작은 글
  function float(text, at, cls = "") {
    if (!at) return;
    const b = el("b", `float ${cls}`, text);
    b.style.left = `${Math.min(innerWidth - 42, Math.max(42, at[0]))}px`;
    b.style.top = `${at[1]}px`;
    layer.append(b);
    later(1100, () => b.remove());
  }

  // 가운데에 잠깐 크게 뜨는 알림
  function banner(title, text = "", cls = "", ms = 1100) {
    const box = el("div", `banner ${cls}`, el("b", "", title), text && el("span", "", text));
    layer.querySelector(".banner")?.remove();
    layer.append(box);
    later(ms, () => box.classList.add("gone"));
    later(ms + 300, () => box.remove());
  }

  return {
    dice, fly, toss, float, banner, later,
    stop() { timers.forEach(clearTimeout); timers.clear(); layer.replaceChildren(); },
  };
}

export const drop = (e, delay = 0) => e?.animate([
  { transform: "translateY(-70px) scale(1.5)", opacity: 0, easing: "ease-in" },
  { transform: "translateY(0) scale(1.18, .72)", opacity: 1, offset: 0.55, easing: "ease-out" },
  { transform: "translateY(-9px) scale(.94, 1.08)", offset: 0.75, easing: "ease-in" },
  { transform: "none" },
], { duration: 520, delay, fill: "backwards" });
export const slide = (e, dx, dy, hop = 0) => e?.animate([
  { transform: `translate(${dx}px, ${dy}px)` },
  { transform: `translate(${dx / 2}px, ${dy / 2 - hop}px) scale(${hop ? 1.45 : 1})` },
  { transform: "none" },
], { duration: hop ? 650 : 520, easing: "ease-in-out" });
