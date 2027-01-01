"""다도해 개척기의 NPC. 단계(1~5)가 오를수록 멀리 보고 덜 실수한다.

사람과 똑같은 정보만 쓴다: 남의 손패와 두루마리는 장수만, 점수는 드러난 것만 본다.
작은 서버에서도 가볍게 돌도록 판을 복사해 탐색하지 않고 어림셈으로 고른다.
"""
from .catan import COST, GOODS, GOOD_OF, HAND_PLANS, LIMIT, RAID_STEPS, RES, TRACKS

KINDS = RES + GOODS
# 단계별 성격. noise: 판단의 흔들림, slip: 할 일을 두고 차례를 넘길 확률, depth: 길을 내다보는 칸 수
SKILL = {
    1: {"noise": 2.0, "slip": 0.5, "depth": 1},
    2: {"noise": 0.7, "slip": 0.2, "depth": 2},
    3: {"noise": 0.55, "slip": 0.1, "depth": 3},
    4: {"noise": 0.3, "slip": 0.03, "depth": 3},
    5: {"noise": 0.0, "slip": 0.0, "depth": 5},
}
REPLY_WAIT = 12
# 계획의 무게. 단계끼리 겨루게 해서 고른 값이다.
WEIGHT = {"grow": 7, "haste": 3, "scroll": 0.75, "army": 0.35, "far": 0.86, "city": 1, "patience": 0.6, "extra": 0.6, "goods": 1, "guard": 1}
BEST = {"grow": 12, "far": 0.75, "patience": 0.3}
BEST_TOWN = {"grow": 7, "haste": 1.5, "guard": 1.7}


def pips(n):
    return 6 - abs(7 - n) if n else 0


