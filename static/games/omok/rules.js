// 오목 규칙. games/omok.py와 같은 판정을 한다. 화면의 금수 안내와 NPC가 쓴다.
export const N = 15, WAYS = [1, N, N + 1, N - 1];
const DX = [1, 0, 1, -1], DY = [0, 1, 1, 1];

/** cells: 0 빈 곳, 1 흑, 2 백. i에서 k번째 방향으로 d칸 떨어진 값. 판 밖은 3 */
export function peek(cells, i, k, d) {
  const x = (i % N) + DX[k] * d, y = Math.floor(i / N) + DY[k] * d;
  return x < 0 || y < 0 || x >= N || y >= N ? 3 : cells[y * N + x];
}
export function makesFive(cells, i, me) {
  for (let k = 0; k < 4; k++) {
    let n = 1;
    for (let d = 1; d < 5 && peek(cells, i, k, d) === me; d++) n++;
    for (let d = -1; d > -5 && peek(cells, i, k, d) === me; d--) n++;
    if (n >= 5) return true;
  }
  return false;
}
const row = new Uint8Array(11);
function openThree(cells, i, k, me) {
  for (let d = -5; d <= 5; d++) row[d + 5] = d ? peek(cells, i, k, d) : me;
  const span = (at) => { let a = at, b = at; while (a > 0 && row[a - 1] === me) a--; while (b < 10 && row[b + 1] === me) b++; return [a, b]; };
  let [a, b] = span(5);
  if (b - a >= 3) return false;
  for (let q = 2; q < 9; q++) {
    if (row[q]) continue;
    row[q] = me;
    [a, b] = span(5);
    row[q] = 0;
    if (a <= q && q <= b && b - a === 3 && a > 0 && b < 10 && !row[a - 1] && !row[b + 1]) return true;
  }
  return false;
}
/** 빈 칸 i에 me를 두면 쌍삼인지 */
export function doubleThree(cells, i, me) {
  let n = 0;
  for (let k = 0; k < 4; k++) if (openThree(cells, i, k, me)) n++;
  return n >= 2 && !makesFive(cells, i, me);
}
export const read = (board) => Uint8Array.from(board, (c) => (c === "." ? 0 : +c + 1));
/** i의 돌로 생긴 노림(열린 3, 4). 가장 큰 것의 {n: 3 | 4, stones, five: 다섯이 되는 빈 칸들} 또는 null */
export function threat(cells, i) {
  const me = cells[i];
  let best = null;
  for (let k = 0; k < 4; k++) {
    const step = (d) => i + d * (DX[k] + DY[k] * N);
    const five = new Set(), stones = new Set();
    for (let s = -4; s <= 0; s++) {
      const w = [0, 1, 2, 3, 4].map((d) => s + d), v = w.map((d) => peek(cells, i, k, d));
      if (v.filter((c) => c === me).length !== 4 || !v.includes(0)) continue;
      w.forEach((d, j) => (v[j] ? stones : five).add(step(d)));
    }
    if (five.size) return { n: 4, stones: [...stones], five: [...five] };
    if (!best && openThree(cells, i, k, me)) best = { n: 3, stones: [-3, -2, -1, 0, 1, 2, 3].filter((d) => peek(cells, i, k, d) === me).map(step), five: [] };
  }
  return best;
}
