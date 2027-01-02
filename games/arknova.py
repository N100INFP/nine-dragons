"""온누리 동물원 규칙. 네트워크와 무관한 순수 게임 로직.

다섯 행동 카드의 힘을 키워 우리를 짓고, 동물을 들이고, 보전 사업을 후원한다.
진행 규칙과 수치는 아크노바(확장: 바다 세계)를 따르고 이름, 그림, 글은 이 게임을 위해 새로 지었다.
카드와 지도는 화면과 함께 쓰는 static/games/arknova/data.json에 있다.

효과는 ["draw", 2]처럼 [이름, 값...] 꼴의 목록이고 Game._do가 실행한다. 사람이 골라야 하는
일은 self.pend에 {"s": 자리, "k": 종류, ...}로 쌓이며 "choose"로 답한다.
"""
import json
from pathlib import Path

from .base import BaseGame, Illegal

DATA = json.loads((Path(__file__).parent.parent / "static/games/arknova/data.json").read_text("utf-8"))
CARDS = {c["id"]: c for k in ("animals", "sponsors", "projects") for c in DATA[k]}
# 바다 세계에서 값이 달라지는 카드
CARDS_SEA = {**CARDS, "s250": {**CARDS["s250"], "icons": ["rept", "sea", "water", "water"], "water": 2},
             "p131": {**CARDS["p131"], "levels": CARDS["p131"]["alt"]}}
FINALS = {f["id"]: f for f in DATA["finals"]}
TILES = {t["id"]: t for t in DATA["tiles"]}
VARIANTS = {v["id"]: v for v in DATA["variants"]}
KINDS, MAPS = DATA["kinds"], DATA["maps"]

ACTIONS = ("build", "cards", "animals", "sponsors", "assoc")
SPECIES = ("pred", "herb", "prim", "rept", "bird", "bear", "farm", "sea")
LANDS = ("africa", "asia", "europe", "america", "australia")
UNIS = {"study": {"sci": 2}, "fame": {"sci": 1, "rep": 2}, "hand": {"rep": 1}, "kind": {"sci": 1}}
DONATE = {2: (2, 5, 7, 10, 12), 3: (2, 5, 5, 7, 7, 10, 10, 12), 4: (2, 5, 5, 7, 7, 10, 10, 12)}
BREAK = {2: 9, 3: 12, 4: 15}
MAX_X = 5
MAX_WORKERS = 4
MAX_APPEAL = 113
# 힘 1~5에서 (뽑는 수, 버리는 수)
DRAW = (((1, 1), (1, 0), (2, 1), (2, 0), (3, 1)), ((1, 0), (2, 1), (2, 0), (3, 1), (4, 1)))
ANIMALS = ((0, 1, 1, 1, 2), (1, 1, 2, 2, 2))
TASKS = {"rep": 2, "partner": 3, "uni": 4, "project": 5}


