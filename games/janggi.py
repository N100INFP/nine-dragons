"""장기 규칙. 점은 0(왼쪽 위)부터 89까지 가로 9, 세로 10. 초가 아래, 진영 0이고 먼저 둔다.

말: K 궁, A 사, R 차, C 포, H 마, E 상, P 졸(병)
"""
from ._duel import Duel, first_option, owner
from .base import Illegal

W, H = 9, 10
LAYOUTS = ["HEEH", "EHHE", "HEHE", "EHEH"]  # 자기 쪽에서 볼 때 왼쪽부터
VALUE = {"R": 13, "C": 7, "H": 5, "E": 3, "A": 3, "P": 2, "K": 0}
BONUS = 1.5  # 나중에 두는 한의 덤
MAX_PLY = 200
ORTHO = [(-1, 0), (1, 0), (0, -1), (0, 1)]


def at(r, c):
    return r * W + c if 0 <= r < H and 0 <= c < W else None


# 궁성 안의 대각선 네 줄
DIAGONALS = []
for top in (0, 7):
    DIAGONALS += [[at(top + i, 3 + i) for i in range(3)], [at(top + i, 5 - i) for i in range(3)]]

LINES = []  # 점마다: 차가 미끄러질 수 있는 줄들
STEPS = []  # 궁과 사가 궁성 안에서 갈 수 있는 점
SOLDIER = [[], []]
HORSE, ELEPHANT = [], []  # (막는 점들, 도착점)
for s in range(W * H):
    r, c = divmod(s, W)
    lines = []
    for dr, dc in ORTHO:
        line = []
        while at(r + dr * (len(line) + 1), c + dc * (len(line) + 1)) is not None:
            line.append(at(r + dr * (len(line) + 1), c + dc * (len(line) + 1)))
        lines.append(line)
    for d in DIAGONALS:
        if s in d:
            i = d.index(s)
            lines += [d[i + 1:], d[:i][::-1]]
    LINES.append([x for x in lines if x])
    near = {x[0] for x in LINES[s]}
    palace = 3 <= c <= 5 and (r <= 2 or r >= 7)
    STEPS.append([t for t in near if palace and 3 <= t % W <= 5 and (t // W <= 2 or t // W >= 7) and abs(t // W - r) <= 1])
    for side in (0, 1):
        ahead = -1 if side == 0 else 1
        SOLDIER[side].append([t for t in near if t // W - r in (0, ahead)])
    horse, elephant = [], []
    for dr, dc in ORTHO:
        for turn in (-1, 1):
            er, ec = (dr, turn) if dr else (turn, dc)  # 바깥으로 꺾이는 대각선
            legs = [at(r + dr, c + dc), at(r + dr + er, c + dc + ec), at(r + dr + 2 * er, c + dc + 2 * ec)]
            if legs[1] is not None:
                horse.append((legs[:1], legs[1]))
            if legs[2] is not None:
                elephant.append((legs[:2], legs[2]))
    HORSE.append(horse)
    ELEPHANT.append(elephant)


def targets(b, s):
    """s에 있는 말이 갈 수 있는 점. 장군은 따지지 않는다."""
    p, side = b[s], owner(b[s])
    kind = p.upper()
    if kind in "KA":
        found = STEPS[s]
    elif kind == "P":
        found = SOLDIER[side][s]
    elif kind in "HE":
        found = [t for legs, t in (HORSE if kind == "H" else ELEPHANT)[s] if all(b[x] == "." for x in legs)]
    elif kind == "R":
        found = []
        for line in LINES[s]:
            for t in line:
                found.append(t)
                if b[t] != ".":
                    break
    else:  # 포: 포가 아닌 말 하나를 넘고, 포는 잡지 못한다
        found = []
        for line in LINES[s]:
            over = False
            for t in line:
                if over:
                    if b[t] not in "Cc":
                        found.append(t)
                    if b[t] != ".":
                        break
                elif b[t] != ".":
                    if b[t] in "Cc":
                        break
                    over = True
    return [t for t in found if owner(b[t]) != side]


def attacked(b, s, by):
    return any(owner(p) == by and s in targets(b, a) for a, p in enumerate(b))


def threatened(b, king):
    """궁이 잡힐 처지인가. 궁에서 거꾸로 살펴 attacked보다 빠르다."""
    side = owner(b[king])

    def foe(t, kind):
        return b[t] == (kind if side == 1 else kind.lower())
    for line in LINES[king]:
        over = False
        for t in line:
            if b[t] == ".":
                continue
            if over:
                if foe(t, "C"):
                    return True
                break
            if foe(t, "R"):
                return True
            if b[t] in "Cc":
                break
            over = True
    if any(foe(t, "P") for t in SOLDIER[side][king]) or any(foe(t, "K") or foe(t, "A") for t in STEPS[king]):
        return True
    r, c = divmod(king, W)
    for kind, table, reach in (("H", HORSE, 2), ("E", ELEPHANT, 3)):
        for _, a in table[king]:
            if foe(a, kind) and any(t == king and all(b[x] == "." for x in legs) for legs, t in table[a]):
                return True
    return False


def facing(b):
    """빅장: 두 궁이 같은 줄에서 사이에 아무것도 없이 마주 본다."""
    x, y = sorted((b.index("K"), b.index("k")))
    return x % W == y % W and all(b[t] == "." for t in range(x + W, y, W))


def points(b):
    score = [0, BONUS]
    for p in b:
        if p != ".":
            score[owner(p)] += VALUE[p.upper()]
    return score


def initial(layouts):
    """상차림이 정해진 쪽만 마와 상을 놓은 첫 판. layouts는 [초, 한]."""
    rows = [["."] * W for _ in range(H)]
    for side, layout in enumerate(layouts):
        back = "R" + "??A.A??" + "R"
        if layout:
            back = "R" + layout[:2] + "A.A" + layout[2:] + "R"
        put = (lambda r, c, p: rows[9 - r].__setitem__(c, p)) if side == 0 else (lambda r, c, p: rows[r].__setitem__(8 - c, p.lower()))
        for c, p in enumerate(back):
            put(0, c, "." if p == "?" else p)
        put(1, 4, "K")
        for c in (1, 7):
            put(2, c, "C")
        for c in range(0, 9, 2):
            put(3, c, "P")
    return "".join("".join(r) for r in rows)


class Game(Duel):
    title = "장기"
    based_on = "장기"
    summary = "초와 한이 겨뤄요. 장군! 멍군!"
    category, minutes = "classic", 30
    options = [
        first_option("초(먼저)"),
        {"id": "bikjang", "label": "빅장", "type": "choice", "default": "draw", "choices": [
            {"value": "draw", "label": "비김"},
            {"value": "score", "label": "점수로 판정"},
            {"value": "off", "label": "없음"},
        ]},
    ]

    def begin(self):
        self.layouts = [None, None]
        self.side = 1  # 한이 먼저 상차림을 고른다
        self.seen = []
        self.board = initial(self.layouts)
        self.moves = {}
        self.check = None

    @property
    def arranging(self):
        return None in self.layouts

    def snapshot(self):
        return self.board, self.side

    def restore(self, state):
        self.board, self.side = state
        self.seen = self.seen[: len(self.past) + 1]
        self.refresh()

    def refresh(self):
        """둘 수 있는 수와 장군 여부를 다시 계산한다."""
        b, side = self.board, self.side
        king = "K" if side == 0 else "k"
        k = b.index(king)
        self.check = k if threatened(b, k) else None
        often = {x for x in self.seen if self.seen.count(x) >= 2}
        self.moves = {}
        for a, p in enumerate(b):
            if owner(p) != side:
                continue
            for z in targets(b, a):
                n = list(b)
                n[z], n[a] = p, "."
                if threatened(n, z if a == k else k):
                    continue
                # 같은 모양을 세 번째로 만드는 수는 막는다. 장군을 피하는 쪽은 괜찮다
                if self.check is None and often and f"{''.join(n)}{1 - side}" in often:
                    continue
                self.moves.setdefault(a, []).append(z)

    def special(self, seat, action):
        kind = action.get("type")
        if self.arranging:
            if kind != "layout" or action.get("layout") not in LAYOUTS:
                raise Illegal("상차림을 먼저 골라 주세요.")
            self.layouts[self.side] = action["layout"]
            self.board = initial(self.layouts)
            self.side = 1 - self.side
            if not self.arranging:
                self.side = 0
                self.seen = [f"{self.board}0"]
                self.refresh()
            return True
        if kind == "pass":
            if self.check is not None:
                raise Illegal("장군을 받았을 때는 쉴 수 없어요.")
            rested = self.last is not None and self.last["kind"] == "pass"
            self.record({"kind": "pass", "side": self.side})
            self.after(self.board, rested)
            return True
        if kind != "move":
            return False
        a, z = action.get("from"), action.get("to")
        if type(a) is not int or type(z) is not int or z not in self.moves.get(a, ()):
            raise Illegal("그곳으로는 갈 수 없어요.")
        b = self.board
        self.record({
            "kind": "move", "from": a, "to": z, "piece": b[a], "side": self.side,
            "taken": z if b[z] != "." else None, "captured": b[z] if b[z] != "." else None,
            "power": self.power(action), "escaped": self.check is not None,
        })
        n = list(b)
        n[z], n[a] = n[a], "."
        self.after("".join(n), False)
        return True

    def after(self, board, both_rested):
        side, stood = self.side, facing(self.board)
        self.board, self.side = board, 1 - side
        self.seen.append(f"{board}{self.side}")
        self.refresh()
        rule = self.options["bikjang"]
        if self.check is not None and not self.moves:
            self.finish(side, "mate")
        elif rule != "off" and stood and facing(board):
            self.finish(None, "bikjang") if rule == "draw" else self.by_score("bikjang")
        elif both_rested:
            self.by_score("rest")
        elif len(self.past) >= MAX_PLY:
            self.by_score("long")

    def checked(self):
        return self.check

    def by_score(self, reason):
        cho, han = points(self.board)
        self.finish(0 if cho > han else 1, reason)

    def board_view(self, seat):
        ready = not self.arranging
        mine = seat is not None and seat == self.turn
        return {
            "board": self.board,
            "to_move": self.side,
            "layouts": self.layouts,
            "arranging": not ready,
            "moves": self.moves if mine and ready else {},
            "can_pass": mine and ready and self.check is None,
            "check": self.check,
            "bikjang": ready and self.options["bikjang"] != "off" and facing(self.board),
            "bikjang_rule": self.options["bikjang"],
            "points": points(self.board),
            "max_ply": MAX_PLY,
            "seen": [x for x in set(self.seen) if self.seen.count(x) >= 2],
        }
