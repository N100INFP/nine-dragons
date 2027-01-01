"""온누리 동물원 NPC. 할 수 있는 수를 복사본에서 한 번씩 해 보고 가장 나은 판을 고른다.

남의 손패와 덱은 모르는 것이므로 먼저 뒤섞은 뒤에 헤아린다.
"""
import pickle

from .arknova import (ACTIONS, AROUND, BONUS, BREAK, CARDS, DRAW, KINDS, LANDS, MAPS, MAX_X, SPECIES, TASKS, TILES, UNIS, VARIANTS,
                      band, income, worth)
from .base import Illegal

NOISE = {1: 14, 2: 6, 3: 3, 4: 1.2, 5: 0}
# 효과 하나의 어림값: (값, 수에 곱하는지)
GAIN = {"money": .4, "draw": 1.3, "x": .9, "rep": 1.4, "cons": 2.4, "appeal": 1, "worker": 5, "up": 6, "take": 2, "snap": 2.2, "sell": .8, "pouch": .9,
        "dig": .6, "scavenge": .4, "posture": 1.6, "jump": .4, "percept": .7, "pilfer": 1.5, "glide": .7, "shark": 1.5, "venom": 1, "scuba3": .7,
        "small_appeal": 2, "large_appeal": 2, "small_money": 1.5, "support_appeal": 2, "terrain_money": 1.2, "kinds_money": 2, "entrance": 1, "rival_kiosks": .7}
FLAT = {"pack": 3, "petting": 4.5, "iconic": 4, "xbear": 1.5, "xprim": 1.5, "free": 3, "hunt": 1.5, "scuba": 1, "boost": .8, "clever": .9, "again": 4.5,
        "hypno": 4, "mult": 3.5, "resist": 1.2, "adapt": 1.5, "assertion": 1.5, "dominance": 1.5, "magnet": 1.5, "seek": 1.5, "mark": 1, "trade": .6,
        "symbiosis": 1, "shift": 2, "cutdown": .5, "camo": .5, "market": 3.5, "partner": 5, "uni": 5, "hall": 5, "tok": 3, "gift": 1.5, "per": 2.5, "tier": 2.4,
        "basic": 5, "patent": 5, "europe_money": 1.5, "stall_appeal": 2, "pavilion_appeal": 2, "edge_appeal": 3, "waza": 2, "grow": 1.5, "exped": 1, "okapi": 2,
        "uni_money": 1.5, "sci_rep": 1, "tight": 1.5, "dig_pet": 1.5, "move": 1, "reefs": 2, "snapsmall": 1.5}
UP = {"animals": 6, "build": 3.5, "cards": 4, "assoc": 6, "sponsors": 4}


# 판을 헤아리는 무게. NPC끼리 붙여 가며 맞춘 값이다
W = {"gap": 25.38, "cash0": 0.141, "cash1": 0.219, "x": 0.8, "rep": 0.587, "worker": 7.0, "up": 3.704, "friend": 3.5, "icon": 0.745, "hand": 0.871,
     "play": 0.85, "house": 0.18, "lack": 0.473, "empty": 2.891, "near": 0.39, "far": 0.588, "goal": 1, "final": 4.68, "order": 0.75, "soon": 0.14,
     "token": 1.49, "spot": 1.175, "year": 1, "earn": 0.394, "pend": 1.8, "waste": 0.019, "special": 1.5, "cash2": 0.5}


def _worth(effs):
    return sum(GAIN[e[0]] * (e[1] if len(e) > 1 and isinstance(e[1], (int, float)) else 1) if e[0] in GAIN else FLAT[e[0]] for e in effs or ())


