"""온누리 동물원 NPC. 할 수 있는 수를 복사본에서 한 번씩 해 보고 가장 나은 판을 고른다.

남의 손패와 덱은 모르는 것이므로 먼저 뒤섞은 뒤에 헤아린다.
"""
import pickle

from .arknova import (ACTIONS, ANIMALS, BREAK, CARDS, DONATE, DRAW, KINDS, LANDS, MAX_X, NEAR, SLOTS, TASKS, TILES, TOUCH, UNIS,
                      bulk, income, reach, terrain, worth)
from .base import Illegal

NOISE = {1: 14, 2: 6, 3: 3, 4: 1.2, 5: 0}
SPOT = {"m": 2, "x": 1, "r": 1.6, "c": 1.4, "a": 2, "W": 3}
GAIN = {"money": .4, "draw": 1.3, "x": .9, "rep": 1.4, "cons": 2.4, "scout": .5, "snap": 2, "boost": .8, "again": 4, "sell": .8, "pouch": 1,
        "partner": 5, "uni": 5, "rob": .6, "goal": 1, "worker": 5, "up": 6, "appeal": 1}
UP = {"animals": 6, "build": 3.5, "cards": 4, "assoc": 6, "sponsors": 4}
SLOT_WORTH = (4, 2.8, 3.5, 2.6, 5, 3.5, 5)


# 판을 헤아리는 무게. NPC끼리 붙여 가며 맞춘 값이다
W = {"gap": 21.6, "cash0": 0.12, "cash1": 0.25, "x": 0.8, "rep": 0.67, "worker": 7, "up": 2.16, "friend": 4, "icon": 0.63, "hand": 1,
     "play": 0.85, "house": 0.18, "lack": 0.63, "empty": 3.28, "near": 0.41, "far": 0.5, "goal": 1, "final": 4.68, "order": 0.75, "soon": 0.14,
     "token": 1.49, "spot": 1, "year": 1, "earn": 0.45, "pend": 1.8, "waste": 0.025, "special": 1.5, "cash2": 0.5}


def _worth(eff):
    total = 0
    for k, n in eff.items():
        total += 1.5 if k == "per" else 3 if k == "build" else GAIN[k] * n
    return total


EXTRA = {id: _worth(c.get("do", {})) for id, c in CARDS.items()}
YEARLY = {id: _worth(c.get("income", {})) for id, c in CARDS.items()}


def clone(g, rng):
    new = object.__new__(type(g))
    d = dict(g.__dict__)
    d.pop("rng"), d.pop("log")
    new.__dict__ = pickle.loads(pickle.dumps(d, -1))
    new.log, new.rng = [], rng
    return new


def blind(g, s, rng):
    """모르는 카드끼리 뒤섞는다."""
    pool = list(g.deck)
    for q, p in enumerate(g.p):
        if q != s:
            pool += p["hand"]
    rng.shuffle(pool)
    for q, p in enumerate(g.p):
        if q != s:
            p["hand"] = [pool.pop() for _ in p["hand"]]
    g.deck = pool


def pace(g):
    """남은 정도(1에서 0으로), 남은 휴식 수, 돈의 값어치."""
    left = max(0, 1 - max(g.score(q) for q in range(g.players)) / g.goal)
    if g.last is not None:
        left = 0
    return left, left * g.goal / W["gap"], W["cash0"] + W["cash1"] * min(1, left * 2.5)


