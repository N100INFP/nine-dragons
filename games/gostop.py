"""고스톱 규칙. 둘이면 맞고, 셋이면 고스톱, 넷이면 한 명이 쉰다."""
from . import _gostop_bot
from ._hwatu import BLUE, BONUS, CUP, GODORI, GRASS, JUNK, KINDS, RAIN, RED, month
from .base import BaseGame, Illegal

FIRST_PPEOK, TRIPLE_PPEOK, CHONGTONG = 3, 5, 5  # 한 사람에게서 받는 칩
GWANG_PRICE = 1  # 쉬는 사람이 판 광 한 장에 한 사람이 내는 칩


def tally(cards, cup_as_junk=False):
    """먹은 패의 점수. {"total", "parts": [[이름, 점수]], "g", "y", "t", "p"(장수)}"""
    have = set(cards)
    g = [c for c in have if KINDS[c] == "g"]
    y = [c for c in have if KINDS[c] == "y" and not (cup_as_junk and c == CUP)]
    t = sum(KINDS[c] == "t" for c in have)
    p = sum(JUNK.get(c, 0) for c in have) + (2 if cup_as_junk and CUP in have else 0)
    parts = []
    if len(g) == 5:
        parts.append(["오광", 15])
    elif len(g) == 4:
        parts.append(["사광", 4])
    elif len(g) == 3:
        parts.append(["비삼광", 2] if RAIN in g else ["삼광", 3])
    if have.issuperset(GODORI):
        parts.append(["고도리", 5])
    for name, group in (("홍단", RED), ("청단", BLUE), ("초단", GRASS)):
        if have.issuperset(group):
            parts.append([name, 3])
    if len(y) >= 5:
        parts.append([f"열끗 {len(y)}장", len(y) - 4])
    if t >= 5:
        parts.append([f"띠 {t}장", t - 4])
    if p >= 10:
        parts.append([f"피 {p}장" + (" (술잔 포함)" if cup_as_junk and CUP in have else ""), p - 9])
    return {"total": sum(x for _, x in parts), "parts": parts, "g": len(g), "y": len(y), "t": t, "p": p}


def ways(cards):
    """국진을 열끗으로 셀 때와 쌍피로 셀 때."""
    return [tally(cards), tally(cards, True)] if CUP in cards else [tally(cards)]


def best(cards):
    return max(ways(cards), key=lambda w: w["total"])


def sets(cards):
    """모아서 난 족보의 이름. 장수로 나는 점수는 뺀다."""
    return [name for name, _ in tally(cards)["parts"] if "장" not in name]


