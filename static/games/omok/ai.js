// 오목 NPC. 화면 없이 도는 계산만 있다. choose(view, seat, level) -> 행동 또는 null
import { N, read } from "./rules.js";

const DX = [1, 0, 1, -1], DY = [0, 1, 1, 1], CELLS = N * N;
// 한 방향으로 앞뒤 네 칸씩 여덟 칸을 세 값(0 빈 곳, 1 내 돌, 2 막힘)으로 읽은 번호 -> 거기 두었을 때의 모양
const TWO = 1, OPEN2 = 2, THREE = 3, OPEN3 = 4, FOUR = 5, OPEN4 = 6, FIVE = 7;
const POW = Array.from({ length: 8 }, (_, i) => 3 ** i), slot = (d) => (d < 0 ? d + 4 : d + 3);
const SHAPE = new Uint8Array(6561), OPEN = new Uint8Array(6561);  // OPEN: 쌍삼을 따질 때의 열린 3
{
  const r = new Uint8Array(9);
  const run = () => { let a = 4, b = 4; while (a > 0 && r[a - 1] === 1) a--; while (b < 8 && r[b + 1] === 1) b++; return [a, b]; };
  const most = () => {  // 막히지 않은 다섯 칸 안의 내 돌 수
    let best = 0;
    for (let s = 0; s < 5; s++) { let n = 0; for (let k = s; k < s + 5; k++) n = r[k] === 2 ? -9 : n + r[k]; best = Math.max(best, n); }
    return best;
  };
  const straight = () => { const [a, b] = run(); return b - a === 3 && a > 0 && b < 8 && !r[a - 1] && !r[b + 1]; };
  const via = (test) => { for (let q = 0; q < 9; q++) if (!r[q]) { r[q] = 1; const ok = test(); r[q] = 0; if (ok) return true; } return false; };
  for (let code = 0; code < 6561; code++) {
    for (let k = 0; k < 8; k++) r[k < 4 ? k : k + 1] = Math.floor(code / POW[k]) % 3;
    r[4] = 1;
    const [a, b] = run(), m = most();
    OPEN[code] = b - a < 3 && via(straight) ? 1 : 0;
    if (b - a >= 4) SHAPE[code] = FIVE;
    else if (m === 4) {
      let wins = 0;
      via(() => { const [x, y] = run(); if (y - x >= 4) wins++; return false; });
      SHAPE[code] = wins >= 2 ? OPEN4 : FOUR;
    } else if (m === 3) SHAPE[code] = OPEN[code] ? OPEN3 : THREE;
    else if (m === 2) SHAPE[code] = via(() => via(straight)) ? OPEN2 : TWO;
  }
}
const WORTH = [0, 2, 9, 11, 40, 60, 900, 9000];

class Board {
  constructor(cells, samsam) {
    this.cells = new Uint8Array(CELLS);
    this.samsam = samsam;
    this.code = [null, new Uint16Array(CELLS * 4), new Uint16Array(CELLS * 4)];
    for (let i = 0; i < CELLS; i++) for (let k = 0; k < 4; k++) for (let d = -4; d <= 4; d++) {
      const x = (i % N) + DX[k] * d, y = Math.floor(i / N) + DY[k] * d;
      if (d && (x < 0 || y < 0 || x >= N || y >= N)) { this.code[1][i * 4 + k] += 2 * POW[slot(d)]; this.code[2][i * 4 + k] += 2 * POW[slot(d)]; }
    }
    this.near = new Uint8Array(CELLS);  // 두 칸 안에 있는 돌 수
    this.empty = CELLS;
    cells.forEach((c, i) => c && this.set(i, c, 1));
  }
  set(i, c, sign) {
    this.cells[i] = sign > 0 ? c : 0;
    this.empty -= sign;
    const x = i % N, y = (i / N) | 0, mine = this.code[c], other = this.code[3 - c];
    for (let k = 0; k < 4; k++) for (let d = -4; d <= 4; d++) {
      if (!d) continue;
      const a = x + DX[k] * d, b = y + DY[k] * d;
      if (a < 0 || b < 0 || a >= N || b >= N) continue;
      const j = b * N + a, w = sign * POW[slot(-d)];
      mine[j * 4 + k] += w;
      other[j * 4 + k] += 2 * w;
    }
    for (let b = Math.max(0, y - 2); b <= Math.min(N - 1, y + 2); b++) for (let a = Math.max(0, x - 2); a <= Math.min(N - 1, x + 2); a++) this.near[b * N + a] += sign;
  }
  shape(i, c, k) { return SHAPE[this.code[c][i * 4 + k]]; }
  legal(i, c) {
    if (this.cells[i]) return false;
    if (!this.samsam) return true;
    let threes = 0;
    for (let k = 0; k < 4; k++) { const q = this.code[c][i * 4 + k]; if (SHAPE[q] === FIVE) return true; threes += OPEN[q]; }
    return threes < 2;
  }
  // c가 i에 두었을 때의 값. 9000 이상 다섯, 900 이상이면 다음에 이기는 모양
  worth(i, c) {
    const q = this.code[c], j = i * 4, a = SHAPE[q[j]], b = SHAPE[q[j + 1]], d = SHAPE[q[j + 2]], e = SHAPE[q[j + 3]];
    let sum = WORTH[a] + WORTH[b] + WORTH[d] + WORTH[e];
    if (sum >= 900) return sum;
    const fours = (a === FOUR) + (b === FOUR) + (d === FOUR) + (e === FOUR), threes = (a === OPEN3) + (b === OPEN3) + (d === OPEN3) + (e === OPEN3);
    if (fours >= 2) sum += 850;
    else if (fours && threes) sum += 700;
    else if (threes >= 2) sum += 350;
    return sum;
  }
}

