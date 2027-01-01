// 카드를 손가락으로 집어 끌고, 던지고, 내려놓는 동작. 카드 게임과 튜토리얼이 함께 쓴다.

/**
 * node를 끌 수 있게 한다.
 *   can()           지금 집을 수 있는지
 *   ghost()         있으면 node 대신 이 복사본이 손가락을 따라온다 (더미에서 한 장 집기)
 *   scope           ghost가 게임 CSS를 받을 기준 요소
 *   move(dx, dy)    끄는 동안
 *   drop({dx, dy, speed, tap, from, x, y})  놓았을 때. speed는 px/ms, from은 놓은 자리.
 *                   참을 돌려주면 제자리로 돌려놓지 않는다
 */
export function draggable(node, { can = () => true, ghost, scope, move, drop }) {
  let start = null, trail = [], copy = null;
  const shift = (dx, dy) => {
    const lean = Math.max(-16, Math.min(16, dx / 9));
    (copy ?? node).style.transform = `translate(${dx}px,${dy}px) rotate(${lean}deg)`;
  };
  const clear = (keep) => {
    node.classList.remove("held");
    copy?.parentNode.remove();
    copy = null;
    if (!keep) node.style.transform = "";
  };
  node.addEventListener("pointerdown", (e) => {
    if (e.button || start || !can()) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    trail = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
    try { node.setPointerCapture(e.pointerId); } catch {}
    node.classList.add("held");
  });
  node.addEventListener("pointermove", (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    trail = trail.filter((p) => e.timeStamp - p.t < 90);
    if (ghost && !copy && Math.hypot(dx, dy) > 8) {
      const r = node.getBoundingClientRect(), home = document.createElement("div");
      home.className = [...scope.classList].filter((c) => c.startsWith("game-")).join(" ");
      home.style.cssText = "position:fixed;inset:0;display:block;overflow:visible;pointer-events:none;z-index:6";
      copy = ghost();
      copy.style.cssText = `position:absolute;left:${r.left}px;top:${r.top}px;width:${r.width}px`;
      home.append(copy);
      document.body.append(home);
    }
    if (!ghost || copy) shift(dx, dy);
    move?.(dx, dy);
  });
  const end = (cancelled) => (e) => {
    if (!start || e.pointerId !== start.id) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y, old = trail[0] ?? { x: e.clientX, y: e.clientY, t: e.timeStamp };
    const speed = Math.hypot(e.clientX - old.x, e.clientY - old.y) / Math.max(16, e.timeStamp - old.t);
    const from = (copy ?? node.querySelector(".pcard") ?? node).getBoundingClientRect();
    start = null;
    move?.(0, 0);
    const keep = !cancelled && drop({ dx, dy, speed, from, x: e.clientX, y: e.clientY, tap: Math.hypot(dx, dy) < 9 });
    clear(keep);
  };
  node.addEventListener("pointerup", end(false));
  node.addEventListener("pointercancel", end(true));
  return node;
}
/** 던진 빠르기를 세기(0 살살, 1 툭, 2 세게)로 */
export const forceOf = (speed) => (speed > 1.5 ? 2 : speed > 0.5 ? 1 : 0);
