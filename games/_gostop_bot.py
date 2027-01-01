"""고스톱 NPC. view(seat)에 보이는 것만으로 정한다.

  1 짝이 맞는 패를 대충 낸다
  2 지금 먹을 수 있는 가장 좋은 패를 고르지만 자주 흔들린다
  3 뒤집을 패까지 헤아린다
  4 다음 사람에게 좋은 패를 내주지 않으려 한다
  5 남은 패를 여러 번 상상으로 쳐 보고 고른다
고와 스톱은 4단계부터 상상으로 쳐 본 결과로 정한다.
"""
import math

from ._hwatu import BLUE, BONUS, CUP, GODORI, GRASS, JUNK, KINDS, RAIN, RED, month

BLUR = {2: .45, 3: .3, 4: .12, 5: .1}
SETS = ((GODORI, 5), (RED, 3), (BLUE, 3), (GRASS, 3))


def choose(v, seat, level, rng, options):
    phase = v["phase"]
    if phase == "result":
        return {"type": "next"} if seat not in v["ready"] else None
    if phase == "join":
        return {"type": "join", "in": wants_in(v, level, rng)}
    if phase == "go":
        return {"type": "go", "go": wants_go(v, seat, level, rng, options)}
    if phase == "choose":
        if level == 1:
            return {"type": "take", "card": rng.choice(v["choices"])}
        lost = [c for i, t in enumerate(v["took"]) if i != seat for c in t]
        mine = v["took"][seat]
        return {"type": "take", "card": max(v["choices"], key=lambda c: worth([*mine, v["drawn"], c], lost))}
    return play(v, seat, level, rng, options)


def wants_in(v, level, rng):
    if level == 1:
        return rng.random() < .8
    hand, floor = v["hand"], {month(c) for c in v["table"]}
    quality = sum(.5 * (month(c) in floor) + {"g": .8, "y": .3, "t": .3, "p": .1}[KINDS[c]] + .6 * (c in BONUS) for c in hand)
    return quality > 2.9 + rng.uniform(-1, 1) * (5 - level) * .3


# ── 패 내기 ───────────────────────────────────────────
def moves(v, seat, shake=True):
    """(행동, 낸 패들, 바닥에서 먹을 패들)"""
    hand, out = v["hand"], []
    for c in hand:
        if c in BONUS:
            return [({"type": "play", "card": c}, [c], [])]  # 보너스 패는 아낄 까닭이 없다
        m = month(c)
        same, pile = [x for x in hand if month(x) == m], [x for x in v["table"] if month(x) == m]
        act = {"type": "play", "card": c}
        if len(same) == 3 and len(pile) == 1:
            if c == same[0]:
                out.append(({**act, "bomb": True}, same, pile))
            continue
        if len(same) == 3 and shake and m not in v["shakes"][seat]:
            act["shake"] = True
        if len(pile) == 2:
            out += [({**act, "take": t}, [c], [t]) for t in pile]
        else:
            out.append((act, [c], pile))
    if v["blanks"][seat]:
        out.append(({"type": "blank"}, [], []))
    return out


def play(v, seat, level, rng, options):
    found = moves(v, seat, shake=level > 1 or rng.random() < .5)
    if len(found) == 1:
        return dress(found[0][0], rng)
    if level == 1:
        pairs = [m for m in found if m[2]]
        return dress(rng.choice(pairs if pairs and rng.random() < .6 else found)[0], rng)
    values = [value(v, seat, level, cards, got) for _, cards, got in found]
    if level == 5 and max(v["left"]) < 10:
        order = sorted(range(len(found)), key=lambda i: -values[i])[:3]
        near = [i for i in order if values[i] > values[order[0]] - .6]
        if len(near) > 1:
            total = {i: 0.0 for i in near}
            for _ in range(14):
                seed = rng.random()
                for i in near:
                    total[i] += imagine(v, seat, options, seed, found[i][0])
            for i in near:
                values[i] += max(-.8, min(.8, total[i] / 14 * .12))
            return dress(found[max(near, key=lambda i: values[i])][0], rng)
    top = max(values)
    weights = [math.exp(max(-50, (x - top) / BLUR[level])) for x in values]
    return dress(rng.choices(found, weights)[0][0], rng)


