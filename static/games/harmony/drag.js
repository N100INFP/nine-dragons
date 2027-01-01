// 들어서 옮기기: 카드와 접시는 꾹 눌러서(마우스는 바로), 손의 토큰은 바로 들린다. 쓸어 넘기는 스크롤은 그대로 된다.
import { buzz, calm, sfx } from "/static/fx.js";

const HOLD_MS = 220;  // 이만큼 누르고 있으면 들린다
const SLIP = 9;       // 그 전에 이만큼 움직이면 스크롤로 본다

/**
 * pick(누른 곳)이 들 수 있는 것을 알려 준다. 없으면 null.
 *   from   들리는 요소           ghost  손가락을 따라다닐 요소, size [폭, 높이]
 *   quick  기다리지 않고 들기      up     손가락 위로 띄우는 높이(터치만)
 *   start()                      들렸을 때. 놓을 곳을 표시한다
 *   over(x, y, fingerY)          지금 가리키는 놓을 곳(요소) 또는 null
 *   drop(곳)                     놓았을 때. 끝날 때까지 든 것이 그 자리에 남는다
 *   end()                        어떻게 끝났든 마지막에
 */
export function grabber(root, pick) {
  let press = null, held = null, swallow = false;

  function begin(x, y) {
    const { thing, touch } = press;
    clearTimeout(press.timer);
    press = null;
    const [w, h] = thing.size, ghost = document.createElement("div");
    ghost.className = "ghost";
    ghost.style.width = `${w}px`;
    ghost.style.height = `${h}px`;
    ghost.append(thing.ghost);
    root.append(ghost);
    held = { ...thing, ghost, w, h, rise: touch ? thing.up ?? h * 0.7 : 4, home: thing.from.getBoundingClientRect(), spot: null };
    thing.from.classList.add("lifted");
    thing.start?.();
    sfx("pick");
    buzz(15);
    move(x, y);
  }
  function move(x, y) {
    const top = y - held.rise;
    held.ghost.style.transform = `translate(${x - held.w / 2}px,${top - held.h / 2}px) rotate(-3deg)`;
    const spot = held.over(x, top, y) ?? null;
    if (spot === held.spot) return;
    held.spot?.classList.remove("near");
    spot?.classList.add("near");
    if (spot) sfx("tick", 0.3);
    held.spot = spot;
  }
  function clear(now) {
    now.ghost.remove();
    now.from.classList.remove("lifted");
    now.spot?.classList.remove("near");
  }
  async function release(cancelled) {
    const now = held;
    held = null;
    swallow = true;  // 놓을 때 따라오는 click은 무시한다
    setTimeout(() => (swallow = false), 60);
    if (!cancelled && now.spot) {
      waiting = now;
      const job = now.drop(now.spot);
      now.end?.(true);
      await job;
      if (waiting === now) waiting = null;
    } else {
      now.end?.(false);
      if (!calm()) await now.ghost.animate([{}, { transform: `translate(${now.home.left}px,${now.home.top}px)` }], { duration: 180, easing: "ease-out" }).finished.catch(() => {});
    }
    clear(now);
  }
  let waiting = null;  // 놓았지만 서버의 답을 기다리는 것

  const down = (e) => {
    if (held || e.button || !e.isPrimary) return;
    const thing = pick(e.target);
    if (!thing) return;
    press = { thing, x: e.clientX, y: e.clientY, touch: e.pointerType !== "mouse" };
    if (press.touch && !thing.quick) press.timer = setTimeout(() => begin(e.clientX, e.clientY), HOLD_MS);
  };
  const drag = (e) => {
    if (!e.isPrimary) return;
    if (held) { move(e.clientX, e.clientY); return; }
    if (!press || Math.hypot(e.clientX - press.x, e.clientY - press.y) < SLIP) return;
    if (press.touch && !press.thing.quick) letGo();
    else begin(e.clientX, e.clientY);
  };
  const letGo = () => { clearTimeout(press?.timer); press = null; };
  const up = (e) => { if (!e.isPrimary) return; letGo(); if (held) release(e.type === "pointercancel"); };
  const noScroll = (e) => { if (held) e.preventDefault(); };
  const noMenu = (e) => { if (held || press?.touch) e.preventDefault(); };
  const noClick = (e) => { if (swallow) { e.stopPropagation(); e.preventDefault(); } };
  root.addEventListener("pointerdown", down);
  root.addEventListener("touchmove", noScroll, { passive: false });
  root.addEventListener("contextmenu", noMenu);
  root.addEventListener("click", noClick, true);
  addEventListener("pointermove", drag);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);

  return {
    active: () => !!held,
    /** 방금 놓은 것을 거두고 그 자리를 돌려준다. 연출이 거기서 이어진다. */
    take() {
      letGo();
      if (held) { const now = held; held = null; clear(now); now.end?.(false); }
      const now = waiting;
      waiting = null;
      if (!now) return null;
      const r = now.ghost.getBoundingClientRect();
      clear(now);
      return r;
    },
    destroy() {
      letGo();
      held = null;
      root.removeEventListener("pointerdown", down);
      root.removeEventListener("touchmove", noScroll);
      root.removeEventListener("contextmenu", noMenu);
      root.removeEventListener("click", noClick, true);
      removeEventListener("pointermove", drag);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
    },
  };
}
/** 화면의 점이 요소 안에 있는지. pad만큼 넉넉하게 본다. */
export const inside = (node, x, y, pad = 10) => {
  const r = node.getBoundingClientRect();
  return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad;
};
