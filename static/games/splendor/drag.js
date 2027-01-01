// 카드를 꾹 눌러(마우스는 바로) 끌어 내 자리에 놓기. 손가락으로 쓸어 넘기는 스크롤은 그대로 된다.
import { buzz, calm, sfx } from "/static/fx.js";

const HOLD_MS = 230;  // 이만큼 누르고 있으면 카드가 들린다
const SLIP = 9;       // 그 전에 이만큼 움직이면 스크롤로 본다

export function createDrag({ stage, layer, h, zones, drop, home }) {
  let press = null;   // 눌렀지만 아직 들리지 않은 카드
  let held = null;    // 들려서 따라다니는 카드
  let landed = null;  // 방금 놓은 자리. 서버의 답이 오면 그 자리에서 움직임이 이어진다
  let then = null, swallow = false;

  function begin() {
    const { e, x, y, list } = press, r = e.getBoundingClientRect();
    clearTimeout(press.timer);
    const ghost = h("div", "t-ghost", e.cloneNode(true));
    ghost.style.width = `${r.width}px`;
    ghost.style.height = `${r.height}px`;
    // 손가락에 가리지 않게 카드를 손가락 위로 띄운다
    const up = press.touch ? r.height * 0.8 : 0;
    const dock = home().getBoundingClientRect(), tall = Math.max(dock.height, 150);
    const area = h("div", "t-zones");
    const bottom = Math.min(dock.bottom, innerHeight);
    area.style.cssText = `left:${dock.left}px;width:${dock.width}px;top:${Math.max(0, bottom - tall)}px;height:${tall}px`;
    const spots = list.map((z) => {
      const n = h("div", `t-zone ${z.act}${z.ok ? "" : " no"}`, h("b", "", z.title), z.more);
      area.append(n);
      return { ...z, n };
    });
    layer.append(area, ghost);
    e.classList.add("t-gone");
    held = { e, ghost, area, spots, r, dx: r.left - x, dy: r.top - y - up, over: null };
    press = null;
    buzz(18);
    sfx("pick");
    move(x, y);
  }
  function move(x, y) {
    held.x = x; held.y = y;
    held.ghost.style.transform = `translate(${x + held.dx}px, ${y + held.dy}px) rotate(-3deg) scale(1.12)`;
    const spot = held.spots.find(({ ok, n }) => {
      const r = n.getBoundingClientRect();
      return ok && x >= r.left && x <= r.right && y >= r.top - 12 && y <= r.bottom + 30;
    }) ?? null;
    if (spot === held.over) return;
    held.over?.n.classList.remove("on");
    spot?.n.classList.add("on");
    if (spot) { buzz(10); sfx("tap"); }
    held.over = spot;
  }
  function clear(h0) {
    h0.ghost.remove();
    h0.area.remove();
    h0.e.classList.remove("t-gone");
    const act = then;
    then = null;
    act?.();
  }
  async function release(cancelled) {
    const now = held;
    held = null;
    swallow = true;  // 놓을 때 따라오는 click이 자세히 보기를 열지 않게
    setTimeout(() => (swallow = false), 60);
    now.area.remove();
    if (!cancelled && now.over) {
      const r = now.ghost.getBoundingClientRect();
      landed = { x: r.left + r.width / 2, y: r.top + r.height / 2, w: now.r.width, h: now.r.height };
      sfx("place");
      buzz(25);
      const ok = await drop(now.over.act, now.e);
      if (!ok) landed = null;
      clear(now);
      return;
    }
    if (!calm()) {
      const { r } = now;
      await now.ghost.animate([{}, { transform: `translate(${r.left}px, ${r.top}px)` }],
        { duration: 200, easing: "ease-out" }).finished.catch(() => {});
    }
    clear(now);
  }

  const on = {
    pointerdown(ev) {
      if (held || ev.button || !ev.isPrimary) return;
      const e = ev.target.closest("[data-card], [data-deck]");
      const list = e && zones(e);
      if (!list?.length) return;
      press = { e, x: ev.clientX, y: ev.clientY, list, touch: ev.pointerType !== "mouse" };
      if (press.touch) press.timer = setTimeout(begin, HOLD_MS);
    },
    pointermove(ev) {
      if (!ev.isPrimary) return;
      if (held) { move(ev.clientX, ev.clientY); return; }
      if (!press || Math.hypot(ev.clientX - press.x, ev.clientY - press.y) < SLIP) return;
      if (press.touch) drop0();
      else { begin(); move(ev.clientX, ev.clientY); }
    },
    pointerup(ev) { if (!ev.isPrimary) return; drop0(); if (held) release(false); },
    pointercancel(ev) { if (!ev.isPrimary) return; drop0(); if (held) release(true); },
  };
  function drop0() { clearTimeout(press?.timer); press = null; }
  const noScroll = (ev) => { if (held) ev.preventDefault(); };
  const noMenu = (ev) => { if (held || press?.touch) ev.preventDefault(); };
  const noClick = (ev) => { if (swallow) { ev.stopPropagation(); ev.preventDefault(); } };

  stage.addEventListener("pointerdown", on.pointerdown);
  for (const k of ["pointermove", "pointerup", "pointercancel"]) addEventListener(k, on[k]);
  stage.addEventListener("touchmove", noScroll, { passive: false });
  stage.addEventListener("contextmenu", noMenu);
  stage.addEventListener("click", noClick, true);
  stage.addEventListener("dragstart", (ev) => ev.preventDefault());

  return {
    active: () => !!held,
    after: (act) => { then = act; },
    /** 방금 놓은 자리를 한 번 꺼낸다. 들고 있던 카드는 정리한다. */
    take() {
      drop0();
      if (held) { const now = held; held = null; clear(now); }
      layer.querySelectorAll(".t-ghost").forEach((n) => n.remove());
      const spot = landed;
      landed = null;
      return spot;
    },
    destroy() {
      drop0();
      held = null;
      for (const k of ["pointermove", "pointerup", "pointercancel"]) removeEventListener(k, on[k]);
    },
  };
}
