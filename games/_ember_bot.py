"""마지막 불씨 NPC.

모르는 것(뒤집힌 카드, 빠진 카드, 다음 장, 징표 더미, 상대의 숨은 동료)을 아무렇게나 다시 섞은
복사본에서 수를 두어 보고 형세를 견준다. 그래서 사람이 모르는 것은 NPC도 모른다.
  1 거의 아무렇게나  2 형세를 자주 잘못 본다  3 가끔 잘못 본다
  4 제대로 본다      5 상대의 다음 수까지 본다
"""
from ._ember_data import ALLIES, CARDS, TRACK

BLUR = {2: 5.0, 3: 2.0, 4: 0.3, 5: 0.0}
WIDE = 5  # 5단계가 상대의 대답까지 보는 후보 수
WORLDS = 2  # 5단계가 섞어 보는 횟수


class Dice:
    """복사본 안에서 장이 바뀔 때 쓰는 가벼운 무작위."""

    def __init__(self, rng):
        self.sample, self.choice = rng.sample, rng.choice


def twin(g):
    new = object.__new__(type(g))
    new.__dict__.update(g.__dict__)
    new.people = [{k: v[:] if type(v) is list else v for k, v in p.items()} for p in g.people]
    for name in ("units", "forts", "stacks"):
        setattr(new, name, [row[:] for row in getattr(g, name)])
    for name in ("pile", "sites", "decks", "discard", "buried", "blocks", "queue", "slots", "up", "charms", "winners"):
        setattr(new, name, getattr(g, name)[:])
    new.log = []
    return new


def imagine(g, seat, rng):
    """seat가 모르는 것을 다시 섞은 복사본."""
    new = twin(g)
    new.rng = Dice(rng)
    k, choosing = g.chapter, g.queue[0][0] if g.queue else None
    hidden = [i for i, c in enumerate(g.slots) if c is not None and not g.up[i]]
    if choosing != "revive":  # 버린 카드를 고르는 중이면 빠진 카드까지 본 것이다
        out = [c for c in g.buried if CARDS[c]["chapter"] == k]
        mixed = rng.sample(out + [g.slots[i] for i in hidden], len(out) + len(hidden))
        for i in hidden:
            new.slots[i] = mixed.pop()
        new.buried = [c for c in g.buried if CARDS[c]["chapter"] != k] + mixed
    for later in range(k + 1, 3):
        new.decks[later] = rng.sample(g.decks[later], 23)
    new.pile = rng.sample(g.pile, len(g.pile))
    if choosing != "token":  # 고르는 중이면 이미 펼쳐 본 것이다
        new.stacks = [rng.sample(s, len(s)) for s in g.stacks]
    foe = new.people[1 - seat]
    if foe["hand"]:
        side = g.sides[1 - seat]
        gone = {e["ally"] for e in g.log if e["t"] == "ally"} | set(foe["out"])
        foe["hand"] = rng.sample([a for a in ALLIES if ALLIES[a]["side"] == side and a not in gone], len(foe["hand"]))
    return new


def moves(g):
    """지금 할 수 있는 행동들."""
    s = g.turn
    if g.queue:
        out = [{"type": "pick", "value": v} for v in g.choices()]
        if g.queue[0][0] == "move":
            out.append({"type": "pick", "value": None})
        return out
    if g.acted:
        return [{"type": "end"}] + [{"type": "ally", "ally": a} for a in g.callable(s)]
    out, purse, order = [], g.people[s]["coins"], g.order(s)
    if order:
        if not order[2] and g.card_price(s, g.slots[order[1]]) <= purse:
            out.append({"type": "take", "slot": order[1], "how": "play"})
        return [*out, {"type": "take", "slot": order[1], "how": "sell"}]
    for i, c in enumerate(g.slots):
        if c is not None and g.free(i):
            if g.card_price(s, c) <= purse:
                out.append({"type": "take", "slot": i, "how": "play"})
            out.append({"type": "take", "slot": i, "how": "sell"})
    out += [{"type": "site", "region": r} for r in g.sites
            if r not in g.people[s]["barred"] and g.site_price(s, r) <= purse]
    return out


TRIBE = (0, 0.8, 2.2, 4.2, 7.0, 11.5, 900)
LAND = (0, 0.8, 1.8, 3.0, 4.8, 7.8, 14.0, 900)
FIRST = (1.9, 1.3, 0.6, 0.2)
LONG = {"feather": 5.0, "pilgrim": 3.0, "muster": 2.8, "anywhere": 2.6, "guide": 2.2, "deed": 2.0, "peddler": 1.8,
        "stride": 2.0, "sage": 4.0, "market": 2.4, "march": 2.4, "escort": 3.0}
