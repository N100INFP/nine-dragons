"""원카드 규칙."""
import time

from . import _onecard_bot as brain
from ._onecard_bot import DAMAGE, DECK, fits
from .base import BaseGame, Illegal

SUITS = "SHDC"


class Game(BaseGame):
    """같은 무늬나 같은 숫자를 내며 손패를 먼저 비우면 이긴다.

    카드는 "S7", "HA" 같은 문자열이고 조커는 "X1"(흑백), "X2"(컬러)다.
    suit는 지금 맞춰야 하는 무늬(7로 바꾼 것 포함), stack은 쌓인 공격 장수다.
    """

    title = "원카드"
    based_on = "원카드"
    summary = "무늬나 숫자를 맞춰 내고, 공격을 떠넘기고, 마지막 한 장에 먼저 외쳐요."
    category = "cards"
    minutes = 10
    min_players, max_players = 2, 6
    options = [
        {"id": "shield", "label": "3으로 2 공격 막기", "type": "bool", "default": True},
        {"id": "bust", "label": "파산 (손패가 이만큼 쌓이면 탈락)", "type": "choice", "default": 20,
         "choices": [{"value": 15, "label": "15장"}, {"value": 20, "label": "20장"}, {"value": 0, "label": "없음"}]},
    ]

    def setup(self):
        deck = list(DECK)
        self.rng.shuffle(deck)
        size = 7 if self.players == 2 else 5
        self.hands = [[deck.pop() for _ in range(size)] for _ in range(self.players)]
        # 첫 카드는 효과가 없는 숫자로 고른다.
        first = next(c for c in reversed(deck) if c[1:] in ("4", "5", "6", "8", "9", "10"))
        deck.remove(first)
        self.deck, self.pile = deck, [first]  # 둘 다 맨 뒤가 맨 위
        self.suit = first[0]
        self.stack = 0
        self.dir = 1
        self.turn = self.rng.randrange(self.players)
        self.out = []  # 파산한 자리, 먼저 나간 순서
        self.calls = {}  # 한 장 남았는데 아직 아무도 외치지 않은 자리 -> {"at": 시각, "luck": 자리별 NPC 반응 운}
        self.no = 0  # 행동 번호
        self.events = []  # 마지막 행동에서 일어난 일. 화면의 연출에 쓴다

    # ── 도우미 ─────────────────────────────────────────
    def next_seat(self, seat):
        while True:
            seat = (seat + self.dir) % self.players
            if seat not in self.out:
                return seat

    def alive(self):
        return [s for s in range(self.players) if s not in self.out]

    def playable(self, seat):
        if self.over or seat != self.turn:
            return []
        shield = self.options["shield"]
        return [c for c in self.hands[seat] if fits(c, self.pile[-1], self.suit, self.stack > 0, shield)]

    def draw(self, seat, count):
        """더미에서 가져온다. 다 떨어지면 낸 카드를 맨 위만 남기고 섞어 다시 쓴다."""
        got = 0
        while got < count:
            if not self.deck:
                self.deck, self.pile = self.pile[:-1], self.pile[-1:]
                self.rng.shuffle(self.deck)
                if not self.deck:
                    break
                self.events.append({"type": "shuffle"})
            self.hands[seat].append(self.deck.pop())
            got += 1
        if got:
            self.calls.pop(seat, None)
        return got

    def check_bust(self, seat):
        limit = self.options["bust"]
        if not limit or len(self.hands[seat]) < limit:
            return
        self.events.append({"type": "bust", "seat": seat, "count": len(self.hands[seat])})
        self.out.append(seat)
        self.deck = self.hands[seat] + self.deck
        self.hands[seat] = []
        self.rng.shuffle(self.deck)
        alive = self.alive()
        if len(alive) == 1:
            self.finish(alive[0])

    def finish(self, seat):
        self.over, self.winners, self.turn = True, [seat], None
        self.calls = {}

    # ── 행동 ─────────────────────────────────────────
    def act(self, seat, action):
        move = {"play": self.play, "draw": self.take, "call": self.call}.get(str(action.get("type")))
        if move is None:
            raise Illegal("알 수 없는 행동이에요.")
        if self.over:
            raise Illegal("이미 끝난 판이에요.")
        self.no += 1
        self.events = []
        move(seat, action)

    def my_turn(self, seat):
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")

    def play(self, seat, action):
        self.my_turn(seat)
        card, suit, force = action.get("card"), action.get("suit"), action.get("force", 1)
        if not isinstance(card, str) or card not in self.hands[seat]:
            raise Illegal("손에 없는 카드예요.")
        if card not in self.playable(seat):
            raise Illegal("공격을 막을 수 없는 카드예요." if self.stack else "무늬나 숫자가 맞지 않아요.")
        if type(force) is not int or force not in (0, 1, 2):  # 던지는 세기. 연출일 뿐이다
            raise Illegal("알 수 없는 세기예요.")
        rank = card[1:] if card[0] != "X" else "X"
        if rank == "7" and (not isinstance(suit, str) or len(suit) != 1 or suit not in SUITS):
            raise Illegal("바꿀 무늬를 골라 주세요.")
        if seat in self.calls:
            raise Illegal("먼저 원카드를 외쳐 주세요!")

        self.hands[seat].remove(card)
        self.pile.append(card)
        self.suit = suit if rank == "7" else card[0]
        event = {"type": "play", "seat": seat, "card": card, "force": force}
        self.events.append(event)
        if card in DAMAGE:
            self.stack += DAMAGE[card]
        elif rank == "3" and self.stack:
            self.stack = 0
            event["effect"] = "shield"
        if not self.hands[seat]:
            self.finish(seat)
            return
        if len(self.hands[seat]) == 1:
            self.calls[seat] = {"at": time.time(), "luck": [self.rng.random() for _ in range(self.players)]}

        two = len(self.alive()) == 2
        if rank == "Q":
            self.dir = -self.dir
            event["effect"] = "reverse"
        elif rank in ("J", "K", "7"):
            event["effect"] = {"J": "skip", "K": "again", "7": "suit"}[rank]
        if rank == "K" or (two and rank in ("J", "Q")):
            return  # 한 번 더
        if rank == "J":
            event["skipped"] = self.next_seat(seat)
            self.turn = self.next_seat(event["skipped"])
        else:
            self.turn = self.next_seat(seat)

    def take(self, seat, action):
        self.my_turn(seat)
        hit = self.stack
        self.stack = 0
        event = {"type": "draw", "seat": seat, "count": 0, "hit": hit > 0}
        self.events.append(event)
        event["count"] = self.draw(seat, hit or 1)
        following = self.next_seat(seat)
        self.check_bust(seat)
        if not self.over:
            self.turn = following

    def call(self, seat, action):
        """한 장 남은 사람이 먼저 외치면 무사하고, 다른 사람이 먼저 외치면 한 장 먹는다."""
        who = action.get("seat")
        if seat in self.out:
            raise Illegal("파산해서 외칠 수 없어요.")
        if type(who) is not int or who not in self.calls:
            raise Illegal("한발 늦었어요!")
        del self.calls[who]
        self.events.append({"type": "call", "seat": seat, "who": who})
        if seat != who:
            self.draw(who, 1)

    def ranking(self):
        return [
            ((s in self.winners, self.out.index(s) if s in self.out else 99, -len(self.hands[s])),
             "손을 비움" if s in self.winners and not self.hands[s] else "파산" if s in self.out else f"{len(self.hands[s])}장 남음")
            for s in range(self.players)
        ]

    def view(self, seat):
        return {
            "no": self.no,
            "events": self.events,
            "hand": self.hands[seat] if seat is not None else None,
            "left": [len(h) for h in self.hands],
            "deck": len(self.deck),
            "pile": self.pile[-4:],
            "played": len(self.pile),
            "suit": self.suit,
            "stack": self.stack,
            "dir": self.dir,
            "turn": self.turn,
            "playable": self.playable(seat) if seat is not None else [],
            "calls": sorted(self.calls),
            "out": self.out,
            "bust": self.options["bust"],
            "over": self.over,
        }

    # ── NPC ─────────────────────────────────────────
    def bot_waiting(self):
        if self.over:
            return []
        return self.alive() if self.calls else [self.turn]

    def bot(self, seat, level, rng, waited):
        again = []
        for who, call in self.calls.items():
            # 서버가 상태를 다시 세더라도 외칠 때까지의 시간은 이어서 잰다.
            passed = max(waited, time.time() - call["at"])
            need = brain.reaction(level, call["luck"][seat], who == seat)
            if passed >= need:
                return {"type": "call", "seat": who}
            again.append(need - passed)
        if seat == self.turn and seat not in self.calls:
            # 누가 한 장 남았으면 모두가 외칠 틈을 준다.
            if self.calls and waited < 3.4:
                again.append(3.4 - waited)
            else:
                return brain.choose(self, seat, level, rng)
        return min(again, default=None)

    def bot_delay(self):
        # 카드가 날아가고 "○○님 차례"가 보인 뒤에 움직인다.
        if self.calls:
            return 0.8
        return 2.8 if any(e["type"] == "bust" or e.get("hit") for e in self.events) else 1.9
