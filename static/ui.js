// 게임들이 함께 쓰는 작은 도우미. 글자는 textContent로만 넣어 이름에 든 태그가 실행되지 않는다.
export function el(tag, cls = "", ...children) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  e.append(...children.filter((c) => c != null && c !== false).map((c) => (c instanceof Node ? c : String(c))));
  return e;
}
export function button(text, cls, onclick) {
  const b = el("button", cls, text);
  b.type = "button";
  b.onclick = onclick;
  return b;
}
