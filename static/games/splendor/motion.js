// 용궁 보물전의 움직임. 결과는 이미 서버가 정한 뒤이고, 여기서는 보여 주기만 한다.
import { burst, pop as bump, sfx } from "/static/fx.js";

export function createMotion(layer, icon, h) {
  let dead = false;
  const inView = (r) => {
    // 화면 밖에 있는 자리로는 가장자리까지만 날아간다.
    const x = Math.min(innerWidth - 10, Math.max(10, r.left + r.width / 2));
    const y = Math.min(innerHeight - 10, Math.max(10, r.top + r.height / 2));
    return { x, y, w: r.width, h: r.height };
  };
  const rect = (e) => e && inView(e.getBoundingClientRect());

  async function play(node, frames, opts) {
    if (dead) return;
    layer.append(node);
    try { await node.animate(frames, { fill: "both", ...opts }).finished; } catch {}
    node.remove();
  }
  // 보석 하나가 포물선을 그리며 날아간다. 도착하면 land를 부른다.
  // stop이 있으면 그 자리(가운데)에서 크게 멈춰 무엇을 가져가는지 보여 준다.
  function toss(good, from, to, delay, land, stop) {
    if (!from || !to) return;
    const i = h("span", "t-fly", icon(good));
    const lift = Math.min(from.y, to.y) - 50, mid = (from.x + to.x) / 2;
    const at = (x, y, s, r) => `translate(${x - 17}px, ${y - 17}px) scale(${s}) rotate(${r}deg)`;
    if (stop) return void play(i, [
      { transform: at(from.x, from.y, 0.8, 0), opacity: 0, easing: "cubic-bezier(.2,.8,.3,1)" },
      { transform: at(stop.x, stop.y, 2.2, 0), opacity: 1, offset: 0.3 },
      { transform: at(stop.x, stop.y - 5, 2.2, 0), offset: 0.68, easing: "ease-in" },
      { transform: at(to.x, to.y, 0.7, 180), opacity: 1 },
    ], { duration: 1150, delay }).then(land);
    play(i, [
      { transform: at(from.x, from.y, 0.6, 0), opacity: 0 },
      { transform: at(from.x, from.y - 14, 1.3, 0), opacity: 1, offset: 0.15, easing: "ease-out" },
      { transform: at(mid, Math.max(20, lift), 1.15, 160), offset: 0.55, easing: "ease-in" },
      { transform: at(to.x, to.y, 0.7, 340), opacity: 1 },
    ], { duration: 480, delay }).then(land);
  }
  function tossAll(goods, from, to, delay = 0, show = false) {
    goods.forEach((g, k) => {
      const end = to(g), stop = show && { x: innerWidth / 2 + (k - (goods.length - 1) / 2) * 84, y: innerHeight * 0.4 };
      if (show) later(delay + k * 75, () => sfx("pick"));
      toss(g, from(g), rect(end), delay + k * 75, () => { bump(end); sfx("coin"); }, stop);
    });
    return delay + goods.length * 75 + (show ? 1080 : 420);
  }

  // 카드가 주인에게 간다. show면 가운데에서 크게 멈춰 누가 무엇을 가져가는지 보여 준다.
  function lift(node, from, to, { show = true, word = "", hold = false, big = false, delay = 0 } = {}) {
    if (!node || !from || !to) return delay;
    const box = h("div", `t-lift${big ? " big" : ""}`, node, word && h("b", "t-word", word));
    box.style.width = `${from.w}px`;
    const cx = innerWidth / 2, cy = innerHeight * 0.42, zoom = Math.min(big ? 2.3 : 1.7, (innerWidth * 0.5) / from.w);
    box.style.setProperty("--zoom", zoom);
    const at = (x, y, s, r = 0) => `translate(${x - from.w / 2}px, ${y - from.h / 2}px) scale(${s}) rotate(${r}deg)`;
    const duration = !show ? 320 : hold ? 1350 : 750;
    later(delay, () => sfx(big ? "whoosh" : "card"));
    play(box, [
      { transform: at(from.x, from.y, 1), easing: "cubic-bezier(.2,.8,.3,1)" },
      ...(show ? [
        { transform: at(cx, cy, zoom, -2), offset: 0.25 },
        { transform: at(cx, cy - 6, zoom, 1), offset: 0.75, opacity: 1, easing: "ease-in" },
      ] : []),
      { transform: at(to.x, to.y, 0.25), opacity: 0.6 },
    ], { duration, delay });
    return delay + duration;
  }
  // 보물이 들어온 자리에서 빛이 터진다. 귀한 보물일수록 크게.
  function shine(e, tier = 0) {
    burst(e, { colors: ["#ffe08a", "#fff", "#8ff3ff"], count: 12 + tier * 16, spread: 60 + tier * 45 });
    sfx("good");
  }

  function banner(cls, ms, delay, ...kids) {
    const b = h("div", `t-banner ${cls}`, ...kids);
    play(b, [
      { opacity: 0, transform: "translate(-50%, 24px) scale(.9)" },
      { opacity: 1, transform: "translate(-50%, 0) scale(1)", offset: 0.18, easing: "ease-out" },
      { opacity: 1, transform: "translate(-50%, 0) scale(1)", offset: 0.82 },
      { opacity: 0, transform: "translate(-50%, -18px) scale(1)" },
    ], { duration: ms, delay });
    return delay + ms;
  }
  const later = (ms, act) => setTimeout(() => { if (!dead) act(); }, ms);

  return {
    rect, tossAll, lift, shine, banner, later,
    destroy() { dead = true; layer.replaceChildren(); },
  };
}
