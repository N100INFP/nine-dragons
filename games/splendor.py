"""달빛 찻집 규칙. 네트워크와 무관한 순수 게임 로직.

재료를 모아 메뉴를 열고, 열어 둔 메뉴가 다음 메뉴의 재료를 아껴 준다.
진행 규칙은 스플렌더 방식을 따르고, 이름, 그림, 카드의 비용과 점수, 손님은 새로 만든 것이다.
"""
from .base import BaseGame, Illegal

GOODS = ("leaf", "yuja", "honey", "jujube", "flower")
MOON = "moon"  # 어떤 재료로도 쓸 수 있다
GOAL = 15
HOLD = 10  # 차례를 마칠 때 가질 수 있는 재료 수
KEEP = 3  # 찜할 수 있는 메뉴 수
OPEN = 4  # 선반마다 펼쳐 두는 메뉴 수
MOONS = 5
SUPPLY = {2: 4, 3: 5, 4: 7}

# (점수, 메뉴가 아껴 주는 재료부터 GOODS 순서로 돌아가며 드는 재료 수)
RECIPES = (
    ((0, (0, 2, 0, 1, 1)), (0, (1, 0, 2, 0, 1)), (0, (0, 0, 3, 1, 0)), (0, (2, 0, 0, 2, 0)),
     (0, (0, 1, 1, 0, 2)), (0, (0, 1, 2, 2, 0)), (1, (0, 0, 0, 1, 4))),
    ((1, (0, 3, 0, 2, 2)), (1, (0, 0, 2, 3, 2)), (2, (1, 0, 4, 0, 3)), (2, (3, 0, 0, 5, 1)),
     (3, (2, 4, 0, 0, 4))),
    ((3, (0, 3, 4, 0, 4)), (4, (3, 0, 0, 7, 2)), (5, (0, 4, 0, 3, 7))),
)
NAMES = {
    "leaf": (("새순차", "보리차", "솔잎차", "현미차", "쑥차", "뽕잎차", "말차 한 모금"),
             ("쑥인절미", "말차 라테", "녹차 양갱", "솔향 약과", "찻잎 주먹밥"),
             ("첫물차 다과상", "대숲 찻자리", "달밤의 말차")),
    "yuja": (("유자차", "귤피차", "레몬차", "모과차", "한라봉차", "청귤 에이드", "유자 젤리"),
             ("유자 마들렌", "귤 찹쌀떡", "유자 빙수", "모과 정과", "레몬 타르트"),
             ("유자 단지", "겨울 귤밭 한 상", "노란 등불 다과상")),
    "honey": (("꿀물", "생강 꿀차", "꿀 우유", "꿀떡", "벌집 사탕", "조청 과자", "꿀 땅콩"),
              ("꿀 약과", "꿀 호떡", "벌집 토스트", "매작과", "꿀 카스텔라"),
              ("꿀단지 잔칫상", "황금 약과 탑", "보름달 꿀케이크")),
    "jujube": (("대추차", "오미자차", "수정과", "팥차", "대추칩", "계피차", "팥 양갱"),
               ("대추 약밥", "단팥죽", "오미자 화채", "팥 시루떡", "대추 파이"),
               ("붉은 등 잔칫상", "대추나무 약밥", "동짓날 한 상")),
    "flower": (("국화차", "벚꽃차", "매화차", "목련차", "라벤더차", "연꽃차", "꽃잎 사탕"),
               ("진달래 화전", "꽃 송편", "장미 젤리", "꽃산병", "벚꽃 롤케이크"),
               ("꽃비 다과상", "연못가 찻자리", "봄밤의 화전")),
}
GUESTS = ("옆집 고양이", "밤 산책 할머니", "졸린 우체부", "시 쓰는 너구리", "별 보는 학생",
          "빵집 주인", "비 피하는 악사", "길 잃은 토끼", "새벽 어부", "꽃집 쌍둥이")
GUEST_NEEDS = ((3, 3, 2, 0, 0), (4, 0, 3, 0, 0))
GUEST_POINTS = 3


def turned(i, pattern):
    return {GOODS[(i + k) % 5]: n for k, n in enumerate(pattern) if n}


CARDS = {}
for _tier, _recipes in enumerate(RECIPES):
    for _i, _good in enumerate(GOODS):
        for _r, (_points, _cost) in enumerate(_recipes):
            _id = f"{_tier}{_good}{_r}"
            CARDS[_id] = {"id": _id, "tier": _tier, "name": NAMES[_good][_tier][_r],
                          "good": _good, "points": _points, "cost": turned(_i, _cost)}
