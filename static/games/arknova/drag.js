// 카드를 꾹 눌러 집어 들고, 놓을 곳에 내려놓는다. 게임과 튜토리얼이 함께 쓴다.
import { sfx, buzz } from "/static/fx.js";

const HOLD = 170;  // 손가락은 이만큼 눌러야 집힌다. 그 전에 움직이면 화면 넘기기다

/**
 * root 안의 [data-card]를 끌 수 있게 한다.
 * plan(카드 요소)는 끌 수 없으면 null, 아니면
 *   { zone: 놓을 곳이 담긴 요소, spots(): [{node, value}], drop(value, rect), miss() }
 */
export function createDrag(root, plan) {
  let down = null, held = null, eaten = false;

  function lift() {
    clearTimeout(down.timer);
    const { node, x, y, touch } = down, p = plan(node);
    if (!p) { down = null; return; }
    const r = node.getBoundingClientRect(), layer = document.createElement("div"), copy = node.cloneNode(true);
    layer.className = `${[...root.classList].filter((c) => c.startsWith("game-")).join(" ")} z-layer`;
    if (root.closest(".tutorial")) layer.style.zIndex = 40;  // 튜토리얼 창 위로
    layer.append(p.zone);
    copy.removeAttribute("data-card");
    copy.classList.add("z-held");
    copy.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`;
    layer.append(copy);
    document.body.append(layer);
    node.classList.add("z-gone");
    held = { ...p, node, layer, copy, dx: x - r.left - r.width / 2, dy: y - r.top - r.height / 2, high: touch ? 46 : 0, over: null };
    eaten = true;
    sfx("pick"); buzz(15);
    move(x, y);
  }
  function move(x, y) {
    const { copy, high } = held, w = copy.offsetWidth, h = copy.offsetHeight;
    held.x = x; held.y = y - high;
    copy.style.left = `${x - w / 2}px`; copy.style.top = `${y - high - h / 2}px`;
    // 손가락에 가장 가까운 놓을 곳. 조금 빗나가도 받아 준다
    let best = null, near = 34;
    for (const s of held.spots()) {
      const r = s.node.getBoundingClientRect();
      const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - held.y, 0, held.y - r.bottom)) + Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - held.y) / 1000;
      if (d < near) { near = d; best = s; }
    }
    if (best?.node !== held.over?.node) {
      held.over?.node.classList.remove("over");
      best?.node.classList.add("over");
      if (best) { sfx("tick", 0.6); buzz(8); }
      held.over = best;
    }
    copy.classList.toggle("ready", !!best);
  }
  function finish(ok) {
    const h = held;
    held = down = null;
    if (!h) return;
    const rect = h.copy.getBoundingClientRect();
    h.layer.remove();
    h.node.classList.remove("z-gone");
    setTimeout(() => { eaten = false; }, 60);
    if (ok && h.over) h.drop(h.over.value, rect);
    else if (ok) { sfx("card"); h.miss?.(); }
  }
  const at = (e) => e.pointerId === down?.id;
  const start = (e) => {
    const node = e.target.closest?.("[data-card]");
    eaten = false;
    if (!node || e.button || down) return;
    down = { node, id: e.pointerId, x: e.clientX, y: e.clientY, touch: e.pointerType === "touch" };
    if (down.touch) down.timer = setTimeout(lift, HOLD);
  };
  const go = (e) => {
    if (!at(e)) return;
    if (held) { move(e.clientX, e.clientY); return; }
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) return;
    if (down.touch) { clearTimeout(down.timer); down = null; } else { lift(); if (held) move(e.clientX, e.clientY); }
  };
  const up = (e) => { if (at(e)) { clearTimeout(down.timer); if (held) finish(true); down = null; } };
  const off = (e) => { if (at(e)) { clearTimeout(down.timer); finish(false); down = null; } };
  const still = (e) => { if (held) e.preventDefault(); };       // 집은 뒤에는 화면이 밀리지 않는다
  const click = (e) => { if (eaten) { e.stopPropagation(); e.preventDefault(); eaten = false; } };
  const menu = (e) => { if (down || held) e.preventDefault(); };
  root.addEventListener("pointerdown", start);
  root.addEventListener("click", click, true);
  root.addEventListener("contextmenu", menu);
  root.addEventListener("touchmove", still, { passive: false });
  addEventListener("pointermove", go); addEventListener("pointerup", up); addEventListener("pointercancel", off);
  return {
    get held() { return !!held; },
    cancel: () => { clearTimeout(down?.timer); finish(false); down = null; },
    destroy() {
      clearTimeout(down?.timer); finish(false); down = null;
      root.removeEventListener("pointerdown", start); root.removeEventListener("click", click, true);
      root.removeEventListener("contextmenu", menu); root.removeEventListener("touchmove", still);
      removeEventListener("pointermove", go); removeEventListener("pointerup", up); removeEventListener("pointercancel", off);
    },
  };
}
