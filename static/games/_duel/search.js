// 장기와 체스 NPC가 함께 쓰는 수 읽기(알파베타). 규칙과 평가는 게임별 engine.js가 맡는다.
// 게임 객체 g: gen(잡는수만) make(m)→둘 수 있으면 true, undo() skip()/unskip()(차례만 넘기기)
//   evaluate()(둘 차례 기준) checked() gain(m)(잡는 말의 값) lo, hi(국면 해시) ended()(끝난 국면 점수나 null)
export const MATE = 30000;
const SIZE = 1 << 18;
const keys = new Int32Array(SIZE), data = new Int32Array(SIZE), moves = new Int32Array(SIZE);
const EXACT = 0, LOWER = 1, UPPER = 2;
class Timeout extends Error {}

// 시간이 다 되면 Timeout으로 한꺼번에 빠져나온다. 그때 g는 읽던 자리에 멈춰 있으므로 다시 쓰지 않는다.
/** 가장 좋은 수. {move, score, depth, nodes}. depth까지, 또는 ms가 다 될 때까지 읽는다. noise는 점수에 섞는 흔들림, bias(m)은 첫 수에 더할 점수(m을 둔 상태에서 불린다). */
export function search(g, { depth: limit, ms, noise = 0, random = Math.random, bias = () => 0 }) {
  keys.fill(0); data.fill(0);
  const until = performance.now() + ms, history = new Int32Array(1 << 14), killers = new Int32Array(256);
  let nodes = 0;
  const slot = (m) => m & 16383;

  function order(list, first, ply) {
    const score = new Float64Array(list.length);
    for (let i = 0; i < list.length; i++) {
      const m = list[i], gain = g.gain(m);
      score[i] = m === first ? 1e9 : gain > 0 ? 1e7 + gain : m === killers[ply] ? 1e6 : history[slot(m)];
    }
    return score;
  }
  // 점수가 높은 수부터 하나씩 꺼낸다
  function next(list, score, i) {
    let best = i;
    for (let j = i + 1; j < list.length; j++) if (score[j] > score[best]) best = j;
    if (best !== i) {
      const m = list[i], s = score[i];
      list[i] = list[best]; score[i] = score[best];
      list[best] = m; score[best] = s;
    }
    return list[i];
  }
  function tick() {
    if ((++nodes & 1023) === 0 && performance.now() > until) throw new Timeout();
  }

  // 조용해질 때까지 잡는 수만 더 본다
  function quiet(alpha, beta, ply) {
    tick();
    const stand = g.evaluate();
    if (stand >= beta || ply > 60) return stand;
    if (stand > alpha) alpha = stand;
    let best = stand;
    const list = g.gen(true), score = order(list, 0, ply);
    for (let i = 0; i < list.length; i++) {
      const m = next(list, score, i);
      if (stand + g.worth(m) + 150 < alpha) continue;
      if (!g.make(m)) continue;
      const v = -quiet(-beta, -alpha, ply + 1);
      g.undo();
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  function walk(depth, alpha, beta, ply, skipped) {
    const end = g.ended();
    if (end !== null) return end === 0 ? 0 : end > 0 ? end - ply : end + ply;
    const check = g.checked();
    if (check) depth++;
    if (depth <= 0) return quiet(alpha, beta, ply);
    if (ply > 60) return g.evaluate();
    tick();
    const spot = (g.lo ^ (g.hi << 3)) & (SIZE - 1);
    let first = 0;
    if (keys[spot] === g.lo && moves[spot]) {
      first = moves[spot];
      const d = data[spot], kind = d & 3, deep = (d >> 2) & 63, v = d >> 8;
      if (deep >= depth && beta - alpha === 1 && Math.abs(v) < MATE - 500) {
        if (kind === EXACT || (kind === LOWER && v >= beta) || (kind === UPPER && v <= alpha)) return v;
      }
    }
    if (!check && !skipped && depth >= 3 && beta - alpha === 1 && g.canSkip() && g.evaluate() >= beta) {
      g.skip();
      let v;
      v = -walk(depth - 3, -beta, -beta + 1, ply + 1, true);
      g.unskip();
      if (v >= beta) return Math.abs(v) > MATE - 500 ? beta : v;
    }
    const list = g.gen(false), score = order(list, first, ply), start = alpha;
    let best = -MATE * 2, bestMove = 0, count = 0;
    for (let i = 0; i < list.length; i++) {
      const m = next(list, score, i), calm = g.gain(m) <= 0;
      if (!g.make(m)) continue;
      count++;
      let v;
      if (count === 1) v = -walk(depth - 1, -beta, -alpha, ply + 1, false);
      else {
        const less = calm && !check && depth >= 3 && count > 4 ? (count > 12 ? 2 : 1) : 0;
        v = -walk(depth - 1 - less, -alpha - 1, -alpha, ply + 1, false);
        if (v > alpha && less) v = -walk(depth - 1, -alpha - 1, -alpha, ply + 1, false);
        if (v > alpha && v < beta) v = -walk(depth - 1, -beta, -alpha, ply + 1, false);
      }
      g.undo();
      if (v > best) { best = v; bestMove = m; }
      if (v > alpha) alpha = v;
      if (alpha >= beta) {
        if (calm) { killers[ply] = m; history[slot(m)] += depth * depth; }
        break;
      }
    }
    if (!count) return check ? -MATE + ply : g.stuck();
    if (Math.abs(best) < MATE - 500) {
      keys[spot] = g.lo; moves[spot] = bestMove;
      data[spot] = (best << 8) | (Math.min(depth, 63) << 2) | (best >= beta ? LOWER : best > start ? EXACT : UPPER);
    }
    return best;
  }

  // 첫 수들은 따로 다룬다. 같은 값이면 매번 다르게 두도록 섞어 둔다
  let root = [];
  const lean = new Map();
  for (const m of g.gen(false)) if (g.make(m)) { root.push(m); lean.set(m, bias(m)); g.undo(); }
  for (let i = root.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [root[i], root[j]] = [root[j], root[i]]; }
  root = root.map((m) => ({ m, v: g.gain(m), wobble: (random() - 0.5) * 2 * noise + lean.get(m) })).sort((a, b) => b.v - a.v);
  let answer = { move: root[0]?.m ?? null, score: 0, depth: 0, nodes: 0 };
  if (root.length < 2) return answer;
  try {
    for (let depth = 1; depth <= limit; depth++) {
      let alpha = -MATE * 2, best = null;
      for (const r of root) {
        g.make(r.m);
        let v;
        // 흔들림을 섞을 때는 모든 수의 정확한 점수가 있어야 한다
        if (noise || !best) v = -walk(depth - 1, -MATE * 2, MATE * 2, 1, false);
        else {
          v = -walk(depth - 1, -alpha - 1, -alpha, 1, false);
          if (v > alpha) v = -walk(depth - 1, -MATE * 2, -alpha, 1, false);
        }
        g.undo();
        r.v = v + (Math.abs(v) > MATE - 500 ? 0 : r.wobble);
        if (!best || r.v > alpha) {
          alpha = r.v; best = r;
          if (depth > 1 && !noise) answer = { move: r.m, score: v, depth, nodes };
        }
      }
      answer = { move: best.m, score: best.v, depth, nodes };
      root.sort((a, b) => (a === best ? -1 : b === best ? 1 : b.v - a.v));
      if (Math.abs(best.v) > MATE - 500 && MATE - Math.abs(best.v) <= depth) break;
    }
  } catch (e) { if (!(e instanceof Timeout)) throw e; }
  answer.nodes = nodes;
  return answer;
}

/** 국면 해시에 쓰는 난수표. 매번 같은 값이 나온다. */
export function randoms(count, seed) {
  const out = new Int32Array(count);
  for (let i = 0; i < count; i++) {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    out[i] = t ^ (t >>> 14);
  }
  return out;
}
