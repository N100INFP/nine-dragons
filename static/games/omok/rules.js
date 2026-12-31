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
