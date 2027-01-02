"""섯다 규칙. 두 장으로 겨루고, 칩은 게임 안에서만 쓴다."""
from . import _seotda_bot
from ._hwatu import KINDS, month
from .base import BaseGame, Illegal

DECK = [m * 4 + i for m in range(10) for i in (0, 1)]
NAMES = {(1, 2): (15, "알리"), (1, 4): (14, "독사"), (1, 9): (13, "구삥"), (1, 10): (12, "장삥"), (4, 10): (11, "장사"), (4, 6): (10, "세륙")}
ALI, TEN, GWANG = 15, 25, 26
MAX_RAISES = 2  # 한 사람이 한 번의 베팅에서 올릴 수 있는 횟수


def rank(cards):
    """(세기, 이름, 특수). 특수: hunter 땡잡이, agent 암행어사, nine 구사, fool 멍텅구리 구사"""
    a, b = sorted(cards)
    m, n = month(a), month(b)
    if KINDS[a] == KINDS[b] == "g":
        return (27, "38광땡", None) if (m, n) == (3, 8) else (GWANG, f"{m}{n}광땡", None)
    if m == n:
        return 15 + m, "장땡" if m == 10 else f"{m}땡", None
    if (m, n) in NAMES:
        return (*NAMES[m, n], None)
    k = (m + n) % 10
    name = "갑오" if k == 9 else "망통" if k == 0 else f"{k}끗"
    if (a, b) == (8, 24):
        return k, "땡잡이", "hunter"
    if (a, b) == (12, 24):
        return k, "암행어사", "agent"
    if (a, b) == (12, 32):
        return k, "멍텅구리 구사", "fool"
    if (m, n) == (4, 9):
        return k, "구사", "nine"
    return k, name, None


def judge(hands):
    """{자리: 두 장}에서 (이긴 자리들, 까닭). 까닭이 nine이나 fool이면 모두 다시 한다."""
    ranks = {s: rank(h) for s, h in hands.items()}
    top = max(r[0] for r in ranks.values())
    best = [s for s, r in ranks.items() if r[0] == top]
    for s, (_, _, special) in ranks.items():
        if special == "agent" and top == GWANG or special == "hunter" and ALI < top < TEN:
            return [s], special
    for s, (_, _, special) in ranks.items():
        if (special == "nine" and top <= ALI or special == "fool" and top < TEN) and best != [s]:
            return sorted(hands), special
    return best, None


