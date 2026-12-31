// 체스 NPC의 규칙과 평가. 서버의 games/chess.py와 같은 칸 번호(0=a8 … 63=h1)를 쓴다.
import { randoms } from "../_duel/search.js";

// 말: 1 폰 2 나이트 3 비숍 4 룩 5 퀸 6 킹, 검은 말은 +8
const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
const LETTER = " PNBRQK";
const VALUE = [0, 100, 320, 335, 500, 950, 0];
const HASH = [randoms(16 * 64, 11), randoms(16 * 64, 23)];
const EXTRA = [randoms(16 + 65 + 1, 37), randoms(16 + 65 + 1, 41)];  // 캐슬링, 앙파상, 차례

const lines = (steps, slide) => Array.from({ length: 64 }, (_, s) => steps.map(([dr, dc]) => {
  const line = [];
  for (let r = (s >> 3) + dr, c = (s & 7) + dc; r >= 0 && r < 8 && c >= 0 && c < 8; r += dr, c += dc) {
    line.push(r * 8 + c);
    if (!slide) break;
  }
  return line;
}).filter((l) => l.length));
const ORTHO = [[-1, 0], [1, 0], [0, -1], [0, 1]], DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const rook = lines(ORTHO, true), bishop = lines(DIAG, true);
const jumps = lines([[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], false).map((l) => l.flat());
const steps = lines([...ORTHO, ...DIAG], false).map((l) => l.flat());
const hits = [lines([[-1, -1], [-1, 1]], false), lines([[1, -1], [1, 1]], false)].map((t) => t.map((l) => l.flat()));

const RIGHTS = new Uint8Array(64).fill(15);
RIGHTS[60] = 12; RIGHTS[63] = 14; RIGHTS[56] = 13; RIGHTS[4] = 3; RIGHTS[7] = 11; RIGHTS[0] = 7;

// 자리 점수: 가운데일수록 좋고, 킹은 초반엔 구석, 말이 줄면 가운데가 좋다. 흰색 쪽에서 본 값.
const PLACE = Array.from({ length: 7 }, () => new Int16Array(64)), KING_END = new Int16Array(64);
const PAWN_RUN = [0, 0, 8, 14, 28, 55, 95, 0];  // 앞이 트인 폰이 얼마나 나아갔나
for (let s = 0; s < 64; s++) {
  const up = 7 - (s >> 3), c = s & 7, far = Math.max(Math.abs(c - 3.5), Math.abs(up - 3.5)) - 0.5;
  const mid = 3 - far, side = Math.min(c, 7 - c);
  PLACE[P][s] = up === 1 ? (side === 3 ? -18 : 4) : (up - 1) * 4 + (side === 3 ? [0, 0, 6, 22, 24, 24, 24, 0][up] : side === 2 ? up * 3 : 0);
  PLACE[N][s] = mid * 13 - 24 - (up === 0 ? 8 : 0);
  PLACE[B][s] = mid * 6 - 6 - (up === 0 ? 10 : 0);
  PLACE[R][s] = up === 6 ? 18 : side === 3 ? 5 : 0;
  PLACE[Q][s] = mid * 3 - (up > 1 && up < 5 ? 4 : 0);
  PLACE[K][s] = (up === 0 ? 12 : -22 * Math.min(up, 3)) + [16, 26, 4, -8][side];
  KING_END[s] = mid * 14 - 18;
}

export class Chess {
  constructor(view) {
    this.b = new Int8Array(64);
    [...view.board].forEach((ch, s) => {
      const kind = LETTER.indexOf(ch.toUpperCase());
      if (ch !== ".") this.b[s] = kind + (ch === ch.toUpperCase() ? 0 : 8);
    });
    this.side = view.to_move;
    this.castle = [..."KQkq"].reduce((n, c, i) => n | (view.castle.includes(c) ? 1 << i : 0), 0);
    this.ep = view.ep ?? 64;
    this.half = view.half;
    this.king = [this.b.indexOf(K), this.b.indexOf(K + 8)];
    this.lo = this.hi = 0;
    for (let s = 0; s < 64; s++) if (this.b[s]) this.mix(this.b[s], s);
    this.mixState();
    if (this.side) this.mixSide();
    this.stack = [];
    // 실제로 있었던 국면. 되풀이되면 비김으로 본다
    this.before = new Set((view.seen ?? []).slice(0, -1));
    this.castleText = null;
  }
  mix(p, s) { this.lo ^= HASH[0][p * 64 + s]; this.hi ^= HASH[1][p * 64 + s]; }
  mixState() {
    this.lo ^= EXTRA[0][this.castle] ^ EXTRA[0][16 + this.ep];
    this.hi ^= EXTRA[1][this.castle] ^ EXTRA[1][16 + this.ep];
  }
  mixSide() { this.lo ^= EXTRA[0][81]; this.hi ^= EXTRA[1][81]; }

  attacked(s, by) {
    const b = this.b, c = by << 3;
    for (const t of jumps[s]) if (b[t] === N + c) return true;
    for (const t of hits[1 - by][s]) if (b[t] === P + c) return true;
    for (const t of steps[s]) if (b[t] === K + c) return true;
    for (const l of rook[s]) for (const t of l) if (b[t]) { if (b[t] === R + c || b[t] === Q + c) return true; break; }
    for (const l of bishop[s]) for (const t of l) if (b[t]) { if (b[t] === B + c || b[t] === Q + c) return true; break; }
    return false;
  }
  checked() { return this.attacked(this.king[this.side], 1 - this.side); }

  gen(captures) {
    const { b, side } = this, c = side << 3, out = [];
    const crown = (a, z) => { for (const p of captures ? [Q] : [Q, N, R, B]) out.push(a | (z << 7) | (p << 14)); };
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if (!p || p >> 3 !== side) continue;
      const kind = p & 7;
      if (kind === P) {
        const d = side ? 8 : -8, z = s + d, last = side ? 7 : 0;
        if (!b[z]) {
          if (z >> 3 === last) crown(s, z);
          else if (!captures) {
            out.push(s | (z << 7));
            if (s >> 3 === (side ? 1 : 6) && !b[z + d]) out.push(s | ((z + d) << 7));
          }
        }
        for (const t of hits[side][s]) {
          if (b[t] ? b[t] >> 3 !== side : t === this.ep) {
            if (t >> 3 === last) crown(s, t); else out.push(s | (t << 7));
          }
        }
      } else if (kind === N || kind === K) {
        for (const t of kind === N ? jumps[s] : steps[s]) if (b[t] ? b[t] >> 3 !== side : !captures) out.push(s | (t << 7));
        if (kind === K && !captures && (this.castle >> (side * 2)) & 3) {
          const foe = 1 - side, bits = this.castle >> (side * 2);
          if (!this.attacked(s, foe)) {
            if (bits & 1 && !b[s + 1] && !b[s + 2] && !this.attacked(s + 1, foe)) out.push(s | ((s + 2) << 7));
            if (bits & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !this.attacked(s - 1, foe)) out.push(s | ((s - 2) << 7));
          }
        }
      } else {
        for (const table of kind === R ? [rook] : kind === B ? [bishop] : [rook, bishop]) {
          for (const l of table[s]) for (const t of l) {
            if (!b[t]) { if (!captures) out.push(s | (t << 7)); continue; }
            if (b[t] >> 3 !== side) out.push(s | (t << 7));
            break;
          }
        }
      }
    }
    return out;
  }
  worth(m) {
    const v = VALUE[this.b[(m >> 7) & 127] & 7], promo = m >> 14;
    return promo ? v + VALUE[promo] - 100 : v || (this.b[m & 127] & 7) === P && ((m >> 7) & 127) === this.ep ? v || 100 : 0;
  }
  gain(m) { const w = this.worth(m); return w ? w * 10 - VALUE[this.b[m & 127] & 7] / 10 + 100 : 0; }

  make(m) {
    const { b, side } = this, a = m & 127, z = (m >> 7) & 127, promo = m >> 14, p = b[a], kind = p & 7;
    let spot = z;
    if (kind === P && z === this.ep) spot = z + (side ? -8 : 8);
    const taken = b[spot];
    this.stack.push([m, taken, spot, this.castle, this.ep, this.half, this.lo, this.hi]);
    this.mixState();
    if (taken) { this.mix(taken, spot); b[spot] = 0; }
    this.mix(p, a); b[a] = 0;
    b[z] = promo ? promo + (side << 3) : p;
    this.mix(b[z], z);
    if (kind === K) {
      this.king[side] = z;
      if (Math.abs(z - a) === 2) {
        const from = z > a ? z + 1 : z - 2, to = (a + z) >> 1, r = b[from];
        this.mix(r, from); this.mix(r, to);
        b[to] = r; b[from] = 0;
      }
    }
    this.castle &= RIGHTS[a] & RIGHTS[z];
    this.ep = kind === P && Math.abs(z - a) === 16 ? (a + z) >> 1 : 64;
    this.half = kind === P || taken ? 0 : this.half + 1;
    this.mixState(); this.mixSide();
    this.side = 1 - side;
    if (this.attacked(this.king[side], 1 - side)) { this.undo(); return false; }
    return true;
  }
  undo() {
    const [m, taken, spot, castle, ep, half, lo, hi] = this.stack.pop(), { b } = this;
    const a = m & 127, z = (m >> 7) & 127, side = this.side = 1 - this.side;
    b[a] = m >> 14 ? P + (side << 3) : b[z];
    b[z] = 0;
    b[spot] = taken;
    if ((b[a] & 7) === K) {
      this.king[side] = a;
      if (Math.abs(z - a) === 2) { const from = z > a ? z + 1 : z - 2, to = (a + z) >> 1; b[from] = b[to]; b[to] = 0; }
    }
    this.castle = castle; this.ep = ep; this.half = half; this.lo = lo; this.hi = hi;
  }
  skip() {
    this.stack.push([this.ep, this.lo, this.hi, this.half]);
    this.mixState(); this.ep = 64; this.mixState(); this.mixSide();
    this.side = 1 - this.side;
    this.half = 0;
  }
  unskip() { [this.ep, this.lo, this.hi, this.half] = this.stack.pop(); this.side = 1 - this.side; }
  canSkip() {
    const c = this.side << 3;
    for (let s = 0; s < 64; s++) { const p = this.b[s]; if (p && (p & 8) === c && (p & 7) > P && (p & 7) < K) return true; }
    return false;
  }
  text() {
    let out = "";
    for (const p of this.b) out += p ? (p & 8 ? LETTER[p & 7].toLowerCase() : LETTER[p & 7]) : ".";
    return out;
  }
  ended() {
    if (this.half >= 100) return 0;
    const n = this.stack.length;
    for (let i = n - 2; i >= 0 && n - i <= this.half; i -= 2) {
      const past = this.stack[i];
      if (past.length > 4 && past[6] === this.lo && past[7] === this.hi) return 0;
    }
    if (n && n <= 4 && this.half >= n && this.before.size) {  // 실제 판에서 나왔던 모양으로 돌아가는가
      const rights = [..."KQkq"].filter((_, i) => this.castle & (1 << i)).join("");
      if (this.before.has(`${this.text()} ${this.side} ${rights} None`)) return 0;
    }
    return null;
  }
  stuck() { return 0; }

  evaluate() {
    const { b } = this, pawns = [new Int8Array(10), new Int8Array(10)], score = [0, 0], late = [0, 0], heavy = [0, 0];
    const front = [new Int8Array(10).fill(9), new Int8Array(10).fill(9)];  // 줄마다 폰의 가장 뒤 위치
    const bishops = [0, 0];
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if ((p & 7) !== P) continue;
      const side = p >> 3, c = (s & 7) + 1, up = side ? s >> 3 : 7 - (s >> 3);
      pawns[side][c]++;
      if (up < front[side][c]) front[side][c] = up;
    }
    for (let s = 0; s < 64; s++) {
      const p = b[s];
      if (!p) continue;
      const side = p >> 3, kind = p & 7, c = (s & 7) + 1, foe = 1 - side, up = side ? s >> 3 : 7 - (s >> 3);
      if (kind === K) continue;
      score[side] += VALUE[kind] + PLACE[kind][side ? s ^ 56 : s];
      if (kind === P) {
        if (pawns[side][c] > 1) score[side] -= 9;
        if (!pawns[side][c - 1] && !pawns[side][c + 1]) score[side] -= 12;
        const wall = 7 - up;  // 상대 폰이 이보다 앞에 있으면 막힌다
        const open = (x) => front[foe][x] === 9 || front[foe][x] >= wall;
        if (open(c) && open(c - 1) && open(c + 1)) { score[side] += PAWN_RUN[up]; late[side] += PAWN_RUN[up]; }
        continue;
      }
      heavy[side] += VALUE[kind];
      if (kind === B && ++bishops[side] === 2) score[side] += 28;
      if (kind === R && !pawns[side][c]) score[side] += pawns[foe][c] ? 10 : 20;
      if (kind === B || kind === R) {
        let reach = 0;
        for (const l of (kind === B ? bishop : rook)[s]) for (const t of l) { reach++; if (b[t]) break; }
        score[side] += reach * 3 - 15;
      }
    }
    for (const side of [0, 1]) {
      const s = this.king[side], mine = side ? s ^ 56 : s, foe = 1 - side, c = (s & 7) + 1;
      const phase = Math.min(1, heavy[foe] / 2800);
      let guard = 0;
      for (const x of [c - 1, c, c + 1]) {
        if (x < 1 || x > 8) continue;
        const up = front[side][x];
        guard += up === 1 ? 12 : up === 2 ? 7 : up === 9 ? -14 : -2;
      }
      score[side] += phase * (PLACE[K][mine] + guard) + (1 - phase) * (KING_END[s] + late[side]);
      // 이긴 끝내기: 상대 킹을 구석으로 몰고 내 킹이 다가간다
      if (heavy[side] >= 500 && heavy[foe] < 400 && heavy[side] > heavy[foe]) {
        const k = this.king[foe], far = Math.abs((k >> 3) - 3.5) + Math.abs((k & 7) - 3.5);
        score[side] += far * 12 - (Math.abs((k >> 3) - (s >> 3)) + Math.abs((k & 7) - (s & 7))) * 6;
      }
    }
    return Math.round(score[this.side] - score[1 - this.side]) + 8;
  }
}
