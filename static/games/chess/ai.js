// 체스 NPC. 공통 Web Worker에서 불리므로 화면을 만지지 않는다.
import { search } from "../_duel/search.js";
import { Chess } from "./engine.js";

const LEVELS = [
  { depth: 1, noise: 260, ms: 500 },
  { depth: 2, noise: 120, ms: 700 },
  { depth: 3, noise: 25, ms: 900 },
  { depth: 4, noise: 0, ms: 900 },
  { depth: 30, noise: 0, ms: 1700 },
];

export function choose(view, seat, level, random = Math.random, haste = 1) {
  if (view.offer && view.offer.seat !== seat) {
    if (view.offer.kind === "undo") return { type: "answer", yes: true };
    // 비김: 내가 불리하면 받아들인다
    const g = new Chess(view), mine = g.evaluate() * (view.to_move === view.side ? 1 : -1);
    return { type: "answer", yes: mine < -60 || (view.ply > 80 && mine < 30) };
  }
  if (view.over || view.turn !== seat) return null;
  let plan = LEVELS[level - 1];
  // 시작할 때는 비슷하게 좋은 수를 섞어 매번 다른 판이 되게 한다
  if (level > 3 && view.ply < 6) plan = { depth: 3, noise: 14, ms: plan.ms };
  const { move } = search(new Chess(view), { ...plan, ms: plan.ms / haste, random });
  if (move === null) return null;
  const promo = " PNBRQK"[move >> 14];
  return {
    type: "move", from: move & 127, to: (move >> 7) & 127, ply: view.ply,
    ...(move >> 14 ? { promo } : {}), power: 0.3 + random() * 0.4,
  };
}