class Game(BaseGame):
    """phase
      bet1    한 장씩 받고 건다
      bet2    두 장째를 받고 건다
      result  한 판이 끝났다. 칩이 남은 사람이 모두 "다음"을 누르면 새로 돌린다
    """

    title = "섯다"
    based_on = "섯다"
    summary = "화투 두 장으로 족보를 겨뤄요. 허세로 이길 수도 있어요."
    category = "cards"
    minutes = 10
    min_players, max_players = 2, 6
    options = [
        {"id": "rounds", "label": "몇 판 칠까요?", "type": "choice", "default": 10,
         "choices": [{"value": n, "label": f"{n}판"} for n in (5, 10, 20)] + [{"value": 0, "label": "한 명 남을 때까지"}]},
        {"id": "chips", "label": "처음 칩", "type": "choice", "default": 100,
         "choices": [{"value": n, "label": f"{n}개"} for n in (50, 100, 300)]},
    ]

    def setup(self):
        n = self.players
        self.chips = [self.options.get("chips", 100)] * n
        self.round, self.no = 0, 0
        self.dealer = self.rng.randrange(n)
        self.deal()

    def deal(self):
        self.round += 1
        self.alive = [s for s in range(self.players) if self.chips[s]]
        self.playing = list(self.alive)
        while self.dealer not in self.alive:
            self.dealer = (self.dealer + 1) % self.players
        self.pots = []  # 재경기로 넘어온 판돈: [칩, 겨룰 수 있는 자리들]
        self.before = list(self.chips)
        self.ready, self.result, self.again = set(), None, 0
        self.log = []
        # 끝을 정하지 않은 판은 기본 판돈을 올려 가며 끝을 낸다
        self.unit = 1 if self.options.get("rounds", 10) else 2 ** min(9, (self.round - 1) // 10)
        self.start(ante=self.unit)

    def start(self, ante):
        deck = list(DECK)
        self.rng.shuffle(deck)
        self.hands = [[] for _ in range(self.players)]
        for s in self.alive:
            self.hands[s] = [deck.pop(), deck.pop()]  # 두 장째는 bet2가 될 때까지 아무도 못 본다
        self.paid = [0] * self.players
        for s in self.alive if ante else []:
            self.put(s, min(ante, self.chips[s]))
        self.folded = []
        self.log.append({"k": "deal", "seats": list(self.alive), "ante": ante})
        self.no += 1
        self.open("bet1")

    def put(self, seat, amount):
        self.chips[seat] -= amount
        self.paid[seat] += amount

    @property
    def pot(self):
        return sum(self.paid) + sum(p[0] for p in self.pots)

    # ── 베팅 ──────────────────────────────────────────
    def open(self, phase):
        self.phase = phase
        self.bet, self.acted = [0] * self.players, set()
        self.raises, self.said = [0] * self.players, [None] * self.players
        self.raiser = None
        if sum(self.chips[s] > 0 for s in self.alive) < 2:
            self.turn = None
            self.close_bets()  # 걸 칩이 있는 사람이 둘이 안 되면 바로 패를 본다
        else:
            self.turn = self.dealer
            if not self.can_act(self.turn):
                self.advance()

    def can_act(self, seat):
        return seat in self.alive and self.chips[seat] > 0 and (seat not in self.acted or self.bet[seat] < max(self.bet))

    def menu(self, seat):
        """지금 할 수 있는 말과 내야 할 칩. {"call": 3, ...}"""
        high, stack = max(self.bet), self.chips[seat]
        need = high - self.bet[seat]
        out = {"call" if need else "check": min(need, stack)}
        if need:
            out["die"] = 0
        rivals = [s for s in self.alive if s != seat and self.chips[s] > 0]
        if stack <= need or not rivals or self.raises[seat] >= MAX_RAISES:
            return out
        after = self.pot + need
        for name, extra in (("bbing", self.unit if not high else 0), ("double", high), ("quarter", after // 4), ("half", after // 2)):
            if extra and need + extra < stack:
                out[name] = need + extra
        out["allin"] = stack
        return out

    def act(self, seat, action):
        kind = action.get("type")
        if self.phase == "result":
            if kind != "next" or self.over or seat not in self.waiting():
                raise Illegal("지금은 할 수 없어요.")
            self.ready.add(seat)
            if not self.waiting():
                self.deal()
            return
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        menu = self.menu(seat)
        if kind != "bet" or not isinstance(action.get("say"), str) or action["say"] not in menu:
            raise Illegal("지금은 할 수 없어요.")
        say, amount = action["say"], menu[action["say"]]
        self.log = [{"k": "say", "seat": seat, "say": say, "chips": amount}]
        self.no += 1
        high = max(self.bet)
        self.put(seat, amount)
        self.bet[seat] += amount
        self.said[seat] = say
        self.acted.add(seat)
        if say == "die":
            self.alive.remove(seat)
            self.folded.append(seat)
            if len(self.alive) == 1:
                self.walkover(self.alive[0])
                return
        if self.bet[seat] > high:
            self.raises[seat] += 1
            self.raiser = seat
        self.advance()

    def advance(self):
        high = max(self.bet)
        for k in range(1, self.players + 1):
            s = (self.turn + k) % self.players
            if self.can_act(s):
                # 나머지가 모두 올인했고 더 낼 것도 없으면 물어볼 까닭이 없다
                if self.bet[s] == high and not any(self.chips[o] for o in self.alive if o != s):
                    continue
                self.turn = s
                return
        self.close_bets()

    def close_bets(self):
        if self.phase == "bet1":
            self.log.append({"k": "second", "seats": list(self.alive)})
            self.open("bet2")
        else:
            self.showdown()

    # ── 승부 ──────────────────────────────────────────
    def gather(self):
        """낸 칩을, 그만큼 낸 사람끼리만 겨루는 몫으로 나눈다(올인한 사람은 낸 만큼만 겨룬다)."""
        pots = [[n, [s for s in who if s in self.alive] or list(self.alive)] for n, who in self.pots]
        floor = 0
        for level in sorted({self.paid[s] for s in self.alive}):
            amount = sum(max(0, min(p, level) - floor) for p in self.paid)
            if amount:
                pots.append([amount, [s for s in self.alive if self.paid[s] >= level]])
            floor = level
        rest = sum(max(0, p - floor) for p in self.paid)
        if rest:
            pots[-1][0] += rest
        merged = []
        for n, who in pots:
            same = next((p for p in merged if p[1] == who), None)
            if same:
                same[0] += n
            else:
                merged.append([n, who])
        return merged

    def walkover(self, seat):
        pot = self.pot
        self.chips[seat] += pot
        self.close(seat, [[pot, seat]], None, {})

    def showdown(self):
        hands = {s: sorted(self.hands[s]) for s in self.alive}
        kept, wins, reason = [], [], None
        for n, who in self.gather():
            winners, why = judge({s: hands[s] for s in who})
            reason = reason or why
            if len(winners) == 1:
                self.chips[winners[0]] += n
                wins.append([n, winners[0]])
            else:
                kept.append([n, winners])
                reason = why or reason or "tie"
        shown = {s: {"cards": h, "name": rank(h)[1], "rank": rank(h)[0]} for s, h in hands.items()}
        self.log.append({"k": "show", "hands": shown, "wins": wins, "reason": reason, "again": sorted({s for _, w in kept for s in w})})
        self.pots = kept
        if kept:
            self.alive = sorted({s for _, w in kept for s in w})
            if self.dealer not in self.alive:
                self.dealer = self.alive[0]
            self.again += 1
            self.start(ante=0)
            return
        first = max(wins, key=lambda w: w[0])[1]
        self.close(first, wins, reason, shown)

    def close(self, winner, wins, reason, shown):
        self.paid, self.pots = [0] * self.players, []
        self.result = {"winner": winner, "wins": wins, "reason": reason, "shown": shown,
                       "change": [b - a for a, b in zip(self.before, self.chips)]}
        self.phase, self.turn, self.dealer = "result", None, winner
        rounds = self.options.get("rounds", 10)
        if rounds and self.round >= rounds or sum(c > 0 for c in self.chips) < 2:
            self.over = True
            top = max(self.chips)
            self.winners = [s for s, c in enumerate(self.chips) if c == top]
            if len(self.winners) == self.players:
                self.winners = []

    # ── 보여 주기 ─────────────────────────────────────
    def waiting(self):
        if self.over:
            return []
        if self.phase == "result":
            return [s for s, c in enumerate(self.chips) if c and s not in self.ready]
        return [self.turn]

    def ranking(self):
        return [(n, f"{n}칩") for n in self.chips]

    def view(self, seat):
        hand = None
        if seat is not None:
            hand = self.hands[seat][:1] if self.phase == "bet1" else list(self.hands[seat])
        return {
            "phase": self.phase, "turn": self.turn, "dealer": self.dealer,
            "round": self.round, "rounds": self.options.get("rounds", 10), "again": self.again,
            "hand": hand, "name": rank(hand)[1] if hand and len(hand) == 2 else None,
            "cards": [0 if not h else 1 if self.phase == "bet1" else 2 for h in self.hands],
            "alive": self.alive, "playing": self.playing, "folded": self.folded,
            "chips": self.chips, "bet": self.bet, "said": self.said, "pot": self.pot, "unit": self.unit, "raiser": self.raiser, "raises": self.raises,
            "menu": self.menu(seat) if seat is not None and seat == self.turn else None,
            "ready": sorted(self.ready), "result": self.result,
            "no": self.no, "log": self.log, "over": self.over,
        }

    # ── NPC ───────────────────────────────────────────
    def bot(self, seat, level, rng, waited):
        return _seotda_bot.choose(self.view(seat), seat, level, rng)

    def bot_delay(self):
        if self.phase == "result" and self.ready:
            return .2  # 누군가 결과를 다 보고 눌렀으니, NPC끼리 차례로 기다리지 않는다
        # game.js의 연출 시간(duration)보다 조금 길게 둔다.
        return 1.5 + sum(1.8 + .6 * len(s["hands"]) if s["k"] == "show" else {"deal": 1, "second": .8}.get(s["k"], .5) for s in self.log)
