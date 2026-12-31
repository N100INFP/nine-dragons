"""어울숲 규칙. 네트워크와 무관한 순수 게임 로직.

토큰을 쌓아 풍경을 만들고, 무늬가 맞는 자리에 동물을 데려온다.
풍경 계산은 _harmony_board.py, 카드는 _harmony_cards.py, NPC는 _harmony_bot.py.
"""
import copy

from . import _harmony_board as land
from ._harmony_cards import CARDS, deck
from .base import BaseGame, Illegal

HOLD = 4  # 한 번에 가질 수 있는 카드 수
FULL = 2  # 빈칸이 이만큼 남으면 마지막 라운드
STARS = (40, 70, 90, 110, 130, 140, 150, 160)  # 혼자 할 때의 별


class Game(BaseGame):
    title = "어울숲"
    based_on = "하모니즈"
    summary = "토큰을 쌓아 풍경을 만들고 동물 친구를 불러와요."
    min_players = 1
    max_players = 4
    options = [
        {"id": "board", "label": "개인판", "type": "choice", "default": "river", "choices": [
            {"value": "river", "label": "강 (기본)"},
            {"value": "isle", "label": "섬 (기본)"},
            {"value": "clearing", "label": "빈터 (확장)"},
            {"value": "dry", "label": "마른 땅 (확장)"}]},
        {"id": "spirits", "label": "숲의 정령", "type": "bool", "default": False},
        {"id": "trios", "label": "확장 1: 세 빛깔 동물", "type": "bool", "default": False},
        {"id": "shrines", "label": "확장 2: 샘터", "type": "bool", "default": False},
        {"id": "whispers", "label": "확장 2: 속삭임", "type": "bool", "default": False},
    ]

    def setup(self):
        o, solo = self.options, self.players == 1
        self.board = o["board"]
        size = len(land.LANDS[self.board].cells)
        self.first = self.turn = self.rng.randrange(self.players)
        self.round = 1
        self.bag = [t for t, n in land.TOKENS.items() for _ in range(n)]
        self.rng.shuffle(self.bag)
        self.market = [self._draw() for _ in range(3 if solo else 5)]
        self.pile = deck("animal") + (deck("trio") if o["trios"] else []) + (deck("whisper") if o["whispers"] else [])
        self.rng.shuffle(self.pile)
        self.row = [self.pile.pop() for _ in range(3 if solo else 5)]
        self.shrine_pile = deck("shrine") if o["shrines"] else []
        self.rng.shuffle(self.shrine_pile)
        self.shrines = [self.shrine_pile.pop() for _ in range(3)] if o["shrines"] else []
        self.lands = [{
            "stacks": [""] * size,
            "held": [],     # [카드, 놓은 동물 수]
            "done": [],     # 다 놓은 카드
            "cubes": {},    # 칸 → 동물 카드 (정령 포함)
            "notes": {},    # 칸 → 속삭임 카드
            "towers": {},   # 칸 → [샘터, [동물 카드, ...]]
        } for _ in range(self.players)]
        spirits = deck("spirit")
        self.rng.shuffle(spirits)
        self.offers = [[spirits.pop(), spirits.pop()] if o["spirits"] else [] for _ in range(self.players)]
        self.last_round = False
        self.log = []
        self._fresh()

    def _draw(self):
        return [self.bag.pop() for _ in range(3)]

    def _fresh(self):
        self.hand = []
        self.took = None      # 토큰을 가져온 자리
        self.drafted = False  # 이번 차례에 카드를 골랐는지
        self.shrined = False
        self.swapped = False
        self.past = []        # 되돌리기용. 차례가 끝나야 새 토큰과 카드가 나오므로 숨은 정보가 새지 않는다

    # ── 행동 ─────────────────────────────────────────
    def waiting(self):
        if self.over:
            return []
        return [s for s in range(self.players) if self.offers[s]] or [self.turn]

    def act(self, seat, action):
        kind = action.get("type")
        if self.offers[seat] and not self.over:
            if kind != "spirit" or action.get("card") not in self.offers[seat]:
                raise Illegal("먼저 함께할 정령을 골라 주세요.")
            self.lands[seat]["held"].append([action["card"], 0])
            self.offers[seat] = []
            self._note(seat, type="spirit")
            return
        if any(self.offers):
            raise Illegal("다른 사람이 정령을 고르고 있어요.")
        if seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        step = {"tokens": self._tokens, "place": self._place, "card": self._card, "shrine": self._shrine,
                "settle": self._settle, "swap": self._swap, "undo": self._undo, "end": self._end}.get(
                    kind if isinstance(kind, str) else None)
        if step is None:
            raise Illegal("지금은 할 수 없는 행동이에요.")
        if kind not in ("undo", "end"):
            self.past.append(copy.deepcopy((self.lands[seat], self.market, self.row, self.shrines, self.hand,
                                            self.took, self.drafted, self.shrined, self.swapped)))
        step(seat, self.lands[seat], action)

    def _note(self, seat, **entry):
        self.log.append({"n": (self.log[-1]["n"] if self.log else 0) + 1, "seat": seat, **entry})
        del self.log[:-8]

    @staticmethod
    def _pick(value, items, message):
        if type(value) is not int or not 0 <= value < len(items) or not items[value]:
            raise Illegal(message)
        return items[value]

    def _tokens(self, seat, me, action):
        if self.took is not None:
            raise Illegal("이번 차례의 토큰은 이미 가져왔어요.")
        self.hand = list(self._pick(action.get("spot"), self.market, "가져올 수 없는 토큰이에요."))
        self.took = action["spot"]
        self.market[self.took] = []
        self._note(seat, type="tokens", spot=self.took, tokens=self.hand)

    def fits(self, me, token, cell):
        stack = me["stacks"][cell]
        if cell in me["cubes"] or cell in me["notes"] or cell in me["towers"]:
            return False
        grown = stack + token
        return grown in land.SHAPES or any(
            CARDS[c]["group"] == "shrine" and CARDS[c]["order"].startswith(grown) for c, _ in me["held"])

    def _place(self, seat, me, action):
        token, cell = action.get("token"), action.get("cell")
        if not isinstance(token, str) or token not in self.hand:
            raise Illegal("손에 없는 토큰이에요.")
        if type(cell) is not int or not 0 <= cell < len(me["stacks"]) or not self.fits(me, token, cell):
            raise Illegal("이 토큰은 여기에 놓을 수 없어요.")
        self.hand.remove(token)
        me["stacks"][cell] += token
        tower = next((h for h in me["held"] if CARDS[h[0]].get("order") == me["stacks"][cell]), None)
        if tower:
            me["held"].remove(tower)
            me["towers"][cell] = [tower[0], []]
        self._note(seat, type="place", token=token, cell=cell, shrine=tower and tower[0])

    def _room(self, me):
        if len(me["held"]) >= HOLD:
            raise Illegal("카드는 4장까지 가질 수 있어요. 한 장을 완성하면 자리가 나요.")

    def _card(self, seat, me, action):
        if self.drafted:
            raise Illegal("카드는 한 차례에 한 장만 고를 수 있어요.")
        card = self._pick(action.get("spot"), self.row, "고를 수 없는 카드예요.")
        self._room(me)
        me["held"].append([card, 0])
        self.row[action["spot"]] = None
        self.drafted = True
        self._note(seat, type="card", spot=action["spot"], card=card)

    def _shrine(self, seat, me, action):
        if self.shrined:
            raise Illegal("샘터는 한 차례에 한 장만 고를 수 있어요.")
        card = self._pick(action.get("spot"), self.shrines, "고를 수 없는 샘터예요.")
        self._room(me)
        me["held"].append([card, 0])
        self.shrines[action["spot"]] = None
        self.shrined = True
        self._note(seat, type="shrine", spot=action["spot"], card=card)

    def _swap(self, seat, me, action):
        if self.players > 1:
            raise Illegal("지금은 할 수 없는 행동이에요.")
        if self.drafted or self.swapped:
            raise Illegal("이번 차례에는 카드를 바꿀 수 없어요.")
        card = self._pick(action.get("spot"), self.row, "바꿀 수 없는 카드예요.")
        self.row[action["spot"]] = None
        self.swapped = True
        self._note(seat, type="swap", spot=action["spot"], card=card)

    def homes(self, me, held):
        """이 카드의 동물을 지금 놓을 수 있는 칸들."""
        card, placed = CARDS[held[0]], held[1]
        if card["group"] == "shrine":
            return []
        taken = me["notes"] if card["group"] == "whisper" else me["cubes"]
        kinds = [None if i in me["towers"] else land.SHAPES.get(s) for i, s in enumerate(me["stacks"])]
        cells = {spot[0][0] for spot in land.spots(self.board, card["pattern"], card["mirror"])
                 if spot[0][0] not in taken and all(kinds[c] == kind for c, kind in spot)}
        if card["group"] in ("animal", "trio") and placed == len(card["values"]) - 1:
            color = card["pattern"][0][1][0]  # 마지막 한 마리는 같은 빛깔의 샘터로 바로 갈 수 있다
            cells |= {c for c, (shrine, _) in me["towers"].items() if color in CARDS[shrine]["pair"]}
        return sorted(cells)

    def _settle(self, seat, me, action):
        held = next((h for h in me["held"] if h[0] == action.get("card")), None)
        cell = action.get("cell")
        if held is None or type(cell) is not int or cell not in self.homes(me, held):
            raise Illegal("아직 무늬가 맞지 않는 자리예요.")
        card = CARDS[held[0]]
        if cell in me["towers"]:
            me["towers"][cell][1].append(held[0])
        else:
            me["notes" if card["group"] == "whisper" else "cubes"][cell] = held[0]
        held[1] += 1
        done = held[1] == len(card["values"])
        if done:
            me["held"].remove(held)
            me["done"].append(held[0])
        self._note(seat, type="settle", card=held[0], cell=cell, done=done)

    def _undo(self, seat, me, action):
        if not self.past:
            raise Illegal("되돌릴 것이 없어요.")
        (self.lands[seat], self.market, self.row, self.shrines, self.hand,
         self.took, self.drafted, self.shrined, self.swapped) = self.past.pop()
        self._note(seat, type="undo")

    def _end(self, seat, me, action):
        if self.took is None:
            raise Illegal("먼저 토큰 3개를 가져와 주세요.")
        if self.hand:
            raise Illegal("손에 남은 토큰을 모두 놓아 주세요.")
        if me["stacks"].count("") <= FULL:
            self.last_round = True
        spots = range(3) if self.players == 1 else [self.took]
        if len(self.bag) < 3 * len(spots):
            self.last_round = True  # 주머니가 비어 채울 수 없다
        else:
            for i in spots:
                self.market[i] = self._draw()
        for shelf, pile in ((self.row, self.pile), (self.shrines, self.shrine_pile)):
            for i, card in enumerate(shelf):
                if card is None and pile:
                    shelf[i] = pile.pop()
        self._note(seat, type="end", spot=self.took)
        self._fresh()
        self.turn = (seat + 1) % self.players
        if self.turn != self.first:
            return
        if not self.last_round:
            self.round += 1
            return
        self.over, self.turn = True, None
        if self.players == 1:  # 혼자서는 별 두 개(70점)가 목표
            self.winners = [0] if self.score(0)["total"] >= STARS[1] else []
            return
        rank = [(self.score(s)["total"], self.settled(s)) for s in range(self.players)]
        self.winners = [s for s in range(self.players) if rank[s] == max(rank)]

    # ── 점수 ─────────────────────────────────────────
    def settled(self, seat):
        """놓은 동물 수. 정령과 속삭임은 세지 않는다."""
        me = self.lands[seat]
        return (sum(CARDS[c]["group"] != "spirit" for c in me["cubes"].values())
                + sum(len(animals) for _, animals in me["towers"].values()))

    def score(self, seat):
        me = self.lands[seat]
        parts = land.landscape(self.board, me["stacks"], me["towers"])
        out = {k: v[0] for k, v in parts.items()}
        out["animals"] = 0
        for card, placed in [*me["held"], *([c, len(CARDS[c].get("values", ()))] for c in me["done"])]:
            if CARDS[card]["group"] in ("animal", "trio") and placed:
                out["animals"] += CARDS[card]["values"][placed - 1]
        if self.options["whispers"]:
            out["whispers"] = sum(5 if c in me["cubes"] else 2 for c in me["notes"])
        if self.options["shrines"]:
            out["shrines"] = 3 * sum(me["stacks"][n][-1:] in tuple(CARDS[shrine]["pair"])
                                     for c, (shrine, _) in me["towers"].items()
                                     for n in land.LANDS[self.board].near[c])
        if self.options["spirits"]:
            out["spirits"] = sum(self.blessing(seat, CARDS[c]["effect"], parts)
                                 for c in me["done"] if CARDS[c]["group"] == "spirit")
        out["total"] = sum(out.values())
        return out

    def blessing(self, seat, effect, parts):
        me = self.lands[seat]
        plain = [None if i in me["towers"] else land.SHAPES.get(s) for i, s in enumerate(me["stacks"])]
        here = land.LANDS[self.board]
        if effect in ("meadow", "wide"):
            fields = land.groups(here, parts["field"][1])
            return 4 * len(fields) if effect == "meadow" else 9 * sum(len(f) >= 4 for f in fields)
        if effect == "home":
            return 4 * len(parts["house"][1])
        if effect == "friends":
            return self.settled(seat)
        if effect == "rain":
            return plain.count("W") // 2 * 3
        if effect == "shore":
            return 2 * sum(k in land.TREE and any(plain[n] == "W" for n in here.near[i])
                           for i, k in enumerate(plain))
        kinds, points = {"tall": (("L3",), 4), "low": (("L1",), 3), "peak": (("R2", "R3"), 3),
                         "pebble": (("R1",), 3)}[effect]
        return points * sum(k in kinds for k in plain)

    # ── NPC ──────────────────────────────────────────
    def bot(self, seat, level, rng, waited):
        from ._harmony_bot import choose
        return choose(self, seat, level, rng)

    def bot_delay(self):
        """화면(game.js)의 연출보다 조금 길게. 토큰을 놓는 동안은 짧게 끊어 지루하지 않게 한다."""
        last = self.log[-1] if self.log else {"type": ""}
        return {"tokens": 1.2, "place": 1.0, "end": 2.0, "card": 1.4, "shrine": 1.4,
                "settle": 1.9}.get(last["type"], 1.6) + (0.8 if last.get("shrine") else 0)

    # ── 화면 ─────────────────────────────────────────
    def view(self, seat):
        """seat가 봐도 되는 정보. 주머니와 더미는 남은 수만 알려 준다."""
        def player(s):
            me = self.lands[s]
            own = s == seat or self.over
            held = [h for h in me["held"] if own or not any(self.offers) or CARDS[h[0]]["group"] != "spirit"]
            parts = land.landscape(self.board, me["stacks"], me["towers"])
            return {
                "stacks": me["stacks"], "held": held, "done": me["done"],
                "cubes": list(me["cubes"].items()), "notes": list(me["notes"].items()),
                "towers": [[c, *t] for c, t in me["towers"].items()],
                "score": self.score(s), "settled": self.settled(s), "choosing": bool(self.offers[s]),
                "marks": {k: v[1] for k, v in parts.items()},
            }

        mine = seat is not None and not self.over and seat == self.turn and not any(self.offers)
        me = self.lands[seat] if mine else None
        shape = land.LANDS[self.board]
        total = self.score(0)["total"]
        players = [player(s) for s in range(self.players)]
        offer = self.offers[seat] if seat is not None else []
        seen = {*self.row, *self.shrines, *offer, *(e["card"] for e in self.log if e.get("card"))} - {None}
        for p in players:
            seen.update([h[0] for h in p["held"]], p["done"], [t[1] for t in p["towers"]])
        return {
            "cards": {c: CARDS[c] for c in sorted(seen)},
            "board": self.board, "cells": shape.pos, "wet": sorted(shape.wet),
            "turn": self.turn, "first": self.first, "round": self.round, "last": self.last_round,
            "bag": len(self.bag), "market": self.market, "row": self.row, "shrines": self.shrines,
            "pile": len(self.pile), "hand": self.hand, "took": self.took, "drafted": self.drafted,
            "shrined": self.shrined, "swapped": self.swapped, "canUndo": mine and bool(self.past),
            "offer": offer,
            "choosing": any(self.offers),
            "players": players,
            "spots": {t: [c for c in range(len(me["stacks"])) if self.fits(me, t, c)]
                      for t in sorted(set(self.hand))} if mine else {},
            "homes": {h[0]: cells for h in me["held"] if (cells := self.homes(me, h))} if mine else {},
            "stars": sum(total >= n for n in STARS) if self.players == 1 and self.over else None,
            "log": self.log, "over": self.over, "winners": self.winners,
        }