DENY = {"skill": 1.0, "coin": 0.8, "path": 1.8, "army": 1.6, "tribe": 2.0, "trick": 1.4}


def worth(g, s):
    """자리 s의 형세."""
    p, k = g.people[s], g.chapter
    left = sum(c is not None for c in g.slots) / 20 + 2 - k  # 남은 장 수
    total = min(p["coins"], 12) * 0.42 + max(0, p["coins"] - 12) * 0.1
    keen = min(1.0, 0.15 + left * 0.45)
    for n in p["skills"]:
        total += sum(FIRST[:n]) * keen
    total += len(p["choices"]) * 1.7 * keen
    total += len(p["links"]) * 0.45 * min(1, left / 2)
    # 길
    total += p["step"] * 0.55 + 15 * (p["step"] / TRACK) ** 3 - p["jam"] * 1.1
    # 부족
    count = min(6, g.tribes(s))
    total += TRIBE[count] * (0.35 + 0.65 * min(1, left / 1.2)) if count < 6 else 900
    total += sum(0.7 for n in p["tribes"] if n == 1) * min(1, left / 2)
    # 땅
    land = g.land(s)
    total += LAND[land] + land * max(0, 1.6 - left) * 2.2
    for r in range(7):
        n = g.units[s][r]
        if n:
            total += 0.35 * min(n, 3) + 0.1 * max(0, n - 3)
        if g.forts[s][r]:
            total += 1.1
    # 징표와 동료
    for t in p["tokens"]:
        total += LONG.get(t, 0) * (1 if t == "feather" else min(1, 0.2 + left * 0.45))
    if p["power"]:
        total += min(p["power"], 4) * 1.3 + 0.7 * (len(p["hand"]) + len(p["out"]) > 0)
    # 상대 동료에게 막힌 것
    total -= sum(0.6 + 1.6 * (p["tribes"][k] == 1) for k in p["locked"])
    total -= sum(1.2 for r in p["barred"] if r in g.sites) + 0.4 * sum(b[1] == s for b in g.blocks)
    order = g.order(s)
    if order:
        c = CARDS[g.slots[order[1]]]
        good = DENY[c["kind"]] + (c["kind"] == "tribe" and not p["tribes"][c["tribe"]])
        total -= 1.5 + good if order[2] else 2.5 - good / 2
    return total


def judge(g, me):
    if g.over:
        if len(g.winners) == 2:
            return 0
        return 1000 if g.winners == [me] else -1000
    tempo = 2.2 if g.turn == me else -2.2
    if g.again and g.turn == me:
        tempo += 2.5
    return worth(g, me) - worth(g, 1 - me) + tempo


def settle(g, me):
    """한 행동 뒤에 이어지는 선택을 눈앞의 형세가 가장 좋게 마친다."""
    for _ in range(12):
        if g.over or g.turn != me or not (g.queue or g.acted):
            break
        if not g.queue:
            g.act(me, {"type": "end"})
            break
        best = None
        for m in moves(g):
            t = twin(g)
            t.act(me, m)
            v = judge(t, me)
            if best is None or v > best[0]:
                best = v, t
        g = best[1]
    return g


def after(g, seat, move):
    t = twin(g)
    t.act(seat, move)
    return settle(t, seat)


def reply(g, me):
    """상대가 가장 좋은 대답을 한 뒤의 형세."""
    if g.over or g.turn == me:
        return judge(g, me) + (0 if g.over else 1.5)
    foe = 1 - me
    # 팔기는 값이 비슷하므로 하나만 본다
    options, sold = [], False
    for m in moves(g):
        if m.get("how") == "sell":
            if sold:
                continue
            sold = True
        options.append(m)
    return min((judge(after(g, foe, m), me) for m in options), default=judge(g, me))


def choose(g, seat, level, rng):
    options = moves(g)
    if len(options) == 1:
        return options[0]
    if level == 1:
        keen = [m for m in options if m.get("how") != "sell" and m["type"] != "end"]
        return rng.choice(keen if keen and rng.random() < 0.7 else options)
    worlds = [imagine(g, seat, rng) for _ in range(WORLDS if level == 5 else 1)]
    scores = [sum(judge(after(w, seat, m), seat) for w in worlds) / len(worlds) + rng.gauss(0, BLUR[level])
              for m in options]
    order = sorted(range(len(options)), key=lambda i: -scores[i])
    if level == 5 and not g.queue and not g.acted and scores[order[0]] < 900:
        top = order[:WIDE]
        deep = {i: sum(reply(after(w, seat, options[i]), seat) for w in worlds) / len(worlds) for i in top}
        return options[max(top, key=lambda i: deep[i] + 0.25 * scores[i])]
    return options[order[0]]
