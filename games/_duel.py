"""장기와 체스가 함께 쓰는 뼈대: 진영, 기권, 무르기와 비김 제안, 지난 수.

진영(side)은 0이 먼저 두고, 자리(seat)와는 따로 정한다. 말은 한 글자이고
진영 0이 대문자, 1이 소문자, 빈칸은 "."이다. 판은 문자열이라 복사가 싸다.
"""
from .base import BaseGame, Illegal


def first_option(name):
    return {
        "id": "first", "label": f"{name} 두는 사람", "type": "choice", "default": "random",
        "choices": [
            {"value": "random", "label": "무작위"},
            {"value": "0", "label": "첫째 자리"},
            {"value": "1", "label": "둘째 자리"},
        ],
    }


def owner(piece):
    return None if piece == "." else 0 if piece.isupper() else 1


class Duel(BaseGame):
    min_players = max_players = 2
    bot_in_browser = True  # static/games/<id>/ai.js

    def bot_waiting(self):
        if self.offer and not self.over:
            return [1 - self.offer["seat"]]  # 제안에 답하기가 먼저다
        return self.waiting()

    def bot_delay(self):
        """화면이 마지막 수를 다 보여 준 뒤에 움직인다. 장군처럼 크게 알리는 수는 더 오래 걸린다."""
        if self.offer:
            return 0.7
        return 2.3 if self.last and (self.last.get("escaped") or self.checked() is not None) else 1.7

    def setup(self):
        pick = self.options["first"]
        self.first = self.rng.randrange(2) if pick == "random" else int(pick)  # 진영 0을 맡은 자리
        self.past = []  # 무르기용 (둔 진영, 두기 전 국면, 두기 전 last)
        self.last = None  # 마지막 수. 화면이 이것으로 움직임을 보여 준다
        self.offer = None  # {"seat", "kind"}
        self.refused = []  # 이번 수 동안 거절된 제안 [자리, 종류]
        self.reason = None
        self.begin()

    # 게임마다 정하는 것: begin(), side, snapshot(), restore(국면), special(seat, action), board_view(seat)

    def side_of(self, seat):
        return 0 if seat == self.first else 1

    def seat_of(self, side):
        return self.first if side == 0 else 1 - self.first

    @property
    def turn(self):
        return None if self.over else self.seat_of(self.side)

    def finish(self, winner_side, reason):
        self.over = True
        self.offer = None
        self.reason = reason
        self.winners = [] if winner_side is None else [self.seat_of(winner_side)]

    def record(self, last):
        """수를 두기 직전에 부른다."""
        self.past.append((self.side, self.snapshot(), self.last))
        self.last = last
        self.offer = None
        self.refused = []

    def act(self, seat, action):
        if self.over:
            raise Illegal("이미 끝난 판이에요.")
        kind = action.get("type")
        if kind == "resign":
            self.finish(1 - self.side_of(seat), "resign")
        elif kind == "offer":
            self.propose(seat, action.get("kind"))
        elif kind == "answer":
            self.answer(seat, action.get("yes"))
        else:
            if seat != self.turn:
                raise Illegal("아직 내 차례가 아니에요.")
            # 컴퓨터가 생각하는 사이에 판이 바뀌었으면 옛 수는 받지 않는다
            if "ply" in action and action["ply"] != len(self.past):
                raise Illegal("그사이 판이 바뀌었어요.")
            if not self.special(seat, action):
                raise Illegal("할 수 없는 행동이에요.")

    def undo_index(self, seat):
        """seat가 마지막으로 둔 수의 위치. 없으면 None."""
        side = self.side_of(seat)
        return next((i for i in reversed(range(len(self.past))) if self.past[i][0] == side), None)

    def propose(self, seat, kind):
        if kind not in ("undo", "draw"):
            raise Illegal("할 수 없는 제안이에요.")
        if self.offer:
            raise Illegal("먼저 온 제안에 답해 주세요.")
        if [seat, kind] in self.refused:
            raise Illegal("방금 거절했어요. 한 수 더 둔 뒤에 다시 물어보세요.")
        if not self.past or (kind == "undo" and self.undo_index(seat) is None):
            raise Illegal("아직 둔 수가 없어요.")
        self.offer = {"seat": seat, "kind": kind}

    def answer(self, seat, yes):
        if not self.offer or self.offer["seat"] == seat or type(yes) is not bool:
            raise Illegal("답할 제안이 없어요.")
        asker, kind = self.offer["seat"], self.offer["kind"]
        self.offer = None
        if not yes:
            self.refused.append([asker, kind])
        elif kind == "draw":
            self.finish(None, "agreed")
        else:
            i = self.undo_index(asker)
            _, state, self.last = self.past[i]
            del self.past[i:]
            self.refused = []
            self.restore(state)

    @staticmethod
    def power(action):
        """말을 내려놓은 세기. 상대 화면에서도 같은 세기로 보여 준다."""
        p = action.get("power")
        return round(min(1.0, max(0.0, p)), 2) if type(p) in (int, float) and p == p else 0.35

    def view(self, seat):
        return {
            **self.board_view(seat),
            "side": None if seat is None else self.side_of(seat),
            "sides": [self.side_of(0), self.side_of(1)],
            "turn": self.turn,
            "ply": len(self.past),
            "last": self.last,
            "offer": self.offer,
            "can_undo": seat is not None and not self.over and self.undo_index(seat) is not None,
            "over": self.over,
            "winner": self.winners[0] if self.winners else None,
            "reason": self.reason,
        }
