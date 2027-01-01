// 허풍 벌레의 카드. 게임판과 튜토리얼이 함께 쓴다.
import { el, button } from "/static/ui.js";
import { sfx } from "/static/fx.js";

const IDS = ["roach", "bat", "fly", "toad", "rat", "scorpion", "spider", "stinkbug"];
export const NAMES = ["바퀴벌레", "박쥐", "파리", "두꺼비", "쥐", "전갈", "거미", "노린재"];
export const said = (k) => (NAMES[k] === "전갈" ? "전갈이에요" : `${NAMES[k]}예요`);

const SVG = "http://www.w3.org/2000/svg";
export function bug(k) {
  const svg = document.createElementNS(SVG, "svg"), use = document.createElementNS(SVG, "use");
  svg.setAttribute("class", "bug");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", `/static/games/cockroach/bugs.svg#${IDS[k]}`);
  svg.append(use);
  return svg;
}
export const face = (k) => el("div", `card k${k}`, bug(k), el("b", "", NAMES[k]));
export function back() {
  const e = el("div", "card back", "?");
  e.setAttribute("role", "img");
  e.setAttribute("aria-label", "뒤집힌 카드");
  return e;
}
// 앞뒤가 있는 카드. up이면 앞면이 보인다.
export const flipper = (k, up = false) => el("div", up ? "flipper up" : "flipper", el("div", "side", back()), el("div", "side front", face(k)));

// 앞에 놓인 카드 한 칸
export function cell(k, n, limit) {
  const c = el("span", !n ? "none" : `k${k}${n >= limit - 1 ? " danger" : ""}`, bug(k), n ? el("i", "", n) : null);
  c.setAttribute("role", "img");
  c.setAttribute("aria-label", `${NAMES[k]} ${n}장`);
  return c;
}

// 누르고 있는 동안만 앞면이 들리는 카드. 옆 사람에게 들키지 않고 볼 수 있다.
export function peelable(k, onPeek) {
  const b = button("", "peel", null), card = flipper(k);
  b.append(card, el("small", "", "꾹 눌러 엿보기"));
  b.setAttribute("aria-label", `내가 본 카드: ${NAMES[k]}`);
  b.show = (on) => {
    if (card.classList.contains("up") === on) return;
    card.classList.toggle("up", on);
    sfx("card");
    if (on) onPeek?.();
  };
  b.addEventListener("pointerdown", () => b.show(true));
  for (const type of ["pointerup", "pointercancel", "blur", "keyup"]) b.addEventListener(type, () => b.show(false));
  b.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") b.show(true); });
  b.oncontextmenu = (e) => e.preventDefault();
  return b;
}

/**
 * node를 집어 들어 사람에게 밀어 줄 수 있게 한다. 드는 순간 뒷면이 된다.
 *   zoneAt(x, y)  그 자리의 받을 사람 요소. 없으면 null
 *   over(zone)    지금 가리키는 사람이 바뀔 때
 *   drop(zone, force, rect)  놓았을 때. force는 민 빠르기(0 살살, 1 툭, 2 세게)
 */
export function grab(node, { scope, start, zoneAt, over, drop }) {
  let from = null, ghost = null, zone = null, track = [];
  const end = () => {
    ghost?.remove();
    node.classList.remove("held");
    from = ghost = null;
    if (zone) over(zone = null);
  };
  const move = (e) => {
    ghost.style.transform = `translate(${e.clientX - 46}px, ${e.clientY - 84}px) rotate(-4deg)`;
    const now = zoneAt(e.clientX, e.clientY);
    if (now !== zone) { over(zone = now); if (now) sfx("tap"); }
  };
  node.addEventListener("pointerdown", (e) => {
    if (e.button || node.disabled) return;
    from = { x: e.clientX, y: e.clientY };
    track = [];
    node.setPointerCapture(e.pointerId);
  });
  node.addEventListener("pointermove", (e) => {
    if (!from) return;
    if (!ghost) {
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 9) return;
      start?.();
      ghost = el("div", "ghost", back());
      scope.append(ghost);
      node.classList.add("held");
      node.dataset.dragged = "1";
      sfx("card");
    }
    track.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    while (track.length > 2 && e.timeStamp - track[0].t > 90) track.shift();
    move(e);
  });
  node.addEventListener("pointerup", (e) => {
    if (!ghost) { from = null; return; }
    const a = track[0], ms = Math.max(1, e.timeStamp - a.t);
    const vx = (e.clientX - a.x) / ms, vy = (e.clientY - a.y) / ms, speed = Math.hypot(vx, vy);
    // 휙 밀면 손을 뗀 자리보다 조금 더 미끄러진다
    const hit = zoneAt(e.clientX, e.clientY) ?? zoneAt(e.clientX + vx * 130, e.clientY + vy * 130);
    const rect = ghost.getBoundingClientRect();
    end();
    setTimeout(() => delete node.dataset.dragged);
    if (hit) drop(hit, speed < 0.35 ? 0 : speed < 1.3 ? 1 : 2, rect);
    else sfx("card");
  });
  node.addEventListener("pointercancel", () => { end(); delete node.dataset.dragged; });
  return end;
}
