"""허풍 벌레 규칙."""
from ._cockroach_bot import choose
from .base import BaseGame, Illegal

KINDS = ("roach", "bat", "fly", "toad", "rat", "scorpion", "spider", "stinkbug")
COPIES = 8


class Game(BaseGame):
    """한 장을 내밀며 정체를 말하고, 받은 사람은 믿거나 의심하거나 몰래 보고 넘긴다.

    phase
      offer    turn이 손에서 한 장을 골라 누군가에게 내민다
      respond  turn이 참/거짓을 맞히거나, 카드를 보고 넘기기로 한다
      relay    turn이 카드를 봤고, 아직 안 본 사람에게 다시 내밀어야 한다
    """

    title = "허풍 벌레"
    based_on = "바퀴벌레 포커"
    summary = "카드를 건네며 허풍을 치고, 알아맞혀요."
    category, minutes = "bluff", 20
    min_players, max_players = 2, 6

    def setup(self):
        deck = [k for k in range(len(KINDS)) for _ in range(COPIES)]
        self.rng.shuffle(deck)
        if self.players == 2:
            deck = deck[10:]  # 둘이 할 때는 모르는 10장을 빼고, 5장을 모으면 진다
        self.limit = 5 if self.players == 2 else 4
        self.turn = self.rng.randrange(self.players)
        # 나누어떨어지지 않으면 첫 차례부터 한 장씩 더 받는다.
        self.hands = [[] for _ in range(self.players)]
        for i, kind in enumerate(deck):
            self.hands[(self.turn + i) % self.players].append(kind)
        self.table = [[0] * len(KINDS) for _ in range(self.players)]
        self.phase = "offer"
        self.card = None  # 지금 돌고 있는 카드의 종류
        self.trail = []  # {"from", "to", "claim", "force"}
        self.seen = set()
        self.last = None  # 직전에 뒤집힌 카드
        self.count = 0  # 뒤집힌 횟수
        # 자리별로 지금까지 들통난 [참말, 거짓말] 수. 모두가 본 정보다.
        self.habits = [[0, 0] for _ in range(self.players)]
        self.loser = None
        self.reason = None  # "set" | "empty"

    def __setstate__(self, state):
        # NPC가 생기기 전에 맡겨 둔 판도 이어지게 한다.
        self.__dict__.update({"habits": [[0, 0] for _ in range(state["players"])], **state})

    def targets(self):
        """지금 차례인 사람이 카드를 내밀 수 있는 자리들."""
        if self.over or self.phase == "respond":
            return []
        return [i for i in range(self.players) if i != self.turn and i not in self.seen]

    def can_peek(self):
        return self.phase == "respond" and not self.over and len(self.seen) + 1 < self.players

    def act(self, seat, action):
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        move = {"offer": self.offer, "peek": self.peek, "guess": self.guess}.get(str(action.get("type")))
        if move is None:
            raise Illegal("알 수 없는 행동이에요.")
        move(seat, action)

    def offer(self, seat, action):
        """손에서 한 장을 내거나(offer), 방금 본 카드를 다시 내민다(relay)."""
        to, claim, kind = (action.get(k) for k in ("to", "claim", "kind"))
        if self.phase == "respond":
            raise Illegal("먼저 받은 카드에 답해 주세요.")
        if type(to) is not int or to not in self.targets():
            raise Illegal("그 사람에게는 줄 수 없어요.")
        if type(claim) is not int or claim not in range(len(KINDS)):
            raise Illegal("무엇이라고 말할지 골라 주세요.")
        force = action.get("force", 1)  # 0 살살, 1 툭, 2 세게. 모두에게 보이는 연출일 뿐이다
        if type(force) is not int or force not in (0, 1, 2):
            raise Illegal("알 수 없는 세기예요.")
        if self.phase == "offer":
            if type(kind) is not int or kind not in self.hands[seat]:
                raise Illegal("손에 없는 카드예요.")
            self.hands[seat].remove(kind)
            self.card, self.trail, self.seen = kind, [], {seat}
        self.trail.append({"from": seat, "to": to, "claim": claim, "force": force})
        self.turn, self.phase = to, "respond"

    def peek(self, seat, action):
        if not self.can_peek():
            raise Illegal("지금은 넘길 수 없어요.")
        self.seen.add(seat)
        self.phase = "relay"

    def guess(self, seat, action):
        truth = action.get("truth")
        if self.phase != "respond" or type(truth) is not bool:
            raise Illegal("지금은 답할 수 없어요.")
        step = self.trail[-1]
        right = (step["claim"] == self.card) == truth
        taker = step["from"] if right else seat
        self.table[taker][self.card] += 1
        for t in self.trail:
            self.habits[t["from"]][t["claim"] != self.card] += 1
        self.count += 1
        self.last = {
            "no": self.count, "kind": self.card, "claim": step["claim"], "from": step["from"],
            "by": seat, "truth": truth, "right": right, "taker": taker,
        }
        self.phase, self.turn = "offer", taker
        if self.table[taker][self.card] >= self.limit:
            self.finish(taker, "set")
        elif not self.hands[taker]:
            self.finish(taker, "empty")
        self.card, self.trail, self.seen = None, [], set()

    def finish(self, loser, reason):
        self.over, self.loser, self.reason, self.turn = True, loser, reason, None
        self.winners = [i for i in range(self.players) if i != loser]

    def view(self, seat):
        """seat가 볼 수 있는 정보만 담는다. 관전자는 seat=None.

        도는 카드의 정체는 이미 본 사람에게만 보낸다.
        """
        mine = seat is not None and seat == self.turn
        return {
            "kinds": KINDS,
            "limit": self.limit,
            "phase": self.phase,
            "turn": self.turn,
            "hand": sorted(self.hands[seat]) if seat is not None else None,
            "left": [len(h) for h in self.hands],
            "table": self.table,
            "trail": self.trail,
            "seen": sorted(self.seen),
            "card": self.card if seat is not None and seat in self.seen else None,
            "targets": self.targets() if mine else [],
            "canPeek": mine and self.can_peek(),
            "last": self.last,
            "habits": self.habits,
            "over": self.over,
            "loser": self.loser,
            "reason": self.reason,
        }

    def bot(self, seat, level, rng, waited):
        return choose(self.view(seat), seat, level, rng)

    def bot_delay(self):
        # game.js가 보여 주는 연출이 끝나고 1초쯤 뒤에 움직인다.
        if self.phase != "offer" or not self.last:
            return 2.1
        last, near = self.last, self.limit - 1
        edge = any(self.table[i][last["claim"]] >= near for i in (last["from"], last["by"]))
        alarm = self.table[last["taker"]][last["kind"]] >= near
        return 4.1 + 0.7 * edge + 1.1 * alarm
