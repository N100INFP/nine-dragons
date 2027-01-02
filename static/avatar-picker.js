// 꾸미기 창의 "생김새": 동물, 성별, 성격, 머리 모양, 털색. 고르는 대로 무대에 바로 보이고, "이 모습으로"를 눌러야 저장된다.
import { el, button } from "./ui.js";
import { face, describe, avatarUrl, ANIMALS, GENDERS, MOODS, HAIRS, FURS } from "./avatar.js";
import { sfx } from "./fx.js";

const any = (list) => list[Math.floor(Math.random() * list.length)];
const NUMBERS = { 1: "", 2: "", 3: "", 4: "" };
const LISTS = [ANIMALS, GENDERS, FURS, MOODS, NUMBERS];
const STATES = { calm: "평소", turn: "내 차례", win: "이겼을 때", lose: "졌을 때" };
const SAMPLE = ["animals", "", "", "moods", "hairs"];  // 작은 얼굴로 보여 주는 것들

/** me는 {avatar}. show(코드, 표정)은 무대를 다시 그리고, save(코드)는 오류 글이나 아무것도 돌려주지 않는다. */
export function looks(me, { show, save, close }) {
  const parts = me.avatar.split("."), now = parts.slice(0, 5), worn = parts.slice(5);
  const code = (i, value) => [...now.map((p, k) => (k === i ? value : p)), ...worn].join(".");
  const error = el("p", "error"), words = el("p", "picked");
  error.setAttribute("role", "alert");
  let state = "calm";
  const change = (i, value) => {
    if (now[i] === value) return;
    now[i] = value;
    draw(true);
  };
  const choices = LISTS.map((list, i) => Object.entries(list).map(([id, name]) => {
    const b = button("", i === 2 ? "fur" : SAMPLE[i] ? "animal" : "pill", () => change(i, id));
    if (SAMPLE[i]) b.append(face(), el("small"));
    else b.append(i === 2 ? el("small", "", name[0]) : name);
    if (i === 2) b.style.setProperty("--c", name[1]);
    return [id, b];
  }));
  const states = Object.entries(STATES).map(([id, name]) => [id, button(name, "pill", () => { state = id; draw(true); })]);
  function draw(moved) {
    show(code(), state, moved);
    choices.forEach((list, i) => list.forEach(([id, b]) => {
      b.setAttribute("aria-pressed", id === now[i]);
      if (!SAMPLE[i]) return;
      b.children[0].hidden = false;
      b.children[0].src = avatarUrl(code(i, id));
      b.lastChild.textContent = i === 4 ? HAIRS[now[1]][id - 1] : LISTS[i][id];
    }));
    for (const [id, b] of states) b.setAttribute("aria-pressed", id === state);
    words.textContent = `${describe(code())} · ${HAIRS[now[1]][now[4] - 1]} · ${FURS[now[2]][0]}`;
  }
  const row = (i, cls) => el("div", cls, ...choices[i].map(([, b]) => b));
  const dice = button("아무거나", "plain", () => { LISTS.forEach((list, i) => (now[i] = any(Object.keys(list)))); draw(true); });
  const done = button("이 모습으로", "primary", async () => {
    done.disabled = true;
    error.textContent = "";
    const problem = await save(now.join("."));
    done.disabled = false;
    if (problem) error.textContent = problem;
    else sfx("good");
  });
  draw(false);
  return [
    words, el("div", "pills states", ...states.map(([, b]) => b)),
    el("h3", "", "동물"), row(0, "animals"), row(1, "pills"),
    el("h3", "", "성격"), row(3, "animals four"),
    el("h3", "", "털색"), row(2, "furs"),
    el("h3", "", "머리 모양"), row(4, "animals four"), error,
    el("div", "buttons dressed", button("닫기", "plain", close), dice, done),
  ];
}
