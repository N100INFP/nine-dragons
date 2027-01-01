"""어울숲의 개인판, 무늬, 풍경 점수. 상태가 없는 순수 계산만 둔다.

한 칸의 토큰은 아래부터 위로 읽는 글자열이다. 예) "TTL"은 줄기 둘 위에 잎.
W 물, F 꽃밭, R 바위, T 줄기, L 잎, H 벽돌
"""
from functools import lru_cache

TOKENS = {"W": 23, "R": 23, "T": 21, "L": 19, "F": 19, "H": 15}
# 보통 규칙으로 쌓을 수 있는 모든 모양 → 풍경 이름. 숫자는 높이
SHAPES = {"W": "W", "F": "F", "R": "R1", "RR": "R2", "RRR": "R3", "T": "T1", "TT": "T2",
          "L": "L1", "TL": "L2", "TTL": "L3", "H": "H1", "TH": "H", "RH": "H", "HH": "H"}
DIRS = ((1, 0), (0, 1), (-1, 1), (-1, 0), (0, -1), (1, -1))  # 60도씩 돈다
RIVER = (0, 0, 2, 5, 8, 11, 15)
ROCK = {"R1": 1, "R2": 3, "R3": 7}
TREE = {"L1": 1, "L2": 3, "L3": 7}
WET_TREE = {"L1": 2, "L2": 4, "L3": 9}


def scene(stack):
    """점수를 셀 때의 풍경. 맨 위 색과 높이로 정하므로, 짓다 만 샘터도 모양이 맞으면 센다."""
    if not stack:
        return None
    top, high = stack[-1], len(stack)
    if top in "WF":
        return top if high == 1 else None
    if top in "RL":
        return f"{top}{min(high, 3)}"
    return "H" if top == "H" and high > 1 else None


