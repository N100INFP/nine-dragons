// 장기 NPC의 규칙과 평가. 서버의 games/janggi.py와 같은 점 번호(0=왼쪽 위 … 89)를 쓴다.
import { MATE, randoms } from "../_duel/search.js";

// 말: 1 졸 2 사 3 상 4 마 5 포 6 차 7 궁, 한은 +8
const P = 1, A = 2, E = 3, H = 4, C = 5, R = 6, K = 7;
const LETTER = " PAEHCRK";
const VALUE = [0, 200, 300, 330, 510, 720, 1300, 0];
const POINTS = [0, 2, 3, 3, 5, 7, 13, 0];
const HASH = [randoms(16 * 90, 5), randoms(16 * 90, 7)];
const [FLIP_LO, REST_LO] = randoms(2, 91), [FLIP_HI, REST_HI] = randoms(2, 97);
export const PASS = 16383;  // from = to = 127

const ORTHO = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const at = (r, c) => (r >= 0 && r < 10 && c >= 0 && c < 9 ? r * 9 + c : -1);
const inPalace = (s) => s % 9 >= 3 && s % 9 <= 5 && (s < 27 || s >= 63);
const DIAGONALS = [0, 7].flatMap((top) => [[0, 1, 2].map((i) => at(top + i, 3 + i)), [0, 1, 2].map((i) => at(top + i, 5 - i))]);

const LINES = [], STEPS = [], SOLDIER = [[], []];
const LEAP = { [H]: [], [E]: [] };  // [도착점, 막는 점, 막는 점(상만)]
const CATCH = { [H]: [], [E]: [] };  // 거꾸로: 그 점을 노리는 [출발점, 막는 점, 막는 점]
for (let s = 0; s < 90; s++) for (const t of [LEAP[H], LEAP[E], CATCH[H], CATCH[E]]) t.push([]);
for (let s = 0; s < 90; s++) {
  const r = Math.floor(s / 9), c = s % 9, lines = [];
  for (const [dr, dc] of ORTHO) {
    const line = [];
    for (let i = 1; at(r + dr * i, c + dc * i) >= 0; i++) line.push(at(r + dr * i, c + dc * i));
    lines.push(line);
  }
  for (const d of DIAGONALS) {
    const i = d.indexOf(s);
    if (i >= 0) lines.push(d.slice(i + 1), d.slice(0, i).reverse());
  }
  LINES.push(lines.filter((l) => l.length));
  const near = LINES[s].map((l) => l[0]);
  STEPS.push(inPalace(s) ? near.filter(inPalace) : []);
  for (const side of [0, 1]) SOLDIER[side].push(near.filter((t) => [0, side ? 1 : -1].includes(Math.floor(t / 9) - r)));
  for (const [dr, dc] of ORTHO) for (const turn of [-1, 1]) {
    const er = dr || turn, ec = dr ? turn : dc;
    const one = at(r + dr, c + dc), two = at(r + dr + er, c + dc + ec), three = at(r + dr + 2 * er, c + dc + 2 * ec);
    if (two >= 0) { LEAP[H][s].push([two, one, one]); CATCH[H][two].push([s, one, one]); }
    if (three >= 0) { LEAP[E][s].push([three, one, two]); CATCH[E][three].push([s, one, two]); }
  }
}

// 자리 점수. 자기 쪽에서 본 앞으로 나아간 줄 수(up)와 가운데와의 거리로 정한다.
const PLACE = Array.from({ length: 8 }, () => new Int16Array(90));
for (let s = 0; s < 90; s++) {
  const up = 9 - Math.floor(s / 9), c = s % 9, wing = Math.abs(c - 4);
  PLACE[P][s] = [0, 0, 0, 0, 10, 18, 26, 34, 14, -60][up] + (wing === 4 ? -8 : (4 - wing) * 5);
  PLACE[A][s] = up === 0 ? 4 : c === 4 ? 6 : 0;
  PLACE[E][s] = up === 0 ? -20 : 12 - Math.abs(up - 3) * 4 - (wing === 4 ? 14 : 0);
  PLACE[H][s] = up === 0 ? -26 : 16 - Math.abs(up - 5) * 4 - (wing === 4 ? 20 : wing === 3 ? 4 : 0);
  PLACE[C][s] = wing === 0 && up === 2 ? 34 : up === 0 ? -6 : 0;
  PLACE[R][s] = up >= 7 ? 18 : up === 0 ? -10 : 6;
  PLACE[K][s] = up === 0 ? 14 : up === 1 ? 0 : -34;
}

