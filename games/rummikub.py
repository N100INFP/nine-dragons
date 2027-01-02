"""무지개 타일 규칙. 출처: 루미큐브 공식 영문 규칙서(2600)."""
import time

from ._rummikub_bot import choose
from ._rummikub_sets import TILES, arrange, loose_joker, number
from .base import BaseGame, Illegal

DEAL = 14
OPENING = 30
PENALTY = 3


def worth(hand):
    return sum(30 if t >= 104 else number(t) for t in hand)


class Game(BaseGame):
    """차례마다 손의 타일을 바닥에 내거나(play) 한 개를 뽑는다(draw).

    맞춰 보는 중의 바닥은 draft로 모두에게 보이지만, 아직 내지 않은 타일은 남에게 뒷면으로만 간다.
    """

    title = "무지개 타일"
    based_on = "루미큐브"
    summary = "같은 숫자끼리, 이어지는 숫자끼리. 바닥의 타일까지 다시 짜 맞추며 손을 비워요."
    category = "light"
    minutes = 30
    min_players, max_players = 2, 4
    options = [{
        "id": "clock", "label": "한 차례 제한 시간", "type": "choice", "default": 60,
        "choices": [{"value": 60, "label": "1분"}, {"value": 120, "label": "2분"}, {"value": 0, "label": "없음"}],
    }]

    # 나중에 생긴 값이라, 그전에 맡겨 둔 판을 위해 여기에 기본값을 둔다
    draft = None  # 차례인 사람이 맞춰 보고 있는 바닥
    eased = ()  # 설명을 들으며 시간을 더 받은 자리들

    def setup(self):
        self.pool = list(range(TILES))
        self.rng.shuffle(self.pool)
        self.hands = [[self.pool.pop() for _ in range(DEAL)] for _ in range(self.players)]
        self.table = []  # 묶음마다 타일 번호의 목록
        self.opened = [False] * self.players  # 첫 등록(30점)을 마쳤는지
        self.turn = self.rng.randrange(self.players)
        self.passes = 0  # 더미가 빈 뒤 연달아 쉰 횟수
        self.count = 0
        self.last = None  # 방금 일어난 일
        self.scores = None
        self.reason = None  # "out" | "stuck"
        self.since = time.time() + 2

    # ── 제한 시간: 서버에는 시계가 없어서 화면이 {"type": "timeout"}으로 알리고, 여기서 시간을 확인한다 ──
    def left(self):
        if self.over or not self.options["clock"]:
            return None
        return self.since + self.options["clock"] - time.time()

    def timeout(self, seat, action):
        left = self.left()
        if left is None or left > 0.5 or action.get("no") != self.count:
            return  # 여러 화면이 함께 알리므로 늦게 온 쪽은 조용히 넘긴다
        if left < -20:
            self.since = time.time()  # 아무도 없던 동안 지나간 시간은 다시 센다
            return
        # 맞추다 만 타일이 있었으면 벌로 세 개를 가져간다
        messy = seat == self.turn and action.get("messy") is True
        self.take(PENALTY if messy else 1, late=True)

    def act(self, seat, action):
        kind = action.get("type")
        if kind not in ("play", "draw", "timeout", "arrange", "more"):
            raise Illegal("알 수 없는 행동이에요.")
        if self.over:
            raise Illegal("이미 끝난 판이에요.")
        if kind == "timeout":
            self.timeout(seat, action)
            return
        if kind in ("arrange", "more"):  # 차례가 막 끝난 뒤에 늦게 온 것은 조용히 버린다
            if seat == self.turn:
                self.arrange(seat, action.get("table")) if kind == "arrange" else self.ease(seat)
            return
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        if kind == "draw":
            self.take(1)
        else:
            self.play(seat, action.get("table"))

    def ease(self, seat):
        """설명을 처음 듣는 사람의 첫 차례에는 1분을 더 준다."""
        if seat not in self.eased and not self.opened[seat]:
            self.eased = (*self.eased, seat)
            self.since += 60

    def arrange(self, seat, table):
        sets, _ = self.read(seat, table)
        sets = [s for s in sets if s]
        self.draft = None if sets == self.table else sets

    def shown_draft(self, seat):
        if self.draft is None or seat == self.turn:
            return self.draft
        down, hidden, sets = {t for s in self.table for t in s}, 0, []
        for s in self.draft:
            fresh = len([t for t in s if t not in down])
            sets.append([t for t in s if t in down] + [-hidden - i - 1 for i in range(fresh)])
            hidden += fresh
        return sets

    def read(self, seat, table):
        """화면에서 온 바닥을 읽는다. (묶음들, 내 손에서 나온 타일)"""
        try:
            sets = [list(s) for s in table]
            flat = [t for s in sets for t in s]
            ok = all(type(t) is int for t in flat)
        except TypeError:
            ok = False
        if not ok:
            raise Illegal("바닥을 읽지 못했어요. 다시 해 주세요.")
        before = {t for s in self.table for t in s}
        after = set(flat)
        played = after - before
        if len(after) != len(flat) or before - after or not played <= set(self.hands[seat]):
            raise Illegal("바닥의 타일은 모두 바닥에 남아 있어야 해요.")
        return sets, played

    def check(self, seat, table):
        """table을 이번 차례의 결과로 낼 수 있으면 (정리한 바닥, 새로 낸 타일)."""
        sets, played = self.read(seat, table)
        if not played:
            raise Illegal("내 타일을 하나 이상 내야 해요.")
        arranged = [arrange(s) for s in sets]
        if not all(arranged):
            raise Illegal("아직 맞지 않는 묶음이 있어요.")
        if not self.opened[seat]:
            old = {frozenset(s) for s in self.table}
            new = {frozenset(s) for s in sets}
            if not old <= new:
                raise Illegal("첫 등록은 내 타일만으로 해야 해요.")
            points = sum(a[1] for s, a in zip(sets, arranged) if frozenset(s) not in old)
            if points < OPENING:
                raise Illegal(f"첫 등록은 {OPENING}점 이상이어야 해요. 지금은 {points}점이에요."
                              if points else "내 타일을 내 주세요.")
        elif loose_joker(self.table, sets):
            raise Illegal("조커를 빼내려면 그 자리를 채울 타일이 있어야 해요.")
        return [a[0] for a in arranged], played

    def play(self, seat, table):
        table, played = self.check(seat, table)
        old = {frozenset(s) for s in self.table}
        kept = {frozenset(t for t in s if t not in played) for s in table}
        self.note("play", seat, tiles=sorted(played), opening=not self.opened[seat],
                  mixed=not old <= kept)  # 바닥을 다시 짰는지
        self.table = table
        self.hands[seat] = [t for t in self.hands[seat] if t not in played]
        self.opened[seat] = True
        self.passes = 0
        if self.hands[seat]:
            self.next()
        else:
            self.finish("out")

    def take(self, n, late=False):
        """더미에서 가져오고 차례를 마친다. 더미가 비었으면 쉰다."""
        seat = self.turn
        drawn = [self.pool.pop() for _ in range(min(n, len(self.pool)))]
        self.hands[seat] += drawn
        self.note("draw" if drawn else "pass", seat, drawn=drawn, late=late)
        if not drawn:
            self.passes += 1
            if self.passes == self.players:
                self.finish("stuck")
                return
        self.next()

    def note(self, kind, seat, **more):
        self.count += 1
        self.draft = None
        self.last = {"no": self.count, "type": kind, "seat": seat, **more}

    def next(self):
        self.turn = (self.turn + 1) % self.players
        self.since = time.time() + 2  # 앞사람의 연출이 끝난 뒤부터

    def finish(self, reason):
        """원작의 점수: 진 사람은 남은 타일만큼 잃고, 이긴 사람이 그만큼 얻는다."""
        self.over, self.turn, self.reason = True, None, reason
        rest = [worth(h) for h in self.hands]
        low = min(rest)
        self.winners = [s for s, r in enumerate(rest) if r == low]
        total = sum(r - low for r in rest)
        self.scores = [total if r == low else low - r for r in rest]

    def bot(self, seat, level, rng, waited):
        return choose(self, seat, level, rng)

    def bot_delay(self):
        if not self.last:
            return 2.6
        if self.last["type"] != "play":
            return 1.9
        # game.js의 playTime보다 1.1초 길게
        return 1.95 + 0.14 * min(len(self.last["tiles"]), 10) + (0.45 if self.last["mixed"] else 0)

    def ranking(self):
        return [(n, f"{n:+}점" if n else "0점") for n in self.scores or []] or None

    def view(self, seat):
        last = self.last and dict(self.last)
        if last and "drawn" in last:
            last["n"] = len(last["drawn"])
            if last["seat"] != seat:
                del last["drawn"]
        return {
            "hand": self.hands[seat] if seat is not None else [],
            "table": self.table,
            "draft": self.shown_draft(seat),
            "counts": [len(h) for h in self.hands],
            "opened": self.opened,
            "pool": len(self.pool),
            "turn": self.turn,
            "no": self.count,
            "last": last,
            "left": self.left(),
            "over": self.over,
            "reason": self.reason,
            "scores": self.scores,
            "hands": self.hands if self.over else None,
        }