def card_value(g, s, id, left, breaks, mw, have):
    c, p = CARDS[id], g.p[s]
    if c["t"] == "project":
        if c["kind"] == "release":
            return 1.5 + 2.5 * (g.tally(s, c) > 0)
        n, best = g.tally(s, c), 0
        for need, cons, rep in c["levels"]:
            best = max(best, 2.3 * cons * min(1, n / need) ** 2)
        return best * .8
    if c["t"] == "sponsor":
        v = EXTRA[id] + YEARLY[id] * breaks + 1 * len(c["icons"]) + (2 if c.get("end") else 0) + (2.5 * min(1, left * 2) if c.get("on") else 0)
        if g.needs(s, c):
            return v * W["lack"]
        return v * .8 - .35 * max(0, c["level"] - 4)
    cost = g.animal_cost(s, c)
    v = c["appeal"] * (1 + .1 * breaks * .4) + 2.3 * c["cons"] + 1.2 * c["rep"] + EXTRA[id] + 1.5 * left + .4 * have.get(c["sp"], 0)
    v -= cost * mw
    if g.needs(s, c):
        return max(.3, v * W["lack"])
    if not g.houses(s, c):
        size = c["size"] or KINDS[c["sp"]]["size"]
        v = (v - 2 * size * mw) * W["house"]
    if p["money"] < cost:
        v *= .55 + .4 * p["money"] / cost
    return max(.3, v * W["play"])


def judge(g, s, level, clock):
    """clock은 두기 전의 pace. 점수가 올랐다고 남은 시간이 줄어 손해로 보이지 않게 한다."""
    p = g.p[s]
    left, breaks, mw = clock if g.last is None else pace(g)
    v = g.score(s)
    if g.over:
        rivals = max(g.score(q) for q in range(g.players) if q != s)
        return v + (30 if s in g.winners else -30) + (v - rivals)
    if g.last is not None:
        v += .5 * (v - max(g.score(q) for q in range(g.players) if q != s))
    have = g.icons(s)
    earn = income(p["appeal"]) + g.kiosks(s)
    cash = p["money"]
    v += mw * (min(cash, 25) + W["cash2"] * min(max(cash - 25, 0), 25) + .08 * max(cash - 50, 0)) + mw * earn * (breaks + g.brk / BREAK[g.players]) * W["earn"]
    v += W["x"] * p["x"] * min(1, .3 + left * 2) + (W["rep"] * left + .2) * p["rep"]
    v += W["worker"] * left * (p["workers"] - 1) + sum(UP[a] for a in p["up"]) * (left * W["up"] + .15)
    v += W["friend"] * left * (len(p["partners"]) + len(p["unis"])) + W["icon"] * left * sum(have.values())
    v += sum(YEARLY[c] for c in p["played"]) * breaks * W["year"]
    # 손에 든 카드
    vals = sorted((card_value(g, s, c, left, breaks, mw, have) for c in p["hand"]), reverse=True)
    soon = min(1, W["soon"] + left * 2.5) if g.last is None else (.5 if g.last >= g.players - 1 and g.turn != s else 0)
    v += soon * W["hand"] * sum(x * w for x, w in zip(vals, (.6, .45, .35, .22, .15, .1, .05, .05)))
    # 빈 우리
    empty = sorted((KINDS[b["k"]]["size"] for b in p["build"] if b["k"][0] == "e" and not b["in"]), reverse=True)
    v += mw * sum(2 * z * w for z, w in zip(empty, (.75, .55, .3))) * soon * W["empty"]
    v += sum(W["special"] * left for b in p["build"] if KINDS[b["k"]].get("hold"))
    if level >= 3:
        goals = []
        for t in g.base + g.projects:
            c = CARDS[t["id"]]
            if s in t["by"] or c["kind"] == "release":
                continue
            n = g.tally(s, c)
            goals.append(max((2.4 * cons * (W["near"] if n >= need else W["far"] * (n / need) ** 2)
                              for (need, cons, _), by in zip(c["levels"], t["by"]) if by is None), default=0))
        v += soon * W["goal"] * sum(x * w for x, w in zip(sorted(goals, reverse=True), (.8, .6, .4, .25)))
        v += W["final"] * (1 - left * .8) * max((g.final_points(s, f) for f in p["finals"]), default=0)
        v += sum(2 * g.end_points(s, CARDS[c]["end"]) * (1 - left * .7) for c in p["played"] if CARDS[c].get("end"))
        order = list(p["order"])
        if g.cur and g.turn == s:
            order.remove(g.cur["a"])
            order.insert(0, g.cur["a"])
        w = {"animals": .8 if vals else .4, "build": .5, "cards": .55 if len(p["hand"]) < 3 else .3, "sponsors": .4, "assoc": .65}
        v += soon * W["order"] * sum(w[a] * i for i, a in enumerate(order))
    for e in g.pend:
        if e["s"] == s:
            v += W["pend"] * {"up": 5 * left + 1, "tile": 5, "snap": 2, "scout": 1.6, "build": 2.5, "sell": .8, "pouch": 1, "drop": -.5, "boost": 1.2,
                  "partner": 5 * left, "uni": 5 * left, "final": .5}.get(e["k"], 0)
    if g.extra and g.turn == s:
        v += 4
    return v