export class Janggi {
  constructor(view) {
    this.b = new Int8Array(90);
    [...view.board].forEach((ch, s) => {
      if (ch !== ".") this.b[s] = LETTER.indexOf(ch.toUpperCase()) + (ch === ch.toUpperCase() ? 0 : 8);
    });
    this.side = view.to_move;
    this.rule = view.bikjang_rule;
    this.king = [this.b.indexOf(K), this.b.indexOf(K + 8)];
    this.often = new Set(view.seen);  // 이미 두 번 나온 모양: 세 번째로 만들 수 없다
    this.rested = view.last?.kind === "pass";
    this.left = view.max_ply - view.ply;
    this.lo = this.hi = 0;
    for (let s = 0; s < 90; s++) if (this.b[s]) this.mix(this.b[s], s);
    if (this.side) this.flip();
    if (this.rested) this.rest();
    this.stack = [];
    this.stood = false;  // 직전 수를 두기 전에도 빅장이었나
    this.both = false;   // 둘 다 쉬었나
  }
  mix(p, s) { this.lo ^= HASH[0][p * 90 + s]; this.hi ^= HASH[1][p * 90 + s]; }
  flip() { this.lo ^= FLIP_LO; this.hi ^= FLIP_HI; }
  rest() { this.lo ^= REST_LO; this.hi ^= REST_HI; }

  threatened(side) {
    const { b } = this, k = this.king[side], foe = (1 - side) << 3;
    for (const line of LINES[k]) {
      let over = false;
      for (const t of line) {
        const p = b[t];
        if (!p) continue;
        if (over) { if (p === C + foe) return true; break; }
        if (p === R + foe) return true;
        if ((p & 7) === C) break;
        over = true;
      }
    }
    for (const t of SOLDIER[side][k]) if (b[t] === P + foe) return true;
    for (const t of STEPS[k]) if (b[t] === A + foe || b[t] === K + foe) return true;
    for (const kind of [H, E]) for (const [t, x, y] of CATCH[kind][k]) if (b[t] === kind + foe && !b[x] && !b[y]) return true;
    return false;
  }
  checked() { return this.threatened(this.side); }
  facing() {
    let [low, high] = [this.king[1], this.king[0]];
    if (low > high) [low, high] = [high, low];
    if (low % 9 !== high % 9) return false;
    for (let t = low + 9; t < high; t += 9) if (this.b[t]) return false;
    return true;
  }

  gen(captures) {
    const { b, side } = this, out = [];
    const add = (s, t) => { if (b[t] ? b[t] >> 3 !== side : !captures) out.push(s | (t << 7)); };
    for (let s = 0; s < 90; s++) {
      const p = b[s];
      if (!p || p >> 3 !== side) continue;
      const kind = p & 7;
      if (kind === P) for (const t of SOLDIER[side][s]) add(s, t);
      else if (kind === A || kind === K) for (const t of STEPS[s]) add(s, t);
      else if (kind === H || kind === E) { for (const [t, x, y] of LEAP[kind][s]) if (!b[x] && !b[y]) add(s, t); }
      else if (kind === R) { for (const l of LINES[s]) for (const t of l) { add(s, t); if (b[t]) break; } }
      else for (const l of LINES[s]) {
        let over = false;
        for (const t of l) {
          const q = b[t];
          if (over) { if ((q & 7) !== C) add(s, t); if (q) break; }
          else if (q) { if ((q & 7) === C) break; over = true; }
        }
      }
    }
    if (!captures && !this.checked()) out.push(PASS);
    return out;
  }
  worth(m) { return m === PASS ? 0 : VALUE[this.b[(m >> 7) & 127] & 7]; }
  gain(m) { const w = this.worth(m); return w ? w * 10 - VALUE[this.b[m & 127] & 7] / 10 + 200 : 0; }

