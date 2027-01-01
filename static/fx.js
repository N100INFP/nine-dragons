// 게임들이 함께 쓰는 움직임, 소리, 진동. 쓰는 법은 docs/ADDING_A_GAME.md의 "움직임과 소리".
// 기기에서 "동작 줄이기"를 켰으면 날아가기와 흔들림은 건너뛰고 바로 끝난다.
const query = matchMedia("(prefers-reduced-motion: reduce)");
export const calm = () => query.matches;
export const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const rectOf = (x) => (x instanceof Element ? x.getBoundingClientRect() : x);
const run = (node, frames, options) => node.animate(frames, options).finished.catch(() => {});

// 날아다니는 것들이 놓이는 층. 게임 화면이 다시 그려져도 사라지지 않는다.
function layer(like, wrap) {
  const scope = like?.closest?.("[class*='game-']");
  const outer = document.createElement("div");
  outer.className = scope ? [...scope.classList].filter((c) => c.startsWith("game-")).join(" ") : "";
  outer.style.cssText = "position:fixed;inset:0;display:block;margin:0;padding:0;overflow:hidden;pointer-events:none;z-index:8;background:none;border:0";
  outer.setAttribute("aria-hidden", "true");
  let inner = outer;
  if (wrap) {
    inner = document.createElement("div");
    inner.className = wrap;
    inner.style.cssText = "position:static;display:block;margin:0;padding:0;background:none;border:0;box-shadow:none";
    outer.append(inner);
  }
  document.body.append(outer);
  return { inner, remove: () => outer.remove() };
}

/**
 * node의 복사본을 from에서 to로 날린다. from과 to는 요소나 getBoundingClientRect() 값.
 *   ms, delay   걸리는 시간, 시작 전 대기
 *   arc         포물선 높이(px)
 *   spin        도착할 때까지 도는 각도
 *   lift        가운데에서 커지는 배율
 *   hide        날아가는 동안 감춰 둘 도착지 요소
 *   scope       게임 CSS를 받을 기준 요소. node가 화면에 붙어 있지 않을 때 준다
 *   wrap        CSS 변수가 게임 안쪽 요소에 있을 때 그 요소의 클래스
 */
export async function fly(node, from, to, { ms = 420, delay = 0, arc = 40, spin = 0, lift = 1.12, hide, scope, wrap } = {}) {
  if (calm() || !from || !to) return;
  const a = rectOf(from), b = rectOf(to);
  if (!a.width || !b.width) return;
  const home = layer(scope ?? (node.isConnected ? node : from), wrap);
  const copy = node.cloneNode(true);
  copy.removeAttribute("id");
  const w = node.isConnected ? node.getBoundingClientRect().width || b.width : b.width;
  const h = node.isConnected ? node.getBoundingClientRect().height || b.height : b.height;
  copy.style.cssText += `;position:absolute;left:0;top:0;margin:0;width:${w}px;height:${h}px;visibility:visible;transform-origin:0 0`;
  home.inner.append(copy);
  if (hide) hide.style.visibility = "hidden";
  const at = (r, k, dy = 0, turn = 0) => {
    const s = (r.width / w) * k, x = r.left + (r.width - w * s) / 2, y = r.top + (r.height - h * s) / 2 + dy;
    return { transform: `translate(${x}px,${y}px) scale(${s}) translate(${w / 2}px,${h / 2}px) rotate(${turn}deg) translate(${-w / 2}px,${-h / 2}px)` };
  };
  const middle = { left: (a.left + b.left) / 2, top: (a.top + b.top) / 2, width: (a.width + b.width) / 2, height: (a.height + b.height) / 2 };
  try {
    await run(copy, [
      { ...at(a, 1), easing: "ease-out" },
      { ...at(middle, lift, -arc, spin / 2), easing: "ease-in" },
      at(b, 1, 0, spin),
    ], { duration: ms, delay, fill: "both" });
  } finally {
    home.remove();
    if (hide) hide.style.visibility = "";
  }
}

