// 장기 NPC. 공통 Web Worker에서 불리므로 화면을 만지지 않는다.
import { search } from "../_duel/search.js";
import { Janggi, PASS } from "./engine.js";

const LEVELS = [
  { depth: 1, noise: 380, ms: 500 },
  { depth: 2, noise: 180, ms: 700 },
  { depth: 3, noise: 35, ms: 900 },
  { depth: 4, noise: 0, ms: 900 },
  { depth: 30, noise: 0, ms: 1700 },
];

export function choose(view, seat, level, random = Math.random, haste = 1) {
  if (view.offer && view.offer.seat !== seat) {
    if (view.offer.kind === "undo") return { type: "answer", yes: true };
    // 비김: 내가 불리하면 받아들인다
    const mine = new Janggi(view).evaluate() * (view.to_move === view.side ? 1 : -1);
    return { type: "answer", yes: mine < -150 };
  }
  if (view.over || view.turn !== seat) return null;
  if (view.arranging) return { type: "layout", layout: ["HEEH", "EHHE", "HEHE", "EHEH"][Math.floor(random() * 4)] };
  let plan = LEVELS[level - 1];
  // 시작할 때는 비슷하게 좋은 수를 섞어 매번 다른 판이 되게 한다
  if (level > 3 && view.ply < 6) plan = { depth: 3, noise: 16, ms: plan.ms };
  const g = new Janggi(view);
  // 많이 불리하지 않으면 괜히 쉬거나 빅장으로 비기지 않는다
  const bias = (m) => (m === PASS || (g.rule !== "off" && g.facing()) ? -220 : 0);
  const { move } = search(g, { ...plan, ms: plan.ms / haste, random, bias });
  if (move === null || move === PASS) return { type: "pass", ply: view.ply };
  return { type: "move", from: move & 127, to: (move >> 7) & 127, ply: view.ply, power: 0.3 + random() * 0.5 };
}
