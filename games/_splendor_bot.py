"""용궁 보물전 NPC. 사람이 볼 수 있는 정보만 보고 한 수를 고른다.

1단계는 아무렇게나, 2단계는 눈앞의 보물만, 3단계는 가끔 실수하며 계획을 세운다.
4단계는 매번 가장 좋아 보이는 수를 두고, 5단계는 다음 차례까지 내다보며 상대도 견제한다.
"""
from itertools import combinations

from .splendor import CARDS, GOAL, GOODS, HOLD, KEEP, MOON


# 형편을 매기는 저울. 단계끼리 수백 판을 겨루게 해서 고른 값이다.
W = {"point": 1.192, "off": 0.519, "early": 0.995, "guest": 3.03, "far": 0.95, "soon": 0.494,
     "pair": 0.785, "second": 0.165, "third": 0.245, "moon": 0.021, "coin": 0.114, "need": 0.267}


class Me:
    """한 사람의 형편. 수를 가상으로 두어 볼 때 가볍게 복사한다."""

    __slots__ = ("goods", "off", "points", "kept", "menus")

    def __init__(self, goods, off, points, kept, menus):
        self.goods, self.off, self.points, self.kept, self.menus = goods, off, points, kept, menus

    @classmethod
    def of(cls, game, seat, kept=True):
        shop = game.shops[seat]
        return cls(dict(shop["goods"]), {g: game.discount(seat, g) for g in GOODS},
                   game.points(seat), list(shop["kept"]) if kept else [], len(shop["menus"]))

    def copy(self):
        return Me(dict(self.goods), dict(self.off), self.points, list(self.kept), self.menus)

    def lack(self, card):
        """종류별로 모자란 보석. 여의주는 빼지 않은 값."""
        return [n for g, c in CARDS[card]["cost"].items()
                if (n := c - self.off[g] - self.goods[g]) > 0]

    def pay(self, card):
        moon = 0
        for g, c in CARDS[card]["cost"].items():
            need = max(0, c - self.off[g])
            used = min(need, self.goods[g])
            self.goods[g] -= used
            moon += need - used
        self.goods[MOON] -= moon


