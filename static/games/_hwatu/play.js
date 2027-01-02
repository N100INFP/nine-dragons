// 고스톱과 섯다 화면이 함께 쓰는 작은 도우미.
import { el, button } from "/static/ui.js";
import { calm } from "/static/fx.js";

// 민지가, 현욱이. 한글로 끝나지 않는 이름은 "가"로 둔다.
export function withSubject(name) {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  return name + (code >= 0 && code < 11172 && code % 28 ? "이" : "가");
}
export const signed = (n) => (n > 0 ? `+${n}` : String(n).replace("-", "−"));

// 화면 가운데에 외치는 말. cls의 small, middle은 덜 중요한 순간이다.
export function shout(root, word, cls = "", small = "") {
  const box = el("div", `shout ${cls}`, el("b", "", word), small ? el("span", "", small) : null);
  box.setAttribute("role", "status");
  root.append(box);
  setTimeout(() => box.remove(), calm() ? 1300 : 1000);
}

// 아무도 오래 기다리지 않도록, 눌러도 되고 시간이 지나면 저절로 넘어가는 단추.
export function autoNext(seconds, go) {
  let left = seconds, sent = false;
  const b = button("", "primary", () => fire()), timer = setInterval(tick, 1000);
  function fire() {
    if (sent) return;
    sent = true;
    clearInterval(timer);
    b.disabled = true;
    Promise.resolve(go()).then((ok) => { if (!ok) { sent = false; b.disabled = false; } });
  }
  function tick() {
    b.textContent = `다음 판 (${left})`;
    if (left-- <= 0) fire();
  }
  tick();
  return { node: b, stop: () => clearInterval(timer) };
}
