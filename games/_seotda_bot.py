"""섯다 NPC. 자기 패와 모두가 본 베팅만으로 정한다.

  1 패와 거의 상관없이 따라간다
  2 패가 좋은지만 어림한다
  3 이길 확률과 낼 칩을 견준다. 허세가 없다
  4 가끔 허세를 부리고, 좋은 패로 크게 올린다
  5 올린 사람의 패가 좋을 것까지 헤아린다
"""
from functools import lru_cache
from itertools import combinations

from ._hwatu import KINDS

DECK = [m * 4 + i for m in range(10) for i in (0, 1)]
TRAITS = {2: (.22, 0, 0), 3: (.1, 0, 0), 4: (.05, .07, .5), 5: (.02, .09, 1)}  # 흔들림, 허세, 상대 읽기


@lru_cache(None)
def odds(a, b, floor):
    """(a, b)가 모르는 두 장을 이길 확률. floor보다 약한 패는 상대가 이미 죽었다고 본다."""
    from .seotda import judge, rank
    win = total = 0
    for other in combinations([c for c in DECK if c not in (a, b)], 2):
        if floor and rank(other)[0] < floor and rank(other)[2] is None:
            continue
        total += 1
        winners, _ = judge({0: (a, b), 1: other})
        win += 1 / len(winners) if 0 in winners else 0
    return win / total if total else .5


@lru_cache(None)
def first(a):
    """한 장만 봤을 때 상대 한 명을 이길 확률(가벼운 어림)."""
    rest = [c for c in DECK if c != a]
    good = sorted((odds(min(a, b), max(a, b), 0) for b in rest), reverse=True)
    return sum(good) / len(good)


def choose(v, seat, level, rng):
    if v["phase"] == "result":
        return {"type": "next"} if seat not in v["ready"] else None
    return {"type": "bet", "say": say(v, seat, level, rng)}


def say(v, seat, level, rng):
    menu, hand = v["menu"], sorted(v["hand"])
    stay = "call" if "call" in menu else "check"
    if level == 1:
        x = rng.random()
        if x < .12 and "die" in menu:
            return "die"
        ups = [m for m in ("bbing", "quarter", "double") if m in menu]
        return rng.choice(ups) if ups and x > .8 else stay
    blur, bluff, reading = TRAITS[level]
    rivals = [s for s in v["alive"] if s != seat]
    if len(hand) == 1:
        # 첫 장: 광과 낮은 달은 족보가 많다
        chance = [first(hand[0]) + (.03 if KINDS[hand[0]] == "g" else 0)] * len(rivals)
    else:
        chance = []
        for s in rivals:
            floor = round(reading * min(9, 4 * v["raises"][s] + (2 if s == v["raiser"] else 0)))
            chance.append(odds(*hand, floor))
    p = 1.0
    for x in chance:
        p *= x
    p = min(.99, max(.01, p + rng.gauss(0, blur)))
    cost, pot, stack = menu.get("call", 0), v["pot"], v["chips"][seat]
    fair = 1 / (len(rivals) + 1)
    ups = [m for m in ("half", "quarter", "double", "bbing") if m in menu]
    strong = p > (.62 if len(hand) == 2 else .6) ** (len(rivals) ** .6)
    if strong and ups:
        if level == 5 and p > .93 and "allin" in menu and rng.random() < .25:
            return "allin"
        if level >= 4 and rng.random() < .12:
            return stay  # 좋은 패를 숨긴다
        return ups[0] if level > 2 else rng.choice(ups)
    if ups and p > fair and rng.random() < .35 and v["raiser"] is None:
        return ups[-1]
    if bluff and ups and rng.random() < bluff / len(rivals) and cost * 6 < stack:
        return ups[0]
    if not cost:
        return stay
    more = .04 if len(hand) == 1 else 0  # 두 장째에서 나아질 몫
    price = cost / (pot + cost)
    careful = .05 * (cost > stack * .4)
    return stay if p + more > price + careful else "die"
