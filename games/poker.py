"""포커 규칙. 텍사스 홀덤(노 리밋)과 한국식 세븐 포커. 돈이 아니라 게임 칩으로만 한다."""
from . import _poker_bot
from ._poker_hands import best5, code, core, name, strength, value
from .base import BaseGame, Illegal

CHIPS, UNIT = 2000, 10
LEVELS = [10, 20, 30, 50, 100, 150, 200, 300, 500]  # 스몰 블라인드. 세븐 포커에서는 학교(기본 판돈)
LEVEL_HANDS = 5  # 몇 판마다 오르는지
RAISES = 4  # 세븐 포커에서 한 바퀴에 올릴 수 있는 횟수
KEEP = 18  # 화면에 보내는 최근 사건 수
RIVER = (2, 3, 4, 5)  # 세븐 포커에서 모두에게 보이는 카드의 순번


class Game(BaseGame):
    """phase
      choice  세븐 포커. 각자 네 장 중 버릴 카드와 보여 줄 카드를 고른다
      bet     turn이 건다
      result  한 판이 끝났다. 남은 사람이 모두 준비하면 다음 판
    """

    title = "포커"
    based_on = "텍사스 홀덤, 세븐 포커"
    summary = "패를 숨기고 칩을 걸어 마지막에 웃어요. 진짜 돈은 쓰지 않아요."
    category, minutes = "cards", 15
    min_players, max_players = 2, 8
    options = [
        {"id": "kind", "label": "종류", "type": "choice", "default": "holdem", "choices": [
            {"value": "holdem", "label": "텍사스 홀덤"}, {"value": "seven", "label": "세븐 포커"}]},
        {"id": "length", "label": "언제까지", "type": "choice", "default": 10, "choices": [
            {"value": 10, "label": "10판"}, {"value": 20, "label": "20판"}, {"value": 0, "label": "한 명 남을 때까지"}]},
    ]

    @classmethod
    def player_range(cls, options):
        return 2, 6 if options.get("kind") == "seven" else 8  # 세븐 포커는 한 사람이 8장까지 받는다

    def setup(self):
        self.seven = self.options["kind"] == "seven"
        self.last_street = 4 if self.seven else 3
        self.stacks = [CHIPS] * self.players
        self.gone = []  # 칩이 떨어진 자리, 먼저 떨어진 순서
        self.button = self.rng.randrange(self.players)
        self.hand_no = 0
        self.events, self.serial, self.fresh = [], 0, 0
        # NPC가 읽는 버릇. 모두 공개된 행동만 센다
        self.habits = [{"hands": 0, "play": 0, "raise": 0, "call": 0, "fold": 0} for _ in range(self.players)]
        self.agreed = None  # 구경하는 사람이 그만 보자고 하면 set
        self.new_hand()

    # ── 한 판의 진행 ─────────────────────────────────

    def living(self):
        return [i for i in range(self.players) if i not in self.gone]

    def after(self, seat):
        """seat 다음부터 한 바퀴. seat는 맨 끝."""
        return [(seat + k) % self.players for k in range(1, self.players + 1)]

    @property
    def small(self):
        return LEVELS[min((self.hand_no - 1) // LEVEL_HANDS, len(LEVELS) - 1)]

    def new_hand(self):
        self.hand_no += 1
        live = self.living()
        self.button = next(i for i in self.after(self.button) if i in live)
        n = self.players
        self.deck = list(range(52))
        self.rng.shuffle(self.deck)
        self.cards = [[] for _ in range(n)]
        self.board = []
        self.inn = [i in live for i in range(n)]  # 아직 안 죽은 사람
        self.put = [0] * n  # 이번 판에 낸 칩
        self.bets = [0] * n  # 그중 이번 바퀴에 낸 칩
        self.said = [None] * n  # 이번 바퀴에 한 말
        self.heat = [0.0] * n  # 이번 판에 얼마나 세게 나왔나 (NPC용, 공개 정보)
        self.played = set()
        self.picked = set()
        self.shown = set()
        self.ready = set()
        self.wins = []
        self.boss = None
        self.street = 0
        self.turn = None
        for i in live:
            self.habits[i]["hands"] += 1
        if self.seven:
            for i in live:
                self.pay(i, self.small)
            self.bets = [0] * n
            for i in live:
                self.cards[i] = self.draw(4)
            self.phase = "choice"
            self.event("hand", 1300)
            return
        order = [i for i in self.after(self.button) if i in live]
        if len(live) == 2:
            order = order[::-1]  # 둘이면 딜러가 스몰 블라인드
        sb, bb = order[:2]
        self.pay(sb, self.small)
        self.pay(bb, self.small * 2)
        for i in live:
            self.cards[i] = self.draw(2)
        self.event("hand", 1300, blinds=[sb, bb])
        self.begin(bb, self.small * 2)

    def draw(self, n):
        return [self.deck.pop() for _ in range(n)]

    def pay(self, seat, amount):
        amount = min(amount, self.stacks[seat])
        self.stacks[seat] -= amount
        self.bets[seat] += amount
        self.put[seat] += amount
        return amount

    def begin(self, last, high=0):
        """last의 다음 사람부터 거는 바퀴를 시작한다."""
        self.phase = "bet"
        self.high, self.step, self.raises = high, self.small * (1 if self.seven else 2), 0
        self.acted = set()  # 마지막으로 제대로 올린 뒤에 말한 사람들
        self.pass_turn(last)

    def able(self):
        return [i for i in range(self.players) if self.inn[i] and self.stacks[i]]

    def owes(self, seat):
        if not self.inn[seat] or not self.stacks[seat]:
            return False
        if self.able() == [seat]:  # 나머지가 모두 올인이면 맞출 것이 남았을 때만
            return self.bets[seat] < max(self.bets[i] for i in range(self.players) if i != seat and self.inn[i])
        return seat not in self.acted or self.bets[seat] < self.high

    def pass_turn(self, seat):
        if sum(self.inn) == 1:
            self.end_bets()
            self.finish_hand()
            return
        self.turn = next((i for i in self.after(seat) if self.owes(i)), None)
        if self.turn is None:
            self.end_bets()
            self.next_street()

    def end_bets(self):
        """아무도 받지 않은 만큼은 돌려주고, 칩을 가운데로 모은다."""
        self.turn = None
        top = max(range(self.players), key=lambda i: self.put[i])
        extra = self.put[top] - max(self.put[i] for i in range(self.players) if i != top)
        if extra:
            self.stacks[top] += extra
            self.put[top] -= extra
            self.bets[top] -= min(extra, self.bets[top])
        moved = any(self.bets)
        self.bets = [0] * self.players
        self.said = [s if s in ("다이", "올인") else None for s in self.said]
        if moved:
            self.event("collect", 450)

    def next_street(self):
        """다음 카드를 깔고 바퀴를 시작한다. 더 걸 사람이 없으면 끝까지 깐다."""
        while True:
            last = self.street == self.last_street
            closed = len(self.able()) < 2
            if not self.seven and closed and not self.shown and not last:
                self.shown = {i for i in range(self.players) if self.inn[i]}
                self.event("show", 1100, seats=sorted(self.shown))
            if last:
                self.finish_hand()
                return
            self.street += 1
            if self.seven:
                self.deal_seven()
            else:
                self.board += self.draw(3 if self.street == 1 else 1)
                self.event("board", (900, 1200, 1700)[self.street - 1] if closed else 750)
            if not closed:
                first = self.before(self.boss) if self.seven else self.button
                self.begin(first)
                return

    def before(self, seat):
        return (seat - 1) % self.players

    def deal_seven(self):
        """네 번째부터 여섯 번째까지는 펴서, 일곱 번째는 엎어서 한 장씩."""
        for i in self.after(self.button):
            if self.inn[i]:
                self.cards[i] += self.draw(1)
        self.find_boss()
        self.event("card", 900)

    def find_boss(self):
        seats = [i for i in range(self.players) if self.inn[i]]
        self.boss = max(seats, key=lambda i: strength(self.open_cards(i), True))

    def open_cards(self, seat):
        """모두에게 보이는 카드."""
        if not self.seven or self.phase == "choice":
            return []
        return [c for k, c in enumerate(self.cards[seat]) if k in RIVER]

    def pots(self):
        """올인한 사람이 있으면 팟이 나뉜다. [(칩, 받을 수 있는 자리들)], 첫 팟이 메인."""
        result, floor = [], 0
        for level in sorted({self.put[i] for i in range(self.players) if self.inn[i]}):
            amount = sum(min(p, level) - min(p, floor) for p in self.put)
            seats = [i for i in range(self.players) if self.inn[i] and self.put[i] >= level]
            if result and len(result[-1][1]) == len(seats):
                result[-1] = (result[-1][0] + amount, seats)
            elif amount:
                result.append((amount, seats))
            floor = level
        rest = sum(max(0, p - floor) for p in self.put)
        if rest and result:
            result[-1] = (result[-1][0] + rest, result[-1][1])
        return result

    def score(self, seat):
        """(세기, 무늬). 비교만 한다."""
        cards = self.cards[seat] + self.board
        return strength(best5(cards, self.seven), self.seven)

    def finish_hand(self):
        pots = self.pots()
        fight = sum(self.inn) > 1
        if fight and not self.shown:
            seats = [i for i in self.after(self.button) if self.inn[i]]
            self.shown = set(seats)
            self.event("show", min(2400, 800 * len(seats)), seats=seats)
        left = sum(self.put)
        self.put = [0] * self.players
        for k in range(len(pots) - 1, -1, -1):  # 사이드 팟부터
            amount, seats = pots[k]
            best = max(self.score(i) for i in seats) if fight else None
            takers = [i for i in self.after(self.button) if i in seats and (not fight or self.score(i) == best)]
            share, odd = divmod(amount // UNIT, len(takers))
            gains = {i: (share + (j < odd)) * UNIT for j, i in enumerate(takers)}  # 남는 칩은 딜러 다음부터
            for i, gain in gains.items():
                self.stacks[i] += gain
            win = {
                "pot": k, "pots": len(pots), "amount": amount, "gains": [[i, g] for i, g in gains.items()],
                "name": name(self.cards[takers[0]] + self.board, self.seven) if fight else None,
                "cards": [code(c) for i in takers for c in best5(self.cards[i] + self.board, self.seven)] if fight else [],
            }
            self.wins.append(win)
            left -= amount
            self.event("win", 2000 if k == 0 else 1500, pot=left, win=win)
        broke = [i for i in self.living() if not self.stacks[i]]
        self.gone += broke
        self.phase, self.turn = "result", None
        length = self.options["length"]
        if len(self.living()) == 1 or length and self.hand_no >= length:
            self.finish()

    def finish(self):
        self.over, self.turn = True, None
        most = max(self.stacks)
        self.winners = [i for i in range(self.players) if self.stacks[i] == most]

    def places(self):
        """순위대로 늘어놓은 자리. 먼저 떨어진 사람이 뒤로 간다."""
        live = sorted(self.living(), key=lambda i: -self.stacks[i])
        return live + self.gone[::-1]

    # ── 행동 ─────────────────────────────────────────

    def act(self, seat, action):
        move = {
            "fold": self.fold, "check": self.check, "call": self.call, "raise": self.bet_up, "pick": self.pick,
            "ready": self.get_ready, "show": self.show, "stop": self.stop, "agree": self.agree,
        }.get(str(action.get("type")))
        if move is None:
            raise Illegal("알 수 없는 행동이에요.")
        self.fresh = 0
        move(seat, action)

    def moves(self):
        """지금 차례인 사람이 할 수 있는 일."""
        seat = self.turn
        if seat is None or self.phase != "bet":
            return None
        have, mine = self.stacks[seat], self.bets[seat]
        owe = min(self.high - mine, have)
        result = {"check": owe <= 0, "call": max(0, owe), "min": None, "max": None, "named": []}
        others = [i for i in self.able() if i != seat]
        if not others or mine + have <= self.high:
            return result
        pot = sum(self.put)
        top = mine + have
        if not self.seven:
            if seat not in self.acted or self.high - mine >= self.step:
                result["min"], result["max"] = min(self.high + self.step, top), top
            return result
        if self.raises >= RAISES:
            return result
        named = []
        after_call = pot + max(0, owe)
        if self.high == 0:
            named.append(("삥", self.small))
        else:
            named.append(("따당", self.high * 2))
        for label, part in (("쿼터", 4), ("하프", 2)):
            named.append((label, self.high + max(self.small, after_call // part // UNIT * UNIT)))
        seen = set()
        for label, to in named:
            to = min(to, top)
            if to > self.high and to not in seen:
                seen.add(to)
                result["named"].append({"name": label, "to": to})
        return result

    def my_turn(self, seat):
        if self.phase != "bet" or seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        return self.moves()

    def speak(self, seat, words, what, ms=550, **more):
        self.said[seat] = words
        self.acted.add(seat)
        self.event("act", ms, seat=seat, what=what, **more)
        self.pass_turn(seat)

    def fold(self, seat, action):
        if self.my_turn(seat)["check"]:
            raise Illegal("공짜로 볼 수 있어요. 체크하세요.")
        self.inn[seat] = False
        self.habits[seat]["fold"] += 1
        self.speak(seat, "다이", "fold")

    def check(self, seat, action):
        if not self.my_turn(seat)["check"]:
            raise Illegal("앞사람이 걸었어요. 콜하거나 죽어야 해요.")
        self.speak(seat, "체크", "check", 400)

    def call(self, seat, action):
        if self.my_turn(seat)["check"]:
            raise Illegal("받을 것이 없어요. 체크하세요.")
        paid = self.pay(seat, self.high - self.bets[seat])
        self.note(seat, "call")
        self.heat[seat] += 0.25
        self.speak(seat, "콜" if self.stacks[seat] else "올인", "call" if self.stacks[seat] else "allin",
                   550 if self.stacks[seat] else 1000, paid=paid)

    def note(self, seat, what):
        self.habits[seat][what] += 1
        if seat not in self.played:
            self.played.add(seat)
            self.habits[seat]["play"] += 1

    def bet_up(self, seat, action):
        moves, to = self.my_turn(seat), action.get("to")
        if type(to) is not int:
            raise Illegal("얼마를 걸지 골라 주세요.")
        label = None
        if self.seven:
            label = next((m["name"] for m in moves["named"] if m["to"] == to), None)
            if label is None:
                raise Illegal("그만큼은 걸 수 없어요.")
        elif moves["min"] is None:
            raise Illegal("지금은 올릴 수 없어요.")
        elif not moves["min"] <= to <= moves["max"] or to % UNIT:
            raise Illegal(f"{moves['min']}부터 {moves['max']}까지 {UNIT}칩 단위로 걸 수 있어요.")
        power = action.get("power", 0)  # 칩을 던지는 세기. 보이는 연출일 뿐이다
        if type(power) is not int or power not in (0, 1, 2):
            raise Illegal("알 수 없는 세기예요.")
        first = self.high == 0
        pot, old = sum(self.put), self.high
        paid = self.pay(seat, to - self.bets[seat])
        self.high = to
        if to - old >= self.step or self.seven:  # 모자란 올인은 이미 말한 사람에게 다시 올릴 기회를 주지 않는다
            self.step = max(self.step, to - old)
            self.acted = set()
        self.raises += 1
        self.note(seat, "raise")
        self.heat[seat] += 0.6 + min(1.4, (to - old) / max(pot, 1))
        allin = not self.stacks[seat]
        words = "올인" if allin else label or ("벳" if first else "레이즈")
        self.speak(seat, words, "allin" if allin else "raise", 1100 if allin else 700, paid=paid, power=power)

    def pick(self, seat, action):
        drop, show = action.get("drop"), action.get("open")
        if self.phase != "choice" or not self.inn[seat] or seat in self.picked:
            raise Illegal("지금은 고를 수 없어요.")
        if any(type(k) is not int or not 0 <= k < 4 for k in (drop, show)) or drop == show:
            raise Illegal("버릴 카드와 보여 줄 카드를 한 장씩 골라 주세요.")
        hand = self.cards[seat]
        self.cards[seat] = [c for k, c in enumerate(hand) if k not in (drop, show)] + [hand[show]]
        self.picked.add(seat)
        self.event("pick", 200, seat=seat)
        if all(i in self.picked for i in range(self.players) if self.inn[i]):
            self.phase = "bet"  # 이제 세 번째 카드가 보인다
            self.find_boss()
            self.event("open", 900)
            self.next_street()

    def get_ready(self, seat, action):
        if self.phase != "result" or seat in self.gone:
            raise Illegal("지금은 기다려 주세요.")
        self.ready.add(seat)
        if self.ready >= set(self.living()):
            self.new_hand()

    def show(self, seat, action):
        """판이 끝난 뒤 숨겨 둔 패를 스스로 보여 준다."""
        if self.phase != "result" or not self.cards[seat] or seat in self.shown:
            raise Illegal("지금은 보여 줄 수 없어요.")
        self.shown.add(seat)
        self.event("show", 800, seats=[seat], alone=True)

    def stop(self, seat, action):
        """칩이 떨어진 사람이 남은 사람들에게 여기서 끝내자고 한다. 모두 좋다고 해야 끝난다."""
        if seat not in self.gone or self.agreed is not None:
            raise Illegal("지금은 할 수 없어요.")
        self.agreed = set()

    def agree(self, seat, action):
        if self.agreed is None or seat in self.gone:
            raise Illegal("지금은 할 수 없어요.")
        self.agreed.add(seat)
        if self.agreed >= set(self.living()):
            self.stacks = [s + p for s, p in zip(self.stacks, self.put)]
            self.put = [0] * self.players
            self.bets = [0] * self.players
            self.phase = "result"
            self.finish()

    # ── 화면 ─────────────────────────────────────────

    def table(self):
        """모두에게 보이는 지금의 모습."""
        return {
            "stacks": list(self.stacks), "bets": list(self.bets), "pot": sum(self.put) - sum(self.bets),
            "board": [code(c) for c in self.board], "inn": list(self.inn), "said": list(self.said),
            "button": self.button, "boss": self.boss, "gone": list(self.gone),
            "hands": [self.seen(i) for i in range(self.players)],
        }

    def seen(self, seat):
        """남이 보는 그 자리의 카드. 엎어 둔 카드는 None."""
        full = seat in self.shown
        opened = RIVER if self.seven and self.phase != "choice" else ()
        return [code(c) if full or k in opened else None for k, c in enumerate(self.cards[seat])]

    def event(self, type, ms, pot=None, **more):
        """화면이 차례로 보여 줄 일. 그 순간의 모습을 함께 적어, 몇 개를 놓쳐도 맞게 그려진다."""
        self.serial += 1
        now = self.table()
        if pot is not None:
            now["pot"] = pot
        self.events = [*self.events, {"no": self.serial, "type": type, "ms": ms, "hand": self.hand_no, "now": now, **more}][-KEEP:]
        self.fresh += ms

    def ranking(self):
        order = self.places()
        return [(-order.index(s), f"{n:,}칩") for s, n in enumerate(self.stacks)]

    def view(self, seat):
        mine = self.cards[seat] if seat is not None else []
        playing = self.phase == "bet" and seat is not None and seat == self.turn
        return {
            **self.table(),
            "kind": self.options["kind"], "phase": self.phase, "turn": self.turn,
            "handNo": self.hand_no, "length": self.options["length"], "small": self.small,
            "nextLevel": LEVEL_HANDS - (self.hand_no - 1) % LEVEL_HANDS,
            "street": self.street, "events": self.events, "serial": self.serial,
            "mine": [code(c) for c in mine],
            "mineName": name(mine + self.board, self.seven) if mine and self.phase != "choice" else None,
            "mineCards": [code(c) for c in core(mine + self.board, self.seven)] if mine and self.phase != "choice" else [],
            "moves": self.moves() if playing else None,
            "total": sum(self.put),
            "picked": sorted(self.picked), "ready": sorted(self.ready), "shown": sorted(self.shown), "wins": self.wins,
            "stopping": self.agreed is not None, "over": self.over, "places": self.places() if self.over else None,
        }

    # ── NPC ──────────────────────────────────────────

    def waiting(self):
        if self.over:
            return []
        if self.phase == "choice":
            return [i for i in range(self.players) if self.inn[i] and i not in self.picked]
        if self.phase == "result":
            return [i for i in self.living() if i not in self.ready]
        return [self.turn]

    def bot_waiting(self):
        if self.agreed is not None and not self.over:
            return [i for i in self.living() if i not in self.agreed]
        return self.waiting()

    def bot(self, seat, level, rng, waited):
        if self.agreed is not None:
            return {"type": "agree"}
        if self.phase == "result":
            return {"type": "ready"}
        return _poker_bot.choose(self, seat, level, rng)

    def bot_delay(self):
        if self.agreed is not None:
            return 0.1
        if self.phase == "result":
            return self.fresh / 1000 + (1.5 if self.fresh else 0.1)
        return self.fresh / 1000 + 0.95  # 누구 차례인지 읽을 틈
