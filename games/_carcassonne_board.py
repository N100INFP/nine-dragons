"""고을 잇기의 타일과 지도. 규칙(점수, 차례)과 NPC가 함께 쓴다.

변은 0북 1동 2남 3서. 들판은 변마다 두 칸(북쪽 변의 왼쪽이 0, 시계 방향으로 7까지)으로 본다.
타일 구성과 장수는 원작 기본판과 같다.
"""
from collections import Counter

SIDES = ((0, -1), (1, 0), (0, 1), (-1, 0))
AROUND = [(dx, dy) for dx in (-1, 0, 1) for dy in (-1, 0, 1) if dx or dy]
CITY, ROAD, TEMPLE, FIELD = "city", "road", "temple", "field"

# id: (장수, 성, 길, 덧붙임, 들판 일꾼이 서는 곳)
#   장수가 0인 것은 원작에 없는 타일. 맡겨 둔 예전 판이 이어지도록 모양만 남겨 둔다
#   덧붙임 T 암자, F 깃발 성, J 길이 모이는 장터, G 길이 성문에서 끝남
KINDS = {
    "am": (4, (), (), "T", ((50, 88),)),
    "amr": (2, (), ((2,),), "T", ((18, 84),)),
    "c4": (1, ((0, 1, 2, 3),), (), "F", ()),
    "c3": (3, ((0, 1, 3),), (), "", ((50, 87),)),
    "c3f": (1, ((0, 1, 3),), (), "F", ((50, 87),)),
    "c3g": (1, ((0, 1, 3),), ((2,),), "G", ((74, 91), (26, 91))),
    "c3gf": (2, ((0, 1, 3),), ((2,),), "GF", ((74, 91), (26, 91))),
    "c2": (3, ((0, 3),), (), "", ((72, 72),)),
    "c2f": (2, ((0, 3),), (), "F", ((72, 72),)),
    "c2r": (3, ((0, 3),), ((1, 2),), "", ((82, 30), (86, 86))),
    "c2rf": (2, ((0, 3),), ((1, 2),), "F", ((82, 30), (86, 86))),
    "cb": (1, ((1, 3),), (), "", ((50, 9), (50, 91))),
    "cbf": (2, ((1, 3),), (), "F", ((50, 9), (50, 91))),
    "cc": (2, ((0,), (3,)), (), "", ((66, 66),)),
    "cs": (3, ((0,), (2,)), (), "", ((50, 50),)),
    "ccr": (0, ((0,), (3,)), ((1, 2),), "", ((40, 40), (86, 86))),
    "c1": (5, ((0,),), (), "", ((50, 66),)),
    "c1a": (3, ((0,),), ((1, 2),), "", ((24, 60), (86, 86))),
    "c1b": (3, ((0,),), ((2, 3),), "", ((76, 60), (14, 86))),
    "c1s": (4, ((0,),), ((1, 3),), "", ((84, 32), (50, 82))),
    "c1j": (3, ((0,),), ((1,), (2,), (3,)), "J", ((84, 32), (82, 82), (18, 82))),
    "c1g": (0, ((0,),), ((2,),), "G", ((78, 60), (22, 60))),
    "rs": (8, (), ((0, 2),), "", ((80, 50), (20, 50))),
    "rc": (9, (), ((2, 3),), "", ((68, 32), (14, 86))),
    "r3": (4, (), ((1,), (2,), (3,)), "J", ((50, 16), (82, 82), (18, 82))),
    "r4": (1, (), ((0,), (1,), (2,), (3,)), "J", ((82, 18), (82, 82), (18, 82), (18, 18))),
}
START = "c1s"
FULL = Counter({t: k[0] for t, k in KINDS.items()})
SEGS = 16  # 타일 번호 * SEGS + 조각 번호가 조각의 이름


