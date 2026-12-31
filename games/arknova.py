"""온누리 동물원 규칙. 네트워크와 무관한 순수 게임 로직.

다섯 행동 카드의 힘을 키워 우리를 짓고, 동물을 들이고, 보전 사업을 후원한다.
카드와 지도의 이름, 수치, 글은 모두 이 게임을 위해 새로 만들었으며
화면과 함께 쓰는 static/games/arknova/data.json에 있다.
"""
import json
from pathlib import Path

from .base import BaseGame, Illegal

DATA = json.loads((Path(__file__).parent.parent / "static/games/arknova/data.json").read_text("utf-8"))
CARDS = {c["id"]: c for k in ("animals", "sea_animals", "sponsors", "sea_sponsors", "projects", "sea_projects", "base", "sea_base")
         for c in DATA[k]}
FINALS = {f["id"]: f for f in DATA["finals"] + DATA["sea_finals"]}
TILES = {t["id"]: t for t in DATA["tiles"]}
VARIANTS = {v["id"]: v for v in DATA["variants"]}
KINDS, SLOTS, MAPS = DATA["kinds"], DATA["slots"], DATA["maps"]

ACTIONS = ("build", "cards", "animals", "sponsors", "assoc")
SPECIES = ("pred", "herb", "prim", "rept", "bird", "farm", "sea")
LANDS = ("africa", "asia", "europe", "america", "australia")
UNIS = {"study": {"sci": 2}, "fame": {"sci": 1, "rep": 2}, "hand": {"rep": 1}, "sea": {"sci": 1, "sea": 1}}
DONATE = (2, 5, 5, 7, 7, 10, 10, 12)
BREAK = {2: 9, 3: 12, 4: 15}
MAX_X = 5
MAX_WORKERS = 4
# 힘 1~5에서 (뽑는 수, 버리는 수)
DRAW = (((1, 1), (1, 0), (2, 1), (2, 0), (3, 1)), ((1, 0), (2, 1), (2, 0), (3, 1), (4, 1)))
ANIMALS = ((0, 1, 1, 1, 2), (1, 1, 2, 2, 2))
TASKS = {"rep": 2, "partner": 3, "uni": 4, "project": 5}
COLS, ROWS = 9, 6


# ── 지도: 칸 번호는 열*10+행, 홀수 열이 반 칸 내려온 육각형 ─────────────
def _axial(cell):
    c, r = divmod(cell, 10)
    return c, r - (c - (c & 1)) // 2


def _cell(q, r):
    r += (q - (q & 1)) // 2
    return q * 10 + r if 0 <= q < COLS and 0 <= r < ROWS else None


CELLS = [c * 10 + r for c in range(COLS) for r in range(ROWS)]
NEAR = {}
for _c in CELLS:
    _q, _r = _axial(_c)
    NEAR[_c] = [n for n in (_cell(_q + a, _r + b) for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, -1), (-1, 1))) if n is not None]
EDGE = {c for c in CELLS if len(NEAR[c]) < 6}


def _turns(shape):
    out, cells = [], [tuple(p) for p in shape]
    for _ in range(2):
        for _ in range(6):
            cells = [(-r, q + r) for q, r in cells]
            out.append(cells)
        cells = [(r, q) for q, r in cells]
    return out


