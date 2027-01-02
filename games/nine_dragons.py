"""아홉 용 규칙."""
import time

from .base import BaseGame, Illegal

ROUNDS = 9
THINK, COUNT = 30, 10  # 생각할 시간과 그 뒤의 초읽기(초)


def color(n):
    return "white" if n % 2 else "black"


def beats(a, b):
    """a가 이기면 1, 지면 -1, 비기면 0. 큰 수가 이기지만 1은 9를 이긴다."""
    if a == b:
        return 0
    if {a, b} == {1, 9}:
        return 1 if a == 1 else -1
    return 1 if a > b else -1


def answer(hand, shade, rng):
    """상대가 낸 색만 보고 고르는 그럴듯한 한 장: 이길 만하면 아슬아슬하게, 아니면 작은 수를 버린다."""
    foes = (1, 3, 5, 7, 9) if shade == "white" else (2, 4, 6, 8)
    return max(hand, key=lambda n: sum(beats(n, x) for x in foes) / len(foes) - n * 0.13 + rng.random() * 0.5)


def rollout(mine, foe, leading, rng):
    """남은 판을 가볍게 끝까지 두어 본 점수 차."""
    mine, foe, score = mine[:], foe[:], 0
    while mine:
        if leading:
            a = rng.choice(mine)
            b = answer(foe, color(a), rng)
        else:
            b = rng.choice(foe)
            a = answer(mine, color(b), rng)
        mine.remove(a)
        foe.remove(b)
        r = beats(a, b)
        score += r
        leading = leading if r == 0 else r > 0
    return score


