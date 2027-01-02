"""살랑 언덕 규칙. 네트워크와 무관한 순수 게임 로직.

개를 입양해 언덕길에 줄 세우고, 이어진 개들을 산책시켜 묘기를 차례로 부리게 한다.
이름, 규칙, 카드, 그림은 모두 이 게임을 위해 새로 만든 것이다.
"""
from . import _dog_hill_bot as brain
from ._dog_hill_cards import CARDS, DOGS, GROUPS, SHOWS, TOYS, TREATS, WEATHER, WISHES
from .base import BaseGame, Illegal

SEASONS = ("봄", "여름", "가을", "겨울")
PARK = 5
PLATES = 4
PLATE_MAX = 5
TOY_MAX = 3
PRIZES = ((4, 2), (5, 2), (6, 3), (7, 3))  # 계절마다 도그쇼 1등, 2등의 하트


def least(treats):
    return treats.index(min(treats))


def wake_first(yard, but=None):
    for k, item in enumerate(yard):
        if k != but and not item[1]:
            item[1] = True
            return k
    return None


def payment(p, cost, off=0):
    """낼 간식 [뼈다귀, 고구마, 육포]와 초대장을 쓰는지. 모자라면 다른 간식 2개로 1개를 대신한다. 안 되면 None."""
    have, need = p["treats"], list(cost)
    coupon = p["coupon"] > 0
    for _ in range(off + coupon):  # 가장 많이 모자란 것부터 깎는다
        k = max(range(3), key=lambda i: (need[i] - have[i], need[i]) if need[i] else (-99, 0))
        if need[k]:
            need[k] -= 1
    pay = [min(h, n) for h, n in zip(have, need)]
    short = 2 * (sum(need) - sum(pay))
    rest = [h - n for h, n in zip(have, pay)]
    if sum(rest) < short:
        return None
    for _ in range(short):
        k = rest.index(max(rest))
        rest[k] -= 1
        pay[k] += 1
    return pay, coupon


def walk(p, start, limit, leash, weather, rng):
    """p의 개를 start부터 오른쪽으로 산책시킨다. p를 바꾸고 [{at, hearts, treats, ...}]를 돌려준다.

    잠든 개를 만나면 멈춘다. 산책 묘기가 없는 개는 지나치고, 놀이기구는 줄 길이를 쓰지 않는다.
    """
    yard, steps, count = p["yard"], [], 0
    room = leash if limit is None else min(limit, leash)
    extra = limit is None or limit > leash  # 줄을 다 쓸 때만 '한 마리 더'가 이어진다
    group = [CARDS[i[0]].get("group") for i in yard]
    walked, late = [], []
    for at in range(start, len(yard)):
        card = CARDS[yard[at][0]]
        toy = card.get("toy", False)
        if not toy:
            if not card["walks"]:
                continue
            if not yard[at][1] or count >= room:
                break
            count += 1
            walked.append(at)
        op, *a = card["trick"]
        step = {"at": at, "hearts": 0, "treats": [0, 0, 0]}

        def give(k, n=1):
            p["treats"][k] += n
            step["treats"][k] += n

        if op == "treat":
            give(*a)
        elif op == "least":
            for _ in range(a[0]):
                give(least(p["treats"]))
        elif op == "dig":
            for _ in range(a[0]):
                give(rng.randrange(3))
        elif op == "heart":
            step["hearts"] = a[0]
        elif op == "lead":
            step["hearts"] = a[0] if count == 1 else 1
        elif op == "beside":
            step["hearts"] = a[1] * sum(group[k] == a[0] for k in (at - 1, at + 1) if 0 <= k < len(yard))
        elif op == "trade" and p["treats"][a[0]]:
            give(a[0], -1)
            step["hearts"] = a[1]
        elif op == "wake":
            step["wake"] = wake_first(yard, at)
        elif op == "alert":
            step["hearts"] = a[0]
        elif op == "leash":
            step["hearts"] = a[0]
            room += extra
        elif op == "share":
            step["hearts"], step["share"] = a[0], True
            give(least(p["treats"]))
        elif op == "coupon":
            p["coupon"] += 1
            step["coupon"] = 1
        elif op in ("tail", "pals"):
            late.append((step, op, a))
        if not toy:
            if (weather == "snow" and card["group"] in ("spitz", "work")
                    or weather == "bloom" and card["group"] in ("lap", "herd")):
                step["hearts"] += 1
            if op != "alert":
                yard[at][1] = False
        steps.append(step)
    for step, op, a in late:  # 누구와 어디까지 걸었는지는 산책이 끝나야 안다
        if op == "tail":
            step["hearts"] += a[0] * (step["at"] == walked[-1])
        else:
            step["hearts"] += a[1] * sum(group[k] == a[0] for k in walked if k != step["at"])
    if count >= 4:  # 신나는 산책
        steps[-1]["bonus"] = 5 if count >= 7 else 3
    p["hearts"] += sum(s["hearts"] + s.get("bonus", 0) for s in steps)
    return steps