EXTRA = {id: _worth(c.get("do", [])) + .6 * _worth(c.get("reef", [])) for id, c in CARDS.items()}
YEARLY = {id: _worth(c.get("income", [])) for id, c in CARDS.items()}
TRIGGER = {id: sum(min(3, _worth([e])) * (1.6 if who == "all" else 1) for _, who, e in c.get("on", [])) for id, c in CARDS.items()}
NOTE = {"s203": 2, "s217": 1.5, "s219": 2, "s221": 2, "s224": 2, "s225": 1, "s227": 3, "s228": 2, "s229": 3, "s230": 3, "s241": 3, "s242": 2, "s262": 4, "s263": 1, "s272": 1, "s273": 1, "s276": 1, "s280": -3}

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
    c, p = g.C[id], g.p[s]
    if c["t"] == "project":
        if c["kind"] == "release":
            return 1.5 + 2.5 * any(a[0] == "a" and c["icon"] in g.C[a]["sp"] + g.C[a]["land"] for a in p["played"])
        n, best = g.tally(s, c), 0
        for need, cons, *_ in c["levels"]:
            best = max(best, 2.3 * cons * min(1, n / need) ** 2)
        return best * .8
    if c["t"] == "sponsor":
        v = EXTRA[id] + NOTE.get(id, 0) + YEARLY[id] * breaks + len(c["icons"]) + (1 if c.get("end") else 0) + TRIGGER[id] * min(1, left * 2)
        if g.lacks(s, c)[0]:
            return v * W["lack"]
        return v * .8 - .35 * max(0, c["level"] - 4)
    cost = g.animal_cost(s, c)
    v = c["appeal"] * (1 + .1 * breaks * .4) + 2.3 * c.get("cons", 0) + 1.2 * c.get("rep", 0) + EXTRA[id] + 1.5 * left + .4 * sum(have.get(i, 0) for i in c["sp"])
    v -= cost * mw
    if g.needs(s, c):
        return max(.3, v * W["lack"])
    if not g.houses(s, c):
        v = (v - 2 * (3 if c.get("only") else c["size"]) * mw) * W["house"]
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
    earn = g.earn(s)
    cash = p["money"]
    v += mw * (min(cash, 25) + W["cash2"] * min(max(cash - 25, 0), 25) + .08 * max(cash - 50, 0)) + mw * earn * (breaks + g.brk / BREAK[g.players]) * W["earn"]
    v += W["x"] * p["x"] * min(1, .3 + left * 2) + (W["rep"] * left + .2) * p["rep"]
    v += W["worker"] * left * (p["workers"] - 1) + sum(UP[a] for a in p["up"]) * (left * W["up"] + .15)
    v += W["friend"] * left * (len(p["partners"]) + len(p["unis"])) + W["icon"] * left * sum(have.values())
    v += sum(YEARLY[c] * breaks * W["year"] + (TRIGGER[c] + NOTE.get(c, 0)) * left for c in p["played"] if c[0] == "s")
    v += left * 3 * sum(p["tok"].values()) + 2.5 * min(1, left * 3) * sum(p["mult"].values())
    # 이웃에게 붙인 표식
    for q, r in enumerate(g.p):
        v += (-1 if q == s else .7 / (g.players - 1)) * (.6 * bool(r["venom"]) + 1.4 * sum(r["tight"].values()))
    v += sum(1.5 * mw + .8 for q in g.marks.values() if q == s)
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
            c = g.C[t["id"]]
            if s in t["by"] or c["kind"] == "release":
                continue
            n = g.tally(s, c)
            goals.append(max((2.4 * lv[1] * (W["near"] if n >= lv[0] else W["far"] * (n / lv[0]) ** 2)
                              for lv, by in zip(c["levels"], t["by"]) if by is None), default=0))
        v += soon * W["goal"] * sum(x * w for x, w in zip(sorted(goals, reverse=True), (.8, .6, .4, .25)))
        v += W["final"] * (1 - left * .8) * max((g.final_points(s, f) for f in p["finals"]), default=0)
        for c in p["played"]:
            if c[0] == "s" and g.C[c].get("end"):
                cons, appeal = g.end_points(s, c)
                v += (2.5 * cons + appeal) * (1 - left * .7)
        order = list(p["order"])
        if g.cur and g.turn == s and g.cur["own"] is None:
            order.remove(g.cur["a"])
            order.insert(0, g.cur["a"])
        w = {"animals": .8 if vals else .4, "build": .5, "cards": .55 if len(p["hand"]) < 3 else .3, "sponsors": .4, "assoc": .65}
        v += soon * W["order"] * sum(w[a] * i for i, a in enumerate(order))
    for e in g.pend:
        if e["s"] == s:
            v += W["pend"] * {"up": 5 * left + 1, "tile": 5, "snap": 2, "take": 1.6, "show": 1.6, "build": 2.5, "put": 0, "drop": -.5, "partner": 5 * left,
                              "uni": 5 * left, "mult": 2, "market": 2, "limit": 0, "venom": 0}.get(e["k"], 1)
    for e in ([g.allow] if g.allow else []) + g.free:
        v += 1.5 if e.get("back") else 4
    v += sum(.8 if e[1][0] in ("boost", "clever", "hunt", "mark") else 3.5 for e in g.after if e[0] == s)
    return v


