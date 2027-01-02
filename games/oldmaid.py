"""도둑잡기 규칙."""
import time

from .base import BaseGame, Illegal

JOKER = "X2"
RANKS = ("A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K")
FUSS = 12  # 한 차례에 카드를 들었다 놓을 수 있는 횟수


class Game(BaseGame):
    """옆 사람 손에서 한 장씩 뽑아 짝을 버린다. 끝까지 조커를 든 사람이 도둑이다.

    phase
      sort  나눠 받은 손에서 저마다 짝을 찾아 버린다. 모두 끝나면 첫 차례가 온다
      draw  turn이 target의 손에서 뽑는다
      drop  방금 뽑은 카드가 짝이 맞아, turn이 두 장을 버려야 한다

    뽑기 전에 카드를 짚어 볼 수 있고(point),
    target은 한 장을 슬쩍 들어 올리거나(raise) 손을 섞어(shuffle) 꾀어낼 수 있다.
    hands의 순서는 모두에게 보이는 뒷면의 순서와 같다.
    """

    title = "도둑잡기"
    based_on = "도둑잡기"
    summary = "옆 사람 카드를 한 장씩 뽑아 짝을 던져 버려요. 마지막까지 조커를 든 사람이 도둑!"
    category = "cards"
    minutes = 7
    min_players, max_players = 2, 6

    # 짝을 저절로 버리던 때에 맡겨 둔 판에는 없는 값들
    phase, heap, dropped, first = "draw", (), None, None

    def setup(self):
        deck = [s + r for s in "SHDC" for r in RANKS] + [JOKER]
        while True:
            self.rng.shuffle(deck)
            dealt = [deck[i::self.players] for i in range(self.players)]
            if all(self.sorted_out(hand) for hand in dealt):  # 시작하자마자 빠지는 사람이 없게 한다
                break
        self.hands = dealt
        self.phase = "sort"
        self.first = self.rng.randrange(self.players)
        self.heap = []  # 마지막에 버린 짝들. 맨 뒤가 맨 위
        self.dropped = None  # 직전에 버린 일
        self.pairs = [0] * self.players
        self.safe = []  # 손을 턴 자리, 먼저 나간 순서
        self.no = 0
        self.last = None  # 직전에 뽑은 일
        self.deal = [0] * self.players  # 손패 순서가 바뀐 횟수
        # 짚거나 꾀는 버릇. 당한 사람이 겪어서 아는 것만 적는다.
        self.took = [[0, 0] for _ in range(self.players)]  # 뽑는 사람이 들린 카드를 [뽑음, 피함]
        # tricks[뽑는 사람][쥔 사람] = 들린 카드가 [조커였음, 아니었음]
        self.tricks = [[[0, 0] for _ in range(self.players)] for _ in range(self.players)]
        self.trace = None  # 조커가 막 건너간 자리 {"giver", "holder"}. 준 사람은 섞기 전까지 위치를 안다
        self.rest()

    @staticmethod
    def twins(hand):
        """손에 있는 짝 하나. 없으면 None."""
        waiting = {}
        for c in hand:
            if c != JOKER and c[1:] in waiting:
                return [waiting[c[1:]], c]
            waiting[c[1:] if c != JOKER else c] = c
        return None

    @staticmethod
    def sorted_out(hand):
        """짝을 모두 버린 뒤에 남을 숫자들."""
        ranks = [c if c == JOKER else c[1:] for c in hand]
        return {r for r in ranks if ranks.count(r) % 2}

    def alive(self):
        return [s for s in range(self.players) if s not in self.safe]

    def step(self, seat, way):
        while True:
            seat = (seat + way) % self.players
            if seat not in self.safe:
                return seat

    def begin(self, seat):
        self.rest()
        self.phase = "draw"
        self.turn, self.target = seat, self.step(seat, -1)

    def rest(self):
        """아무도 뽑지 않는 상태로 둔다."""
        self.turn = self.target = None
        self.point = None  # 짚고 있는 카드의 자리
        self.raised = None  # 들려 있는 카드의 자리
        self.points = self.fuss = 0
        self.since = time.time()

    # ── 행동 ─────────────────────────────────────────
    def act(self, seat, action):
        moves = {"draw": self.draw, "point": self.touch, "raise": self.lift, "shuffle": self.mix, "drop": self.drop}
        move = moves.get(str(action.get("type")))
        if move is None:
            raise Illegal("알 수 없는 행동이에요.")
        if self.over:
            raise Illegal("이미 끝난 판이에요.")
        move(seat, action)

    def spot(self, action, hand):
        i = action.get("i")
        if type(i) is not int or not 0 <= i < len(hand):
            raise Illegal("그 자리에는 카드가 없어요.")
        return i

    def picking(self, seat, action):
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요." if self.phase != "sort" else "모두 짝을 버릴 때까지 기다려 주세요.")
        if self.phase != "draw":
            raise Illegal("먼저 짝이 맞은 두 장을 버려 주세요.")
        i = self.spot(action, self.hands[self.target])
        if action.get("deal") != self.deal[self.target]:
            raise Illegal("그사이 카드를 섞었어요. 다시 골라 주세요.")
        return i

    def touch(self, seat, action):
        self.point = self.picking(seat, action)
        self.points += 1

    def fidget(self):
        self.fuss += 1
        if self.fuss > FUSS:
            raise Illegal("이제 가만히 들고 있어야 해요.")

    def lift(self, seat, action):
        if seat != self.target:
            raise Illegal("상대가 내 카드를 뽑을 때만 할 수 있어요.")
        self.fidget()
        self.raised = None if action.get("i") is None else self.spot(action, self.hands[seat])

    def mix(self, seat, action):
        if seat in self.safe:
            raise Illegal("이미 손을 털었어요.")
        if seat == self.target:
            self.fidget()
        self.rng.shuffle(self.hands[seat])
        self.deal[seat] += 1
        if self.trace and self.trace["holder"] == seat:
            self.trace = None
        if seat == self.target:
            self.point = self.raised = None

    def draw(self, seat, action):
        i, giver = self.picking(seat, action), self.target
        card = self.hands[giver].pop(i)
        self.deal[giver] += 1
        if self.raised is not None:
            hit = self.raised == i
            self.took[seat][not hit] += 1
            if hit:
                self.tricks[seat][giver][card != JOKER] += 1
        if card == JOKER:
            self.trace = {"giver": giver, "holder": seat}
        self.hands[seat].append(card)
        self.deal[seat] += 1
        self.no += 1
        match = self.twins(self.hands[seat])
        self.last = {"no": self.no, "seat": seat, "from": giver, "i": i, "card": card, "match": bool(match), "safe": []}
        if not self.hands[giver]:
            self.leave(giver, self.last)
        if match:
            self.rest()
            self.turn, self.phase = seat, "drop"
        else:
            self.go_on(seat)

    def leave(self, seat, event):
        self.safe.append(seat)
        event["safe"].append(seat)

    def go_on(self, seat):
        """seat의 차례가 끝났다."""
        alive = self.alive()
        if len(alive) == 1:
            self.rest()
            self.over = True
            self.winners = list(self.safe)
        else:
            self.begin(self.step(seat, 1))

    def drop(self, seat, action):
        """같은 숫자 두 장을 버린다."""
        a, b, force = action.get("a"), action.get("b"), action.get("force", 1)
        hand = self.hands[seat]
        if self.phase != "sort" and not (self.phase == "drop" and seat == self.turn):
            raise Illegal("지금은 버릴 수 없어요.")
        if not isinstance(a, str) or not isinstance(b, str) or a == b or a not in hand or b not in hand:
            raise Illegal("손에 없는 카드예요.")
        if JOKER in (a, b) or a[1:] != b[1:]:
            raise Illegal("숫자가 같은 두 장만 버릴 수 있어요.")
        if type(force) is not int or force not in (0, 1, 2):  # 던지는 세기. 연출일 뿐이다
            raise Illegal("알 수 없는 세기예요.")
        hand.remove(a)
        hand.remove(b)
        self.deal[seat] += 1
        self.pairs[seat] += 1
        self.heap = [*self.heap[-4:], [a, b]]
        self.dropped = {"no": sum(self.pairs), "seat": seat, "pair": [a, b], "force": force, "safe": []}
        if self.phase == "sort":
            if not self.sorting():
                self.begin(self.first)
            return
        if not hand:
            self.leave(seat, self.dropped)
        self.go_on(seat)

    def sorting(self):
        """아직 버릴 짝이 남은 자리들."""
        return [s for s in range(self.players) if self.twins(self.hands[s])] if self.phase == "sort" else []

    def ranking(self):
        # 먼저 손을 비운 순서. 모두가 이기고 한 사람만 지는 게임이라도 일등은 가장 먼저 나간 사람이다.
        return [(-self.safe.index(s), f"{self.safe.index(s) + 1}번째로 탈출") if s in self.safe else (-self.players, "조커")
                for s in range(self.players)]

    def view(self, seat):
        last = self.last
        if last and seat not in (last["seat"], last["from"]):
            last = {**last, "card": None}  # 무엇이었는지는 두 사람만 안다. 짝이면 곧 버리면서 모두가 본다
        return {
            "no": self.no,
            "hand": self.hands[seat] if seat is not None else None,
            "left": [len(h) for h in self.hands],
            "deal": self.deal,
            "pairs": self.pairs,
            "phase": self.phase,
            "sorting": self.sorting(),
            "heap": self.heap,
            "dropped": self.dropped,
            "turn": self.turn,
            "target": self.target,
            "point": self.point,
            "raised": self.raised,
            "fuss": FUSS - self.fuss,
            "safe": self.safe,
            "last": last,
            "over": self.over,
            "thief": self.alive()[0] if self.over else None,
        }

    # ── NPC ─────────────────────────────────────────
    # 운이 큰 게임이라, 단계는 꾀는 솜씨와 상대 버릇을 읽는 눈에서 갈린다.
    def waiting(self):
        return [] if self.over else self.sorting() if self.phase == "sort" else [self.turn]

    def bot_waiting(self):
        if self.phase == "draw" and not self.over:
            return [self.target, self.turn]
        # 짝을 적게 버린 자리부터 물어, 여럿이 번갈아 버린다
        return sorted(self.waiting(), key=lambda s: self.pairs[s])

    def bot(self, seat, level, rng, waited):
        if self.phase != "draw":
            a, b = self.twins(self.hands[seat])
            return {"type": "drop", "a": a, "b": b, "force": rng.choice((0, 1, 1, 2))}
        if seat == self.target:
            return self.bot_tempt(seat, level, rng)
        # 짚어 보고 나서 뽑는다.
        n, deal = len(self.hands[self.target]), self.deal[self.target]
        if self.points == 0 or (self.points == 1 and n > 2 and rng.random() < 0.25):
            i = self.bot_pick(seat, level, rng)
            return {"type": "point", "i": i, "deal": deal}
        i = self.point if self.point is not None and self.point < n else self.bot_pick(seat, level, rng)
        if level >= 3 and i == self.raised and self.bot_pick(seat, level, rng) != i:
            i = self.bot_pick(seat, level, rng)  # 짚은 뒤에 슬쩍 들린 카드면 다시 생각한다
        return {"type": "draw", "i": i, "deal": deal}

    def bot_pick(self, seat, level, rng):
        """뽑을 자리. 남의 카드는 보지 않고, 들린 카드와 직접 겪은 일만 쓴다."""
        giver = self.target
        n = len(self.hands[giver])
        weights = [1.0] * n
        r = self.raised
        if r is not None and n > 1:
            if level == 1:
                weights[r] = 3.0 * n  # 눈에 띄는 카드에 손이 간다
            elif level == 2:
                weights[r] = 1.0 * n
            elif level == 5:
                joker, fine = self.tricks[seat][giver]
                chance = (joker + 1.4) / (joker + fine + 2.0)  # 들린 카드가 조커일 가능성
                weights[r] = 0.0 if chance > 1 / n else 3.0 * n
            else:
                weights[r] = 0.3 if level == 3 else 0.1
        if level >= 3 and self.trace == {"giver": seat, "holder": giver} and n > 1:
            # 내가 방금 준 조커가 어디 있는지 안다. 상대가 아직 섞지 않았다.
            weights[self.hands[giver].index(JOKER)] = 0.0
        return rng.choices(range(n), weights if sum(weights) else None)[0]

    def bot_tempt(self, seat, level, rng):
        """내 카드를 뽑힐 차례. 조커가 있으면 꾀어 본다."""
        hand = self.hands[seat]
        if self.points or self.raised is not None or len(hand) < 2 or self.fuss > 1:
            return None
        joker = hand.index(JOKER) if JOKER in hand else None
        if self.fuss == 0 and joker is not None and level >= 3 and self.trace and self.trace["holder"] == seat:
            return {"type": "shuffle"}
        if joker is None:
            # 조커가 없어도 가끔 들어야 버릇이 읽히지 않는다.
            return {"type": "raise", "i": rng.randrange(len(hand))} if level >= 3 and rng.random() < 0.3 else None
        other = rng.choice([i for i in range(len(hand)) if i != joker])
        if level == 1:
            return {"type": "raise", "i": joker} if rng.random() < 0.3 else None
        if level == 2:
            return {"type": "raise", "i": joker} if rng.random() < 0.6 else None
        if level == 3:
            return {"type": "raise", "i": joker if rng.random() < 0.7 else other} if rng.random() < 0.7 else None
        bait = 0.5
        if level == 5:
            yes, no = self.took[self.turn]
            share, fair = (yes + 1) / (yes + no + 2), 1 / len(hand)
            bait = 0.85 if share > fair else 0.15  # 잘 낚이는 사람에게는 조커를, 피하는 사람에게는 다른 카드를
        return {"type": "raise", "i": joker if rng.random() < bait else other}

    def bot_delay(self):
        if self.phase == "sort":
            return 0.55
        if self.phase == "drop":
            return 1.9  # 뽑은 카드가 손에 들어간 뒤에 버린다
        # 사람이 카드를 자꾸 들었다 놓아도 차례가 미뤄지지 않게 시작한 때부터 잰다.
        # 뽑거나 버린 카드와 "○○님 차례"가 보일 시간이다.
        show = 1.0 if self.points or self.fuss else 3.3 if self.last else 2.2
        return show if time.time() - self.since < 8 else 0.3
