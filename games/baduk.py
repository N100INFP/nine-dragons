"""바둑 규칙. 한국식 계가(집 + 잡은 돌, 덤 6집 반)."""
from ._stones import BLACK_CHOICE, StoneGame, neighbors
from .base import Illegal


def group(board, size, i):
    """i와 이어진 돌 묶음과, 닿아 있는 빈 칸(활로)."""
    me, seen, edge, todo = board[i], {i}, set(), [i]
    while todo:
        for n in neighbors(size, todo.pop()):
            if board[n] == me:
                if n not in seen:
                    seen.add(n)
                    todo.append(n)
            elif board[n] == ".":
                edge.add(n)
    return seen, edge


def lift(board, cells):
    b = list(board)
    for c in cells:
        b[c] = "."
    return "".join(b)


def territory(board, size):
    """칸마다 "0"(흑집) "1"(백집) "."(집 아님). board는 죽은 돌을 들어낸 판."""
    out, seen = ["."] * len(board), set()
    for i, c in enumerate(board):
        if c != "." or i in seen:
            continue
        cells, touch, todo = {i}, set(), [i]
        while todo:
            for n in neighbors(size, todo.pop()):
                if board[n] != ".":
                    touch.add(board[n])
                elif n not in cells:
                    cells.add(n)
                    todo.append(n)
        seen |= cells
        if len(touch) == 1:
            owner = touch.pop()
            for c in cells:
                out[c] = owner
    return "".join(out)


def stars(size, count):
    """접바둑에서 흑이 미리 놓는 자리."""
    a = 2 if size == 9 else 3
    b, m = size - 1 - a, size // 2
    corners = [(b, a), (a, b), (b, b), (a, a)]
    sides = [(a, m), (b, m), (m, a), (m, b)]
    count = min(count, 5 if size == 9 else 9)
    points = corners[:min(count, 4)]
    if count >= 6:
        points += sides[:2]
    if count >= 8:
        points += sides[2:]
    if count >= 5 and count % 2:
        points.append((m, m))
    return [y * size + x for x, y in points]