def best_spot(g, s, kind, rng, level, spots=None):
    p = g.p[s]
    spots = g.spots(s, kind) if spots is None else spots
    if not spots:
        return None
    if level == 1:
        return list(rng.choice(spots))
    full, size, bonus = g.covered(s), KINDS[kind]["size"], BONUS[p["map"]]
    wants = [c for c in (g.C[c] for c in p["hand"]) if c["t"] == "animal" and not c.get("only") and c["size"] <= size and (c.get("water") or c.get("rock"))] if kind[0] == "e" else []
    live = {c for b in p["build"] if b["in"] or b["k"][0] != "e" for c in b["cells"]}
    good, at = {c: _worth([b]) for c, b in bonus.items()}, g.rule(s)
    for c in g.spot(s):
        if at in "4678":
            good[c] = good.get(c, 0) + 2

    def rate(cells):
        around = AROUND[tuple(cells)]
        v = sum(good.get(c, 0) for c in cells) * W["spot"] + rng.random() * .1
        if kind[0] == "e":
            w, r = g.touch(s, cells, "water"), g.touch(s, cells, "rock")
            v += 1.5 * sum(w >= c.get("water", 0) and r >= c.get("rock", 0) for c in wants) + .2 * min(w + r, 2)
            v += 1.5 * (at in "12" and g.spot(s)[0] in around)
        v -= W["waste"] * len(around - full)
        if kind == "kiosk":
            v += .8 * len(around & live)
        return v
    return list(max(spots, key=rate))


def build_moves(g, s, rng, level, power=None):
    p, out = g.p[s], []
    sp = {i for c in p["hand"] if c[0] == "a" for i in g.C[c]["hall"]}
    for k in g.kinds(s):
        got = g.build_ok(s, k, power)
        if isinstance(got, str) or got[0] > p["money"]:
            continue
        if KINDS[k].get("hold") and level > 1 and KINDS[k]["sp"] not in sp:
            continue
        wet = g.wild_ok(s) if got[1] == "plain" else 0
        cells = best_spot(g, s, k, rng, level, g.spots(s, k, wild=wet) if wet else None)
        if cells:
            out.append((KINDS[k]["size"] if got[1] == "plain" else 0, {"type": "build", "kind": k, "cells": cells}))
    return out


def reachable(g, s, a):
    p = g.p[s]
    return p["hand"] + (g.near(s) if a in g.p[g.owner(s)]["up"] else [])


def animal_moves(g, s):
    p, out = g.p[s], []
    for id in reachable(g, s, "animals"):
        c = g.C[id]
        if id[0] != "a" or g.animal_cost(s, c, g.fee(s, id)) > p["money"] or g.needs(s, c):
            continue
        rooms = g.houses(s, c)
        if rooms:
            room = min(rooms, key=lambda r: (0 if p["build"][r]["in"] else KINDS[p["build"][r]["k"]]["size"] if p["build"][r]["k"][0] == "e" else 2.5, r))
            out.append({"type": "animals", "card": id, "house": room})
    return out


def sponsor_moves(g, s, limit):
    p, out = g.p[s], []
    for id in reachable(g, s, "sponsors"):
        if id[0] != "s":
            continue
        c = g.C[id]
        lv = g.sponsor_level(s, c)
        if lv <= limit and g.fee(s, id) <= p["money"] and not g.sponsor_ok(s, c):
            out.append((lv, {"type": "sponsors", "card": id}))
    return out