def show_score(show, yard):
    dogs = [CARDS[i[0]] for i in yard if i[1] and i[0] in DOGS]
    if show in ("run", "trick", "charm"):
        k = ("run", "trick", "charm").index(show)
        return sum(d["stats"][k] for d in dogs)
    if show == "kinds":
        return len({d["group"] for d in dogs})
    if show == "awake":
        return len(dogs)
    return sum(d["size"] == (3 if show == "big" else 1) for d in dogs)


def wish_score(wish, p):
    dogs = [CARDS[i[0]] for i in p["yard"] if i[0] in DOGS]
    if wish in GROUPS:
        n = sum(d["group"] == wish for d in dogs)
    elif wish in ("small", "big"):
        n = sum(d["size"] == (3 if wish == "big" else 1) for d in dogs)
    elif wish == "pairs":
        g = [CARDS[i[0]].get("group") for i in p["yard"]]
        n = sum(a is not None and a == b for a, b in zip(g, g[1:]))
    elif wish == "awake":
        n = sum(i[1] for i in p["yard"] if i[0] in DOGS)
    elif wish == "treats":
        n = sum(p["treats"]) // 2
    elif wish == "mix":
        n = len({d["group"] for d in dogs})
    else:
        n = max(0, len(dogs) - 6)
    return min(WISHES[wish][3], n * WISHES[wish][2])


def end_score(p):
    dogs = [CARDS[i[0]] for i in p["yard"] if i[0] in DOGS]
    total = 0
    for d in dogs:
        op, *a = d["trick"]
        if op == "end_group":
            total += a[1] * sum(x["group"] == a[0] for x in dogs)
        elif op == "end_kinds":
            total += a[0] * len({x["group"] for x in dogs})
    return total


