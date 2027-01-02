"""굴뚝골: 골짜기에 공방과 길을 놓고 장터의 주문을 채우는 게임.

지도, 업종, 수치, 주문, 확장은 모두 이 저장소에서 새로 만든 것이다.
한 차례에 일을 두 번 하고, 연대가 셋 지나면 명성이 가장 높은 사람이 이긴다.
"""
from collections import deque

from .base import BaseGame, Illegal

# (이름, x, y, 터마다 지을 수 있는 공방)
PLACES = [
    ("먹재", 120, 110, ["c", "cs"]), ("솔둠벙", 300, 85, ["c", "w"]), ("범바위", 480, 120, ["cs", "s"]),
    ("물레실", 210, 225, ["w", "wp"]), ("굴뚝골", 375, 235, ["s", "p", "c"]), ("은모래", 580, 250, ["p", "w"]),
    ("돌다리", 105, 345, ["s", "cp"]), ("방앗머리", 280, 375, ["w", "cs"]), ("달여울", 455, 375, ["p", "ws"]),
    ("흙다리", 615, 410, ["p", "c"]), ("뽕나무터", 175, 515, ["w", "p"]), ("세갈래", 350, 520, ["cs", "wp"]),
    ("붉은언덕", 540, 540, ["p", "cs"]),
]
MARKETS = [("구름나루", 50, 455), ("남문장", 355, 660), ("큰고개장", 640, 110)]
N = len(PLACES)
SLOTS = [(p, kinds) for p, place in enumerate(PLACES) for kinds in place[3]]
EDGES = [(0, 1), (1, 2), (0, 3), (1, 3), (1, 4), (2, 4), (2, 5), (3, 4), (3, 6), (3, 7), (4, 7), (4, 8),
         (5, 8), (5, 9), (6, 7), (7, 8), (8, 9), (6, 10), (7, 10), (7, 11), (8, 11), (8, 12), (9, 12),
         (10, 11), (11, 12), (6, 13), (10, 13), (10, 14), (11, 14), (12, 14), (2, 15), (5, 15)]
# 냇물을 건너는 길. 장마 때 끊긴다.
RIVER = {i for i, e in enumerate(EDGES) if e in {(3, 6), (3, 7), (4, 7), (4, 8), (5, 8), (5, 9)}}
NEAR = [[] for _ in range(N + len(MARKETS))]
for _i, (_a, _b) in enumerate(EDGES):
    NEAR[_a].append((_i, _b))
    NEAR[_b].append((_i, _a))
# 사람이 적으면 문을 닫는 마을 (길은 지날 수 있다)
CLOSED = {2: {0, 5, 9, 10}, 3: {0, 9}, 4: set()}

KINDS = {  # 단계마다 (쌓이는 물건 수, 연대가 끝날 때 명성)
    "c": {"money": 4, "coal": 0, "level": [(3, 1), (4, 2), (5, 4)]},
    "s": {"money": 6, "coal": 1, "level": [(2, 1), (3, 3), (4, 5)]},
    "w": {"money": 6, "coal": 0, "level": [(2, 1), (3, 3), (4, 5)]},
    "p": {"money": 6, "coal": 1, "level": [(2, 2), (3, 3), (4, 6)]},
}
GOODS = "cswp"
UPGRADE = {2: (5, 1), 3: (8, 2)}  # 단계: (냥, 쇠)
PEDDLER = {"c": 3, "s": 4}  # 이어진 곳에 없으면 봇짐장수에게 산다
SHARE = 2                   # 남의 물건을 쓸 때 주인에게 주는 값
ROAD, STEAM = 3, 4
ERAS = 3
HAND, BOARD = 3, 4
# 기별패: [골, 물건]. 일을 할 때마다 한 장을 낸다
DISTRICT = [0, 0, 0, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3]
CARDS, DRAW = 6, 2          # 연대를 시작할 때의 손패, 차례가 끝날 때 뽑는 장수
LOAN, DEBT, LOANS = 15, 2, 3  # 빌리는 냥, 끝날 때 잃는 명성, 최대 횟수
WORTH = {"c": 2, "s": 3, "w": 3, "p": 3}