def assoc_moves(g, s, limit, did=()):
    p, out, o = g.p[s], [], g.owner(s)
    up, alt = "assoc" in g.p[o]["up"], g.alt(o, "assoc")
    free = g.free_workers(s)

    def add(task, **more):
        send = {0: 1, 1: 2}.get(p["used"].get(task, 0), 99)
        if task in did or send > free:
            return
        cost = g.task_cost(s, task)
        if cost <= limit:
            out.append((cost, {"type": "assoc", "task": task, **more}))
        elif alt == 2 and up and send < free and cost - 2 <= limit:
            out.append((cost - 2, {"type": "assoc", "task": task, **more, "help": 1}))
    add("rep")
    want = {}
    for c in p["hand"]:
        if c[0] == "a":
            for x in g.C[c]["land"]:
                want[x] = want.get(x, 0) + 1 + 2 * ("partner" in g.C[c].get("need", {}))
    for x in sorted((x for x in LANDS if not g.partner_ok(s, x, alt == 1)), key=lambda x: -want.get(x, 0))[:2]:
        add("partner", land=x)
    for u in UNIS:
        if g.uni_ok(s, u, alt == 1 and up):
            if u == "kind":
                have = g.icons(s)
                for k in sorted(g.kindleft, key=lambda k: -have.get(k, 0))[:2]:
                    add("uni", uni=u, kind=k)
            else:
                add("uni", uni=u)
    if alt == 2 and not up and p["workers"] < 4 and p["used"].get("project", 0) + 2 <= free:
        add("project", hire=1)
    slots = MAPS[p["map"]]["slots"]
    rest = [i for i in range(len(slots)) if i not in p["slots"]]
    if rest:
        breaks = pace(g)[1]
        slot = max(rest, key=lambda i: _worth(slots[i]["do"]) * (1 + .6 * breaks * (slots[i].get("every", 0))))
        tables = g.base + g.projects + [{"id": c, "by": [None] * 3} for c in reachable(g, s, "assoc") if c[0] == "p"]
        for t in tables:
            c = g.C[t["id"]]
            again = c["kind"] == "release" and g.has(s, "s224")
            if s in t["by"] and not again or t["id"] in g.display and g.fee(s, t["id"]) > p["money"]:
                continue
            for lv in range(3):
                if t["by"][lv] is not None:
                    continue
                if c["kind"] == "release":
                    ok = [a for a in p["played"] if a[0] == "a" and g.level_ok(s, t["id"], lv, a) is not None]
                    if ok:
                        add("project", card=t["id"], slot=slot, level=lv, animal=min(ok, key=lambda a: g.C[a]["appeal"]))
                elif g.level_ok(s, t["id"], lv) is not None:
                    add("project", card=t["id"], slot=slot, level=lv)
                    if c["kind"] != "plan":
                        break
    return out


def moves(g, s, rng, level):
    p, out = g.p[s], []
    if g.cur:
        cur, a = g.cur, g.cur["a"]
        out = [{"type": "done"}] + [{"type": "side", "k": k} for k in g.sides(s) if k != "fame" or p["x"]]
        if a == "build":
            out += [m for _, m in build_moves(g, s, rng, level)]
        elif a == "cards":
            return [{"type": "cards"}]
        elif a == "animals" and cur["left"]:
            out += animal_moves(g, s)
        elif a == "sponsors" and cur["left"] and ("sponsors" in g.p[g.owner(s)]["up"] or not cur["did"]):
            out += [m for _, m in sponsor_moves(g, s, cur["left"])] + ([] if cur["did"] else [{"type": "sponsors", "money": True}])
        elif a == "assoc" and "donate" not in cur["did"]:
            if g._up(s) or not cur["did"]:
                out += [m for _, m in assoc_moves(g, s, cur["left"], cur["did"])]
            if g._up(s) and cur["did"]:
                if p["money"] >= g.donation(s):
                    out.append({"type": "assoc", "task": "donate"})
                if g._mode(s) == 4:
                    out.append({"type": "assoc", "task": "donate", "card": 1})
        return out
    only, back = g.allow["only"] if g.allow else ACTIONS, g.allow and g.allow.get("back")
    if g.allow:
        out.append({"type": "done"})
    o = g.owner(s)
    q = g.p[o]

    def boosted(a, need, move, cap=MAX_X):
        """힘이 모자라면 토큰을 필요한 만큼만 보탠다. need는 행동에서 쓸 수 있는 양."""
        for x in range(min(p["x"], cap) + 1):
            if g.limit_of(s, a, g.power(s, a, x)) >= need:
                out.append({**move, "x": x} if x else move)
                return

    spare = p["x"] if level >= 2 else 0
    if back:
        return out + [{"type": "token", "a": only[0]}]
    top = lambda a, x=0: g.limit_of(s, a, g.power(s, a, x))
    if "build" in only:
        for size, m in build_moves(g, s, rng, level, min(6, g.power(s, "build", min(spare, 2)))):
            boosted("build", size, m)
    if "animals" in only:
        zoo = animal_moves(g, s)
        for m in zoo:
            boosted("animals", 1, m)
            # 두 마리를 들일 수 있게
            if top("animals") < 2 and level >= 4 and (len(zoo) > 1 or g.alt(o, "animals") == 1):
                boosted("animals", 2, m, 2)
    if "sponsors" in only:
        for lv, m in sponsor_moves(g, s, top("sponsors", min(spare, 2))):
            boosted("sponsors", lv, m)
        out.append({"type": "sponsors", "money": True})
        if g.alt(o, "sponsors") and level >= 3:
            out.append({"type": "sponsors", "open": 1})
    if "assoc" in only:
        for need, m in assoc_moves(g, s, top("assoc", spare)):
            boosted("assoc", need, m)
        if g.alt(o, "assoc") == 4 and "assoc" not in q["up"]:
            boosted("assoc", 5, {"type": "assoc", "task": "swap"}, 1)
    if "cards" in only:
        k, up = g.power(s, "cards"), "cards" in q["up"]
        out.append({"type": "cards"})
        if g.alt(o, "cards") != 2:
            left, breaks, mw = pace(g)
            have = g.icons(s)
            rate = lambda c: card_value(g, s, c, left, breaks, mw, have)
            shelf = [c for c in g.display if c]
            if up:
                good = sorted(g.near(s), key=rate, reverse=True)[:DRAW[1][min(k, 5) - 1][0]]
                good = [c for c in good if rate(c) > 3]
                if good:
                    out.append({"type": "cards", "pick": good})
            if shelf:
                boosted("cards", g.snap_at(s), {"type": "cards", "snap": max(shelf, key=rate)}, 1 if spare else 0)
    if p["x"] < MAX_X and (not g.allow or g.allow.get("own") is not None):
        out += [{"type": "token", "a": a} for a in ([a for a in p["order"][:3]] if not g.allow else only)]
    if not g.allow:
        out += [{"type": "side", "k": k} for k in g.sides(s)]
    return out


