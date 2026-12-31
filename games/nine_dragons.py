"""아홉 용 규칙."""
from .base import BaseGame, Illegal

ROUNDS = 9


def color(n):
    return "white" if n % 2 else "black"


def beats(a, b):
    """a가 이기면 1, 지면 -1, 비기면 0. 큰 수가 이기지만 1은 9를 이긴다."""
    if a == b:
        return 0
    if {a, b} == {1, 9}:
        return 1 if a == 1 else -1
    return 1 if a > b else -1


class Game(BaseGame):
    title = "아홉 용"
    based_on = "구룡투"
    summary = "1부터 9까지 한 장씩, 아홉 번의 눈치 싸움이에요."
    min_players = max_players = 2

    def setup(self):
        self.hands = [set(range(1, 10)), set(range(1, 10))]
        self.lead = self.rng.randrange(2)
        self.pending = None  # 먼저 낸 사람의 숫자
        self.rounds = []  # {"lead", "tiles": [a, b], "winner": 0 | 1 | None}
        self.score = [0, 0]

    @property
    def turn(self):
        if self.over:
            return None
        return self.lead if self.pending is None else 1 - self.lead

    def act(self, seat, action):
        n = action.get("n")
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        if type(n) is not int or n not in self.hands[seat]:
            raise Illegal("낼 수 없는 타일이에요.")
        self.hands[seat].remove(n)
        if self.pending is None:
            self.pending = n
            return
        tiles = [n, self.pending] if seat == 0 else [self.pending, n]
        self.pending = None
        r = beats(*tiles)
        winner = {1: 0, -1: 1, 0: None}[r]
        self.rounds.append({"lead": self.lead, "tiles": tiles, "winner": winner})
        if winner is not None:
            self.score[winner] += 1
            self.lead = winner  # 비기면 선이 그대로 유지된다
        left = ROUNDS - len(self.rounds)
        self.over = left == 0 or abs(self.score[0] - self.score[1]) > left
        if self.over and self.score[0] != self.score[1]:
            self.winners = [0 if self.score[0] > self.score[1] else 1]

    def view(self, seat):
        """seat가 볼 수 있는 정보만 담는다. 관전자는 seat=None.

        상대가 낸 숫자는 게임이 끝날 때까지 절대 내려보내지 않는다.
        """

        def tile(owner, n):
            shown = self.over or owner == seat
            return {"color": color(n), "n": n if shown else None}

        return {
            "hand": sorted(self.hands[seat]) if seat is not None else None,
            "turn": self.turn,
            "lead": self.lead,
            "pending": None if self.pending is None else tile(self.lead, self.pending),
            "rounds": [
                {
                    "lead": r["lead"],
                    "winner": r["winner"],
                    "tiles": [tile(i, r["tiles"][i]) for i in (0, 1)],
                }
                for r in self.rounds
            ],
            "left": [
                {c: sum(color(n) == c for n in h) for c in ("white", "black")}
                for h in self.hands
            ],
            "score": self.score,
            "over": self.over,
            "winner": self.winners[0] if self.winners else None,
        }
