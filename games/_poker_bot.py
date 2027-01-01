"""포커 NPC. 그 자리의 사람이 알 수 있는 것만 쓴다: 내 패, 보이는 카드, 모두가 한 베팅.

남은 카드를 여러 번 상상해 나눠 보고(simulate), 콜과 레이즈마다 평균 몇 칩을 버는지(worth) 비교한다.
단계가 오를수록
  1 패를 거의 안 보고 잘 따라온다
  2 내 패만 보고, 걸면 잘 받아 준다
  3 이길 확률과 받을 값을 견주지만 자주 흔들리고, 상대가 세게 나와도 덜 믿는다
  4 상대가 세게 나온 만큼 좋은 패로 여기고, 죽일 수 있을 때는 블러핑도 한다
  5 더 많이 상상하고, 상대가 잘 죽는지 잘 올리는지 버릇까지 읽는다
"""
import math
from bisect import bisect_left
from itertools import accumulate

from ._poker_hands import value

# heat: 상대의 베팅을 얼마나 믿나, fear: 상대가 죽어 줄 거라 보는 정도, blur: 흔들림, risk: 칩을 많이 거는 것을 꺼리는 정도
# wary: 되치기를 조심하는 정도, draws: 커질 수 있는 패까지 헤아리나, meek: 먼저 올리기를 망설이는 정도, love: 그냥 따라가고 싶은 마음
TRAITS = {
    2: {"sims": 60, "heat": 0.0, "fear": 0.0, "blur": 0.28, "noise": 0.14, "habit": False, "love": 0.08, "risk": 0.30, "wary": 0, "draws": False, "meek": 0.3},
    3: {"sims": 90, "heat": 0.35, "fear": 0.45, "blur": 0.22, "noise": 0.10, "habit": False, "love": 0.03, "risk": 0.28, "wary": 0, "draws": False, "meek": 0.15},
    4: {"sims": 140, "heat": 1.0, "fear": 0.9, "blur": 0.13, "noise": 0.07, "habit": False, "love": 0.0, "risk": 0.22, "wary": 0.15, "draws": False, "meek": 0.05},
    5: {"sims": 260, "heat": 1.3, "fear": 0.7, "blur": 0.025, "noise": 0.0, "habit": True, "love": 0.0, "risk": 0.18, "wary": 0.3, "draws": True, "meek": 0},
}
POOL = 110  # 상대마다 상상해 두는 숨은 패의 수

# 처음 두 장이 아무 패 하나를 이기는 비율(%). 2-2, 3-2, 3-2 같은 무늬, 3-3, 4-2, … 순서
_WIN = [
    50, 32, 36, 54, 34, 37, 36, 39, 57, 35, 38, 36, 40, 38, 42, 61, 35, 38, 37, 39, 38, 41, 40, 43, 64, 34, 39, 37,
    40, 39, 41, 40, 43, 43, 45, 66, 36, 41, 37, 41, 39, 43, 40, 44, 44, 47, 44, 48, 69, 39, 43, 40, 44, 40, 44, 42,
    45, 44, 48, 46, 50, 49, 51, 72, 42, 46, 43, 45, 42, 48, 45, 47, 46, 49, 47, 50, 50, 53, 52, 55, 75, 43, 47, 45,
    49, 47, 49, 47, 50, 48, 51, 50, 52, 50, 53, 53, 55, 55, 58, 78, 48, 51, 49, 52, 49, 53, 50, 53, 51, 53, 51, 55,
    54, 55, 55, 58, 58, 60, 58, 60, 80, 52, 54, 51, 55, 52, 55, 53, 57, 55, 56, 55, 57, 56, 59, 58, 59, 60, 62, 61,
    62, 61, 62, 82, 56, 56, 56, 59, 56, 59, 56, 59, 58, 60, 58, 60, 59, 61, 61, 62, 63, 64, 65, 66, 65, 66, 66, 68,
    85,
]
START = {}
_at = iter(_WIN)
for _hi in range(13):
    for _lo in range(_hi + 1):
        for _suited in (0,) if _hi == _lo else (0, 1):
            START[_hi, _lo, _suited] = next(_at)


def start_value(cards):
    a, b = cards
    hi, lo = max(a >> 2, b >> 2), min(a >> 2, b >> 2)
    return START[hi, lo, int(hi != lo and a & 3 == b & 3)]


