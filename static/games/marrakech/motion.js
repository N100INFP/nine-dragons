// 낙타와 양탄자의 움직임: 힘 막대, 굴러가는 주사위, 걷는 낙타, 펼쳐지는 양탄자.
import { el } from "/static/ui.js";
import { buzz, sfx } from "/static/fx.js";

const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];  // x, y. 0위 1오른쪽 2아래 3왼쪽
const rand = (a, b) => a + Math.random() * (b - a);

// 연출 시간(ms). games/marrakech.py의 bot_delay와 맞춘다.
export const TURN = 400, STEP = 300, AROUND = 350, SETTLE = 500, LAY = 850, GROW = 700;
export const BIG = 7;  // 이만큼부터는 큰 자릿값으로 크게 보여 준다
export const dieTime = (power) => 800 + 6 * power;
export const payTime = (n) => 1000 + 90 * Math.min(n, 12) + (n >= BIG ? 500 : 0);
export const grows = (e) => (e.area ?? 0) >= 4;
/** 일어난 일 하나를 보여 주는 시간. turned는 낙타가 먼저 도는지. */
export function timeOf(e, turned) {
  if (e.type === "lay") return LAY + (grows(e) ? GROW : 0);
  const walk = e.path.reduce((sum, p) => sum + STEP + (p[3] ? AROUND : 0), 0);
  return (turned ? TURN : 0) + dieTime(e.power) + SETTLE + walk + (e.to !== null ? payTime(e.cells.length) : 250);
}

/** 가장자리 샛길. 칸 단위 좌표와 방향(도)의 점들, 그리고 도는 각도. */
export function sidePath([r, c, h], [r2, c2, h2]) {
  const [dx, dy] = DIRS[h], [ix, iy] = DIRS[h2];
  const from = [c + 0.5, r + 0.5], to = [c2 + 0.5, r2 + 0.5];
  const out = [from[0] + dx / 2, from[1] + dy / 2], back = [to[0] - ix / 2, to[1] - iy / 2];
  const corner = r === r2 && c === c2;
  const mid = corner ? [out[0] + back[0] - from[0], out[1] + back[1] - from[1]] : [(out[0] + back[0]) / 2, (out[1] + back[1]) / 2];
  const start = Math.atan2(out[1] - mid[1], out[0] - mid[0]);
  const sign = -Math.sin(start) * dx + Math.cos(start) * dy > 0 ? 1 : -1;
  const sweep = sign * (corner ? 270 : 180), points = [[...from, 0]];
  for (let i = 0; i <= 12; i++) {
    const t = start + (sweep * i / 12) * Math.PI / 180;
    points.push([mid[0] + Math.cos(t) / 2, mid[1] + Math.sin(t) / 2, sweep * i / 12]);
  }
  points.push([...to, sweep]);
  return { points, sweep };
}

/** 좌우로 오가는 힘 막대. 누른 순간의 세기(0~100)를 넘긴다. */
export function gauge(onthrow) {
  const needle = el("i", "needle"), fill = el("i", "fill"), word = el("b", "", "눌러서 던지기!");
  const b = el("button", "gauge", el("span", "", "살살"), el("span", "bar", fill, word, needle), el("span", "", "세게"));
  b.type = "button";
  b.setAttribute("aria-label", "주사위 던지기");
  let power = 0, thrown = false, notch = 0, drawn = false;
  const born = performance.now();
  const move = () => {
    if (thrown || (drawn && !b.isConnected)) return;
    drawn ||= b.isConnected;
    const t = (performance.now() / 850) % 2, x = t < 1 ? t : 2 - t;
    power = Math.round(x * x * (3 - 2 * x) * 100);
    if (Math.floor(power / 20) !== notch) {
      notch = Math.floor(power / 20);
      if (performance.now() - born < 6000) sfx("tick", power / 100);  // 오래 고민해도 시끄럽지 않게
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

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9] };
const FACES = [1, 2, 3, 4, 2, 3];  // 앞, 오른쪽, 위, 아래, 왼쪽, 뒤
const SHOW = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0] };