class Land:
    """개인판 하나의 모양. columns는 세로줄마다 (시작 줄, 칸 수), 홀수 세로줄은 반 칸 내려간다."""

    def __init__(self, columns, hole=None, wet=None):
        cells = [(c, r) for c, (top, n) in enumerate(columns) for r in range(top, top + n) if (c, r) != hole]
        self.pos = [(c, 2 * r + c % 2) for c, r in cells]  # 화면용: 세로줄 번호, 세로 위치의 두 배
        self.cells = [(c, r - c // 2) for c, r in cells]  # 이웃 계산용 좌표
        self.index = {c: i for i, c in enumerate(self.cells)}
        self.near = [tuple(self.index[q + a, r + b] for a, b in DIRS if (q + a, r + b) in self.index)
                     for q, r in self.cells]
        self.wet = frozenset(range(len(cells)) if wet is None else map(cells.index, wet))


LANDS = {
    "river": Land([(0, 5), (0, 4)] * 2 + [(0, 5)]),
    "isle": Land([(0, 4), (0, 3)] * 3 + [(0, 4)]),
    "clearing": Land([(2, 3), (1, 4), (1, 4), (0, 5), (1, 4), (1, 4), (2, 3)], hole=(3, 2)),
    "dry": Land([(1, 2), (0, 3), (1, 3), (0, 4), (1, 3), (0, 4), (0, 4), (0, 2)],
                wet=((0, 1), (0, 2), (1, 0), (1, 2), (6, 0), (7, 0), (7, 1))),
}


def path(text):
    """"01" 같은 방향 숫자를 (q, r) 위치로."""
    q = r = 0
    for d in text:
        q, r = q + DIRS[int(d)][0], r + DIRS[int(d)][1]
    return q, r


@lru_cache(maxsize=None)
def spots(board, pattern):
    """무늬를 판에 놓을 수 있는 모든 방법(돌리기와 뒤집기). 각각 ((칸, 풍경), ...)이고 첫 칸이 동물 자리."""
    index, found = LANDS[board].index, {}
    shapes = [[(path(where), kind) for where, kind in pattern]]
    shapes.append([((r, q), kind) for (q, r), kind in shapes[0]])
    for shape in shapes:
        for _ in range(6):
            shape = [((-r, q + r), kind) for (q, r), kind in shape]
            for a, b in LANDS[board].cells:
                cells = [(index.get((a + q, b + r)), kind) for (q, r), kind in shape]
                if all(c is not None for c, _ in cells):
                    found[cells[0], frozenset(cells)] = tuple(cells)
    return tuple(found.values())


def groups(land, cells):
    left, result = set(cells), []
    while left:
        todo = [left.pop()]
        group = list(todo)
        while todo:
            for n in land.near[todo.pop()]:
                if n in left:
                    left.remove(n)
                    todo.append(n)
                    group.append(n)
        result.append(group)
    return result


def river(land, water):
    """가장 긴 물길의 칸들: 두 물 칸을 잇는 가장 짧은 길 가운데 제일 긴 것."""
    water, best = set(water), []
    for start in water:
        came, line = {start: None}, [start]
        for c in line:
            for n in land.near[c]:
                if n in water and n not in came:
                    came[n] = c
                    line.append(n)
        end, way = line[-1], []
        while end is not None:
            way.append(end)
            end = came[end]
        if len(way) > len(best):
            best = way
    return best


def river_points(n):
    return RIVER[n] if n < 7 else 15 + 4 * (n - 6)


def landscape(board, stacks, towers=()):
    """풍경별 점수와 점수를 낸 칸들. {"tree": [점수, [칸, ...]], ...}"""
    land = LANDS[board]
    near = land.near
    kinds = [None if i in towers else scene(s) for i, s in enumerate(stacks)]
    tops = [s[-1:] for s in stacks]
    out = {k: [0, []] for k in ("tree", "rock", "field", "house", "water")}

    def add(what, points, cells):
        out[what][0] += points
        out[what][1] += cells

    dry = board == "dry"
    water = [i for i, k in enumerate(kinds) if k == "W"]
    if dry:
        wet = set(land.wet)
        for w in water:
            wet.update(near[w])
    fields = []
    for i, k in enumerate(kinds):
        if k is None:
            continue
        if k == "F":
            fields.append(i)
        elif k in TREE:
            if not dry:
                add("tree", TREE[k], [i])
            elif i in wet:
                add("tree", WET_TREE[k], [i])
        elif k in ROCK:
            if any(kinds[n] in ROCK for n in near[i]):
                add("rock", ROCK[k], [i])
        elif k == "H":
            colors = {tops[n] for n in near[i]} - {""}
            if board == "clearing":
                if len(colors) >= 4:
                    add("house", 8, [i])
            elif len(colors) >= 3:
                add("house", 5, [i])
    for group in groups(land, fields):
        if len(group) > 1 and (not dry or any(c in wet for c in group)):
            add("field", 6 if dry else 5, group)
    if board == "isle":
        out["water"] = [5 * len(groups(land, [i for i in range(len(kinds)) if kinds[i] != "W"])), water]
    else:
        way = river(land, water)
        out["water"] = [river_points(len(way)), way if len(way) > 1 else []]
    return out


def blessing(board, stacks, towers, effect):
    """놓은 정령이 끝날 때 주는 점수."""
    kinds = [None if i in towers else scene(s) for i, s in enumerate(stacks)]

    def sizes(kind):
        return [len(g) for g in groups(LANDS[board], [i for i, k in enumerate(kinds) if k == kind])]

    if effect == "vast":
        return sum(10 if n >= 3 else 2 for n in sizes("F"))
    if effect == "fields":
        return 5 * len(sizes("F"))
    if effect == "homes":
        return 4 * len(sizes("H"))
    if effect == "village":
        return 6 * sum(n >= 2 for n in sizes("H"))
    if effect == "lakes":
        return 7 * sum(n >= 2 for n in sizes("W"))
    if effect == "rain":
        return 2 * kinds.count("W")
    each = {"tall": {"L2": 4, "L3": 4}, "low": {"L1": 3, "L2": 3, "L3": 1},
            "peak": {"R2": 4, "R3": 4}, "pebble": {"R1": 3, "R2": 3, "R3": 1}}[effect]
    return sum(each.get(k, 0) for k in kinds)