def choose(game, seat, level, rng):
    """seat가 할 행동(act에 넣을 dict)."""
    if game.phase == "choice":
        return pick(game.cards[seat], level, rng)
    moves = game.moves()
    if level == 1:
        return simple(game, seat, moves, rng)
    traits = TRAITS[level]
    sims = simulate(game, seat, traits, rng)
    pot = sum(game.put)
    scale = about(pot, game)
    options = []
    if moves["check"]:
        options.append((worth(game, seat, game.high, sims, traits), {"type": "check"}))
    else:
        options.append((0.0, {"type": "fold"}))
        gain = worth(game, seat, game.high, sims, traits)
        options.append((gain + traits["love"] * scale, {"type": "call"}))
    for to in sizes(game, seat, moves, pot):
        meek = traits["meek"] * (scale + to - game.high)
        options.append((worth(game, seat, to, sims, traits) - meek, {"type": "raise", "to": to}))
    top = max(gain for gain, _ in options)
    weights = [math.exp(max(-40.0, (gain - top) / (traits["blur"] * scale))) for gain, _ in options]
    action = rng.choices([a for _, a in options], weights)[0]
    return with_power(action, game, pot, rng)


def about(pot, game):
    """흔들림의 크기. 판돈이 아주 커지면 누구나 신중해지므로 더 늘리지 않는다."""
    return min(pot + game.small * 2, game.small * 50)


def with_power(action, game, pot, rng):
    """칩을 던지는 세기. 크게 걸수록 세게 보이지만 늘 그렇지는 않다."""
    if action["type"] == "raise":
        big = (action["to"] - game.high) / max(pot, 1)
        action["power"] = max(0, min(2, int(big * 1.5 + rng.random())))
    return action


def simple(game, seat, moves, rng):
    hand = value(game.cards[seat] + game.board) >> 20
    if rng.random() < (0.3 if hand >= 2 else 0.08):
        ups = [m["to"] for m in moves["named"]] or ([moves["min"]] if moves["min"] else [])
        if ups:
            return {"type": "raise", "to": rng.choice(ups)}
    if moves["check"]:
        return {"type": "check"}
    heavy = moves["call"] / (game.stacks[seat] + 1)  # 가진 칩을 많이 넣어야 하면 조금 겁낸다
    stay = 0.82 + 0.12 * hand - 0.55 * heavy
    return {"type": "call" if rng.random() < stay else "fold"}


