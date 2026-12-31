"""살랑 언덕 NPC. 모두에게 보이는 것과 자기 소원만 보고 고른다.

할 수 있는 일을 하나씩 해 본 뒤의 모습을 점수로 매겨 고른다. 단계가 오르면 보는 것이 늘고,
5단계는 그다음 내 차례까지 내다본다.
"""
from . import dog_hill as rules
from ._dog_hill_cards import CARDS, DOGS

NOISE = {1: 7.0, 2: 2.6, 3: 1.6, 4: 0.7, 5: 0.0}


class Zero:
    """덱이나 난수를 들여다보지 않게, 무작위 자리에는 늘 같은 값을 쓴다."""
    def randrange(self, n):
        return 0


def clone(p):
    return {**p, "treats": list(p["treats"]), "yard": [list(i) for i in p["yard"]]}


def moves(g, p):
    out = [{"type": "gather", "plate": k} for k in range(len(g.plates))]
    out += [{"type": "nap", "treat": k} for k in range(3)]
    size = len(p["yard"])
    for id in g.park:
        if rules.payment(p, CARDS[id]["cost"], g.off()):
            out += [{"type": "adopt", "card": id, "at": at} for at in range(size + 1)]
    if sum(i[0] not in DOGS for i in p["yard"]) < rules.TOY_MAX:
        for id in g.toyshop:
            if rules.payment(p, CARDS[id]["cost"]):
                out += [{"type": "build", "card": id, "at": at} for at in range(1, size + 1)]
    for at, item in enumerate(p["yard"]):
        if item[1] and CARDS[item[0]]["walks"]:
            out += [{"type": "walk", "at": at, "count": n} for n in (None, 1, 2, 3)]
    return out


def after(g, p, m):
    p = clone(p)
    kind = m["type"]
    if kind == "gather":
        p["treats"] = [a + b for a, b in zip(p["treats"], g.plates[m["plate"]])]
    elif kind == "nap":
        rules.Game._nap(g, p, m["treat"])
    elif kind == "walk":
        rules.walk(p, m["at"], m["count"], g.leash(), g.weather, Zero())
    else:
        card = CARDS[m["card"]]
        pay, coupon = rules.payment(p, card["cost"], g.off() if kind == "adopt" else 0)
        p["treats"] = [a - b for a, b in zip(p["treats"], pay)]
        p["coupon"] -= coupon
        p["yard"].insert(m["at"], [m["card"], True, True])
        op, *a = card["trick"]
        if op == "new_treat":
            p["treats"][a[0]] += a[1]
        elif op == "new_wake":
            for item in p["yard"]:
                item[1] = True
    return p


def value(g, p, level, left, today, rivals):
    """p의 지금 모습이 몇 점쯤 될지. left는 앞으로 남은 내 차례, today는 이번 계절에 남은 차례."""
    yard = p["yard"]
    v = p["hearts"] + sum(CARDS[i[0]]["points"] for i in yard)
    soon = min(1.0, left / 3)
    for n in p["treats"]:
        v += (0.85 * min(n, 3) + 0.4 * max(0, min(n, 6) - 3)) * soon
    v += sum(p["treats"]) / 3 * (1 - soon) + 0.8 * p["coupon"] * soon
    if level == 1:
        return v
    # 앞으로 산책에서 얻을 것: 이어진 개일수록, 깨어 있을수록 값지다
    walks, run = left / 2.6, 0
    for item in yard:
        card = CARDS[item[0]]
        if card["walks"]:
            run = run + 1 if item[1] else 0
            v += card["worth"] * (min(walks, 5) * (0.45 if level == 5 else 0.55)
                                  + ((-0.1 if level == 5 else 0.35) if item[1] else 0) * soon)
            if level > 2:
                v += 0.12 * min(run, g.leash()) * soon
        elif card.get("toy"):
            v += card["worth"] * walks * 0.6
        elif card["trick"][0].startswith("nap"):
            v += card["worth"] * left / 5
        elif card["trick"][0].startswith("join"):
            v += card["worth"] * left / 4
    if level > 2:
        v += rules.end_score(p)
        v += sum(rules.wish_score(w, p) for w in p["wishes"])
        mine = rules.show_score(g.shows[g.season], yard)
        first, second = rules.PRIZES[g.season]
        best = max(rivals)
        prize = first if mine >= best and mine else second if mine >= sorted(rivals)[-2:][0] and mine else 0
        v += (prize + 0.15 * min(mine, best + 2)) * (1.0 if today == 0 else 0.45 / today)
    if level > 3 and today and not any(i[1] and CARDS[i[0]]["walks"] for i in yard):
        v -= 0.8
    return v


def choose(g, seat, level, rng):
    me = g.homes[seat]
    rivals = [rules.show_score(g.shows[g.season], p["yard"]) for s, p in enumerate(g.homes) if s != seat]
    left, today = g.left() - 1, g.days - g.day - 1
    scored = []
    for m in moves(g, me):
        p = after(g, me, m)
        scored.append((value(g, p, level, left, today, rivals) + rng.gauss(0, NOISE[level]), m, p))
    scored.sort(key=lambda x: -x[0])
    if level < 5 or not today:
        return scored[0][1]
    # 5단계: 좋아 보이는 몇 가지는 다음 내 차례까지 해 본다. 고른 접시와 개는 다시 못 고른다.
    best = None
    seen = set()
    for base, m, p in scored:
        key = (m["type"], m.get("card"), m.get("plate"))
        if key in seen:
            continue
        seen.add(key)
        if len(seen) > 7:
            break
        top = base
        for n in moves(g, p):
            if (n["type"] == "gather" and n["plate"] == m.get("plate")
                    or "card" in n and (n["card"] == m.get("card") or n["at"] not in (0, len(p["yard"])))):
                continue
            top = max(top, value(g, after(g, p, n), level, left - 1, today - 1, rivals))
        total = 0.45 * base + 0.55 * top
        if best is None or total > best[0]:
            best = (total, m)
    return best[1]
