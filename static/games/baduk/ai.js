// 바둑 NPC. 끝까지 빠르게 두어 보기를 되풀이해 좋은 수를 찾는다(몬테카를로 나무 탐색, RAVE).
// 화면 없이 도는 계산만 있다. choose(view, seat, level) -> 행동 또는 null
import { around, group } from "./rules.js";

const EMPTY = 0, WALL = 3, PASS = 0;

// 3x3 모양(젖히기, 끊기, 변의 수). X와 O는 서로 다른 색, x는 X가 아님, o는 O가 아님, #는 판 밖
const HERE = [
  "XOX...???", "XO....?.?", "XO?X..x.?", ".O.X.....", "XO?O.o?o?", "XO?O.X???", "?X?O.Oooo",
  "OX?o.O???", "X.?O.?###", "OX?X.O###", "?X?x.O###", "?XOx.x###", "?OXX.O###",
];
let table = null;
function patterns() {
  if (table) return;
  table = new Uint8Array(65536);
  const turn = (p) => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((k) => p[k]).join(""), mirror = (p) => [2, 1, 0, 5, 4, 3, 8, 7, 6].map((k) => p[k]).join("");
  const means = { X: [1], O: [2], ".": [0], x: [0, 2, 3], o: [0, 1, 3], "?": [0, 1, 2, 3], "#": [3] }, swap = [0, 2, 1, 3];
  for (let p of HERE) for (let m = 0; m < 2; m++, p = mirror(p)) for (let t = 0; t < 4; t++, p = turn(p)) {
    let codes = [[0, 0]];
    [0, 1, 2, 3, 5, 6, 7, 8].forEach((at, k) => { codes = codes.flatMap(([a, b]) => means[p[at]].map((v) => [a | (v << (2 * k)), b | (swap[v] << (2 * k))])); });
    for (const [a, b] of codes) table[a] = table[b] = 1;
  }
}

let seed = 1;
const rand = (n) => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % n; };

