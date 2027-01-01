"""마지막 불씨 규칙. 네트워크와 무관한 순수 게임 로직.

겹쳐 놓은 카드에서 번갈아 하나씩 가져와 세 갈래 승리(길, 종족, 땅)를 다툰다.
카드와 땅의 내용은 _ember_data.py, NPC는 _ember_bot.py에 있다.
"""
from itertools import product

from . import _ember_bot
from ._ember_data import (ALLIES, BONUS, CARDS, CHARMS, EDGES, EMBER, HOME, LAYOUTS, NEAR, REGIONS, SHADOW, SITES,
                          SKILLS, TOKENS, TRACK, TRIBES)
from .base import BaseGame, Illegal

UNITS = 15
OPEN_SITES = 3
SKIPPABLE = {"move"}
AUTO = {"coins", "drain", "step", "again", "fort", "jam", "expose", "unveil"}
MIX = {"kill": "상대 부대 1 없애기", "drain": "상대 동전 1개 잃기", "move": "부대 1번 이동", "step": "길 1칸 나아가기",
       "units": "아무 땅에 부대 1개 놓기"}
CHAPTERS = ("1장", "2장", "3장")


class Game(BaseGame):
    title = "마지막 불씨"
    based_on = "반지의 제왕: 중간계를 위한 결투"
    summary = "마지막 불씨를 산꼭대기로 나르는 여명, 바짝 뒤쫓는 그믐. 세상을 건 두 사람의 싸움이에요."
    category, minutes = "strategy", 40
    min_players = 2
    max_players = 2
    options = [{"id": "allies", "label": "확장: 동료와 기운", "type": "bool", "default": False}]

    def setup(self):
        rng = self.rng
        first = rng.randrange(2)  # 그믐이 먼저 한다
        self.sides = [SHADOW, EMBER] if first == 0 else [EMBER, SHADOW]
        self.turn = first
        self.people = [{"coins": 2 if side == SHADOW else 3, "cards": [], "skills": [0] * 5, "choices": [],
                        "tribes": [0] * 6, "links": [], "tokens": [], "trio": False, "step": 0,
                        "power": 0, "hand": [], "out": [], "jam": 0, "locked": [], "barred": []} for side in self.sides]
        self.units = [[2 if r == HOME[side] else 0 for r in range(7)] for side in self.sides]
        self.forts = [[0] * 7 for _ in range(2)]
        self.stacks = [rng.sample(ids, 3) for ids in
                       ([t for t in TOKENS if TOKENS[t]["tribe"] == k] for k in range(6))]
        self.pile = rng.sample(range(7), 7)
        self.sites = []
        self.decks = [rng.sample([c for c in CARDS if CARDS[c]["chapter"] == k], 23) for k in range(3)]
        self.discard = []
        self.buried = []  # 장마다 빠진 세 장. 버린 카드에 뒷면으로 섞여 있다
        self.blocks = []  # [길목, 못 지나가는 자리]
        self.forced = None  # [자리, 칸, 팔기만 되는지]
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
        self.slots = self.decks[self.chapter][:20]
        self.buried += self.decks[self.chapter][20:]
        self.up = [r % 2 == 0 for r, _ in LAYOUTS[self.chapter][0]]
        self.charms = []
        if self.options.get("allies"):
            self.charms = list(CHARMS[self.chapter])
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
            for picks in product(*p["choices"]):
                left, used = miss[:], 0
                for letter in picks:
                    i = SKILLS.index(letter)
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

    def sale(self, seat):
        """이번 장에 카드를 팔면 받는 동전."""
        return (self.chapter + 1) * (2 if self.has(seat, "peddler") else 1)

    def order(self, seat):
        """상대가 정해 둔 이번 차례의 카드. 그사이 사라졌으면 없던 일이 된다."""
        f = self.forced
        return f if f and f[0] == seat and self.slots[f[1]] is not None else None

    def paths(self, seat, r):
        """r에서 부대가 갈 수 있는 이웃 땅."""
        return [to for to in NEAR[r] if [sorted((r, to)), seat] not in self.blocks]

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
        order = self.order(seat)
        if order and (slot != order[1] or order[2] and how != "sell"):
            raise Illegal("이번 차례에는 상대가 정한 카드를 팔아야 해요." if order[2] else "이번 차례에는 상대가 정한 카드를 가져와야 해요.")
        id = self.slots[slot]
        if how == "sell":
            n = self.sale(seat)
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
        kind, todo, anywhere = c["kind"], [], tuple(range(7))
        if kind == "skill":
            if "choice" in c:
                p["choices"].append(c["choice"])
            else:
                for s in c["skill"]:
                    p["skills"][SKILLS.index(s)] += 1
        elif kind == "coin":
            todo.append(("coins", c["coins"]))
            if self.has(seat, "stride"):
                todo.append(("step", 1))
            if self.has(seat, "market"):
                todo.append(("again",))
        elif kind == "path":
            todo.append(("step", c["step"]))
            if self.has(seat, "escort"):
                todo.append(("units", 1, anywhere))
        elif kind == "army":
            where = anywhere if self.has(seat, "anywhere") else c["where"]
            todo.append(("units", c["units"] + self.has(seat, "muster"), where))
        elif kind == "trick":
            todo += c["does"]
        elif kind == "tribe":
            k = c["tribe"]
            p["tribes"][k] += 1
            if self.has(seat, "march"):
                todo.append(("move", 2))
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
        if self.order(seat):
            raise Illegal("이번 차례에는 상대가 정한 카드를 가져와야 해요.")
        if region in self.people[seat]["barred"]:
            raise Illegal("상대 동료가 막아 둔 명소예요.")
        price = self.site_price(seat, region)
        self._pay(seat, price)
        self._claim(seat, region, price)
        self.acted = True

    def _claim(self, seat, region, price):
        self.sites.remove(region)
        self.note("site", region=region, pay=price, name=SITES[region]["name"])
        todo = [("fort", region), *SITES[region]["does"]]
        if self.has(seat, "pilgrim"):
            todo.append(("again",))
        self.queue = todo + self.queue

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
        p, q = self.people[me], self.people[foe]
        if kind == "units":
            return list(rest[1])
        if kind == "move":
            return [[r, to] for r in range(7) if self.units[me][r] for to in self.paths(me, r)]
        if kind in ("kill", "killall"):
            return [r for r in range(7) if self.units[foe][r]]
        if kind == "raze":
            return [r for r in range(7) if self.forts[foe][r]]
        if kind == "revive":
            return self.discard + self.buried
        if kind == "fate":
            return sorted({CARDS[c]["chapter"] for c in self.discard + self.buried})
        if kind in ("grey", "steal"):
            return [c for c in q["cards"] if CARDS[c]["kind"] == "skill"]
        if kind == "forget":
            return list(q["tokens"])
        if kind in ("toss", "force"):
            return [i for i in range(20) if self.free(i)]
        if kind == "mix":
            able = {"kill": any(self.units[foe]), "drain": q["coins"] > 0, "step": True,
                    "units": sum(self.units[me]) < UNITS, "move": any(self.units[me])}
            return [k for k in rest[1] if able[k]]
        if kind == "token":
            stacks = [k for k in rest[0] if self.stacks[k] and k not in p["locked"]]
            return self.stacks[stacks[0]][-2:] if len(rest[0]) == 1 and stacks else [self.stacks[k][-1] for k in stacks]
        if kind in ("anytribe", "top"):
            return [k for k in (rest[0] if rest else range(6)) if self.stacks[k] and k not in p["locked"]]
        if kind == "lockstack":
            return [k for k in range(6) if self.stacks[k] and k not in q["locked"]]
        if kind == "locksite":
            return [r for r in self.sites if r not in q["barred"]]
        if kind == "freesite":
            return list(self.sites)
        if kind == "block":
            return [list(e) for e in EDGES]
        if kind == "copy":
            return list(q["out"])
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
            self._slay(value, 1)
            if rest[0] > 1:
                self.queue.insert(0, ("kill", rest[0] - 1))
        elif kind == "killall":
            self._slay(value, self.units[foe][value])
        elif kind == "raze":
            self.forts[foe][value] = 0
            self.note("raze", region=value)
        elif kind == "revive":
            self._revive(value)
        elif kind == "fate":
            self._revive(self.rng.choice([c for c in self.discard + self.buried if CARDS[c]["chapter"] == value]))
        elif kind in ("grey", "steal"):
            self._lose_skill(foe, value, kind == "steal")
        elif kind == "forget":
            self.people[foe]["tokens"].remove(value)
            self.note("forget", token=value)
        elif kind == "toss":
            self.discard.append(self.slots[value])
            self.note("toss", card=self.slots[value], slot=value)
            self.slots[value] = None
            self.queue.insert(0, ("unveil",))
        elif kind == "force":
            self.forced = [foe, value, rest[0]]
            self._say("다음 카드를 정했어요", CARDS[self.slots[value]]["name"])
        elif kind == "mix":
            if rest[0] > 1:
                self.queue.insert(0, ("mix", rest[0] - 1, rest[1]))
            self.queue.insert(0, ("units", 1, tuple(range(7))) if value == "units" else (value, 1))
        elif kind == "token":
            self._token(value)
        elif kind == "anytribe":
            self.queue.insert(0, ("token", (value,)))
        elif kind == "top":
            self._token(self.stacks[value][-1])
        elif kind == "lockstack":
            self.people[foe]["locked"].append(value)
            self._say("징표를 막았어요", f"상대는 {TRIBES[value]} 징표를 가져갈 수 없어요")
        elif kind == "locksite":
            self.people[foe]["barred"].append(value)
            self._say("명소를 막았어요", f"{SITES[value]['name']}: 상대는 차지할 수 없어요")
        elif kind == "freesite":
            self._claim(me, value, 0)
        elif kind == "block":
            if [value, foe] not in self.blocks:
                self.blocks.append([value, foe])
            self._say("길목을 막았어요", f"{REGIONS[value[0]]}, {REGIONS[value[1]]} 사이", region=value[0])
            if rest[0]:
                for r in value:
                    if self.units[foe][r]:
                        self._slay(r, 1)
        elif kind == "copy":
            self._say("따라 하기", ALLIES[value]["leave"])
            self.queue = list(ALLIES[value]["leave_does"]) + self.queue

    def _say(self, title, text, **more):
        self.note("say", title=title, text=text, **more)

    def _slay(self, region, n):
        self.units[1 - self.turn][region] -= n
        self.note("kill", region=region, count=n)

    def _revive(self, id):
        (self.discard if id in self.discard else self.buried).remove(id)
        self.note("revive", card=id)
        self._gain(self.turn, id)

    def _token(self, id):
        me = self.turn
        self.stacks[TOKENS[id]["tribe"]].remove(id)
        self.people[me]["tokens"].append(id)
        self.note("token", token=id)
        self.queue = list(TOKENS[id]["does"]) + self.queue
        if self.tribes(me) >= 6:
            self._win(me, "tribes")

    def _jam(self, n):
        self.people[1 - self.turn]["jam"] += n
        self._say("길을 막았어요", f"상대의 다음 {n}칸은 헛걸음이 돼요")

    def _expose(self):
        foe = self.people[1 - self.turn]
        if foe["hand"]:
            ally = self.rng.choice(foe["hand"])
            foe["hand"].remove(ally)
            foe["out"].append(ally)
            self._say("숨은 동료가 드러났어요", ALLIES[ally]["name"])

    def _unveil(self):
        self._reveal()

    def _lose_skill(self, seat, id, stolen):
        p, c = self.people[seat], CARDS[id]
        p["cards"].remove(id)
        if "choice" in c:
            p["choices"].remove(c["choice"])
        else:
            for s in c["skill"]:
                p["skills"][SKILLS.index(s)] -= 1
        self.note("grey", card=id, stolen=stolen)
        if stolen:
            self._gain(self.turn, id)
        else:
            self.discard.append(id)

    def _fight(self, r):
        """한 땅에서 만난 부대는 하나씩 함께 사라진다. 잃은 수를 [자리0, 자리1]로 돌려준다."""
        lost = [0, 0]
        if self.units[0][r] and self.units[1][r]:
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
        stuck = min(n, p["jam"])  # 길을 막은 기운은 한 칸씩 써서 치운다
        p["jam"] -= stuck
        start = p["step"]
        p["step"] = min(TRACK, start + n - stuck)
        self.note("step", origin=start, to=p["step"], stuck=stuck)
        if p["step"] >= TRACK:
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
        if self.forced and self.forced[0] == self.turn:
            self.forced = None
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
                "power": p["power"], "jam": p["jam"], "locked": p["locked"], "barred": p["barred"], "hand": [ALLIES[a] for a in p["hand"]] if known else len(p["hand"]),
                "out": [ALLIES[a] for a in p["out"]],
            }

        ask = None
        if self.queue and not self.over:
            kind, *rest = self.queue[0]
            ask = {"kind": kind, "count": rest[0] if rest and type(rest[0]) is int else 1}
            if mine:
                ask["skip"] = kind in SKIPPABLE
                ask["values"] = self.choices()
                ask["items"] = [self._item(kind, v) for v in ask["values"]]
        cards = {e["card"] for e in self.log if "card" in e}
        return {
            "turn": None if self.over else self.turn, "chapter": self.chapter, "slots": slots,
            "people": [person(0), person(1)],
            "sites": [{"region": r, **SITES[r], "price": None if seat is None else self.site_price(seat, r)}
                      for r in self.sites],
            "discard": len(self.discard) + len(self.buried), "track": TRACK, "blocks": self.blocks,
            "forced": {"slot": self.forced[1], "sell": self.forced[2], "seat": self.forced[0]}
            if self.forced and self.order(self.forced[0]) else None, "allies": bool(self.options.get("allies")),
            "ask": ask, "acted": self.acted, "callable": self.callable(seat) if mine and not self.queue else [],
            "log": self.log[-24:], "cards": {c: CARDS[c] for c in cards},
            "sell": self.chapter + 1 if seat is None else self.sale(seat),
            "over": self.over, "winners": self.winners, "how": self.how,
        }

    def _item(self, kind, v):
        """창에서 고르는 값 하나를 그림 이름과 글로. 지도나 카드에서 고르는 값은 None."""
        if kind in ("revive", "grey", "steal"):
            return {"value": v, "card": CARDS[v]}
        if kind in ("token", "forget"):
            return {"value": v, "icon": f"tribe{TOKENS[v]['tribe']}", "name": TOKENS[v]["name"], "text": TOKENS[v]["text"]}
        if kind in ("anytribe", "top", "lockstack"):
            text = f"남은 징표 {len(self.stacks[v])}개"
            return {"value": v, "icon": f"tribe{v}", "name": TRIBES[v], "text": text}
        if kind in ("locksite", "freesite"):
            return {"value": v, "icon": "fort", "name": SITES[v]["name"], "text": f"{REGIONS[v]} · {SITES[v]['text']}"}
        if kind == "copy":
            return {"value": v, "icon": "ally", "name": ALLIES[v]["name"], "text": ALLIES[v]["leave"]}
        if kind == "fate":
            n = sum(CARDS[c]["chapter"] == v for c in self.discard + self.buried)
            return {"value": v, "icon": "trick", "name": CHAPTERS[v], "text": f"버린 카드 {n}장 가운데 하나"}
        if kind == "mix":
            return {"value": v, "icon": {"kill": "army", "drain": "coin", "move": "path", "step": "path", "units": "army"}[v],
                    "name": MIX[v], "text": ""}
        return None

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
        return min(5.2, 2.5 + 0.5 * recent)


assert len(CARDS) == 69 and len(TOKENS) == 18 and len(TRIBES) == 6
