"""굴뚝골 NPC. 자기 주문과 모두에게 보이는 판만 보고 일을 고른다.

두어 본 뒤의 형편을 점수로 매긴다. 낮은 단계는 그 점수를 흐리게 보고,
5단계는 남은 일 두 번을 함께 내다본다.
"""
from collections import deque
from itertools import combinations

from .base import Illegal
from .chimney import DEBT, EDGES, ERAS, HAND, LOANS, KINDS, MARKETS, N, NEAR, SLOTS, Game

BLUR = {1: 14.0, 2: 5.5, 3: 2.4, 4: 1.1, 5: 0}
COIN = 0.22   # 냥 하나의 값. NPC끼리 겨루게 해서 골랐다
THIRST = 0.2  # 밑천이 모자랄 때 냥의 값에 더하는 몫
CARD = 0.5    # 기별패 한 장의 값
UNKNOWN = {"market": 0, "goods": {}, "points": 0, "money": 0}


def clone(g, seat):
    """가벼운 복사본. 남의 주문과 앞으로 나올 주문은 들어 있지 않다."""
    c = Game.__new__(Game)
    c.__dict__.update(g.__dict__)
    c.sim, c.rng = True, None
    c.slots = [s and s[:] for s in g.slots]
    c.roads = g.roads[:]
    c.seats = [{**s, "parts": dict(s["parts"]), "orders": s["orders"] if i == seat else [UNKNOWN] * len(s["orders"]),
                "cards": s["cards"] if i == seat else [None] * len(s["cards"])}
               for i, s in enumerate(g.seats)]
    c.board = g.board[:]
    c.deck = c.pile = None
    return c


def far(g, market):
    """장터에서 각 마을까지 새로 놓아야 할 길의 수."""
    dist, queue = {N + market: 0}, deque([N + market])
    while queue:
        a = queue.popleft()
        for e, b in NEAR[a]:
            d = dist[a] + (g.roads[e] is None)
            if d < dist.get(b, 99):
                dist[b] = d
                (queue.append if g.roads[e] is None else queue.appendleft)(b)
    return dist


class Mind:
    def __init__(self, game, seat):
        self.seat = seat
        turns = (ERAS - game.era) * game.options["length"] + game.options["length"] - game.round
        self.acts = turns * 2 + game.left     # 이번 일까지 남은 일의 수
        self.eras = ERAS - game.era + 1       # 남은 연대 결산
        self.coin = min(COIN, 0.1 + self.acts * 0.04)

    def hope(self, g, order, left, dist):
        """주문 하나를 채울 수 있으리라 보고 매긴 값."""
        steps, used = 1.0, 0
        for good, n in order["goods"].items():
            near = 9.0
            have = 0
            for i, s in enumerate(g.slots):
                if s and s[1] == good:
                    d = dist.get(SLOTS[i][0], 9)
                    room = g.cap(s) if s[0] == self.seat else s[3]
                    if d == 0:
                        have += s[3]
                    elif room >= n:
                        near = min(near, d + (s[3] < n) * 0.5)
                    if d == 0 and s[3] < n <= room:
                        near = min(near, 0.6)
            if have < n:
                steps += min(near, 2.6)
            used += n
        if steps > left:
            return -2.0
        points, money = g.reward(self.seat, order)
        return max(0.0, (points + money * self.coin) * 0.86 ** steps - steps * 0.5)

    def value(self, g, spent):
        me, left = g.seats[self.seat], self.acts - spent
        road, shop = g.era_points(self.seat)
        cart = sum(1 for r in g.roads if r and r[0] == self.seat and not r[1])
        total = me["score"] + (road + shop) * self.eras - cart * (self.eras > 1)  # 수레길은 마지막 연대 전에 사라진다
        total += me["money"] * self.coin + min(me["money"], 14, left * 2) * THIRST - DEBT * me["loans"]
        if left <= 0:
            return total - 2 * len(me["orders"])
        later = max(0, left - 2) / 2          # 앞으로 받을 벌이의 횟수
        kinds = set()
        for s in g.slots:
            if s and s[0] == self.seat:
                total += later * self.coin
                total += min(s[3], left) * 0.55
                kinds.add(s[1])
        total += later * self.coin * -me["loans"] + min(len(me["cards"]), left) * CARD
        total += len(kinds) * min(1.6, left * 0.12)
        dists, hopes = {}, []
        for o in me["orders"]:
            m = o["market"]
            if m not in dists:
                dists[m] = far(g, m)
            hopes.append(self.hope(g, o, left, dists[m]))
        hopes.sort(reverse=True)
        total += sum(h * w for h, w in zip(hopes, (0.85, 0.72, 0.6)))
        return total


def moves(g, seat):
    can = g.legal(seat)
    money, me = g.seats[seat]["money"], g.seats[seat]
    for slot, kind, cost in can["build"]:
        if cost <= money:
            yield {"type": "build", "slot": slot, "kind": kind}
    for what in ("road", "steam"):
        for edge, cost in can[what]:
            if cost <= money:
                yield {"type": what, "edge": edge}
    for slot, cost in can["upgrade"]:
        if cost <= money:
            yield {"type": "upgrade", "slot": slot}
    for i, cost, *_ in can["deliver"]:
        if cost <= money:
            yield {"type": "deliver", "order": i}
    work = [s for s, cost in can["work"] if cost <= money]
    for s in work:
        yield {"type": "work", "slots": [s]}
    for pair in combinations(work, 2):
        yield {"type": "work", "slots": list(pair)}
    room = HAND - len(me["orders"])
    if room:
        for i in range(len(g.board)):
            yield {"type": "take", "picks": [i]}
    if room > 1:
        for pair in combinations(range(len(g.board)), 2):
            yield {"type": "take", "picks": list(pair)}
    yield {"type": "labor"}
    if me["loans"] < LOANS:
        yield {"type": "loan"}


def ranked(mind, g, seat, spent):
    out = []
    for n, move in enumerate(moves(g, seat)):
        c = clone(g, seat)
        try:
            c.do(seat, move)
        except Illegal:
            continue
        c.left -= 1
        out.append((mind.value(c, spent + 1), n, move, c))
    out.sort(key=lambda x: (-x[0], x[1]))
    return out


def choose(game, seat, level, rng):
    mind = Mind(game, seat)
    options = ranked(mind, clone(game, seat), seat, 0)
    if level == 5 and game.left == 2:
        def plan(o):
            then = ranked(mind, o[3], seat, 1)
            return then[0][0] if then else o[0]
        return max(options[:5], key=plan)[2]
    blur = BLUR[level]
    return max(options, key=lambda o: o[0] + (rng.gauss(0, blur) if blur else 0))[2]