def dress(action, rng):
    return {**action, "force": rng.choice((0, 1, 1, 2))} if action["type"] == "play" else action


def worth(cards, lost):
    """먹은 패의 값: 지금 점수에 앞으로 날 점수의 기대를 더한다."""
    g = y = t = p = 0
    for c in cards:
        k = KINDS[c]
        if k == "p":
            p += JUNK[c]
        elif k == "t":
            t += 1
        elif k == "y":
            y += 1
        else:
            g += 1
    total = 0.0
    if CUP in cards:
        p += 1
    for group, points in SETS:
        have = sum(c in cards for c in group)
        if have == 3:
            total += points
        elif have and not any(c in lost for c in group):
            total += points * (.15 if have == 1 else .5)
    gone = sum(KINDS[c] == "g" for c in lost)
    if g >= 3:
        total += 15 if g == 5 else 4 if g == 4 else 2 if RAIN in cards else 3
    elif gone <= 2:
        total += (0, .4, 1.3)[g]
    total += (.2 * y if y < 5 else y - 4 + .2) + (.2 * t if t < 5 else t - 4 + .2)
    total += .17 * p if p < 10 else p - 9 + .8
    return total + (.1 * p if p < 6 else .6)


def value(v, seat, level, cards, got):
    """이 수를 두었을 때 내 몫이 얼마나 느는가."""
    mine = v["took"][seat]
    lost = [c for i, t in enumerate(v["took"]) if i != seat for c in t]
    floor = [c for c in v["table"] if c not in got]
    m = month(cards[0]) if cards else None
    pile = [c for c in v["table"] if month(c) == m]
    rivals = [s for s in range(len(v["left"])) if s != seat and s not in v["resting"]]
    junk = .25 * len(rivals)  # 피 한 장을 뺏어 오는 값
    now = [*mine, *cards, *got] if got else mine
    base = worth(now, lost) + junk * (len(cards) == 3) + junk * (len(got) == 3) * (2 if v["stacks"].get(m) == seat else 1)
    if len(cards) == 1 and not got:
        floor.append(cards[0])
    if level == 2:
        return base - .1 * (not got) * (KINDS[cards[0]] != "p" if cards else 0)
    seen = {*v["hand"], *v["table"], *(c for t in v["took"] for c in t)}
    unseen = [c for c in range(48) if c not in seen]
    total = 0.0
    piles = {}
    for c in floor:
        piles.setdefault(month(c), []).append(c)
    for f in unseen:
        n = month(f)
        if n == m and len(pile) == 1 and len(cards) == 1:
            total += worth(mine, lost) - .8  # 싸면 먹으려던 것도 못 먹는다
        elif n == m and len(pile) == 2:
            total += worth([*mine, *cards, f, *pile], lost) + junk
        else:
            there = piles.get(n)
            if not there:
                total += base
            elif len(there) == 2:
                total += max(worth([*now, f, c], lost) for c in there)
            else:
                total += worth([*now, f, *there], lost) + junk * (len(there) == 3 or there == cards)
    result = total / max(1, len(unseen))
    if level >= 4:
        # 다음 사람들이 바닥에서 집어 갈 만한 것
        risk = 0.0
        for k, s in enumerate(sorted(rivals, key=lambda s: (s - seat) % len(v["left"]))):
            theirs = v["took"][s]
            others = [c for i, t in enumerate(v["took"]) if i != s for c in t]
            plain = worth(theirs, others)
            for n, there in piles.items():
                keys = sum(month(c) == n for c in unseen)
                if keys:
                    chance = 1 - (1 - v["left"][s] / max(1, len(unseen))) ** keys
                    risk += chance * (worth([*theirs, *(there if len(there) != 2 else there[:1])], others) - plain) * (.35 if k == 0 else .2)
        result -= risk
        # 마지막 한 장이 내 손에만 있는 짝은 서두르지 않아도 된다
        if got and m and not any(month(c) == m for c in unseen) and len(cards) == 1:
            result -= .25
    return result


