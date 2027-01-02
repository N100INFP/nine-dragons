// 아바타 꾸미기 창의 속. 고르는 대로 위의 무대에 바로 보이고, "이 모습으로"를 눌러야 저장된다.
import { el, button } from "./ui.js";
import { face, figure, describe, ANIMALS, GENDERS, COLORS } from "./avatar.js";
import { sfx, pop } from "./fx.js";

const any = (list) => list[Math.floor(Math.random() * list.length)];
const SHADES = Object.entries(COLORS).flatMap(([id, [family, ...shades]]) => shades.map(([name, color], i) => ({ id: id + (i + 1), family, name, color })));

/** me는 {nick, avatar}. save(코드)는 오류 글이나 아무것도 돌려주지 않는다. */
export function avatarPicker(me, { save, close }) {
  const now = me.avatar.split(".");  // [동물, 성별, 털색, 옷색]
  const code = () => now.join("."), stage = el("div", "dresser"), error = el("p", "error");
  error.setAttribute("role", "alert");
  let part = 2;  // 색을 고르는 곳: 2 털, 3 옷

  const change = (i, value) => {
    if (now[i] === value) return;
    now[i] = value;
    draw();
  };
  const choice = (cls, label, on, onclick, ...inside) => {
    const b = button("", cls, onclick);
    b.append(...inside);
    b.setAttribute("aria-pressed", on);
    if (label) b.setAttribute("aria-label", label);
    return b;
  };
  const animals = Object.entries(ANIMALS).map(([id, name]) => [id, choice("animal", "", false, () => change(0, id), face(), el("small", "", name))]);
  const genders = Object.entries(GENDERS).map(([id, name]) => [id, choice("pill", "", false, () => change(1, id), name)]);
  const parts = [[2, "털 색"], [3, "옷 색"]].map(([i, name]) => [i, choice("pill", "", false, () => { part = i; draw(false); }, name)]);
  const shades = SHADES.map((s) => [s.id, choice("shade", `${s.family} 계열 ${s.name}`, false, () => change(part, s.id))]);
  shades.forEach(([, b], i) => b.style.setProperty("--c", SHADES[i].color));
  const picked = el("p", "picked");

  function draw(moved = true) {
    const doll = figure(code());
    stage.replaceChildren(doll, el("b", "", me.nick));
    if (moved) pop(doll, 1.08);
    for (const [id, b] of animals) {
      b.setAttribute("aria-pressed", id === now[0]);
      b.firstChild.replaceWith(face({ avatar: [id, ...now.slice(1)].join(".") }));
    }
    for (const [id, b] of genders) b.setAttribute("aria-pressed", id === now[1]);
    for (const [id, b] of parts) b.setAttribute("aria-pressed", id === part);
    for (const [id, b] of shades) b.setAttribute("aria-pressed", id === now[part]);
    const s = SHADES.find((x) => x.id === now[part]);
    picked.textContent = `${describe(code())} · ${part === 2 ? "털" : "옷"}은 ${s.family} 계열 ${s.name}`;
  }
  draw(false);

  const dice = button("아무거나", "plain", () => {
    now.splice(0, 4, any(Object.keys(ANIMALS)), any(Object.keys(GENDERS)), any(SHADES).id, any(SHADES).id);
    draw();
  });
  const done = button("이 모습으로", "primary", async () => {
    done.disabled = true;
    error.textContent = "";
    const problem = await save(code());
    done.disabled = false;
    if (problem) error.textContent = problem;
    else sfx("good");
  });
  const columns = Object.entries(COLORS).map(([id, [family]]) =>
    el("div", "", el("small", "", family), ...shades.filter(([s]) => s.slice(0, -1) === id).map(([, b]) => b)));
  return [
    el("h2", "", "아바타 꾸미기"), stage, picked,
    el("div", "animals", ...animals.map(([, b]) => b)),
    el("div", "pills", ...genders.map(([, b]) => b)),
    el("div", "pills", ...parts.map(([, b]) => b)),
    el("div", "shades", ...columns), error,
    el("div", "buttons dressed", button("닫기", "plain", close), dice, done),
  ];
}
