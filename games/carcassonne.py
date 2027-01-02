"""고을 잇기 규칙. 타일을 이어 고을 지도를 만들고 일꾼을 세워 점수를 얻는다."""
from . import _carcassonne_board as land
from ._carcassonne_bot import choose
from .base import BaseGame, Illegal

MEN = 7
CATALOG = land.catalog()
KINDS = (land.ROAD, land.CITY, land.TEMPLE, land.FIELD)


class Game(BaseGame):
    title = "고을 잇기"
    based_on = "카르카손"
    summary = "타일을 이어 성과 길을 만들고 일꾼을 세워 점수를 얻어요."
    category, minutes = "light", 40
    min_players = 2
    max_players = 5
    options = [
        {"id": "size", "label": "놀이 길이", "type": "choice", "default": 72,
         "choices": [{"value": 36, "label": "짧게 (타일 36장)"}, {"value": 72, "label": "보통 (타일 72장)"}]},
        {"id": "fields", "label": "들판에도 일꾼 세우기", "type": "bool", "default": True},
    ]

    def setup(self):
        bag = [t for t, n in land.FULL.items() for _ in range(n - (t == land.START))]
        self.rng.shuffle(bag)
        self.bag = bag[: self.options["size"] - 1]
        self.board = land.Board()
        self.board.place(land.START, 0, 0, 0)
        self.hands = [MEN] * self.players
        self.points = [dict.fromkeys(KINDS, 0) for _ in range(self.players)]
        self.gone = []  # 놓을 곳이 없어 버린 타일. 모두에게 보였다
        self.count = 0  # 몇 번째 수인지
        self.last = None  # 화면이 연출할 마지막 수
        self.final = []
        self.turn = self.rng.randrange(self.players)
        self.tile, self.moves = None, {}
        self.draw()

    def total(self, seat):
        return sum(self.points[seat].values())

    def draw(self):
        """다음 타일을 뒤집는다. 놓을 곳이 없으면 버리고 다시 뒤집는다. 없으면 False."""
        skipped = []
        self.tile, self.moves = None, {}
        while self.bag and not self.tile:
            kind = self.bag.pop()
            places = self.board.places(kind)
            if places:
                self.tile = kind
                self.moves = {p: self._spots(kind, p) for p in places}
            else:
                skipped.append(kind)
        self.gone += skipped
        if self.last:
            self.last["skipped"] = skipped
        return self.tile is not None

    def _spots(self, kind, place):
        trial = self.board.copy()
        n = trial.place(kind, *place)
        segs = land.TILES[kind][0].segs
        return [k for k in trial.spots(n) if self.options["fields"] or segs[k][0] != land.FIELD]

    def act(self, seat, action):
        """{"type": "place", "x", "y", "rot", "spot": 조각 번호 또는 None}"""
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        if action.get("type") != "place":
            raise Illegal("지금은 할 수 없는 행동이에요.")
        place, spot = tuple(action.get(k) for k in ("x", "y", "rot")), action.get("spot")
        if not all(type(v) is int for v in place) or place not in self.moves:
            raise Illegal("그 자리에는 이 타일이 맞지 않아요.")
        if spot is not None:
            if type(spot) is not int or spot not in self.moves[place]:
                raise Illegal("거기에는 일꾼을 세울 수 없어요.")
            if not self.hands[seat]:
                raise Illegal("남은 일꾼이 없어요.")
        kind = self.tile
        n = self.board.place(kind, *place)
        if spot is not None:
            self.board.stand(seat, n, spot)
            self.hands[seat] -= 1
        self.count += 1
        self.last = {"n": self.count, "seat": seat, "tile": kind, "x": place[0], "y": place[1],
                     "rot": place[2], "spot": spot, "scored": []}
        for root in self.board.closed_by(n):
            entry = self._score(root, True)
            if entry:
                self.last["scored"].append(entry)
        if self.draw():
            self.turn = (seat + 1) % self.players
        else:
            self._finish()

    def _score(self, root, done):
        """점수를 주고 기록을 돌려준다. 완성이면 일꾼이 돌아온다. 일꾼이 없으면 None."""
        f = self.board.feats[root]
        if not f.men:
            return None
        points, owners = self.board.worth(f, done), f.owners
        for s in owners:
            self.points[s][f.what] += points
        if done:
            for s, _ in f.men:
                self.hands[s] += 1
            self.board.lift(root)
        return {"what": f.what, "points": points, "seats": owners,
                "cells": sorted(f.cells), "men": [[s, *self._man(seg)] for s, seg in f.men]}

    def _man(self, seg):
        x, y = self.board.where[seg // land.SEGS]
        return x, y, seg % land.SEGS

    def _finish(self):
        self.over, self.turn = True, None
        found = [self._score(root, False) for root in list(self.board.feats)]
        order = [land.ROAD, land.CITY, land.TEMPLE, land.FIELD]
        self.final = sorted((e for e in found if e and e["points"]),
                            key=lambda e: (order.index(e["what"]), e["points"]))
        best = max(self.total(s) for s in range(self.players))
        self.winners = [s for s in range(self.players) if self.total(s) == best]

    def bot(self, seat, level, rng, waited):
        return choose(self, seat, level, rng)

    def bot_delay(self):
        """화면이 타일과 일꾼을 놓고 점수를 보여 주는 시간보다 1초쯤 길게."""
        if not self.last:
            return 2.6
        return 2.9 + min(3.9, sum(1.3 + 0.4 * (e["points"] >= 10) for e in self.last["scored"]))

    def ranking(self):
        return [(self.total(s), f"{self.total(s)}점") for s in range(self.players)]

    def view(self, seat):
        """타일 더미의 순서와 내용만 숨긴다. 나머지는 모두에게 보이는 정보다."""
        men = [[s, *self._man(seg)] for f in self.board.feats.values() for s, seg in f.men]
        return {
            "catalog": CATALOG,
            "cells": [[x, y, t, r] for (x, y), (t, r, _) in self.board.cells.items()],
            "men": men,
            "turn": self.turn, "tile": self.tile, "left": len(self.bag),
            "moves": [[*p, spots] for p, spots in self.moves.items()] if seat == self.turn else [],
            "open": sorted({p[:2] for p in self.moves}),
            "players": [{"men": self.hands[s], "points": self.points[s], "total": self.total(s)}
                        for s in range(self.players)],
            "fields": self.options["fields"],
            "last": self.last, "final": self.final,
            "over": self.over, "winners": self.winners,
        }