# ── 고 또는 스톱 ──────────────────────────────────────
def wants_go(v, seat, level, rng, options):
    left = v["left"][seat] + v["blanks"][seat]
    if level == 1:
        return rng.random() < .5
    if level == 2:
        return left >= 5 and rng.random() < .5
    if level == 3:
        near = max(s for i, s in enumerate(v["scores"]) if i != seat)
        return left >= 3 and near < v["goal"] - 2
    sure = sum(p["chips"] for p in v["offer"]["pays"])
    n = 24 if level == 4 else 40
    return sum(imagine(v, seat, options, rng.random(), {"type": "go", "go": True}) for _ in range(n)) / n > sure * 1.05


def imagine(v, seat, options, seed, first):
    """모르는 패를 아무렇게나 나눠 놓고 끝까지 쳐 본다. 내가 번 칩을 돌려준다."""
    import random

    from .gostop import Game
    rng, n = random.Random(seed), len(v["left"])
    g = Game.__new__(Game)
    g.players, g.options, g.rng = n, {**options, "rounds": 0}, rng
    g.over, g.winners, g.round, g.carry, g.dealer = False, [], 1, v["carry"], v["dealer"]
    g.no, g.log, g.chips = 0, [], [0] * n
    seen = {*v["hand"], *v["table"], *(c for t in v["took"] for c in t), *(c for e in v["extras"].values() for c in e)}
    if v["drawn"] is not None:
        seen.add(v["drawn"])
    hidden = [c for c in range(50 if options.get("bonus") else 48) if c not in seen]
    rng.shuffle(hidden)
    g.hands = [list(v["hand"]) if s == seat else [hidden.pop() for _ in range(v["left"][s])] for s in range(n)]
    g.stock = hidden
    g.table, g.spots = list(v["table"]), dict(v["spots"])
    g.stacks, g.extras = dict(v["stacks"]), {k: list(x) for k, x in v["extras"].items()}
    g.took = [list(t) for t in v["took"]]
    g.blanks, g.goes, g.go_score, g.last_go = list(v["blanks"]), list(v["goes"]), list(v["goScores"]), v["lastGo"]
    g.shakes, g.bombs = [list(s) for s in v["shakes"]], list(v["bombs"])
    g.ppeoks, g.turns = list(v["ppeoks"]), list(v["turns"])
    g.ready, g.result, g.choices, g.drawn, g.resting, g.sold = set(), None, [], None, v["resting"], None
    g.phase, g.turn, g.steal = v["phase"], seat, 0
    g.act(seat, first)
    while not g.over:
        s = g.turn
        g.act(s, quick(g, s, rng))
    return g.chips[seat]


PRICE = [{"g": 3, "y": 1.6, "t": 1.5, "p": 1}[k] for k in KINDS]
for _c, _n in JUNK.items():
    PRICE[_c] = _n
for _c in GODORI:
    PRICE[_c] = 2.3


def quick(g, s, rng):
    """상상 속의 모두가 쓰는 빠른 수."""
    if g.phase == "go":
        return {"type": "go", "go": False}
    if g.phase == "choose":
        return {"type": "take", "card": max(g.choices, key=PRICE.__getitem__)}
    hand = g.hands[s]
    if not hand:
        return {"type": "blank"}
    floor = {}
    for c in g.table:
        floor.setdefault(c // 4, []).append(c)
    top, act = -99, None
    for c in hand:
        if c >= 48:
            return {"type": "play", "card": c}
        pile = floor.get(c // 4)
        if not pile:
            x = -PRICE[c]
            take = None
        else:
            take = max(pile, key=PRICE.__getitem__) if len(pile) == 2 else None
            x = PRICE[c] + (PRICE[take] if take is not None else sum(PRICE[p] for p in pile))
        x += rng.random() * .5
        if x > top:
            top, act = x, {"type": "play", "card": c, "take": take}
    return act