def value(me, table, guests, needy):
    """형편이 얼마나 좋은지. 점수, 할인, 곧 열 수 있는 보물, 손님을 함께 본다."""
    left = max(0.0, 1 - me.points / GOAL) + W["early"]
    total = me.points * W["point"]
    for g in GOODS:
        total += min(me.off[g], 5) * (W["off"] + needy[g]) * left
    for guest in guests:
        far = sum(max(0, n - me.off[g]) for g, n in guest["needs"].items())
        total += guest["points"] * W["guest"] * W["far"] ** far
    hopes = []
    for card in table + me.kept:
        lack = me.lack(card)
        short = max(0, sum(lack) - me.goods[MOON])
        turns = max((short + 2) // 3, min(max(lack, default=0), short) * W["pair"])
        c = CARDS[card]
        worth = c["points"] * W["point"] + (W["off"] + needy[c["good"]]) * left
        hopes.append(worth * W["soon"] ** (turns + 1))
    hopes.sort(reverse=True)
    total += sum(h * w for h, w in zip(hopes, (1.0, W["second"], W["third"])))
    return total + me.goods[MOON] * W["moon"] + sum(me.goods.values()) * W["coin"]


class Mind:
    def __init__(self, game, seat):
        self.game, self.seat = game, seat
        self.table = [c for shelf in game.shelves for c in shelf if c]
        self.guests = game.guests
        want = dict.fromkeys(GOODS, 0)
        for card in self.table:
            for g, n in CARDS[card]["cost"].items():
                want[g] += n
        most = max(want.values()) or 1
        self.needy = {g: W["need"] * n / most for g, n in want.items()}

    def score(self, me, table):
        return value(me, table, self.guests, self.needy)

    def trim(self, me, table):
        """10개를 넘으면 가장 아쉽지 않은 것부터 돌려놓는다. 돌려놓은 것을 알려 준다."""
        back = []
        while sum(me.goods.values()) > HOLD:
            def without(g):
                me.goods[g] -= 1
                s = self.score(me, table)
                me.goods[g] += 1
                return s
            g = max((g for g, n in me.goods.items() if n), key=without)
            me.goods[g] -= 1
            back.append(g)
        return back

    def moves(self, me, table, supply):
        have = [g for g in GOODS if supply[g]]
        for goods in combinations(have, min(3, len(have))) if have else ():
            yield {"type": "gather", "goods": list(goods)}
        for g in GOODS:
            if supply[g] >= 4:
                yield {"type": "gather", "goods": [g, g]}
        for card in table + me.kept:
            if sum(me.lack(card)) <= me.goods[MOON]:
                yield {"type": "open", "card": card}
        if len(me.kept) < KEEP:
            for card in table:
                yield {"type": "keep", "card": card}

    def after(self, me, table, move):
        """이 수를 둔 뒤의 형편과 남은 보물."""
        me, card = me.copy(), move.get("card")
        if card in table:
            table = [c for c in table if c != card]
        if move["type"] == "gather":
            for g in move["goods"]:
                me.goods[g] += 1
        elif move["type"] == "keep":
            me.kept.append(card)
            me.goods[MOON] += self.game.supply[MOON] > 0
        else:
            me.pay(card)
            if card in me.kept:
                me.kept.remove(card)
            me.off[CARDS[card]["good"]] += 1
            me.points += CARDS[card]["points"]
            me.menus += 1
            for guest in self.guests:
                if all(me.off[g] >= n for g, n in guest["needs"].items()):
                    me.points += guest["points"]
                    break
        if sum(me.goods.values()) > HOLD:
            self.trim(me, table)
        return me, table

    def ranked(self, me, table):
        result = []
        for move in self.moves(me, table, self.game.supply):
            then, rest = self.after(me, table, move)
            result.append((self.score(then, rest), move, then, rest))
        result.sort(key=lambda r: -r[0])
        return result


def ending(game, seat, me):
    """이 수로 15점을 넘겼을 때, 남은 사람들의 차례까지 헤아려 얼마나 반가운 일인지."""
    if me.points < GOAL:
        return 0
    rivals = [(game.points(s), -len(game.shops[s]["menus"])) for s in range(game.players) if s != seat]
    return 40 if (me.points, -me.menus) > max(rivals) else -10


def threat(mind, rivals, table):
    """상대들이 바로 다음에 열 수 있는 가장 좋은 보물의 값어치 합."""
    total = 0
    for me in rivals:
        best = 0
        for card in table:
            points = CARDS[card]["points"]
            if points > best and sum(me.lack(card)) <= me.goods[MOON]:
                best = points + (8 if me.points + points >= GOAL else 0)
        total += best
    return total


def simple(game, seat, level, rng):
    cards = game.buyable(seat)
    if cards and rng.random() < (0.5 if level == 1 else 0.75):
        if level == 1:
            return {"type": "open", "card": rng.choice(cards)}
        return {"type": "open", "card": max(cards, key=lambda c: (CARDS[c]["points"], rng.random()))}
    have = [g for g in GOODS if game.supply[g]]
    if have and (game.held(seat) < HOLD or rng.random() < 0.5):
        return {"type": "gather", "goods": rng.sample(have, min(3, len(have)))}
    table = [c for shelf in game.shelves for c in shelf if c]
    if table and len(game.shops[seat]["kept"]) < KEEP:
        return {"type": "keep", "card": rng.choice(table)}
    if cards:
        return {"type": "open", "card": rng.choice(cards)}
    return {"type": "gather", "goods": rng.sample(have, min(3, len(have)))} if have else None


def choose(game, seat, level, rng):
    """seat의 차례에 둘 수. level은 1~5."""
    mind, me = Mind(game, seat), Me.of(game, seat)
    if game.returning:
        if level <= 1:
            pool = [g for g, n in me.goods.items() for _ in range(n)]
            return {"type": "return", "goods": rng.sample(pool, len(pool) - HOLD)}
        return {"type": "return", "goods": mind.trim(me, mind.table)}
    if game.choosing:
        # 점수는 모두 같으니, 센 NPC는 상대가 곧 데려갈 손님부터 맞이한다
        ready = game.visitors(seat)
        def far(guest):
            return min(sum(max(0, n - game.discount(s, g)) for g, n in guest["needs"].items())
                       for s in range(game.players) if s != seat)
        return {"type": "guest", "guest": (min(ready, key=far) if level >= 3 else rng.choice(ready))["name"]}
    if game.stuck(seat):
        return {"type": "pass"}
    move = simple(game, seat, level, rng) if level <= 2 else None
    if move:
        return move
    ranked = mind.ranked(me, mind.table)
    if not ranked:  # 펼친 보물이 없고 보석도 없을 때: 더미에서 찜한다
        return {"type": "keep", "tier": next(t for t in (2, 1, 0) if game.decks[t])}
    if level <= 3:
        return max(ranked, key=lambda r: r[0] + rng.gauss(0, 0.45))[1]
    if level == 4:
        return max(ranked, key=lambda r: r[0] + ending(game, seat, r[2]))[1]
    rivals = [Me.of(game, s, kept=False) for s in range(game.players) if s != seat]
    best, pick = None, None
    for now, move, then, rest in ranked[:9]:
        follow = mind.ranked(then, rest)
        s = 0.4 * now + 0.6 * (follow[0][0] if follow else now)
        s += ending(game, seat, then) - 0.35 * threat(mind, rivals, rest)
        if best is None or s > best:
            best, pick = s, move
    return pick
