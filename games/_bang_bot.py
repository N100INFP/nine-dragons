"""황야의 한 방 NPC. view(seat)에 보이는 것과, 모두가 본 공격 기록(feud)만으로 정한다.

모든 수에 점수를 매겨 가장 좋은 것을 고른다. 단계가 오를수록
  1 아무렇게나 쏘고 자주 안 피한다
  2 보안관만 구별하고 나머지는 대충 찍는다
  3 누가 누구를 쐈는지 보고 정체를 짐작하지만 자주 흔들린다
  4 덜 흔들린다
  5 흔들리지 않고, 막타와 남은 역할까지 헤아린다
"""
import math

GUNS = {"rapid": 1, "long": 2, "double": 3, "rider": 4, "sniper": 5}
PREY = {"deputy": "renegade", "renegade": "outlaw", "outlaw": "deputy"}
BLUR = {2: 2.2, 3: 1.3, 4: 0.8, 5: 0.0}
LAZY = {2: 0.22, 3: 0.1, 4: 0.06, 5: 0.0}  # 낼 것이 있어도 차례를 마칠 확률
READ = {2: 0.0, 3: 0.6, 4: 1.0, 5: 1.0}    # 공격 기록을 얼마나 믿는가


def choose(view, me, level, rng, feud):
    mind = Mind(view, me, level, rng, feud)
    if view["ask"]:
        return {"type": "reply", **getattr(mind, view["ask"]["kind"])()}
    return mind.turn()


