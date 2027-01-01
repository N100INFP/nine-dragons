// 타일 번호와 묶음 판정. games/_rummikub_sets.py와 같은 규칙이다.
export const isJoker = (t) => t >= 104;
export const color = (t) => Math.floor(t / 26);
export const number = (t) => (t % 13) + 1;
const byNumber = (a, b) => isJoker(a) - isJoker(b) || number(a) - number(b) || a - b;

/** 올바른 묶음이면 {order, points}, 아니면 null. */
export function arrange(tiles) {
  if (tiles.length < 3) return null;
  const real = tiles.filter((t) => !isJoker(t)).sort(byNumber), jokers = tiles.filter(isJoker);
  const numbers = new Set(real.map(number)), colors = new Set(real.map(color)), found = [];
  if (colors.size === 1 && numbers.size === real.length && tiles.length <= 13) {
    const last = number(real.at(-1)), spare = jokers.length - (last - number(real[0]) + 1 - real.length);
    if (spare >= 0) {
      const high = Math.min(13, last + spare), order = [], rest = [...jokers];
      let points = 0;
      for (let n = high - tiles.length + 1; n <= high; n++) {
        order.push(real.find((t) => number(t) === n) ?? rest.shift());
        points += n;
      }
      found.push({ order, points });
    }
  }
  if (numbers.size === 1 && colors.size === real.length && tiles.length <= 4) {
    found.push({ order: [...real.sort((a, b) => a - b), ...jokers], points: number(real[0]) * tiles.length });
  }
  return found.reduce((a, b) => (a && a.points >= b.points ? a : b), null);
}

/** 손으로 모은 타일들을 보기 좋게 놓는다. 둘로 나누면 맞아떨어질 때는 나누어 준다. */
export function settle(tiles) {
  if (!tiles.length) return [];
  const whole = arrange(tiles);
  if (whole) return [whole.order];
  const order = [...tiles].sort(byNumber), real = order.filter((t) => !isJoker(t));
  if (real.length && real.every((t) => color(t) === color(real[0]))) {
    const first = [], second = [];
    for (const t of order) (first.some((x) => !isJoker(x) && !isJoker(t) && number(x) === number(t)) ? second : first).push(t);
    const tries = [[first, second]];
    // 같은 숫자가 하나 겹치면 그 숫자에서 줄을 가른다: 1 2 3 4 + 4 5 6 7
    if (second.length === 1) {
      const n = number(second[0]);
      tries.push([first.filter((t) => number(t) <= n), [second[0], ...first.filter((t) => number(t) > n)]]);
    }
    // 가운데를 빼냈으면 빈 곳에서 가른다
    for (let i = 1; i < order.length; i++) {
      if (!isJoker(order[i]) && number(order[i]) > number(order[i - 1]) + 1) tries.push([order.slice(0, i), order.slice(i)]);
    }
    for (const pair of tries) {
      const done = pair.map(arrange);
      if (done.every(Boolean)) return done.map((d) => d.order);
    }
  }
  return [order];
}
