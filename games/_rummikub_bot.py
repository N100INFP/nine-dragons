"""무지개 타일의 NPC.

solve는 바닥의 타일을 모두 쓰면서 손의 타일을 가장 많이 내는 짜임을 찾는다. 숫자 1부터 13까지
차례로 훑으며, 색마다 이어지고 있는 줄(최대 두 개)의 길이만 기억한다. 길이는 3이면 충분하다.
"""
from time import perf_counter

from ._rummikub_sets import arrange, color, loose_joker, number

CLOSED = (0, 3)
JOKER = (4, 0)


def extend(a, b, r):
    """길이 a <= b인 두 줄에 타일 r개를 이었을 때의 길이들. 안 되면 None."""
    if r == 2:
        a, b = min(a + 1, 3), min(b + 1, 3)
        return (a, b) if a <= b else (b, a)
    if r == 0:
        return (0, 0) if a in CLOSED and b in CLOSED else None
    if a in CLOSED:
        return 0, min(b + 1, 3)
    return (0, a + 1) if b == 3 else None


PAIRS = [(a, b) for b in range(4) for a in range(b + 1)]
# NEXT[상태][이은 수] = (다음 상태, 꼭 더 이어야 하는 줄의 수)
NEXT = {
    p: [(q, sum(x in (1, 2) for x in q)) if q else None for q in (extend(*p, r) for r in range(3))]
    for p in PAIRS
}


def solve(table, hand, tile=1.0, joker=1.0, points=False):
    """(점수, 묶음들). table과 hand는 타일 번호의 목록. points면 숫자의 합을 가장 크게 한다."""
    must = [[0] * 15 for _ in range(4)]
    may = [[0] * 15 for _ in range(4)]
    for tiles, box in ((table, must), (hand, may)):
        for t in tiles:
            if t < 104:
                box[color(t)][number(t)] += 1
    need = sum(t >= 104 for t in table)
    jokers = need + sum(t >= 104 for t in hand)
    # (색 0~3의 줄, 쓴 조커) -> (점수, 지나온 길)
    states = {((0, 0),) * 4 + (0,): (0.0, None)}
    for n in range(1, 14):
        # (줄들, 쓴 조커, 같은 숫자 묶음에 쓸 타일 수, 같은 색이 둘인지)
        layer = {(k[:4], k[4], 0, False): v for k, v in states.items()}
        gain = n if points else tile + n * 0.01
        for c in range(4):
            low, high, ahead = must[c][n], must[c][n] + may[c][n], must[c][n + 1] + may[c][n + 1]
            following = {}
            for (lines, used, group, twin), (score, path) in layer.items():
                moves = NEXT[lines[c]]
                for run in range(3):
                    if moves[run] is None:
                        continue
                    line, open_ = moves[run]
                    head = (*lines[:c], line, *lines[c + 1:])
                    for real in range(max(0, run - jokers + used), min(run, high) + 1):
                        spent = used + run - real
                        if open_ > ahead + jokers - spent or (n == 13 and open_):
                            continue
                        for g in range(max(0, low - real), high - real + 1):
                            key = (head, spent, group + g, twin or g == 2)
                            value = score + gain * (real + g - low) + (n * (run - real) if points else 0)
                            if key not in following or following[key][0] < value:
                                following[key] = value, (path, n, c, real, run - real, g)
            layer = following
        states = {}
        for (lines, used, group, twin), (score, path) in layer.items():
            for extra in range(jokers - used + 1):
                size = group + extra
                if size == 0 or size in (3, 4) and not twin or 6 <= size <= 8:
                    key = (*lines, used + extra)
                    value = score + (n * extra if points else 0)
                    if key not in states or states[key][0] < value:
                        states[key] = value, (path, n, 4, 0, extra, 0)
    best = None
    for key, (score, path) in states.items():
        if key[4] < need:
            continue
        if not points:
            score += joker * (key[4] - need)
        if best is None or score > best[0]:
            best = score, path
    return best and (best[0], build(best[1], table, hand))


def build(path, table, hand):
    """지나온 길을 타일 번호의 묶음들로 되돌린다."""
    steps = []
    while path:
        steps.append(path[1:])
        path = path[0]
    stock = {}
    for t in [*hand, *table]:  # 뒤에서부터 꺼내므로 바닥의 타일이 먼저 쓰인다
        stock.setdefault(JOKER if t >= 104 else (color(t), number(t)), []).append(t)
    sets, lines, group = [], [[[], []] for _ in range(4)], []
    for n, c, real, extra, g in reversed(steps):
        if c == 4:
            group += [stock[JOKER].pop() for _ in range(extra)]
            if group:
                sets += deal(group)
            group = []
            continue
        tiles = [stock[c, n].pop() for _ in range(real)] + [stock[JOKER].pop() for _ in range(extra)]
        group += [stock[c, n].pop() for _ in range(g)]
        a, b = sorted(lines[c], key=lambda x: min(len(x), 3))
        if len(tiles) == 1:
            a, b = (a, b) if len(a) in (0, 1, 2) and len(b) >= 3 and a else (b, a)
            # a를 잇고 b는 닫는다
            sets += [b] if b else []
            lines[c] = [a + tiles, []]
        elif tiles:
            lines[c] = [a + tiles[:1], b + tiles[1:]]
        else:
            sets += [x for x in (a, b) if x]
            lines[c] = [[], []]
    return sets + [x for pair in lines for x in pair if x]


