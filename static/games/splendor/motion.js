// 달빛 찻집의 움직임. 결과는 이미 서버가 정한 뒤이고, 여기서는 보여 주기만 한다.
const calm = matchMedia("(prefers-reduced-motion: reduce)");
export const still = () => calm.matches;
export const buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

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
  function bump(e) {
    e?.animate([{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(1)" }], { duration: 260 });
  }

  // 재료 하나가 포물선을 그리며 날아간다. 도착하면 land를 부른다.
  function toss(good, from, to, delay, land) {
    if (!from || !to) return;
    const i = h("span", "t-fly", icon(good));
    const lift = Math.min(from.y, to.y) - 50, mid = (from.x + to.x) / 2;
    const at = (x, y, s, r) => `translate(${x - 17}px, ${y - 17}px) scale(${s}) rotate(${r}deg)`;
    play(i, [
      { transform: at(from.x, from.y, 0.6, 0), opacity: 0 },
      { transform: at(from.x, from.y - 14, 1.3, 0), opacity: 1, offset: 0.15, easing: "ease-out" },
      { transform: at(mid, Math.max(20, lift), 1.15, 160), offset: 0.55, easing: "ease-in" },
      { transform: at(to.x, to.y, 0.7, 340), opacity: 1 },
    ], { duration: 620, delay }).then(land);
  }
  function tossAll(goods, from, to, delay = 0) {
    goods.forEach((g, k) => {
      const end = to(g);
      toss(g, from(g), rect(end), delay + k * 110, () => bump(end));
    });
    return delay + goods.length * 110 + 560;
  }

  // 카드가 떠올라 가운데에서 잠깐 보인 뒤 주인에게 간다.
  function lift(node, from, to, { steam = false, delay = 0 } = {}) {
    if (!node || !from || !to) return 0;
    const box = h("div", "t-lift", node);
    if (steam) box.append(h("i", "t-steam"), h("i", "t-steam b"), h("i", "t-steam c"));
    box.style.width = `${from.w}px`;
    const cx = innerWidth / 2, cy = innerHeight * 0.4, big = Math.min(2.1, (innerWidth * 0.5) / from.w);
    const at = (x, y, s, r = 0) => `translate(${x - from.w / 2}px, ${y - from.h / 2}px) scale(${s}) rotate(${r}deg)`;
    const duration = steam ? 1250 : 800;
    play(box, [
      { transform: at(from.x, from.y, 1), easing: "cubic-bezier(.2,.8,.3,1)" },
      { transform: at(cx, cy, steam ? big : 1.25, -3), offset: 0.32 },
      { transform: at(cx, cy - 6, steam ? big : 1.25, 2), offset: 0.68, easing: "ease-in" },
      { transform: at(to.x, to.y, 0.25), opacity: 0.6 },
    ], { duration, delay });
    return delay + duration;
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
  function moonrise(delay) {
    const m = h("div", "t-moonrise", icon("moon"));
    play(m, [
      { opacity: 0, transform: "translateY(45vh)" },
      { opacity: 1, transform: "translateY(0)", offset: 0.45, easing: "ease-out" },
      { opacity: 1, transform: "translateY(0)", offset: 0.75 },
      { opacity: 0, transform: "translateY(-12vh)" },
    ], { duration: 1700, delay });
    return banner("low", 1700, delay, h("b", "", "보름달이 떴어요"), h("small", "", "이번 라운드에 메뉴를 열면 달빛 선물"));
  }
  function lanterns(delay) {
    for (let k = 0; k < 16; k++) {
      const l = h("i", "t-lantern"), x = Math.random() * 100, drift = Math.random() * 80 - 40;
      l.style.left = `${x}%`;
      play(l, [
        { opacity: 0, transform: "translate(0, 0)" }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.75 },
        { opacity: 0, transform: `translate(${drift}px, -105vh)` },
      ], { duration: 3600 + Math.random() * 1800, delay: delay + Math.random() * 1400 });
    }
  }

  /* 차 우리기: 움직이는 눈금을 눌러 멈춘 뒤 따른다. 맛은 기분일 뿐 규칙에는 영향이 없다. */
  function brew(name, pour) {
    const needle = h("i", "t-needle"), gauge = h("div", "t-gauge", h("i", "t-zone"), needle);
    const word = h("p", "", "알맞게 우러났을 때 따라 주세요");
    const cup = h("div", "t-cup", h("i", "t-tea"), h("i", "t-stream"), h("i", "t-steam"), h("i", "t-steam b"), h("i", "t-steam c"));
    const go = h("button", "primary", "지금 따르기"), back = h("button", "plain", "취소");
    go.type = back.type = "button";
    const box = h("div", "t-brew", h("div", "t-brewbox", h("h3", "", name), cup,
      h("div", "t-scale", h("small", "", "연하게"), h("small", "", "딱 좋게"), h("small", "", "진하게")),
      gauge, word, h("small", "", "우리는 정도는 재미일 뿐, 점수는 같아요"), h("div", "t-act", back, go)));
    layer.append(box);
    const start = performance.now();
    let at = 0, frame = 0;
    const tick = (now) => {
      at = (1 - Math.cos(((now - start) / 1000) * Math.PI)) / 2;  // 2초에 한 번 오간다
      needle.style.left = `${at * 100}%`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const close = () => { cancelAnimationFrame(frame); box.remove(); };
    back.onclick = close;
    go.focus({ preventScroll: true });
    go.onclick = async () => {
      go.disabled = back.disabled = true;
      cancelAnimationFrame(frame);
      const good = Math.abs(at - 0.5) < 0.1;
      word.textContent = good ? "향이 딱 좋아요!" : at < 0.5 ? "은은하고 연한 맛이에요" : "깊고 진한 맛이에요";
      cup.style.setProperty("--brew", at < 0.4 ? "#c9b45a" : at < 0.6 ? "#a8752c" : "#6b3d1c");
      box.classList.add("pouring");
      if (good) box.classList.add("perfect");
      buzz(good ? [20, 40, 30] : 20);
      await wait(950);
      if (dead) return;
      await pour();
      close();
    };
    return close;
  }

  return {
    rect, tossAll, lift, banner, moonrise, lanterns, brew, bump,
    destroy() { dead = true; layer.replaceChildren(); },
  };
}
