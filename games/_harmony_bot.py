"""어울숲 NPC. 판에 펼쳐진 것만 보고, 주머니와 더미의 순서는 보지 않는다.

한 번에 행동 하나를 고른다. 토큰 3개를 어디에 놓을지 넓게 훑고(빔 탐색), 놓은 뒤의 판을
지금 점수 + 앞으로 얻을 점수의 어림으로 매긴다. 단계가 낮으면 어림이 거칠고 실수가 섞인다.
"""
from functools import lru_cache

from . import _harmony_board as land
from ._harmony_cards import CARDS

SHAPES = land.SHAPES
GOALS = {}
for _shape, _kind in SHAPES.items():
    GOALS.setdefault(_kind, []).append(_shape)
# 토막마다 앞으로의 가치. 아직 점수가 아닌 것
HOPE = {"T1": 1.6, "T2": 3.6, "L1": 0, "L2": 0, "L3": 0.6, "R1": 0.5, "R2": 0.9, "R3": 0.4, "H1": 0.6}

# 흔들림, 살펴볼 갈래 수, 무늬를 내다보는 깊이, 풍경의 앞날을 보는지, 빈칸 하나의 값
PROFILE = {
    2: (5.0, 1, 0, False, 0),
    3: (3.5, 1, 1, False, 0.3),
    4: (2.6, 1, 2, True, 1.2),
    5: (0.0, 3, 2, True, 3.2),
}


# 숫자는 NPC끼리 붙여 고른 값이다
TUNE = {"first": 0.76, "decay": 0.7, "hope": 1.15, "base": 0.1, "keen": 1.4, "last": 1.5}


@lru_cache(maxsize=None)
def need(stack, kind):
    """stack이 kind가 되기까지 더 놓을 토큰 수. 안 되면 9."""
    return min((len(g) - len(stack) for g in GOALS[kind] if g.startswith(stack)), default=9)


def choose(game, seat, level, rng):
    if game.offers[seat]:
        return {"type": "spirit", "card": rng.choice(game.offers[seat])}
    me = game.lands[seat]
    homes = [(h, cells) for h in me["held"] if (cells := game.homes(me, h))]
    if level <= 1:
        return _beginner(game, me, homes, rng)
    mind = Mind(game, me, level, rng)
    if homes and not (level == 2 and rng.random() < 0.4 and game.hand):
        settle = mind.settle(homes)
        if settle:
            return settle
    if game.took is None:
        return mind.draft() or mind.take()
    if game.hand:
        return mind.plan(game.hand)[1]
    return mind.draft() or {"type": "end"}


def _beginner(game, me, homes, rng):
    if homes and rng.random() < 0.7:
        held, cells = rng.choice(homes)
        return {"type": "settle", "card": held[0], "cell": rng.choice(cells)}
    if game.took is None:
        return {"type": "tokens", "spot": rng.choice([i for i, m in enumerate(game.market) if m])}
    if game.hand:
        token = rng.choice(game.hand)
        return {"type": "place", "token": token,
                "cell": rng.choice([c for c in range(len(me["stacks"])) if game.fits(me, token, c)])}
    if not game.drafted and len(me["held"]) < 4 and any(game.row) and rng.random() < 0.6:
        return {"type": "card", "spot": rng.choice([i for i, c in enumerate(game.row) if c])}
    return {"type": "end"}