/** 빠른 판. 칸 번호는 테두리를 두른 (size+2)줄 판의 것 */
class Fast {
  constructor(size) {
    this.size = size;
    const w = (this.w = size + 2), n = w * w;
    this.c = new Uint8Array(n).fill(WALL);
    this.head = new Int16Array(n); this.next = new Int16Array(n);
    this.libs = new Int16Array(n); this.sum = new Int32Array(n); this.sq = new Float64Array(n); this.count = new Int16Array(n);
    this.empties = new Int16Array(n); this.where = new Int16Array(n); this.free = 0;
    this.dir = [1, -1, w, -w];
    this.diag = [w + 1, w - 1, 1 - w, -1 - w];
    this.ring = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1];
    this.ko = 0;
    this.points = [];
    for (let y = 1; y <= size; y++) for (let x = 1; x <= size; x++) { const p = y * w + x; this.points.push(p); this.c[p] = EMPTY; this.where[p] = this.free; this.empties[this.free++] = p; }
  }
  static from(view) {
    const b = new Fast(view.size);
    b.points.forEach((p, i) => { if (view.board[i] !== ".") b.play(p, +view.board[i] + 1); });
    b.ko = view.ko === null ? 0 : b.points[view.ko];
    return b;
  }
  copy(o) {
    for (const k of ["c", "head", "next", "libs", "sum", "sq", "count", "empties", "where"]) this[k].set(o[k]);
    this.free = o.free; this.ko = o.ko;
    return this;
  }
  /** 이 묶음의 활로가 하나뿐이면 그 자리, 아니면 0 */
  atari(p) { const h = this.head[p], n = this.libs[h], s = this.sum[h]; return n > 0 && n * this.sq[h] === s * s ? s / n : 0; }
  legal(p, me) {
    if (this.c[p] !== EMPTY || p === this.ko) return false;
    for (let k = 0; k < 4; k++) {
      const q = p + this.dir[k], v = this.c[q];
      if (v === EMPTY) return true;
      if (v !== WALL && (v === me) !== (this.atari(q) !== 0)) return true;
    }
    return false;
  }
  play(p, me) {
    const { c, head, next, libs, sum, sq, count, dir } = this;
    const last = this.empties[--this.free], at = this.where[p];
    this.empties[at] = last; this.where[last] = at;
    c[p] = me; head[p] = p; next[p] = p; libs[p] = 0; sum[p] = 0; sq[p] = 0; count[p] = 1;
    this.ko = 0;
    let taken = 0, only = 0, closed = true;
    for (let k = 0; k < 4; k++) {
      const q = p + dir[k], v = c[q];
      if (v === EMPTY) { libs[head[p]]++; sum[head[p]] += q; sq[head[p]] += q * q; closed = false; }
      else if (v !== WALL) { const h = head[q]; libs[h]--; sum[h] -= p; sq[h] -= p * p; if (v === me) closed = false; }
    }
    for (let k = 0; k < 4; k++) {
      const q = p + dir[k];
      if (c[q] !== me || head[q] === head[p]) continue;
      let a = head[p], b = head[q];
      if (count[a] < count[b]) [a, b] = [b, a];
      libs[a] += libs[b]; sum[a] += sum[b]; sq[a] += sq[b]; count[a] += count[b];
      let s = b;
      do { head[s] = a; s = next[s]; } while (s !== b);
      const t = next[a]; next[a] = next[b]; next[b] = t;
    }
    for (let k = 0; k < 4; k++) {
      const q = p + dir[k];
      if (c[q] !== 3 - me || libs[head[q]] !== 0) continue;
      const h = head[q];
      let s = h;
      do { c[s] = EMPTY; this.where[s] = this.free; this.empties[this.free++] = s; taken++; only = s; s = next[s]; } while (s !== h);
      do {
        for (let j = 0; j < 4; j++) { const r = s + dir[j]; if (c[r] === 1 || c[r] === 2) { const g = head[r]; libs[g]++; sum[g] += s; sq[g] += s * s; } }
        s = next[s];
      } while (s !== h);
    }
    if (taken === 1 && closed) this.ko = only;
    return taken;
  }
  eye(p, me) {
    for (let k = 0; k < 4; k++) { const v = this.c[p + this.dir[k]]; if (v !== me && v !== WALL) return false; }
    let bad = 0, wall = 0;
    for (let k = 0; k < 4; k++) { const v = this.c[p + this.diag[k]]; if (v === WALL) wall = 1; else if (v === 3 - me) bad++; }
    return bad + wall < 2;
  }
  /** 두고 나면 내 묶음의 활로가 하나뿐인지(어림) */
  selfAtari(p, me) {
    let free = 0, one = 0, big = 0;
    for (let k = 0; k < 4; k++) {
      const q = p + this.dir[k], v = this.c[q];
      if (v === EMPTY) { if (q !== one) { free++; one = q; } }
      else if (v === me) { const h = this.head[q]; if (!this.atari(q)) { if (this.libs[h] > 3) return 0; free += 1; } big += this.count[h]; }
      else if (v !== WALL && this.atari(q)) return 0;
      if (free > 1) return 0;
    }
    return big + 1;
  }
  shape(p) {
    let code = 0;
    for (let k = 0; k < 8; k++) code |= this.c[p + this.ring[k]] << (2 * k);
    return table[code];
  }
  /** 방금 둔 수 둘레의 급한 수: 단수 잡기, 단수 달아나기 */
  urgent(last, me, out) {
    if (!last) return;
    const mine = this.atari(last);
    if (mine && this.legal(mine, me)) out.push(mine);
    for (let k = 0; k < 4; k++) {
      const q = last + this.dir[k];
      if (this.c[q] !== me) continue;
      const run = this.atari(q);
      if (!run) continue;
      // 달아나거나, 나를 단수 친 상대를 잡는다
      const h = this.head[q];
      let s = h, n = 0;
      do {
        for (let j = 0; j < 4; j++) { const r = s + this.dir[j]; if (this.c[r] === 3 - me) { const t = this.atari(r); if (t && this.legal(t, me)) out.push(t); } }
        s = this.next[s];
      } while (s !== h && ++n < 12);
      if (this.legal(run, me) && !this.selfAtari(run, me)) out.push(run);
    }
  }
}

