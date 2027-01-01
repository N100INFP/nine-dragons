"""황야의 한 방 규칙. 카드와 인물의 효과는 games/_bang_cards.py에 이름만 있고, 움직임은 모두 여기 있다."""
from . import _bang_bot
from ._bang_cards import CARDS, GUNS, GEAR, HEARTS, SPADES, PEOPLE, RED, card_info
from .base import BaseGame, Illegal

ROLES = {
    3: ["deputy", "outlaw", "renegade"],
    4: ["sheriff", "renegade", "outlaw", "outlaw"],
    5: ["sheriff", "renegade", "outlaw", "outlaw", "deputy"],
    6: ["sheriff", "renegade", "outlaw", "outlaw", "outlaw", "deputy"],
    7: ["sheriff", "renegade", "outlaw", "outlaw", "outlaw", "deputy", "deputy"],
}
PREY = {"deputy": "renegade", "renegade": "outlaw", "outlaw": "deputy"}  # 셋이 할 때 내가 쓰러뜨려야 하는 역할

# 화면이 각 사건을 보여 주는 시간(ms). NPC의 틈도 이 값으로 잰다.
MS = {
    "turn": 350, "draw": 420, "play": 1000, "check": 1500, "dodge": 700, "block": 500, "hit": 850, "heal": 450,
    "steal": 700, "drop": 650, "take": 450, "pass": 700, "die": 1700, "discard": 400, "shuffle": 300, "blast": 900,
    "skip": 600, "look": 500,
}