def best_spot(g, s, kind, rng, level, near=None):
    p = g.p[s]
    spots = g.spots(s, kind, near)
    if not spots:
        return None
    if level == 1:
        return list(rng.choice(spots))
    full, touch, size = g.covered(s), TOUCH[p["map"]], KINDS[kind]["size"]
    wants = [CARDS[c]["need"] for c in p["hand"] if CARDS[c]["t"] == "animal" and 0 < CARDS[c]["size"] <= size
             and ("water" in CARDS[c]["need"] or "rock" in CARDS[c]["need"])] if kind[0] == "e" else []
    live = {c for b in p["build"] if b["in"] or KINDS[b["k"]].get("hold") for c in b["cells"]}

    def rate(cells):
        w, r = touch[cells]
        v = sum(SPOT.get(terrain(p["map"], c), 0) for c in cells) * W["spot"] + rng.random() * .1
        v += 1.5 * sum(w >= n.get("water", 0) and r >= n.get("rock", 0) for n in wants) + .2 * min(w + r, 2) * (kind[0] == "e")
        around = {n for c in cells for n in NEAR[c]}
        v -= W["waste"] * len(around - full - set(cells))
        if kind == "kiosk":
            v += .8 * len(around & live)
        return v
    return list(max(spots, key=rate))


def build_moves(g, s, rng, level, limit, did=()):
    p, out = g.p[s], []
    hand = [CARDS[c] for c in p["hand"] if CARDS[c]["t"] == "animal"]
    for k in g.kinds(s):
        size = KINDS[k]["size"]
        if k in did or size > limit or g.build_cost(s, k) > p["money"]:
            continue
        if KINDS[k].get("hold") and level > 1 and not any(c["sp"] == KINDS[k]["sp"] for c in hand):
            continue
        cells = best_spot(g, s, k, rng, level)
        if cells:
            out.append((size, {"type": "build", "kind": k, "cells": cells}))
    return out


def animal_moves(g, s, up):
    p, out = g.p[s], []
    near = g.display[:reach(p["rep"])] if up else []
    for i, id in enumerate(p["hand"] + near):
        c = CARDS[id]
        fee = max(0, i - len(p["hand"]) + 1)
        if c["t"] != "animal" or g.animal_cost(s, c) + fee > p["money"] or g.needs(s, c):
            continue
        rooms = g.houses(s, c)
        if rooms:
            room = min(rooms, key=lambda r: (KINDS[p["build"][r]["k"]]["size"] if p["build"][r]["k"][0] == "e" else 2.5, r))
            out.append({"type": "animals", "card": id, "house": room})
    return out


def sponsor_moves(g, s, rng, level, up, limit):
    p, out = g.p[s], []
    near = g.display[:reach(p["rep"])] if up else []
    for i, id in enumerate(p["hand"] + near):
        c = CARDS[id]
        fee = max(0, i - len(p["hand"]) + 1)
        if c["t"] != "sponsor" or c["level"] > limit or fee > p["money"] or g.needs(s, c):
            continue
        move = {"type": "sponsors", "card": id}
        if c.get("building"):
            move["cells"] = best_spot(g, s, c["building"], rng, level, c["need"])
            if not move["cells"]:
                continue
        out.append((c["level"], move))
    return out


