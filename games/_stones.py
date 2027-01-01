"""바둑과 오목이 함께 쓰는 부분: 흑백 정하기, 차례, 무르기, 기권.

판은 길이 size*size의 문자열이다. "."은 빈 곳, "0"은 흑, "1"은 백.
"""
from .base import BaseGame, Illegal

BLACK_CHOICE = {
    "id": "black", "label": "흑(먼저 두기)", "type": "choice", "default": "random",
    "choices": [
        {"value": "random", "label": "무작위"},
        {"value": "first", "label": "윗자리"},
        {"value": "second", "label": "아랫자리"},
    ],
}


def neighbors(size, i):
    x, y = i % size, i // size
    if x:
        yield i - 1
    if x < size - 1:
        yield i + 1
    if y:
        yield i - size
    if y < size - 1:
        yield i + size


class StoneGame(BaseGame):
    min_players = max_players = 2
    bot_in_browser = True
    # 한 수를 무를 때 되돌리는 값. 모두 바뀌지 않는 값(문자열, 튜플, 숫자)이어야 한다.
    kept = ("board", "to_move", "last", "count")

    def begin(self, size):
        self.size = size
        pick = self.options.get("black", "random")
        self.black = {"first": 0, "second": 1}.get(pick)
        if self.black is None:
            self.black = self.rng.randrange(2)
        self.board = "." * (size * size)
        self.to_move = 0  # 0 흑, 1 백
        self.last = None
        self.count = 0
        self.power = 0.3
        self.history = []  # (둔 색, 두기 전 값들)
        self.ask = None  # 무르기를 부탁한 자리
        self.refused = [-1, -1]  # 거절당했을 때의 수. 한 수가 더 놓여야 다시 부탁할 수 있다
        self.reason = None

    def color(self, seat):
        return 0 if seat == self.black else 1

    def seat(self, color):
        return self.black if color == 0 else 1 - self.black

    @property
    def turn(self):
        return None if self.over else self.seat(self.to_move)

    def remember(self):
        self.history.append((self.to_move, tuple(getattr(self, k) for k in self.kept)))
        self.ask = None

    def can_undo(self, seat):
        return (
            self.turn is not None and self.ask is None and self.refused[seat] != self.count
            and any(c == self.color(seat) for c, _ in self.history)
        )

    def point(self, action):
        i = action.get("at")
        if type(i) is not int or not 0 <= i < len(self.board):
            raise Illegal("판 위의 자리를 골라 주세요.")
        if self.board[i] != ".":
            raise Illegal("이미 돌이 있어요.")
        return i

    def take_power(self, action):
        """돌을 내려놓는 세기. 소리와 흔들림에만 쓰인다."""
        p = action.get("power")
        self.power = round(min(1.0, max(0.0, p)), 2) if type(p) in (int, float) and p == p else 0.3

    def act(self, seat, action):
        kind = action.get("type")
        if kind == "resign":
            self.finish(1 - seat, "resign")
        elif kind == "undo":
            if not self.can_undo(seat):
                raise Illegal("지금은 무를 수 없어요.")
            self.ask = seat
        elif kind == "answer":
            if self.ask is None or self.ask == seat:
                raise Illegal("답할 부탁이 없어요.")
            if action.get("ok") is True:
                self.undo(self.ask)
            else:
                self.refused[self.ask] = self.count
            self.ask = None
        elif kind == "play":
            if self.turn != seat:
                raise Illegal("아직 내 차례가 아니에요.")
            self.play(self.point(action))
            self.take_power(action)
        else:
            self.other(seat, kind, action)

    def undo(self, seat):
        mine = self.color(seat)
        while self.history:
            color, values = self.history.pop()
            for k, v in zip(self.kept, values):
                setattr(self, k, v)
            if color == mine:
                break
        self.refused = [-1, -1]

    def finish(self, winner, reason):
        self.over = True
        self.reason = reason
        self.ask = None
        self.winners = [] if winner is None else [winner]

    def bot_waiting(self):
        return self.waiting() if self.ask is None else [1 - self.ask]

    def bot_delay(self):
        return 1.5 if self.count else 1.8

    def play(self, i):
        raise NotImplementedError

    def other(self, seat, kind, action):
        raise Illegal("할 수 없는 행동이에요.")

    def view(self, seat):
        return {
            "size": self.size, "board": self.board, "turn": self.turn, "black": self.black,
            "last": self.last, "count": self.count, "power": self.power, "ask": self.ask,
            "can_undo": seat is not None and self.can_undo(seat),
            "over": self.over, "reason": self.reason,
        }
