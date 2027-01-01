// 카드를 끌어다 놓기. 누른 채 조금 움직이면 카드가 손가락을 따라온다.
//   pick(node)  끌 수 있으면 {zones: [놓을 수 있는 요소, ...], drop(요소, 이벤트)}, 아니면 null
import { sfx, buzz } from "/static/fx.js";

const SLIP = 9;
export function createDrag(root, pick) {
  let press = null, held = null, swallow = false;
  const inside = (r, e) => e.clientX > r.left - 8 && e.clientX < r.right + 8 && e.clientY > r.top - 8 && e.clientY < r.bottom + 8;

  function clear() {
    press = null;
    if (!held) return;
    held.ghost.remove();
    held.node.style.opacity = "";
    for (const z of held.zones) z.classList.remove("zone", "over");
    root.classList.remove("dragging");
    held = null;
  }
  function begin() {
    const plan = pick(press.node), { node } = press;
    press = null;
    swallow = true;
    if (!plan) return;
    const r = node.getBoundingClientRect(), ghost = node.cloneNode(true);
    ghost.classList.add("ghost");
    ghost.classList.remove("chosen", "off");
    ghost.style.cssText = `width:${r.width}px;height:${r.height}px;margin:0`;
    root.append(ghost);
    node.style.opacity = ".25";
    root.classList.add("dragging");
    held = { ...plan, node, ghost, over: null, x: null };
    for (const z of held.zones) z.classList.add("zone");
    sfx("pick");
    buzz(12);
  }
  function move(e) {
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLIP) begin();
    if (!held || held.sent) return;
    const tilt = Math.max(-14, Math.min(14, (e.clientX - (held.x ?? e.clientX)) * 1.5));
    held.x = e.clientX;
    held.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY - (e.pointerType === "mouse" ? 0 : 26)}px) translate(-50%, -50%) rotate(${tilt}deg) scale(1.12)`;
    if (e.clientY < 46) scrollBy(0, -10);
    const over = held.zones.find((z) => inside(z.getBoundingClientRect(), e)) ?? null;
    if (over === held.over) return;
    held.over?.classList.remove("over");
    over?.classList.add("over");
    if (over) { sfx("tick", 0.5); buzz(8); }
    held.over = over;
  }
  function up(e) {
    press = null;
    if (swallow) setTimeout(() => { swallow = false; });
    if (!held || held.sent) return;
    const { over, drop } = held;
    if (!over) { sfx("card"); clear(); return; }
    held.sent = true;  // 답이 올 때까지 놓은 자리에 둔다
    drop(over, e);
  }
  const down = (e) => {
    if (press || held || e.button || !e.isPrimary) return;
    const node = e.target.closest("[data-drag]");
    if (node && !node.disabled) press = { node, x: e.clientX, y: e.clientY };
  };
  const noClick = (e) => { if (swallow) { e.stopPropagation(); e.preventDefault(); } };
  const on = [["pointermove", move], ["pointerup", up], ["pointercancel", clear]];
  root.addEventListener("pointerdown", down);
  root.addEventListener("click", noClick, true);
  for (const [k, f] of on) addEventListener(k, f);
  return { clear, destroy() { clear(); for (const [k, f] of on) removeEventListener(k, f); } };
}
// 과녁 한가운데에 가깝게 놓을수록 정조준(2). 연출만 달라진다.
export function aimAt(node, e) {
  const r = node.getBoundingClientRect();
  const off = Math.hypot((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
  return off < 0.2 ? 2 : off < 0.42 ? 1 : 0;
}