/** 주사위를 판 위로 던진다. 셀수록 오래, 멀리 구른다. layer는 판을 덮는 층. */
export function throwDie(layer, value, power, later) {
  const w = layer.clientWidth, h = layer.clientHeight, size = w * 0.17, p = power / 100, ms = dieTime(power);
  const cube = el("div", "cube", ...FACES.map((n, i) =>
    el("div", `face f${i + 1}`, ...Array.from({ length: 9 }, (_, k) => el("i", PIPS[n].includes(k + 1) ? "pip" : "")))));
  const shade = el("div", "shade"), box = el("div", "die", shade, cube), tray = el("div", "tray", box);
  tray.style.setProperty("--d", `${size}px`);
  layer.append(tray);
  const side = Math.random() < 0.5 ? 1 : -1;
  const at = (x, y) => `translate(${x * w - size / 2}px, ${y * h - size / 2}px)`;
  box.animate([
    { transform: at(0.5 - side * 0.1, 1.15), easing: "ease-out" },
    { transform: at(0.5 + side * (0.1 + 0.3 * p), 0.45 - 0.32 * p), offset: 0.36, easing: "ease-in-out" },
    { transform: at(0.5 - side * 0.26 * p, 0.5 + 0.16 * p), offset: 0.7, easing: "ease-out" },
    { transform: at(0.5, 0.5) },
  ], { duration: ms, fill: "both" });
  const [rx, ry] = SHOW[value], spin = Math.round(1 + 3 * p) * 360, tilt = rand(20, 160);
  cube.animate([
    { transform: `scale(1.6) rotateX(${rx - spin - 360 - tilt}deg) rotateY(${ry + spin + tilt}deg)` },
    { transform: `scale(1) rotateX(${rx - spin * 0.6 - 90}deg) rotateY(${ry + spin * 0.55 + 40}deg)`, offset: 0.36 },
    { transform: `scale(${1.15 + 0.4 * p}) rotateX(${rx - spin * 0.35 - 40}deg) rotateY(${ry + spin * 0.3 + 60}deg)`, offset: 0.53 },
    { transform: `scale(1) rotateX(${rx - spin * 0.12 - 60}deg) rotateY(${ry + spin * 0.1}deg)`, offset: 0.7 },
    { transform: `scale(1.12) rotateX(${rx - 35}deg) rotateY(${ry + 12}deg)`, offset: 0.85 },
    { transform: `scale(1) rotateX(${rx}deg) rotateY(${ry}deg)` },
  ], { duration: ms, fill: "both" });
  shade.animate([{ opacity: 0.1 }, { opacity: 0.5, offset: 0.36 }, { opacity: 0.15, offset: 0.53 }, { opacity: 0.5 }], { duration: ms, fill: "both" });
  for (const t of [0.36, 0.7, 0.87]) later(ms * t, () => { sfx("dice"); buzz(Math.round(8 + 14 * p)); });
  later(ms, () => {
    const sign = el("div", "steps", `${value}칸!`);
    tray.append(sign);
    sfx("slam", 0.2 + 0.6 * p);
    buzz(30);
  });
  later(ms + SETTLE - 120, () => tray.classList.add("gone"));
  later(ms + SETTLE + 150, () => tray.remove());
}

/** 말아 둔 양탄자가 툭 떨어진 뒤 주르륵 펼쳐진다. */
export function unroll(rug, later, mine = false) {
  const [cloth, roll] = rug.children, drop = 230, ms = 430;
  roll.style.display = "block";
  roll.animate([{ transform: "translate(-50%,0) scale(2.1)", opacity: 0 }, { transform: "translate(-50%,0) scale(1)", opacity: 1 }], { duration: drop, easing: "ease-in", fill: "backwards" });
  roll.animate([{ left: "3%", width: "20%" }, { left: "97%", width: "5%" }], { duration: ms, delay: drop, easing: "cubic-bezier(.3,.1,.4,1)", fill: "both" });
  cloth.animate([{ clipPath: "inset(-10% 97% -10% -5%)" }, { clipPath: "inset(-10% 3% -10% -5%)" }], { duration: ms, delay: drop, easing: "cubic-bezier(.3,.1,.4,1)", fill: "backwards" });
  later(drop, () => { sfx("place", 0.8); buzz(18); });
  later(drop + 60, () => sfx("whoosh"));
  later(drop + ms, () => {
    roll.style.display = "none";
    sfx("card");
    if (mine) cloth.append(el("i", "glint"));  // 내가 깐 것은 비단처럼 한 번 반짝인다
    cloth.animate([{ transform: "none" }, { transform: "scale(1.05, .95)" }, { transform: "scale(.98, 1.03)" }, { transform: "none" }], { duration: 190 });
  });
}