class Mind:
    def __init__(self, view, me, level, rng, feud):
        self.v, self.me, self.level, self.rng, self.feud = view, me, level, rng, feud
        self.players = view["players"]
        self.self = self.players[me]
        self.alive = [s for s, p in enumerate(self.players) if p["alive"]]
        self.hate = self.feelings()
        self.hand = view["hand"]

    # ── 정체 짐작 ──
    def beliefs(self):
        """자리마다 역할별 확률."""
        known = {s: p["role"] for s, p in enumerate(self.players) if p["role"]}
        left = dict(self.v["count"])
        for role in known.values():
            left[role] -= 1
        odds = {s: {known[s]: 1.0} for s in known}
        unknown = [s for s in self.alive if s not in known]
        read = READ.get(self.level, 0)
        boss = next((s for s, r in known.items() if r == "sheriff"), None)
        for step in range(3):
            fresh = {}
            for s in unknown:
                at_boss = self.feud[s][boss] if boss is not None else 0
                at_bad = at_good = 0.0
                if step:
                    for t, n in enumerate(self.feud[s]):
                        if t in (s, boss) or t not in odds:
                            continue
                        at_bad += n * odds[t].get("outlaw", 0)
                        at_good += n * odds[t].get("deputy", 0)
                score = {
                    "outlaw": 1.0 * at_boss + 0.4 * at_good - 0.5 * at_bad,
                    "deputy": -1.8 * at_boss - 0.3 * at_good + 0.4 * at_bad,
                    "renegade": 0.1 * at_boss + 0.1 * at_good + 0.1 * at_bad,
                }
                weight = {r: left[r] * math.exp(max(-6, min(6, read * x))) for r, x in score.items()}
                total = sum(weight.values()) or 1
                fresh[s] = {r: w / total for r, w in weight.items()}
            odds.update(fresh)
        return odds

    def feelings(self):
        """자리마다 해치고 싶은 정도. 음수면 지키고 싶다."""
        mine, players = self.self["role"], self.players
        others = [s for s in self.alive if s != self.me]
        if self.v["trio"]:
            prey = PREY[mine]
            target = next((s for s in others if players[s]["role"] == prey), None)
            return {s: 1.0 if target in (s, None) else 0.45 for s in others}
        odds = self.beliefs()
        bad = self.v["count"]["outlaw"] - sum(p["role"] == "outlaw" for p in players if not p["alive"])
        like = {
            "outlaw": {"sheriff": 1.1, "deputy": 0.6, "renegade": 0.35, "outlaw": -0.9},
            "deputy": {"sheriff": -1.2, "deputy": -0.9, "renegade": 0.6, "outlaw": 1.0},
            "sheriff": {"deputy": -1.2, "renegade": 0.7, "outlaw": 1.0},
            "renegade": {"sheriff": -0.6, "deputy": 0.6 if bad < 2 else 0.3, "outlaw": 0.9},
        }[mine]
        if mine == "renegade" and len(others) == 1:
            like = {"sheriff": 1.1}
        return {s: sum(p * like.get(r, 0) for r, p in odds[s].items()) for s in others}

    # ── 카드의 쓸모 ──
    def worth(self, card):
        """손에 들고 있을 때의 가치."""
        kind, person = card["kind"], self.self["person"]
        table = {c["kind"] for c in self.self["table"]}
        if kind in table:
            return 0.5
        if kind in GUNS:
            return (3.5 if person != "twin" else 1.0) if kind == "rapid" else max(0.4, 1.2 * (GUNS[kind] - self.self["reach"]))
        base = {"bang": 3.0, "miss": 3.6, "beer": 4.5, "safe": 7, "wagon": 5.5, "gatling": 4, "wolves": 3.2, "duel": 3.2,
                "panic": 3.4, "kick": 3.2, "barrel": 5, "horse": 4.5, "scope": 3.8, "jail": 3, "store": 2.5, "feast": 2, "dynamite": 1.5}[kind]
        if kind == "bang" and (person == "twin" or "rapid" in table):
            base += 0.7
        if kind == "miss" and person == "flip":
            base += 0.5
        if kind == "beer" and len(self.alive) <= 2:
            return 0.1
        return base

    def spare(self, cards, count):
        """덜 아까운 것부터 count장."""
        if self.level == 1:
            return self.rng.sample(cards, count)
        seen, scored = {}, []
        for c in sorted(cards, key=lambda c: -self.worth(c)):
            n = seen[c["kind"]] = seen.get(c["kind"], 0) + 1
            scored.append((self.worth(c) - 0.9 * (n - 1), c["id"], c))
        return [c for _, _, c in sorted(scored)[:count]]

    # ── 대답 ──
    def cards(self, ids):
        return {"cards": list(ids)}

    def dodge(self):
        usable, need = self.v["ask"]["usable"], self.v["ask"]["need"]
        if not usable or self.level == 1 and self.rng.random() < 0.35:
            return self.cards([])
        return self.cards([c["id"] for c in self.spare([c for c in self.hand if c["id"] in usable], need)])

    def wolves(self):
        usable = self.v["ask"]["usable"]
        if not usable or self.level == 1 and self.rng.random() < 0.35:
            return self.cards([])
        return self.cards([c["id"] for c in self.spare([c for c in self.hand if c["id"] in usable], 1)])

    def duel(self):
        ask = self.v["ask"]
        rival = ask["to"] if ask["by"] == self.me else ask["by"]
        if self.level >= 3 and self.hate[rival] < -0.3 and self.self["hp"] > 1 and self.self["hp"] >= self.players[rival]["hp"]:
            return self.cards([])
        return self.wolves()

    def save(self):
        usable = self.v["ask"]["usable"]
        beers = [c["id"] for c in self.hand if c["id"] in usable and c["kind"] == "beer" and len(self.alive) > 2]
        if beers:
            return self.cards(beers[:1])
        return self.cards([c["id"] for c in self.spare(self.hand, 2)])

    def store(self):
        goods = self.v["goods"]
        if self.level == 1:
            return {"card": self.rng.choice(goods)["id"]}
        return {"card": max(goods, key=lambda c: self.worth(c) + self.shake())["id"]}

    def draw(self):
        looked = self.v["ask"]["cards"]
        if looked:
            return {"card": self.spare(looked, 1)[0]["id"]}
        if self.self["person"] == "recycle":
            return {"source": "trash" if self.worth(self.v["trash"]) >= 2.9 else "deck"}
        prey = [s for s in self.hate if self.players[s]["hand"]]
        best = max(prey, key=lambda s: self.hate[s] + self.shake() * 0.3)
        return {"source": best if self.hate[best] > 0 else "deck"}

    # ── 내 차례 ──
    def shake(self):
        return self.rng.gauss(0, BLUR.get(self.level, 2.5))

    def turn(self):
        if self.self["person"] == "herb" and self.level >= 3 and self.self["hp"] < self.self["max"] and self.v["extra"] >= 2:
            return {"type": "herb", "cards": [c["id"] for c in self.spare(self.hand, 2)]}
        moves = [(s + self.shake() if s > 0 else s, m) for s, m in self.moves()]
        if self.level == 1:
            moves = [(self.rng.random(), m) for _, m in moves] if self.rng.random() < 0.75 else []
        elif self.rng.random() < LAZY[self.level]:
            moves = []
        moves.sort(key=lambda x: -x[0])
        if moves and moves[0][0] > 0:
            return {"type": "play", **moves[0][1]}
        return {"type": "end", "cards": [c["id"] for c in self.spare(self.hand, self.v["extra"])]}

    def moves(self):
        """(점수, 행동). 먼저 하는 게 좋은 일일수록 점수도 높게 준다."""
        for card in self.hand:
            if not card["ok"]:
                continue
            kind, base = card["kind"], {"card": card["id"]}
            if kind == "miss":
                kind = "bang"  # 바꿔 쓰는 인물
            if card["to"] is None:
                score = self.solo(kind)
                if score is not None:
                    yield score, base
                continue
            for to in card["to"]:
                yield from ((s, {**base, "to": to, **m}) for s, m in getattr(self, "at_" + kind)(to, self.hate[to]))

    def solo(self, kind):
        me, hate = self.self, self.hate
        table = {c["kind"] for c in me["table"]}
        if kind in ("safe", "wagon"):
            return 12
        if kind == "store":
            return 9 if self.level < 5 or sum(hate.values()) < 1.5 else 2
        if kind in ("barrel", "horse", "scope"):
            return 11
        if kind in GUNS:
            shots = sum(c["kind"] == "bang" or me["person"] == "flip" and c["kind"] == "miss" for c in self.hand)
            if kind == "rapid":
                near = any(h > 0.2 and self.players[s]["gap"] <= 1 for s, h in hate.items())
                return 8 if shots >= 2 and near and me["person"] != "twin" else -1 if me["reach"] > 1 else 1
            if "rapid" in table and shots >= 2:
                return -1
            return 10 if GUNS[kind] > me["reach"] else -1
        if kind == "beer":
            return 10 if me["hp"] <= 2 else 4
        if kind == "feast":
            gain = (me["hp"] < me["max"]) * 1.0
            return 4 * (gain - sum(h * (self.players[s]["hp"] < self.players[s]["max"]) for s, h in hate.items()))
        if kind == "dynamite":
            return 1.5 if sum(hate.values()) > 0.8 else -1
        # 난사, 늑대 떼: 모두 다친다
        return 3.2 * sum(h * (1.8 if self.players[s]["hp"] == 1 else 1) for s, h in hate.items())

    def at_bang(self, to, hate):
        p = self.players[to]
        score = hate * (5 + (4 if p["hp"] == 1 else 0) - 0.25 * p["hp"] - 0.15 * p["hand"])
        if any(c["kind"] == "barrel" for c in p["table"]) or p["person"] == "cask":
            score *= 0.8
        # 정체가 흐린 사람을 보안관이 끝장내면 손해가 크다.
        if self.level >= 4 and self.self["role"] == "sheriff" and p["hp"] == 1 and hate < 0.4:
            score = -1
        yield score, {"aim": self.rng.choice((0, 1, 1, 2)) if self.level < 4 else 2}

    def at_duel(self, to, hate):
        mine = sum(c["kind"] == "bang" or self.self["person"] == "flip" and c["kind"] == "miss" for c in self.hand)
        theirs = self.players[to]["hand"] * 0.33
        if self.level >= 3 and mine + 0.6 < theirs or self.level >= 4 and self.self["hp"] == 1 and mine < theirs + 0.7:
            return
        yield hate * (4.5 + (4 if self.players[to]["hp"] == 1 else 0)), {}

    def at_jail(self, to, hate):
        yield hate * (6 if self.players[to]["hand"] > 1 else 5), {}

    def at_panic(self, to, hate):
        yield from self.strip(to, hate, 1.2)

    def at_kick(self, to, hate):
        yield from self.strip(to, hate, 0)

    def strip(self, to, hate, gain):
        p = self.players[to]
        if p["hand"]:
            yield hate * (6.2 if p["hand"] <= 2 else 5.6) + gain, {}
        for c in p["table"]:
            kind = c["kind"]
            if kind in ("jail", "dynamite"):
                value = -hate * 6 if kind == "jail" else -hate * 2
            else:
                value = hate * (7.5 if kind in ("barrel", "horse") else 5.8 if kind == "scope" else 4.5 + GUNS.get(kind, 0) * 0.5) + gain
            yield value, {"pick": c["id"]}