# ── 지도: 아홉 열(6칸과 7칸이 번갈아)의 육각형 58칸 ────────────────────
CELLS = [(x, y) for x in range(9) for y in range(13) if (x + y) % 2]
_AT = {c: i for i, c in enumerate(CELLS)}
AXIAL = [(x, (y - x - 1) // 2) for x, y in CELLS]
_BY_AXIAL = {c: i for i, c in enumerate(AXIAL)}
NEAR = [[_AT[x + a, y + b] for a, b in ((0, 2), (0, -2), (1, 1), (1, -1), (-1, 1), (-1, -1)) if (x + a, y + b) in _AT] for x, y in CELLS]
EDGE = {i for i, n in enumerate(NEAR) if len(n) < 6}


def _all_places(shape):
    found, cells = set(), [tuple(p) for p in shape]
    for _ in range(6):
        cells = [(-r, q + r) for q, r in cells]
        for q0, r0 in AXIAL:
            spot = [_BY_AXIAL.get((q0 + q - cells[0][0], r0 + r - cells[0][1])) for q, r in cells]
            if None not in spot:
                found.add(tuple(sorted(spot)))
    return sorted(found)


PLACES = {name: _all_places(shape) for name, shape in DATA["shapes"].items()}
WILD = [{i for i, ch in enumerate(m["land"]) if ch != "."} for m in MAPS]
GROUND = [set(range(58)) - w for w in WILD]
WATER = [{i for i, ch in enumerate(m["land"]) if ch == "~"} for m in MAPS]
ROCK = [{i for i, ch in enumerate(m["land"]) if ch == "^"} for m in MAPS]
DRY = [{name: [c for c in spots if not w & set(c)] for name, spots in PLACES.items()} for w in WILD]
BONUS = [{int(c): b for c, b in m["bonus"].items()} for m in MAPS]
FLAGS = [set(m["up"]) for m in MAPS]
RULE = {m["id"]: i for i, m in enumerate(MAPS)}
AROUND = {cells: frozenset(n for c in cells for n in NEAR[c]) - set(cells) for spots in PLACES.values() for cells in spots}


def income(appeal):
    """매력에 따라 휴식 때 받는 돈. 관객이 늘수록 천천히 는다."""
    money, left = 5, appeal
    for width, count in ((1, 5), (2, 6), (3, 5), (4, 6), (5, 8), (6, 99)):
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


def band(card):
    """동물 크기: 작은(2 이하), 중간(3), 큰(4 이상)."""
    return "S" if card["size"] <= 2 else "M" if card["size"] == 3 else "L"


class Game(BaseGame):
    title = "온누리 동물원"
    based_on = "아크노바"
    summary = "우리를 짓고 동물을 맞이하며, 자연을 지키는 동물원을 가꿔요."
    category, minutes = "strategy", 120
    min_players = 2
    max_players = 4
    options = [
        {"id": "sea", "label": "확장: 바다 세계 (수족관, 바다 동물, 물결, 표식)", "type": "bool", "default": False},
        {"id": "variants", "label": "확장: 특기 행동 (행동 카드 두 장이 저마다 달라요)", "type": "bool", "default": False},
        {"id": "maps", "label": "지도", "type": "choice", "default": "0", "choices": [
            {"value": "0", "label": "첫나들이 공원"}, {"value": "A", "label": "새내기 공원 (처음일 때)"},
            {"value": "each", "label": "재주 있는 지도 (둘 중 하나)"}]},
        {"id": "goal", "label": "판 길이", "type": "choice", "default": 114, "choices": [
            {"value": 114, "label": "원작 길이"}, {"value": 90, "label": "조금 짧게 (원작에 없음)"}, {"value": 65, "label": "짧게 (원작에 없음)"}]},
    ]

    def setup(self):
        o, rng, n = self.options, self.rng, self.players
        self.sea, self.goal = bool(o["sea"]), o["goal"]
        mine = lambda c: self.sea or not c.get("sea")
        self.deck = [c["id"] for c in CARDS.values() if mine(c) and not c.get("base")]
        rng.shuffle(self.deck)
        self.discard, self.display, self.marks = [], [None] * 6, {}
        base = [c["id"] for c in CARDS.values() if c.get("base") and mine(c)]
        rng.shuffle(base)
        self.base = [{"id": b, "by": [None, None, None]} for b in base[:4 if n == 4 else 3]]
        self.spare = base[len(self.base):]
        # 둘이 하면 사업마다 한 단계를 막아 둔다
        if n == 2:
            for k, b in enumerate(self.base):
                b["by"][k] = -1
        self.projects = []
        tiles = [t for t in TILES if mine(TILES[t]) and not (self.sea and TILES[t].get("land"))]
        rng.shuffle(tiles)
        self.tiles = {5: tiles[:2], 8: tiles[2:4], 16: tiles[4:5] if self.sea else []}
        self.partners, self.kindleft = list(LANDS), list(SPECIES)
        self.unis = self._uni_kinds()
        self.donated = self.brk = 0
        self.turn = self.first = rng.randrange(n)
        self.phase, self.last, self.cur, self.acted = "start", None, None, False
        self.after, self.free, self.allow = [], [], None
        self.cured = self.sold = self.camo = False
        self.first10 = False
        self.pend, self.ev, self.log, self.n, self.rounds = [], [], [], 0, 0
        finals = [f for f in FINALS if mine(FINALS[f])]
        rng.shuffle(finals)
        self.goals = finals
        which = [i for i, m in enumerate(MAPS) if m["id"] not in "0A"]
        rng.shuffle(which)
        self.p = []
        for s in range(n):
            order = [a for a in ACTIONS if a != "animals"]
            rng.shuffle(order)
            self.p.append({
                "money": 25, "x": 0, "rep": 1, "appeal": (s - self.first) % n, "cons": 0, "order": ["animals"] + order, "up": [], "variants": [],
                "hand": [self._pop() for _ in range(8)], "finals": [finals.pop(), finals.pop()], "played": [], "gone": 0, "map": RULE.get(o["maps"], 0),
                "build": [], "full": False, "workers": 1, "used": {}, "partners": [], "unis": [], "slots": [], "support": [], "icons": {},
                "tok": {}, "wild": {}, "cubes": 0, "pouch": 0, "gifts": 0, "waza": None, "venom": [], "tight": {}, "mult": {}})
        for s in range(n):
            if o["maps"] == "each":
                self._ask(s, "map", opts=[MAPS[which.pop()]["id"], MAPS[which.pop()]["id"]])
            elif o["maps"] == "A":
                self._start_map(s)
            self._ask(s, "start", n=4)
        if o["variants"]:
            self._draft()

    def _draft(self):
        """특기 카드: 3장 받아 1장 고르고 왼쪽으로, 2장에서 1장 고르고 왼쪽으로, 받은 1장까지 3장 가운데 2장."""
        pool = list(VARIANTS)
        self.rng.shuffle(pool)
        self.draft = {"hands": [[pool.pop() for _ in range(3)] for _ in range(self.players)], "got": [[] for _ in range(self.players)], "rest": pool}
        for s in range(self.players):
            self._ask(s, "pick", opts=self.draft["hands"][s])

    def _pass_draft(self):
        d, n = self.draft, self.players
        d["hands"] = [d["hands"][(s - 1) % n] for s in range(n)]
        if len(d["hands"][0]) > 1:
            for s in range(n):
                self._ask(s, "pick", opts=d["hands"][s])
            return
        for s in range(n):
            got = d["got"][s] + d["hands"][s]
            while len({VARIANTS[v]["a"] for v in got}) < 2:
                got.append(d["rest"].pop())
            self._ask(s, "variant", n=2, ids=got)
        self.draft = None

    def _start_map(self, s):
        for kind, cells in MAPS[self.p[s]["map"]].get("start", ()):
            self.p[s]["build"].append({"k": kind, "cells": list(cells), "in": []})

    # ── 알아보기 ──────────────────────────────────────
    @property
    def C(self):
        return CARDS_SEA if self.sea else CARDS

    def _uni_kinds(self):
        return ["study", "fame", "hand"] + (["kind"] if self.sea and self.kindleft else [])

    def rule(self, s):
        return MAPS[self.p[s]["map"]]["id"]

    def spot(self, s):
        """지도의 특별한 칸들."""
        return MAPS[self.p[s]["map"]].get("at", ())

    def icons(self, s):
        return self.p[s]["icons"]

    def score(self, s):
        return self.p[s]["appeal"] + worth(self.p[s]["cons"])

    def alt(self, s, a):
        """행동 a의 특기 번호. 없으면 0."""
        return next((int(v[-1]) for v in self.p[s]["variants"] if v[:-1] == a), 0)

    def owner(self, s):
        """지금 쓰는 행동 카드의 주인. 최면이면 남의 카드를 쓴다."""
        now = self.cur or self.allow
        return s if now is None or now.get("own") is None else now["own"]

    def strength(self, s, a):
        q = self.p[self.owner(s)]
        return max(1, q["order"].index(a) + 1 - 2 * q["tight"].get(a, 0))

    def power(self, s, a, x=0):
        q = self.p[self.owner(s)]
        return max(1, q["order"].index(a) + 1 + x - 2 * q["tight"].get(a, 0))

    def limit_of(self, s, a, power):
        """행동에서 쓸 수 있는 양: 건설과 후원과 협회는 힘, 동물은 마릿수."""
        o = self.owner(s)
        up, alt = a in self.p[o]["up"], self.alt(o, a)
        if a == "animals":
            return ANIMALS[up][min(power, 5) - 1]
        return power + (a == "sponsors" and up) + (a == "build" and alt == 3)

    def free_workers(self, s):
        return self.p[s]["workers"] - sum(self.p[s]["used"].values())

    def covered(self, s):
        return {c for b in self.p[s]["build"] for c in b["cells"]}

    def near(self, s):
        """평판이 닿는 진열대 카드."""
        return [c for c in self.display[:reach(self.p[s]["rep"])] if c]

    def has(self, s, id):
        return id in self.p[s]["played"]

    def limit(self, s):
        return (5 if "hand" in self.p[s]["unis"] else 3) + self.p[s]["tok"].get("hand", 0)

    def fee(self, s, id):
        return 0 if id in self.p[s]["hand"] else self.display.index(id) + 1

    def animal_cost(self, s, card, fee=0):
        p = self.p[s]
        cost = card["cost"] + fee - 3 * sum(p["partners"].count(x) for x in card["land"])
        cost -= 3 * (band(card) == "S" and self.has(s, "s229")) + 4 * (band(card) == "L" and self.has(s, "s230"))
        o = self.owner(s)
        if self.alt(o, "animals") == 3 and "animals" not in self.p[o]["up"] and not (self.cur and self.cur["a"] == "animals" and self.cur["did"]):
            cost -= 2
        return max(0, cost)

    def sponsor_level(self, s, card):
        cut = self.rule(s) == "8" and set(self.spot(s)) <= self.covered(s)
        return max(0, card["level"] - cut - (2 if self.cur and self.cur.get("cut") else 0))

    def donation(self, s):
        row = DONATE[self.players]
        cost = row[min(self.donated, len(row) - 1)]
        if self.has(s, "s273"):
            cost -= self.icons(s).get("sci", 0)
        o = self.owner(s)
        if self.cur and self.cur["a"] == "assoc" and self.alt(o, "assoc") == 3 and "assoc" in self.p[o]["up"]:
            cost -= self.p[s]["x"]
        return max(0, cost)

    def task_cost(self, s, task):
        return 4 if task == "project" and self.has(s, "s203") else TASKS[task]

    def lacks(self, s, card):
        """모자란 조건의 (개수, 까닭). 물과 바위는 우리를 고를 때 본다."""
        p, have, n, why = self.p[s], self.icons(s), 0, ""
        for k, want in card.get("need", {}).items():
            if k == "up":
                miss, text = int(("animals" if card["t"] == "animal" else "sponsors") not in p["up"]), "강화한 행동 카드가 있어야 해요."
            elif k == "partner":
                ok = any(x in p["partners"] for x in card["land"]) if card["t"] == "animal" else len(p["partners"]) >= want
                miss, text = int(not ok) if card["t"] == "animal" else max(0, want - len(p["partners"])), \
                    "그 대륙의 협력 동물원이 있어야 해요." if card["t"] == "animal" else f"협력 동물원이 {want}곳 있어야 해요."
            elif k == "uni":
                miss, text = int(not p["unis"]), "대학이 하나 있어야 해요."
            elif k == "kiosk":
                miss, text = int(not any(b["k"] == "kiosk" for b in p["build"])), "매점이 하나 있어야 해요."
            elif k == "rep":
                miss, text = int(p["rep"] < want), f"평판이 {want} 이상이어야 해요."
            elif k == "calm":
                miss, text = int(p["appeal"] > want), f"매력이 {want} 이하일 때만 낼 수 있어요."
            else:
                miss, text = max(0, want - have.get(k, 0)), "필요한 표시가 모자라요."
            if miss:
                n, why = n + miss, why or text
        return n, why

    def pardon(self, s, card):
        """동물 조건을 그냥 넘길 수 있는 개수."""
        if card["t"] != "animal":
            return 0
        o = self.owner(s)
        n = (self.rule(s) == "6" and self.spot(s)[0] in self.covered(s)) + (self.has(s, "s263") and band(card) == "L") + self.camo
        if self.alt(o, "animals") == 1 and not (self.cur and self.cur["did"]):
            if self.cur is None or self.cur["left"] == 2:
                n += 1
        return n

    def needs(self, s, card):
        """낼 수 없는 까닭. 낼 수 있으면 None."""
        if card["t"] == "animal":
            w = self.p[s]["waza"]
            if w and band(card) != "M" and band(card) != w:
                return "특별 임무에서 고르지 않은 크기의 동물이에요."
        n, why = self.lacks(s, card)
        spare = self.pardon(s, card)
        if card["t"] == "animal" and self.p[s]["tok"].get("ignore"):
            spare += 3
        return why if n > spare else None

    def touch(self, s, cells, mark):
        """맞닿은 물이나 바위 칸 수."""
        p = self.p[s]
        near = AROUND[tuple(cells)] & (WATER if mark == "water" else ROCK)[p["map"]]
        return len(near - self.covered(s)) if near and p.get("over") else len(near)

    def rooms(self, b, s):
        """우리의 크기. 지도와 후원 카드가 키워 줄 수 있다."""
        size = KINDS[b["k"]]["size"]
        if size == 3 and self.has(s, "s272") and any(c in EDGE for c in b["cells"]):
            size = 5
        if self.rule(s) == "2" and self.spot(s)[0] in AROUND[tuple(b["cells"])]:
            size += 2
        return size

    def space(self, s, sp):
        """특별관에 남은 자리. 수족관들은 자리를 함께 쓴다."""
        return sum(KINDS[b["k"]]["hold"] - sum(self.C[c]["hall"].get(sp, 0) for c in b["in"]) for b in self.p[s]["build"] if KINDS[b["k"]].get("sp") == sp)

    def houses(self, s, card):
        """이 동물이 들어갈 수 있는 건물 번호들."""
        out, lax = [], self.has(s, "s219")
        for i, b in enumerate(self.p[s]["build"]):
            k = KINDS[b["k"]]
            if "hold" in k:
                if k["sp"] in card["hall"] and card["hall"][k["sp"]] <= self.space(s, k["sp"]):
                    out.append(i)
            elif b["k"][0] == "e" and not card.get("only"):
                if b["in"]:
                    if card.get("flock") and len(b["in"]) == 1 and "herb" in self.C[b["in"][0]]["sp"] and self.C[b["in"][0]]["size"] >= card["flock"]:
                        out.append(i)
                elif self.rooms(b, s) >= card["size"] and (lax or all(self.touch(s, b["cells"], m) >= card.get(m, 0) for m in ("water", "rock"))):
                    out.append(i)
        return out

    def spots(self, s, kind, card=None, wild=0, skip=None):
        """이 건물을 놓을 수 있는 자리들. wild는 덮어도 되는 물과 바위 칸 수, skip은 잠시 들어낸 건물."""
        p, k = self.p[s], KINDS[kind]
        full = {c for b in p["build"] if b is not skip for c in b["cells"]}
        m, up, lax = p["map"], "build" in p["up"], self.has(s, "s219")
        wild = 9 if lax else wild
        kiosks = [b["cells"][0] for b in p["build"] if b["k"] == "kiosk" and b is not skip] if kind == "kiosk" else ()
        card = card or ({} if not k.get("fun") else self.C["s" + kind[1:]])
        out = []
        for cells in (PLACES if wild or kind == "u279" else DRY[m])[k["shape"]]:
            if any(c in full for c in cells):
                continue
            if kind == "u279":
                if not all(c in WATER[m] for c in cells):
                    continue
            elif wild and sum(c in WILD[m] for c in cells) > wild:
                continue
            if not card.get("loose"):
                if full:
                    if full.isdisjoint(AROUND[cells]):
                        continue
                elif EDGE.isdisjoint(cells):
                    continue
            if not up and not FLAGS[m].isdisjoint(cells):
                continue
            if any(self._far(cells[0], x) < 3 for x in kiosks):
                continue
            if card.get("border") and sum(c in EDGE for c in cells) < card["border"]:
                continue
            if not lax and any(card.get(x) and self.touch(s, cells, x) < card[x] for x in ("water", "rock")):
                continue
            out.append(cells)
        return out

    @staticmethod
    def _far(a, b):
        (q1, r1), (q2, r2) = AXIAL[a], AXIAL[b]
        return (abs(q1 - q2) + abs(r1 - r2) + abs(q1 + r1 - q2 - r2)) // 2

    def kinds(self, s):
        """지금 지을 수 있는 종류. 특별관은 하나씩만."""
        have = {b["k"] for b in self.p[s]["build"]}
        up = "build" in self.p[self.owner(s)]["up"]
        return [k for k, v in KINDS.items() if not v.get("fun") and not (v.get("sea") and not self.sea)
                and not (v.get("up") and not up) and not (v.get("hold") and k in have)]

    def wild_ok(self, s):
        """물가 공사: 이번 건설 행동에서 물이나 바위를 덮을 수 있는 칸 수."""
        cur = self.cur
        return int(self.alt(self.owner(s), "build") == 4 and not (cur and cur.get("wet")))

    def build_ok(self, s, kind, power=None):
        """건설 행동에서 이 건물을 지을 수 없는 까닭. 지을 수 있으면 (값, 방법)."""
        o = self.owner(s)
        up, alt, cur = "build" in self.p[o]["up"], self.alt(o, "build"), self.cur
        size, did = KINDS[kind]["size"], cur["did"] if cur else []
        left = cur["left"] if cur else self.limit_of(s, "build", power)
        # 강화하지 않은 행동은 건물 하나로 힘이 끝난다
        plain = size <= left and (up or not did) and (kind not in did or up and alt == 3 and kind[0] == "e")
        if plain:
            return 2 * size, "plain"
        if {1: "pavilion", 2: "kiosk"}.get(alt) == kind and not (cur and cur.get("bonus")):
            return 2 if up else 3, "bonus"
        if cur and kind in did and "hold" not in KINDS[kind] and self.has(s, "s217") and not cur.get("twin"):
            return 2 * size, "twin"
        return "이미 지었어요." if kind in did else f"힘이 {size} 이상이어야 해요."

    def tally(self, s, c):
        p, have, kind = self.p[s], self.icons(s), c["kind"]
        if kind in ("icon", "plan"):
            return have.get(c["icon"], 0)
        if kind == "species":
            return sum(have.get(i, 0) > 0 for i in SPECIES)
        if kind == "lands":
            return sum(have.get(i, 0) > 0 for i in LANDS)
        zoo = [self.C[i] for i in p["played"] if i[0] == "a"]
        if kind == "breed":
            return int(any(c["icon"] in a["sp"] and any(x in p["partners"] for x in a["land"]) for a in zoo))
        return sum(band(a) == ("L" if kind == "big" else "S") for a in zoo)

    def level_ok(self, s, id, level, animal=None):
        """사업의 단계 조건: 못 채우면 None, 채우면 써야 하는 만능 표시("", "icon", 후원 카드 id)."""
        c, p = self.C[id], self.p[s]
        want = c["levels"][level][0]
        if c["kind"] == "release":
            a = self.C.get(animal) if isinstance(animal, str) else None
            ok = a and animal in p["played"] and a["t"] == "animal" and c["icon"] in a["sp"] + a["land"] and band(a) == want
            return "" if ok else None
        n = self.tally(s, c)
        if n >= want:
            return ""
        if n == want - 1 and c["kind"] != "breed":
            if c.get("base"):
                for k, left in p["wild"].items():
                    if left:
                        return k
            if p["tok"].get("icon"):
                return "icon"
        return None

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

    def _toss(self, i):
        """진열대 i번 칸 카드를 버린다. 표식이 있으면 그 사람 손으로 간다."""
        c, self.display[i] = self.display[i], None
        if c in self.marks:
            s = self.marks.pop(c)
            self.p[s]["hand"].append(c)
            self._note("gain", s, r="draw", n=1)
        elif c:
            self.discard.append(c)

    def _leave(self, c):
        """진열대 카드를 누가 가져가거나 낸다. 표식을 놓은 사람은 돈 2."""
        self.display[self.display.index(c)] = None
        if c in self.marks:
            self.gain(self.marks.pop(c), "money", 2)

    def _refill(self):
        for _ in range(20):
            row = [c for c in self.display if c]
            fresh = []
            while len(row) < 6:
                c = self._pop()
                if c is None:
                    break
                row.append(c)
                fresh.append(c)
            self.display = row + [None] * (6 - len(row))
            # 물결 표시가 나온 만큼 맨 앞 카드가 떠내려간다
            waves = sum(self.C[c].get("wave", 0) for c in fresh) if self.phase != "start" else 0
            if not waves:
                return
            for i in range(min(waves, len(row))):
                self._toss(i)
            self._note("wave", n=waves)

    def _ask(self, s, k, **more):
        self.pend.append({"s": s, "k": k, **more})

    def gain(self, s, what, n=1):
        p = self.p[s]
        if what == "money":
            p["money"] += n
            if n > 0 and self.cur and self.cur["a"] == "sponsors" and s == self.turn and not self.cur.get("rich") and self.alt(self.owner(s), "sponsors") == 2:
                self.cur["rich"] = True
                extra = 5 if "sponsors" in self.p[self.owner(s)]["up"] else 3
                p["money"] += extra
                n += extra
        elif what == "x":
            n = min(n, MAX_X - p["x"])
            p["x"] += n
        elif what == "appeal":
            n = min(n, MAX_APPEAL - p["appeal"])
            p["appeal"] += n
        elif what == "cons":
            before = p["cons"]
            p["cons"] += n
            for at in (2, 5, 8, 10):
                if before < at <= p["cons"]:
                    self._reward(s, at)
        elif what == "rep":
            before = p["rep"]
            for _ in range(n):
                self._rep(s)
            n = p["rep"] - before
        elif what == "draw":
            got = [c for c in (self._pop() for _ in range(n)) if c]
            p["hand"] += got
            n = len(got)
        elif what == "worker":
            n = min(n, MAX_WORKERS - p["workers"])
            p["workers"] += n
            if n and p["workers"] == MAX_WORKERS:
                self._last_space(s, "worker")
        if n:
            self._note("gain", s, r=what, n=n)

    def _last_space(self, s, what):
        n = MAPS[self.p[s]["map"]]["last"][what]
        if n:
            self.gain(s, "cons", n)

    def _rep(self, s):
        p = self.p[s]
        if p["rep"] >= 15:
            if self.tiles[16]:
                self._ask(s, "tile", at=16, opts=["appeal", *self.tiles[16]])
            else:
                self.gain(s, "appeal")
            return
        if p["rep"] >= 9 and "cards" not in p["up"]:
            return
        p["rep"] += 1
        gift = {5: "up", 8: "worker", 10: "take", 11: "cons", 12: "x", 13: "take", 14: "cons", 15: "x"}.get(p["rep"])
        if gift:
            self._do(s, [gift, 1])

    def _reward(self, s, at):
        if at == 2:
            self._ask(s, "up", worker=1)
        elif at in (5, 8):
            self._ask(s, "tile", at=at, opts=["money", *self.tiles[at]])
        elif not self.first10:
            self.first10 = True
            for q in range(self.players):
                self._ask(q, "final", n=1)

    def _icons_in(self, s, icons):
        """표시가 동물원에 들어왔다. 모두의 후원 카드가 반응한다."""
        have = self.icons(s)
        fresh = 0
        for i in icons:
            fresh += not have.get(i) and i in SPECIES + LANDS
            have[i] = have.get(i, 0) + 1
        if fresh and self.has(s, "s262"):
            self.gain(s, "appeal", fresh)
            self.gain(s, "money", 2 * fresh)
        for q in [s] + [q for q in range(self.players) if q != s]:
            for id in self.p[q]["played"]:
                for icon, who, eff in self.C[id].get("on", ()):
                    n = icons.count(icon) if who == "all" or q == s else 0
                    if n and eff[0] in ("money", "appeal", "rep", "cons", "x"):
                        self._do(q, [eff[0], eff[1] * n])
                    else:
                        for _ in range(n):
                            self._do(q, eff)

    def effects(self, s, effs, card=None):
        for e in effs or ():
            self._do(s, e, card)

    def _leaders(self, s, what="appeal"):
        """이 사람보다 앞서거나 같은 이웃 가운데 가장 앞선 사람. 막을 수 있는 사람은 빠진다."""
        top = max((self.p[q][what] for q in range(self.players) if q != s), default=0)
        if top < self.p[s][what] or not top:
            return []
        return [q for q in range(self.players) if q != s and self.p[q][what] == top and not self._safe(q)][:1]

    def _safe(self, q):
        return self.p[q]["appeal"] < 5 or self.has(q, "s225")

    def _do(self, s, eff, card=None):
        """효과 하나를 실행한다. 고를 것이 있으면 self.pend에 쌓는다."""
        k, n = eff[0], eff[1] if len(eff) > 1 else 1
        p, have, C = self.p[s], self.icons(s), self.C
        zoo = [C[c] for c in p["played"] if c[0] == "a"]
        rivals = [q for q in range(self.players) if q != s]
        if k in ("money", "x", "appeal", "cons", "rep", "draw", "worker"):
            self.gain(s, k, n)
        elif k == "up":
            self._ask(s, "up")
        # 표시나 카드 수만큼 얻기
        elif k == "per":
            _, icon, what, n, by = eff
            self.gain(s, what, have.get(icon, 0) // by * n)
        elif k == "pack":
            self.gain(s, "appeal", have.get("pred", 0))
        elif k == "petting":
            self.gain(s, "appeal", 3 * have.get("farm", 0))
        elif k == "iconic":
            self.gain(s, "appeal", min(8, sum(self.icons(q).get(n, 0) for q in range(self.players))))
        elif k == "xbear":
            self.gain(s, "x", min(3, sum(self.icons(q).get("bear", 0) for q in range(self.players))))
        elif k == "xprim":
            self.gain(s, "x", sum(have.get("prim", 0) >= t for t in (1, 3, 5)))
        elif k == "sci_rep":
            self.gain(s, "rep", have.get("sci", 0) // n)
        elif k == "uni_money":
            self.gain(s, "money", (0, 2, 5, 10)[min(3, len(p["unis"]))])
        elif k == "support_appeal":
            self.gain(s, "appeal", n * len(p["support"]))
        elif k in ("basic", "patent"):
            n = sum(have.get(i, 0) > 0 for i in SPECIES + LANDS) // 2 if k == "basic" else min(3, have.get("sci", 0))
            self.gain(s, "cons", n)
            for q in rivals:
                self.gain(q, "money", 2 * n)
        elif k == "terrain_money":
            self.gain(s, "money", n * (have.get("water", 0) + have.get("rock", 0)))
        elif k in ("small_money", "small_appeal", "large_appeal"):
            size, what = k.split("_")
            self.gain(s, what, n * sum(band(a) == size[0].upper() for a in zoo))
        elif k == "kinds_money":
            self.gain(s, "money", n * sum(have.get(i, 0) > 0 for i in SPECIES + LANDS))
        elif k == "tier":
            self.gain(s, "money", 3 * sum(have.get(n, 0) >= t for t in (1, 3, 5)))
        elif k == "europe_money":
            self.gain(s, "money", (0, 2, 5, 10)[sum(have.get("europe", 0) >= t for t in (1, 3, 5))])
        elif k == "stall_appeal":
            stalls = sum(b["k"] in ("kiosk", "pavilion") for b in p["build"])
            self.gain(s, "appeal", (0, 1, 3, 5)[sum(stalls >= t for t in (1, 4, 7))])
        elif k == "pavilion_appeal":
            self._ask(s, "count")
        elif k == "edge_appeal":
            full = self.covered(s)
            near = {c for b in p["build"] for c in AROUND[tuple(b["cells"])]} - full
            want = {"water": WATER[p["map"]], "rock": ROCK[p["map"]], "border": EDGE & GROUND[p["map"]], "bonus": set(BONUS[p["map"]])}[n]
            self.gain(s, "appeal", len(near & want))
        elif k == "rival_kiosks":
            self.gain(s, "money", sum(b["k"] == "kiosk" for q in rivals for b in self.p[q]["build"]))
        elif k == "entrance":
            door = next((b for b in p["build"] if b["k"] == "u257"), None)
            if door:
                around = AROUND[tuple(door["cells"])]
                self.gain(s, "money", n * sum(1 for b in p["build"] if b is not door and (b["in"] or b["k"][0] != "e") and not around.isdisjoint(b["cells"])))
        # 카드
        elif k == "take":
            for _ in range(n):
                self._ask(s, "take")
        elif k == "snap":
            for _ in range(n):
                self._ask(s, "snap")
        elif k in ("hunt", "scuba", "percept", "scavenge", "scuba3"):
            if k == "scavenge":
                self.rng.shuffle(self.discard)
                got = [self.discard.pop() for _ in range(min(n, len(self.discard)))]
            else:
                n = have.get(n, 0) if isinstance(n, str) else have.get("sea", 0) + have.get("rept", 0) if k == "scuba" else 3 if k == "scuba3" else n
                got = [c for c in (self._pop() for _ in range(n)) if c]
            kind = {"hunt": "a", "scuba": "s", "scuba3": "s"}.get(k, "")
            pool = [c for c in got if c.startswith(kind)]
            if pool:
                self._ask(s, "show", ids=got, pool=pool, n=min(len(pool), 2 if k == "percept" and n == 4 else 1))
            else:
                self.discard += got
                self._note("none", s)
        elif k == "seek":
            # 덱 위에서부터 찾은 첫 카드. 나머지는 덱에 그대로 둔다
            want = (lambda c: c[0] == "s") if n == "sponsor" else (lambda c: c[0] != "p" and n in (C[c]["sp"] if c[0] == "a" else C[c]["icons"])) \
                if n not in ("S", "L") else (lambda c: c[0] == "a" and band(C[c]) == n)
            if not any(want(c) for c in self.deck) and any(want(c) for c in self.discard):
                self.deck, self.discard = self.discard + self.deck, []
                self.rng.shuffle(self.deck)
            i = next((i for i in range(len(self.deck) - 1, -1, -1) if want(self.deck[i])), None)
            if i is not None:
                p["hand"].append(self.deck.pop(i))
                self._note("gain", s, r="draw", n=1)
        elif k == "magnet":
            for c in [c for c in self.display if c]:
                if c[0] == "s" if n == "sponsor" else c[0] != "p" and "sea" in (C[c]["sp"] if c[0] == "a" else C[c]["icons"]):
                    self._take(s, c)
        elif k == "dig":
            for _ in range(n):
                self._ask(s, "dig")
        elif k == "dig_pet":
            pool = [c for c in self.discard if c[0] == "a" and "farm" in C[c]["sp"]]
            if pool:
                self._ask(s, "pet", ids=pool)
        elif k in ("sell", "pouch", "glide", "shark"):
            self._ask(s, k, n=n)
        elif k == "snapsmall":
            self._ask(s, "snap", kind="a")
        elif k == "mark":
            self._ask(s, "mark")
        elif k == "market":
            self._ask(s, "market")
        elif k in ("resist", "adapt"):
            n = 2 if k == "resist" else n
            got = [self.goals.pop() for _ in range(min(n, len(self.goals)))]
            p["finals"] += got
            if got:
                self._ask(s, "final", n=1 if k == "resist" else len(got), **({"only": got} if k == "resist" else {}))
        elif k in ("assertion", "dominance"):
            pool = [b for b in self.spare if k == "assertion" or b == "p108"]
            if pool:
                self._ask(s, "based", opts=pool)
        # 건물
        elif k == "free":
            if n == "bird" and any(b["k"] == "bird" for b in p["build"]):
                return
            if self.spots(s, n):
                self._ask(s, "build", kind=n)
        elif k == "posture":
            for _ in range(n):
                self._ask(s, "posture", opts=["kiosk", "pavilion"])
        elif k == "hall":
            opts = [x for x in ("rept", "bird") if not any(b["k"] == x for b in p["build"]) and self.spots(s, x)]
            if opts:
                self._ask(s, "posture", opts=opts)
        elif k == "cutdown":
            self._ask(s, "cutdown")
        elif k == "move":
            self._ask(s, "move", n=n)
        elif k == "grow":
            self._ask(s, "grow")
        # 행동 카드
        elif k in ("boost", "clever", "again", "hypno"):
            self.after.append([s, list(eff), card and card["id"]])
        elif k == "jump":
            self._advance_break(s, n)
            self.gain(s, "money", n)
        elif k == "mult":
            if n == "any":
                self._ask(s, "mult", opts=list(ACTIONS))
            else:
                p["mult"][n] = p["mult"].get(n, 0) + 1
        elif k == "camo":
            self.camo = True
        # 이웃에게
        elif k == "venom":
            for q in rivals:
                if self.p[q]["appeal"] > p["appeal"] and not self._safe(q):
                    for a in self.p[q]["order"][:n]:
                        if a not in self.p[q]["venom"]:
                            self.p[q]["venom"].append(a)
                    self._note("venom", s, v=q)
        elif k == "tight":
            for q in rivals:
                hits = sum(self.p[q][t] > p[t] for t in ("appeal", "cons"))
                if hits and not self._safe(q):
                    for a in self.p[q]["order"][::-1][:hits]:
                        self.p[q]["tight"][a] = self.p[q]["tight"].get(a, 0) + 1
                    self._note("tight", s, v=q)
        elif k == "pilfer":
            for what in ("appeal", "cons")[:n]:
                for q in self._leaders(s, what):
                    opts = (["card"] if self.p[q]["hand"] else []) + (["money"] if self.p[q]["money"] >= 5 else [])
                    if opts:
                        self._ask(q, "pilfer", to=s, opts=opts)
        # 그 밖에
        elif k == "trade":
            self._ask(s, "trade", opts=["x", "money"])
        elif k == "symbiosis":
            pool = [c for c in p["played"] if c[0] == "a" and "sea" in C[c]["sp"] and C[c] is not card and [e for e in C[c].get("do", ()) if e[0] != "symbiosis"]]
            if pool:
                self._ask(s, "symb", ids=pool)
        elif k == "shift":
            self._ask(s, "shift", opts=[t for t, used in p["used"].items() if used])
        elif k == "reefs":
            for c in list(zoo):
                self.effects(s, c.get("reef"), c)
        elif k == "partner":
            self._ask(s, "partner")
        elif k == "uni":
            self._ask(s, "uni")
        elif k == "tok":
            p["tok"][n] = p["tok"].get(n, 0) + 1
        elif k == "gift":
            if p["money"] >= self.donation(s):
                self._ask(s, "gift", opts=["pay"])
        elif k == "waza":
            self._ask(s, "waza", opts=["S", "L"])
        elif k == "exped":
            self._ask(s, "exped")
        elif k == "okapi":
            if p["cubes"]:
                self._ask(s, "market", cube=1)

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
        elif kind == "side":
            self._side(seat, action.get("k"))
        elif kind == "token":
            self._token(seat, action)
        elif kind == "done":
            if self.cur:
                self.cur["end"] = True
            elif self.allow:
                self._pass_extra(seat)
            else:
                raise Illegal("먼저 행동을 골라 주세요.")
        elif kind in ACTIONS:
            self._step(seat, kind, action)
        else:
            raise Illegal("알 수 없는 행동이에요.")
        self._settle()
        self.n += 1

    def _allowed(self, a, token=False):
        if self.allow is None:
            return True
        return a in self.allow["only"] and bool(self.allow.get("back")) == token or token and self.allow.get("own") is not None and a in self.allow["only"]

    def _to_first(self, s, a, own=None):
        """쓴 행동 카드를 1번 자리로 보내고 독과 조이기 표식을 뗀다."""
        q = self.p[s if own is None else own]
        q["order"].remove(a)
        q["order"].insert(0, a)
        q["tight"].pop(a, None)
        if a in q["venom"]:
            q["venom"].remove(a)
            if own is None:
                self.cured = True

    def _pass_extra(self, s):
        """덤으로 생긴 행동을 쓰지 않는다."""
        now, self.allow = self.allow, None
        if now.get("hold"):
            self._to_first(s, now["only"][0])
            self._flush()

    def _flush(self):
        """행동 카드가 자리를 옮긴 뒤에 하는 일들."""
        todo, self.after = self.after, []
        for s, (k, *v), card in todo:
            if k == "boost":
                self._ask(s, "boost", a=v[0], opts=["1", "5"])
            elif k == "clever":
                for _ in range(v[0]):
                    self._ask(s, "clever", opts=list(ACTIONS), **({"fee": v[1]} if len(v) > 1 else {}))
            elif k == "again":
                used = self.p[s]["order"][0]
                self.free.append({"only": [v[0]] if v[0] != "any" else [a for a in ACTIONS if a != used]})
            elif k == "hypno":
                for q in self._leaders(s):
                    self.free.append({"only": self.p[q]["order"][:3], "own": q})
            else:
                self._do(s, [k, *v], card and self.C[card])

    def _token(self, s, action):
        p, a = self.p[s], action.get("a")
        if self.cur:
            raise Illegal("하던 행동을 먼저 마쳐 주세요.")
        if a not in ACTIONS or not self._allowed(a, True):
            raise Illegal("행동 카드를 골라 주세요.")
        if p["x"] >= MAX_X:
            raise Illegal("힘 토큰은 다섯 개까지예요.")
        own = self.allow.get("own") if self.allow else None
        self.allow = None
        if own is None and p["mult"].get(a):
            p["mult"][a] -= 1
            if p["x"] + 1 < MAX_X:
                self.free.insert(0, {"only": [a], "back": 1, "hold": 1})
        if not (self.free and self.free[0].get("back")):
            self._to_first(s, a, own)
        self._note("token", s, a=a)
        self.gain(s, "x")
        self.acted = True

    def _step(self, s, a, action):
        p = self.p[s]
        if self.cur is None:
            if not self._allowed(a):
                raise Illegal("지금은 그 행동을 할 수 없어요.")
            x = action.get("x", 0)
            if type(x) is not int or not 0 <= x <= p["x"]:
                raise Illegal("힘 토큰이 모자라요.")
            power, own = self.power(s, a, x), self.allow.get("own") if self.allow else None
            left = self.limit_of(s, a, power)
            p["x"] -= x
            self.allow = None
            self.cur = {"a": a, "own": own, "power": power, "left": left, "did": [], "end": False}
            self._note("move", s, a=a, power=power, x=x, **({} if own is None else {"own": own}))
            if a == "animals" and self._up(s) and power >= 5:
                self.gain(s, "rep")
        elif self.cur["a"] != a:
            raise Illegal("하던 행동을 먼저 마쳐 주세요.")
        if action.get("open") and self.sides(s):
            return  # 카드를 내기 전에 특기부터 쓴다
        getattr(self, "_do_" + a)(s, action, self.cur, self._up(s))

    def _up(self, s):
        """지금 쓰는 행동 카드가 강화되었는지."""
        return self.cur["a"] in self.p[self.owner(s)]["up"]

    def _mode(self, s):
        """지금 쓰는 행동 카드의 특기 번호."""
        return self.alt(self.owner(s), self.cur["a"])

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

    def _place(self, s, kind, cells, wild=0, move=None):
        p, m = self.p[s], self.p[s]["map"]
        if not isinstance(cells, list) or not all(type(c) is int for c in cells):
            raise Illegal("지을 자리를 골라 주세요.")
        spot = tuple(sorted(cells))
        if spot not in self.spots(s, kind, wild=wild):
            raise Illegal("거기에는 지을 수 없어요.")
        before = self.covered(s)
        b = {"k": kind, "cells": list(spot), "in": move["in"] if move else []}
        p["build"].append(b)
        self._note("build", s, kind=kind, cells=list(spot))
        if move:
            return
        k = KINDS[kind]
        if kind != "u279" and not WILD[m].isdisjoint(spot):
            p["over"] = True
        if kind[:4] == "aqua":
            self._icons_in(s, ["water"])
        self._cover(s, spot, 2 if kind == "u271" else 1)
        if kind == "pavilion":
            self.gain(s, "appeal")
            if self.has(s, "s276") and not (self.cur and self.cur.get("garden")):
                self.gain(s, "x")
                if self.cur:
                    self.cur["garden"] = True
        if not p["full"] and GROUND[m] <= before | set(spot):
            p["full"] = True
            self.gain(s, "appeal", 7)
        if k.get("hold") and self._movers(s, k["sp"]):
            self._ask(s, "movein", b=len(p["build"]) - 1)

    def _cover(self, s, cells, times=1):
        """새로 덮은 칸들의 보상."""
        p, m = self.p[s], self.p[s]["map"]
        for c in cells:
            bonus = BONUS[m].get(c)
            if bonus and not self.has(s, "s280"):
                for _ in range(times):
                    self._do(s, bonus)
                if c in EDGE and self.has(s, "s221"):
                    self._ask(s, "bonus")
            if self.rule(s) == "8" and c in self.spot(s):
                self._do(s, ["seek", "sponsor"])
        for id, land in (("s241", WATER), ("s242", ROCK)):
            if self.has(s, id):
                self.gain(s, "money", sum(not land[m].isdisjoint(NEAR[c]) for c in cells))

    def _movers(self, s, sp):
        """특별관으로 옮길 수 있는, 일반 우리의 동물들."""
        room = self.space(s, sp)
        return [c for b in self.p[s]["build"] if b["k"][0] == "e" for c in b["in"] if self.C[c]["hall"].get(sp, 99) <= room]

    def _do_build(self, s, action, cur, up):
        kind = action.get("kind")
        if not isinstance(kind, str) or kind not in self.kinds(s):
            raise Illegal("지금은 지을 수 없는 건물이에요.")
        got = self.build_ok(s, kind)
        if isinstance(got, str):
            raise Illegal(got)
        cost, how = got
        cells = action.get("cells")
        wet = self.wild_ok(s) if how == "plain" else 0
        land = WILD[self.p[s]["map"]]
        used = wet and not self.has(s, "s219") and isinstance(cells, list) and any(type(c) is int and c in land for c in cells)
        if used:
            cost += -2 if up else 2
        if cost < 0:
            self.gain(s, "money", -cost)
        else:
            self._pay(s, cost)
        self._place(s, kind, cells, wild=wet)
        if used:
            cur["wet"] = True
        cur["did"].append(kind)
        if how == "plain":
            cur["left"] -= KINDS[kind]["size"]
        else:
            cur[how] = True
        cur["end"] = not any(not isinstance(self.build_ok(s, k), str) and self.build_ok(s, k)[0] <= self.p[s]["money"] + 2 for k in self.kinds(s))

    def _do_cards(self, s, action, cur, up):
        p, power, alt = self.p[s], min(cur["power"], 5), self._mode(s)
        if alt == 2 and not cur.get("dug"):
            # 뒤적이기를 먼저 하고 나서 뽑는다
            cur["dug"] = True
            self._do(s, ["dig", 1 + up])
            return
        snap, pick = action.get("snap"), action.get("pick") or []
        self._advance_break(s, 2)
        if snap is not None:
            if power < self.snap_at(s):
                raise Illegal("골라 갖기에는 힘이 모자라요.")
            self._take(s, snap)
            if alt == 3 and up and power >= 5:
                self._ask(s, "snap")
        else:
            draw, drop = DRAW[up][power - 1]
            if not isinstance(pick, list) or len(pick) > draw or (pick and not up):
                raise Illegal("그만큼은 가져올 수 없어요.")
            if any(c not in self.near(s) for c in pick):
                raise Illegal("평판이 닿는 카드만 가져올 수 있어요.")
            for c in pick:
                self._take(s, c)
            if draw > len(pick):
                self.gain(s, "draw", draw - len(pick))
            if drop and alt != 1:
                self._ask(s, "drop", n=drop)
        if alt == 4:
            self.after.append([s, ["clever", 1] + ([] if up else [2]), None])
        cur["end"] = True

    def snap_at(self, s):
        """골라 갖기에 필요한 힘."""
        o = self.owner(s)
        up = "cards" in self.p[o]["up"]
        return (2 if up else 3) if self.alt(o, "cards") == 3 else 3 if up else 5

    def _take(self, s, c):
        if not isinstance(c, str) or c not in self.display:
            raise Illegal("진열대에 있는 카드를 골라 주세요.")
        self._leave(c)
        self.p[s]["hand"].append(c)
        self._note("take", s, card=c)

    def _from(self, s, id, up):
        """낼 수 있는 카드인지 보고 (카드, 진열대라서 더 내는 돈)을 준다. 아직 꺼내지는 않는다."""
        if isinstance(id, str) and (id in self.p[s]["hand"] or up and id in self.near(s)):
            return self.C[id], self.fee(s, id)
        raise Illegal("낼 수 있는 카드를 골라 주세요.")

    def _pull(self, s, id):
        if id in self.p[s]["hand"]:
            self.p[s]["hand"].remove(id)
        else:
            self._leave(id)

    def _do_animals(self, s, action, cur, up):
        p = self.p[s]
        if cur["left"] < 1:
            raise Illegal("힘이 2 이상이어야 동물을 들일 수 있어요.")
        card, fee = self._from(s, action.get("card"), up)
        id = card["id"]
        if card["t"] != "animal":
            raise Illegal("동물 카드를 골라 주세요.")
        if cur.get("plus") and band(card) != "S":
            raise Illegal("덤으로는 작은 동물만 들일 수 있어요.")
        lack = self.needs(s, card)
        if lack:
            raise Illegal(lack)
        house = action.get("house")
        if type(house) is not int or house not in self.houses(s, card):
            raise Illegal("알맞은 빈 우리가 없어요.")
        self._pay(s, self.animal_cost(s, card, fee))
        # 모자란 조건을 무엇으로 넘겼는지
        n = self.lacks(s, card)[0]
        if n:
            alone = self._mode(s) == 1 and not cur["did"] and cur["left"] == 2
            other = self.pardon(s, card) - alone - self.camo
            if n > other and self.camo:
                self.camo = False
                other += 1
            if n > other and alone:
                cur["left"], other = 1, other + 1
            if n > other:
                p["tok"]["ignore"] -= 1
        elif self.camo:
            self.camo = False
        if id not in p["hand"] and self._mode(s) == 4 and up and id in self.marks:
            self.gain(s, "rep")
        self._pull(s, id)
        b = p["build"][house]
        fresh = b["k"][0] == "e" and not b["in"]
        b["in"].append(id)
        p["played"].append(id)
        cur["did"].append(id)
        cur["left"] -= 1
        self._note("play", s, card=id, house=house)
        if fresh and self.rule(s) == "1" and self.spot(s)[0] in AROUND[tuple(b["cells"])]:
            self.gain(s, "appeal", 2)
        self._icons_in(s, card["sp"] + card["land"] + ["rock"] * card.get("rock", 0) + ["water"] * card.get("water", 0))
        # 재주를 먼저 쓴다: 이웃을 겨누는 재주는 내 매력이 낮을수록 잘 먹힌다
        self.effects(s, card.get("do"), card)
        for k in ("appeal", "cons", "rep"):
            if card.get(k):
                self.gain(s, k, card[k])
        if p["waza"] and p["waza"] == band(card):
            self.gain(s, "appeal", 2 if band(card) == "S" else 4)
        if card.get("reef"):
            for c in p["played"]:
                self.effects(s, self.C[c].get("reef"), self.C[c])
        if self._mode(s) == 3 and up:
            self._ask(s, "treat", opts=["pay"])
        if cur["left"] < 1 and self.has(s, "s228") and not cur.get("plus") and all(band(self.C[c]) == "S" for c in cur["did"]):
            cur["left"], cur["plus"] = 1, True
        cur["end"] = cur["left"] < 1

    def _end_animals(self, s):
        cur, p = self.cur, self.p[s]
        alt, up = self._mode(s), self._up(s)
        if cur["did"] and self.has(s, "s228") and all(band(self.C[c]) == "S" for c in cur["did"]):
            self.after.append([s, ["snapsmall"], None])
        if alt == 2 and not any(c[0] == "a" for c in p["hand"]):
            self.after.append([s, ["hunt", 6 if up else 4], None])
        if alt == 4:
            self.after.append([s, ["mark"], None])

    def _do_sponsors(self, s, action, cur, up):
        if action.get("money"):
            if cur["did"]:
                raise Illegal("이미 후원 카드를 냈어요.")
            self.gain(s, "money", cur["power"] * (2 if up else 1))
            self._advance_break(s, cur["power"])
            cur["did"].append("money")
            cur["left"] = 0
        else:
            card, fee = self._from(s, action.get("card"), up)
            if card["t"] != "sponsor":
                raise Illegal("후원 카드를 골라 주세요.")
            if cur["did"] and not up:
                raise Illegal("강화하면 여러 장을 낼 수 있어요.")
            level = self.sponsor_level(s, card)
            if level > cur["left"]:
                raise Illegal(f"힘이 {level} 이상이어야 해요.")
            self._pay(s, fee)
            self._play_sponsor(s, card)
            cur["did"].append(card["id"])
            cur["left"] = cur["left"] - level if up else 0
            cur["cut"] = False
        cur["end"] = cur["left"] < 1 and not self.sides(s)

    def sponsor_ok(self, s, card):
        """후원 카드를 낼 수 없는 까닭. 낼 수 있으면 None."""
        lack = self.needs(s, card)
        if lack:
            return lack
        if card.get("build") and not self.spots(s, card["build"]):
            return "볼거리를 놓을 자리가 없어요."
        return None

    def _play_sponsor(self, s, card):
        p = self.p[s]
        lack = self.sponsor_ok(s, card)
        if lack:
            raise Illegal(lack)
        self._pull(s, card["id"])
        self._note("play", s, card=card["id"])
        if card.get("build"):
            self._ask(s, "build", kind=card["build"], must=1)
        p["played"].append(card["id"])
        if card.get("wild"):
            p["wild"][card["id"]] = card["wild"]
        p["cubes"] += card.get("cubes", 0)
        self._icons_in(s, card["icons"])
        self.effects(s, card.get("do"), card)

    def _do_assoc(self, s, action, cur, up):
        p, task, alt = self.p[s], action.get("task"), self._mode(s)
        if task == "donate":
            if not up or not cur["did"] or "donate" in cur["did"]:
                raise Illegal("기부는 강화한 협회 행동에서 일을 하나 한 뒤에 할 수 있어요.")
            if action.get("card") and alt == 4:
                self._do(s, ["take", 1])
            else:
                self._donate(s)
            cur["did"].append("donate")
            cur["end"] = True
            return
        if alt == 4 and not up and task == "swap":
            if cur["did"] or cur["power"] < 5:
                raise Illegal("힘이 5 이상이어야 해요.")
            self.after.append([s, ["again", "any"], None])
            cur["end"] = True
            return
        if not isinstance(task, str) or task not in TASKS or "donate" in cur["did"]:
            raise Illegal("협회에서 할 일을 골라 주세요.")
        if cur["did"] and (not up or task in cur["did"]):
            raise Illegal("같은 일은 한 번에 하나만 해요.")
        extra = action.get("help", 0)
        if type(extra) is not int or extra < 0 or extra and not (alt == 2 and up):
            raise Illegal("직원을 더 보낼 수 없어요.")
        cost = max(0, self.task_cost(s, task) - 2 * extra)
        if cost > cur["left"]:
            raise Illegal(f"힘이 {cost} 이상이어야 해요.")
        used = p["used"].get(task, 0)
        send = {0: 1, 1: 2}.get(used)
        if send is None:
            raise Illegal("이 일은 휴식이 지나야 다시 할 수 있어요.")
        if send + extra > self.free_workers(s):
            raise Illegal(f"쉬고 있는 직원이 {send + extra}명 필요해요.")
        p["used"][task] = used + send + extra
        if task == "rep":
            self.gain(s, "rep", 2)
        elif task == "partner":
            self._partner(s, action.get("land"), alt == 1)
        elif task == "uni":
            self._uni(s, action.get("uni"), action.get("kind"), alt == 1 and up)
        elif action.get("hire"):
            if alt != 2 or up or p["workers"] >= MAX_WORKERS:
                raise Illegal("직원을 늘릴 수 없어요.")
            p["used"][task] += 1
            self.gain(s, "worker")
        else:
            self._support(s, action, up)
        cur["did"].append(task)
        cur["left"] -= cost
        if alt == 3 and not up and cur["power"] > cost:
            self.gain(s, "x")
        more = alt == 2 and self.free_workers(s) > 1
        cur["end"] = not up or cur["left"] < 2 and not more and alt != 4 and p["money"] < self.donation(s)

    def _donate(self, s):
        self._pay(s, self.donation(s))
        self.donated += 1
        self.p[s]["gifts"] += 1
        self._note("donate", s)
        self.gain(s, "cons", 1)

    def partner_ok(self, s, land, any_=False):
        p = self.p[s]
        if len(p["partners"]) >= (4 if "assoc" in p["up"] else 2):
            return "협력 동물원은 네 곳까지예요." if "assoc" in p["up"] else "세 번째 협력 동물원부터는 협회 행동을 강화해야 해요."
        if land not in LANDS or not any_ and (land not in self.partners or land in p["partners"]):
            return "데려올 수 있는 협력 동물원을 골라 주세요."
        return None

    def _partner(self, s, land, any_=False):
        p, no = self.p[s], self.partner_ok(s, land, any_)
        if no:
            raise Illegal(no)
        if not any_:
            self.partners.remove(land)
        p["partners"].append(land)
        self._note("partner", s, land=land)
        self._icons_in(s, [land])
        if len(p["partners"]) == 2:
            self._ask(s, "up")
        elif len(p["partners"]) == 3:
            self.gain(s, "worker")
        elif len(p["partners"]) == 4:
            self._last_space(s, "partner")

    def uni_ok(self, s, uni, any_=False):
        p = self.p[s]
        return len(p["unis"]) < 3 and uni in UNIS and (uni in self.unis or any_ and (uni != "kind")) \
            and (uni != "kind" or self.kindleft) and (any_ or uni not in p["unis"])

    def _uni(self, s, uni, kind=None, any_=False):
        p = self.p[s]
        if not isinstance(uni, str) or not self.uni_ok(s, uni, any_):
            raise Illegal("데려올 수 있는 대학을 골라 주세요.")
        if uni == "kind" and kind not in self.kindleft:
            raise Illegal("어느 종을 연구할지 골라 주세요.")
        if not any_ or uni == "kind":
            self.unis.remove(uni)
        p["unis"].append(uni)
        self._note("uni", s, uni=uni)
        self._icons_in(s, ["sci"] * UNIS[uni].get("sci", 0) + ([kind] if uni == "kind" else []))
        if uni == "kind":
            self.kindleft.remove(kind)
            self._do(s, ["seek", kind])
        if UNIS[uni].get("rep"):
            self.gain(s, "rep", UNIS[uni]["rep"])
        if len(p["unis"]) == 2:
            self._ask(s, "up")
        elif len(p["unis"]) == 3:
            self._last_space(s, "uni")

    def _support(self, s, action, up):
        p, id, level, slot = self.p[s], action.get("card"), action.get("level"), action.get("slot")
        slots = MAPS[p["map"]]["slots"]
        table = next((q for q in self.base + self.projects if q["id"] == id), None)
        fresh = table is None
        if fresh:
            card, fee = self._from(s, id, up)
            if card["t"] != "project":
                raise Illegal("보전 사업 카드를 골라 주세요.")
            table = {"id": id, "by": [None, None, None]}
        card = self.C[id]
        if type(level) is not int or not 0 <= level < 3 or table["by"][level] is not None:
            raise Illegal("비어 있는 단계를 골라 주세요.")
        if s in table["by"] and not (card["kind"] == "release" and self.has(s, "s224")):
            raise Illegal("이미 후원한 사업이에요.")
        if type(slot) is not int or not 0 <= slot < len(slots) or slot in p["slots"]:
            raise Illegal("왼쪽 표식 가운데 하나를 골라 주세요.")
        token = self.level_ok(s, id, level, action.get("animal"))
        if token is None:
            raise Illegal("아직 이 단계의 조건을 채우지 못했어요.")
        if token:
            p["tok" if token == "icon" else "wild"][token] -= 1
        if fresh:
            self._pay(s, fee)
            self._pull(s, id)
            self.projects.insert(0, table)
            if len(self.projects) > self.players:
                old = self.projects.pop()["id"]
                if not CARDS[old].get("base"):
                    self.discard.append(old)
        if card["kind"] == "release":
            self._release(s, action["animal"])
        table["by"][level] = s
        p["slots"].append(slot)
        p["support"].append(id)
        _, cons, rep, *more = card["levels"][level]
        self._note("support", s, card=id, n=cons)
        self.gain(s, "cons", cons + (card["kind"] == "release" and self.has(s, "s224")))
        if rep:
            self.gain(s, "rep", rep)
        self.effects(s, more[0] if more else ())
        self.effects(s, slots[slot]["do"])
        if fresh:
            self.effects(s, card.get("place"))

    def _release(self, s, id):
        p, gone = self.p[s], self.C[id]
        p["played"].remove(id)
        p["gone"] += 1
        for b in p["build"]:
            if id in b["in"]:
                b["in"].remove(id)
        for i in gone["sp"] + gone["land"] + ["rock"] * gone.get("rock", 0) + ["water"] * gone.get("water", 0):
            p["icons"][i] -= 1
        p["appeal"] = max(0, p["appeal"] - gone["appeal"])
        self.discard.append(id)
        self._note("release", s, card=id)

    # ── 곁다리 행동: 차례 중 아무 때나, 또는 특기 행동에 딸린 것 ────────────
    def sides(self, s):
        p, out = self.p[s], []
        if s != self.turn or self.phase != "play" or self.pend or self.over:
            return out
        cur, a = self.cur, self.cur and self.cur["a"]
        if not (cur and cur["end"]):
            if self.rule(s) == "4" and not self.sold and p["hand"] and self.spot(s)[0] in self.covered(s):
                out.append("harbor")
            if p["tok"].get("market") and self.market_pool(s):
                out.append("market")
            if p["tok"].get("shift") and p["used"]:
                out.append("shift")
        if cur and not cur.get("side"):
            alt, up = self._mode(s), self._up(s)
            sp = [c for c in p["hand"] if c[0] == "s"]
            if a == "sponsors":
                if alt == 1:
                    out += ["trade"] * (p["money"] >= 5 or p["x"] > 0) + ["fame"] * (up and (p["money"] >= 5 or p["x"] > 0))
                elif alt == 3:
                    out += ["sun"] * bool(p["hand"] if up else sp) + ["cut"] * (up and bool(p["hand"]) and cur["left"] > 0)
                elif alt == 4:
                    if up:
                        out += ["swap"] * (cur["did"] == ["money"] and len(p["hand"]) > 1 and bool(self.market_pool(s)))
                    else:
                        out += ["pick"] * bool(sp and any(c and c[0] == "s" for c in self.display))
        return out

    def _side(self, s, k):
        p = self.p[s]
        if k not in self.sides(s):
            raise Illegal("지금은 할 수 없어요.")
        if k == "harbor":
            self.sold = True
            self._ask(s, "harbor", n=1)
        elif k == "market":
            p["tok"]["market"] -= 1
            self._ask(s, "market")
        elif k == "shift":
            p["tok"]["shift"] -= 1
            self._do(s, ["shift"])
        else:
            self.cur["side"] = True
            if k == "trade":
                self._do(s, ["trade"])
            elif k == "fame":
                self._ask(s, "fame", opts=["x", "money"])
            elif k == "sun":
                self._ask(s, "sun", n=1)
            elif k == "cut":
                self._ask(s, "cut", n=1)
            elif k == "pick":
                self._ask(s, "pick1", n=1)
            else:
                self._ask(s, "swap", n=1)

    def market_pool(self, s):
        """돈을 내고 바로 낼 수 있는 손의 후원 카드."""
        p = self.p[s]
        return [c for c in p["hand"] if c[0] == "s" and self.sponsor_level(s, self.C[c]) <= p["money"] and not self.sponsor_ok(s, self.C[c])]

    # ── 고르기 ────────────────────────────────────────
    def pool(self, e):
        """카드를 고르는 물음에서 (고를 수 있는 카드, 가장 적게, 가장 많이)."""
        s, k = e["s"], e["k"]
        p, hand, shelf = self.p[s], self.p[s]["hand"], [c for c in self.display if c]
        n = e.get("n", 1)
        if k in ("start", "drop"):
            return hand, min(n, len(hand)), min(n, len(hand))
        if k == "limit":
            n = max(0, len(hand) - self.limit(s))
            return hand, n, n
        if k in ("sell", "pouch", "glide"):
            return hand, 0, n
        if k in ("harbor", "cut", "swap"):
            return hand, 1, 1
        if k == "sun":
            return hand if "sponsors" in self.p[self.owner(s)]["up"] else [c for c in hand if c[0] == "s"], 1, 1
        if k == "pick1":
            return [c for c in hand if c[0] == "s"], 1, 1
        if k == "show":
            return e["pool"], e["n"], e["n"]
        if k == "snap":
            return [c for c in shelf if not e.get("kind") or c[0] == e["kind"] and (e["kind"] != "a" or band(self.C[c]) == "S")], 1, 1
        if k == "take":
            return self.near(s), 0, 1
        if k == "dig":
            return shelf + hand, 0, 1
        if k == "pet":
            return e["ids"], 1, 1
        if k == "shark":
            return [c for c in self.near(s) if c[0] == "a"], 0, n
        if k == "mark":
            return [c for c in shelf if c[0] == "a" and c not in self.marks], 0, 1
        if k == "market":
            return self.market_pool(s), 0, 1
        if k == "final":
            return e.get("only") or p["finals"], min(n, len(p["finals"]) - 1), n
        if k == "movein":
            return self._movers(s, KINDS[p["build"][e["b"]]["k"]]["sp"]), 0, 9
        if k == "symb":
            return e["ids"], 0, 1
        if k == "exped":
            return [c for c in p["played"] if c[0] == "s" and self.C[c].get("man")], 0, 1
        if k == "variant":
            return e["ids"], 2, 2
        return None

    def _choose(self, s, e, action):
        p, k = self.p[s], e["k"]
        if action.get("skip"):
            if e.get("must") or k in ("start", "drop", "limit", "map", "pick", "variant", "up", "tile", "pilfer", "waza", "final", "snap", "show", "pet"):
                raise Illegal("이것은 건너뛸 수 없어요.")
            return
        pool = self.pool(e)
        if pool:
            cards, lo, hi = pool
            ids = action.get("ids")
            if not isinstance(ids, list) or len(set(map(str, ids))) != len(ids) or any(i not in cards for i in ids):
                raise Illegal("카드를 다시 골라 주세요.")
            if not lo <= len(ids) <= hi:
                raise Illegal(f"{lo}장을 골라 주세요." if lo == hi else f"{hi}장까지 고를 수 있어요.")
            getattr(self, "_pick_" + k, self._pick_toss)(s, ids, e)
        elif k == "build":
            self._place(s, e["kind"], action.get("cells"))
        elif k == "put":
            self._place(s, e["kind"], action.get("cells"), move=e)
        elif k in ("cutdown", "move"):
            i = action.get("b")
            if type(i) is not int or i not in self.targets(e):
                raise Illegal("건물을 골라 주세요.")
            b = p["build"].pop(i)
            if k == "cutdown":
                self.gain(s, "money", 2 * KINDS[b["k"]]["size"])
            else:
                self._ask(s, "put", kind=b["k"], **{"in": b["in"]}, must=1, was=b["cells"])
                if e["n"] > 1:
                    self._ask(s, "move", n=e["n"] - 1)
        elif k == "grow":
            opts, i = self.grows(s), action.get("v")
            if type(i) is not int or not 0 <= i < len(opts):
                raise Illegal("키울 우리를 골라 주세요.")
            i, cells = opts[i]
            b = p["build"][i]
            fresh = [c for c in cells if c not in b["cells"]]
            b["k"], b["cells"] = f"e{len(cells)}", list(cells)
            self._note("build", s, kind=b["k"], cells=list(cells))
            self._cover(s, fresh)
            if b["in"]:
                self.gain(s, "appeal", 2)
            if not p["full"] and GROUND[p["map"]] <= self.covered(s):
                p["full"] = True
                self.gain(s, "appeal", 7)
        else:
            v = action.get("v")
            opts = self.opts(e)
            if not isinstance(v, str) or v not in opts:
                raise Illegal("하나를 골라 주세요.")
            getattr(self, "_on_" + k)(s, v, e, action)

    def targets(self, e):
        """건물을 고르는 물음에서 고를 수 있는 건물 번호."""
        return [i for i, b in enumerate(self.p[e["s"]]["build"]) if e["k"] == "move" or b["k"][0] == "e" and not b["in"]]

    def grows(self, s):
        """우리 하나를 한 칸 키우는 방법: (건물 번호, 새 칸들)."""
        p, out = self.p[s], []
        full, m, up, over = self.covered(s), p["map"], "build" in p["up"], self.has(s, "s219")
        for i, b in enumerate(p["build"]):
            if b["k"] not in ("e1", "e2", "e3", "e4"):
                continue
            old = set(b["cells"])
            for cells in PLACES[str(len(old) + 1)]:
                new = set(cells) - old
                if len(new) == 1 and not new & full and (over or not new & WILD[m]) and (up or not new & FLAGS[m]):
                    out.append([i, list(cells)])
        return out

    def opts(self, e):
        """글로 고르는 물음의 보기."""
        s, k = e["s"], e["k"]
        p = self.p[s]
        if k == "up":
            return [a for a in ACTIONS if a not in p["up"]] + (["worker"] if e.get("worker") and p["workers"] < MAX_WORKERS else [])
        if k == "tile":
            return [e["opts"][0]] + [t for t in e["opts"][1:] if t in self.tiles[e["at"]]]
        if k == "partner":
            return [x for x in LANDS if not self.partner_ok(s, x)]
        if k == "uni":
            return [u if u != "kind" else f"kind:{i}" for u in UNIS if self.uni_ok(s, u) for i in (self.kindleft if u == "kind" else [""])]
        if k == "posture":
            return [x for x in e["opts"] if self.spots(s, x)]
        if k == "bonus":
            full = self.covered(s)
            return [str(c) for c in BONUS[p["map"]] if c not in full]
        if k in ("trade", "fame"):
            return ["x"] * (p["x"] > 0) + ["money"] * (p["money"] >= 5)
        if k == "treat":
            return ["pay"] if p["money"] >= 2 else []
        if k == "clever":
            return list(e["opts"]) if p["money"] >= e.get("fee", 0) else []
        if k == "gift":
            return ["pay"] if p["money"] >= self.donation(s) else []
        if k == "glided":
            return ["rep", "appeal"] + (["kiosk"] if self.spots(s, "kiosk") else [])
        if k == "pilfer":
            return ["card"] * bool(p["hand"]) + ["money"] * (p["money"] >= 5)
        return e.get("opts", [])

    # 카드를 고른 뒤
    def _drop(self, s, ids):
        for c in ids:
            self.p[s]["hand"].remove(c)
            self.discard.append(c)

    def _pick_toss(self, s, ids, e):
        self._drop(s, ids)

    def _pick_sell(self, s, ids, e):
        self._drop(s, ids)
        if ids:
            self.gain(s, "money", 4 * len(ids))

    _pick_sun = _pick_sell

    def _pick_harbor(self, s, ids, e):
        self._drop(s, ids)
        self.gain(s, "money", 3)

    def _pick_cut(self, s, ids, e):
        self._drop(s, ids)
        self.cur["cut"] = True

    def _pick_swap(self, s, ids, e):
        self._drop(s, ids)
        self._ask(s, "market")

    def _pick_pick1(self, s, ids, e):
        self._drop(s, ids)
        self._ask(s, "snap", kind="s")

    def _pick_pouch(self, s, ids, e):
        for c in ids:
            self.p[s]["hand"].remove(c)  # 주머니에 든 카드는 돌아오지 않는다
        self.p[s]["pouch"] += len(ids)
        if ids:
            self.gain(s, "appeal", 2 * len(ids))

    def _pick_glide(self, s, ids, e):
        self._drop(s, ids)
        for c in ids:
            c = self.C[c]
            for _ in range((c["sp"] if c["t"] == "animal" else c.get("icons", [])).count("sea") + (c["t"] == "project" and c["icon"] == "sea")):
                self._ask(s, "glided")

    def _pick_show(self, s, ids, e):
        self.p[s]["hand"] += ids
        self.discard += [c for c in e["ids"] if c not in ids]
        self._note("gain", s, r="draw", n=len(ids))

    def _pick_pet(self, s, ids, e):
        self.discard.remove(ids[0])
        self.p[s]["hand"] += ids
        self._note("gain", s, r="draw", n=1)

    def _pick_snap(self, s, ids, e):
        self._take(s, ids[0])
        if self.phase == "income" or self.cur and self.cur["a"] == "animals":
            self._refill()

    def _pick_take(self, s, ids, e):
        if ids:
            self._take(s, ids[0])
            if self.phase == "income":
                self._refill()
        else:
            self.gain(s, "draw")

    def _pick_dig(self, s, ids, e):
        for c in ids:
            if c in self.display:
                self._toss(self.display.index(c))
                self._refill()
            else:
                self._drop(s, [c])
                self.gain(s, "draw")

    def _pick_shark(self, s, ids, e):
        for c in ids:
            self._toss(self.display.index(c))
        self.gain(s, "appeal", sum(self.C[c]["appeal"] for c in ids) // 2)

    def _pick_mark(self, s, ids, e):
        for c in ids:
            self.marks[c] = s
            self._note("mark", s, card=c)

    def _pick_market(self, s, ids, e):
        for c in ids:
            self._pay(s, self.sponsor_level(s, self.C[c]))
            self.p[s]["cubes"] -= e.get("cube", 0)
            self._play_sponsor(s, self.C[c])

    def _pick_final(self, s, ids, e):
        for f in ids:
            self.p[s]["finals"].remove(f)

    def _pick_movein(self, s, ids, e):
        p = self.p[s]
        b = p["build"][e["b"]]
        sp = KINDS[b["k"]]["sp"]
        if sum(self.C[c]["hall"][sp] for c in ids) > self.space(s, sp):
            raise Illegal("자리가 모자라요.")
        for c in ids:
            next(x for x in p["build"] if c in x["in"])["in"].remove(c)
            b["in"].append(c)

    def _pick_symb(self, s, ids, e):
        for c in ids:
            todo = [x for x in self.C[c].get("do", ()) if x[0] != "symbiosis"]
            if len(todo) > 1:
                self._ask(s, "symbone", card=c, opts=[str(i) for i, x in enumerate(self.C[c]["do"]) if x[0] != "symbiosis"])
            else:
                self.effects(s, todo, self.C[c])

    def _pick_exped(self, s, ids, e):
        if not ids:
            self._do(s, ["scuba3"])
            return
        self.p[s]["played"].remove(ids[0])
        self.discard.append(ids[0])
        for i in self.C[ids[0]]["icons"]:
            self.p[s]["icons"][i] -= 1
        self.p[s]["wild"].pop(ids[0], None)
        self.gain(s, "cons")

    def _pick_variant(self, s, ids, e):
        if len({VARIANTS[v]["a"] for v in ids}) < 2:
            raise Illegal("서로 다른 행동의 특기로 골라 주세요.")
        self.p[s]["variants"] = list(ids)

    # 글을 고른 뒤
    def _on_map(self, s, v, e, _):
        self.p[s]["map"] = RULE[v]
        self._start_map(s)

    def _on_pick(self, s, v, e, _):
        self.draft["hands"][s].remove(v)
        self.draft["got"][s].append(v)
        if len({len(h) for h in self.draft["hands"]}) == 1:
            self._pass_draft()

    def _on_up(self, s, a, e, _):
        if a == "worker":
            self.gain(s, "worker")
        else:
            self.p[s]["up"].append(a)
            self._note("up", s, a=a)

    def _on_tile(self, s, t, e, _):
        if t in ("money", "appeal"):
            self.gain(s, t, 5 if t == "money" else 1)
        else:
            self.tiles[e["at"]].remove(t)
            self._note("tile", s, tile=t)
            self.effects(s, TILES[t]["do"])

    def _on_partner(self, s, v, e, _):
        self._partner(s, v)

    def _on_uni(self, s, v, e, _):
        uni, _, kind = v.partition(":")
        self._uni(s, uni, kind)

    def _on_posture(self, s, v, e, _):
        self._ask(s, "build", kind=v)

    def _on_boost(self, s, v, e, _):
        order = self.p[s]["order"]
        order.remove(e["a"])
        order.insert(0 if v == "1" else 4, e["a"])
        self._note("boost", s, a=e["a"])

    def _on_clever(self, s, a, e, _):
        self._pay(s, e.get("fee", 0))
        order = self.p[s]["order"]
        order.remove(a)
        order.insert(0, a)
        self._note("boost", s, a=a)

    def _on_mult(self, s, a, e, _):
        self.p[s]["mult"][a] = self.p[s]["mult"].get(a, 0) + 1

    def _on_pilfer(self, s, v, e, _):
        to, p = self.p[e["to"]], self.p[s]
        if v == "money":
            p["money"] -= 5
            to["money"] += 5
        else:
            to["hand"].append(p["hand"].pop(self.rng.randrange(len(p["hand"]))))
        self._note("rob", e["to"], v=s, r=v)

    def _on_trade(self, s, v, e, _):
        p = self.p[s]
        if v == "x":
            p["x"] -= 1
            self.gain(s, "money", 5)
        else:
            self._pay(s, 5)
            self.gain(s, "x")

    def _on_fame(self, s, v, e, _):
        self.p[s][v] -= 1 if v == "x" else 5
        self.gain(s, "rep")

    def _on_treat(self, s, v, e, _):
        self._pay(s, 2)
        self.gain(s, "appeal")

    def _on_gift(self, s, v, e, _):
        self._donate(s)

    def _on_based(self, s, v, e, _):
        self.spare.remove(v)
        self.p[s]["hand"].append(v)
        self._note("gain", s, r="draw", n=1)

    def _on_shift(self, s, v, e, _):
        self.p[s]["used"][v] -= 1

    def _on_waza(self, s, v, e, _):
        self.p[s]["waza"] = v
        self._do(s, ["seek", v])

    def _on_bonus(self, s, v, e, _):
        self._do(s, BONUS[self.p[s]["map"]][int(v)])

    def _on_glided(self, s, v, e, _):
        self._do(s, ["free", "kiosk"] if v == "kiosk" else [v, 2 if v == "appeal" else 1])

    def _on_symbone(self, s, v, e, _):
        card = self.C[e["card"]]
        self._do(s, card["do"][int(v)], card)

    def _drop_dead(self):
        """그사이에 고를 것이 없어진 물음을 지운다."""
        keep = []
        for e in self.pend:
            s, k = e["s"], e["k"]
            if k == "count":
                # 정원사: 공짜 쉼터를 지은 뒤에 센다
                if not any(x["s"] == s for x in keep):
                    self.gain(s, "appeal", sum(b["k"] == "pavilion" for b in self.p[s]["build"]))
                    continue
            elif k == "final":
                if len(self.p[s]["finals"]) < 2:
                    continue
            elif k in ("build", "put"):
                if not self.spots(s, e["kind"]):
                    if k == "put":
                        self.p[s]["build"].append({"k": e["kind"], "cells": e["was"], "in": e["in"]})
                    continue
            elif k in ("cutdown", "move"):
                if not self.targets(e):
                    continue
            elif k == "grow":
                if not self.grows(s):
                    continue
            else:
                pool = self.pool(e)
                if pool and k == "take" and not pool[0]:
                    self.gain(s, "draw")
                    continue
                if pool and k == "exped":
                    pass
                elif not (pool[0] and pool[2]) if pool else not self.opts(e):
                    continue
            keep.append(e)
        self.pend = keep

    # ── 차례 흐름 ─────────────────────────────────────
    def _settle(self):
        while True:
            self._drop_dead()
            if self.pend or self.over:
                return
            s = self.turn
            if self.phase == "start":
                self._refill()
                self.phase = "play"
                return
            if self.phase == "break":
                self._mid_break()
                continue
            if self.phase == "income":
                self.phase = "play"
                if self.last is None and any(self.score(q) >= self.goal for q in range(self.players)):
                    self.last = self.players
                    self._note("last")
                return
            if self.phase == "final":
                self._finish()
                return
            if self.cur:
                if not self.cur["end"]:
                    return
                self._close(s)
                continue
            if self.allow:
                return
            if self.free:
                now = self.free.pop(0)
                if now.get("back") and self.p[s]["x"] >= MAX_X:
                    self._to_first(s, now["only"][0])
                    continue
                self.allow = now
                self._note("again", s)
                return
            if not self.acted:
                return
            self._end_turn(s)

    def _close(self, s):
        cur, p = self.cur, self.p[s]
        a, own = cur["a"], cur["own"]
        if a == "animals":
            self._end_animals(s)
        self.cur, self.acted = None, True
        if own is None and p["mult"].get(a):
            # 배수 표식: 카드를 옮기지 않고 한 번 더
            p["mult"][a] -= 1
            self.free.insert(0, {"only": [a], "hold": 1})
            return
        self._to_first(s, a, own)
        self._flush()

    def _end_turn(self, s):
        p = self.p[s]
        if p["venom"] and not self.cured:
            lost = min(2, p["money"])
            p["money"] -= lost
            self._note("sick", s, n=lost)
        self.acted = self.cured = self.sold = self.camo = False
        self._refill()
        self.rounds += 1
        if self.last is not None:
            self.last -= 1
            if self.last <= 0:
                self.phase = "final"
                if not self.first10:
                    for q in range(self.players):
                        self._ask(q, "final", n=1)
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

    def _mid_break(self):
        self.phase, self.brk = "income", 0
        self._note("break")
        self.partners = [x for x in LANDS if not all(x in p["partners"] for p in self.p)]
        self.unis = [x for x in self._uni_kinds() if not all(x in p["unis"] for p in self.p)]
        for i in (0, 1):
            if self.display[i]:
                self._toss(i)
        self._refill()
        for p in self.p:
            p["used"], p["venom"], p["tight"], p["mult"] = {}, [], {}, {}
        for i in range(self.players):
            s = (self.turn - 1 + i) % self.players
            p = self.p[s]
            self.gain(s, "money", self.earn(s))
            for slot in p["slots"]:
                if MAPS[p["map"]]["slots"][slot].get("every"):
                    for e in MAPS[p["map"]]["slots"][slot]["do"]:
                        if e[0] == "clever":
                            for _ in range(e[1]):
                                self._ask(s, "clever", opts=list(ACTIONS))
                        else:
                            self._do(s, e)
            for id in p["played"]:
                self.effects(s, self.C[id].get("income"))

    def earn(self, s):
        """휴식 때 늘 들어오는 돈: 매력, 매점, 지도."""
        total = income(self.p[s]["appeal"]) + self.kiosks(s)
        if self.rule(s) == "5":
            total += len(self.covered(s) & set(NEAR[self.spot(s)[0]]))
        if self.rule(s) == "7" and set(self.spot(s)) <= self.covered(s):
            total += sum(b["k"] == "kiosk" for b in self.p[s]["build"])
        return total

    def kiosks(self, s):
        """매점 수입: 맞닿은 볼거리, 쉼터, 특별관, 동물이 사는 우리마다 1."""
        p, total = self.p[s], 0
        for k in p["build"]:
            if k["k"] == "kiosk":
                near = NEAR[k["cells"][0]]
                total += sum(1 for b in p["build"] if (b["in"] or b["k"][0] != "e") and b["k"] != "kiosk" and any(c in near for c in b["cells"]))
        return total

    # ── 마지막 계산 ───────────────────────────────────
    def _land(self, s):
        """(덮은 칸, 덮었거나 건물에 닿은 칸, 지을 수 있는 땅)"""
        full = self.covered(s)
        return full, full | {n for b in self.p[s]["build"] for n in AROUND[tuple(b["cells"])]}, GROUND[self.p[s]["map"]]

    def measure(self, s, id):
        p, have = self.p[s], self.icons(s)
        zoo = [self.C[c] for c in p["played"] if c[0] == "a"]
        if id in ("big", "small"):
            return sum(band(a) == id[0].upper().replace("B", "L") for a in zoo)
        if id in ("sci", "rock", "water"):
            return have.get(id, 0)
        if id == "support":
            return len(p["support"])
        if id == "rep":
            return p["rep"]
        if id == "sponsors":
            return sum(c[0] == "s" for c in p["played"])
        if id in ("plan", "empty"):
            full, near, ground = self._land(s)
            if id == "empty":
                return len(ground - full)
            return (WATER[p["map"]] <= near) + (ROCK[p["map"]] <= near) + (EDGE & ground <= full) + (ground <= full)
        if id == "ahead":
            other = self.icons((s - 1) % self.players)
            return sum(have.get(i, 0) > other.get(i, 0) for i in SPECIES)
        if id == "aheadland":
            q = (s - 1) % self.players
            other = self.icons(q)
            # 협력 동물원은 한 번 더 센다
            return sum(have.get(i, 0) + p["partners"].count(i) > other.get(i, 0) for i in LANDS)
        if id == "shapes":
            return len({KINDS[b["k"]]["shape"] for b in p["build"]})
        if id in ("onelands", "onekind"):
            done = {self.C[c]["icon"] for c in p["support"] if self.C[c].get("base")}
            return max((have.get(i, 0) for i in (LANDS if id == "onelands" else SPECIES) if i not in done), default=0)
        if id == "picnic":
            return min(sum(b["k"] == k for b in p["build"]) for k in ("kiosk", "pavilion"))
        return sum(1 if k in ("rep", "calm") else n for c in p["played"] for k, n in self.C[c].get("need", {}).items())

    def final_points(self, s, id):
        f, n = FINALS[id], self.measure(s, id)
        return sum(n >= t for t in (f.get("alt") if self.sea else None) or f["at"])

    def end_points(self, s, id):
        """후원 카드의 마지막 보상 (보전, 매력)."""
        p, have, e = self.p[s], self.icons(s), self.C[id]["end"]
        full, near, ground = self._land(s)
        m, count = p["map"], lambda k: sum(b["k"] == k for b in p["build"])
        if e.startswith("six_"):
            return int(have.get(e[4:], 0) >= 6), 0
        if e.startswith("lone_"):
            want = {"water": WATER[m], "rock": ROCK[m], "bonus": set(BONUS[m])}[e[5:]]
            return len(want - near) // 2, 0
        if e == "groups6":
            left, total = ground - full, 0
            while left:
                todo, size = [left.pop()], 0
                while todo:
                    c = todo.pop()
                    size += 1
                    more = left & set(NEAR[c])
                    left -= more
                    todo += more
                total += size // 6
            return total, 0
        if e == "roomy":
            empty = ground - full
            return min(3, sum(b["k"] == "kiosk" and len(empty & set(NEAR[b["cells"][0]])) >= 3 for b in p["build"])), 0
        if e == "tunnel":
            tube = next((b for b in p["build"] if b["k"] == "u279"), None)
            n = sum(b["k"][:4] == "aqua" and not AROUND[tuple(tube["cells"])].isdisjoint(b["cells"]) for b in p["build"]) if tube else 0
            return 0, (0, 3, 5)[n]
        if e == "mascot":
            return 0, 2 * sum(q["appeal"] > p["appeal"] for q in self.p)
        appeal = {"x_appeal": p["x"], "full": 5 * (ground <= full), "pairs": 2 * min(3, have.get("rock", 0), have.get("water", 0)), "pouched": min(5, p["pouch"])}
        if e in appeal:
            return 0, appeal[e]
        return int({
            "sci": (have.get("sci", 0) >= 3) + (have.get("sci", 0) >= 6), "bears": (have.get("bear", 0) >= 3) + (have.get("bear", 0) >= 6),
            "uni3": len(p["unis"]) >= 3, "species5": sum(have.get(i, 0) > 0 for i in SPECIES) >= 5, "lands5": all(have.get(i, 0) for i in LANDS),
            "kiosk5": count("kiosk") >= 5, "tiny5": sum(b["k"] == "e1" and bool(b["in"]) and self.rooms(b, s) == 1 for b in p["build"]) >= 5,
            "support5": len(p["support"]) >= 5, "rep9": p["rep"] >= 9, "border": EDGE & ground <= full, "water_link": WATER[m] <= near,
            "rock_link": ROCK[m] <= near, "donate3": p["gifts"] >= 3, "bonus_all": set(BONUS[m]) <= full}[e]), 0

    def _finish(self):
        self.result = []
        for s in range(self.players):
            p, before, rows = self.p[s], self.score(s), []
            for c in p["played"]:
                if self.C[c].get("end") and self.C[c]["end"] != "mascot":
                    cons, appeal = self.end_points(s, c)
                    rows.append({"id": c, "cons": cons, "appeal": appeal})
            rows += [{"id": f, "n": self.measure(s, f), "cons": self.final_points(s, f), "appeal": 0} for f in p["finals"]]
            self.result.append({"before": before, "rows": rows})
        for p, r in zip(self.p, self.result):
            p["cons"] += sum(x["cons"] for x in r["rows"])
            p["appeal"] = min(MAX_APPEAL, p["appeal"] + sum(x["appeal"] for x in r["rows"]))
        last = [(s, c, self.end_points(s, c)[1]) for s, p in enumerate(self.p) for c in p["played"] if self.C[c].get("end") == "mascot"]
        for s, c, n in last:
            self.p[s]["appeal"] = min(MAX_APPEAL, self.p[s]["appeal"] + n)
            self.result[s]["rows"].append({"id": c, "cons": 0, "appeal": n})
        for s, r in enumerate(self.result):
            r["score"] = self.score(s)
        rank = [(self.result[s]["score"], len(self.p[s]["support"])) for s in range(self.players)]
        self.winners = [s for s in range(self.players) if rank[s] == max(rank)]
        self.over = True
        self._note("end")

    # ── 화면과 NPC ────────────────────────────────────
    def waiting(self):
        if self.over:
            return []
        return sorted({e["s"] for e in self.pend}) or [self.turn]

    def playable(self, s, id):
        """손이나 진열대의 카드를 낼 때의 값과, 낼 수 없는 까닭(힘은 빼고)."""
        c, p = self.C[id], self.p[s]
        fee = self.fee(s, id)
        if c["t"] == "animal":
            cost = self.animal_cost(s, c, fee)
            no = self.needs(s, c) or ("" if self.houses(s, c) else "알맞은 빈 우리가 없어요.")
            size = 0
        else:
            cost, no, size = fee, self.sponsor_ok(s, c) or "", self.sponsor_level(s, c)
        return {"cost": cost, "no": no or ("" if cost <= p["money"] else f"돈이 {cost} 필요해요."), "size": size}

    def ranking(self):
        if not self.over:
            return None
        return [((s in self.winners, r["score"]), f"{r['score']}점") for s, r in enumerate(self.result)]

    def view(self, seat):
        players = []
        for s, p in enumerate(self.p):
            q = {k: p[k] for k in ("money", "x", "rep", "appeal", "cons", "order", "up", "variants", "played", "map", "build", "workers", "used", "partners",
                                   "unis", "slots", "support", "icons", "tok", "wild", "cubes", "pouch", "waza", "venom", "tight", "mult")}
            q.update(hand=len(p["hand"]), finals=len(p["finals"]), score=self.score(s), income=self.earn(s))
            players.append(q)
        me = self._mine(seat) if seat is not None else None
        return {"n": self.n, "turn": self.turn, "wait": self.waiting(), "phase": self.phase, "players": players, "me": me,
                "display": self.display, "marks": self.marks, "deck": len(self.deck), "base": self.base, "projects": self.projects,
                "tiles": {str(k): v for k, v in self.tiles.items()}, "partners": self.partners, "unis": self.unis, "kindleft": self.kindleft,
                "brk": self.brk, "brkmax": BREAK[self.players], "goal": self.goal, "sea": self.sea,
                "cur": self.cur and {k: self.cur.get(k) for k in ("a", "own", "power", "left", "did", "plus")}, "allow": self.allow, "last": self.last,
                "ev": self.ev, "log": self.log, "result": getattr(self, "result", None), "over": self.over}

    def _mine(self, s):
        p = self.p[s]
        ask = next((dict(e) for e in self.pend if e["s"] == s), None)
        if ask:
            k, pool = ask["k"], self.pool(ask)
            if pool:
                ask["pool"], ask["lo"], ask["hi"] = pool
            elif k in ("build", "put"):
                ask["spots"] = self.spots(s, ask["kind"])
            elif k in ("cutdown", "move"):
                ask["rooms"] = self.targets(ask)
            elif k == "grow":
                ask["grow"] = self.grows(s)
            else:
                ask["opts"] = self.opts(ask)
        me = {"hand": p["hand"], "ask": ask, "limit": self.limit(s), "finals": [{"id": f, "n": self.measure(s, f), "cons": self.final_points(s, f)} for f in p["finals"]],
              "tally": {c: self.tally(s, self.C[c]) for c in [b["id"] for b in self.base + self.projects] + p["hand"] + [c for c in self.display if c]
                        if c[0] == "p" and self.C[c]["kind"] != "release"}, "near": self.near(s)}
        cards = [c for c in p["hand"] + [c for c in self.display if c] if c[0] != "p"]
        me["play"] = {c: self.playable(s, c) for c in cards}
        me["house"] = {c: self.houses(s, self.C[c]) for c in cards if c[0] == "a"}
        if s == self.turn and not self.over and self.phase == "play" and not self.pend:
            o = self.owner(s)
            me["sides"] = self.sides(s)
            me["power"] = {a: [self.limit_of(s, a, self.power(s, a, x)) for x in range(p["x"] + 1)] for a in ACTIONS}
            me["base"] = {a: [self.power(s, a, x) for x in range(p["x"] + 1)] for a in ACTIONS}
            me["alt"] = {a: self.alt(o, a) for a in ACTIONS}
            me["up"] = self.p[o]["up"]
            me["snapat"] = self.snap_at(s)
            me["donate"] = self.donation(s)
            me["tasks"] = {t: self.task_cost(s, t) for t in TASKS}
            me["partner"] = [x for x in LANDS if not self.partner_ok(s, x, me["alt"]["assoc"] == 1)]
            me["uni"] = [u for u in UNIS if self.uni_ok(s, u, me["alt"]["assoc"] == 1 and "assoc" in me["up"])]
            me["kinds"] = []
            for k in self.kinds(s):
                top = self.cur["left"] if self.cur else self.limit_of(s, "build", self.power(s, "build", p["x"]))
                got = self.build_ok(s, k, top)
                wild = self.wild_ok(s) and not (isinstance(got, tuple) and got[1] != "plain")
                spots = self.spots(s, k, wild=int(wild))
                me["kinds"].append({"k": k, "size": KINDS[k]["size"], "no": got if isinstance(got, str) else "", "cost": 2 * KINDS[k]["size"] if isinstance(got, str) else got[0],
                                    "how": "" if isinstance(got, str) else got[1], "spots": spots})
            me["levels"] = {}
            for t in [b["id"] for b in self.base + self.projects] + p["hand"] + self.near(s):
                if t[0] == "p":
                    me["levels"][t] = [[a for a in p["played"] if a[0] == "a" and self.level_ok(s, t, i, a) is not None] if self.C[t]["kind"] == "release"
                                       else self.level_ok(s, t, i) is not None for i in range(3)]
        return me

    def bot(self, seat, level, rng, waited):
        from . import _arknova_bot
        return _arknova_bot.choose(self, seat, level, rng)

    def bot_delay(self):
        big = any(e["k"] in ("break", "play", "support", "release") for e in self.ev)
        return 3.2 if big else 2.2
