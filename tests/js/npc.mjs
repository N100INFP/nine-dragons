// 파이썬 테스트가 한 줄에 하나씩 보내는 국면에 답한다: 엔진이 보는 둘 수 있는 수, 또는 NPC의 행동.
import { createInterface } from "node:readline";
const games = {
  chess: [(await import("../../static/games/chess/engine.js")).Chess, (await import("../../static/games/chess/ai.js")).choose],
  janggi: [(await import("../../static/games/janggi/engine.js")).Janggi, (await import("../../static/games/janggi/ai.js")).choose],
};
for await (const line of createInterface({ input: process.stdin })) {
  const { game, view, seat, level, haste } = JSON.parse(line), [Engine, choose] = games[game];
  let answer;
  if (level) answer = choose(view, seat, level, Math.random, haste);
  else {
    const g = new Engine(view), before = [g.lo, g.hi];
    answer = g.gen(false).filter((m) => g.make(m) && (g.undo(), true)).map((m) => [m & 127, (m >> 7) & 127]);
    if (g.lo !== before[0] || g.hi !== before[1]) answer = "되돌리기가 어긋남";
  }
  console.log(JSON.stringify(answer));
}