class Game(BaseGame):
    """phase
      join    네 명일 때, turn이 이번 판을 칠지 쉴지 정한다
      play    turn이 손에서 한 장을 낸다
      choose  뒤집은 패와 짝이 되는 바닥 패 둘 중 하나를 고른다
      go      점수가 난 turn이 고 또는 스톱을 정한다
      result  한 판이 끝났다. 모두 "다음"을 누르면 새로 돌린다
    """

    title = "고스톱"
    based_on = "고스톱"
    summary = "짝을 맞춰 먹고, 고를 할지 스톱할지 정해요. 둘이면 맞고예요."
    category = "cards"
    minutes = 20
    min_players, max_players = 2, 4
    options = [
        {"id": "rounds", "label": "몇 판 칠까요?", "type": "choice", "default": 5,
         "choices": [{"value": n, "label": f"{n}판"} for n in (1, 3, 5, 10, 20)]},
        {"id": "bonus", "label": "보너스 패 2장 넣기", "type": "bool", "default": True},
    ]

    def setup(self):
        self.chips = [0] * self.players  # 주고받은 칩. 모두 0에서 시작하고 더하면 늘 0이다
        self.round, self.carry = 0, 1
        self.dealer = self.rng.randrange(self.players)
        self.no, self.log = 0, []
        self.deal()

    # ── 패 돌리기 ─────────────────────────────────────
    def deal(self):
        n = self.players
        self.round += 1
        each, floor = (10, 8) if n == 2 else (7, 6)
        while True:
            deck = list(range(50 if self.options.get("bonus") else 48))
            self.rng.shuffle(deck)
            self.hands = [[deck.pop() for _ in range(each)] for _ in range(n)]
            table, extra = [], []  # 바닥에 깔린 보너스 패는 선이 가져가고 새로 깐다
            while len(table) < floor:
                c = deck.pop()
                (extra if c in BONUS else table).append(c)
            if all(sum(month(c) == m for c in table) < 4 for m in range(1, 13)):
                break
        self.stock = deck
        self.table, self.spots = [], {}
        for c in table:
            self.lay(c)
        self.stacks = {m: None for m in self.spots if len(self.pile(m)) == 3}  # 세 장 묶음 -> 싼 사람
        self.extras = {}  # 세 장 묶음에 함께 묶인 보너스 패
        self.took = [[] for _ in range(n)]
        self.took[self.dealer] += extra
        self.blanks = [0] * n  # 폭탄 뒤에 손패를 안 내고 뒤집기만 할 수 있는 횟수
        self.goes, self.go_score = [0] * n, [0] * n
        self.last_go = None
        self.shakes = [[] for _ in range(n)]  # 흔든 월
        self.bombs = [0] * n
        self.ppeoks, self.turns = [0] * n, [0] * n
        self.ready, self.result = set(), None
        self.choices, self.drawn = [], None  # 뒤집은 패를 바닥의 어느 패와 짝지을지 고르는 중일 때
        self.resting = []
        self.sold = None
        self.log = [{"k": "deal", "dealer": self.dealer, "extra": extra}]
        self.no += 1
        if n > 3:
            self.phase, self.turn = "join", self.after(self.dealer)
        else:
            self.begin()

    def after(self, seat):
        while True:
            seat = (seat + 1) % self.players
            if seat not in self.resting:
                return seat

    @property
    def active(self):
        return [s for s in range(self.players) if s not in self.resting]

    def rest(self, seat, forced):
        cards = self.hands[seat]
        self.resting.append(seat)
        gwang = [c for c in cards if KINDS[c] == "g"] if forced else []
        for s in self.active:
            self.pay(s, seat, GWANG_PRICE * len(gwang))
        self.sold = {"seat": seat, "forced": forced, "gwang": gwang}
        self.log.append({"k": "rest", "seat": seat, "forced": forced, "gwang": gwang})
        self.hands[seat] = []
        self.stock += cards
        self.rng.shuffle(self.stock)

    def begin(self):
        self.phase, self.turn = "play", self.dealer
        order = [self.dealer]
        while self.after(order[-1]) != self.dealer:
            order.append(self.after(order[-1]))
        for s in order:
            for m in range(1, 13):
                if sum(month(c) == m for c in self.hands[s]) == 4:
                    self.flat_win(s, "chongtong", CHONGTONG, [c for c in self.hands[s] if month(c) == m])
                    return

    # ── 바닥 ──────────────────────────────────────────
    def pile(self, m):
        return [c for c in self.table if month(c) == m]

    def lay(self, card):
        self.table.append(card)
        if month(card) not in self.spots:
            used = set(self.spots.values())
            self.spots[month(card)] = next(i for i in range(12) if i not in used)

    def lift(self, cards):
        for c in cards:
            self.table.remove(c)
            if not self.pile(month(c)):
                self.spots.pop(month(c), None)

    # ── 행동 ──────────────────────────────────────────
    def act(self, seat, action):
        kind = action.get("type")
        if self.phase == "result":
            if kind != "next" or self.over:
                raise Illegal("지금은 할 수 없어요.")
            self.ready.add(seat)
            if len(self.ready) == self.players:
                self.deal()
            return
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        moves = {("join", "join"): self.join, ("play", "play"): self.play, ("play", "blank"): self.blank,
                 ("choose", "take"): self.take, ("go", "go"): self.decide}
        move = moves.get((self.phase, kind)) if isinstance(kind, str) else None
        if move is None:
            raise Illegal("지금은 할 수 없어요.")
        self.log = []
        self.no += 1
        move(seat, action)

    def join(self, seat, action):
        if type(action.get("in")) is not bool:
            raise Illegal("칠지 쉴지 골라 주세요.")
        if not action["in"]:
            self.rest(seat, False)
            self.begin()
            return
        self.log.append({"k": "join", "seat": seat})
        self.turn = self.after(seat)
        if self.after(self.turn) == self.dealer:  # 마지막 사람은 칠 수 없고 광을 판다
            self.rest(self.turn, True)
            self.begin()

    def play(self, seat, action):
        card, hand = action.get("card"), self.hands[seat]
        if type(card) is not int or card not in hand:
            raise Illegal("손에 없는 패예요.")
        force = action.get("force", 1)  # 0 살살, 1 툭, 2 세게. 연출일 뿐이다
        if type(force) is not int or force not in (0, 1, 2):
            raise Illegal("알 수 없는 세기예요.")
        if card in BONUS:
            hand.remove(card)
            self.took[seat].append(card)
            hand.append(self.stock.pop())
            self.log += [{"k": "bonus", "seat": seat, "card": card}]
            return
        m = month(card)
        same, pile = [c for c in hand if month(c) == m], self.pile(m)
        cards, bomb, chosen = [card], action.get("bomb") is True, None
        if bomb:
            if len(same) != 3 or len(pile) != 1:
                raise Illegal("폭탄을 낼 수 없어요.")
            cards = same
            self.bombs[seat] += 1
            self.blanks[seat] += 2
            self.log.append({"k": "call", "seat": seat, "word": "폭탄"})
        elif action.get("shake") is True:
            if len(same) != 3 or m in self.shakes[seat]:
                raise Illegal("흔들 수 없어요.")
            self.shakes[seat].append(m)
            self.log.append({"k": "shake", "seat": seat, "cards": sorted(same)})
        if len(pile) == 2:
            chosen = action.get("take")
            if alike(*pile):
                chosen = pile[0]
            if type(chosen) is not int or chosen not in pile:
                raise Illegal("어느 패를 먹을지 골라 주세요.")
        for c in cards:
            hand.remove(c)
        self.log.append({"k": "play", "seat": seat, "cards": cards, "month": m, "force": 2 if bomb else force})
        self.flip(seat, m, cards, pile, chosen)

    def blank(self, seat, action):
        if not self.blanks[seat]:
            raise Illegal("손에서 한 장을 내 주세요.")
        self.blanks[seat] -= 1
        self.flip(seat, None, [], [], None)

    def grab_stack(self, seat, m):
        """세 장 묶음을 먹을 때: 함께 묶인 보너스 패와, 뺏어 올 피의 수."""
        owner = self.stacks.pop(m, None)
        own = owner == seat
        self.log.append({"k": "call", "seat": seat, "word": "자뻑" if own else "뻑 먹기"})
        return self.extras.pop(m, []), 2 if own else 1

    def flip(self, seat, m, cards, pile, chosen):
        """더미에서 한 장을 뒤집고, 낸 패와 뒤집은 패를 차례로 처리한다."""
        bonus = []
        while True:
            f = self.stock.pop()
            self.log.append({"k": "flip", "seat": seat, "card": f})
            if f not in BONUS:
                break
            bonus.append(f)
        self.steal = 0
        finale = self.finished()
        if cards and month(f) == m:
            if len(pile) == 1:
                for c in [*cards, f]:
                    self.lay(c)
                self.stacks[m], self.extras[m] = seat, bonus
                self.ppeoks[seat] += 1
                self.log.append({"k": "ppeok", "seat": seat, "month": m, "cards": [*cards, f, *bonus]})
                if self.turns[seat] == 0:
                    for s in self.active:
                        self.pay(s, seat, FIRST_PPEOK)
                    self.log.append({"k": "call", "seat": seat, "word": "첫뻑", "chips": FIRST_PPEOK})
                if self.ppeoks[seat] == 3:
                    self.flat_win(seat, "ppeok", TRIPLE_PPEOK, [])
                    return
            else:
                self.lift(pile)
                self.log.append({"k": "call", "seat": seat, "word": "따닥" if pile else "쪽"})
                self.gain(seat, [*cards, f, *pile, *bonus])
                self.steal += not finale
            self.end_turn(seat)
            return
        if cards:
            if not pile:
                self.lay(cards[0])
            else:
                got, extra = ([chosen] if len(pile) == 2 else pile), []
                if len(pile) == 3:
                    extra, n = self.grab_stack(seat, m)
                    self.steal += n
                self.steal += len(cards) == 3
                self.lift(got)
                self.gain(seat, [*cards, *got, *extra])
        if bonus:
            self.gain(seat, bonus)
        pile = self.pile(month(f))
        if len(pile) == 2 and not alike(*pile):
            self.drawn, self.choices, self.phase = f, pile, "choose"
            return
        self.settle_flip(seat, f, pile[:1] if len(pile) == 2 else pile)
        self.end_turn(seat)

    def settle_flip(self, seat, f, got):
        if not got:
            self.lay(f)
            return
        extra = []
        if len(got) == 3:
            extra, n = self.grab_stack(seat, month(f))
            self.steal += n
        self.lift(got)
        self.gain(seat, [f, *got, *extra])

    def take(self, seat, action):
        card = action.get("card")
        if type(card) is not int or card not in self.choices:
            raise Illegal("둘 중 하나를 골라 주세요.")
        drawn, self.drawn, self.choices, self.phase = self.drawn, None, [], "play"
        self.settle_flip(seat, drawn, [card])
        self.end_turn(seat)

    def gain(self, seat, cards):
        old = sets(self.took[seat])
        self.took[seat] += cards
        self.log.append({"k": "gain", "seat": seat, "cards": cards})
        for name in sets(self.took[seat]):
            if name not in old:
                self.log.append({"k": "set", "seat": seat, "word": name})

    def finished(self):
        """모두 손패를 다 썼는가."""
        return not any(self.hands[s] or self.blanks[s] for s in self.active)

    def end_turn(self, seat):
        self.turns[seat] += 1
        if not self.table and not self.finished():
            self.log.append({"k": "call", "seat": seat, "word": "싹쓸이"})
            self.steal += 1
        for _ in range(self.steal):
            for s in self.active:
                junk = [c for c in self.took[s] if c in JUNK]
                if s != seat and junk:
                    c = min(junk, key=lambda c: (JUNK[c], c))
                    self.took[s].remove(c)
                    self.took[seat].append(c)
                    self.log.append({"k": "steal", "seat": seat, "from": s, "card": c})
        self.steal = 0
        points = best(self.took[seat])["total"]
        if points >= self.goal and points > self.go_score[seat]:
            if self.hands[seat] or self.blanks[seat]:
                self.phase = "go"
            else:
                self.stop(seat)
            return
        self.pass_turn(seat)

    @property
    def goal(self):
        return 7 if self.players == 2 else 3

    def pass_turn(self, seat):
        self.phase = "play"
        if self.finished():
            self.carry *= 2
            self.close({"reason": "nagari", "winner": None, "pays": [], "parts": [], "times": []})
        else:
            self.turn = self.after(seat)

    def decide(self, seat, action):
        go = action.get("go")
        if type(go) is not bool:
            raise Illegal("고 또는 스톱을 골라 주세요.")
        if not go:
            self.stop(seat)
            return
        self.goes[seat] += 1
        self.go_score[seat] = best(self.took[seat])["total"]
        self.last_go = seat
        self.log.append({"k": "go", "seat": seat, "count": self.goes[seat]})
        self.pass_turn(seat)

    # ── 계산 ──────────────────────────────────────────
    def pay(self, giver, taker, amount):
        self.chips[giver] -= amount
        self.chips[taker] += amount

    def bill(self, seat):
        """지금 스톱하면 누가 얼마를 내는가. 국진은 더 많이 받는 쪽으로 센다."""
        return max((self.bill_for(seat, w) for w in ways(self.took[seat])), key=lambda b: sum(p["chips"] for p in b["pays"]))

    def bill_for(self, seat, w):
        goes, times = self.goes[seat], []
        if goes >= 3:
            times.append([f"{goes}고", 2 ** (goes - 2)])
        if self.shakes[seat]:
            times.append(["흔들기", 2 ** len(self.shakes[seat])])
        if self.bombs[seat]:
            times.append(["폭탄", 2 ** self.bombs[seat]])
        if w["y"] >= 7:
            times.append(["멍따", 2])
        if self.carry > 1:
            times.append(["지난 판 나가리", self.carry])
        amount = w["total"] + goes
        for _, x in times:
            amount *= x
        pays = []
        for s in self.active:
            if s == seat:
                continue
            mine, baks = ways(self.took[s]), []
            if w["p"] >= 10 and max(x["p"] for x in mine) <= (7 if self.players == 2 else 5):
                baks.append("피박")
            if w["g"] >= 3 and not mine[0]["g"]:
                baks.append("광박")
            if self.players == 2 and self.goes[s]:
                baks.append("고박")
            pays.append({"seat": s, "chips": amount * 2 ** len(baks), "baks": baks, "by": s})
        if self.players > 2 and self.last_go not in (None, seat):  # 고를 부르고 진 사람이 모두의 몫을 낸다
            for p in pays:
                p["by"] = self.last_go
        return {"reason": "stop", "winner": seat, "base": w["total"], "goes": goes, "parts": w["parts"], "times": times, "pays": pays}

    def stop(self, seat):
        result = self.bill(seat)
        self.log.append({"k": "stop", "seat": seat})
        self.carry = 1
        self.close(result)

    def flat_win(self, seat, reason, chips, cards):
        pays = [{"seat": s, "chips": chips * self.carry, "baks": [], "by": s} for s in self.active if s != seat]
        times = [["지난 판 나가리", self.carry]] if self.carry > 1 else []
        self.carry = 1
        self.close({"reason": reason, "winner": seat, "base": chips, "goes": 0, "parts": [], "times": times, "pays": pays, "cards": cards})

    def close(self, result):
        for p in result["pays"]:
            self.pay(p["by"], result["winner"], p["chips"])
        self.result, self.phase, self.turn = result, "result", None
        if result["winner"] is not None:
            self.dealer = result["winner"]  # 이긴 사람이 다음 판의 선
        if self.round >= self.options.get("rounds", 5):
            self.over = True
            top = max(self.chips)
            self.winners = [s for s, c in enumerate(self.chips) if c == top] if top else []

    # ── 보여 주기 ─────────────────────────────────────
    def waiting(self):
        if self.over:
            return []
        if self.phase == "result":
            return [s for s in range(self.players) if s not in self.ready]
        return [self.turn]

    def ranking(self):
        return [(n, f"{n}칩") for n in self.chips]

    def view(self, seat):
        scores = [best(t) for t in self.took]
        mine = seat is not None and seat == self.turn
        return {
            "phase": self.phase, "turn": self.turn, "dealer": self.dealer,
            "round": self.round, "rounds": self.options.get("rounds", 5), "carry": self.carry, "goal": self.goal,
            "hand": sorted(self.hands[seat]) if seat is not None else None,
            "left": [len(h) for h in self.hands],
            "table": self.table, "spots": self.spots, "stacks": self.stacks, "extras": self.extras,
            "stock": len(self.stock),
            "took": self.took, "scores": [s["total"] for s in scores], "junk": [s["p"] for s in scores],
            "parts": [s["parts"] for s in scores],
            "blanks": self.blanks, "goes": self.goes, "goScores": self.go_score, "lastGo": self.last_go,
            "shakes": self.shakes, "bombs": self.bombs, "ppeoks": self.ppeoks, "turns": self.turns,
            "chips": self.chips, "resting": self.resting, "sold": self.sold,
            "drawn": self.drawn,
            "choices": self.choices,
            "offer": self.bill(seat) if mine and self.phase == "go" else None,
            "ready": sorted(self.ready), "result": self.result,
            "shown": self.hands if self.phase == "result" else None,
            "no": self.no, "log": self.log, "over": self.over,
        }

    # ── NPC ───────────────────────────────────────────
    def bot(self, seat, level, rng, waited):
        return _gostop_bot.choose(self.view(seat), seat, level, rng, self.options)

    def bot_delay(self):
        if self.phase == "result" and self.ready:
            return .2  # 누군가 결과를 다 보고 눌렀으니, NPC끼리 차례로 기다리지 않는다
        # game.js의 연출 시간(duration)보다 조금 길게 둔다.
        return 1.1 + sum(SECONDS.get(s["k"], .5) for s in self.log)


SECONDS = {"deal": 1.6, "play": .7, "flip": .6, "call": .7, "set": 1, "gain": .4, "steal": .3, "ppeok": .8, "shake": 1.3, "go": 1, "stop": 1}


def alike(a, b):
    """어느 쪽을 먹어도 똑같은 패인가."""
    return KINDS[a] == KINDS[b] == "p" and JUNK[a] == JUNK[b]
