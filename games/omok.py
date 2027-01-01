"""오목 규칙. 금수 판정은 static/games/omok/rules.js와 같아야 한다."""
from ._stones import BLACK_CHOICE, StoneGame
from .base import Illegal

SIZE = 15
WAYS = ((1, 0), (0, 1), (1, 1), (1, -1))


def line(board, i, way):
    """i를 가운데(5)에 둔 길이 11의 줄. 판 밖은 '#'."""
    x, y = i % SIZE, i // SIZE
    out = []
    for k in range(-5, 6):
        a, b = x + k * way[0], y + k * way[1]
        out.append(board[b * SIZE + a] if 0 <= a < SIZE and 0 <= b < SIZE else "#")
    return out


def run(cells, me, at=5):
    """at을 지나 이어진 같은 돌의 (처음, 끝)."""
    a = b = at
    while a > 0 and cells[a - 1] == me:
        a -= 1
    while b < len(cells) - 1 and cells[b + 1] == me:
        b += 1
    return a, b


def five(board, i):
    """i의 돌이 만든 다섯 이상의 줄(칸 번호). 없으면 None."""
    x, y = i % SIZE, i // SIZE
    for dx, dy in WAYS:
        cells = [i]
        for s in (1, -1):
            a, b = x + s * dx, y + s * dy
            while 0 <= a < SIZE and 0 <= b < SIZE and board[b * SIZE + a] == board[i]:
                cells.append(b * SIZE + a)
                a, b = a + s * dx, b + s * dy
        if len(cells) >= 5:
            return sorted(cells)
    return None


def open_three(cells, me):
    """가운데 돌이 든 열린 3인지: 한 수를 더하면 양쪽이 빈 4가 된다."""
    a, b = run(cells, me)
    if b - a >= 3:
        return False  # 이미 4
    for q in range(2, 9):
        if cells[q] != ".":
            continue
        cells[q] = me
        a, b = run(cells, me)
        cells[q] = "."
        if a <= q <= b and b - a == 3 and a > 0 and b < 10 and cells[a - 1] == "." == cells[b + 1]:
            return True
    return False


def double_three(board, i, me):
    """빈 칸 i에 me("0"/"1")를 두면 쌍삼인지. 다섯을 만드는 수는 쌍삼으로 보지 않는다."""
    placed = board[:i] + me + board[i + 1:]
    if five(placed, i):
        return False
    return sum(open_three(line(placed, i, w), me) for w in WAYS) >= 2


class Game(StoneGame):
    title = "오목"
    based_on = "오목"
    summary = "가로, 세로, 대각선으로 다섯 개를 먼저 이어요."
    category, minutes = "classic", 10
    options = [
        BLACK_CHOICE,
        {"id": "samsam", "label": "쌍삼 금지", "type": "bool", "default": True},
    ]

    def setup(self):
        self.begin(SIZE)
        self.line = None

    def play(self, i):
        me = str(self.to_move)
        if self.options.get("samsam") and double_three(self.board, i, me):
            raise Illegal("쌍삼이라 둘 수 없어요.")
        self.remember()
        self.board = self.board[:i] + me + self.board[i + 1:]
        self.last = i
        self.count += 1
        self.line = five(self.board, i)
        if self.line:
            self.finish(self.seat(self.to_move), "five")
        elif "." not in self.board:
            self.finish(None, "full")
        self.to_move = 1 - self.to_move

    def view(self, seat):
        return {**super().view(seat), "line": self.line, "samsam": bool(self.options.get("samsam"))}