class Game(BaseGame):
    title = "아홉 용"
    based_on = "구룡투"
    summary = "1부터 9까지 한 장씩, 아홉 번의 눈치 싸움이에요."
    category, minutes = "bluff", 10
    min_players = max_players = 2
    options = [{"id": "clock", "label": "제한 시간 (30초 + 초읽기 10초)", "type": "bool", "default": True}]

    def setup(self):
        self.hands = [set(range(1, 10)), set(range(1, 10))]
        self.lead = self.rng.randrange(2)
        self.pending = None  # 먼저 낸 사람의 숫자
        self.rounds = []  # {"lead", "tiles": [a, b], "winner": 0 | 1 | None}
        self.score = [0, 0]
        self.timeout = None  # 시간을 넘겨서 진 자리
        self.restart_clock(3)

    # ── 제한 시간 ──
    # 서버에는 시계가 없다. 시간이 되면 자리에 앉은 사람의 화면이 {"clock": "call"}로 초읽기를,
    # {"clock": "timeout"}으로 패배를 청하고, 여기서는 정말 그 시간이 지났는지만 확인한다.
    # 아무도 청하지 못한 채(연결 끊김, 서버 재시작) 지나간 초읽기는 처음부터 다시 센다.
    def restart_clock(self, grace):
        """grace는 앞의 연출이 끝나기를 기다리는 시간(초)."""
        self.since = time.time() + grace
        self.called = None

    def clock(self):
        if self.over or not self.options.get("clock"):  # 제한 시간이 생기기 전에 시작한 판에는 설정이 없다
            return None
        now = time.time()
        return {
            "left": self.since + THINK - now,
            "count": None if self.called is None else self.called + COUNT - now,
        }

    def tick(self, event):
        clock = self.clock()
        if clock is None:
            return  # 두 화면이 함께 청하므로 늦게 온 쪽은 조용히 넘긴다
        if event == "more":  # 설명을 처음 듣는 사람의 첫 차례
            if not self.rounds and not getattr(self, "eased", False):
                self.eased, self.since, self.called = True, self.since + 60, None
            return
        left, count = clock["left"], clock["count"]
        if event == "call" and left <= 0 and (count is None or count < -5):
            self.called = time.time()
        elif event == "timeout" and count is not None and -5 <= count <= 0:
            self.timeout, self.winners = self.turn, [1 - self.turn]
            self.over = True

    @property
    def turn(self):
        if self.over:
            return None
        return self.lead if self.pending is None else 1 - self.lead

    def act(self, seat, action):
        if "clock" in action:
            self.tick(action["clock"])
            return
        n = action.get("n")
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        if type(n) is not int or n not in self.hands[seat]:
            raise Illegal("낼 수 없는 타일이에요.")
        self.hands[seat].remove(n)
        if self.pending is None:
            self.pending = n
            self.restart_clock(1)
            return
        tiles = [n, self.pending] if seat == 0 else [self.pending, n]
        self.pending = None
        r = beats(*tiles)
        winner = {1: 0, -1: 1, 0: None}[r]
        self.rounds.append({"lead": self.lead, "tiles": tiles, "winner": winner})
        if winner is not None:
            self.score[winner] += 1
            self.lead = winner  # 비기면 선이 그대로 유지된다
        self.restart_clock(3)
        left = ROUNDS - len(self.rounds)
        self.over = left == 0 or abs(self.score[0] - self.score[1]) > left
        if self.over and self.score[0] != self.score[1]:
            self.winners = [0 if self.score[0] > self.score[1] else 1]

    def ranking(self):
        return [((s in self.winners, n), f"{n}승") for s, n in enumerate(self.score)]

    def view(self, seat):
        """seat가 볼 수 있는 정보만 담는다. 관전자는 seat=None.

        상대가 낸 숫자는 게임이 끝날 때까지 절대 내려보내지 않는다.
        """

        def tile(owner, n):
            shown = self.over or owner == seat
            return {"color": color(n), "n": n if shown else None}

        return {
            "hand": sorted(self.hands[seat]) if seat is not None else None,
            "turn": self.turn,
            "lead": self.lead,
            "pending": None if self.pending is None else tile(self.lead, self.pending),
            "rounds": [
                {
                    "lead": r["lead"],
                    "winner": r["winner"],
                    "tiles": [tile(i, r["tiles"][i]) for i in (0, 1)],
                }
                for r in self.rounds
            ],
            "left": [
                {c: sum(color(n) == c for n in h) for c in ("white", "black")}
                for h in self.hands
            ],
            "score": self.score,
            "clock": self.clock(),
            "timeout": getattr(self, "timeout", None),
            "over": self.over,
            "winner": self.winners[0] if self.winners else None,
        }

    # ── NPC: 상대의 숫자를 결과로 추리하고, 가능한 손패마다 끝까지 두어 본다 ──
    def bot(self, seat, level, rng, waited):
        hand = sorted(self.hands[seat])
        # 단계마다 (아무거나 낼 확률, 상대 손패를 그려 볼 횟수). 1단계는 가끔 일부러 아까운 수를 둔다.
        slip, tries = {1: (0.5, 8), 2: (0.85, 12), 3: (0.45, 20), 4: (0.15, 45), 5: (0, 110)}[level]
        if len(hand) == 1 or rng.random() < slip:
            return {"n": rng.choice(hand)}
        shade = None if self.pending is None else color(self.pending)
        diff = self.score[seat] - self.score[1 - seat]
        total = dict.fromkeys(hand, 0.0)
        for _ in range(tries):
            theirs = self.guess(seat, rng)
            for n in hand:
                other = next(x for x in theirs if shade is None or color(x) == shade)
                first = beats(n, other)
                mine, foe = [x for x in hand if x != n], [x for x in theirs if x != other]
                leading = first > 0 or (first == 0 and shade is None)
                score = diff + first + rollout(mine, foe, leading, rng)
                total[n] += (score > 0) - (score < 0) + score * 0.03
        best = min if level == 1 else max
        return {"n": best(hand, key=lambda n: (total[n], rng.random()))}

    def guess(self, seat, rng):
        """지난 라운드의 색과 승패에 맞는 상대 손패 하나를 무작위로 그려 본다."""
        rounds = []
        for r in self.rounds:
            mine, shade = r["tiles"][seat], color(r["tiles"][1 - seat])
            result = 0 if r["winner"] is None else 1 if r["winner"] == seat else -1
            rounds.append([x for x in range(1, 10) if color(x) == shade and beats(mine, x) == result])
        rounds.sort(key=len)

        def fill(i, used):
            if i == len(rounds):
                return used
            options = [x for x in rounds[i] if x not in used]
            rng.shuffle(options)
            for x in options:
                found = fill(i + 1, used | {x})
                if found is not None:
                    return found
            return None

        used = fill(0, frozenset())
        shade = None if self.pending is None else color(self.pending)
        left = [x for x in range(1, 10) if x not in used]
        # 색깔 수는 늘 맞으므로 낸 타일의 색이 손에 남아 있다
        assert shade is None or any(color(x) == shade for x in left)
        rng.shuffle(left)
        return left

    def bot_delay(self):
        if self.pending is None and self.rounds:
            return 4.4  # 승부를 보고 숨 돌릴 틈
        return 1.9 if self.rounds or self.pending else 3.2