class Game(BaseGame):
    """할 일을 jobs에 쌓아 두고 run이 차례로 처리한다. 누군가의 대답이 필요하면 ask를 두고 멈춘다.

    ask의 kind
      draw   카드 뽑는 방법 고르기 (몇몇 인물만)
      dodge  총알 피하기    wolves  늑대 쫓기    duel  결투에서 맞받아 쏘기
      save   쓰러지기 직전에 버티기    store  만물상에서 고르기
    """

    title = "황야의 한 방"
    based_on = "뱅"
    summary = "정체를 숨긴 총잡이들의 대결. 보안관과 무법자가 서로를 노려요."
    category = "bluff"
    minutes = 30
    min_players, max_players = 3, 7

    def setup(self):
        n = self.players
        self.trio = n == 3
        self.roles = ROLES[n][:]
        self.rng.shuffle(self.roles)
        self.people = self.rng.sample(list(PEOPLE), n)
        self.max = [PEOPLE[p] + (r == "sheriff") for p, r in zip(self.people, self.roles)]
        self.hp = self.max[:]
        self.alive = [True] * n
        self.deck = list(range(len(CARDS)))
        self.rng.shuffle(self.deck)
        self.trash = []
        self.hands = [[self.deck.pop() for _ in range(h)] for h in self.hp]
        self.table = [[] for _ in range(n)]
        self.goods = []  # 만물상에 펼친 카드
        self.jobs, self.ask = [], None
        self.events, self.no, self.beat = [], 0, 0
        self.feud = [[0.0] * n for _ in range(n)]  # 누가 누구를 얼마나 괴롭혔나. 모두가 본 일이다
        self.shots = 0
        self.ready = False  # 카드를 뽑고 나서 마음대로 낼 수 있는 때
        self.turn = self.roles.index("deputy" if self.trio else "sheriff")
        self.jobs.append(("begin", self.turn))
        self.run()

    # ── 도우미 ──────────────────────────────────────
    def log(self, type, secret=None, **data):
        """secret은 cards를 볼 수 있는 자리들. None이면 모두가 본다."""
        self.no += 1
        self.beat += MS[type]
        self.events = [*self.events[-59:], {"no": self.no, "type": type, "ms": MS[type], "secret": secret, **data}]

    def living(self, start=0):
        return [s for s in ((start + i) % self.players for i in range(self.players)) if self.alive[s]]

    def has(self, seat, kind):
        return any(CARDS[c][0] == kind for c in self.table[seat])

    def is_(self, seat, person):
        return self.people[seat] == person

    def reach(self, seat):
        return next((GUNS[CARDS[c][0]] for c in self.table[seat] if CARDS[c][0] in GUNS), 1)

    def distance(self, a, b):
        ring = self.living()
        gap = abs(ring.index(a) - ring.index(b))
        gap = min(gap, len(ring) - gap)
        gap += self.has(b, "horse") + self.is_(b, "far") - self.has(a, "scope") - self.is_(a, "eagle")
        return max(1, gap)

    def top(self):
        """덱 맨 위 한 장. 덱이 없으면 버린 카드를 섞는다. 그래도 없으면 None."""
        if not self.deck and self.trash:
            self.deck, self.trash = self.trash, []
            self.rng.shuffle(self.deck)
            self.log("shuffle")
        return self.deck.pop() if self.deck else None

    def draw(self, seat, count, show=False):
        cards = [c for c in (self.top() for _ in range(count)) if c is not None]
        self.hands[seat] += cards
        if cards:
            self.log("draw", None if show else [seat], seat=seat, count=len(cards), cards=cards, source="deck")
        return cards

    def toss(self, seat, cards):
        """손이나 앞에 놓인 카드를 버린다."""
        for c in cards:
            (self.hands[seat] if c in self.hands[seat] else self.table[seat]).remove(c)
            self.trash.append(c)

    def check(self, seat, why, good):
        """운 보기. 행운의 단비는 두 장을 펼쳐 나은 쪽을 쓴다."""
        cards = [c for c in (self.top() for _ in range(2 if self.is_(seat, "lucky") else 1)) if c is not None]
        ok = any(good(*CARDS[c][1:]) for c in cards)
        self.trash += cards
        self.log("check", seat=seat, why=why, cards=cards, ok=ok)
        return ok

    def shoots(self, seat, card):
        return CARDS[card][0] in (("bang", "miss") if self.is_(seat, "flip") else ("bang",))

    def dodges(self, seat, card):
        return CARDS[card][0] in (("bang", "miss") if self.is_(seat, "flip") else ("miss",))

    def beers(self, seat):
        if len(self.living()) <= 2:
            return []  # 둘만 남으면 국밥은 효과가 없다
        return [c for c in self.hands[seat] if CARDS[c][0] == "beer"]

    def savable(self, seat):
        heal = beers = len(self.beers(seat))
        if self.is_(seat, "herb"):
            heal += (len(self.hands[seat]) - beers) // 2
        return self.hp[seat] + heal >= 1

    def usable(self, seat):
        """지금 물음에 낼 수 있는 손패."""
        kind, hand = self.ask["kind"], self.hands[seat]
        if kind == "dodge":
            cards = [c for c in hand if self.dodges(seat, c)]
            return cards if len(cards) >= self.ask["need"] else []
        if kind in ("wolves", "duel"):
            return [c for c in hand if self.shoots(seat, c)]
        if kind == "save":
            return hand[:] if self.is_(seat, "herb") else self.beers(seat)
        return []

    # ── 행동 ───────────────────────────────────────
    def act(self, seat, action):
        move = action.get("type")
        if self.over:
            raise Illegal("이미 끝난 판이에요.")
        if move not in ("play", "end", "reply", "herb"):
            raise Illegal("알 수 없는 행동이에요.")
        if not self.alive[seat]:
            raise Illegal("쓰러져서 더 움직일 수 없어요.")
        self.beat = 0
        if move == "herb":
            self.herb(seat, action)
        elif self.ask:
            if move != "reply" or seat != self.ask["seat"]:
                raise Illegal("다른 사람의 대답을 기다리고 있어요." if seat != self.ask["seat"] else "먼저 대답해 주세요.")
            getattr(self, "reply_" + self.ask["kind"])(seat, action)
        elif seat != self.turn or not self.ready:
            raise Illegal("아직 내 차례가 아니에요.")
        elif move == "play":
            self.play(seat, action)
        elif move == "end":
            self.end(seat, action)
        else:
            raise Illegal("지금은 대답할 일이 없어요.")
        self.run()

    def pick_cards(self, seat, action, count=None):
        cards = action.get("cards")
        if type(cards) is not list or any(type(c) is not int for c in cards) or len(set(cards)) != len(cards) \
                or any(c not in self.hands[seat] for c in cards):
            raise Illegal("손에 없는 카드예요.")
        if count is not None and len(cards) != count:
            raise Illegal(f"{count}장을 골라 주세요.")
        return cards

    def herb(self, seat, action):
        if not self.is_(seat, "herb"):
            raise Illegal("약초꾼만 할 수 있어요.")
        if self.ask and self.ask["kind"] == "save" and self.ask["seat"] == seat:
            raise Illegal("먼저 대답해 주세요.")
        if self.hp[seat] >= self.max[seat]:
            raise Illegal("이미 기운이 가득해요.")
        self.toss(seat, self.pick_cards(seat, action, 2))
        self.hp[seat] += 1
        self.log("heal", seats=[seat])

    def targets(self, seat, card):
        """낼 수 있으면 고를 수 있는 상대들, 상대가 필요 없으면 None. 못 내면 Illegal."""
        kind = "bang" if self.shoots(seat, card) else CARDS[card][0]
        others = [s for s in self.living() if s != seat]
        if kind in GEAR and self.has(seat, kind):
            raise Illegal("같은 카드가 이미 앞에 있어요.")
        if kind == "miss":
            raise Illegal("총알이 날아올 때만 낼 수 있어요.")
        if kind == "beer":
            if len(others) < 2:
                raise Illegal("둘만 남으면 국밥은 효과가 없어요.")
            if self.hp[seat] >= self.max[seat]:
                raise Illegal("이미 기운이 가득해요.")
        if kind == "bang":
            if self.shots and not self.is_(seat, "twin") and not self.has(seat, "rapid"):
                raise Illegal("탕!은 한 차례에 한 장만 낼 수 있어요.")
            found = [s for s in others if self.distance(seat, s) <= self.reach(seat)]
        elif kind == "panic":
            found = [s for s in others if self.distance(seat, s) <= 1 and (self.hands[s] or self.table[s])]
        elif kind == "kick":
            found = [s for s in others if self.hands[s] or self.table[s]]
        elif kind == "jail":
            found = [s for s in others if self.roles[s] != "sheriff" and not self.has(s, "jail")]
        elif kind == "duel":
            found = others
        else:
            return None
        if not found:
            raise Illegal("닿는 상대가 없어요.")
        return found

    def play(self, seat, action):
        card, to, pick = (action.get(k) for k in ("card", "to", "pick"))
        aim = action.get("aim", 1)  # 0 허둥지둥, 1 침착하게, 2 정조준. 모두에게 보이는 연출일 뿐이다
        if type(card) is not int or card not in self.hands[seat]:
            raise Illegal("손에 없는 카드예요.")
        if type(aim) is not int or aim not in (0, 1, 2):
            raise Illegal("알 수 없는 조준이에요.")
        found = self.targets(seat, card)
        if found is None:
            to = None
        elif type(to) is not int or to not in found:
            raise Illegal("그 사람에게는 쓸 수 없어요.")
        kind = "bang" if self.shoots(seat, card) else CARDS[card][0]
        if kind in ("panic", "kick"):
            if pick is None and not self.hands[to]:
                raise Illegal("그 사람은 손패가 없어요. 앞에 놓인 카드를 골라 주세요.")
            if pick is not None and (type(pick) is not int or pick not in self.table[to]):
                raise Illegal("가져올 카드를 골라 주세요.")
        self.log("play", seat=seat, card=card, as_=kind, to=to, aim=aim)
        self.hands[seat].remove(card)

        if kind in GEAR:
            home = seat if to is None else to
            if kind in GUNS:
                self.toss(seat, [c for c in self.table[seat] if CARDS[c][0] in GUNS])
            self.table[home].append(card)
            if kind == "jail":
                self.feud[seat][to] += 0.7
            return
        self.trash.append(card)
        others = self.living(seat)[1:]
        if kind == "bang":
            self.shots += 1
            self.feud[seat][to] += 1
            self.jobs.append(("shot", seat, to, 2 if self.is_(seat, "fist") else 1))
        elif kind == "gatling":
            self.jobs += [("shot", seat, s, 1) for s in reversed(others)]
        elif kind == "wolves":
            self.jobs += [("wolves", seat, s) for s in reversed(others)]
        elif kind == "duel":
            self.feud[seat][to] += 1
            self.jobs.append(("duel", seat, to, to))
        elif kind == "beer":
            self.hp[seat] += 1
            self.log("heal", seats=[seat])
        elif kind == "feast":
            hurt = [s for s in self.living() if self.hp[s] < self.max[s]]
            for s in hurt:
                self.hp[s] += 1
            self.log("heal", seats=hurt)
        elif kind in ("wagon", "safe"):
            self.draw(seat, 2 if kind == "wagon" else 3)
        elif kind == "store":
            order = self.living(seat)
            self.goods = [c for c in (self.top() for _ in order) if c is not None]
            self.jobs += [("pickup", s) for s in reversed(order)]
        else:
            open_ = pick is not None
            if not open_:
                pick = self.rng.choice(self.hands[to])
            # 감옥이나 다이너마이트를 치워 주는 것은 돕는 일이다.
            kindly = open_ and CARDS[pick][0] in ("jail", "dynamite")
            self.feud[seat][to] += -0.5 if kindly else 0.5
            if kind == "panic":
                (self.table if open_ else self.hands)[to].remove(pick)
                self.hands[seat].append(pick)
                self.log("steal", None if open_ else [seat, to], seat=seat, source=to, cards=[pick], open=open_)
            else:
                self.toss(to, [pick])
                self.log("drop", seat=to, cards=[pick], open=open_)

    def end(self, seat, action):
        cards = self.pick_cards(seat, action)
        extra = max(0, len(self.hands[seat]) - self.hp[seat])
        if len(cards) != extra:
            raise Illegal(f"남은 생명만큼만 들 수 있어요. {extra}장을 버려 주세요." if extra else "버릴 카드가 없어요.")
        if cards:
            self.toss(seat, cards)
            self.log("discard", seat=seat, cards=cards)
        self.next_turn()

    def next_turn(self):
        self.ready = False
        self.jobs = [("begin", next(s for s in self.living(self.turn + 1) if s != self.turn))]

    # ── 대답 ───────────────────────────────────────
    def reply_dodge(self, seat, action):
        by, need = self.ask["by"], self.ask["need"]
        cards = self.pick_cards(seat, action)
        if cards and (len(cards) != need or not all(self.dodges(seat, c) for c in cards)):
            raise Illegal(f"피하려면 휙! {need}장이 필요해요.")
        self.ask = None
        if cards:
            self.toss(seat, cards)
            self.log("dodge", seat=seat, cards=cards, by=by)
        else:
            self.jobs.append(("damage", seat, by, 1))

    def answer_shot(self, seat, action):
        cards = self.pick_cards(seat, action)
        if cards and (len(cards) != 1 or not self.shoots(seat, cards[0])):
            raise Illegal("탕! 한 장을 내야 해요.")
        if cards:
            self.toss(seat, cards)
        return cards

    def reply_wolves(self, seat, action):
        cards, by = self.answer_shot(seat, action), self.ask["by"]
        self.ask = None
        if cards:
            self.log("block", seat=seat, cards=cards, why="wolves")
        else:
            self.jobs.append(("damage", seat, by, 1))

    def reply_duel(self, seat, action):
        cards, by, to = self.answer_shot(seat, action), self.ask["by"], self.ask["to"]
        self.ask = None
        rival = to if seat == by else by
        if cards:
            self.log("block", seat=seat, cards=cards, why="duel", to=rival)
            self.jobs.append(("duel", by, to, rival))
        else:
            self.lose_duel(by, seat)

    def lose_duel(self, by, loser):
        # 결투를 건 사람이 지면 자기 카드에 다친 것이라 상대에게 보상이 없다.
        self.jobs.append(("damage", loser, None if loser == by else by, 1))

    def reply_save(self, seat, action):
        cards, by, hits = self.pick_cards(seat, action), self.ask["by"], self.ask["hits"]
        if cards and not (len(cards) == 1 and cards[0] in self.beers(seat)
                          or len(cards) == 2 and self.is_(seat, "herb")):
            raise Illegal("그 카드로는 버틸 수 없어요.")
        self.ask = None
        if not cards:
            self.jobs.append(("die", seat, by))
            return
        self.toss(seat, cards)
        self.hp[seat] += 1
        self.log("heal", seats=[seat], cards=cards)
        if self.hp[seat] >= 1:
            self.jobs.append(("hurt", seat, by, hits))
        else:
            self.brink(seat, by, hits)

    def reply_store(self, seat, action):
        card = action.get("card")
        if type(card) is not int or card not in self.goods:
            raise Illegal("펼친 카드에서 골라 주세요.")
        self.ask = None
        self.take(seat, card)

    def reply_draw(self, seat, action):
        """천리안은 되돌릴 카드, 나머지는 첫 장을 어디서 가져올지 고른다."""
        source, ask = action.get("source"), self.ask
        if ask["cards"]:
            card = action.get("card")
            if type(card) is not int or card not in ask["cards"]:
                raise Illegal("덱에 돌려놓을 카드를 골라 주세요.")
            self.deck.append(card)
            cards = [c for c in ask["cards"] if c != card]
            self.hands[seat] += cards
            self.log("draw", [seat], seat=seat, count=2, cards=cards, source="deck")
        elif source == "deck":
            self.draw(seat, 2)
        elif source == "trash" and self.is_(seat, "recycle") and self.trash:
            card = self.trash.pop()
            self.hands[seat].append(card)
            self.log("draw", seat=seat, count=1, cards=[card], source="trash")
            self.draw(seat, 1)
        elif type(source) is int and self.is_(seat, "pocket") and source != seat and source in self.living() and self.hands[source]:
            self.rob(seat, source)
            self.draw(seat, 1)
        else:
            raise Illegal("어디서 가져올지 골라 주세요.")
        self.ask, self.ready = None, True

    # ── 할 일 ──────────────────────────────────────
    def run(self):
        while not self.over and not self.ask:
            if self.jobs:
                name, *args = self.jobs.pop()
                getattr(self, "do_" + name)(*args)
                continue
            empty = next((s for s in self.living() if self.is_(s, "bare") and not self.hands[s]), None)
            if empty is None or not self.draw(empty, 1):
                return

    def do_begin(self, seat):
        self.turn, self.shots, self.ready = seat, 0, False
        self.log("turn", seat=seat)
        self.jobs += [("supply",), ("jail",), ("dynamite",)]

    def do_dynamite(self):
        seat = self.turn
        card = next((c for c in self.table[seat] if CARDS[c][0] == "dynamite"), None)
        if card is None:
            return
        if self.check(seat, "dynamite", lambda suit, rank: suit != SPADES or not 2 <= rank <= 9):
            to = self.living(seat)[1]
            self.table[seat].remove(card)
            self.table[to].append(card)
            self.log("pass", seat=seat, to=to, cards=[card])
        else:
            self.toss(seat, [card])
            self.log("blast", seat=seat)
            self.jobs.append(("damage", seat, None, 3))

    def do_jail(self):
        seat = self.turn
        card = next((c for c in self.table[seat] if CARDS[c][0] == "jail"), None)
        if card is None:
            return
        free = self.check(seat, "jail", lambda suit, rank: suit == HEARTS)
        self.toss(seat, [card])
        if not free:
            self.log("skip", seat=seat)
            self.next_turn()

    def do_supply(self):
        seat, person = self.turn, self.people[self.turn]
        if person == "seer":
            cards = [c for c in (self.top() for _ in range(3)) if c is not None]
            if len(cards) == 3:
                self.log("look", seat=seat)
                self.ask = {"kind": "draw", "seat": seat, "cards": cards}
                return
            self.deck += reversed(cards)
        elif person == "recycle" and self.trash or person == "pocket" and any(self.hands[s] for s in self.living() if s != seat):
            self.ask = {"kind": "draw", "seat": seat, "cards": []}
            return
        if person == "gambler":
            self.draw(seat, 1)
            shown = self.draw(seat, 1, show=True)
            if shown and CARDS[shown[0]][1] in RED:
                self.draw(seat, 1)
        else:
            self.draw(seat, 2)
        self.ready = True

    def do_shot(self, by, to, need):
        for _ in range(self.has(to, "barrel") + self.is_(to, "cask")):
            if need and self.check(to, "barrel", lambda suit, rank: suit == HEARTS):
                need -= 1
        if not need:
            return
        if self.hands[to]:
            self.ask = {"kind": "dodge", "seat": to, "by": by, "need": need}
        else:
            self.jobs.append(("damage", to, by, 1))

    def do_wolves(self, by, to):
        if self.hands[to]:
            self.ask = {"kind": "wolves", "seat": to, "by": by}
        else:
            self.jobs.append(("damage", to, by, 1))

    def do_duel(self, by, to, seat):
        if self.hands[seat]:
            self.ask = {"kind": "duel", "seat": seat, "by": by, "to": to}
        else:
            self.lose_duel(by, seat)

    def do_damage(self, seat, by, hits):
        self.hp[seat] -= hits
        self.log("hit", seat=seat, by=by, hits=hits)
        if self.hp[seat] <= 0:
            self.brink(seat, by, hits)
        else:
            self.jobs.append(("hurt", seat, by, hits))

    def brink(self, seat, by, hits):
        if self.savable(seat):
            self.ask = {"kind": "save", "seat": seat, "by": by, "hits": hits}
        else:
            self.jobs.append(("die", seat, by))

    def do_hurt(self, seat, by, hits):
        if self.is_(seat, "tumbler"):
            self.draw(seat, hits)
        elif self.is_(seat, "grudge") and by is not None:
            for _ in range(hits):
                if self.hands[by]:
                    self.rob(seat, by)

    def rob(self, seat, source):
        card = self.rng.choice(self.hands[source])
        self.hands[source].remove(card)
        self.hands[seat].append(card)
        self.log("steal", [seat, source], seat=seat, source=source, cards=[card], open=False)

    def do_pickup(self, seat):
        if len(self.goods) > 1:
            self.ask = {"kind": "store", "seat": seat}
        elif self.goods:
            self.take(seat, self.goods[0])

    def take(self, seat, card):
        self.goods.remove(card)
        self.hands[seat].append(card)
        self.log("take", seat=seat, cards=[card])

    def do_die(self, seat, by):
        role = self.roles[seat]
        crow = next((s for s in self.living() if s != seat and self.is_(s, "crow")), None)
        self.alive[seat] = False
        self.hp[seat] = 0
        self.log("die", seat=seat, by=by, role=role)
        left = self.hands[seat] + self.table[seat]
        if crow is None:
            self.toss(seat, left)
        else:
            self.hands[crow] += left
            self.hands[seat], self.table[seat] = [], []
            if left:
                self.log("steal", [crow], seat=crow, source=seat, cards=left, open=False)
        if self.finish(seat, by):
            return
        if by is not None and (self.trio or role == "outlaw"):
            self.draw(by, 3)
        elif by is not None and role == "deputy" and self.roles[by] == "sheriff":
            lost = self.hands[by] + self.table[by]
            self.toss(by, lost)
            if lost:
                self.log("discard", seat=by, cards=lost)
        if seat == self.turn:
            self.next_turn()

    def finish(self, dead, by):
        left = self.living()
        roles = {self.roles[s] for s in left}
        if self.trio:
            if by is not None and PREY[self.roles[by]] == self.roles[dead]:
                won = {self.roles[by]}
            else:
                won = roles if len(left) == 1 else None
        elif "sheriff" not in roles:
            won = {"renegade"} if [self.roles[s] for s in left] == ["renegade"] else {"outlaw"}
        else:
            won = None if roles & {"outlaw", "renegade"} else {"sheriff", "deputy"}
        if won:
            self.over, self.turn, self.ready = True, None, False
            self.jobs = []
            self.winners = [s for s in range(self.players) if self.roles[s] in won]
        return bool(won)

    # ── 보이는 것 ───────────────────────────────────
    def shown_role(self, seat, viewer):
        open_ = self.over or self.trio or seat == viewer or not self.alive[seat] or self.roles[seat] == "sheriff"
        return self.roles[seat] if open_ else None

    def option(self, seat, card):
        try:
            return {"ok": True, "to": self.targets(seat, card)}
        except Illegal as e:
            return {"ok": False, "why": str(e)}

    def event_for(self, event, seat):
        out = {k: v for k, v in event.items() if k != "secret"}
        if "card" in out:
            out["card"] = card_info(out["card"])
        if "cards" in out:
            hidden = event["secret"] is not None and seat not in event["secret"]
            out["cards"] = [None if hidden else card_info(c) for c in out["cards"]]
        return out

    def view(self, seat):
        me = seat if seat is not None and self.alive[seat] else None
        mine = me is not None and me == self.turn and self.ready and not self.ask
        ask = None
        if self.ask:
            ask = {k: self.ask.get(k) for k in ("kind", "seat", "by", "to", "need")}
            if me == ask["seat"]:
                ask["cards"] = [card_info(c) for c in self.ask.get("cards", [])]
                ask["usable"] = self.usable(me)
        hand = self.hands[seat] if seat is not None else []
        return {
            "trio": self.trio,
            "count": {r: self.roles.count(r) for r in ("sheriff", "deputy", "outlaw", "renegade")},
            "turn": self.turn, "ready": self.ready, "ask": ask,
            "players": [{
                "person": self.people[s], "hp": self.hp[s], "max": self.max[s], "alive": self.alive[s],
                "role": self.shown_role(s, seat), "hand": len(self.hands[s]), "reach": self.reach(s),
                "table": [card_info(c) for c in self.table[s]],
                "gap": self.distance(me, s) if me is not None and s != me and self.alive[s] else None,
            } for s in range(self.players)],
            "hand": [{**card_info(c), **(self.option(seat, c) if mine else {"ok": False})} for c in hand],
            "mine": mine,
            "extra": max(0, len(hand) - self.hp[seat]) if mine else 0,
            "goods": [card_info(c) for c in self.goods],
            "deck": len(self.deck), "trash": card_info(self.trash[-1]) if self.trash else None,
            "events": [self.event_for(e, seat) for e in self.events],
            "over": self.over,
        }

    def waiting(self):
        if self.over:
            return []
        return [self.ask["seat"] if self.ask else self.turn]

    def bot(self, seat, level, rng, waited):
        return _bang_bot.choose(self.view(seat), seat, level, rng, self.feud)

    def bot_delay(self):
        # 차례가 막 바뀌었으면 공통 틀의 "○○님 차례"가 지나갈 틈을 더 둔다.
        last = next((e["type"] for e in reversed(self.events) if e["type"] in ("turn", "play")), None)
        return self.beat / 1000 + (0.5 if self.ask else 1.3 if last == "turn" else 0.6)