def _regions(cities, roads, extra):
    """길과 성이 가르고 남은 들판. 모퉁이(변 i와 i+1 사이)를 잇는 방식으로 구한다."""
    if "J" in extra:
        walls = [*cities, tuple(sorted(e for r in roads for e in r))]
    elif "G" in extra:
        walls = [tuple(sorted(e for w in (*cities, *roads) for e in w))]
    else:
        walls = [*cities, *roads]
    corner = [0, 1, 2, 3]

    def join(a, b):
        a, b = corner[a % 4], corner[b % 4]
        corner[:] = [a if c == b else c for c in corner]

    used = {e for w in walls for e in w}
    for e in range(4):
        if e not in used:
            join(e - 1, e)
    for w in walls:
        for i, e in enumerate(w):
            join(e, w[(i + 1) % len(w)] - 1)
    town = {e: i for i, c in enumerate(cities) for e in c}
    found = {}
    for c in range(4):
        halves, near = found.setdefault(corner[c], (set(), set()))
        for side, half in ((c, 2 * c + 1), ((c + 1) % 4, (2 * c + 2) % 8)):
            if side in town:
                near.add(town[side])
            else:
                halves.add(half)
    return [(tuple(sorted(h)), tuple(sorted(n))) for h, n in found.values() if h]


class Tile:
    """한 방향으로 돌려 놓은 타일. segs는 (종류, 변들, 들판 칸들, 맞닿은 성 조각들)."""

    def __init__(self, kind, rot):
        _, cities, roads, extra, _ = KINDS[kind]
        self.temple = "T" in extra
        self.flag = 1 if "F" in extra else 0
        turn = lambda edges, by, m: tuple((e + by) % m for e in edges)
        self.segs = [(CITY, turn(c, rot, 4), (), ()) for c in cities]
        self.segs += [(ROAD, turn(r, rot, 4), (), ()) for r in roads]
        if self.temple:
            self.segs.append((TEMPLE, (), (), ()))
        self.segs += [(FIELD, (), turn(h, 2 * rot, 8), n) for h, n in _regions(cities, roads, extra)]
        self.edge, self.half, self.sides = {}, {}, ["f"] * 4
        for k, (what, edges, halves, _) in enumerate(self.segs):
            for e in edges:
                self.edge[e] = k
                self.sides[e] = what[0]
            for h in halves:
                self.half[h] = k
        self.sides = "".join(self.sides)


TILES = {t: [Tile(t, r) for r in range(4)] for t in KINDS}
# 모양이 같은 회전은 한 번만 센다 (암자, 네 갈래 길 등)
TURNS = {t: [r for r in range(4) if (TILES[t][r].sides) not in [TILES[t][q].sides for q in range(r)]]
         for t in KINDS}


def catalog():
    """화면이 그릴 때 쓰는 타일 정보. 방향은 돌리기 전 기준."""
    out = {}
    for t, (_, cities, roads, extra, spots) in KINDS.items():
        out[t] = {"cities": cities, "roads": roads, "extra": extra, "fields": spots,
                  "segs": [s[0] for s in TILES[t][0].segs]}
    return out


class Feature:
    """이어진 성, 길, 들판, 암자 하나. 바꾸지 않고 늘 새로 만들어 지도 복사를 싸게 한다."""
    __slots__ = ("what", "cells", "open", "flags", "men", "near")

    def __init__(self, what, cells, open, flags, men, near):
        self.what, self.cells, self.open = what, cells, open
        self.flags, self.men, self.near = flags, men, near

    def __deepcopy__(self, memo):
        return self

    @property
    def owners(self):
        """일꾼이 가장 많은 자리들."""
        count = Counter(seat for seat, _ in self.men)
        top = max(count.values(), default=0)
        return sorted(s for s, n in count.items() if n == top)