def choices(g, s, e, rng, level):
    p, k = g.p[s], e["k"]
    left, breaks, mw = pace(g)
    have = g.icons(s)
    rate = lambda c: card_value(g, s, c, left, breaks, mw, have) + (rng.random() * NOISE[level] * .6)
    pick = lambda ids: {"type": "choose", "ids": ids}
    skip = {"type": "choose", "skip": True}
    pool = g.pool(e)
    if pool:
        cards, lo, hi = pool
        if k == "final":
            return [pick(sorted(cards, key=lambda f: g.final_points(s, f) + rng.random() * .5)[:lo])]
        if k == "variant":
            pairs = [[a, b] for i, a in enumerate(cards) for b in cards[i + 1:] if VARIANTS[a]["a"] != VARIANTS[b]["a"]]
            return [pick(rng.choice(pairs))]
        if k == "movein":
            return [pick([]), pick(cards[:1])] if cards else [pick([])]
        if k == "symb":
            return [pick([max(cards, key=lambda c: EXTRA[c])])]
        if k == "exped":
            return [pick([])] + [pick([c]) for c in sorted(cards, key=lambda c: TRIGGER[c] + NOTE.get(c, 0))[:1]]
        low = sorted(cards, key=rate)
        if k in ("start", "drop", "limit", "harbor", "sun", "cut", "swap", "pick1"):
            return [pick(low[:lo])]
        if k in ("sell", "pouch", "glide"):
            floor = 4 * mw if k == "sell" else 2 if k == "pouch" else .2
            if k == "glide":
                return [pick([]), pick([c for c in low if c[0] != "p" and "sea" in (g.C[c].get("sp") or g.C[c].get("icons"))][:hi])]
            return [pick([c for c in low[:hi] if rate(c) * .4 < floor])]
        if k == "shark":
            best = sorted(cards, key=lambda c: -g.C[c]["appeal"])
            return [pick(best[:hi])]
        if k == "dig":
            hand = [c for c in low if c in p["hand"]]
            return [pick([]), *([pick(hand[:1])] if hand and rate(hand[0]) < 2.5 else []), pick([c for c in low if c in g.display][:1])]
        if k == "market":
            return [pick([])] + [pick([c]) for c in cards]
        best = low[::-1][:hi]
        if k == "take":
            return [pick(best if best and rate(best[0]) > 3 else [])]
        return [pick(best)]
    if k in ("build", "put"):
        cells = best_spot(g, s, e["kind"], rng, level)
        return [{"type": "choose", "cells": cells}]
    if k == "cutdown":
        return [skip] + [{"type": "choose", "b": b} for b in g.targets(e)]
    if k == "move":
        return [skip]
    if k == "grow":
        return [{"type": "choose", "v": i} for i in range(len(g.grows(s)))][:12]
    opts = g.opts(e)
    out = [{"type": "choose", "v": v} for v in opts]
    if k == "uni" and len(out) > 5:
        out = [m for m in out if ":" not in m["v"] or have.get(m["v"][5:], 0) > 1] or out[:3]
    if k == "map" or k == "pick":
        return [rng.choice(out)]
    if k in ("posture", "trade", "fame", "treat", "gift", "clever", "boost", "based", "shift", "partner", "uni", "glided", "symbone"):
        out.append(skip)
    return out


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