CRAFTS = ["collier", "guide", "broker", "carpenter", "singer", "saver"]
WEATHER = ["rain", "fair", "want", "timber"]


def make_order(rng, era):
    market = rng.randrange(len(MARKETS))
    kinds = rng.sample(GOODS, 1 if era == 1 and rng.random() < 0.3 else 2 if era < 3 or rng.random() < 0.5 else 3)
    goods = dict.fromkeys(kinds, 1)
    while sum(goods.values()) < era + 1:
        goods[rng.choice(kinds)] += 1
    worth = sum(WORTH[g] * n for g, n in goods.items())
    return {"market": market, "goods": goods, "points": worth - 1 + era, "money": worth // 2 + 2}


class Game(BaseGame):
    title = "굴뚝골"
    based_on = "브라스: 버밍엄"
    summary = "골짜기에 공방과 길을 놓고 장터의 주문을 채워요."
    category, minutes = "strategy", 120
    min_players = 2
    max_players = 4
    options = [
        {"id": "length", "label": "길이", "type": "choice", "default": 5, "choices": [
            {"value": 4, "label": "짧게 (12바퀴)"}, {"value": 5, "label": "보통 (15바퀴)"}, {"value": 6, "label": "길게 (18바퀴)"}]},
        {"id": "weather", "label": "확장: 장마와 축제", "type": "bool", "default": False},
        {"id": "crafts", "label": "확장: 이름난 장인", "type": "bool", "default": False},
    ]

    def setup(self):
        n = self.players
        self.slots = [None] * len(SLOTS)   # [자리, 업종, 단계, 남은 물건]
        self.roads = [None] * len(EDGES)   # [자리, 증기길인지]
        crafts = self.rng.sample(CRAFTS, n) if self.options["crafts"] else [None] * n
        self.seats = [{"money": 14, "score": 0, "orders": [], "craft": c, "done": 0,
                       "parts": {"order": 0, "road": 0, "shop": 0, "share": 0, "purse": 0, "lost": 0}} for c in crafts]
        self.era, self.round = 1, 1
        self.first = self.turn = self.rng.randrange(n)
        self.left = 2
        self.board = []
        self.fill_board()
        for s in self.seats:
            s["orders"] = [make_order(self.rng, 1) for _ in range(2)]
        self.now, self.next = None, self.draw_weather()
        self.step = 0
        self.events = []  # 방금 한 일. 화면의 연출에 쓴다
        self.log = []
        self.sim = False  # NPC가 머릿속으로 두어 볼 때
        self.deal()

    def deal(self):
        self.deck, self.pile = [[d, k] for d in range(4) for k in GOODS] * 4, []
        self.rng.shuffle(self.deck)
        for s in self.seats:
            s["loans"], s["cards"] = 0, []
            s["parts"]["debt"] = 0
            self.draw(s, CARDS)

    def draw(self, s, n):
        for _ in range(n):
            if not self.deck:
                self.deck, self.pile = self.pile, []
                self.rng.shuffle(self.deck)
            s["cards"].append(self.deck.pop())

    def __setstate__(self, state):
        self.__dict__.update(state)
        if "deck" not in state:  # 기별패가 없던 때 시작한 판을 잇는다
            self.deal()

    # ── 규칙의 조각 ──
    def draw_weather(self):
        if not self.options["weather"]:
            return None
        kind = self.rng.choice(WEATHER)
        what = self.rng.randrange(len(MARKETS)) if kind == "fair" else self.rng.choice(GOODS) if kind == "want" else None
        return {"kind": kind, "what": what}

    def fill_board(self):
        while len(self.board) < BOARD:
            self.board.append(make_order(self.rng, self.era))

    def is_now(self, kind):
        return self.now is not None and self.now["kind"] == kind

    def reach(self, start):
        """길로 이어진 곳들. {곳: 거기서 start 쪽으로 한 걸음}, 가까운 순서."""
        rain = self.is_now("rain")
        seen, queue = {start: None}, deque([start])
        while queue:
            a = queue.popleft()
            for e, b in NEAR[a]:
                if b not in seen and self.roads[e] and not (rain and e in RIVER):
                    seen[b] = a
                    queue.append(b)
        return seen

    def network(self, seat):
        mine = {SLOTS[i][0] for i, s in enumerate(self.slots) if s and s[0] == seat}
        for e, r in enumerate(self.roads):
            if r and r[0] == seat:
                mine.update(EDGES[e])
        return mine

    def source(self, seat, at, goods, buy):
        """goods를 at으로 모을 방법과 값. 내 것, 가까운 남의 것, 봇짐장수 순서로 쓴다."""
        if not goods:
            return [], 0
        seen = self.reach(at)
        order = {p: i for i, p in enumerate(seen)}
        shops = sorted((i for i, s in enumerate(self.slots) if s and s[3] and SLOTS[i][0] in order),
                       key=lambda i: (self.slots[i][0] != seat, order[SLOTS[i][0]]))
        plan, cost = [], 0
        for g, n in goods.items():
            for i in shops:
                if n and self.slots[i][1] == g:
                    take = min(n, self.slots[i][3])
                    plan.append((i, g, take))
                    n -= take
                    cost += 0 if self.slots[i][0] == seat else take * SHARE
            if n:
                if not buy:
                    return None, 0
                plan.append((None, g, n))
                cost += n * PEDDLER[g]
        return plan, cost

    def spend(self, seat, at, plan):
        """source의 계획대로 물건을 옮긴다. 화면에 보일 길을 돌려준다."""
        moved = []
        seen = self.reach(at)
        for i, g, n in plan:
            route = []
            if i is not None:
                shop = self.slots[i]
                shop[3] -= n
                if shop[0] != seat:
                    owner = self.seats[shop[0]]
                    owner["money"] += n * SHARE
                    self.gain(shop[0], "share", n)
                p = SLOTS[i][0]
                while p is not None:
                    route.append(p)
                    p = seen[p]
            moved.append({"slot": i, "good": g, "n": n, "route": route})
        return moved

    def gain(self, seat, part, n):
        self.seats[seat]["score"] += n
        self.seats[seat]["parts"][part] += n

    def cap(self, shop):
        extra = 2 * (shop[1] == "c" and self.seats[shop[0]]["craft"] == "collier")
        return KINDS[shop[1]]["level"][shop[2] - 1][0] + extra

    # 저마다 (쓸 물건의 계획, 드는 냥). 할 수 없으면 Illegal
    def cost_build(self, seat, slot, kind, network=None):
        place, kinds = SLOTS[slot]
        if self.slots[slot] or place in CLOSED[self.players]:
            raise Illegal("지을 수 없는 터예요.")
        if kind not in kinds:
            raise Illegal("이 터에는 그 공방을 지을 수 없어요.")
        network = self.network(seat) if network is None else network
        if network and place not in network:
            raise Illegal("내 길이나 공방이 있는 마을에만 지을 수 있어요.")
        plan, cost = self.source(seat, place, {"c": 1} if KINDS[kind]["coal"] else {}, True)
        cost += KINDS[kind]["money"] - 2 * self.is_now("timber") - (self.seats[seat]["craft"] == "carpenter")
        return plan, max(0, cost)

    def match(self, card, slot, kind):
        return (card[0] == DISTRICT[SLOTS[slot][0]]) + (card[1] == kind)

    def use_cards(self, seat, action):
        """이 일에 낼 기별패의 번호와 깎이는 값. 고르지 않았으면 덜 아쉬운 것으로 고른다."""
        cards, chosen = self.seats[seat]["cards"], action.get("cards")
        build = action.get("type") == "build"
        fit = [self.match(c, action["slot"], action["kind"]) if build else 1 for c in cards]
        spare = len(cards) - self.left + 1  # 남은 일마다 한 장씩은 있어야 한다
        if chosen is None:
            # 같은 골이나 물건이 많이 겹치는 패부터 낸다
            order = sorted(range(len(cards)), key=lambda i: (-fit[i], -sum((cards[i][0] == c[0]) + (cards[i][1] == c[1]) for c in cards)))
            chosen = order[:1] if fit[order[0]] else order[:2]
        if not isinstance(chosen, list) or not 1 <= len(chosen) <= 2:
            raise Illegal("기별패를 골라 주세요.")
        for i in chosen:
            self.pick(i, len(cards))
        if len(set(chosen)) != len(chosen):
            raise Illegal("서로 다른 기별패를 골라 주세요.")
        best = max(fit[i] for i in chosen)
        if not best and len(chosen) < 2:
            raise Illegal("골이나 물건이 맞는 패 한 장, 또는 아무 패 두 장을 내야 해요.")
        if best:
            chosen = [max(chosen, key=lambda i: fit[i])]
        if len(chosen) > spare:
            raise Illegal("맞는 패가 없고, 두 장을 내기엔 패가 모자라요.")
        return chosen, 2 * (best == 2)

    def cost_road(self, seat, edge, network=None):
        if self.roads[edge]:
            raise Illegal("이미 길이 있어요.")
        network = self.network(seat) if network is None else network
        if network and not network & set(EDGES[edge]):
            raise Illegal("내 길이나 공방에서 이어 주세요.")
        if self.era == ERAS:  # 마지막 연대에는 처음부터 증기길로 놓는다
            plan, cost = self.source(seat, EDGES[edge][0], {"s": 1}, True)
            return plan, cost + STEAM + 1 - 3 * (self.seats[seat]["craft"] == "guide")
        return [], ROAD - (self.seats[seat]["craft"] == "guide")

    def cost_steam(self, seat, edge):
        r = self.roads[edge]
        if self.era < 2:
            raise Illegal("증기길은 두 번째 연대부터 놓을 수 있어요.")
        if not r or r[0] != seat or r[1]:
            raise Illegal("내 수레길만 증기길로 바꿀 수 있어요.")
        plan, cost = self.source(seat, EDGES[edge][0], {"s": 1}, True)
        return plan, cost + STEAM - 3 * (self.seats[seat]["craft"] == "guide")

    def cost_upgrade(self, seat, slot):
        s = self.slots[slot]
        if not s or s[0] != seat or s[2] == 3:
            raise Illegal("더 키울 수 없어요.")
        if s[2] == 2 and self.era < 2:
            raise Illegal("3단계는 두 번째 연대부터 키울 수 있어요.")
        money, iron = UPGRADE[s[2] + 1]
        plan, cost = self.source(seat, SLOTS[slot][0], {"s": iron}, True)
        return plan, cost + money

    def cost_work(self, seat, slot):
        """공방 하나를 다시 채우는 값."""
        s = self.slots[slot]
        if not s or s[0] != seat or s[3] >= self.cap(s):
            raise Illegal("물건이 줄어든 내 공방만 돌릴 수 있어요.")
        if s[1] == "c":
            return [], 0
        if s[1] == "w":
            return [], 1
        return self.source(seat, SLOTS[slot][0], {"c": 1}, True)

    def cost_deliver(self, seat, order):
        plan, cost = self.source(seat, N + order["market"], order["goods"], False)
        if plan is None:
            raise Illegal("장터까지 이어진 물건이 모자라요.")
        return plan, cost

    def reward(self, seat, order):
        craft = self.seats[seat]["craft"]
        points, money = order["points"], order["money"]
        if any(r and r[0] == seat and r[1] and N + order["market"] in EDGES[e] for e, r in enumerate(self.roads)):
            points += 2
        if self.is_now("fair") and self.now["what"] == order["market"]:
            points += 2
        if self.is_now("want"):
            points += order["goods"].get(self.now["what"], 0)
        return points + (craft == "singer" and sum(order["goods"].values()) > 2), money + 3 * (craft == "broker")

    # ── 행동 ──
    @staticmethod
    def pick(value, count, why="다시 골라 주세요."):
        if type(value) is not int or not 0 <= value < count:
            raise Illegal(why)
        return value

    def pay(self, seat, cost):
        if self.seats[seat]["money"] < cost:
            raise Illegal(f"돈이 모자라요. {cost}냥이 필요해요.")
        self.seats[seat]["money"] -= cost

    def act(self, seat, action):
        if self.over:
            raise Illegal("끝난 판이에요.")
        if seat != self.turn:
            raise Illegal("지금은 다른 사람 차례예요.")
        if not isinstance(action, dict):
            raise Illegal("알 수 없는 행동이에요.")
        self.events = []
        self.do(seat, action)
        self.left -= 1
        if not self.left:
            self.advance()
        self.step += 1

    def note(self, seat, type, **more):
        if self.sim:
            return
        e = {"seat": seat, "type": type, **more}
        self.events.append(e)
        self.log = ([{k: v for k, v in e.items() if k not in ("moved", "cards")}] + self.log)[:40]

    def do(self, seat, action):
        """일 하나. 차례는 넘기지 않는다."""
        me, kind = self.seats[seat], action.get("type")
        if kind == "build":
            self.pick(action.get("slot"), len(SLOTS))
            if not isinstance(action.get("kind"), str):
                raise Illegal("무엇을 지을지 골라 주세요.")
        used, off = self.use_cards(seat, action)
        played = [me["cards"][i] for i in used]
        if kind == "build":
            slot = self.pick(action.get("slot"), len(SLOTS))
            what = action.get("kind")
            if not isinstance(what, str) or what not in KINDS:
                raise Illegal("무엇을 지을지 골라 주세요.")
            plan, cost = self.cost_build(seat, slot, what)
            cost = max(0, cost - off)
            self.pay(seat, cost)
            moved = self.spend(seat, SLOTS[slot][0], plan)
            self.slots[slot] = [seat, what, 1, 0]
            self.slots[slot][3] = self.cap(self.slots[slot])
            self.note(seat, "build", slot=slot, kind=what, cost=cost, moved=moved)
        elif kind == "road":
            edge = self.pick(action.get("edge"), len(EDGES))
            plan, cost = self.cost_road(seat, edge)
            self.pay(seat, cost)
            moved = self.spend(seat, EDGES[edge][0], plan)
            self.roads[edge] = [seat, self.era == ERAS]
            self.note(seat, "steam" if self.era == ERAS else "road", edge=edge, cost=cost, moved=moved)
        elif kind == "steam":
            edge = self.pick(action.get("edge"), len(EDGES))
            plan, cost = self.cost_steam(seat, edge)
            self.pay(seat, cost)
            moved = self.spend(seat, EDGES[edge][0], plan)
            self.roads[edge] = [seat, True]
            self.note(seat, "steam", edge=edge, cost=cost, moved=moved)
        elif kind == "upgrade":
            slot = self.pick(action.get("slot"), len(SLOTS))
            plan, cost = self.cost_upgrade(seat, slot)
            self.pay(seat, cost)
            moved = self.spend(seat, SLOTS[slot][0], plan)
            shop = self.slots[slot]
            shop[2] += 1
            shop[3] = self.cap(shop)
            self.note(seat, "upgrade", slot=slot, level=shop[2], cost=cost, moved=moved)
        elif kind == "work":
            slots = action.get("slots")
            if not isinstance(slots, list) or not 1 <= len(slots) <= 2:
                raise Illegal("돌릴 공방을 두 곳까지 골라 주세요.")
            for slot in slots:
                self.pick(slot, len(SLOTS))
            if len(set(slots)) != len(slots):
                raise Illegal("서로 다른 공방을 골라 주세요.")
            total, moved = 0, []
            # 숯가마를 먼저 채워, 같은 때에 다른 공방이 그 숯을 쓸 수 있게 한다
            for slot in sorted(slots, key=lambda i: not (self.slots[i] and self.slots[i][1] == "c")):
                plan, cost = self.cost_work(seat, slot)
                self.pay(seat, cost)
                total += cost
                moved += self.spend(seat, SLOTS[slot][0], plan)
                self.slots[slot][3] = self.cap(self.slots[slot])
            self.note(seat, "work", slots=slots, cost=total, moved=moved)
        elif kind == "take":
            picks = action.get("picks")  # 판의 번호, 또는 -1이면 가려진 주문
            if not isinstance(picks, list) or not 1 <= len(picks) <= 2:
                raise Illegal("주문을 두 장까지 골라 주세요.")
            if len(me["orders"]) + len(picks) > HAND:
                raise Illegal(f"주문은 {HAND}장까지 가질 수 있어요.")
            shown = [p for p in picks if p != -1]
            for p in shown:
                self.pick(p, len(self.board))
            if len(set(shown)) != len(shown):
                raise Illegal("서로 다른 주문을 골라 주세요.")
            me["orders"] = me["orders"] + [self.board[p] for p in shown]
            self.note(seat, "take", orders=[self.board[p] for p in shown], picks=shown, hidden=len(picks) - len(shown))
            self.board = [o for i, o in enumerate(self.board) if i not in shown]
            if not self.sim:
                me["orders"] += [make_order(self.rng, self.era) for _ in range(len(picks) - len(shown))]
                self.fill_board()
        elif kind == "deliver":
            i = self.pick(action.get("order"), len(me["orders"]))
            order = me["orders"][i]
            plan, cost = self.cost_deliver(seat, order)
            points, money = self.reward(seat, order)
            self.pay(seat, cost)
            moved = self.spend(seat, N + order["market"], plan)
            me["orders"] = me["orders"][:i] + me["orders"][i + 1:]
            me["money"] += money
            me["done"] += 1
            self.gain(seat, "order", points)
            self.note(seat, "deliver", order=order, points=points, money=money, cost=cost, moved=moved)
        elif kind == "labor":
            pay = 4 + 3 * (me["craft"] == "saver")
            me["money"] += pay
            self.note(seat, "labor", money=pay)
        elif kind == "loan":
            if me["loans"] == LOANS:
                raise Illegal(f"빚은 {LOANS}번까지 낼 수 있어요.")
            me["loans"] += 1
            me["money"] += LOAN
            self.note(seat, "loan", money=LOAN)
        else:
            raise Illegal("알 수 없는 행동이에요.")
        me["cards"] = [c for i, c in enumerate(me["cards"]) if i not in used]
        if not self.sim:
            self.pile += played
            self.events[-1]["cards"] = played

    def income(self, seat):
        shops = sum(1 for s in self.slots if s and s[0] == seat)
        return max(0, 2 + shops // 2 - self.seats[seat]["loans"])

    def advance(self):
        self.left = 2
        self.draw(self.seats[self.turn], DRAW)
        self.turn = (self.turn + 1) % self.players
        if self.turn != self.first:
            return
        if self.round == self.options["length"]:
            self.close_era()
            if self.over:
                return
            self.era, self.round = self.era + 1, 0
            self.board = []
            self.fill_board()
            for s in self.seats:
                self.draw(s, max(0, CARDS - len(s["cards"])))
        self.round += 1
        self.first = self.turn = (self.first + 1) % self.players
        for i, s in enumerate(self.seats):
            s["money"] += self.income(i)
        self.now, self.next = self.next, self.draw_weather()
        self.note(None, "round", era=self.era, round=self.round, weather=self.now)

    def era_points(self, seat):
        road = sum(3 if r[1] else 1 for r in self.roads if r and r[0] == seat)
        shop = sum(KINDS[s[1]]["level"][s[2] - 1][1] for s in self.slots if s and s[0] == seat)
        return road, shop

    def close_era(self):
        got = []
        for i in range(self.players):
            road, shop = self.era_points(i)
            self.gain(i, "road", road)
            self.gain(i, "shop", shop)
            got.append([road, shop])
        gone = []
        if self.era == ERAS - 1:  # 큰물이 나서 수레길이 모두 쓸려 간다
            gone = [e for e, r in enumerate(self.roads) if r and not r[1]]
            self.roads = [r if r and r[1] else None for r in self.roads]
        self.note(None, "era", era=self.era, got=got, gone=gone)
        if self.era < ERAS:
            return
        for i, s in enumerate(self.seats):
            self.gain(i, "lost", -2 * len(s["orders"]))
            self.gain(i, "debt", -DEBT * s["loans"])
            self.gain(i, "purse", s["money"] // 10)
        best = max((s["score"], s["money"]) for s in self.seats)
        self.winners = [i for i, s in enumerate(self.seats) if (s["score"], s["money"]) == best]
        self.over = True

    # ── 화면 ──
    def legal(self, seat):
        """지금 고를 수 있는 일과 값. 돈이 모자란 것도 값과 함께 보여 준다."""
        def tries(items, cost):
            out = []
            for key in items:
                try:
                    out.append([*key, cost(*key)[1]])
                except Illegal:
                    pass
            return out
        net = self.network(seat)
        return {
            "build": tries([(i, k) for i, (_, kinds) in enumerate(SLOTS) for k in kinds],
                           lambda i, k: self.cost_build(seat, i, k, net)),
            "road": tries([(e,) for e in range(len(EDGES))], lambda e: self.cost_road(seat, e, net)),
            "steam": tries([(e,) for e in range(len(EDGES))], lambda e: self.cost_steam(seat, e)),
            "upgrade": tries([(i,) for i in range(len(SLOTS))], lambda i: self.cost_upgrade(seat, i)),
            "work": tries([(i,) for i in range(len(SLOTS))], lambda i: self.cost_work(seat, i)),
            "deliver": [[*d, *self.reward(seat, self.seats[seat]["orders"][d[0]])] for d in
                        tries([(i,) for i in range(len(self.seats[seat]["orders"]))],
                              lambda i: self.cost_deliver(seat, self.seats[seat]["orders"][i]))],
        }

    def ranking(self):
        return [((s["score"], s["money"]), f"{s['score']}점") for s in self.seats]

    def view(self, seat):
        me = None if seat is None else self.seats[seat]
        return {
            "map": {"places": [[p[0], p[1], p[2]] for p in PLACES], "markets": MARKETS, "edges": EDGES,
                    "slots": SLOTS, "river": sorted(RIVER), "district": DISTRICT, "closed": sorted(CLOSED[self.players])},
            "slots": [s and [*s, self.cap(s)] for s in self.slots], "roads": self.roads,
            "seats": [{"money": s["money"], "score": s["score"], "orders": len(s["orders"]), "craft": s["craft"],
                       "done": s["done"], "cards": len(s["cards"]), "loans": s["loans"], "income": self.income(i), "parts": s["parts"]} for i, s in enumerate(self.seats)],
            "board": self.board, "era": self.era, "round": self.round, "rounds": self.options["length"],
            "turn": None if self.over else self.turn, "left": self.left, "now": self.now, "next": self.next,
            "step": self.step, "events": self.events, "log": self.log, "over": self.over,
            "me": me and {"orders": me["orders"], "cards": me["cards"],
                          "can": self.legal(seat) if seat == self.turn and not self.over else None},
        }

    def bot(self, seat, level, rng, waited):
        from ._chimney_bot import choose
        return choose(self, seat, level, rng)

    def bot_delay(self):
        return 3.4 if any(e["type"] in ("round", "era") for e in self.events) else 2.4