def assoc_moves(g, s, up, limit, did=()):
    p, out = g.p[s], []
    free = g.free_workers(s)

    def can(task):
        send = {0: 1, 1: 2}.get(p["used"].get(task, 0), 99)
        return task not in did and send <= free and g.task_cost(s, task) <= limit
    if can("rep"):
        out.append((g.task_cost(s, "rep"), {"type": "assoc", "task": "rep"}))
    if can("partner") and len(p["partners"]) < (4 if up else 2):
        want = {}
        for c in p["hand"]:
            c = CARDS[c]
            if c["t"] == "animal":
                want[c["land"]] = want.get(c["land"], 0) + 1 + 2 * ("partner" in c["need"])
        lands = sorted((x for x in g.partners if x not in p["partners"]), key=lambda x: -want.get(x, 0))
        out += [(g.task_cost(s, "partner"), {"type": "assoc", "task": "partner", "land": x}) for x in lands[:2]]
    if can("uni"):
        out += [(g.task_cost(s, "uni"), {"type": "assoc", "task": "uni", "uni": x}) for x in g.unis if x not in p["unis"]]
    if can("project"):
        slots = [i for i in range(len(SLOTS)) if i not in p["slots"]]
        if slots:
            breaks = pace(g)[1]
            slot = max(slots, key=lambda i: SLOT_WORTH[i] if not SLOTS[i].get("every") else 1.5 + 1.2 * breaks)
            near = g.display[:reach(p["rep"])] if up else []
            tables = g.base + g.projects + [{"id": c, "by": [None] * 3} for c in p["hand"] + near if CARDS[c]["t"] == "project"]
            for t in tables:
                c = CARDS[t["id"]]
                if s in t["by"]:
                    continue
                if t["id"] in near and near.index(t["id"]) + 1 > p["money"]:
                    continue
                move = {"type": "assoc", "task": "project", "card": t["id"], "slot": slot}
                if c["kind"] == "release":
                    zoo = [a for a in p["played"] if CARDS[a]["t"] == "animal" and CARDS[a]["sp"] == c["icon"]]
                    for lv in range(3):
                        ok = [a for a in zoo if bulk(CARDS[a]) >= c["levels"][lv][0]]
                        if t["by"][lv] is None and ok:
                            out.append((5, {**move, "level": lv, "animal": min(ok, key=lambda a: CARDS[a]["appeal"])}))
                    continue
                n = g.tally(s, c)
                lv = next((i for i in range(3) if t["by"][i] is None and n >= c["levels"][i][0]), None)
                if lv is not None:
                    out.append((5, {**move, "level": lv}))
    return out


def moves(g, s, rng, level):
    p, out = g.p[s], []
    if g.cur:
        cur, a = g.cur, g.cur["a"]
        up, limit, did = a in p["up"], cur["left"], cur["did"]
        out = [{"type": "done"}]
        if a == "build":
            out += [m for _, m in build_moves(g, s, rng, level, limit, did)]
        elif a == "animals":
            out += animal_moves(g, s, up)
        elif a == "sponsors":
            out += [m for _, m in sponsor_moves(g, s, rng, level, up, limit)]
        elif a == "assoc":
            out += [m for _, m in assoc_moves(g, s, up, limit, did)]
            if up and did and "donate" not in did and p["money"] >= DONATE[g.donated]:
                out.append({"type": "assoc", "task": "donate"})
        return out

    def boosted(base, needs, move, cap=MAX_X):
        """힘이 모자라면 토큰을 필요한 만큼만 보탠다."""
        x = max(0, needs - base)
        if x <= min(p["x"], cap):
            out.append({**move, "x": x} if x else move)

    spare = p["x"] if level >= 2 else 0
    k = g.strength(s, "build")
    for size, m in build_moves(g, s, rng, level, min(5, k + min(spare, 2))):
        boosted(k, size, m)
    k, up = g.strength(s, "animals"), "animals" in p["up"]
    zoo = animal_moves(g, s, up)
    for m in zoo:
        boosted(k, 1 if up else 2, m)
        # 두 마리를 들일 수 있게
        want = next(i + 1 for i in range(5) if ANIMALS[up][i] == 2)
        if len(zoo) > 1 and k < want and level >= 4:
            boosted(k, want, m, 2)
    k, up = g.strength(s, "sponsors"), "sponsors" in p["up"]
    bonus = up + ("sponsors2" in p["variants"])
    for lv, m in sponsor_moves(g, s, rng, level, up, k + bonus + min(spare, 2)):
        boosted(k + bonus, lv, m)
    out.append({"type": "sponsors", "money": True})
    k, up = g.strength(s, "assoc"), "assoc" in p["up"]
    for need, m in assoc_moves(g, s, up, k + spare):
        boosted(k, need, m)
    k, up = g.strength(s, "cards"), "cards" in p["up"]
    near = g.display[:reach(p["rep"])] if up else []
    out.append({"type": "cards"})
    left, breaks, mw = pace(g)
    have = g.icons(s)
    rate = lambda c: card_value(g, s, c, left, breaks, mw, have)
    if near:
        good = sorted(near, key=rate, reverse=True)[:DRAW[1][min(k, 5) - 1][0]]
        good = [c for c in good if rate(c) > 3]
        if good:
            out.append({"type": "cards", "pick": good})
    snap = (3 if up else 5) - (0 if "cards2" not in p["variants"] else 1 if up else 2)
    if k + min(spare, 1) >= snap and g.display:
        boosted(k, snap, {"type": "cards", "snap": max(g.display, key=rate)}, 1)
    if p["x"] < MAX_X:
        out += [{"type": "token", "a": a} for a in p["order"][:3]]
    return out