const OUT = { stop: true };
class Search {
  constructor(board, until) { this.b = board; this.until = until; this.nodes = 0; }
  tick() { if ((++this.nodes & 255) === 0 && performance.now() > this.until) throw OUT; }

  /** 볼 만한 자리를 좋은 순서로. 급한 자리가 있으면 그것만 남긴다 */
  moves(me, limit) {
    const b = this.b, foe = 3 - me, list = [];
    let win = -1, danger = 0;
    for (let i = 0; i < CELLS; i++) {
      if (b.cells[i] || !b.near[i]) continue;
      const mine = b.worth(i, me), theirs = b.worth(i, foe);
      if (mine >= 9000) return [{ i, mine, theirs, v: 1e6 }];
      if (!b.legal(i, me)) { if (theirs >= 9000) danger = Math.max(danger, 2); continue; }
      if (theirs >= 9000) danger = Math.max(danger, 2);
      else if (theirs >= 900 && b.legal(i, foe)) danger = Math.max(danger, 1);
      if (mine >= 900) win = i;
      list.push({ i, mine, theirs, v: mine * 1.15 + theirs });
    }
    if (danger === 2) return list.filter((m) => m.theirs >= 9000);
    if (win >= 0) return list.filter((m) => m.mine >= 900).sort((x, y) => y.v - x.v).slice(0, 3);
    list.sort((x, y) => y.v - x.v);
    return list.slice(0, danger ? limit + 4 : limit);
  }
  still(me) {
    const b = this.b, foe = 3 - me;
    let mine = 0, theirs = 0, top = 0, dread = 0;
    for (let i = 0; i < CELLS; i++) {
      if (b.cells[i] || !b.near[i]) continue;
      const m = b.legal(i, me) ? b.worth(i, me) : 0, t = b.legal(i, foe) ? b.worth(i, foe) : 0;
      mine += Math.min(m, 160); theirs += Math.min(t, 160);
      if (m > top) top = m;
      if (t > dread) dread = t;
    }
    if (top >= 9000) return 90000;
    if (dread < 9000 && top >= 900) return 60000;
    return mine * 1.2 - theirs + top * 1.5 - dread * 0.6;
  }
  search(me, depth, alpha, beta, ply) {
    this.tick();
    const b = this.b;
    if (!b.empty) return 0;
    if (depth <= 0) return this.still(me);
    const list = this.moves(me, depth > 3 ? 12 : 9);
    if (!list.length) return -80000 + ply;
    if (list[0].mine >= 9000) return 100000 - ply;
    // 급한 수는 깊이를 덜 쓴다
    const next = list.length === 1 && ply < 24 ? depth - 0.4 : depth - 1;
    let best = -Infinity;
    for (const m of list) {
      b.set(m.i, me, 1);
      let v;
      try { v = -this.search(3 - me, next, -beta, -alpha, ply + 1); } finally { b.set(m.i, me, -1); }
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }
  /** 4를 이어 두어 이기는 첫 수. 없으면 -1 */
  fours(me, depth) {
    this.tick();
    const b = this.b, foe = 3 - me, tries = [];
    let must = -1;
    for (let i = 0; i < CELLS; i++) {
      if (b.cells[i] || !b.near[i]) continue;
      if (b.worth(i, me) >= 9000) return i;
      if (b.worth(i, foe) >= 9000) must = must < 0 ? i : -2;
      for (let k = 0; k < 4; k++) if (b.shape(i, me, k) >= FOUR) { tries.push(i); break; }
    }
    if (must === -2 || depth <= 0) return -1;
    for (const i of tries) {
      if ((must >= 0 && i !== must) || !b.legal(i, me)) continue;
      b.set(i, me, 1);
      try {
        const wins = [];
        for (let k = 0; k < 4; k++) for (let d = -4; d <= 4; d++) {
          const x = (i % N) + DX[k] * d, y = Math.floor(i / N) + DY[k] * d, j = y * N + x;
          if (d && x >= 0 && y >= 0 && x < N && y < N && !b.cells[j] && b.worth(j, me) >= 9000 && !wins.includes(j)) wins.push(j);
        }
        if (wins.length > 1 && !this.hasFive(foe)) return i;
        if (wins.length === 1) {
          if (!b.legal(wins[0], foe)) return i;
          b.set(wins[0], foe, 1);
          try { if (this.fours(me, depth - 1) >= 0) return i; } finally { b.set(wins[0], foe, -1); }
        }
      } finally { b.set(i, me, -1); }
    }
    return -1;
  }
  hasFive(c) { for (let i = 0; i < CELLS; i++) if (!this.b.cells[i] && this.b.near[i] && this.b.worth(i, c) >= 9000) return true; return false; }
}

/** 단계별로 생각하는 방식. noise: 자리 값을 흔드는 정도, blind: 상대의 노림을 못 볼 확률 */
export const LEVELS = [
  null,
  { depth: 0, noise: 1.6, blind: 0.45 },
  { depth: 0, noise: 0.7, blind: 0.15 },
  { depth: 0, noise: 0.12, blind: 0 },
  { depth: 4, ms: 700, vcf: 4 },
  { depth: 12, ms: 1800, vcf: 14 },
];

export function best(cells, me, level, samsam, random = Math.random) {
  const b = new Board(cells, samsam), cfg = LEVELS[level];
  if (b.empty === CELLS) return (CELLS - 1) / 2;
  const s = new Search(b, performance.now() + (cfg.ms ?? 1e6));
  let list = s.moves(me, 40);
  if (!list.length) {  // 급한 자리가 모두 금수이거나 둘레가 다 찼을 때
    for (let i = 0; i < CELLS; i++) if (b.legal(i, me)) list.push({ i, mine: 0, theirs: 0, v: random() });
    return list.length ? list.sort((x, y) => y.v - x.v)[0].i : -1;
  }
  if (list[0].mine >= 9000 && level > 1) return list[0].i;
  if (!cfg.depth) {
    // 못 보고 지나치기: 전체 자리를 다시 놓고, 상대의 노림을 무시한 채 고른다
    const all = [], blind = random() < cfg.blind;
    for (let i = 0; i < CELLS; i++) {
      if (!b.near[i] || !b.legal(i, me)) continue;
      const mine = b.worth(i, me), theirs = blind ? 0 : b.worth(i, 3 - me);
      if (mine >= 9000 && !blind) return i;
      all.push({ i, v: (mine * 1.15 + theirs + 3) * Math.exp(cfg.noise * (random() * 2 - 1)) });
    }
    if (!all.length) return list[0].i;
    return all.sort((x, y) => y.v - x.v)[0].i;
  }
  for (const m of list) m.v += random() * 3;
  list.sort((x, y) => y.v - x.v);
  let best = list[0].i;
  try {
    const quick = s.fours(me, cfg.vcf);
    if (quick >= 0) return quick;
    if (list.length === 1) return best;
    list = list.slice(0, 16);
    // 상대가 4를 이어 이기는 길이 있으면, 그 길을 끊는 자리만 남긴다
    if (level === 5 && s.fours(3 - me, cfg.vcf) >= 0) {
      const safe = list.filter((m) => { b.set(m.i, me, 1); try { return s.fours(3 - me, cfg.vcf) < 0; } finally { b.set(m.i, me, -1); } });
      if (safe.length) { list = safe; best = list[0].i; }
    }
    for (let depth = 2; depth <= cfg.depth; depth += 2) {
      let alpha = -Infinity, top = -1;
      for (const m of list) {
        b.set(m.i, me, 1);
        try { m.score = -s.search(3 - me, depth - 1, -Infinity, -alpha, 1); } finally { b.set(m.i, me, -1); }
        if (m.score > alpha) { alpha = m.score; top = m.i; }
      }
      if (top >= 0) best = top;
      if (Math.abs(alpha) > 50000 && alpha > 0) break;
      list.sort((x, y) => (y.i === best) - (x.i === best) || y.score - x.score);
    }
  } catch (e) { if (e !== OUT) throw e; }
  return best;
}

/** NPC가 할 일. 할 일이 없으면 null */
export function choose(view, seat, level, random = Math.random) {
  if (view.over) return null;
  if (view.ask !== null) return view.ask === seat ? null : { type: "answer", ok: true };
  if (view.turn !== seat) return null;
  const at = best(read(view.board), seat === view.black ? 1 : 2, level, view.samsam, random);
  return at < 0 ? { type: "resign" } : { type: "play", at, power: 0.15 + random() * 0.45 };
}
