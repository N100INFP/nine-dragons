// 화면의 착수 판정. games/baduk.py와 같은 규칙이다.
export function around(size, i) {
  const x = i % size, out = [];
  if (x) out.push(i - 1);
  if (x < size - 1) out.push(i + 1);
  if (i >= size) out.push(i - size);
  if (i < size * (size - 1)) out.push(i + size);
  return out;
}
/** i가 든 돌 묶음과 활로 */
export function group(board, size, i) {
  const seen = new Set([i]), edge = new Set(), todo = [i];
  while (todo.length) for (const n of around(size, todo.pop())) {
    if (board[n] === ".") edge.add(n);
    else if (board[n] === board[i] && !seen.has(n)) { seen.add(n); todo.push(n); }
  }
  return { stones: seen, edge };
}
/** 둘 수 없는 이유. 둘 수 있으면 "" */
export function legal(view, i, color) {
  if (i === view.ko) return "패예요. 다른 곳에 한 번 둔 뒤에 따낼 수 있어요.";
  for (const n of around(view.size, i)) {
    if (view.board[n] === ".") return "";
    const free = group(view.board, view.size, n).edge.size;
    if (+view.board[n] === color ? free > 1 : free === 1) return "";
  }
  return "활로가 없어서 둘 수 없는 자리예요.";
}