class Board:
    def __init__(self):
        self.cells = {}  # (x, y) -> (타일, 방향, 번호)
        self.where = []  # 번호 -> (x, y)
        self.parent = {}  # 합쳐진 조각 -> 합친 조각
        self.feats = {}  # 대표 조각 -> Feature
        self.frontier = set()  # 놓인 타일에 붙은 빈칸

    def copy(self):
        b = Board.__new__(Board)
        b.cells, b.where = dict(self.cells), list(self.where)
        b.parent, b.feats, b.frontier = dict(self.parent), dict(self.feats), set(self.frontier)
        return b

    def __deepcopy__(self, memo):
        return self.copy()

    def find(self, seg):
        while seg in self.parent:
            seg = self.parent[seg]
        return seg

    def need(self, x, y):
        """빈칸 (x, y)의 네 변에 와야 하는 모양. 아무거나 되면 '.'"""
        out = ""
        for side, (dx, dy) in enumerate(SIDES):
            cell = self.cells.get((x + dx, y + dy))
            out += TILES[cell[0]][cell[1]].sides[(side + 2) % 4] if cell else "."
        return out

    def places(self, kind):
        """놓을 수 있는 (x, y, 방향)."""
        out = []
        for x, y in sorted(self.frontier):
            need = self.need(x, y)
            out += [(x, y, r) for r in TURNS[kind] if fits(TILES[kind][r].sides, need)]
        return out

    def place(self, kind, x, y, rot):
        """타일을 놓고 번호를 돌려준다. 맞는 자리인지는 부르는 쪽이 확인한다."""
        n, tile = len(self.where), TILES[kind][rot]
        self.cells[x, y] = (kind, rot, n)
        self.where.append((x, y))
        self.frontier.discard((x, y))
        sides = []
        for dx, dy in SIDES:
            spot = (x + dx, y + dy)
            cell = self.cells.get(spot)
            if cell is None:
                self.frontier.add(spot)
            sides.append((spot, cell))
        for k, (what, edges, halves, near) in enumerate(tile.segs):
            me = n * SEGS + k
            touching, open = [], []
            for e in edges:
                spot, cell = sides[e]
                if cell is None:
                    open.append(spot)
                else:
                    other = TILES[cell[0]][cell[1]]
                    touching.append(cell[2] * SEGS + other.edge[(e + 2) % 4])
            for h in halves:
                cell = sides[h // 2][1]
                if cell is not None:
                    other = TILES[cell[0]][cell[1]]
                    touching.append(cell[2] * SEGS + other.half[(h // 2 * 2 + 4) % 8 + 1 - h % 2])
            cells, men, joined = {(x, y)}, [], {n * SEGS + c for c in near}
            flags = tile.flag if what == CITY else 0
            for root in {self.find(t) for t in touching}:
                f = self.feats.pop(root)
                self.parent[root] = me
                cells |= f.cells
                open += [c for c in f.open if c != (x, y)]
                flags += f.flags
                men += f.men
                joined |= f.near
            self.feats[me] = Feature(what, frozenset(cells), tuple(open), flags, tuple(sorted(men)),
                                     frozenset(joined))
        return n

    def spots(self, n):
        """방금 놓은 타일에서 일꾼을 세울 수 있는 조각 번호들."""
        kind, rot, _ = self.cells[self.where[n]]
        return [k for k in range(len(TILES[kind][rot].segs))
                if not self.feats[self.find(n * SEGS + k)].men]

    def _men(self, root, men):
        f = self.feats[root]
        self.feats[root] = Feature(f.what, f.cells, f.open, f.flags, men, f.near)

    def stand(self, seat, n, k):
        root = self.find(n * SEGS + k)
        self._men(root, (*self.feats[root].men, (seat, n * SEGS + k)))

    def lift(self, root):
        self._men(root, ())

    def around(self, x, y):
        """암자 둘레까지 놓인 타일 수 (자기 포함, 9면 완성)."""
        return 1 + sum((x + dx, y + dy) in self.cells for dx, dy in AROUND)

    def closed_by(self, n):
        """타일 n을 놓아 완성된 것들의 대표 조각."""
        x, y = self.where[n]
        tile = TILES[self.cells[x, y][0]][self.cells[x, y][1]]
        out = []
        for k, seg in enumerate(tile.segs):
            root = self.find(n * SEGS + k)
            if seg[0] in (CITY, ROAD) and not self.feats[root].open and root not in out:
                out.append(root)
        for dx, dy in [(0, 0), *AROUND]:
            cell = self.cells.get((x + dx, y + dy))
            if cell and TILES[cell[0]][0].temple and self.around(x + dx, y + dy) == 9:
                tile = TILES[cell[0]][cell[1]]
                out.append(cell[2] * SEGS + next(k for k, s in enumerate(tile.segs) if s[0] == TEMPLE))
        return out

    def finished_near(self, f):
        """들판에 맞닿은 완성된 성의 대표 조각들."""
        return {r for r in map(self.find, f.near) if not self.feats[r].open}

    def worth(self, f, done):
        """점수. done이면 완성된 값, 아니면 놀이가 끝났을 때의 값."""
        if f.what == ROAD:
            return len(f.cells)
        if f.what == CITY:
            return (len(f.cells) + f.flags) * (2 if done else 1)
        if f.what == TEMPLE:
            return self.around(*next(iter(f.cells)))
        return 3 * len(self.finished_near(f))


def fits(sides, need):
    return all(b == "." or a == b for a, b in zip(sides, need))