class Bot:
    def __init__(self, g, seat, level, rng):
        self.g, self.seat, self.level, self.rng = g, seat, level, rng
        self.skill = SKILL[level]
        self.w = {**WEIGHT, **(BEST if level == 5 else {}), **(BEST_TOWN if level == 5 and g.town else {})}
        self.hand = dict(g.hand[seat])
        self.kinds = KINDS if g.town else RES
        self.income = self.earn(seat)
        self.rates = {k: g.rate(seat, k) for k in self.kinds}
        self.scores = [g.score(s, s == seat) for s in range(g.n)]
        self.foes = [s for s in range(g.n) if s != seat]

    # ── 어림셈 ────────────────────────────────────────────
    def jitter(self):
        return 1 + self.rng.uniform(-1, 1) * min(0.9, self.skill["noise"])

    def pick(self, items, worth):
        """값이 가장 큰 것. 낮은 단계일수록 값이 흔들린다."""
        return max(items, key=lambda x: (worth(x) + 0.01) * self.jitter()) if items else None

    def yields(self, v, city=False):
        """꼭짓점 하나가 주사위 한 번에 벌어다 주는 카드."""
        out = {}
        for i in self.g.board.vtiles[v]:
            t = self.g.board.tiles[i]
            k, p = t["kind"], pips(t["num"]) / 36
            if not p:
                continue
            if city and self.g.town and k in GOOD_OF:
                out[k] = out.get(k, 0) + p
                out[GOOD_OF[k]] = out.get(GOOD_OF[k], 0) + p
            else:
                out[k] = out.get(k, 0) + p * (2 if city else 1)
        return out

    def earn(self, seat):
        total = dict.fromkeys(KINDS + ("gold",), 0.0)
        for v, h in self.g.house.items():
            if h["seat"] == seat:
                for k, p in self.yields(v, h["city"]).items():
                    total[k] += p
        return total

    def horizon(self):
        """앞으로 벌이가 얼마나 쓸모 있나. 끝에 가까울수록 점수 자체가 중요하다."""
        left = 1 - max(self.scores) / self.g.goal
        return 1 + self.w["grow"] * max(0, left)

    def site(self, v):
        """마을 자리의 값."""
        g, want = self.g, {"bamboo": 1.1, "clay": 1.1, "cotton": 0.95, "rice": 1.1, "stone": 1.05, "gold": 1.35}
        got = self.yields(v)
        if self.level <= 2:
            return sum(got.values()) * 8
        value = 0
        for k, p in got.items():
            have = self.income[k]
            value += p * want[k] * (1.35 if have < 0.03 else 1.1 if have < 0.1 else 0.9)
        value *= 8
        value += 0.12 * len([k for k in got if k != "gold"])
        for h in g.board.harbors:
            if v in g.board.edges[h["e"]]:
                k = h["kind"]
                value += 0.25 if k == "any" else 0.1 + 2 * (self.income[k] + got.get(k, 0))
        return value

    def wait_for(self, cost, hand=None):
        """이 값을 치를 때까지 주사위가 몇 번쯤 굴러야 하나."""
        hand = hand or self.hand
        lack = {k: n - hand[k] for k, n in cost.items() if hand[k] < n}
        if not lack:
            return 0.0
        spare = sum((hand[k] - cost.get(k, 0)) // self.rates[k] for k in self.kinds if hand[k] > cost.get(k, 0))
        for k in sorted(lack, key=lambda k: self.income[k]):
            use = min(spare, lack[k])
            lack[k] -= use
            spare -= use
        side = sum(self.income[k] / self.rates[k] for k in self.kinds) + self.income["gold"]
        times = [n / (self.income[k] + 0.6 * side + 0.02) for k, n in lack.items() if n]
        return (max(times) + 0.3 * (sum(times) - max(times))) if times else 0.5

    def paths(self):
        """지을 수 있는 자리마다 (남은 길 수, 첫 길, 필요한 재료)를 찾는다."""
        g, b, me = self.g, self.g.board, self.seat
        kinds = ["road"] + (["ship"] if g.sea else [])
        left = {k: LIMIT[k] - g.pieces(me, k) for k in kinds}
        seen, line = {}, []
        for v, h in g.house.items():
            if h["seat"] == me:
                for k in kinds:
                    seen[v, k] = (0, None, {})
        for e, (s, k) in g.road.items():
            if s == me:
                for v in b.edges[e]:
                    if not g.foe(me, v):
                        seen.setdefault((v, k), (0, None, {}))
        line = list(seen)
        for v, k in line:  # line은 도는 동안 뒤로 자란다
            d, first, used = seen[v, k]
            if d >= self.skill["depth"] or d >= left[k] or (d and g.foe(me, v)):
                continue
            for e in b.vedges[v]:
                if e in g.road or not (b.eland if k == "road" else b.esea)[e]:
                    continue
                if k == "ship" and g.pirate in b.etiles[e]:
                    continue
                w = sum(b.edges[e]) - v
                if (w, k) not in seen:
                    seen[w, k] = (d + 1, first or (k, e), {**used, k: used.get(k, 0) + 1})
                    line.append((w, k))
        out = {}
        for (v, k), (d, first, used) in seen.items():
            if not b.vland[v] or v in g.house or v in g.guards:
                continue
            if any(sum(b.edges[e]) - v in g.house for e in b.vedges[v]):
                continue
            if v not in out or d < out[v][0]:
                out[v] = (d, first, used)
        return out

    def goals(self):
        """하고 싶은 일들: (점수, 이름, 값, 첫 행동의 값, 첫 행동)."""
        g, me, out, k = self.g, self.seat, [], self.horizon()

        def add(value, name, cost, act, now=None):
            t = self.wait_for(cost)
            out.append((value * self.jitter() / (t + self.w["haste"]), name, cost, now or cost, act))

        if g.pieces(me, "village") < LIMIT["village"]:
            for v, (d, first, used) in self.paths().items():
                zone = g.board.zone[v]
                value = 1 + self.site(v) * k / 8 + (2 if zone != "M" and zone not in g.isles[me] else 0)
                cost = dict(COST["village"])
                for kind, n in used.items():
                    for r, c in COST[kind].items():
                        cost[r] = cost.get(r, 0) + c * n
                # 멀수록 남이 먼저 차지할 수 있다
                value *= self.w["far"] ** d
                if d:
                    add(value, "path", cost, {"type": "build", "what": first[0], "at": first[1]}, COST[first[0]])
                else:
                    add(value, "village", cost, {"type": "build", "what": "village", "at": v})
        for v in g.city_spots(me):
            gain = sum(self.yields(v).values())
            add(self.w["city"] + gain * k + (0.5 if g.town and not g.cities(me) else 0), "city", COST["city"],
                {"type": "build", "what": "city", "at": v})
        if not g.town and g.deck:
            value = self.w["scroll"] + (self.w["army"] if self.level >= 4 and g.army_owner != me else 0)
            add(value, "scroll", COST["scroll"], {"type": "scroll"})
        if self.level >= 4:
            self.route_goal(add)
        if g.town:
            self.town_goals(add)
        out.sort(key=lambda x: -x[0])
        return out

    def route_goal(self, add):
        g, me = self.g, self.seat
        rival = max([4] + [g.routes[s] for s in self.foes])
        if g.route_owner == me:
            gap = 1 if rival >= g.routes[me] - 1 and rival > 4 else 9
        else:
            gap = rival + 1 - g.routes[me]
        if not 1 <= gap <= (3 if self.level == 5 else 2):
            return
        best = None
        for what in ("road", "ship"):
            for e in g.edge_spots(me, what)[:8]:
                g.road[e] = (me, what)
                grown = g._length(me) - g.routes[me]
                del g.road[e]
                if grown > 0 and (best is None or grown > best[0]):
                    best = (grown, what, e)
        if best:
            what = best[1]
            value = 2.2 if g.route_owner != me else 0.9
            add(value, "route", {r: n * gap for r, n in COST[what].items()},
                {"type": "build", "what": what, "at": best[2]}, COST[what])

    def town_goals(self, add):
        g, me = self.g, self.seat
        mine = [(v, x) for v, x in g.guards.items() if x["seat"] == me]
        if g.cities(me):
            for t in TRACKS:
                cost, lv = g.level_cost(me, t), g.level[me][t] + 1
                if cost is None or not g.crown_ok(me, t):
                    continue
                value = 2.3 if g._takes_crown(me, t, lv) else 0.9 if lv <= 3 else 0.5
                if self.level >= 4 and lv in (3, 4) and g.crown[t] is None:
                    value += 0.3
                add(value * self.w["goods"], "improve", cost, {"type": "improve", "track": t})
        if self.level == 1 and self.rng.random() < 0.7:
            return
        power = sum(g.power(s) for s in range(g.n))
        raiders = sum(h["city"] for h in g.house.values())
        weak = any(not g.house[v]["crown"] for v in g.cities(me))
        near = (g.raid + 1) / RAID_STEPS
        short = power < raiders
        asleep = [(v, x) for v, x in mine if not x["on"]]
        for v, x in asleep:
            value = (1.5 if short and weak else 0.6) * x["level"] ** 0.5 * (near if self.level >= 3 else 0.5)
            add(value * self.w["guard"], "wake", COST["wake"], {"type": "wake", "at": v})
        total = sum(x["level"] for _, x in mine)
        if total < (3 if self.level <= 3 else 5):
            spots = g.guard_spots(me)
            if spots:
                # 마을 자리를 막지 않는 곳에 세운다
                calm = [v for v in spots if any(sum(g.board.edges[e]) - v in g.house for e in g.board.vedges[v])]
                add(self.w["guard"] * (1.1 if not total else 0.55) * (0.6 + near), "guard", COST["guard"],
                    {"type": "guard", "at": self.rng.choice(calm or spots)})
        for v, x in mine:
            if g.can_promote(me, x):
                add(self.w["guard"] * 0.5 * (0.6 + near), "promote", COST["promote"], {"type": "promote", "at": v})
        walls = [v for v in g.cities(me) if not g.house[v]["wall"]]
        if walls and g.pieces(me, "wall") < LIMIT["wall"] and sum(self.hand.values()) > 6:
            add(0.4, "wall", COST["wall"], {"type": "wall", "at": walls[0]})

    def lack(self, cost, hand=None):
        hand = hand or self.hand
        return {k: n - hand[k] for k, n in cost.items() if hand[k] < n}

    def limit(self):
        return 7 + 2 * self.g.pieces(self.seat, "wall")

    # ── 무엇을 할까 ───────────────────────────────────────
    def move(self, waited):
        g, me = self.g, self.seat
        if g.offer and not g.pending and me != g.actor:
            return self.answer()
        if me not in g.waiting():
            return None
        if g.stage == "setup":
            return self.settle()
        if g.pending:
            p = g.pending[0]
            return getattr(self, f"on_{p['kind']}", lambda _: g._plain(me))(p)
        if g.stage == "roll":
            return self.before_roll() or {"type": "roll", "power": self.rng.randint(15, 100)}
        if g.offer:
            return self.close(waited)
        return self.turn()

    def settle(self):
        g = self.g
        if g.setup_at is None:
            spots = g.village_spots(self.seat)
            at = self.rng.choice(spots) if self.level == 1 else self.pick(spots, self.site)
            return {"type": "build", "what": "village", "at": at}
        return self.first_road()

    def first_road(self):
        """방금 놓은 마을에서 가장 좋은 다음 자리 쪽으로."""
        g, b, v = self.g, self.g.board, self.g.setup_at
        roads = g.edge_spots(self.seat, "road")
        if not roads:
            return {"type": "build", "what": "ship", "at": self.rng.choice(g.edge_spots(self.seat, "ship"))}

        def worth(e):
            w = sum(b.edges[e]) - v
            ends = [sum(b.edges[x]) - w for x in b.vedges[w] if x != e and b.eland[x] and x not in g.road]
            free = [u for u in ends if u not in g.house and b.vland[u]
                    and not any(sum(b.edges[x]) - u in g.house for x in b.vedges[u])]
            return max((self.site(u) for u in free), default=0)

        return {"type": "build", "what": "road",
                "at": self.rng.choice(roads) if self.level == 1 else self.pick(roads, worth)}

    def before_roll(self):
        g, me = self.g, self.seat
        cards = g.cards[me]
        if g.town:
            if "fortune" in cards and self.level >= 2:
                def worth(n):
                    return sum(
                        (2 if g.house[v]["city"] else 1)
                        for i, t in enumerate(g.board.tiles) if t["num"] == n and i != g.robber
                        for v in t["v"] if g.house.get(v, {}).get("seat") == me)
                total = self.pick([n for n in range(2, 13) if n != 7], worth)
                red = max(1, total - 6)
                return {"type": "play", "card": "fortune", "red": red, "white": total - red}
        elif self.level >= 3 and "jangseung" in cards and not g.played and self.blocked():
            return {"type": "play", "card": "jangseung"}
        return None

    def blocked(self):
        return any(self.g.house.get(v, {}).get("seat") == self.seat for v in self.g.board.tiles[self.g.robber]["v"])

    def turn(self):
        g, me = self.g, self.seat
        if self.rng.random() < self.skill["slip"] and len(g.cards[me]) <= HAND_PLANS:
            return {"type": "end"}
        plan = self.goals()
        won = self.finish(plan)
        if won:
            return won
        card = self.use_card(plan)
        if card:
            return card
        if g.town and self.level >= 3:
            for v in g.ready(me):
                if g.chase_ok(v) and self.blocked():
                    return {"type": "chase", "at": v}
        if g.free_up:
            up = [v for v, x in g.guards.items() if g.can_promote(me, x)]
            if up:
                return {"type": "promote", "at": max(up, key=lambda v: g.guards[v]["level"])}
        if plan:
            step = self.buy(plan) or self.swap(plan[0]) or self.propose(plan[0])
            if step:
                return step
        if g.town and len(g.cards[me]) > HAND_PLANS:
            return self.on_drop(None)
        return {"type": "end"}

    def finish(self, plan):
        """이번에 이길 수 있으면 다른 계획보다 먼저."""
        if self.level < 3:
            return None
        gap = self.g.goal - self.scores[self.seat]
        for _, name, cost, now, act in plan:
            points = {"village": 1, "city": 1, "route": 2 if self.g.route_owner != self.seat else 0}.get(name, 0)
            if name == "village" and self.g.board.zone[act["at"]] not in ("M", *self.g.isles[self.seat]):
                points += 2
            if name == "improve" and self.g._takes_crown(self.seat, act["track"], self.g.level[self.seat][act["track"]] + 1):
                points = 2
            if points >= gap:
                if not self.lack(cost):
                    return act
                step = self.swap((9, name, cost, now, act))
                if step and self.swappable(cost):
                    return step
        return None

    def buy(self, plan):
        crowded = sum(self.hand.values()) > self.limit()
        top, first = plan[0][0], plan[0][2]
        for i, (score, name, cost, now, act) in enumerate(plan):
            if self.lack(now):
                continue
            if i == 0 or self.level == 1:
                return act
            if self.level <= 3:
                if score > top * (0.35 if self.level == 2 else 0.55):
                    return act
                continue
            # 으뜸 계획을 늦추지 않거나, 손패가 넘쳐 버릴 위험이 있을 때만
            after = {k: n - now.get(k, 0) for k, n in self.hand.items()}
            delay = self.wait_for(first, after) - self.wait_for(first)
            if delay < self.w["patience"] or (crowded and score > top * 0.3) or score / (1 + delay / 6) > top * 0.8:
                return act
        return None

    def swappable(self, cost):
        """은행 거래만으로 모자란 것을 다 채울 수 있나."""
        spare = sum(max(0, self.hand[k] - cost.get(k, 0)) // self.rates[k] for k in self.kinds)
        return spare >= sum(self.lack(cost).values())

    def swap(self, goal):
        """은행이나 항구에서 바꾼다."""
        cost = goal[2] if self.level >= 4 else goal[3]
        lack = self.lack(cost)
        if not lack or (self.level == 1 and self.rng.random() < 0.6):
            return None
        crowded = sum(self.hand.values()) > self.limit()
        if not self.swappable(cost) and not crowded:
            return None
        spare = [k for k in self.kinds if self.hand[k] - cost.get(k, 0) >= self.rates[k]]
        get = [k for k in lack if self.g.bank[k]]
        if not spare or not get:
            return None
        give = max(spare, key=lambda k: (self.hand[k] - cost.get(k, 0)) / self.rates[k])
        return {"type": "bank", "give": give, "get": min(get, key=lambda k: self.income[k])}

    # ── 사람과의 거래 ─────────────────────────────────────
    def propose(self, goal):
        g = self.g
        if self.level < 3 or g.partner or g.offers >= (2 if self.level == 5 else 1):
            return None
        if self.rng.random() < 0.4:  # 차례마다 물으면 사람이 번거롭다
            return None
        cost = goal[2]
        lack = self.lack(cost)
        spare = [k for k in self.kinds if self.hand[k] > cost.get(k, 0)]
        if not lack or not spare or sum(lack.values()) > (2 if self.level < 5 else 3):
            return None
        if not any(g.count(s) for s in self.foes):
            return None
        want = min(lack, key=lambda k: self.income[k])
        give = max(spare, key=lambda k: self.hand[k] - cost.get(k, 0) + self.income[k])
        n = 2 if g.offers and self.hand[give] - cost.get(give, 0) >= 2 else 1
        if g.offers and n == 1:
            return None
        return {"type": "offer", "give": {give: n}, "get": {want: 1}}

    def gain_of(self, give, get):
        """이렇게 바꾸면 으뜸 계획이 얼마나 빨라지나."""
        plan = self.goals()
        after = {k: self.hand[k] - give.get(k, 0) + get.get(k, 0) for k in KINDS}
        extra = 0.5 * (sum(get.values()) - sum(give.values()))
        if not plan:
            return extra
        cost = plan[0][2]
        return self.wait_for(cost) - self.wait_for(cost, after) + extra

    def danger(self, s):
        """이 사람을 도우면 위험한가."""
        return self.level >= 4 and (
            self.scores[s] >= self.g.goal - 2
            or (self.scores[s] >= self.g.goal * 0.6 and self.scores[s] >= self.scores[self.seat] + 2))

    def answer(self):
        g, o = self.g, self.g.offer
        if self.seat in o["replies"]:
            return None
        say = {"type": "reply", "id": o["id"], "answer": "no"}
        if any(self.hand[k] < n for k, n in o["get"].items()):
            return {**say, "answer": "none"}
        if self.danger(g.actor):
            return say
        if self.level == 1:
            ok = self.rng.random() < 0.6
        elif self.level == 2:
            ok = sum(o["give"].values()) >= sum(o["get"].values()) and all(self.hand[k] > n for k, n in o["get"].items())
        else:
            ok = self.gain_of(o["get"], o["give"]) > (0.2 if self.level == 3 else self.w["extra"])
        return {**say, "answer": "yes" if ok else "no"}

    def close(self, waited):
        g, o = self.g, self.g.offer
        deals = []
        for s, r in o["replies"].items():
            if r["answer"] in ("no", "none") or self.danger(s):
                continue
            give, get = (r["get"], r["give"]) if r["answer"] == "counter" else (o["give"], o["get"])
            if any(self.hand[k] < n for k, n in give.items()) or any(g.hand[s][k] < n for k, n in get.items()):
                continue
            gain = self.gain_of(give, get)
            if r["answer"] == "yes" or gain > 0.5:
                deals.append((gain - 0.3 * self.scores[s], s, {"give": give, "get": get}))
        if deals and (len(o["replies"]) == g.n - 1 or waited >= 3):
            _, s, seen = max(deals, key=lambda d: d[0])
            return {"type": "deal", "id": o["id"], "target": s, "seen": seen}
        if len(o["replies"]) < g.n - 1 and waited < REPLY_WAIT:
            return (3 if deals else REPLY_WAIT) - waited
        return {"type": "withdraw"}

    # ── 카드 ──────────────────────────────────────────────
    def rich(self, kinds, most):
        """남들이 가장 많이 들고 있을 법한 것과 그 어림 장수."""
        best = (0, kinds[0])
        for k in kinds:
            total = 0
            for s in self.foes:
                earn = self.earn(s)
                share = (earn[k] + 0.02) / (sum(earn[x] for x in self.kinds) + 0.1)
                total += min(most, self.g.count(s) * share)
            best = max(best, (total, k))
        return best

    def use_card(self, plan):
        g, me = self.g, self.seat
        if (g.played and not g.town) or (self.level == 1 and self.rng.random() < 0.6):
            return None
        for card in dict.fromkeys(g.cards[me]):
            extra = self.card_plan(card, plan)
            if extra is not None:
                return {"type": "play", "card": card, **extra}
        return None

    def card_plan(self, card, plan):
        """지금 쓸 만하면 필요한 선택을, 아니면 None."""
        g, me = self.g, self.seat
        cost = plan[0][2] if plan else {}
        lack = self.lack(cost)
        if card == "jangseung":
            return {} if self.level <= 2 or self.blocked() or g.army_owner != me or len(g.cards[me]) > 1 else None
        if card == "paths":
            if any(g.edge_spots(me, k) for k in ("road", "ship")) and (
                self.level <= 2 or any(name in ("path", "route") for _, name, *_ in plan[:4])):
                return {}
        if card == "harvest":
            if (0 < sum(lack.values()) <= 2 or self.level <= 2) and sum(g.bank[r] for r in RES) >= 2:
                return {"cards": self.choose(2, plan)}
        if card in ("corner", "levy", "tribute"):
            most = {"corner": 99, "levy": 2, "tribute": 1}[card]
            n, k = self.rich(GOODS if card == "tribute" else RES, most)
            if self.level <= 2:
                return {"kind": self.rng.choice(GOODS if card == "tribute" else RES)}
            if n >= (2.5 if card == "corner" else 1) or (n >= 1 and k in lack and sum(lack.values()) <= n):
                return {"kind": k}
        if card == "ferry":
            k = max(self.kinds, key=lambda k: self.hand[k] - cost.get(k, 0))
            if self.rates[k] > 2 and self.hand[k] - cost.get(k, 0) >= 2 and lack:
                return {"kind": k}
        mine = self.g.score(me, False)
        ahead = [s for s in self.foes if self.scores[s] > mine and g.count(s)]
        if card == "broker" and ahead:
            return {"target": max(ahead, key=lambda s: (self.scores[s], g.count(s)))}
        if card == "banquet" and ahead:
            return {}
        if card == "sabotage" and any(self.scores[s] >= mine and g.count(s) > 3 for s in self.foes):
            return {}
        if card == "spy":
            held = [s for s in self.foes if g.cards[s]]
            if held:
                return {"target": max(held, key=lambda s: len(g.cards[s]))}
        if card == "stall":
            spots = g.stall_spots(me)
            if spots and not (g.stall and g.stall[1] == me and self.level >= 3):
                return {"at": self.pick(spots, lambda i: self.income[g.board.tiles[i]["kind"]])}
        if card == "port":
            rich = [k for k in RES if self.hand[k] > cost.get(k, 0)]
            if rich and any(g.cities(s) and g.count(s) > 2 for s in self.foes):
                return {}
        if card == "defect":
            armed = [x["seat"] for x in g.guards.values() if x["seat"] != me]
            if armed:
                return {"target": max(set(armed), key=lambda s: (g.power(s), armed.count(s)))}
        if card == "plot" and g.plot_spots(me):
            return {"at": max(g.plot_spots(me), key=lambda v: (g.guards[v]["on"], g.guards[v]["level"]))}
        if card == "detour":
            theirs = [e for e in g.open_roads() if g.road[e][0] != me]
            if theirs:
                return {"at": self.pick(theirs, lambda e: self.scores[g.road[e][0]] + 3 * (g.route_owner == g.road[e][0]))}
        if card == "survey":
            return self.renumber()
        if card == "goblinfire" and g.raids:
            return {}
        asleep = [x for x in g.guards.values() if x["seat"] == me and not x["on"]]
        if card == "muster" and asleep and (self.level <= 2 or g.raid >= 3):
            return {}
        if card in ("canal", "quarry"):
            kind = "rice" if card == "canal" else "stone"
            if self.income[kind]:
                return {}
        if card == "together" and not g.discount and any(
            name == "improve" and sum(self.lack(c).values()) <= 1 for _, name, c, *_ in plan):
            return {}
        if card == "rampart" and g.pieces(me, "wall") < LIMIT["wall"]:
            spots = [v for v in g.cities(me) if not g.house[v]["wall"]]
            return {"at": spots[0]} if spots else None
        if card == "tiler" and not self.lack({"stone": 2, "rice": 1}) and g.city_spots(me):
            return {"at": self.pick(g.city_spots(me), lambda v: sum(self.yields(v).values()))}
        if card == "drill" and any(g.can_promote(me, x) for x in g.guards.values()):
            return {}
        return None

    def renumber(self):
        """내 칸은 잘 나오는 숫자로, 남의 칸은 덜 나오는 숫자로."""
        g, tiles = self.g, self.g.board.tiles
        size = {}
        for i in g.card_spots(self.seat, "survey"):
            size[i] = 0
            for v in tiles[i]["v"]:
                h = g.house.get(v)
                if h:
                    size[i] += (2 if h["city"] else 1) * (1 if h["seat"] == self.seat else -0.4)
        best = max(((size[a] - size[b]) * (pips(tiles[b]["num"]) - pips(tiles[a]["num"])), a, b)
                   for a in size for b in size if a != b)
        return {"from": best[1], "at": best[2]} if best[0] > 0 else None

    # ── 답해야 하는 일 ────────────────────────────────────
    def choose(self, n, plan):
        """은행에서 고를 재료 n장."""
        g, hand, out = self.g, dict(self.hand), {}
        bank = {r: g.bank[r] for r in RES}
        cost = plan[0][2] if plan and self.level >= 2 else {}
        for _ in range(n):
            left = [r for r in RES if bank[r]]
            need = [r for r in left if hand[r] < cost.get(r, 0)]
            k = min(need or left, key=lambda r: (self.income[r], hand[r])) if self.level >= 2 else self.rng.choice(left)
            out[k] = out.get(k, 0) + 1
            hand[k] += 1
            bank[k] -= 1
        return out

    def on_gold(self, p):
        return {"type": "gold", "cards": self.choose(p["need"][self.seat], self.goals())}

    def on_discard(self, p):
        if self.level == 1:
            return self.g._plain(self.seat)
        plan = self.goals()
        cost = plan[0][2] if plan else {}
        hand, out = dict(self.hand), {}
        for _ in range(p["need"][self.seat]):
            # 계획에 남는 것, 다시 벌기 쉬운 것부터
            k = max((k for k in hand if hand[k]),
                    key=lambda k: (hand[k] > cost.get(k, 0), hand[k] - cost.get(k, 0) + 4 * self.income[k]))
            hand[k] -= 1
            out[k] = out.get(k, 0) + 1
        return {"type": "discard", "cards": out}

    def on_robber(self, p):
        g, me = self.g, self.seat
        land = [i for i in g.robber_spots() if g.board.tiles[i]["kind"] != "sea"]
        if self.level == 1:
            return {"type": "robber", "at": self.rng.choice(land)}

        def worth(i):
            t, value = g.board.tiles[i], 0
            for v in t["v"]:
                h = g.house.get(v)
                if not h:
                    continue
                size = pips(t["num"]) * (2 if h["city"] else 1)
                if h["seat"] == me:
                    value -= 3 * size + 3
                else:
                    weight = (0.4 + self.scores[h["seat"]] / g.goal) ** (3 if self.level >= 4 else 1)
                    value += size * weight + (1.2 if g.count(h["seat"]) else 0)
            return value

        low = min(worth(i) for i in land)
        return {"type": "robber", "at": self.pick(land, lambda i: worth(i) - low)}

    def on_steal(self, p):
        if self.level <= 2:
            return {"type": "steal", "target": self.rng.choice(p["from"])}
        return {"type": "steal", "target": max(
            p["from"], key=lambda s: (self.danger(s), self.g.count(s) + self.scores[s] / 2))}

    def on_roads(self, p):
        g, me = self.g, self.seat
        spots = {k: g.edge_spots(me, k) for k in ("road", "ship")}
        if self.level >= 2:
            for _, name, _, _, act in self.goals():
                if name in ("path", "route") and act["at"] in spots[act["what"]]:
                    return act
        what = "road" if spots["road"] else "ship"
        return {"type": "build", "what": what, "at": self.rng.choice(spots[what])}

    def on_deck(self, p):
        decks = [t for t, d in self.g.plan_decks.items() if d]
        return {"type": "deck", "track": max(decks, key=lambda t: (self.g.level[self.seat][t], self.rng.random()))}

    def on_pillage(self, p):
        return {"type": "pillage", "at": min(p["spots"], key=lambda v: (
            self.g.house[v]["wall"], sum(self.yields(v, True).values())))}

    def on_crown(self, p):
        return {"type": "crown", "at": max(p["spots"], key=lambda v: sum(self.yields(v, True).values()))}

    def on_desert(self, p):
        return {"type": "desert", "at": min(p["spots"], key=lambda v: (
            self.g.guards[v]["level"], self.g.guards[v]["on"]))}

    def on_pay(self, p):
        return {"type": "pay", "kind": max(GOODS, key=lambda k: self.hand[k])}

    def on_port(self, p):
        plan = self.goals()
        cost = plan[0][2] if plan else {}
        rich = [k for k in RES if self.hand[k] > cost.get(k, 0)]
        left = [s for s in p["left"] if self.g.cities(s) and self.g.count(s)]
        if not rich or not left:
            return {"type": "done"}
        return {"type": "port", "target": max(left, key=self.g.count), "kind": max(rich, key=lambda k: self.hand[k])}

    def on_peek(self, p):
        """카드 덕에 이때만은 상대의 패를 볼 수 있다."""
        if p["what"] == "plans":
            good = ["survey", "defect", "levy", "broker", "stall", "goblinfire", "canal", "quarry", "fortune"]
            held = self.g.cards[p["target"]]
            return {"type": "peek", "card": next((c for c in good if c in held), held[0])}
        plan = self.goals()
        cost, theirs, out = (plan[0][2] if plan else {}), dict(self.g.hand[p["target"]]), {}
        for _ in range(p["left"]):
            k = max((k for k in theirs if theirs[k]), key=lambda k: (
                cost.get(k, 0) > self.hand[k] + out.get(k, 0), k in GOODS, -self.income[k]))
            theirs[k] -= 1
            out[k] = out.get(k, 0) + 1
        return {"type": "peek", "cards": out}

    def on_drop(self, p):
        weak = ["detour", "plot", "rampart", "drill", "ferry", "together", "quarry", "canal", "tribute", "paths"]
        cards = self.g.cards[self.seat]
        return {"type": "drop", "card": next((c for c in weak if c in cards), cards[-1])}

    def on_retreat(self, p):
        return {"type": "retreat", "at": self.rng.choice(p["spots"])}