/** 부딪힌 듯 흔든다. power는 0~1. */
export function shake(node, power = 0.5) {
  if (calm()) return Promise.resolve();
  const d = 3 + power * 11;
  return run(node, [0, -1, 0.8, -0.55, 0.3, 0].map((k, i) => ({ transform: `translate(${k * d}px,${(i % 2 ? 1 : -1) * k * d * 0.5}px)` })), { duration: 220 + power * 180 });
}
/** 빛의 고리가 퍼진다. 중요한 순간을 짚을 때만 쓴다. */
export function wave(node, { color = "#f0b84a", size = 1.9, ms = 650 } = {}) {
  if (calm() || !node?.isConnected) return;
  const r = node.getBoundingClientRect(), home = layer(node), ring = document.createElement("i");
  ring.style.cssText = `position:absolute;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;border:4px solid ${color};border-radius:14px;box-shadow:0 0 26px ${color}`;
  home.inner.append(ring);
  run(ring, [{ transform: "scale(.95)", opacity: 1 }, { transform: `scale(${size})`, opacity: 0 }], { duration: ms, easing: "ease-out", fill: "both" }).then(home.remove);
}
/** 톡 튀어 오른다. 점수나 개수가 바뀐 곳에. */
export function pop(node, scale = 1.35) {
  if (calm()) return Promise.resolve();
  return run(node, [{ transform: "scale(1)" }, { transform: `scale(${scale})`, offset: 0.35 }, { transform: "scale(1)" }], { duration: 380, easing: "ease-out" });
}
/** 카드를 뒤집는다. 옆면이 되는 순간 swap()으로 내용을 바꾸고, 새 요소를 돌려주면 그 요소로 이어 간다. */
export async function flip(node, swap, ms = 420) {
  if (calm()) { swap(); return; }
  const side = "perspective(600px) rotateY(90deg)", flat = "perspective(600px) rotateY(0deg)";
  await run(node, [{ transform: flat }, { transform: side }], { duration: ms / 2, easing: "ease-in" });
  const next = swap() ?? node;
  await run(next, [{ transform: side }, { transform: flat }], { duration: ms / 2, easing: "ease-out" });
}
/** 요소 가운데에서 조각이 튄다. */
export function burst(at, { colors = ["#f0b84a", "#f4eedf"], count = 14, spread = 90, size = 8 } = {}) {
  if (calm()) return;
  const r = rectOf(at), home = layer();
  const jobs = Array.from({ length: count }, (_, i) => {
    const p = document.createElement("i"), turn = (i / count) * Math.PI * 2 + Math.random() * 0.5, far = spread * (0.5 + Math.random() * 0.5);
    p.style.cssText = `position:absolute;left:${r.left + r.width / 2 - size / 2}px;top:${r.top + r.height / 2 - size / 2}px;width:${size}px;height:${size}px;border-radius:${i % 2 ? "50%" : "2px"};background:${colors[i % colors.length]}`;
    home.inner.append(p);
    return run(p, [
      { transform: "none", opacity: 1 },
      { transform: `translate(${Math.cos(turn) * far}px,${Math.sin(turn) * far + 20}px) rotate(${Math.random() * 360}deg) scale(.4)`, opacity: 0 },
    ], { duration: 450 + Math.random() * 250, easing: "cubic-bezier(.1,.7,.4,1)", fill: "forwards" });
  });
  Promise.all(jobs).then(home.remove);
}
/** 화면 가득 색종이. 공통 화면이 이긴 사람에게 자동으로 보여 준다. */
export function confetti() {
  if (calm()) return;
  const home = layer(), colors = ["#f0b84a", "#e2694f", "#5fc9c0", "#f4eedf", "#a5dc7a"];
  const jobs = Array.from({ length: 70 }, (_, i) => {
    const p = document.createElement("i"), x = Math.random() * innerWidth;
    p.style.cssText = `position:absolute;left:${x}px;top:-20px;width:${7 + Math.random() * 6}px;height:${10 + Math.random() * 7}px;background:${colors[i % colors.length]}`;
    home.inner.append(p);
    return run(p, [
      { transform: "none" },
      { transform: `translate(${Math.random() * 160 - 80}px,${innerHeight + 60}px) rotate(${Math.random() * 1080 - 540}deg) rotateX(${Math.random() * 900}deg)` },
    ], { duration: 1700 + Math.random() * 1500, delay: Math.random() * 500, easing: "cubic-bezier(.2,.5,.6,1)", fill: "both" });
  });
  Promise.all(jobs).then(home.remove);
}

/* 소리: 파일 없이 만들어 낸다. 아이폰은 무음 스위치를 따른다. */
let audio = null, muted = false;
try { muted = localStorage.getItem("muted") === "1"; } catch {}
export const isMuted = () => muted;
export function setMuted(value) {
  muted = value;
  try { localStorage.setItem("muted", value ? "1" : "0"); } catch {}
}
// 브라우저는 화면을 한 번 만진 뒤에야 소리를 허락한다.
function wake() {
  try {
    audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
    if (audio.state !== "running") audio.resume().catch(() => {});
  } catch {}
}
for (const type of ["pointerup", "touchend", "keydown"]) addEventListener(type, wake, { capture: true, passive: true });

