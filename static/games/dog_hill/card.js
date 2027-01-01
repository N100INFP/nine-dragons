// 카드 그리기. 게임판과 튜토리얼이 함께 쓴다.
import { el, button } from "/static/ui.js";
import { face, toy, TREAT, HEART, COUPON, PAW } from "./art.js";

export const TREATS = ["뼈다귀", "고구마", "육포"];
export const GROUPS = { herd: "양치기", hunt: "사냥꾼", work: "일꾼", lap: "무릎", spitz: "뾰족귀" };
const WORDS = { 하트: HEART, 뼈다귀: TREAT[0], 고구마: TREAT[1], 육포: TREAT[2], 초대장: COUPON };

export const art = (html, cls = "") => { const i = el("i", `ico ${cls}`); i.innerHTML = html; return i; };
export const portrait = (card, asleep) => art(card.toy ? toy(card.id) : face(card.look, asleep), "pic");
export const press = (cls, onclick, ...kids) => { const b = button("", cls, onclick); b.append(...kids.filter(Boolean)); return b; };
// 짧은 묘기 글에서 하트와 간식은 낱말 대신 그림으로 보여 준다
export const iconed = (text) => text.split(/(하트|뼈다귀|고구마|육포|초대장)/).filter(Boolean).map((w) => (WORDS[w] ? art(WORDS[w]) : w));

/** 값을 간식 하나하나로 그린다. have가 있으면 모자란 것은 흐리게. */
export const price = (cost, have) => cost.flatMap((n, k) => Array.from({ length: n }, (_, j) => art(TREAT[k], have && j >= have[k] ? "lack" : "")));

export function card(c, { awake = true, cls = "", onclick, foot } = {}) {
  const b = press(`dog ${c.toy ? "toy" : c.group}${awake ? "" : " asleep"}${cls}`, onclick,
    el("span", "top", el("b", "", c.points), el("small", "", c.toy ? "놀이기구" : GROUPS[c.group])),
    el("span", "frame", portrait(c, !awake), c.walks && art(PAW, "paw")),
    el("span", "name", c.name), el("span", "short", el("span", "", ...iconed(c.short))), foot);
  b.setAttribute("aria-label", `${c.name}, ${c.text ?? c.short}${awake ? "" : ", 잠듦"}`);
  b.dataset.dog = c.id;
  return b;
}