const quick = [];
function pick(b, me, last) {
  quick.length = 0;
  if (last) {
    b.urgent(last, me, quick);
    if (quick.length && rand(10) < 9) return quick[rand(quick.length)];
    quick.length = 0;
    if (rand(10) < 9) {
      for (let k = 0; k < 8; k++) { const p = last + b.ring[k]; if (b.c[p] === EMPTY && b.shape(p) && b.legal(p, me) && !b.selfAtari(p, me)) quick.push(p); }
      if (quick.length) return quick[rand(quick.length)];
    }
  }
  const n = b.free, from = rand(n || 1);
  let poor = 0;
  for (let k = 0; k < n; k++) {
    const p = b.empties[(from + k) % n];
    if (b.eye(p, me) || !b.legal(p, me)) continue;
    if (b.selfAtari(p, me) > 1) { poor ||= p; continue; }
    return p;
  }
  // 큰 돌을 스스로 단수로 모는 수는 마지막에만
  return poor && rand(4) === 0 ? poor : PASS;
}
/** 끝까지 둔다. first에는 자리마다 먼저 둔 색을 적는다. 흑 집 - 백 집 */
function playout(b, me, last, passes, first, own) {
  const limit = b.points.length * 2.5;
  for (let t = 0; passes < 2 && t < limit; t++, me = 3 - me) {
    const p = pick(b, me, last);
    if (p) { b.play(p, me); passes = 0; if (first && !first[p]) first[p] = me; } else passes++;
    last = p;
  }
  let diff = 0;
  for (const p of b.points) {
    let v = b.c[p];
    if (v === EMPTY) {
      v = 0;
      for (let k = 0; k < 4; k++) { const q = b.c[p + b.dir[k]]; if (q === 1 || q === 2) v |= q; }
      if (v === 3) v = 0;
    }
    const s = v === 1 ? 1 : v === 2 ? -1 : 0;
    diff += s;
    if (own) own[p] += s;
  }
  return diff;
}

/** 자리마다 누구 땅이 되는지. 1에 가까우면 흑, -1이면 백 */
function ownership(b, me, runs, ms) {
  const own = new Float32Array(b.c.length), t = new Fast(b.size), until = performance.now() + ms;
  let n = 0;
  while (n < runs && (n < 20 || performance.now() < until)) { playout(t.copy(b), n % 2 ? 3 - me : me, 0, 0, null, own); n++; }
  return own.map((v) => v / n);
}
function deadStones(view, own, b) {
  const dead = [], seen = new Set();
  for (let i = 0; i < view.board.length; i++) {
    if (view.board[i] === "." || seen.has(i)) continue;
    const cells = [...group(view.board, view.size, i).stones], sign = view.board[i] === "0" ? 1 : -1;
    cells.forEach((c) => seen.add(c));
    if ((cells.reduce((s, c) => s + own[b.points[c]], 0) / cells.length) * sign < -0.4) dead.push(...cells);
  }
  return dead;
}
/** 두 번째로 쉴 때 함께 보내는, 죽은 돌 어림 */
export function guessDead(view) {
  patterns();
  seed = (Math.random() * 2 ** 31) | 1;
  const b = Fast.from(view);
  return deadStones(view, ownership(b, 1, 240, 500), b);
}
/** 지금 끝내면 흑이 몇 집 앞서는지(덤 포함) */
function margin(view, dead) {
  const gone = new Set(dead), board = [...view.board].map((c, i) => (gone.has(i) ? "." : c));
  let diff = view.caps[0] - view.caps[1] - view.komi;
  for (const i of dead) diff += view.board[i] === "1" ? 1 : -1;
  const seen = new Set();
  board.forEach((c, i) => {
    if (c !== "." || seen.has(i)) return;
    const todo = [i], touch = new Set();
    let n = 0;
    seen.add(i);
    while (todo.length) { n++; for (const q of around(view.size, todo.pop())) { if (board[q] !== ".") touch.add(board[q]); else if (!seen.has(q)) { seen.add(q); todo.push(q); } } }
    if (touch.size === 1) diff += touch.has("0") ? n : -n;
  });
  return diff;
}

