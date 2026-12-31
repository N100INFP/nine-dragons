"""마지막 불씨 규칙. 네트워크와 무관한 순수 게임 로직.

겹쳐 놓은 카드에서 번갈아 하나씩 가져와 세 갈래 승리(길, 부족, 땅)를 다툰다.
카드와 땅의 내용은 _ember_data.py, NPC는 _ember_bot.py에 있다.
"""
from . import _ember_bot
from ._ember_data import (ALLIES, BONUS, CARDS, EMBER, GAP, GOAL, HOME, LAYOUTS, NEAR, SHADOW, SITES,
                          SKILLS, TOKENS, TRIBES)
from .base import BaseGame, Illegal

UNITS = 15
OPEN_SITES = 3
SKIPPABLE = {"move", "kill", "raze", "revive", "grey", "forget"}
AUTO = {"coins", "drain", "step", "again", "fort"}


class Game(BaseGame):
    title = "마지막 불씨"
    based_on = "반지의 제왕: 중간계를 위한 결투"
    summary = "불씨를 지키는 여명과 뒤쫓는 그믐, 둘이서 겨루는 세 갈래 승부예요."
    min_players = 2
    max_players = 2
    options = [{"id": "allies", "label": "확장: 동료와 기운", "type": "bool", "default": False}]

    def setup(self):
        rng = self.rng
        first = rng.randrange(2)  # 그믐이 먼저 한다
        self.sides = [SHADOW, EMBER] if first == 0 else [EMBER, SHADOW]
        self.turn = first
        self.people = [{"coins": 2 if side == SHADOW else 4, "cards": [], "skills": [0] * 5, "choices": [],
                        "tribes": [0] * 6, "links": [], "tokens": [], "trio": False, "step": 0,
                        "power": 0, "hand": [], "out": []} for side in self.sides]
        self.units = [[2 if r == HOME[side] else 0 for r in range(7)] for side in self.sides]
        self.forts = [[0] * 7 for _ in range(2)]
        self.stacks = [rng.sample(ids, 3) for ids in
                       ([t for t in TOKENS if TOKENS[t]["tribe"] == k] for k in range(6))]
        self.pile = rng.sample(range(7), 7)
        self.sites = []
        self.decks = [rng.sample([c for c in CARDS if CARDS[c]["chapter"] == k], 20) for k in range(3)]
        self.discard = []
        if self.options.get("allies"):
            for p, side in zip(self.people, self.sides):
                p["power"] = 1
                p["hand"] = rng.sample([a for a in ALLIES if ALLIES[a]["side"] == side], 3)
        self.queue = []  # 처리할 효과. 맨 앞에서 사람의 선택을 기다릴 수 있다
        self.acted = self.called = self.again = False
        self.how = None
        self.power = 0  # 이번 행동의 기세. 연출에만 쓴다
        self.log, self.count = [], 0
        self.chapter = -1
        self._deal()

    def note(self, kind, **what):
        self.log.append({"n": self.count, "seat": self.turn, "chapter": self.chapter, "t": kind, **what})
        self.count += 1
        if len(self.log) > 40:
            del self.log[0]

    def _deal(self):
        self.chapter += 1
        self.slots = list(self.decks[self.chapter])
        self.up = [r % 2 == 0 for r, _ in LAYOUTS[self.chapter][0]]
        self.charms = []
        if self.options.get("allies"):
            self.charms = sorted(self.rng.sample([i for i, up in enumerate(self.up) if not up], 2))
        while len(self.sites) < OPEN_SITES and self.pile:
            self.sites.append(self.pile.pop())
        self.note("chapter")

    # 계산
    def free(self, i):
        return self.slots[i] is not None and all(self.slots[j] is None for j in LAYOUTS[self.chapter][1][i])

    def has(self, seat, token):
        return token in self.people[seat]["tokens"]

    def lacking(self, seat, cost):
        """모자라는 재주 수. 하나씩 동전 1개로 때운다."""
        p = self.people[seat]
        miss = [max(0, cost.count(s) - p["skills"][k]) for k, s in enumerate(SKILLS)]
        total = sum(miss)
        if total and p["choices"]:
            best = 0
            for mask in range(1 << len(p["choices"])):
                left, used = miss[:], 0
                for k, pair in enumerate(p["choices"]):
                    i = SKILLS.index(pair[mask >> k & 1])
                    if left[i]:
                        left[i] -= 1
                        used += 1
                best = max(best, used)
            total -= best
        if total and "sage" in p["tokens"]:
            total -= 1
        return total

    def card_price(self, seat, id):
        c = CARDS[id]
        if c["via"] and c["via"] in self.people[seat]["links"]:
            return 0
        return c["price"] + self.lacking(seat, c["cost"])

    def site_price(self, seat, region):
        extra = 0 if self.has(seat, "deed") else sum(self.forts[seat])
        return extra + self.lacking(seat, SITES[region]["cost"])

    def tribes(self, seat):
        return sum(n > 0 for n in self.people[seat]["tribes"]) + self.has(seat, "feather")

    def land(self, seat):
        return sum(1 for r in range(7) if self.units[seat][r] or self.forts[seat][r])

    def distance(self):
        """그림자가 불씨까지 남긴 칸."""
        e = self.sides.index(EMBER)
        return GAP + self.people[e]["step"] - self.people[1 - e]["step"]

    def callable(self, seat):
        """지금 부르거나 떠나보낼 수 있는 동료."""
        p = self.people[seat]
        if self.called:
            return []
        return (p["hand"] if p["power"] >= 1 else []) + (p["out"] if p["power"] >= 2 else [])

    # 행동
    def act(self, seat, action):
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        kind = action.get("type")
        if self.queue:
            if kind != "pick":
                raise Illegal("먼저 효과를 고르세요.")
            self._pick(action.get("value"))
        elif kind == "ally":
            self._ally(seat, action.get("ally"))
        elif self.acted:
            if kind != "end":
                raise Illegal("동료를 부르거나 차례를 마쳐 주세요.")
            self._finish()
            return
        elif kind == "take":
            power = action.get("power")
            self.power = min(100, max(0, power)) if type(power) is int else 50
            self._take(seat, action.get("slot"), action.get("how"))
        elif kind == "site":
            self._site(seat, action.get("region"))
        else:
            raise Illegal("지금은 할 수 없는 행동이에요.")
        self._run()

    def _pay(self, seat, price):
        if price > self.people[seat]["coins"]:
            raise Illegal("동전이 모자라요.")
        self.people[seat]["coins"] -= price

    def _take(self, seat, slot, how):
        if type(slot) is not int or not 0 <= slot < 20 or not self.free(slot):
            raise Illegal("지금 가져올 수 없는 카드예요.")
        id = self.slots[slot]
        if how == "sell":
            n = self.chapter + 1 + (2 if self.has(seat, "peddler") else 0)
            self.discard.append(id)
            self.note("sell", card=id, slot=slot, coins=n)
            self.people[seat]["coins"] += n
        elif how == "play":
            c, price = CARDS[id], self.card_price(seat, id)
            linked = bool(c["via"]) and c["via"] in self.people[seat]["links"]
            self._pay(seat, price)
            self.note("play", card=id, slot=slot, pay=price, linked=linked, power=self.power)
            if linked and self.has(seat, "guide"):
                self.queue.append(("coins", 3))
            self._gain(seat, id)
        else:
            raise Illegal("쓸지 팔지 골라 주세요.")
        self.slots[slot] = None
        self.acted = True

    def _gain(self, seat, id):
        """카드를 내 앞에 놓고 효과를 줄 세운다."""
        c, p = CARDS[id], self.people[seat]
        p["cards"].append(id)
        if c["gives"]:
            p["links"].append(c["gives"])
        kind, todo = c["kind"], []
        if kind == "skill":
            if "choice" in c:
                p["choices"].append(c["choice"])
            else:
                for s in c["skill"]:
                    p["skills"][SKILLS.index(s)] += 1
        elif kind == "coin":
            todo.append(("coins", c["coins"]))
        elif kind == "path":
            todo.append(("step", c["step"] + self.has(seat, "stride")))
        elif kind == "army":
            todo.append(("units", c["units"] + self.has(seat, "muster"), c["where"]))
        elif kind == "trick":
            todo += c["does"]
        elif kind == "tribe":
            k = c["tribe"]
            p["tribes"][k] += 1
            if self.has(seat, "festival"):
                todo.append(("coins", 3))
            if self.tribes(seat) >= 6:
                self._win(seat, "tribes")
            if p["tribes"][k] == 2 and self.stacks[k]:
                todo.append(("token", (k,)))
            if not p["trio"] and sum(n > 0 for n in p["tribes"]) >= 3:
                p["trio"] = True
                todo.append(("token", tuple(i for i in range(6) if p["tribes"][i])))
        self.queue = todo + self.queue

    def _site(self, seat, region):
        if type(region) is not int or region not in self.sites:
            raise Illegal("지금 차지할 수 없는 명소예요.")
        price = self.site_price(seat, region)
        self._pay(seat, price)
        self.sites.remove(region)
        self.note("site", region=region, pay=price)
        self.queue = [("fort", region), *SITES[region]["does"]]
        if self.has(seat, "pilgrim"):
            self.queue.append(("again",))
        self.acted = True

    def _ally(self, seat, ally):
        if not isinstance(ally, str) or ally not in self.callable(seat):
            raise Illegal("지금 부를 수 없는 동료예요.")
        p = self.people[seat]
        enter = ally in p["hand"]
        if enter:
            p["hand"].remove(ally)
            p["out"].append(ally)
        else:
            p["out"].remove(ally)
        p["power"] -= 1 if enter else 2
        self.called = True
        self.note("ally", ally=ally, enter=enter)
        self.queue = list(ALLIES[ally]["enter_does" if enter else "leave_does"])

    # 효과
    def choices(self):
        """맨 앞 효과에서 고를 수 있는 값들."""
        kind, *rest = self.queue[0]
        me, foe = self.turn, 1 - self.turn
        if kind == "units":
            return list(rest[1])
        if kind == "move":
            return [[r, to] for r in range(7) if self.units[me][r] for to in NEAR[r]]
        if kind == "kill":
            return [r for r in range(7) if self.units[foe][r]]
        if kind == "raze":
            return [r for r in range(7) if self.forts[foe][r]]
        if kind == "revive":
            return list(self.discard)
        if kind == "grey":
            return [c for c in self.people[foe]["cards"] if CARDS[c]["kind"] == "skill"]
        if kind == "forget":
            return list(self.people[foe]["tokens"])
        if kind == "waste":
            return [i for i in range(20) if self.free(i)]
        if kind == "token":
            tribes = rest[0]
            if len(tribes) == 1:
                return self.stacks[tribes[0]][-2:]
            return [self.stacks[k][-1] for k in tribes if self.stacks[k]]
        return []

    def _run(self):
        """고를 것이 없는 효과를 차례로 처리하고, 사람이 고를 일이 생기면 멈춘다."""
        while self.queue and not self.over:
            kind, *rest = self.queue[0]
            if kind in AUTO:
                self.queue.pop(0)
                getattr(self, "_" + kind)(*rest)
                continue
            options = self.choices()
            if not options or (kind == "units" and sum(self.units[self.turn]) >= UNITS):
                self.queue.pop(0)
            elif len(options) == 1 and kind not in SKIPPABLE:
                self._pick(options[0])
            else:
                return
        if self.over:
            return
        if all(c is None for c in self.slots):  # 동료가 마지막 카드를 치웠다
            self.acted = True
        if self.acted:
            self._reveal()
            if not self.callable(self.turn):
                self._finish()

    def _pick(self, value):
        kind, *rest = self.queue[0]
        if value is None and kind in SKIPPABLE:
            self.queue.pop(0)
            return
        if not any(type(value) is type(o) and value == o for o in self.choices()):
            raise Illegal("고를 수 없는 것이에요.")
        self.queue.pop(0)
        me, foe = self.turn, 1 - self.turn
        if kind == "units":
            n = min(rest[0], UNITS - sum(self.units[me]))
            self.units[me][value] += n
            self.note("units", region=value, count=n, power=self.power, lost=self._fight(value))
            self._conquest()
        elif kind == "move":
            a, b = value
            self.units[me][a] -= 1
            self.units[me][b] += 1
            self.note("move", origin=a, region=b, lost=self._fight(b))
            self._conquest()
            if rest[0] > 1:
                self.queue.insert(0, ("move", rest[0] - 1))
        elif kind == "kill":
            self.units[foe][value] -= 1
            self.note("kill", region=value)
            if rest[0] > 1:
                self.queue.insert(0, ("kill", rest[0] - 1))
        elif kind == "raze":
            self.forts[foe][value] = 0
            self.note("raze", region=value)
        elif kind == "revive":
            self.discard.remove(value)
            self.note("revive", card=value)
            self._gain(me, value)
        elif kind == "grey":
            self._lose_skill(foe, value)
        elif kind == "forget":
            self.people[foe]["tokens"].remove(value)
            self.note("forget", token=value)
        elif kind == "waste":
            n = self.chapter + 1 + (2 if self.has(foe, "peddler") else 0)
            self.discard.append(self.slots[value])
            self.note("waste", card=self.slots[value], slot=value, coins=n)
            self.slots[value] = None
            self.people[foe]["coins"] += n
            self._again()
            self._reveal()
        elif kind == "token":
            self.stacks[TOKENS[value]["tribe"]].remove(value)
            self.people[me]["tokens"].append(value)
            self.note("token", token=value)
            self.queue = list(TOKENS[value]["does"]) + self.queue
            if self.tribes(me) >= 6:
                self._win(me, "tribes")

    def _lose_skill(self, seat, id):
        p, c = self.people[seat], CARDS[id]
        p["cards"].remove(id)
        if "choice" in c:
            p["choices"].remove(c["choice"])
        else:
            for s in c["skill"]:
                p["skills"][SKILLS.index(s)] -= 1
        self.discard.append(id)
        self.note("grey", card=id)

    def _fight(self, r):
        """한 땅에서 만난 부대는 하나씩 함께 사라진다. 잃은 수를 [자리0, 자리1]로 돌려준다."""
        me, foe = self.turn, 1 - self.turn
        lost = [0, 0]
        if self.units[0][r] and self.units[1][r]:
            for a, b in ((me, foe), (foe, me)):
                if self.has(a, "ambush") and self.units[b][r] and self.units[a][r]:
                    self.units[b][r] -= 1
                    lost[b] += 1
            n = min(self.units[0][r], self.units[1][r])
            for s in (0, 1):
                self.units[s][r] -= n
                lost[s] += n
        return lost

    def _coins(self, n):
        self.people[self.turn]["coins"] += n
        self.note("coins", count=n)

    def _drain(self, n):
        foe = self.people[1 - self.turn]
        n = min(n, foe["coins"])
        foe["coins"] -= n
        self.note("drain", count=n)

    def _again(self):
        if not self.again:
            self.again = True
            self.note("again")

    def _fort(self, region):
        self.forts[self.turn][region] = 1
        self.note("fort", region=region)
        self._conquest()

    def _step(self, n):
        p = self.people[self.turn]
        start = p["step"]
        p["step"] += n
        if self.sides[self.turn] == EMBER:
            p["step"] = min(p["step"], GOAL)
        else:
            p["step"] -= max(0, -self.distance())
        self.note("step", origin=start, to=p["step"])
        if self.sides[self.turn] == EMBER and p["step"] >= GOAL:
            self._win(self.turn, "path")
        elif self.distance() <= 0:
            self._win(self.turn, "path")
        self.queue = [BONUS[k] for k in range(start + 1, p["step"] + 1) if k in BONUS] + self.queue

    def _conquest(self):
        if self.land(self.turn) == 7:
            self._win(self.turn, "land")

    def _win(self, seat, how):
        if not self.over:
            self.over, self.winners, self.how = True, [seat], how
            self.note("win", how=how, who=seat)

    def _reveal(self):
        fresh = [i for i in range(20) if not self.up[i] and self.free(i)]
        for i in fresh:
            self.up[i] = True
        if fresh:
            self.note("reveal", slots=fresh)
        charms = [i for i in fresh if i in self.charms]
        if charms:
            self.charms = [i for i in self.charms if i not in charms]
            self.people[self.turn]["power"] += len(charms)
            self.note("power", slots=charms)

    def _finish(self):
        done = all(c is None for c in self.slots)
        if done and self.chapter == 2:
            land = [self.land(0), self.land(1)]
            self.over, self.how = True, "end"
            self.winners = [s for s in (0, 1) if land[s] == max(land)]
            self.note("win", how="end", who=None)
            return
        if not self.again:
            self.turn = 1 - self.turn
        self.acted = self.called = self.again = False
        if done:
            self._deal()

    # 보여 주기
    def view(self, seat):
        """뒤집힌 카드, 빠진 카드, 징표 더미, 상대의 숨은 동료는 넣지 않는다."""
        mine = seat is not None and seat == self.turn and not self.over
        shape, _ = LAYOUTS[self.chapter]
        slots = []
        for i, (r, x) in enumerate(shape):
            id = self.slots[i]
            if id is None:
                slots.append(None)
                continue
            s = {"row": r, "x": x, "charm": i in self.charms, "free": self.free(i),
                 "card": CARDS[id] if self.up[i] else None}
            if self.up[i] and seat is not None:
                s["price"] = self.card_price(seat, id)
                s["linked"] = bool(CARDS[id]["via"]) and CARDS[id]["via"] in self.people[seat]["links"]
            slots.append(s)

        def person(s):
            p = self.people[s]
            known = s == seat or self.over
            return {
                "side": self.sides[s], "coins": p["coins"], "cards": [CARDS[c] for c in p["cards"]],
                "skills": p["skills"], "choices": p["choices"], "tribes": p["tribes"], "tribeCount": self.tribes(s),
                "tokens": [TOKENS[t] for t in p["tokens"]], "step": p["step"], "land": self.land(s),
                "units": self.units[s], "forts": self.forts[s], "left": UNITS - sum(self.units[s]),
                "power": p["power"], "hand": [ALLIES[a] for a in p["hand"]] if known else len(p["hand"]),
                "out": [ALLIES[a] for a in p["out"]],
            }

        ask = None
        if self.queue and not self.over:
            kind, *rest = self.queue[0]
            ask = {"kind": kind, "count": rest[0] if rest and type(rest[0]) is int else 1}
            if mine:
                ask["skip"] = kind in SKIPPABLE
                ask["values"] = self.choices()
                if kind == "token":
                    ask["values"] = [TOKENS[t] for t in ask["values"]]
                elif kind in ("revive", "grey"):
                    ask["values"] = [CARDS[c] for c in ask["values"]]
                elif kind == "forget":
                    ask["values"] = [TOKENS[t] for t in ask["values"]]
        cards = {e["card"] for e in self.log if "card" in e}
        return {
            "turn": None if self.over else self.turn, "chapter": self.chapter, "slots": slots,
            "people": [person(0), person(1)],
            "sites": [{"region": r, **SITES[r], "price": None if seat is None else self.site_price(seat, r)}
                      for r in self.sites],
            "siteCount": len(self.pile), "discard": [CARDS[c] for c in self.discard],
            "goal": GOAL, "gap": GAP, "allies": bool(self.options.get("allies")),
            "ask": ask, "acted": self.acted, "callable": self.callable(seat) if mine and not self.queue else [],
            "log": self.log[-24:], "cards": {c: CARDS[c] for c in cards},
            "sell": self.chapter + 1 + (2 if seat is not None and self.has(seat, "peddler") else 0),
            "over": self.over, "winners": self.winners, "how": self.how,
        }

    # NPC
    def bot(self, seat, level, rng, waited):
        return _ember_bot.choose(self, seat, level, rng)

    def bot_delay(self):
        """방금 한 행동이 길수록 상대가 볼 시간을 더 둔다."""
        recent = 0
        for e in reversed(self.log):
            if e["t"] in ("play", "sell", "site", "ally"):
                break
            recent += 1
        return min(4.2, 1.7 + 0.45 * recent)


assert len(CARDS) == 69 and len(TOKENS) == 18 and len(TRIBES) == 6