def choices(g, s, e, rng, level):
    p, k = g.p[s], e["k"]
    left, breaks, mw = pace(g)
    have = g.icons(s)
    rate = lambda c: card_value(g, s, c, left, breaks, mw, have) + (rng.random() * NOISE[level] * .6)
    pick = lambda ids: {"type": "choose", "ids": ids}
    if k in ("start", "drop", "limit"):
        n = e["n"] if k != "limit" else len(p["hand"]) - g.limit(s)
        return [pick(sorted(p["hand"], key=rate)[:min(n, len(p["hand"]))])]
    if k == "variant":
        return [pick(rng.sample(e["ids"], 2))]
    if k == "scout":
        return [pick([max(e["ids"], key=rate)])]
    if k == "snap":
        return [pick([max(g.display, key=rate)])]
    if k == "final":
        return [pick([min(p["finals"], key=lambda f: g.final_points(s, f) + rng.random() * .5)])]
    if k in ("sell", "pouch"):
        low = sorted(p["hand"], key=rate)
        floor = 4 * mw if k == "sell" else 2
        return [pick([c for c in low[:e["n"]] if rate(c) * .4 < floor])]
    if k == "up":
        out = [{"type": "choose", "a": a} for a in ACTIONS if a not in p["up"]]
        return out + ([{"type": "choose", "a": "worker"}] if e.get("worker") and p["workers"] < 4 else [])
    if k == "tile":
        return [{"type": "choose", "tile": t} for t in ["money", *g.tiles[e["at"]]]]
    if k == "build":
        cells = best_spot(g, s, e["kind"], rng, level)
        return [{"type": "choose", "cells": cells}] if cells else [{"type": "choose", "skip": True}]
    if k == "partner":
        return [{"type": "choose", "land": x} for x in g.partners if x not in p["partners"]]
    if k == "uni":
        return [{"type": "choose", "uni": x} for x in g.unis if x not in p["unis"]]
    return [{"type": "choose", "a": a} for a in ACTIONS]


def choose(g, s, level, rng):
    e = next((e for e in g.pend if e["s"] == s), None)
    if e is None and (g.pend or g.turn != s):
        return None
    options = choices(g, s, e, rng, level) if e else moves(g, s, rng, level)
    if len(options) == 1:
        return options[0]
    blind(g, s, rng)
    clock = pace(g)
    best, top = None, None
    for m in options:
        h = clone(g, rng)
        try:
            h.act(s, m)
        except Illegal:
            continue
        v = judge(h, s, level, clock) + rng.gauss(0, 1) * NOISE[level]
        # 끝난 뒤가 아니면 쉬는 수(토큰, 마치기)는 조금 깎는다
        if m["type"] == "token":
            v -= W["token"]
        if best is None or v > top:
            best, top = m, v
    return best