const line = (b, p) => { const x = p % b.w, y = (p / b.w) | 0; return Math.min(x, y, b.size + 1 - x, b.size + 1 - y); };
/** 이 자리들의 첫인상을 가짜 기록으로 심은 가지들 */
function expand(b, me, last, allowed) {
  const kids = [], hot = [];
  b.urgent(last, me, hot);
  for (let e = 0; e < b.free; e++) {
    const p = b.empties[e];
    if ((allowed && !allowed(p)) || b.eye(p, me) || !b.legal(p, me)) continue;
    let win = 5, n = 10;
    const add = (good, k) => { n += k; if (good) win += k; };
    if (hot.includes(p)) add(true, 16);
    if (b.shape(p)) add(true, 8);
    if (b.selfAtari(p, me)) add(false, 14);
    for (let k = 0; k < 4; k++) { const q = p + b.dir[k]; if (b.c[q] === 3 - me && b.atari(q)) { add(true, 12); break; } }
    if (last) {
      const d = Math.abs((p % b.w) - (last % b.w)) + Math.abs(((p / b.w) | 0) - ((last / b.w) | 0));
      if (d <= 3) add(true, [0, 14, 12, 6][d]);
    }
    const h = line(b, p);
    let alone = true;
    for (let k = 0; alone && k < 8; k++) if (b.c[p + b.ring[k]] === 1 || b.c[p + b.ring[k]] === 2) alone = false;
    if (alone) { if (h <= 2) add(false, 12); else if (h <= 4) add(true, b.size > 9 ? 10 : 6); }
    kids.push({ p, n: 0, w: 0, rn: n, rw: win, kids: null });
  }
  if (!allowed) kids.push({ p: PASS, n: 0, w: 0, rn: 14, rw: 2, kids: null });
  return kids;
}
function bestKid(node) {
  let best = null, top = -1;
  for (const k of node.kids) {
    const beta = k.rn / (k.rn + k.n + (k.rn * k.n) / 900), rave = k.rw / k.rn;
    const v = k.n ? beta * rave + (1 - beta) * (k.w / k.n) + 0.12 * Math.sqrt(Math.log(node.n + 1) / k.n) * (1 - beta) : rave + 0.02;
    if (v > top) { top = v; best = k; }
  }
  return best;
}
function mcts(b, me, last, komi, allowed, runs, ms) {
  const root = { n: 0, kids: expand(b, me, last, allowed) }, t = new Fast(b.size), until = performance.now() + ms;
  if (!root.kids.length) return null;
  for (let r = 0; r < runs && (r < 10 || (r & 7) || performance.now() < until); r++) {
    t.copy(b);
    const path = [root], first = new Uint8Array(b.c.length), sides = [];
    let node = root, side = me, before = last, passes = 0;
    while (node.kids && passes < 2) {
      node = bestKid(node);
      if (node.p) { t.play(node.p, side); passes = 0; } else passes++;
      sides.push(side);
      path.push(node);
      before = node.p;
      side = 3 - side;
      if (!node.kids && node.n >= 4 && passes < 2) node.kids = expand(t, side, before, null);
    }
    const black = playout(t, side, before, 0, first, null) > komi;
    // 나무 안의 수도 "먼저 둔 색"에 넣으면서 거꾸로 올라간다
    for (let k = path.length - 1; k >= 0; k--) {
      const x = path[k], turn = k % 2 ? 3 - me : me;  // x의 가지를 둘 사람
      x.n++;
      if (k && (sides[k - 1] === 1) === black) x.w++;
      if (x.kids) for (const kid of x.kids) if (kid.p && first[kid.p] === turn) { kid.rn++; if ((turn === 1) === black) kid.rw++; }
      if (k && x.p) first[x.p] = sides[k - 1];
    }
  }
  return root.kids;
}