function envelope(t, dur, vol) {
  const g = audio.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(audio.destination);
  return g;
}
function tone(freq, { at = 0, dur = 0.15, vol = 0.15, type = "sine", to = freq } = {}) {
  const t = audio.currentTime + at, o = audio.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o.connect(envelope(t, dur, vol));
  o.start(t);
  o.stop(t + dur + 0.02);
}
let hiss = null;
function noise({ at = 0, dur = 0.1, vol = 0.2, freq = 1200, to = freq, q = 0.8, type = "bandpass" } = {}) {
  if (!hiss) {
    hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = audio.currentTime + at, s = audio.createBufferSource(), f = audio.createBiquadFilter();
  s.buffer = hiss;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  s.connect(f).connect(envelope(t, dur, vol));
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}
const SOUNDS = {
  tap: () => tone(620, { dur: 0.05, vol: 0.07, type: "triangle" }),
  pick: () => tone(440, { dur: 0.09, vol: 0.1, type: "triangle", to: 660 }),
  whoosh: () => noise({ dur: 0.24, vol: 0.13, freq: 500, to: 2400 }),
  card: () => noise({ dur: 0.09, vol: 0.2, freq: 3200, to: 1500 }),
  flip: () => { noise({ dur: 0.07, vol: 0.16, freq: 2600 }); noise({ at: 0.1, dur: 0.06, vol: 0.2, freq: 1700 }); },
  place: (p) => { tone(190, { dur: 0.1, vol: 0.2 + p * 0.1, to: 90 }); noise({ dur: 0.05, vol: 0.18, freq: 1400 }); },
  slam: (p) => { tone(130, { dur: 0.25, vol: 0.3 + p * 0.25, to: 45 }); noise({ dur: 0.12, vol: 0.2 + p * 0.25, freq: 900, to: 250 }); },
  coin: () => { tone(1180, { dur: 0.09, vol: 0.09, type: "triangle" }); tone(1570, { at: 0.06, dur: 0.2, vol: 0.09, type: "triangle" }); },
  dice: () => { for (let i = 0; i < 3; i++) noise({ at: i * 0.045 + Math.random() * 0.02, dur: 0.035, vol: 0.22, freq: 1500 + Math.random() * 1500, q: 3 }); },
  tick: (p) => tone(260 + p * 260, { dur: 0.045, vol: 0.1, type: "square" }),
  // 두구두구. power 1이면 약 1.4초, 0.5면 0.7초
  drum: (p) => { const n = Math.max(3, Math.round(p * 20)); for (let i = 0; i < n; i++) tone(120, { at: i * 0.07, dur: 0.08, vol: 0.08 + (0.2 * i) / n, to: 70 }); },
  turn: () => { tone(523, { dur: 0.14, vol: 0.1 }); tone(784, { at: 0.11, dur: 0.24, vol: 0.1 }); },
  good: () => { tone(523, { dur: 0.13, vol: 0.12, type: "triangle" }); tone(659, { at: 0.08, dur: 0.13, vol: 0.12, type: "triangle" }); tone(880, { at: 0.16, dur: 0.26, vol: 0.12, type: "triangle" }); },
  bad: () => { tone(300, { dur: 0.2, vol: 0.12, type: "triangle", to: 220 }); tone(210, { at: 0.16, dur: 0.34, vol: 0.12, type: "triangle", to: 130 }); },
  start: () => { tone(98, { dur: 1.1, vol: 0.32, to: 82 }); tone(196, { dur: 0.7, vol: 0.12, to: 164 }); noise({ dur: 0.25, vol: 0.12, freq: 500, to: 180 }); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.12, dur: i === 5 ? 0.6 : 0.16, vol: 0.13, type: "triangle" })),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, { at: i * 0.17, dur: i === 3 ? 0.55 : 0.2, vol: 0.1, type: "triangle" })),
};
/** 소리 내기. power(0~1)는 place, slam, tick의 세기나 높이. */
export function sfx(name, power = 0.5) {
  if (muted || document.hidden || audio?.state !== "running") return;
  try { SOUNDS[name](power); } catch (e) { console.warn(e); }
}
/** 진동. 안드로이드에서만 되고 아이폰에서는 조용히 지나간다. */
export function buzz(pattern = 15) {
  if (muted || calm()) return;
  try { navigator.vibrate?.(pattern); } catch {}
}