def _places(rows, shape):
    ground = {c for c in CELLS if rows[c % 10][c // 10] not in "~^"}
    found = set()
    for cells in _turns(shape):
        for at in CELLS:
            q0, r0 = _axial(at)
            spot = [_cell(q0 + q - cells[0][0], r0 + r - cells[0][1]) for q, r in cells]
            if all(s in ground for s in spot):
                found.add(tuple(sorted(spot)))
    return sorted(found)


PLACES = [{name: _places(m["rows"], shape) for name, shape in DATA["shapes"].items()} for m in MAPS]
PLACE_SET = [{k: set(v) for k, v in m.items()} for m in PLACES]
GROUND = [sum(ch not in "~^" for row in m["rows"] for ch in row) for m in MAPS]


def _touch(rows, cells, mark):
    return len({n for c in cells for n in NEAR[c] if rows[n % 10][n // 10] == mark})


TOUCH = [{cells: (_touch(m["rows"], cells, "~"), _touch(m["rows"], cells, "^")) for spots in PLACES[i].values() for cells in spots}
         for i, m in enumerate(MAPS)]


def terrain(m, cell):
    return MAPS[m]["rows"][cell % 10][cell // 10]


def bulk(card):
    """우리 크기. 특별관에만 사는 동물은 차지하는 칸으로 어림한다."""
    return card["size"] or card["unit"] + 1


def income(appeal):
    """매력에 따라 휴식 때 받는 돈. 관객이 늘수록 천천히 는다."""
    money, step, left = 5, 0, appeal
    for width, count in ((1, 5), (2, 4), (3, 6), (4, 5), (5, 99)):
        for _ in range(count):
            if left < width:
                return money
            left -= width
            money += 1
    return money


def worth(cons):
    """보전 점수를 총점으로 바꾼 값."""
    return 2 * min(cons, 10) + 3 * max(0, cons - 10)


def reach(rep):
    """평판으로 닿는 진열대 칸 수."""
    return 1 + sum(rep >= r for r in (2, 4, 7, 10, 13))


class Game(BaseGame):
    title = "온누리 동물원"
    based_on = "아크노바"
    summary = "우리를 짓고 동물을 맞이하며, 자연을 지키는 동물원을 가꿔요."
    min_players = 2
    max_players = 4
    options = [
        {"id": "sea", "label": "확장: 바다 세계 (수족관과 바다 동물)", "type": "bool", "default": False},
        {"id": "variants", "label": "확장: 특기 행동 (행동 카드 두 장이 저마다 달라요)", "type": "bool", "default": False},
        {"id": "goal", "label": "판 길이", "type": "choice", "default": 100, "choices": [
            {"value": 100, "label": "보통 (100점)"}, {"value": 75, "label": "조금 짧게 (75점)"}, {"value": 50, "label": "짧게 (50점)"}]},
        {"id": "maps", "label": "지도", "type": "choice", "default": "same", "choices": [
            {"value": "same", "label": "모두 같은 지도"}, {"value": "each", "label": "저마다 다른 지도"}]},
    ]

    def setup(self):
        o, rng, n = self.options, self.rng, self.players
        self.sea = bool(o["sea"])
        self.goal = o["goal"]
        packs = ["animals", "sponsors", "projects"] + (["sea_animals", "sea_sponsors", "sea_projects"] if self.sea else [])
        self.deck = [c["id"] for p in packs for c in DATA[p]]
        rng.shuffle(self.deck)
        self.discard, self.display = [], []
        base = [c["id"] for c in DATA["base"]]
        rng.shuffle(base)
        base = base[:4 if n == 4 else 3]
        if self.sea:
            base[0] = DATA["sea_base"][0]["id"]
        # 둘이 하면 사업마다 한 단계를 막아 둔다
        self.base = [{"id": b, "by": [None, None, None]} for b in base]
        if n == 2:
            for k, b in enumerate(self.base):
                b["by"][k % 3] = -1
        self.projects = []
        tiles = list(TILES)
        rng.shuffle(tiles)
        self.tiles = {5: tiles[:2], 8: tiles[2:4]}
        self.partners = list(LANDS)
        self.unis = self._uni_kinds()
        self.donated = 3 if n == 2 else 0
        self.brk = 0
        self.turn = self.first = rng.randrange(n)
        self.phase, self.last, self.cur, self.extra, self.acted = "start", None, None, 0, False
        self.first10 = False
        self.pend, self.ev, self.log, self.n, self.rounds = [], [], [], 0, 0
        finals = [f for f in FINALS if self.sea or not FINALS[f].get("sea")]
        rng.shuffle(finals)
        which = list(range(len(MAPS)))
        rng.shuffle(which)
        self.p = []
        for s in range(n):
            order = [a for a in ACTIONS if a != "animals"]
            rng.shuffle(order)
            self.p.append({
                "money": 25, "x": 0, "rep": 1, "appeal": (s - self.first) % n, "cons": 0,
                "order": ["animals"] + order, "up": [], "variants": [],
                "hand": [self._pop() for _ in range(8)], "finals": [finals.pop(), finals.pop()],
                "played": [], "gone": 0, "map": which[s] if o["maps"] == "each" else 0, "build": [], "full": False,
                "workers": 1, "used": {}, "partners": [], "unis": [], "slots": [], "support": []})
        for s in range(n):
            self.pend.append({"s": s, "k": "start", "n": 4})
            if o["variants"]:
                kinds = rng.sample(ACTIONS, 3)
                self.pend.append({"s": s, "k": "variant", "n": 2, "ids": [f"{a}{rng.randint(1, 2)}" for a in kinds]})

    # ── 알아보기 ──────────────────────────────────────
    def _uni_kinds(self):
        return ["study", "fame", "hand"] + (["sea"] if self.sea else [])

    def icons(self, s):
        p, out = self.p[s], {}
        for id in p["played"]:
            c = CARDS[id]
            for i in ((c["sp"], c["land"]) if c["t"] == "animal" else c["icons"]):
                out[i] = out.get(i, 0) + 1
        for land in p["partners"]:
            out[land] = out.get(land, 0) + 1
        for u in p["unis"]:
            for i in ("sci", "sea"):
                if i in UNIS[u]:
                    out[i] = out.get(i, 0) + UNIS[u][i]
        return out

    def score(self, s):
        return self.p[s]["appeal"] + worth(self.p[s]["cons"])

    def strength(self, s, a):
        return self.p[s]["order"].index(a) + 1

    def free_workers(self, s):
        return self.p[s]["workers"] - sum(self.p[s]["used"].values())

    def covered(self, s):
        return {c for b in self.p[s]["build"] for c in b["cells"]}

    def limit(self, s):
        return 5 if "hand" in self.p[s]["unis"] else 3

    def animal_cost(self, s, card):
        p = self.p[s]
        cost = card["cost"] - 3 * (card["land"] in p["partners"])
        if "animals1" in p["variants"] and bulk(card) >= 4:
            cost -= 3
        return max(0, cost)

    def build_cost(self, s, kind):
        size = KINDS[kind]["size"]
        return 2 * size - (3 if size >= 4 and "build1" in self.p[s]["variants"] else 0)

    def needs(self, s, card):
        """모자란 조건의 이름. 다 갖췄으면 None. 물과 바위는 우리를 고를 때 본다."""
        p, have = self.p[s], self.icons(s)
        for k, n in card["need"].items():
            if k in ("water", "rock"):
                continue
            if k == "up":
                if ("animals" if card["t"] == "animal" else "sponsors") not in p["up"]:
                    return "강화한 행동 카드가 있어야 해요."
            elif k == "partner":
                if card["land"] not in p["partners"]:
                    return "그 대륙의 협력 동물원이 있어야 해요."
            elif k == "rep":
                if p["rep"] < n:
                    return f"평판이 {n} 이상이어야 해요."
            elif have.get(k, 0) < n:
                return "필요한 표시가 모자라요."
        return None

    def houses(self, s, card):
        """이 동물이 들어갈 수 있는 건물 번호들."""
        p, out = self.p[s], []
        touch = TOUCH[p["map"]]
        for i, b in enumerate(p["build"]):
            k = KINDS[b["k"]]
            if k.get("hold"):
                if k["sp"] == card["sp"] and sum(CARDS[c]["unit"] for c in b["in"]) + card["unit"] <= k["hold"]:
                    out.append(i)
            elif b["k"][0] == "e" and card["size"] and not b["in"] and k["size"] >= card["size"]:
                w, r = touch[tuple(b["cells"])]
                if w >= card["need"].get("water", 0) and r >= card["need"].get("rock", 0):
                    out.append(i)
        return out

    def spots(self, s, kind, near=None):
        """이 건물을 놓을 수 있는 자리들."""
        p = self.p[s]
        full, up = self.covered(s), "build" in p["up"]
        kiosks = [b["cells"][0] for b in p["build"] if b["k"] == "kiosk"] if kind == "kiosk" else ()
        out = []
        for cells in PLACES[p["map"]][KINDS[kind]["shape"]]:
            if any(c in full for c in cells):
                continue
            if full:
                if not any(n in full for c in cells for n in NEAR[c]):
                    continue
            elif not any(c in EDGE for c in cells):
                continue
            if not up and any(terrain(p["map"], c) in "BW" for c in cells):
                continue
            if any(self._far(cells[0], k) < 3 for k in kiosks):
                continue
            if near:
                w, r = TOUCH[p["map"]][cells]
                if w < near.get("water", 0) or r < near.get("rock", 0):
                    continue
            out.append(cells)
        return out

    @staticmethod
    def _far(a, b):
        (q1, r1), (q2, r2) = _axial(a), _axial(b)
        return (abs(q1 - q2) + abs(r1 - r2) + abs(q1 + r1 - q2 - r2)) // 2

    def kinds(self, s):
        """지금 지을 수 있는 종류. 특별관은 하나씩만."""
        have = {b["k"] for b in self.p[s]["build"]}
        return [k for k, v in KINDS.items() if k[:3] != "fun" and not (v.get("sea") and not self.sea)
                and not (v.get("up") and "build" not in self.p[s]["up"]) and not (v.get("hold") and k in have)]

    def level_ok(self, s, project, level, animal=None):
        """사업의 단계 조건을 채웠는지."""
        c, p = CARDS[project["id"]], self.p[s]
        n, kind = c["levels"][level][0], c["kind"]
        if kind == "release":
            a = CARDS.get(animal) if isinstance(animal, str) else None
            return bool(a and animal in p["played"] and a["t"] == "animal" and a["sp"] == c["icon"] and bulk(a) >= n)
        return self.tally(s, c) >= n

    def tally(self, s, c):
        p, have, kind = self.p[s], self.icons(s), c["kind"]
        if kind == "icon":
            return have.get(c["icon"], 0)
        if kind == "species":
            return sum(have.get(i, 0) > 0 for i in SPECIES)
        if kind == "lands":
            return sum(have.get(i, 0) > 0 for i in LANDS)
        if kind == "breed":
            return int(c["land"] in p["partners"] and have.get(c["icon"], 0) > 0)
        sizes = [bulk(CARDS[i]) for i in p["played"] if CARDS[i]["t"] == "animal"]
        if kind == "big":
            return sum(z >= 4 for z in sizes)
        if kind == "small":
            return sum(z <= 2 for z in sizes)
        return max([z for i, z in ((i, bulk(CARDS[i])) for i in p["played"] if CARDS[i]["t"] == "animal")
                    if CARDS[i]["sp"] == c["icon"]], default=0)

    # ── 얻기 ──────────────────────────────────────────
    def _note(self, k, s=None, **more):
        e = {"k": k, **({} if s is None else {"s": s}), **more}
        self.ev.append(e)
        if k in ("move", "build", "play", "partner", "uni", "support", "donate", "break", "token", "last", "up", "tile"):
            self.log = self.log[-39:] + [e]

    def _pop(self):
        if not self.deck and self.discard:
            self.deck, self.discard = self.discard, []
            self.rng.shuffle(self.deck)
        return self.deck.pop() if self.deck else None

    def _refill(self):
        waves = 0
        while len(self.display) < 6:
            c = self._pop()
            if c is None:
                return
            self.display.append(c)
            # 물결 표시: 맨 앞 카드가 떠내려간다
            if CARDS[c].get("wave") and len(self.display) > 1 and waves < 3 and self.phase != "start":
                waves += 1
                self.discard.append(self.display.pop(0))
                self._note("wave")

    def _ask(self, s, k, **more):
        self.pend.append({"s": s, "k": k, **more})

    def gain(self, s, what, n=1):
        p = self.p[s]
        if what == "money":
            p["money"] += n
        elif what == "x":
            n = min(n, MAX_X - p["x"])
            p["x"] += n
        elif what == "appeal":
            p["appeal"] += n
        elif what == "cons":
            before = p["cons"]
            p["cons"] += n
            for at in (2, 5, 8, 10):
                if before < at <= p["cons"]:
                    self._reward(s, at)
        elif what == "rep":
            for _ in range(n):
                self._rep(s)
        elif what == "draw":
            got = [c for c in (self._pop() for _ in range(n)) if c]
            p["hand"] += got
            n = len(got)
        elif what == "worker":
            n = min(n, MAX_WORKERS - p["workers"])
            p["workers"] += n
        elif what == "up":
            if len(p["up"]) < 5:
                self._ask(s, "up")
            return
        elif what == "snap":
            for _ in range(n):
                self._ask(s, "snap")
            return
        elif what == "scout":
            got = [c for c in (self._pop() for _ in range(n)) if c]
            if got:
                self._ask(s, "scout", ids=got)
            return
        elif what in ("sell", "pouch"):
            if p["hand"]:
                self._ask(s, what, n=n)
            return
        elif what == "goal":
            pool = [f for f in FINALS if (self.sea or not FINALS[f].get("sea")) and not any(f in q["finals"] for q in self.p)]
            if pool:
                p["finals"].append(self.rng.choice(pool))
                self._ask(s, "final")
            return
        elif what == "build":
            if self.spots(s, n):
                self._ask(s, "build", kind=n)
            return
        elif what == "partner":
            if [x for x in self.partners if x not in p["partners"]] and len(p["partners"]) < 4:
                self._ask(s, "partner")
            return
        elif what == "uni":
            if [x for x in self.unis if x not in p["unis"]]:
                self._ask(s, "uni")
            return
        elif what == "rob":
            rich = [q for q in range(self.players) if q != s and self.p[q]["appeal"] >= 5 and self.p[q]["money"] > 0]
            if rich:
                v = max(rich, key=lambda q: (self.p[q]["appeal"], self.p[q]["money"]))
                n = min(n, self.p[v]["money"])
                self.p[v]["money"] -= n
                p["money"] += n
                self._note("rob", s, v=v, n=n)
            return
        elif what == "boost" or what == "again":
            if self.cur:
                self.cur["after"].append(what)
            return
        if n:
            self._note("gain", s, r=what, n=n)

    def _rep(self, s):
        p = self.p[s]
        if p["rep"] >= 15:
            p["appeal"] += 1
            return
        if p["rep"] >= 9 and "cards" not in p["up"]:
            return
        p["rep"] += 1
        gift = {5: "up", 8: "worker", 11: "cons", 12: "x", 13: "snap", 14: "cons", 15: "x"}.get(p["rep"])
        if gift:
            self.gain(s, gift)

    def _reward(self, s, at):
        if at == 2:
            self._ask(s, "up", worker=1)
        elif at in (5, 8):
            self._ask(s, "tile", at=at)
        elif not self.first10:
            self.first10 = True
            for q in range(self.players):
                if len(self.p[q]["finals"]) > 1:
                    self._ask(q, "final")

    def effects(self, s, eff):
        for k, n in eff.items():
            if k == "per":
                n = min(n["max"], self.icons(s).get(n["icon"], 0)) * n["n"]
                if n:
                    self.gain(s, eff["per"]["gain"], n)
            else:
                self.gain(s, k, n)

    def _triggers(self, s, icons):
        for q in range(self.players):
            for id in self.p[q]["played"]:
                on = CARDS[id].get("on")
                if on and (on["who"] == "all" or q == s):
                    n = icons.count(on["icon"])
                    if n:
                        self.gain(q, on["gain"], n * on["n"])

    # ── 행동 ──────────────────────────────────────────
    def act(self, seat, action):
        if self.over:
            raise Illegal("이미 끝난 판이에요.")
        kind = action.get("type")
        self.ev = []
        if kind == "choose":
            mine = next((i for i, e in enumerate(self.pend) if e["s"] == seat), None)
            if mine is None:
                raise Illegal("지금은 고를 것이 없어요.")
            e = self.pend.pop(mine)
            rest, self.pend = self.pend, []
            self._choose(seat, e, action)
            # 고른 결과로 새로 생긴 선택을 먼저 처리한다
            self.pend += rest
        elif self.pend:
            raise Illegal("먼저 고를 것이 남아 있어요." if any(e["s"] == seat for e in self.pend) else "다른 사람이 고르는 중이에요.")
        elif seat != self.turn:
            raise Illegal("아직 차례가 아니에요.")
        elif kind == "token":
            self._token(seat, action)
        elif kind == "done":
            if not self.cur:
                raise Illegal("먼저 행동을 골라 주세요.")
            self.cur["end"] = True
        elif kind in ACTIONS:
            self._step(seat, kind, action)
        else:
            raise Illegal("알 수 없는 행동이에요.")
        self._settle()
        self.n += 1

    def _token(self, s, action):
        p, a = self.p[s], action.get("a")
        if self.cur:
            raise Illegal("하던 행동을 먼저 마쳐 주세요.")
        if a not in ACTIONS:
            raise Illegal("행동 카드를 골라 주세요.")
        if p["x"] >= MAX_X:
            raise Illegal("힘 토큰은 다섯 개까지예요.")
        p["order"].remove(a)
        p["order"].insert(0, a)
        self._note("token", s, a=a)
        self.gain(s, "x")
        self.acted = True

    def _step(self, s, a, action):
        p = self.p[s]
        up = a in p["up"]
        if self.cur is None:
            x = action.get("x", 0)
            if type(x) is not int or not 0 <= x <= p["x"]:
                raise Illegal("힘 토큰이 모자라요.")
            power = self.strength(s, a) + x
            p["x"] -= x
            left = ANIMALS[up][min(power, 5) - 1] if a == "animals" else power
            if a == "sponsors":
                left += up + ("sponsors2" in p["variants"])
            self.cur = {"a": a, "power": power, "left": left, "did": [], "after": [], "end": False}
            self._note("move", s, a=a, power=power, x=x)
            if a == "animals" and up and power >= 5:
                self.gain(s, "rep")
        elif self.cur["a"] != a:
            raise Illegal("하던 행동을 먼저 마쳐 주세요.")
        getattr(self, "_do_" + a)(s, action, self.cur, up)

    def _pay(self, s, n):
        if self.p[s]["money"] < n:
            raise Illegal(f"돈이 모자라요. {n}이 필요해요.")
        self.p[s]["money"] -= n

    def _advance_break(self, s, n):
        top = BREAK[self.players]
        if self.brk < top:
            self.brk = min(top, self.brk + n)
            if self.brk == top:
                self.gain(s, "x")

    def _place(self, s, kind, cells, near=None):
        p = self.p[s]
        if not isinstance(cells, list) or not all(type(c) is int for c in cells):
            raise Illegal("지을 자리를 골라 주세요.")
        spot = tuple(sorted(cells))
        if spot not in PLACE_SET[p["map"]][KINDS[kind]["shape"]] or spot not in self.spots(s, kind, near):
            raise Illegal("거기에는 지을 수 없어요.")
        p["build"].append({"k": kind, "cells": list(spot), "in": []})
        self._note("build", s, kind=kind, cells=list(spot))
        for c in spot:
            mark = terrain(p["map"], c)
            if mark in "mxrcaW":
                self.gain(s, *{"m": ("money", 5), "x": ("x", 1), "r": ("rep", 1), "c": ("draw", 1), "a": ("appeal", 2), "W": ("cons", 1)}[mark])
        if kind == "pavilion":
            self.gain(s, "appeal", 1)
        if "build2" in p["variants"] and any(TOUCH[p["map"]][spot]):
            self.gain(s, "money", 2)
        if not p["full"] and len(self.covered(s)) == GROUND[p["map"]]:
            p["full"] = True
            self.gain(s, "appeal", 7)

    def _do_build(self, s, action, cur, up):
        kind = action.get("kind")
        if not isinstance(kind, str) or kind not in self.kinds(s):
            raise Illegal("지금은 지을 수 없는 건물이에요.")
        if kind in cur["did"]:
            raise Illegal("같은 건물은 한 번에 하나만 지어요.")
        size = KINDS[kind]["size"]
        if size > cur["left"]:
            raise Illegal(f"힘이 {size} 이상이어야 해요.")
        self._pay(s, self.build_cost(s, kind))
        self._place(s, kind, action.get("cells"))
        cur["did"].append(kind)
        cur["left"] -= size
        cur["end"] = not up or cur["left"] < 1

    def _do_cards(self, s, action, cur, up):
        p, power = self.p[s], min(cur["power"], 5)
        self._advance_break(s, 2)
        if "cards1" in p["variants"]:
            self.gain(s, "money", 3)
        snap, pick = action.get("snap"), action.get("pick") or []
        if snap is not None:
            if power < (3 if up else 5) - (0 if "cards2" not in p["variants"] else 1 if up else 2):
                raise Illegal("골라 갖기에는 힘이 모자라요.")
            self._take(s, snap)
        else:
            draw, drop = DRAW[up][power - 1]
            if not isinstance(pick, list) or len(pick) > draw or (pick and not up):
                raise Illegal("그만큼은 가져올 수 없어요.")
            near = self.display[:reach(p["rep"])]
            if any(c not in near for c in pick):
                raise Illegal("평판이 닿는 카드만 가져올 수 있어요.")
            for c in pick:
                self._take(s, c)
            if draw > len(pick):
                self.gain(s, "draw", draw - len(pick))
            if drop and p["hand"]:
                self._ask(s, "drop", n=drop)
        cur["end"] = True

    def _take(self, s, c):
        if not isinstance(c, str) or c not in self.display:
            raise Illegal("진열대에 있는 카드를 골라 주세요.")
        self.display.remove(c)
        self.p[s]["hand"].append(c)
        self._note("take", s, card=c)

    def _from(self, s, id, up):
        """손이나 진열대에서 카드를 꺼내고, 진열대라면 칸 번호만큼 돈을 낸다."""
        p = self.p[s]
        if isinstance(id, str) and id in p["hand"]:
            p["hand"].remove(id)
            return CARDS[id]
        if isinstance(id, str) and up and id in self.display[:reach(p["rep"])]:
            self._pay(s, self.display.index(id) + 1)
            self.display.remove(id)
            return CARDS[id]
        raise Illegal("낼 수 있는 카드를 골라 주세요.")

    def _do_animals(self, s, action, cur, up):
        p = self.p[s]
        if cur["left"] < 1:
            raise Illegal("힘이 2 이상이어야 동물을 들일 수 있어요.")
        card = self._from(s, action.get("card"), up)
        if card["t"] != "animal":
            raise Illegal("동물 카드를 골라 주세요.")
        lack = self.needs(s, card)
        if lack:
            raise Illegal(lack)
        house = action.get("house")
        if type(house) is not int or house not in self.houses(s, card):
            raise Illegal("알맞은 빈 우리가 없어요.")
        self._pay(s, self.animal_cost(s, card))
        p["build"][house]["in"].append(card["id"])
        self._triggers(s, [card["sp"], card["land"], "all"])
        p["played"].append(card["id"])
        cur["did"].append(card["id"])
        cur["left"] -= 1
        cur["end"] = cur["left"] < 1
        self._note("play", s, card=card["id"], house=house)
        bonus = 1 if "animals2" in p["variants"] and bulk(card) <= 2 else 0
        self.gain(s, "appeal", card["appeal"] + bonus)
        for k in ("cons", "rep"):
            if card[k]:
                self.gain(s, k, card[k])
        self.effects(s, card["do"])

    def _do_sponsors(self, s, action, cur, up):
        p = self.p[s]
        if action.get("money"):
            if cur["did"]:
                raise Illegal("이미 후원 카드를 냈어요.")
            self.gain(s, "money", cur["power"] * (2 if up else 1) + 3 * ("sponsors1" in p["variants"]))
            self._advance_break(s, cur["power"])
            cur["end"] = True
            return
        card = self._from(s, action.get("card"), up)
        if card["t"] != "sponsor":
            raise Illegal("후원 카드를 골라 주세요.")
        lack = self.needs(s, card)
        if lack:
            raise Illegal(lack)
        if card["level"] > cur["left"]:
            raise Illegal(f"힘이 {card['level']} 이상이어야 해요.")
        self._note("play", s, card=card["id"])
        if card.get("building"):
            self._place(s, card["building"], action.get("cells"), card["need"])
        self._triggers(s, card["icons"])
        p["played"].append(card["id"])
        self.effects(s, card["do"])
        cur["did"].append(card["id"])
        cur["left"] -= card["level"]
        cur["end"] = not up or cur["left"] < 3

    def _do_assoc(self, s, action, cur, up):
        p, task = self.p[s], action.get("task")
        if task == "donate":
            if not up or not cur["did"] or "donate" in cur["did"]:
                raise Illegal("기부는 강화한 협회 행동에서 일을 하나 한 뒤에 할 수 있어요.")
            self._pay(s, DONATE[self.donated])
            self.donated = min(self.donated + 1, len(DONATE) - 1)
            cur["did"].append("donate")
            self._note("donate", s)
            self.gain(s, "cons", 1)
            cur["end"] = cur["left"] < 2
            return
        if not isinstance(task, str) or task not in TASKS:
            raise Illegal("협회에서 할 일을 골라 주세요.")
        if task in cur["did"]:
            raise Illegal("같은 일은 한 번에 하나만 해요.")
        cost = self.task_cost(s, task)
        if cost > cur["left"]:
            raise Illegal(f"힘이 {cost} 이상이어야 해요.")
        used = p["used"].get(task, 0)
        send = {0: 1, 1: 2}.get(used)
        if send is None:
            raise Illegal("이 일은 휴식이 지나야 다시 할 수 있어요.")
        if send > self.free_workers(s):
            raise Illegal(f"쉬고 있는 직원이 {send}명 필요해요.")
        p["used"][task] = used + send
        if task == "rep":
            self.gain(s, "rep", 3 if "assoc1" in p["variants"] else 2)
        elif task == "partner":
            self._partner(s, action.get("land"), up)
        elif task == "uni":
            self._uni(s, action.get("uni"))
        else:
            self._support(s, action, up)
        cur["did"].append(task)
        cur["left"] -= cost
        cur["end"] = not up or (cur["left"] < 2 and p["money"] < DONATE[self.donated])

    def task_cost(self, s, task):
        return TASKS[task] - (task in ("partner", "uni") and "assoc2" in self.p[s]["variants"])

    def _partner(self, s, land, up=True):
        p = self.p[s]
        if land not in self.partners or land in p["partners"]:
            raise Illegal("데려올 수 있는 협력 동물원을 골라 주세요.")
        if len(p["partners"]) >= (4 if up else 2):
            raise Illegal("협력 동물원은 네 곳까지예요." if up else "세 번째 협력 동물원부터는 협회 행동을 강화해야 해요.")
        self.partners.remove(land)
        p["partners"].append(land)
        self._note("partner", s, land=land)
        self._triggers(s, [land])
        if len(p["partners"]) == 2:
            self.gain(s, "up")

    def _uni(self, s, uni):
        p = self.p[s]
        if uni not in self.unis or uni in p["unis"]:
            raise Illegal("데려올 수 있는 대학을 골라 주세요.")
        self.unis.remove(uni)
        p["unis"].append(uni)
        self._note("uni", s, uni=uni)
        self._triggers(s, ["sci"] * UNIS[uni].get("sci", 0) + ["sea"] * UNIS[uni].get("sea", 0))
        if UNIS[uni].get("rep"):
            self.gain(s, "rep", UNIS[uni]["rep"])
        if len(p["unis"]) == 2:
            self.gain(s, "up")

    def _support(self, s, action, up):
        p, id, level, slot = self.p[s], action.get("card"), action.get("level"), action.get("slot")
        table = next((q for q in self.base + self.projects if q["id"] == id), None)
        if table is None:
            card = self._from(s, id, up)
            if card["t"] != "project":
                raise Illegal("보전 사업 카드를 골라 주세요.")
            table = {"id": id, "by": [None, None, None]}
            self.projects.insert(0, table)
            if len(self.projects) > self.players:
                self.discard.append(self.projects.pop()["id"])
        if type(level) is not int or not 0 <= level < 3 or table["by"][level] is not None:
            raise Illegal("비어 있는 단계를 골라 주세요.")
        if s in table["by"]:
            raise Illegal("이미 후원한 사업이에요.")
        if type(slot) is not int or not 0 <= slot < len(SLOTS) or slot in p["slots"]:
            raise Illegal("왼쪽 표식 가운데 하나를 골라 주세요.")
        if not self.level_ok(s, table, level, action.get("animal")):
            raise Illegal("아직 이 단계의 조건을 채우지 못했어요.")
        card = CARDS[id]
        if card["kind"] == "release":
            gone = CARDS[action["animal"]]
            p["played"].remove(gone["id"])
            p["gone"] += 1
            for b in p["build"]:
                if gone["id"] in b["in"]:
                    b["in"].remove(gone["id"])
            p["appeal"] = max(0, p["appeal"] - gone["appeal"])
            self.discard.append(gone["id"])
            self._note("release", s, card=gone["id"])
        table["by"][level] = s
        p["slots"].append(slot)
        p["support"].append(id)
        _, cons, rep = card["levels"][level]
        self._note("support", s, card=id, n=cons)
        self.gain(s, "cons", cons)
        if rep:
            self.gain(s, "rep", rep)
        self.effects(s, SLOTS[slot]["do"])

    # ── 고르기 ────────────────────────────────────────
    def _pick(self, ids, pool, n, exact=True):
        if not isinstance(ids, list) or len(set(map(str, ids))) != len(ids) or any(i not in pool for i in ids):
            raise Illegal("카드를 다시 골라 주세요.")
        if len(ids) != n if exact else len(ids) > n:
            raise Illegal(f"{n}장을 골라 주세요." if exact else f"{n}장까지 고를 수 있어요.")
        return ids

    def _choose(self, s, e, action):
        p, k, ids = self.p[s], e["k"], action.get("ids")
        if k in ("start", "drop", "limit"):
            n = e["n"] if k != "limit" else len(p["hand"]) - self.limit(s)
            for c in self._pick(ids, p["hand"], min(max(n, 0), len(p["hand"]))):
                p["hand"].remove(c)
                self.discard.append(c)
        elif k == "variant":
            p["variants"] = list(self._pick(ids, e["ids"], 2))
        elif k == "scout":
            keep = self._pick(ids, e["ids"], 1)[0]
            p["hand"].append(keep)
            self.discard += [c for c in e["ids"] if c != keep]
            self._note("gain", s, r="draw", n=1)
        elif k == "sell":
            for c in self._pick(ids, p["hand"], e["n"], False):
                p["hand"].remove(c)
                self.discard.append(c)
            if ids:
                self.gain(s, "money", 4 * len(ids))
        elif k == "pouch":
            for c in self._pick(ids, p["hand"], e["n"], False):
                p["hand"].remove(c)  # 주머니에 든 카드는 돌아오지 않는다
            if ids:
                self.gain(s, "appeal", 2 * len(ids))
        elif k == "snap":
            self._take(s, self._pick(ids, self.display, 1)[0])
        elif k == "final":
            p["finals"].remove(self._pick(ids, p["finals"], 1)[0])
        elif k == "up":
            a = action.get("a")
            if a == "worker" and e.get("worker") and p["workers"] < MAX_WORKERS:
                self.gain(s, "worker")
            elif a in ACTIONS and a not in p["up"]:
                p["up"].append(a)
                self._note("up", s, a=a)
            elif len(p["up"]) < 5:
                raise Illegal("강화할 행동 카드를 골라 주세요.")
        elif k == "tile":
            t = action.get("tile")
            if t == "money":
                self.gain(s, "money", 5)
            elif t in self.tiles[e["at"]]:
                self.tiles[e["at"]].remove(t)
                self._note("tile", s, tile=t)
                self.effects(s, TILES[t]["do"])
            else:
                raise Illegal("보상을 골라 주세요.")
        elif k == "build":
            if not action.get("skip"):
                self._place(s, e["kind"], action.get("cells"))
        elif k == "partner":
            if not action.get("skip"):
                self._partner(s, action.get("land"))
        elif k == "uni":
            if not action.get("skip"):
                self._uni(s, action.get("uni"))
        elif k == "boost":
            a = action.get("a")
            if a not in ACTIONS:
                raise Illegal("행동 카드를 골라 주세요.")
            p["order"].remove(a)
            p["order"].append(a)
            self._note("boost", s, a=a)

    def _drop_dead(self):
        """그사이에 고를 것이 없어진 선택을 지운다."""
        keep = []
        for e in self.pend:
            p, k = self.p[e["s"]], e["k"]
            if (k == "build" and not self.spots(e["s"], e["kind"])
                    or k == "partner" and (len(p["partners"]) >= 4 or not [x for x in self.partners if x not in p["partners"]])
                    or k == "uni" and not [x for x in self.unis if x not in p["unis"]]
                    or k == "snap" and not self.display
                    or k == "final" and len(p["finals"]) < 2
                    or k in ("sell", "pouch", "drop") and not p["hand"]
                    or k == "limit" and len(p["hand"]) <= self.limit(e["s"])
                    or k == "up" and len(p["up"]) == 5 and not (e.get("worker") and p["workers"] < MAX_WORKERS)):
                continue
            keep.append(e)
        self.pend = keep

    # ── 차례 흐름 ─────────────────────────────────────
    def _settle(self):
        while True:
            self._drop_dead()
            if self.pend or self.over:
                return
            if self.phase == "start":
                self._refill()
                self.phase = "play"
                return
            if self.phase == "break":
                self._finish_break()
                continue
            s = self.turn
            if self.cur:
                if not self.cur["end"]:
                    return
                p, a = self.p[s], self.cur["a"]
                p["order"].remove(a)
                p["order"].insert(0, a)
                for k in self.cur["after"]:
                    if k == "again":
                        self.extra += 1
                    else:
                        self._ask(s, "boost")
                self.cur, self.acted = None, True
                continue
            if not self.acted:
                return
            if self.extra:
                self.extra -= 1
                self.acted = False
                self._note("again", s)
                return
            # 차례 끝
            self.acted = False
            self._refill()
            self.rounds += 1
            if self.last is not None:
                self.last -= 1
                if self.last <= 0:
                    self._finish()
                    return
            elif self.score(s) >= self.goal:
                self.last = self.players - 1
                self._note("last", s)
            self.turn = (s + 1) % self.players
            if self.brk >= BREAK[self.players]:
                self.phase = "break"
                for q in range(self.players):
                    if len(self.p[q]["hand"]) > self.limit(q):
                        self._ask(q, "limit")
                continue
            return

    def _finish_break(self):
        self.phase, self.brk = "play", 0
        self._note("break")
        self.partners = [x for x in LANDS if not all(x in p["partners"] for p in self.p)]
        self.unis = [x for x in self._uni_kinds() if not all(x in p["unis"] for p in self.p)]
        self.discard += self.display[:2]
        self.display = self.display[2:]
        self._refill()
        for i in range(self.players):
            s = (self.turn + i) % self.players
            p = self.p[s]
            p["used"] = {}
            self.gain(s, "money", income(p["appeal"]) + self.kiosks(s))
            for id in p["played"]:
                if CARDS[id].get("income"):
                    self.effects(s, CARDS[id]["income"])
            for slot in p["slots"]:
                if SLOTS[slot].get("every"):
                    self.effects(s, SLOTS[slot]["do"])
        if self.last is None and any(self.score(s) >= self.goal for s in range(self.players)):
            self.last = self.players
            self._note("last")

    def kiosks(self, s):
        """매점 수입: 맞닿은 볼거리, 쉼터, 동물이 사는 건물마다 1."""
        p, total = self.p[s], 0
        for k in p["build"]:
            if k["k"] == "kiosk":
                near = set(NEAR[k["cells"][0]])
                total += sum(1 for b in p["build"] if b is not k and near & set(b["cells"])
                             and (b["in"] or KINDS[b["k"]].get("hold") or b["k"][:3] in ("fun", "pav", "kio")))
        return total

    # ── 마지막 계산 ───────────────────────────────────
    def measure(self, s, id):
        p, have = self.p[s], self.icons(s)
        animals = [CARDS[c] for c in p["played"] if CARDS[c]["t"] == "animal"]
        return {
            "big": lambda: sum(bulk(a) >= 4 for a in animals), "small": lambda: sum(bulk(a) <= 2 for a in animals),
            "sci": lambda: have.get("sci", 0), "sea": lambda: have.get("sea", 0),
            "species": lambda: sum(have.get(i, 0) > 0 for i in SPECIES),
            "built": lambda: len(self.covered(s)), "empty": lambda: GROUND[p["map"]] - len(self.covered(s)),
            "support": lambda: len(p["support"]), "sponsors": lambda: sum(CARDS[c]["t"] == "sponsor" for c in p["played"]),
            "water": lambda: sum("water" in a["need"] or "rock" in a["need"] for a in animals),
            "rep": lambda: p["rep"], "land": lambda: max(have.get(i, 0) for i in LANDS),
            "partners": lambda: len(p["partners"]) + len(p["unis"]),
        }[id]()

    def final_points(self, s, id):
        n = self.measure(s, id)
        return sum(n >= t for t in FINALS[id]["at"])

    def end_points(self, s, kind):
        if kind == "cons_sci":
            return min(3, self.measure(s, "sci") // 3)
        if kind == "cons_sea":
            return min(3, self.measure(s, "sea") // 2)
        if kind == "cons_forest":
            return min(3, self.measure(s, "support") // 2)
        if kind == "cons_land":
            return max(0, len(self.p[s]["partners"]) - 1)
        if kind == "big":
            return min(3, self.measure(s, "big") // 2)
        return min(3, self.measure(s, "empty") // 6)

    def _finish(self):
        self.result = []
        for s in range(self.players):
            p = self.p[s]
            before = self.score(s)
            rows = [{"id": f, "n": self.measure(s, f), "cons": self.final_points(s, f)} for f in p["finals"]]
            rows += [{"id": c, "cons": self.end_points(s, CARDS[c]["end"])} for c in p["played"] if CARDS[c].get("end")]
            p["cons"] += sum(r["cons"] for r in rows)
            self.result.append({"before": before, "rows": rows, "score": self.score(s)})
        best = max((self.result[s]["score"], len(self.p[s]["support"])) for s in range(self.players))
        self.winners = [s for s in range(self.players) if (self.result[s]["score"], len(self.p[s]["support"])) == best]
        self.over = True
        self._note("end")

    # ── 화면과 NPC ────────────────────────────────────
    def waiting(self):
        if self.over:
            return []
        return sorted({e["s"] for e in self.pend}) or [self.turn]

    def view(self, seat):
        players = []
        for s, p in enumerate(self.p):
            q = {k: p[k] for k in ("money", "x", "rep", "appeal", "cons", "order", "up", "variants", "played", "map", "build",
                                   "workers", "used", "partners", "unis", "slots", "support")}
            q.update(hand=len(p["hand"]), finals=len(p["finals"]), score=self.score(s), income=income(p["appeal"]) + self.kiosks(s), icons=self.icons(s))
            players.append(q)
        me = None
        if seat is not None:
            p = self.p[seat]
            mine = next((e for e in self.pend if e["s"] == seat), None)
            me = {"hand": p["hand"], "finals": [{"id": f, "n": self.measure(seat, f), "cons": self.final_points(seat, f)} for f in p["finals"]],
                  "ask": mine, "limit": self.limit(seat),
                  "lack": {c: self.needs(seat, CARDS[c]) for c in p["hand"] + self.display if CARDS[c]["t"] != "project"},
                  "house": {c: self.houses(seat, CARDS[c]) for c in p["hand"] + self.display if CARDS[c]["t"] == "animal"},
                  "tally": {c: self.tally(seat, CARDS[c]) for c in [b["id"] for b in self.base + self.projects] + p["hand"] + self.display
                            if CARDS[c]["t"] == "project"}}
        return {"n": self.n, "turn": self.turn, "wait": self.waiting(), "phase": self.phase, "players": players, "me": me,
                "display": self.display, "deck": len(self.deck), "base": self.base, "projects": self.projects,
                "tiles": {str(k): v for k, v in self.tiles.items()}, "partners": self.partners, "unis": self.unis,
                "donate": DONATE[self.donated], "brk": self.brk, "brkmax": BREAK[self.players], "goal": self.goal, "sea": self.sea,
                "cur": self.cur and {k: self.cur[k] for k in ("a", "power", "left", "did")}, "last": self.last,
                "ev": self.ev, "log": self.log, "result": getattr(self, "result", None), "over": self.over}

    def bot(self, seat, level, rng, waited):
        from . import _arknova_bot
        return _arknova_bot.choose(self, seat, level, rng)

    def bot_delay(self):
        big = any(e["k"] in ("break", "play", "support", "release") for e in self.ev)
        return 3.2 if big else 2.2