/** 단계마다 두어 보는 판 수와 시간(ms). wild: 첫인상만으로 고르는 정도 */
export const LEVELS = [
  null,
  { runs: 0, wild: 1 },
  { runs: 60, ms: 600 },
  { runs: 250, ms: 900 },
  { runs: 1000, ms: 1300 },
  { runs: 40000, ms: 1600 },
];
export function best(view, me, level) {
  patterns();
  seed = (Math.random() * 2 ** 31) | 1;
  const b = Fast.from(view), cfg = LEVELS[level], last = view.last === null ? 0 : b.points[view.last], full = b.points.length;
  const stones = full - b.free;
  let allowed = () => true, settled = null;
  // 이미 누구 땅인지 정해진 곳에는 두지 않는다. 둘 곳이 없으면 쉰다
  if (stones > full * 0.3 || view.passes) {
    const own = ownership(b, me, 160, 250);
    if (view.passes) {
      const dead = deadStones(view, own, b), lead = margin(view, dead) * (me === 1 ? 1 : -1);
      if (lead > 0 && stones > full * 0.3) return { pass: true, dead };
    }
    settled = (p) => Math.abs(own[p]) >= 0.88;
    allowed = (p) => !settled(p);
  }
  const kids0 = expand(b, me, last, allowed);
  if (!kids0.length) return { pass: true };
  if (cfg.wild) {
    // 1단계: 첫인상에 운을 크게 섞는다
    let best = null, top = -1;
    for (const k of kids0) { const v = k.rw / k.rn + Math.random() * 0.75; if (v > top) { top = v; best = k; } }
    return { at: b.points.indexOf(best.p) };
  }
  // 흑이 이기려면 판 위에서 앞서야 하는 돌 수: 덤 + 접바둑 돌과 쉬기로 생긴 차이
  let count = view.caps[1] - view.caps[0];
  for (const c of view.board) count += c === "0" ? 1 : c === "1" ? -1 : 0;
  const komi = view.komi + count - (me === 2 && !view.handicap ? 1 : 0);
  // 높은 단계는 정해진 땅처럼 보이는 곳의 노림수도 읽고, 이득이 뚜렷할 때만 거기에 둔다
  const kids = mcts(b, me, last, komi, level > 3 ? () => true : allowed, cfg.runs, cfg.ms);
  const most = (list) => list.reduce((x, y) => (y.n > x.n ? y : x)), rate = (k) => k.w / (k.n + 1);
  let best = most(kids);
  if (settled?.(best.p)) { const calm = most(kids.filter((k) => !settled(k.p))); if (calm.n > 20 && rate(calm) > rate(best) - 0.05) best = calm; }
  return { at: b.points.indexOf(best.p), rate: best.w / best.n, runs: kids.reduce((s, k) => s + k.n, 0) };
}

/** NPC가 할 일. 할 일이 없으면 null */
export function choose(view, seat, level) {
  if (view.over) return null;
  if (view.ask !== null) return view.ask === seat ? null : { type: "answer", ok: true };
  // 죽은 돌은 사람이 고치는 대로 따른다. 고치면 동의가 풀리고 다시 동의한다
  if (view.scoring) return !view.agreed[seat] ? { type: "agree", dead: view.dead } : null;
  if (view.turn !== seat) return null;
  const move = best(view, seat === view.black ? 1 : 2, level);
  if (move.pass) return { type: "pass", dead: view.passes ? move.dead ?? guessDead(view) : [] };
  return { type: "play", at: move.at, power: 0.15 + Math.random() * 0.45 };
}
