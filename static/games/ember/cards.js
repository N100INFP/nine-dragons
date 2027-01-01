// 마지막 불씨의 이름들과 카드 그리기. 게임판과 튜토리얼이 함께 쓴다.
import { el } from "/static/ui.js";
import { icon, mark } from "./art.js";

export const LETTERS = ["S", "W", "C", "T", "L"];
export const SKILL = { S: "힘", W: "슬기", C: "용기", T: "꾀", L: "믿음" };
export const REGIONS = ["서리고개", "안개숲", "은빛호수", "바람들", "가시늪", "붉은벌판", "잿빛골"];
export const TRIBES = ["숲요정", "난쟁이", "작은이", "기사단", "마법사", "나무거인"];
export const SIDES = ["여명", "그믐"];

export const need = (c) => el("span", `e-need${c.cost.length > 4 ? " many" : c.cost.length < 4 ? " few" : ""}`, ...[...c.cost].map((s) => icon(s)), c.price ? icon("coin") : null, c.price > 1 ? c.price : null, !c.cost && !c.price ? "–" : null);
export function face(c) {
  const f = el("span", `e-face${c.choice ? " any" : ""}${c.gives ? " gives" : ""}${c.via ? " via" : ""}`);
  if (c.kind === "skill") f.append(...(c.skill ? [...c.skill].map((s) => icon(s)) : [...c.choice].map((s) => icon(s))));
  if (c.kind === "coin") f.append(icon("coin"), String(c.coins));
  if (c.kind === "path") f.append(icon("path"), String(c.step));
  if (c.kind === "tribe") f.append(icon(`tribe${c.tribe}`));
  if (c.kind === "army") f.append(icon("army"), String(c.units));
  if (c.kind === "trick") f.append(icon("trick"));
  if (c.gives) f.append(el("i", "e-link", mark(c.gives)));
  if (c.via) f.append(el("i", "e-link via", mark(c.via)));
  return f;
}
export const bigIcon = (c) => icon(c.kind === "skill" ? (c.skill ?? c.choice)[0] : c.kind === "tribe" ? `tribe${c.tribe}` : c.kind);
const doing = ([kind, n]) => ({ move: `부대를 ${n}번 이동`, kill: `상대 부대 ${n} 없애기`, drain: `상대 동전 ${n}개 잃기`, units: `아무 땅에 부대 ${n}` })[kind];
export function about(c) {
  if (c.kind === "skill") return c.skill ? `${SKILL[c.skill[0]]} 재주를 ${c.skill.length}만큼 늘 가져요.` : `카드 값을 낼 때마다 ${[...c.choice].map((x) => SKILL[x]).join(", ")} 가운데 하나로 써요.`;
  if (c.kind === "coin") return `동전 ${c.coins}개를 받아요.`;
  if (c.kind === "path") return `길에서 ${c.step}칸 나아가요.`;
  if (c.kind === "tribe") return `${TRIBES[c.tribe]} 종족이 한편이 돼요.`;
  if (c.kind === "army") return `${c.where.length === 7 ? "아무 땅" : c.where.map((r) => REGIONS[r]).join(", ")} 가운데 한 곳에 부대 ${c.units}개를 놓아요.`;
  return `${c.does.map(doing).join(", 그리고 ")}.`;
}

