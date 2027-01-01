// 꾹 눌러(마우스는 바로) 끌어다 놓기. 손가락으로 쓸어 넘기는 스크롤은 그대로 된다.
import { buzz, calm, sfx } from "/static/fx.js";

const HOLD = 220, SLIP = 9;

/**
 * grab(요소)는 끌 수 있으면 {tray, slots, drop(i)}를, 아니면 null을 돌려준다.
 * tray는 끄는 동안 layer에 띄울 상자, slots는 그 안의 놓을 자리들이다.
 */
export function createDrag({ root, layer, grab }) {
  let start = null, held = null, swallow = false;
  const still = () => { clearTimeout(start?.timer); start = null; };

  function begin() {
    const { node, x, y, touch } = start, job = grab(node);
    still();
    if (!job) return;
    const r = node.getBoundingClientRect(), ghost = node.cloneNode(true);
    ghost.classList.add("ghost");
    ghost.style.cssText = `width:${r.width}px;height:${r.height}px`;
    layer.append(job.tray, ghost);
    node.classList.add("lifted");
    held = { ...job, node, ghost, r, dx: r.left - x, dy: r.top - y - (touch ? r.height * 0.6 : 0), over: -1 };
    buzz(18);
    sfx("pick");
    move(x, y);
  }
  function move(x, y) {
    const h = held;
    h.ghost.style.transform = `translate(${x + h.dx}px,${y + h.dy}px) rotate(-4deg) scale(1.08)`;
    const box = h.tray.getBoundingClientRect();
    let best = -1, near = Infinity;
    if (y > box.top - 30) h.slots.forEach((s, i) => {  // 가장 가까운 자리에 붙는다
      const r = s.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - x, (r.top + r.height / 2 - y) * 1.6);
      if (d < near) { near = d; best = i; }
    });
    if (best === h.over) return;
    h.slots[h.over]?.classList.remove("on");
    h.slots[best]?.classList.add("on");
    h.tray.classList.toggle("ready", best >= 0);
    if (best >= 0) { buzz(8); sfx("tap"); }
    h.over = best;
  }
  function clear(h) { h.ghost.remove(); h.tray.remove(); h.node.classList.remove("lifted"); }
  async function release(cancelled) {
    const h = held;
    held = null;
    swallow = true;  // 놓을 때 따라오는 click이 설명 창을 열지 않게
    setTimeout(() => (swallow = false), 60);
    if (!cancelled && h.over >= 0) {
      const from = h.ghost.getBoundingClientRect();
      clear(h);
      h.drop(h.over, from);
      return;
    }
    h.tray.remove();
    if (!calm()) await h.ghost.animate([{}, { transform: `translate(${h.r.left}px,${h.r.top}px)` }], { duration: 200, easing: "ease-out" }).finished.catch(() => {});
    clear(h);
  }
  const on = {
    pointermove(ev) {
      if (!ev.isPrimary) return;
      if (held) { move(ev.clientX, ev.clientY); return; }
      if (!start || Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < SLIP) return;
      if (start.touch) still(); else { begin(); if (held) move(ev.clientX, ev.clientY); }
    },
    pointerup(ev) { if (ev.isPrimary) { still(); if (held) release(false); } },
    pointercancel(ev) { if (ev.isPrimary) { still(); if (held) release(true); } },
  };
  root.addEventListener("pointerdown", (ev) => {
    if (held || ev.button || !ev.isPrimary) return;
    const node = ev.target.closest("[data-drag]");
    if (!node) return;
    start = { node, x: ev.clientX, y: ev.clientY, touch: ev.pointerType !== "mouse" };
    if (start.touch) start.timer = setTimeout(begin, HOLD);
  });
  root.addEventListener("touchmove", (ev) => { if (held) ev.preventDefault(); }, { passive: false });
  root.addEventListener("contextmenu", (ev) => { if (held || start?.touch) ev.preventDefault(); });
  root.addEventListener("dragstart", (ev) => ev.preventDefault());
  root.addEventListener("click", (ev) => { if (swallow) { ev.stopPropagation(); ev.preventDefault(); } }, true);
  for (const k in on) addEventListener(k, on[k]);
  return {
    cancel() { still(); if (held) { const h = held; held = null; clear(h); } },
    destroy() { this.cancel(); for (const k in on) removeEventListener(k, on[k]); },
  };
}