class Mind:
    def __init__(self, game, me, level, rng):
        self.game, self.me, self.rng = game, me, rng
        self.noise, self.width, self.depth, self.hope, self.empty = PROFILE[level]
        self.stacks = me["stacks"]
        self.near = land.LANDS[game.board].near
        self.cards = [self.card(h) for h in me["held"]]
        # 남은 차례를 빈칸과 주머니로 어림한다
        self.turns = 0 if game.last_round else max(0, min(
            len(game.bag) / 3 / (3 if game.players == 1 else game.players), (self.stacks.count("") - 2) / 1.9))

    def card(self, held):
        """(무늬를 놓는 방법들, 앞으로 놓을 동물의 점수들, 막힌 칸들)"""
        card, placed = CARDS[held[0]], held[1]
        me = self.me
        if card["group"] == "shrine":
            return card, [], None
        worth = [b - a for a, b in zip((0, *card["values"]), card["values"])][placed:]
        if card["group"] == "spirit":
            worth = [9]
        taken = me["notes"] if card["group"] == "whisper" else me["cubes"]
        if card["group"] == "whisper":
            worth = [3] * len(worth)
        full = {**me["cubes"], **me["notes"], **me["towers"]}
        ways = []
        for way in land.spots(self.game.board, card["pattern"], card["mirror"]):
            if way[0][0] in taken:
                continue
            for c, kind in way:
                if c in full and (c in me["towers"] or need(self.stacks[c], kind)):
                    break
                if need(self.stacks[c], kind) == 9:
                    break
            else:
                ways.append(way)
        return card, worth, ways

    def promise(self, card, stacks):
        """들고 있는 카드에서 앞으로 얻을 점수의 어림."""
        info, worth, ways = card
        if ways is None:
            return self.shrine(info, stacks)
        if not worth or not self.depth:
            return 0
        best = {}
        for way in ways:
            lack = 0
            for c, kind in way:
                lack += need(stacks[c], kind)
                if lack > 5:
                    break
            else:
                home = way[0][0]
                if lack < best.get(home, 9):
                    best[home] = lack
        total, spent, budget = 0, 0, self.turns * 3 + 0.5
        for value, lack in zip(worth, sorted(best.values())[:self.depth]):
            spent += lack
            if spent > budget and lack:
                break
            total += value * (0.97 if not lack else TUNE["first"] * TUNE["decay"] ** (spent - 1))
        return total

    def shrine(self, info, stacks):
        order, best = info["order"], 0
        for c, stack in enumerate(stacks):
            if stack and order.startswith(stack) and c not in self.me["cubes"] and c not in self.me["notes"]:
                around = 3 * sum(stacks[n][-1:] in tuple(info["pair"]) for n in self.near[c]) + 4
                lack = 4 - len(stack)
                if lack <= self.turns * 3:
                    best = max(best, around * 0.75 ** lack)
        return best

    def value(self, stacks):
        game, me = self.game, self.me
        towers = me["towers"]
        parts = land.landscape(game.board, stacks, towers)
        total = sum(p[0] for p in parts.values())
        if towers:
            total += 3 * sum(stacks[n][-1:] in tuple(CARDS[t[0]]["pair"]) for c, t in towers.items() for n in self.near[c])
        for card in self.cards:
            total += self.promise(card, stacks)
        blank = stacks.count("")
        if self.hope and self.turns > 0:
            fade = min(1, self.turns / 4)
            soon = sum(HOPE.get(SHAPES.get(s), 0) for s in stacks if s)
            fields = sum(s == "F" for s in stacks) - len(parts["field"][1])
            soon += 1.8 * fields
            homes = parts["house"][1]
            for c, s in enumerate(stacks):
                if len(s) == 2 and s[1] == "H" and c not in homes:
                    soon += 0.9 * len({stacks[n][-1:] for n in self.near[c]} - {""})
            total += soon * fade * TUNE["hope"]
            done = [CARDS[c]["effect"] for c in me["done"] if c[0] == "s"]
            for h in me["held"]:
                if h[0][0] == "s":
                    done.append(CARDS[h[0]]["effect"])
            for effect in done:
                total += 0.7 * self.game.blessing(self.game.turn, effect, parts)
        return total + self.empty * min(blank, 12) * (1 if self.turns > 0 else 0)

    def jitter(self):
        return self.rng.random() * self.noise

    def plan(self, tokens, width=None):
        """토큰들을 놓는 가장 좋은 길. (값, 첫 행동)"""
        game, me = self.game, self.me
        width = width or self.width
        beam = [(0, self.stacks, tuple(tokens), None)]
        for _ in range(len(tokens)):
            grown, seen = [], set()
            for _, stacks, left, first in beam:
                for token in dict.fromkeys(left):
                    rest = list(left)
                    rest.remove(token)
                    bare = False
                    for c, stack in enumerate(stacks):
                        if c in me["cubes"] or c in me["notes"] or c in me["towers"]:
                            continue
                        new = stack + token
                        if new not in SHAPES and not any(
                                h[2] is None and h[0]["order"].startswith(new) for h in self.cards):
                            continue
                        if not stack and not self.linked(stacks, c):
                            if bare:
                                continue  # 외딴 빈칸은 하나만 본다
                            bare = True
                        after = stacks[:c] + [new] + stacks[c + 1:]
                        key = tuple(after)
                        if key in seen:
                            continue
                        seen.add(key)
                        grown.append((self.value(after) + self.jitter(), after, tuple(rest),
                                      first or {"type": "place", "token": token, "cell": c}))
            if not grown:
                break
            grown.sort(key=lambda g: -g[0])
            beam = grown[:width]
        return beam[0][0], beam[0][3]

    def linked(self, stacks, c):
        return any(stacks[n] for n in self.near[c])

    def take(self):
        found = []
        for i, tokens in enumerate(self.game.market):
            if tokens:
                found.append((self.plan(tokens, 1)[0], i))
        return {"type": "tokens", "spot": max(found)[1]}

    def settle(self, homes):
        best = None
        for held, cells in homes:
            whisper = CARDS[held[0]]["group"] == "whisper"
            for c in cells:
                stack = self.stacks[c]
                bonus = 3 if whisper and c in self.me["cubes"] or not whisper and c in self.me["notes"] else 0
                if c in self.me["towers"]:
                    bonus = 1
                # 더 키울 수 있는 칸을 막으면 손해다
                loss = 0 if len(stack) == 3 or stack[-1] in "WFLH" else 1.2
                near_loss = 0.1 * sum(not self.stacks[n] for n in self.near[c])
                score = bonus - loss - near_loss + self.jitter() * 0.3
                if best is None or score > best[0]:
                    best = score, held[0], c
        return {"type": "settle", "card": best[1], "cell": best[2]}

    def draft(self):
        """고를 만한 카드가 있으면 고른다."""
        game, me = self.game, self.me
        free = 4 - len(me["held"])
        if free < 1 or self.turns < 1:
            return None
        depth, self.depth = self.depth, max(self.depth, 1)
        try:
            if not game.drafted:
                found = []
                for i, c in enumerate(game.row):
                    if not c:
                        continue
                    card = self.card([c, 0])
                    sure = self.promise(card, self.stacks) if depth else sum(card[1]) * 0.3
                    found.append((sure + TUNE["base"] * sum(card[1]) + self.jitter(), i))
                if found and max(found)[0] > (TUNE["keen"] if free > 1 else TUNE["last"]):
                    return {"type": "card", "spot": max(found)[1]}
            if not game.shrined and free > 1 and depth and self.turns >= 2.5 and not any(h[2] is None for h in self.cards):
                found = [(self.shrine(CARDS[c], self.stacks) + self.jitter() * 0.3, i)
                         for i, c in enumerate(game.shrines) if c]
                if found and max(found)[0] > 3:
                    return {"type": "shrine", "spot": max(found)[1]}
        finally:
            self.depth = depth
        return None