  text() {
    let out = "";
    for (const p of this.b) out += p ? (p & 8 ? LETTER[p & 7].toLowerCase() : LETTER[p & 7]) : ".";
    return out + this.side;
  }
  make(m) {
    const { b, side } = this, a = m & 127, z = (m >> 7) & 127;
    const chased = this.often.size && this.stack.length < 2 && this.threatened(side);
    this.stack.push([m, m === PASS ? 0 : b[z], this.rested, this.stood, this.both, this.lo, this.hi]);
    this.stood = this.rule !== "off" && this.facing();
    if (this.rested) this.rest();
    this.both = m === PASS && this.rested;
    this.rested = m === PASS;
    if (m === PASS) this.rest();
    else {
      if (b[z]) this.mix(b[z], z);
      this.mix(b[a], a); this.mix(b[a], z);
      b[z] = b[a]; b[a] = 0;
      if ((b[z] & 7) === K) this.king[side] = z;
    }
    this.flip();
    this.side = 1 - side;
    if (m !== PASS && (this.threatened(side) || (this.often.size && !chased && this.stack.length <= 2 && this.often.has(this.text())))) {
      this.undo();
      return false;
    }
    return true;
  }
  undo() {
    const { b } = this;
    let m, taken;
    [m, taken, this.rested, this.stood, this.both, this.lo, this.hi] = this.stack.pop();
    this.side = 1 - this.side;
    if (m === PASS) return;
    const a = m & 127, z = (m >> 7) & 127;
    b[a] = b[z]; b[z] = taken;
    if ((b[a] & 7) === K) this.king[this.side] = a;
  }
  skip() { this.stack.push([PASS, 0, this.rested, this.stood, this.both, this.lo, this.hi]); this.stood = this.both = this.rested = false; this.flip(); this.side = 1 - this.side; }
  unskip() { this.undo(); }
  canSkip() { return !this.rested; }

  lead() {  // 둘 차례인 쪽의 점수 차. 한은 덤 1.5점
    let d = -1.5;
    for (const p of this.b) if (p) d += p >> 3 ? -POINTS[p & 7] : POINTS[p & 7];
    return this.side ? -d : d;
  }
  ended() {
    if (this.stood && this.facing() && !(this.checked() && this.trapped())) return this.rule === "draw" ? 0 : this.byScore();
    if (this.both || this.left <= this.stack.length) return this.byScore();
    const n = this.stack.length;
    for (let i = n - 2; i >= 0 && n - i <= 12; i -= 2) {
      const past = this.stack[i];
      if (past[5] === this.lo && past[6] === this.hi) return 0;
      if (past[1]) break;
    }
    return null;
  }
  trapped() { for (const m of this.gen(false)) if (this.make(m)) { this.undo(); return false; } return true; }
  byScore() { return this.lead() > 0 ? MATE - 400 : 400 - MATE; }
  stuck() { return 0; }

  evaluate() {
    const { b } = this, score = [0, 0], cannons = [0, 0], guards = [0, 0], press = [0, 0];
    let crowd = 0;
    for (let s = 0; s < 90; s++) if (b[s]) crowd++;
    for (let s = 0; s < 90; s++) {
      const p = b[s];
      if (!p) continue;
      const side = p >> 3, kind = p & 7, mine = side ? 89 - s : s, foe = 1 - side;
      score[side] += VALUE[kind] + PLACE[kind][mine];
      if (kind === A) guards[side]++;
      else if (kind === P) {
        const c = s % 9;
        if ((c > 0 && b[s - 1] === p) || (c < 8 && b[s + 1] === p)) score[side] += 14;  // 나란히 선 졸은 서로 지킨다
      } else if (kind === R || kind === C) {
        let reach = 0;
        const k = this.king[foe], kr = Math.floor(k / 9), kc = k % 9;
        for (const l of LINES[s]) {
          let over = kind === R;
          for (const t of l) {
            const q = b[t];
            if (over) { reach++; if (Math.abs(Math.floor(t / 9) - kr) <= 1 && Math.abs(t % 9 - kc) <= 1) press[side] += kind === R ? 9 : 7; if (q) break; }
            else if (q) { if ((q & 7) === C) break; over = true; }
          }
        }
        score[side] += kind === R ? reach * 4 - 30 : reach * 3 - 12;
        if (kind === C) { cannons[side]++; score[side] -= Math.max(0, 22 - crowd) * 9; }  // 넘을 말이 줄면 포는 약해진다
      } else if (kind !== K) {
        let reach = 0;
        for (const [t, x, y] of LEAP[kind][s]) if (!b[x] && !b[y]) { reach++; if (inPalace(t) && (t < 27) === !side) press[side] += 5; }
        score[side] += reach * (kind === H ? 5 : 3) - 14;
      }
    }
    for (const side of [0, 1]) {
      score[side] += press[side] * (guards[1 - side] === 2 ? 0.7 : guards[1 - side] ? 1.1 : 1.6);
      if (cannons[side] === 2) score[side] += 25;
    }
    return Math.round(score[this.side] - score[1 - this.side] + (this.side ? 15 : -15)) + 6;
  }
}