class Game(StoneGame):
    title = "바둑"
    based_on = "바둑"
    summary = "돌로 땅을 둘러싸 더 넓은 집을 지어요."
    category, minutes = "classic", 40
    options = [
        {"id": "size", "label": "판 크기", "type": "choice", "default": 9, "choices": [
            {"value": 9, "label": "9줄 (짧게)"}, {"value": 13, "label": "13줄"}, {"value": 19, "label": "19줄 (정식)"},
        ]},
        {"id": "handicap", "label": "접바둑", "type": "choice", "default": 0, "choices": [
            {"value": 0, "label": "맞바둑"},
            *({"value": n, "label": f"흑이 {n}점 먼저" + (" (9줄은 5점)" if n > 5 else "")} for n in range(2, 10)),
        ]},
        BLACK_CHOICE,
    ]
    kept = StoneGame.kept + ("ko", "caps", "passes")

    actor = None  # 계가에서 마지막으로 죽은 돌을 고치거나 이어 두자고 한 자리

    def setup(self):
        self.begin(self.options.get("size", 9))
        stones = stars(self.size, self.options.get("handicap", 0)) if self.options.get("handicap") else []
        for i in stones:
            self.board = self.board[:i] + "0" + self.board[i + 1:]
        self.handicap = len(stones)
        self.komi = 0.5 if stones else 6.5
        self.to_move = 1 if stones else 0
        self.ko = None  # 패라서 이번에 둘 수 없는 자리
        self.caps = (0, 0)  # 색별로 잡은 돌
        self.passes = 0
        self.scoring = False
        self.dead = frozenset()
        self.agreed = [False, False]

    @property
    def turn(self):
        return None if self.scoring else super().turn

    def play(self, i):
        if i == self.ko:
            raise Illegal("패예요. 다른 곳에 한 번 둔 뒤에 따낼 수 있어요.")
        me, foe = str(self.to_move), str(1 - self.to_move)
        board = self.board[:i] + me + self.board[i + 1:]
        taken = set()
        for n in neighbors(self.size, i):
            if board[n] == foe and n not in taken:
                cells, edge = group(board, self.size, n)
                if not edge:
                    taken |= cells
        board = lift(board, taken)
        cells, edge = group(board, self.size, i)
        if not edge:
            raise Illegal("활로가 없어서 둘 수 없는 자리예요.")
        self.remember()
        self.board = board
        self.ko = next(iter(taken)) if len(taken) == 1 == len(cells) == len(edge) else None
        self.caps = tuple(c + len(taken) * (k == self.to_move) for k, c in enumerate(self.caps))
        self.last = i
        self.passes = 0
        self.advance()

    def advance(self):
        self.count += 1
        self.to_move = 1 - self.to_move
        if self.count >= 4 * len(self.board):  # 끝없이 되풀이되는 판을 막는다
            self.passes = 2
            self.start_scoring([])

    def start_scoring(self, dead):
        self.scoring = True
        self.agreed = [False, False]
        self.dead = frozenset()
        if isinstance(dead, list) and len(dead) <= len(self.board):
            for i in dead:
                if type(i) is int and 0 <= i < len(self.board) and self.board[i] != "." and i not in self.dead:
                    self.dead |= group(self.board, self.size, i)[0]

    def other(self, seat, kind, action):
        if kind == "pass":
            if self.turn != seat:
                raise Illegal("아직 내 차례가 아니에요.")
            self.remember()
            self.last = None
            self.ko = None
            self.passes += 1
            self.advance()
            # 두 번째로 쉰 쪽의 화면이 어림한 죽은 돌에서 시작해, 둘이 고치고 동의한다
            if self.passes >= 2 and not self.scoring:
                self.start_scoring(action.get("dead"))
        elif not self.scoring or self.over:
            super().other(seat, kind, action)
        elif kind == "dead":
            i = action.get("at")
            if type(i) is not int or not 0 <= i < len(self.board) or self.board[i] == ".":
                raise Illegal("돌을 눌러 주세요.")
            self.dead ^= group(self.board, self.size, i)[0]
            self.agreed = [False, False]
            self.actor = seat
        elif kind == "agree":
            # 상대가 방금 고친 내용을 못 보고 동의하는 일을 막는다
            if action.get("dead") != sorted(self.dead):
                raise Illegal("죽은 돌이 바뀌었어요. 다시 확인해 주세요.")
            self.agreed[seat] = True
            if all(self.agreed):
                totals = self.score()["total"]
                self.finish(self.seat(0 if totals[0] > totals[1] else 1), "score")
        elif kind == "resume":
            self.scoring = False
            self.passes = 0
            self.actor = seat
            self.dead = frozenset()
        else:
            super().other(seat, kind, action)

    def bot_waiting(self):
        if self.scoring and not self.over:
            return [s for s in (0, 1) if not self.agreed[s]]
        return super().bot_waiting()

    def bot_delay(self):
        before = dict(zip(self.kept, self.history[-1][1])) if self.history else {}
        return 2.2 if before.get("caps", self.caps) != self.caps else super().bot_delay()

    def score(self):
        """색별 집, 사석(잡은 돌 + 죽은 돌), 합계."""
        land = territory(lift(self.board, self.dead), self.size)
        area = [land.count("0"), land.count("1")]
        prisoners = [
            self.caps[c] + sum(self.board[i] == str(1 - c) for i in self.dead) for c in (0, 1)
        ]
        return {
            "land": land, "area": area, "prisoners": prisoners,
            "total": [area[0] + prisoners[0], area[1] + prisoners[1] + self.komi],
        }

    def view(self, seat):
        return {
            **super().view(seat),
            "ko": self.ko, "caps": list(self.caps), "passes": self.passes, "komi": self.komi,
            "handicap": self.handicap, "scoring": self.scoring, "actor": self.actor, "dead": sorted(self.dead),
            "agreed": self.agreed, "score": self.score() if self.scoring else None,
        }