ALL_GUESTS = [{"name": n, "points": GUEST_POINTS, "needs": turned(k % 5, GUEST_NEEDS[k // 5])}
              for k, n in enumerate(GUESTS)]


class Game(BaseGame):
    title = "달빛 찻집"
    based_on = "스플렌더"
    summary = "재료를 모아 메뉴를 열고 단골손님을 맞이해요."
    category, minutes = "light", 30
    min_players = 2
    max_players = 4

    choosing = False  # 손님을 고르는 중. 예전에 맡겨 둔 판에는 없는 값이라 여기에 기본값을 둔다

    def setup(self):
        self.first = self.turn = self.rng.randrange(self.players)
        self.round = 1
        self.supply = {**dict.fromkeys(GOODS, SUPPLY[self.players]), MOON: MOONS}
        self.decks = [[c for c in CARDS if CARDS[c]["tier"] == t] for t in range(3)]
        for deck in self.decks:
            self.rng.shuffle(deck)
        self.shelves = [[deck.pop() for _ in range(OPEN)] for deck in self.decks]
        self.guests = self.rng.sample(ALL_GUESTS, self.players + 1)
        self.shops = [{"goods": dict.fromkeys((*GOODS, MOON), 0), "menus": [], "kept": [],
                         "guests": []} for _ in range(self.players)]
        self.returning = False  # 재료가 넘쳐 돌려놓을 차례
        self.log = []

    # 계산
    def discount(self, seat, good):
        return sum(CARDS[c]["good"] == good for c in self.shops[seat]["menus"])

    def points(self, seat):
        p = self.shops[seat]
        return sum(CARDS[c]["points"] for c in p["menus"]) + sum(g["points"] for g in p["guests"])

    def held(self, seat):
        return sum(self.shops[seat]["goods"].values())

    def price(self, seat, card):
        """낼 재료. 모자라는 만큼 달빛으로 채우고, 그래도 안 되면 None."""
        goods, pay, short = self.shops[seat]["goods"], {}, 0
        for good, n in CARDS[card]["cost"].items():
            need = max(0, n - self.discount(seat, good))
            pay[good] = min(need, goods[good])
            short += need - pay[good]
        if short > goods[MOON]:
            return None
        return {g: n for g, n in {**pay, MOON: short}.items() if n}

    def buyable(self, seat):
        cards = [c for shelf in self.shelves for c in shelf if c] + self.shops[seat]["kept"]
        return [c for c in cards if self.price(seat, c) is not None]

    def stuck(self, seat):
        can_keep = len(self.shops[seat]["kept"]) < KEEP and (any(self.decks) or any(
            c for shelf in self.shelves for c in shelf))
        return not (any(self.supply[g] for g in GOODS) or can_keep or self.buyable(seat))

    def act(self, seat, action):
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        kind = action.get("type")
        if self.returning:
            if kind != "return":
                raise Illegal("먼저 넘친 재료를 돌려놓아 주세요.")
            self._return(seat, action.get("goods"))
        elif self.choosing:
            self._welcome(seat, action.get("guest"))
        elif kind == "gather":
            self._gather(seat, action.get("goods"))
        elif kind == "keep":
            self._keep(seat, action.get("card"), action.get("tier"))
        elif kind == "open":
            self._open(seat, action.get("card"))
        elif kind == "pass" and self.stuck(seat):
            self._done(seat, {"type": "pass"})
        else:
            raise Illegal("지금은 할 수 없는 행동이에요.")

    def _gather(self, seat, goods):
        if not isinstance(goods, list) or not all(isinstance(g, str) and g in GOODS for g in goods):
            raise Illegal("가져올 수 없는 재료예요.")
        if len(goods) == 2 and goods[0] == goods[1]:
            if self.supply[goods[0]] < 4:
                raise Illegal("같은 재료 2개는 4개 이상 남아 있을 때만 가져올 수 있어요.")
        elif not 1 <= len(goods) <= 3 or len(set(goods)) != len(goods):
            raise Illegal("서로 다른 재료 3개까지, 또는 같은 재료 2개를 골라 주세요.")
        elif not all(self.supply[g] for g in goods):
            raise Illegal("남아 있지 않은 재료예요.")
        elif len(goods) < min(3, sum(self.supply[g] > 0 for g in GOODS)):
            raise Illegal("서로 다른 재료 3개를 골라 주세요.")
        for g in goods:
            self._take(seat, g)
        self._done(seat, {"type": "gather", "goods": goods})

    def _take(self, seat, good):
        self.supply[good] -= 1
        self.shops[seat]["goods"][good] += 1

    def _find(self, card):
        for shelf in self.shelves:
            if isinstance(card, str) and card in shelf:
                return shelf
        return None

    def _refill(self, shelf, card):
        deck = self.decks[self.shelves.index(shelf)]
        shelf[shelf.index(card)] = deck.pop() if deck else None

    def _keep(self, seat, card, tier):
        """펼쳐진 메뉴(card)나 선반 더미의 맨 위(tier)를 찜하고 달빛을 하나 받는다."""
        kept = self.shops[seat]["kept"]
        if len(kept) >= KEEP:
            raise Illegal("찜은 3장까지 할 수 있어요.")
        shelf = self._find(card)
        if shelf is not None:
            self._refill(shelf, card)
            shown = card
        elif card is None and type(tier) is int and 0 <= tier < 3 and self.decks[tier]:
            card, shown = self.decks[tier].pop(), None
        else:
            raise Illegal("찜할 수 없는 메뉴예요.")
        kept.append(card)
        moon = self.supply[MOON] > 0
        if moon:
            self._take(seat, MOON)
        self._done(seat, {"type": "keep", "card": shown, "tier": CARDS[card]["tier"],
                                 "moon": moon})

    def _open(self, seat, card):
        p = self.shops[seat]
        shelf = self._find(card)
        if shelf is None and card not in p["kept"]:
            raise Illegal("이미 없어진 메뉴예요.")
        pay = self.price(seat, card)
        if pay is None:
            raise Illegal("재료가 모자라요.")
        for g, n in pay.items():
            p["goods"][g] -= n
            self.supply[g] += n
        if shelf is None:
            p["kept"].remove(card)
        else:
            self._refill(shelf, card)
        p["menus"].append(card)
        self._done(seat, {"type": "open", "card": card, "pay": pay,
                          "kept": shelf is None})

    def _return(self, seat, goods):
        mine = self.shops[seat]["goods"]
        if (not isinstance(goods, list) or len(goods) != self.held(seat) - HOLD
                or not all(isinstance(g, str) and g in mine for g in goods)
                or any(goods.count(g) > mine[g] for g in goods)):
            raise Illegal("돌려놓을 재료를 개수에 맞게 골라 주세요.")
        for g in goods:
            mine[g] -= 1
            self.supply[g] += 1
        self.returning = False
        self.log.append({"seat": seat, "round": self.round, "type": "return", "goods": goods})
        self._finish(seat)

    def _done(self, seat, entry):
        self.log.append({"seat": seat, "round": self.round, **entry})
        if self.held(seat) > HOLD:
            self.returning = True
        else:
            self._finish(seat)

    def _finish(self, seat):
        """한 차례에 손님은 한 명만 온다. 여럿이 올 수 있으면 차례인 사람이 고른다."""
        ready = self.visitors(seat)
        if len(ready) > 1:
            self.choosing = True
        elif ready:
            self._welcome(seat, ready[0]["name"])
        else:
            self._next(seat)

    def visitors(self, seat):
        return [guest for guest in self.guests
                if all(self.discount(seat, g) >= n for g, n in guest["needs"].items())]

    def _welcome(self, seat, name):
        guest = next((g for g in self.visitors(seat) if g["name"] == name), None)
        if guest is None:
            raise Illegal("맞이할 손님을 골라 주세요.")
        self.choosing = False
        self.guests.remove(guest)
        self.shops[seat]["guests"].append(guest)
        self.log.append({"seat": seat, "round": self.round, "type": "guest", "name": guest["name"]})
        self._next(seat)

    def _next(self, seat):
        self.turn = (seat + 1) % self.players
        if self.turn == self.first:  # 모두 같은 횟수만큼 차례를 가진 뒤에 끝난다
            if any(self.points(s) >= GOAL for s in range(self.players)):
                self.over, self.turn = True, None
                rank = [(self.points(s), -len(self.shops[s]["menus"])) for s in range(self.players)]
                self.winners = [s for s in range(self.players) if rank[s] == max(rank)]
            else:
                self.round += 1

    def bot(self, seat, level, rng, waited):
        from ._splendor_bot import choose
        return choose(self, seat, level, rng)

    def bot_delay(self):
        """방금 한 일의 연출(game.js의 animate)이 끝나고 1초쯤 뒤에 움직인다."""
        if not self.log:
            return 1.6
        last = self.log[-1]
        shown = 0.7
        if last["type"] == "guest":
            shown, last = 1.5, self.log[-2]
        if last["type"] in ("open", "keep"):
            shown += 1.0
        return min(shown, 2.5) + 1

    def view(self, seat):
        """seat가 볼 수 있는 정보만 담는다. 관전자는 seat=None.

        남이 찜한 메뉴는 선반(tier)만 알려 준다.
        """
        def player(s):
            p = self.shops[s]
            open_kept = s == seat or self.over
            return {
                "goods": p["goods"], "points": self.points(s),
                "discount": {g: self.discount(s, g) for g in GOODS},
                "menus": [CARDS[c] for c in p["menus"]],
                "kept": [CARDS[c] if open_kept else {"tier": CARDS[c]["tier"]} for c in p["kept"]],
                "guests": p["guests"],
            }

        mine = seat is not None and not self.over
        recent = self.log[-6:]
        return {
            "turn": self.turn, "first": self.first, "round": self.round,
            "choosing": [g["name"] for g in self.visitors(self.turn)] if self.choosing else [],
            "goal": GOAL, "supply": self.supply,
            "shelves": [[c and CARDS[c] for c in shelf] for shelf in self.shelves],
            "decks": [len(d) for d in self.decks],
            "guests": self.guests,
            "players": [player(s) for s in range(self.players)],
            "prices": {c: self.price(seat, c) for c in self.buyable(seat)} if mine else {},
            "returning": self.held(self.turn) - HOLD if self.returning else 0,
            "stuck": mine and seat == self.turn and not self.returning and not self.choosing and self.stuck(seat),
            "log": [{**e, "n": len(self.log) - len(recent) + i, "id": e.get("card"),
                     "card": CARDS[e["card"]]["name"] if e.get("card") else None}
                    for i, e in enumerate(recent)],
            "over": self.over, "winners": self.winners,
        }