class Game(BaseGame):
    title = "살랑 언덕"
    based_on = "윙스팬"
    summary = "개를 입양해 줄 세우고, 산책 묘기를 이어 가요."
    category, minutes = "strategy", 70
    min_players = 2
    max_players = 5
    options = [
        {"id": "days", "label": "계절마다 차례 수", "type": "choice", "default": 5,
         "choices": [{"value": 4, "label": "4번 (짧게)"}, {"value": 5, "label": "5번"}, {"value": 6, "label": "6번 (길게)"}]},
        {"id": "world", "label": "확장: 세계 친구들 (덩달아 묘기 개 15종)", "type": "bool", "default": False},
        {"id": "toys", "label": "확장: 놀이터 (길에 놀이기구 세우기)", "type": "bool", "default": False},
        {"id": "weather", "label": "확장: 날씨 (계절마다 다른 효과)", "type": "bool", "default": False},
    ]

    def setup(self):
        o = self.options
        self.days = o["days"]
        self.season = self.day = 0
        self.first = self.turn = self.rng.randrange(self.players)
        self.deck = [k for k, d in DOGS.items() if o["world"] or not d["world"]]
        self.rng.shuffle(self.deck)
        self.park = [self.deck.pop() for _ in range(PARK)]  # 왼쪽이 가장 오래 기다린 개
        self.toydeck = list(TOYS) * 2 if o["toys"] else []
        self.rng.shuffle(self.toydeck)
        self.toyshop = [self.toydeck.pop() for _ in range(3)] if o["toys"] else []
        self.plates = [self._plate() for _ in range(PLATES)]
        self.shows = self.rng.sample(list(SHOWS), 4)
        self.weathers = self.rng.sample(list(WEATHER), 4) if o["weather"] else [None] * 4
        wishes = self.rng.sample(list(WISHES), 2 * self.players)
        self.homes = [{"treats": [1, 1, 1], "hearts": 0, "coupon": 0, "yard": [],
                       "wishes": wishes[2 * s:2 * s + 2]} for s in range(self.players)]
        for k in range(1, self.players):  # 늦게 시작하는 사람은 간식을 조금 더 받는다
            home = self.homes[(self.first + k) % self.players]
            for _ in range((k + 1) // 2):
                home["treats"][self.rng.randrange(3)] += 1
        self.log = []

    def _plate(self, n=2):
        plate = [0, 0, 0]
        for _ in range(n):
            plate[self.rng.randrange(3)] += 1
        return plate

    @property
    def weather(self):
        return self.weathers[self.season]

    def leash(self):
        return 3 + self.season + (self.weather == "sunny")

    def off(self):
        return int(self.weather == "rainbow")

    def left(self):
        """이번 차례를 포함해 각자 남은 차례 수."""
        return (3 - self.season) * self.days + self.days - self.day

    def act(self, seat, action):
        if self.over or seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        kind = action.get("type")
        p = self.homes[seat]
        for item in p["yard"]:
            item[2] = False  # 덩달아 묘기는 내 차례 사이에 한 번씩
        entry = {"seat": seat, "type": kind}
        if kind == "gather":
            k = action.get("plate")
            if type(k) is not int or not 0 <= k < PLATES:
                raise Illegal("접시를 골라 주세요.")
            entry.update(plate=k, treats=self.plates[k])
            p["treats"] = [a + b for a, b in zip(p["treats"], self.plates[k])]
            for i, plate in enumerate(self.plates):
                for _ in range(2 if self.weather == "wind" else 1):
                    if i != k and sum(plate) < PLATE_MAX:
                        plate[self.rng.randrange(3)] += 1
            self.plates[k] = self._plate()
        elif kind in ("adopt", "build"):
            entry.update(self._place(p, action, self.park if kind == "adopt" else self.toyshop, kind))
        elif kind == "walk":
            entry.update(self._walk(seat, p, action))
        elif kind == "nap":
            k = action.get("treat")
            if type(k) is not int or not 0 <= k < 3:
                raise Illegal("꿈에서 받을 간식을 골라 주세요.")
            entry.update(self._nap(p, k))
        else:
            raise Illegal("지금은 할 수 없는 행동이에요.")
        self.log.append(entry)
        if kind != "gather":
            self._join(seat, kind)
        self._next(seat)

    def _place(self, p, action, market, kind):
        id, at, yard = action.get("card"), action.get("at"), p["yard"]
        if not isinstance(id, str) or id not in market:
            raise Illegal("이미 떠나고 없어요.")
        if type(at) is not int or not 0 <= at <= len(yard):
            raise Illegal("놓을 자리를 골라 주세요.")
        if kind == "build" and sum(i[0] in TOYS for i in yard) >= TOY_MAX:
            raise Illegal("놀이기구는 3개까지 세울 수 있어요.")
        price = payment(p, CARDS[id]["cost"], self.off() if kind == "adopt" else 0)
        if price is None:
            raise Illegal("간식이 모자라요.")
        pay, coupon = price
        p["treats"] = [a - b for a, b in zip(p["treats"], pay)]
        p["coupon"] -= coupon
        market.remove(id)
        self._refill()
        yard.insert(at, [id, True, True])
        op, *a = CARDS[id]["trick"]
        if op == "new_treat":
            p["treats"][a[0]] += a[1]
        elif op == "new_wake":
            for item in yard:
                item[1] = True
        return {"card": id, "at": at, "pay": pay}

    def _refill(self):
        while len(self.park) < PARK and self.deck:
            self.park.append(self.deck.pop())
        while len(self.toyshop) < 3 and self.toydeck:
            self.toyshop.append(self.toydeck.pop())

    def _walk(self, seat, p, action):
        at, n, yard = action.get("at"), action.get("count"), p["yard"]
        if type(at) is not int or not 0 <= at < len(yard) or not CARDS[yard[at][0]]["walks"] or not yard[at][1]:
            raise Illegal("산책 묘기가 있고 깨어 있는 개부터 시작해 주세요.")
        if n is not None and (type(n) is not int or n < 1):
            raise Illegal("몇 마리와 걸을지 골라 주세요.")
        steps = walk(p, at, n, self.leash(), self.weather, self.rng)
        for step in steps:
            if step.get("share"):
                for s, other in enumerate(self.homes):
                    if s != seat:
                        other["treats"][least(other["treats"])] += 1
        return {"steps": steps}

    def _nap(self, p, k):
        hearts, before = 2 if self.weather == "rain" else 0, list(p["treats"])
        p["treats"][k] += 1
        for item in p["yard"]:
            item[1] = True
            op, *a = CARDS[item[0]]["trick"]
            if op == "nap_heart":
                hearts += a[0]
            elif op == "nap_least":
                for _ in range(a[0]):
                    p["treats"][least(p["treats"])] += 1
        p["hearts"] += hearts
        return {"hearts": hearts, "treats": [a - b for a, b in zip(p["treats"], before)]}

    def _join(self, seat, kind):
        """남의 행동에 덩달아 움직이는 개들."""
        for s, p in enumerate(self.homes):
            for at, item in enumerate(p["yard"]):
                if s == seat or not item[1] or item[2] or CARDS[item[0]]["trick"][0] != f"join_{kind}":
                    continue
                item[2] = True
                step = {"at": at, "hearts": {"walk": 0, "adopt": 1, "nap": 2}[kind], "treats": [0, 0, 0]}
                if kind == "walk":
                    k = least(p["treats"])
                    p["treats"][k] += 1
                    step["treats"][k] = 1
                p["hearts"] += step["hearts"]
                self.log.append({"seat": s, "type": "join", "steps": [step]})

    def _next(self, seat):
        self.turn = (seat + 1) % self.players
        if self.turn != self.first:
            return
        self.day += 1
        if self.day < self.days:
            if self.deck:  # 하루가 지나면 가장 오래 기다린 개가 산책하러 떠난다
                self.deck.insert(0, self.park.pop(0))
                self._refill()
            return
        self._show()
        if self.season == 3:
            self._finish()
            return
        self.season, self.day = self.season + 1, 0
        self.first = self.turn = (self.first + 1) % self.players
        for p in self.homes:
            for item in p["yard"]:
                item[1] = True
        self.deck[:0] = self.park
        self.park = []
        self._refill()

    def _show(self):
        scores = [show_score(self.shows[self.season], p["yard"]) for p in self.homes]
        ranks = sorted({s for s in scores if s}, reverse=True)[:2]
        prizes = [PRIZES[self.season][ranks.index(s)] if s in ranks else 0 for s in scores]
        for p, n in zip(self.homes, prizes):
            p["hearts"] += n
        self.log.append({"seat": None, "type": "show", "season": self.season,
                         "show": self.shows[self.season], "scores": scores, "prizes": prizes})

    def score(self, seat):
        """점수의 내역. 소원은 끝나기 전에는 그 사람만 안다."""
        p = self.homes[seat]
        return {"dogs": sum(CARDS[i[0]]["points"] for i in p["yard"]), "hearts": p["hearts"],
                "end": end_score(p), "wishes": sum(wish_score(w, p) for w in p["wishes"]),
                "treats": sum(p["treats"]) // 3}

    def _finish(self):
        self.over, self.turn = True, None
        rank = [(sum(self.score(s).values()), sum(self.homes[s]["treats"])) for s in range(self.players)]
        self.winners = [s for s in range(self.players) if rank[s] == max(rank)]

    # NPC
    def bot(self, seat, level, rng, waited):
        return brain.choose(self, seat, level, rng)

    def bot_delay(self):
        """화면의 연출(static/games/dog_hill/game.js)보다 1초쯤 길게 둔다."""
        total = 1.0
        for e in reversed(self.log):
            if e["type"] == "show":
                total += 6.5
            elif e["type"] == "walk":
                total += 0.9 + min(0.42 * len(e["steps"]), 3.2)
            elif e["type"] != "join":
                total += 1.3 if e["type"] == "nap" else 1.2
            if e["type"] not in ("show", "join"):
                break
        return total

    def previews(self, seat):
        """이 자리가 할 수 있는 산책과 그 결과. 무작위 간식은 개수만 알려 준다."""
        home, out = self.homes[seat], {}
        for at, item in enumerate(home["yard"]):
            if not item[1] or not CARDS[item[0]]["walks"]:
                continue
            options = []
            for n in [None, *range(1, self.leash())]:
                p = brain.clone(home)
                steps = walk(p, at, n, self.leash(), self.weather, brain.Zero())
                dogs = [s["at"] for s in steps if CARDS[home["yard"][s["at"]][0]]["walks"]]
                if n is not None and len(dogs) < n:
                    break
                options.append({"count": n, "dogs": dogs, "hearts": sum(s["hearts"] + s.get("bonus", 0) for s in steps),
                                "treats": sum(sum(s["treats"]) for s in steps)})
            out[at] = options
        return out

    def ranking(self):
        totals = [sum(self.score(s).values()) for s in range(self.players)]
        return [((s in self.winners, n), f"{n}점") for s, n in enumerate(totals)]

    def view(self, seat):
        mine = seat is not None and not self.over
        my_turn = mine and seat == self.turn
        seen = {i[0] for p in self.homes for i in p["yard"]} | set(self.park) | set(self.toyshop)
        recent = self.log[-8:]

        def home(s):
            p, parts = self.homes[s], self.score(s)
            known = s == seat or self.over
            if not known:
                parts["wishes"] = None
            return {"treats": p["treats"], "coupon": p["coupon"], "hearts": p["hearts"],
                    "yard": [{"id": i[0], "awake": i[1]} for i in p["yard"]], "parts": parts,
                    "points": sum(v for k, v in parts.items() if v and (self.over or k != "wishes")),
                    "show": show_score(self.shows[self.season], p["yard"]),
                    "wishes": [{"name": WISHES[w][0], "text": WISHES[w][1], "points": wish_score(w, p)}
                               for w in p["wishes"]] if known else []}

        def price(id, off):
            got = payment(self.homes[seat], CARDS[id]["cost"], off)
            return got and {"pay": got[0], "coupon": got[1]}

        return {
            "turn": self.turn, "first": self.first, "season": self.season, "day": self.day,
            "days": self.days, "leash": self.leash(), "plates": self.plates, "park": self.park,
            "toyshop": self.toyshop, "deck": len(self.deck),
            "shows": [{"id": x, "name": SHOWS[x][0], "text": SHOWS[x][1], "prizes": PRIZES[i]}
                      for i, x in enumerate(self.shows)],
            "weather": self.weather and {"id": self.weather, "name": WEATHER[self.weather][0],
                                         "text": WEATHER[self.weather][1]},
            "cards": {id: {k: v for k, v in CARDS[id].items() if k not in ("worth", "trick", "world")}
                      | {"op": CARDS[id]["trick"][0]} for id in sorted(seen)},
            "homes": [home(s) for s in range(self.players)],
            "prices": {**{c: price(c, self.off()) for c in self.park},
                       **{c: price(c, 0) for c in self.toyshop}} if mine else {},
            "walks": self.previews(seat) if my_turn else {},
            "log": [{**e, "n": len(self.log) - len(recent) + i} for i, e in enumerate(recent)],
            "over": self.over, "winners": self.winners,
        }