def deal(tiles):
    """같은 숫자의 타일을 한 묶음 또는 두 묶음으로 나눈다."""
    if len(tiles) <= 4:
        return [tiles]
    two = ([], [])
    real = sorted((t for t in tiles if t < 104), key=lambda t: -sum(color(t) == color(x) for x in tiles if x < 104))
    for t in real + [t for t in tiles if t >= 104]:
        small, big = sorted(two, key=len)
        (big if t < 104 and any(x < 104 and color(x) == color(t) for x in small) else small).append(t)
    return list(two)


def attach(table, hand):
    """바닥은 그대로 두고 손의 타일을 하나씩 붙인다. (바닥, 남은 손)"""
    table, hand = [list(s) for s in table], sorted((t for t in hand if t < 104), key=number, reverse=True)
    again = True
    while again:
        again = False
        for t in hand[:]:
            for s in table:
                if arrange([*s, t]):
                    s.append(t)
                    hand.remove(t)
                    again = True
                    break
    return table, hand


def tidy(old, new):
    """달라지지 않은 묶음은 있던 자리에 두어, 보는 사람이 바뀐 곳을 알아보기 쉽게 한다."""
    left, result = [list(s) for s in new], []
    for s in old:
        best = max(left, key=lambda x: len(set(x) & set(s)), default=None)
        if best is not None and set(best) & set(s):
            left.remove(best)
            result.append(best)
    return result + left


def opening(hand):
    found = solve([], hand, points=True)
    return found[1] if found and sum(arrange(s)[1] for s in found[1]) >= 30 else []


def plain(table, hand, joker):
    """바닥을 다시 짜지 않고 낼 수 있는 만큼."""
    own = solve([], hand, joker=joker)[1]
    used = {t for s in own for t in s}
    return attach([*table, *own], [t for t in hand if t not in used])[0]


def rebuild(table, hand, joker, limit=0.03):
    """바닥까지 다시 짜서 가장 많이 내기. 같은 만큼 낼 수 있으면 바닥을 덜 건드린다."""
    clock = perf_counter()
    for fixed in ([], [s for s in table if max(s) >= 104]):  # 조커를 함부로 빼게 되면 조커가 든 묶음은 그대로 둔다
        free = [s for s in table if s not in fixed]
        best = solve([t for s in free for t in s], hand, joker=joker)
        if best is None:
            continue
        for s in free[:]:
            if perf_counter() - clock > limit:
                break
            rest = [x for x in free if x is not s]
            found = solve([t for x in rest for t in x], hand, joker=joker)
            if found and found[0] >= best[0] - 1e-9 and not loose_joker(table, [*fixed, s, *found[1]]):
                best, free = found, rest
                fixed = [*fixed, s]
        result = tidy(table, [*fixed, *best[1]])
        if all(map(arrange, result)) and not loose_joker(table, result):
            return result
    return table


def choose(game, seat, level, rng):
    hand, table = game.hands[seat], game.table
    draw = {"type": "draw"}
    # 1단계는 낼 수 있는 타일을 자주, 2단계는 아주 가끔 못 알아본다
    seen = [t for t in hand if rng.random() > {1: 0.35, 2: 0.05}.get(level, 0)]
    if not game.opened[seat]:
        own = opening(seen)
        return {"type": "play", "table": [*table, *own]} if own else draw
    foe = min(len(h) for s, h in enumerate(game.hands) if s != seat)
    # 조커는 아껴 두었다가 손을 비울 때 쓴다. 누가 곧 끝낼 것 같으면 그냥 쓴다
    joker = 0.5 if level < 4 or foe <= 3 else -2.2
    if level == 1:
        own = solve([], seen)[1]
        new = [*table, *own] if own else attach(table, rng.sample(seen, min(4, len(seen))))[0]
    elif level == 2:
        new = plain(table, seen, joker)
    else:
        # 3, 4단계는 차례마다 몇 묶음만 눈여겨보고 다시 짠다
        part = table if level == 5 else rng.sample(table, min({3: 2, 4: 6}[level], len(table)))
        rest = [s for s in table if not any(s is p for p in part)]
        new = plain(table, hand, joker)
        options = [new]
        if any(t >= 104 for t in hand):
            options.append([*rest, *rebuild(part, hand, 1.0)])
        options.append([*rest, *rebuild(part, hand, joker)])
        mine = set(hand)

        def value(t):
            played = [x for s in t for x in s if x in mine]
            if len(played) == len(hand):
                return 1000
            return sum(joker if x >= 104 else 1 + number(x) * 0.01 for x in played)
        # 바닥을 다시 짠 뒤에도 붙일 수 있는 것을 마저 붙인다
        options += [attach(t, [x for x in hand if not any(x in s for s in t)])[0] for t in options[1:]]
        new = tidy(table, max(options, key=value))
    if sum(map(len, new)) == sum(map(len, table)):
        return draw
    return {"type": "play", "table": new}