def sizes(game, seat, moves, pot):
    """견주어 볼 레이즈 크기들."""
    if moves["named"]:
        return [m["to"] for m in moves["named"]]
    if moves["min"] is None:
        return []
    low, top = moves["min"], moves["max"]
    after_call = pot + moves["call"]
    parts = (0.5, 1.0) if game.street else (0.75, 1.1)
    wanted = {game.high + int(after_call * part) // 10 * 10 for part in parts}
    result = {min(max(low, to), top) for to in wanted}
    if top - game.high <= after_call * 2:
        result.add(top)
    return sorted(result)


def simulate(game, seat, traits, rng):
    """남은 카드를 여러 번 나눠 본다. [(내 세기, {상대: (지금 패의 등수 0~1, 끝의 세기)})]"""
    seven, mine, board = game.seven, game.cards[seat], game.board
    rivals = [i for i in range(game.players) if i != seat and game.inn[i]]
    opens = {i: game.open_cards(i) for i in range(game.players) if i != seat}
    known = {*mine, *board, *(c for cards in opens.values() for c in cards)}
    deck = [c for c in range(52) if c not in known]
    size = len(mine)
    hidden = size - len(opens[rivals[0]]) if seven else 2
    shared = None
    pools = {}
    for i in rivals:
        if shared is None or seven:
            hands = [rng.sample(deck, hidden) for _ in range(POOL)]
            if seven or board:
                face = opens[i] + board
                values = [value(h + face, seven) for h in hands]
                if traits["draws"] and len(face) + hidden < 7:
                    values = hopeful(hands, face, values, deck, seven, rng)
            else:
                values = [start_value(h) for h in hands]
            order = sorted(values)
            shared = hands, [(bisect_left(order, v) + order.count(v) / 2) / POOL for v in values]
        hands, ranks = shared
        trust = traits["heat"] * game.heat[i]
        if traits["habit"]:
            trust *= loose(game.habits[i])
        pools[i] = hands, ranks, list(accumulate(0.05 + p ** (1.5 * trust) for p in ranks))
    result = []
    for _ in range(traits["sims"]):
        used, drawn = set(), {}
        for i in rivals:
            hands, ranks, weights = pools[i]
            for _ in range(8):
                k = bisect_left(weights, rng.random() * weights[-1])
                if used.isdisjoint(hands[k]):
                    break
            else:
                continue
            used.update(hands[k])
            drawn[i] = hands[k], ranks[k]
        need = (7 - size) * (len(rivals) + 1) if seven else 5 - len(board)
        rest = []
        while len(rest) < need:
            c = deck[int(rng.random() * len(deck))]
            if c not in used:
                used.add(c)
                rest.append(c)
        if seven:
            n = 7 - size
            me = value(mine + rest[:n], True)
            end = {i: (p, value(h + opens[i] + rest[n * (k + 1):n * (k + 2)], True)) for k, (i, (h, p)) in enumerate(drawn.items())}
        else:
            full = board + rest
            me = value(mine + full)
            end = {i: (p, value(h + full)) for i, (h, p) in drawn.items()}
        result.append((me, end))
    return result


def hopeful(hands, face, values, deck, seven, rng):
    """지금은 약해도 커질 수 있는 패(플러시나 스트레이트를 기다리는 패)를 높이 친다."""
    need = 7 - len(face) - len(hands[0])
    totals = [0.0] * len(hands)
    for _ in range(5):
        rest = rng.sample(deck, need)
        ends = [value(h + face + rest, seven) if need and not set(h) & set(rest) else v for h, v in zip(hands, values)]
        order = sorted(ends)
        for k, v in enumerate(ends):
            totals[k] += bisect_left(order, v)
    return totals


def loose(habit):
    """자주 올리는 사람의 레이즈는 덜 믿고, 드물게 올리는 사람의 것은 더 믿는다."""
    rate = (habit["raise"] + 2) / (habit["hands"] + 5)
    return max(0.45, min(1.5, 0.45 / rate))


def shy(habit):
    """걸면 잘 죽는 사람일수록 크다."""
    faced = habit["fold"] + habit["call"] + habit["raise"] * 0.5
    return max(0.4, min(1.6, (habit["fold"] + 3) / (faced + 6) / 0.5))


def worth(game, seat, to, sims, traits):
    """이번 바퀴에 to까지 냈을 때, 죽는 것에 견주어 평균 몇 칩을 버는가."""
    mine = min(game.stacks[seat], to - game.bets[seat])
    total = game.put[seat] + mine
    raising = to > game.high
    pot = sum(game.put) + mine
    owes, fixed = {}, 0
    for i in range(game.players):
        if i == seat:
            continue
        fixed += min(game.put[i], total)
        if game.inn[i]:
            more = max(0, min(to - game.bets[i], game.stacks[i]))
            limit = 0.0
            if more:
                price = more / (pot + more)
                deep = more / (game.stacks[i] + game.put[i])  # 가진 칩을 많이 걸어야 할수록 좋은 패로만 받는다
                limit = (price * 1.3 + 0.04 + 0.35 * deep * (1 - price)) * traits["fear"]
                if traits["habit"]:
                    limit *= shy(game.habits[i])
            owes[i] = limit, min(game.put[i] + more, total) - min(game.put[i], total), game.put[i] + more
    # 거는 바퀴가 더 남았으면 먼저 나선 쪽이 유리하다
    keep = 1.0 if raising or game.street == game.last_street else 0.94
    open_end = game.street < game.last_street and mine < game.stacks[seat]
    won = 0.0
    for me, rivals in sims:
        prize, best, ties, reach = fixed + total, -1, 0, 0
        for i, (rank, end) in rivals.items():
            limit, extra, put = owes[i]
            if rank < limit:
                reach = max(reach, game.put[i])
                continue
            prize += extra
            reach = max(reach, put)
            if end > best:
                best, ties = end, 1
            elif end == best:
                ties += 1
        back = max(0, total - reach)  # 아무도 받지 않은 만큼은 돌아온다
        prize -= back
        share = 1.0 if me > best else 1 / (ties + 1) if me == best else 0.0
        if raising and open_end and any(rank > 0.9 for rank, _ in rivals.values()):
            share *= 1 - traits["wary"]  # 아주 좋은 패에게는 되치기를 당한다
        won += back + prize * share * keep
    gain = won / len(sims) - mine - traits["risk"] * mine * mine / (game.stacks[seat] + game.put[seat])
    return gain + traits["noise"] * about(pot, game) * (hash((game.serial, seat, to)) % 200 / 100 - 1)


def pick(hand, level, rng):
    """세븐 포커에서 버릴 카드와 보여 줄 카드."""
    options = []
    for drop in range(4):
        kept = [k for k in range(4) if k != drop]
        ranks = sorted(hand[k] >> 2 for k in kept)
        suits = [hand[k] & 3 for k in kept]
        score = ranks[-1] + ranks[1] * 0.3
        twin = None
        if ranks[0] == ranks[2]:
            score += 120
        elif ranks[1] in (ranks[0], ranks[2]):
            twin = ranks[1]
            score += 35 + 2 * twin
        else:
            span = ranks[2] - ranks[0]
            score += 14 if span <= 4 else 0
        score += {1: 22, 2: 4, 3: 0}[len(set(suits))]
        for show in kept:
            rank = hand[show] >> 2
            hide = -8 if rank == twin else 0  # 페어는 숨긴다
            options.append((score + (hide + rank * 0.2 if level >= 3 else rank * 0.5), drop, show))
    if level == 1:
        _, drop, show = rng.choice(options)
    else:
        _, drop, show = max(options, key=lambda o: o[0] + rng.random() * (12 if level == 2 else 2))
    return {"type": "pick", "drop": drop, "open": show}
