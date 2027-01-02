"""다도해 개척기: 섬에 길과 마을을 짓고 물건을 바꾸며 겨루는 2~6인 게임의 규칙.

확장은 옵션으로 켠다.
  sea  : 뱃길 (배, 바깥 섬, 보물섬, 이무기)
  town : 고을과 장수 (물품, 고을 발전, 장수, 도적떼, 계책)
다섯 명부터는 섬이 넓어지고, 차례마다 맞은편 사람도 짓기를 한다.

좌표: 육각 칸의 중심은 (2q+r, 3r), 꼭짓점은 그 둘레의 정수점이다.
화면에서는 x에 √3/2, y에 1/2을 곱해 그린다.
"""
import copy
import time

from .base import BaseGame, Illegal

RES = ("bamboo", "clay", "cotton", "rice", "stone")
GOODS = ("silk", "brass", "paper")
GOOD_OF = {"cotton": "silk", "stone": "brass", "bamboo": "paper"}
KO = {
    "bamboo": "대나무", "clay": "흙", "cotton": "목화", "rice": "쌀", "stone": "돌",
    "silk": "비단", "brass": "놋쇠", "paper": "한지",
}
TRACKS = {"market": "silk", "office": "brass", "school": "paper"}
TRACK_KO = {"market": "장터", "office": "관아", "school": "서당"}

COST = {
    "road": {"bamboo": 1, "clay": 1},
    "ship": {"bamboo": 1, "cotton": 1},
    "village": {"bamboo": 1, "clay": 1, "cotton": 1, "rice": 1},
    "city": {"rice": 2, "stone": 3},
    "scroll": {"cotton": 1, "rice": 1, "stone": 1},
    "wall": {"clay": 2},
    "guard": {"cotton": 1, "stone": 1},
    "promote": {"cotton": 1, "stone": 1},
    "wake": {"rice": 1},
}
LIMIT = {"road": 15, "ship": 15, "village": 5, "city": 4, "wall": 3}
BUILD_KO = {"road": "길", "ship": "배", "village": "마을", "city": "고을"}

# 기본판의 두루마리
SCROLL_KO = {"jangseung": "장승", "paths": "길닦기", "harvest": "풍년", "corner": "매점", "feast": "마을 잔치"}
SCROLLS = {"jangseung": 14, "paths": 2, "harvest": 2, "corner": 2, "feast": 5}
SCROLLS_WIDE = {"jangseung": 20, "paths": 3, "harvest": 3, "corner": 3, "feast": 5}

# '고을과 장수'의 계책
PLAN_KO = {
    "ferry": "나루터", "levy": "사재기", "tribute": "공물", "broker": "큰손",
    "muster": "출정", "spy": "암행", "goblinfire": "도깨비불", "banquet": "환갑잔치", "sabotage": "훼방",
    "canal": "물길", "quarry": "채석", "paths": "길닦기", "together": "두레", "rampart": "성돌",
    "tiler": "기와 장인", "drill": "훈련", "fortune": "윷점", "stele": "비석",
    "port": "교역선", "stall": "객주", "defect": "귀순", "detour": "길막이", "plot": "계략", "survey": "풍수",
}
# 세 더미 모두 18장
PLANS = {
    "market": {"ferry": 2, "levy": 4, "tribute": 2, "broker": 2, "port": 2, "stall": 6},
    "office": {"muster": 2, "spy": 3, "goblinfire": 2, "banquet": 2, "sabotage": 2, "defect": 2, "detour": 2,
               "plot": 2, "stele": 1},
    "school": {"canal": 2, "quarry": 2, "paths": 2, "together": 2, "rampart": 1, "tiler": 2, "drill": 2,
               "fortune": 2, "survey": 2, "stele": 1},
}
FIXED_NUMS = (None, 2, 6, 8, 12)  # 풍수로 바꿀 수 없는 숫자
HAND_PLANS = 4
RAID_STEPS = 7
ASK = 40  # 막바지에 남의 차례에 답해야 할 때 주는 시간(초)

CORNERS = ((0, -2), (1, -1), (1, 1), (0, 2), (-1, 1), (-1, -1))
NEAR = ((2, 0), (1, 3), (-1, 3), (-2, 0), (-1, -3), (1, -3))

# 본섬의 땅 수: 맵 넓이 선택(원작대로, 넓게, 아주 넓게)에 따라. 원작은 네 명까지 19칸, 다섯 명부터 30칸.
SIZES = {False: (19, 24, 30), True: (30, 37, 44)}

# 열쇠는 (본섬의 땅 수, 뱃길). M은 본섬, 다른 글자는 바깥 섬, 점은 바다. 홀수 줄은 반 칸 오른쪽으로 밀린다.
# 판마다 하나를 골라 좌우, 위아래로 뒤집어 쓴다.
MAPS = {
    (19, False): [
        ["MMMM", "MMMM", ".MMMM", ".MMMM", "..MMM"],
        ["..MM", ".MMM", ".MMMM", "MMMM", ".MMMM", "..MM"],
    ],
    (30, False): [
        ["..MMMM", ".MMMMM", ".MMMMMM", "MMMMMM", ".MMMMM", "..MMMM"],
        ["MMMM", "MMMMM", ".MMMMM", ".MMMMM", "..MMMMM", "..MMMM", "...MM"],
    ],
    (19, True): [
        ["AAA.BBB", "A.....B", "...MM..", "..MMM..", "..MMMM.", ".MMMM..", "..MMMM.", "..MM...", "C.....D", "CC...DD"],
        ["AAA.BBB", ".....BB", ".MMMM..", ".MMMM..", "..MMMM.", "..MMMM.", "...MMM.", "CC.....", "C...DDD"],
    ],
    (30, True): [
        ["AAA..BBB", "A.....BB", "..MMMM..", ".MMMMM..", ".MMMMMM.", "MMMMMM..", ".MMMMM..", "..MMMM..",
         "CC.....D", "CCC..DDD"],
        ["AAA..BBB", ".....BBB", ".MMMM...", ".MMMMM..", "..MMMMM.", "..MMMMM.", "...MMMMM", "...MMMM.",
         "....MM..", "CCC...DD", "CC....DD"],
    ],
    (24, False): [
        ["..MMM", ".MMMM", ".MMMMM", "MMMMM", ".MMMM", "..MMM"],
        ["MMMM", "MMMMM", ".MMMMM", ".MMMM", "..MMM", "...MMM"],
    ],
    (37, False): [
        ["..MMMM", ".MMMMM", ".MMMMMM", "MMMMMMM", ".MMMMMM", ".MMMMM", "..MMMM"],
        ["MMMM", "MMMMM", ".MMMMM", ".MMMMMM", "..MMMMM", "..MMMMM", "...MMMM", "...MMM"],
    ],
    (44, False): [
        ["..MMMM", ".MMMMM", ".MMMMMM", "MMMMMMM", ".MMMMMMM", ".MMMMMM", "..MMMMM", "..MMMM"],
        ["MMMMM", "MMMMMM", ".MMMMMM", ".MMMMMM", "..MMMMMM", "..MMMMM", "...MMMMM", "...MMMMM"],
    ],
    (24, True): [
        ["AAA.BBB", "A.....B", "...MMM.", "..MMMM.", "..MMMMM", ".MMMMM.", "..MMMM.", "..MMM..", "C.....D", "CC...DD"],
        ["AAA.BBB", ".....BB", ".MMMM..", "MMMMM..", ".MMMMM.", ".MMMM..", "...MMM.", "...MMM.", "CC.....", "C...DDD"],
    ],
    (37, True): [
        ["AAA..BBB", "A.....BB", "..MMMM..", ".MMMMM..", ".MMMMMM.", "MMMMMMM.", ".MMMMMM.", ".MMMMM..", "..MMMM..",
         "C......D", "CCC..DDD"],
        ["AAA..BBB", ".....BBB", ".MMMM...", ".MMMMM..", "..MMMMM.", ".MMMMMM.", "..MMMMM.", "..MMMMM.", "...MMMM.",
         "...MMM..", "CCC....D", "CC...DDD"],
    ],
    (44, True): [
        ["AAA..BBB.", "A......BB", "...MMMM..", "..MMMMM..", "..MMMMMM.", ".MMMMMMM.", ".MMMMMMM.", ".MMMMMM..",
         "..MMMMM..", "..MMMM...", "CC.....D.", "CCC...DDD"],
        ["AAA...BBB", "......BBB", ".MMMMM...", ".MMMMMM..", "..MMMMMM.", "..MMMMMM.", "..MMMMMM.", "..MMMMM..",
         "...MMMMM.", "...MMMMM.", "CCC......", "CC...DDDD"],
    ],
}
# 본섬의 땅, 가운데 숫자(2와 12를 뺀 나머지)의 개수, 2와 12의 개수, 항구
LAND = {
    19: ({"bamboo": 4, "cotton": 4, "rice": 4, "clay": 3, "stone": 3, "mud": 1}, (2, ()), 1, ["any"] * 4),
    24: ({"bamboo": 5, "cotton": 5, "rice": 5, "clay": 4, "stone": 4, "mud": 1}, (2, (4, 5, 6, 9, 10)), 1, ["any"] * 5),
    30: ({"bamboo": 6, "cotton": 6, "rice": 6, "clay": 5, "stone": 5, "mud": 2}, (3, ()), 2, ["any"] * 5 + ["cotton"]),
    37: ({"bamboo": 7, "cotton": 7, "rice": 7, "clay": 7, "stone": 7, "mud": 2}, (3, (3, 4, 5, 6, 8, 9, 10)), 2,
         ["any"] * 6 + ["cotton"]),
    44: ({"bamboo": 9, "cotton": 8, "rice": 8, "clay": 8, "stone": 8, "mud": 3}, (4, (4, 5, 9, 10, 11)), 2,
         ["any"] * 7 + ["rice"]),
}


def spread(counts):
    return [k for k, n in counts.items() for _ in range(n)]


class Board:
    """변하지 않는 지도: 칸, 꼭짓점, 변, 항구."""

    def __deepcopy__(self, memo):
        return self

    def __init__(self, rng, size, sea):
        self.sea = sea
        fx, fy = rng.choice((1, -1)), rng.choice((1, -1))
        cells = {
            (fx * (2 * x + y % 2), fy * 3 * y): ch
            for y, row in enumerate(rng.choice(MAPS[size, sea])) for x, ch in enumerate(row) if ch != "." or sea
        }
        self.tiles = [{"x": x, "y": y, "zone": ch} for (x, y), ch in cells.items()]
        self.at = {(t["x"], t["y"]): i for i, t in enumerate(self.tiles)}
        self._terrain(rng, size)
        self._graph()
        self.harbors = self._harbors(rng, size)

    def _around(self, i):
        t = self.tiles[i]
        return [self.at[p] for dx, dy in NEAR if (p := (t["x"] + dx, t["y"] + dy)) in self.at]

    def _terrain(self, rng, size):
        main = [i for i, t in enumerate(self.tiles) if t["zone"] == "M"]
        outer = [i for i, t in enumerate(self.tiles) if t["zone"] not in "M."]
        land, (each, more), ends, _ = LAND[size]
        kinds = spread(land)
        nums = [2, 12] * ends + [n for n in (3, 4, 5, 6, 8, 9, 10, 11) for _ in range(each)] + list(more)
        if size >= 30:
            far = spread({"gold": 3, "bamboo": 3, "clay": 3, "cotton": 3, "rice": 3, "stone": 3})
            far_nums = [2, 12, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11]
        else:
            far = spread({"gold": 2, "bamboo": 2, "clay": 3, "cotton": 2, "rice": 2, "stone": 3})
            far_nums = [2, 12, 3, 4, 4, 5, 5, 6, 8, 9, 9, 10, 10, 11]
        rng.shuffle(kinds)
        rng.shuffle(far)
        for t in self.tiles:
            t["num"] = None
            t["kind"] = "sea"
        for i, k in [*zip(main, kinds), *zip(outer, far)]:
            self.tiles[i]["kind"] = k
        # 많이 나오는 6과 8은 서로 붙지 않고, 보물섬에도 놓이지 않게 먼저 자리를 잡는다.
        fields = ([i for i in main if self.tiles[i]["kind"] != "mud"], nums), (outer, far_nums)
        for spots, pool in fields:
            rng.shuffle(pool)
            del pool[len(spots):]
        while True:
            hot = set()
            for spots, pool in fields:
                free = [i for i in spots if self.tiles[i]["kind"] != "gold"]
                rng.shuffle(free)
                want = len(hot) + sum(n in (6, 8) for n in pool)
                for i in free:
                    if len(hot) < want and not hot.intersection(self._around(i)):
                        hot.add(i)
                if len(hot) < want:
                    break
            else:
                break
        for spots, pool in fields:
            big, rest = [n for n in pool if n in (6, 8)], [n for n in pool if n not in (6, 8)]
            for i in spots:
                self.tiles[i]["num"] = (big if i in hot else rest).pop()

    def _graph(self):
        self.verts, self.vat = [], {}
        self.vtiles, self.edges, self.eat, self.etiles = [], [], {}, []
        for i, t in enumerate(self.tiles):
            ids = []
            for dx, dy in CORNERS:
                p = (t["x"] + dx, t["y"] + dy)
                if p not in self.vat:
                    self.vat[p] = len(self.verts)
                    self.verts.append(p)
                    self.vtiles.append([])
                ids.append(self.vat[p])
                self.vtiles[self.vat[p]].append(i)
            t["v"] = ids
            t["e"] = []
            for k in range(6):
                pair = tuple(sorted((ids[k], ids[(k + 1) % 6])))
                if pair not in self.eat:
                    self.eat[pair] = len(self.edges)
                    self.edges.append(pair)
                    self.etiles.append([])
                e = self.eat[pair]
                self.etiles[e].append(i)
                t["e"].append(e)
        self.vedges = [[] for _ in self.verts]
        for e, (a, b) in enumerate(self.edges):
            self.vedges[a].append(e)
            self.vedges[b].append(e)
        land = [t["kind"] != "sea" for t in self.tiles]
        self.vland = [any(land[i] for i in ts) for ts in self.vtiles]
        self.eland = [any(land[i] for i in ts) for ts in self.etiles]
        self.esea = [self.sea and (len(ts) < 2 or not all(land[i] for i in ts)) for ts in self.etiles]
        self.zone = [
            next((self.tiles[i]["zone"] for i in ts if self.tiles[i]["zone"] != "."), None) for ts in self.vtiles
        ]

    def _harbors(self, rng, size):
        """본섬 바닷가를 한 바퀴 돌며 고르게 항구를 놓는다."""
        coast = {
            e for e, ts in enumerate(self.etiles)
            if sum(self.tiles[i]["kind"] != "sea" for i in ts) == 1
            and any(self.tiles[i]["zone"] == "M" for i in ts)
        }
        ring = [min(coast)]
        v = self.edges[ring[0]][1]
        while True:
            e = next((e for e in self.vedges[v] if e in coast and e != ring[-1]), None)
            if e is None or e == ring[0]:
                break
            ring.append(e)
            v = sum(self.edges[e]) - v
        kinds = list(RES) + LAND[size][3]
        rng.shuffle(kinds)
        start = rng.randrange(len(ring))
        return [
            {"e": ring[(start + k * len(ring) // len(kinds)) % len(ring)], "kind": kind}
            for k, kind in enumerate(kinds)
        ]


class Game(BaseGame):
    title = "다도해 개척기"
    based_on = "카탄"
    summary = "섬에 길과 마을을 짓고, 물건을 바꾸며 먼저 점수를 채워요."
    category, minutes = "strategy", 80
    min_players = 2
    max_players = 6
    stall, due, crops = None, None, 0  # 이 값이 생기기 전에 맡겨 둔 판도 이어지게
    # 막바지 제한 시간. rest는 since에 남아 있던 차례의 시간(초), asked는 다른 사람의 답을 기다리기 시작한 때
    rush, rest, since, asked, clock_no = False, 0, 0, None, 0
    pace = 1.2  # NPC가 다음에 움직이기까지의 틈(초)
    options = [
        {"id": "sea", "label": "뱃길 확장 (배와 바깥 섬)", "type": "bool", "default": False},
        {"id": "town", "label": "고을과 장수 확장 (발전과 도적떼)", "type": "bool", "default": False},
        {"id": "size", "label": "맵 넓이", "type": "choice", "default": 0, "choices": [
            {"value": 0, "label": "원작대로"}, {"value": 1, "label": "넓게"}, {"value": 2, "label": "아주 넓게"}]},
        {"id": "clock", "label": "막바지 차례 제한 시간", "type": "choice", "default": 1, "choices": [
            {"value": 1, "label": "알맞게"}, {"value": 60, "label": "1분"}, {"value": 120, "label": "2분"},
            {"value": 180, "label": "3분"}, {"value": 0, "label": "없음"}]},
        {"id": "goal", "label": "목표 점수", "type": "choice", "default": 0,
         "choices": [{"value": 0, "label": "원작대로"}] + [{"value": n, "label": f"{n}점"} for n in range(7, 19)]},
    ]

    def setup(self):
        players = self.n = self.players
        self.sea, self.town = self.options["sea"], self.options["town"]
        self.goal = self.options["goal"] or (16 if self.sea and self.town else 14 if self.sea else 13 if self.town else 10)
        self.wide = players > 4
        self.board = Board(self.rng, SIZES[self.wide][self.options.get("size", 0)], self.sea)
        self.bank = {r: 24 if self.wide else 19 for r in RES}
        self.bank.update({g: (18 if self.wide else 12) if self.town else 0 for g in GOODS})
        self.hand = [dict.fromkeys(RES + GOODS, 0) for _ in range(players)]
        self.road = {}  # 변 -> (사람, "road"|"ship")
        self.house = {}  # 꼭짓점 -> {"seat", "city", "wall", "crown"}
        self.guards = {}  # 꼭짓점 -> {"seat", "level", "on", "fresh", "up"}
        mud = [i for i, t in enumerate(self.board.tiles) if t["kind"] == "mud"]
        self.robber = mud[0]
        self.pirate = None
        if self.sea:
            free = [i for i, t in enumerate(self.board.tiles)
                    if t["kind"] == "sea" and all(self.board.tiles[j]["kind"] == "sea" for j in self.board._around(i))]
            self.pirate = self.rng.choice(free or [i for i, t in enumerate(self.board.tiles) if t["kind"] == "sea"])
        # 두루마리 / 계책
        self.deck = spread(SCROLLS_WIDE if self.wide else SCROLLS)
        self.rng.shuffle(self.deck)
        self.plan_decks = {t: spread(c) for t, c in PLANS.items()}
        for d in self.plan_decks.values():
            self.rng.shuffle(d)
        self.cards = [[] for _ in range(players)]
        self.fresh = [[] for _ in range(players)]
        self.army = [0] * players
        self.stele = [0] * players
        self.hero = [0] * players
        self.isles = [set() for _ in range(players)]
        self.level = [dict.fromkeys(TRACKS, 0) for _ in range(players)]
        self.crown = dict.fromkeys(TRACKS)  # 명소 주인
        self.stall = None  # 객주가 앉은 칸과 주인 (칸, 사람)
        self.due = None  # 도적떼와 계책을 다 처리한 뒤 나눠 줄 주사위 합
        self.crops = 0  # 재료를 나눠 준 횟수
        self.raid = 0
        self.raids = 0
        self.route_owner = self.army_owner = None
        self.routes = [0] * players
        # 차례
        self.first = self.rng.randrange(players)
        order = [(self.first + i) % players for i in range(players)]
        self.queue = order + order[::-1]
        self.setup_at = None
        self.turn = self.actor = self.queue[0]
        self.partner = False
        self.stage = "setup"  # setup -> roll -> main
        self.pending = []
        self.offer = None
        self.dice = None
        self.event = None
        self.round = 0
        self.log = []
        self.rolls = 0
        self.throw = 50  # 주사위를 던진 세기. 보이는 모습만 바꾸고 눈에는 영향이 없다
        self.shows = []  # 화면이 움직임으로 보여 줄 최근 일
        self.show_id = 0
        self.gains = None  # 마지막 주사위로 얻은 것
        self._reset_turn()
        self.say(f"@{self.first}부터 자리를 잡아요.")

    # ── 도움 ──────────────────────────────────────────────
    def say(self, text):
        self.log.append(text)
        del self.log[:-60]

    def show(self, kind, **data):
        self.show_id += 1
        self.shows.append({"id": self.show_id, "kind": kind, **data})
        del self.shows[:-12]

    def _reset_turn(self):
        self.played = False
        self.ship_moved = False
        self.new_ships = set()
        self.ferry = set()
        self.discount = 0
        self.free_up = 0
        self.offer = None
        self.offers = 0

    def count(self, seat):
        return sum(self.hand[seat].values())

    def gain(self, seat, kind, n):
        n = min(n, self.bank[kind])
        self.bank[kind] -= n
        self.hand[seat][kind] += n
        return n

    def pay(self, seat, cost):
        for k, n in cost.items():
            self.hand[seat][k] -= n
            self.bank[k] += n

    def has(self, seat, cost):
        return all(self.hand[seat][k] >= n for k, n in cost.items())

    def pieces(self, seat, kind):
        if kind in ("road", "ship"):
            return sum(v == (seat, kind) for v in self.road.values())
        if kind == "wall":
            return sum(h["seat"] == seat and h["wall"] for h in self.house.values())
        return sum(h["seat"] == seat and h["city"] == (kind == "city") for h in self.house.values())

    def cities(self, seat):
        return [v for v, h in self.house.items() if h["seat"] == seat and h["city"]]

    def power(self, seat):
        return sum(g["level"] for g in self.guards.values() if g["seat"] == seat and g["on"])

    def foe(self, seat, v):
        """남의 건물이나 장수가 길목을 막고 있는가."""
        return any(p and p["seat"] != seat for p in (self.house.get(v), self.guards.get(v)))

    def score(self, seat, secret=True):
        s = sum(2 if h["city"] else 1 for h in self.house.values() if h["seat"] == seat)
        s += 2 * (self.route_owner == seat) + 2 * (self.army_owner == seat)
        s += 2 * sum(v == seat for v in self.crown.values())
        s += 2 * len(self.isles[seat]) + self.hero[seat] + self.stele[seat]
        s += bool(self.stall and self.stall[1] == seat)
        if secret:
            s += (self.cards[seat] + self.fresh[seat]).count("feast")
        return s

    def waiting(self):
        """지금 움직여야 하는 자리들."""
        if self.over:
            return []
        if self.pending:
            p = self.pending[0]
            return sorted(p["need"]) if "need" in p else [p["seat"]]
        return [self.actor]

    # ── 놓을 수 있는 곳 ───────────────────────────────────
    def joins(self, seat, e, kind, without=None):
        """이 변이 내 길(배)과 이어지는가. 길과 배는 내 건물에서만 갈아탄다."""
        for v in self.board.edges[e]:
            h = self.house.get(v)
            if h and h["seat"] == seat:
                return True
            if self.foe(seat, v):
                continue
            if any(o != e and o != without and self.road.get(o) == (seat, kind) for o in self.board.vedges[v]):
                return True
        return False

    def edge_ok(self, seat, e, kind, without=None):
        b = self.board
        if e in self.road and e != without:
            return False
        if e == without:
            return False
        if not (b.eland if kind == "road" else b.esea)[e]:
            return False
        if kind == "ship" and self.pirate in b.etiles[e]:
            return False
        if self.stage == "setup":
            return self.setup_at in b.edges[e]
        return self.joins(seat, e, kind, without)

    def edge_spots(self, seat, kind, without=None):
        if (kind == "ship" and not self.sea) or (without is None and self.pieces(seat, kind) >= LIMIT[kind]):
            return []
        return [e for e in range(len(self.board.edges)) if self.edge_ok(seat, e, kind, without)]

    def village_spots(self, seat):
        b, out = self.board, []
        if self.pieces(seat, "village") >= LIMIT["village"]:
            return out
        for v in range(len(b.verts)):
            if not b.vland[v] or v in self.house or v in self.guards:
                continue
            if any(sum(b.edges[e]) - v in self.house for e in b.vedges[v]):
                continue
            if self.stage == "setup":
                if b.zone[v] == "M":
                    out.append(v)
            elif any(self.road.get(e, (None,))[0] == seat for e in b.vedges[v]):
                out.append(v)
        return out

    def city_spots(self, seat):
        if self.pieces(seat, "city") >= LIMIT["city"]:
            return []
        return [v for v, h in self.house.items() if h["seat"] == seat and not h["city"]]

    def loose_ships(self, seat):
        """한쪽 끝이 비어 있어 옮길 수 있는 배."""
        out = []
        if not self.sea or self.ship_moved:
            return out
        for e, piece in self.road.items():
            if piece != (seat, "ship") or e in self.new_ships or self.pirate in self.board.etiles[e]:
                continue
            for v in self.board.edges[e]:
                if any(p and p["seat"] == seat for p in (self.house.get(v), self.guards.get(v))):
                    continue
                if not any(o != e and self.road.get(o) == (seat, "ship") for o in self.board.vedges[v]):
                    out.append(e)
                    break
        return out

    def guard_spots(self, seat, full=False):
        if not full and sum(g["seat"] == seat and g["level"] == 1 for g in self.guards.values()) >= 2:
            return []
        return [
            v for v in range(len(self.board.verts))
            if self.board.vland[v] and v not in self.house and v not in self.guards
            and any(self.road.get(e, (None,))[0] == seat for e in self.board.vedges[v])
        ]

    def reach(self, seat, start, level):
        """장수가 내 길을 따라 갈 수 있는 곳. 더 약한 남의 장수는 밀어낸다."""
        seen, todo, out = {start}, [start], []
        while todo:
            v = todo.pop()
            for e in self.board.vedges[v]:
                if self.road.get(e, (None,))[0] != seat:
                    continue
                w = sum(self.board.edges[e]) - v
                if w in seen:
                    continue
                seen.add(w)
                g, h = self.guards.get(w), self.house.get(w)
                if g and g["seat"] != seat:
                    if g["level"] < level:
                        out.append(w)
                    continue
                if h and h["seat"] != seat:
                    continue
                if not g and not h:
                    out.append(w)
                todo.append(w)
        return out

    def can_promote(self, seat, g):
        lv = g["level"] + 1
        return (
            g["seat"] == seat and lv <= 3 and not g["up"]
            and (lv < 3 or self.level[seat]["office"] >= 3)
            and sum(o["seat"] == seat and o["level"] == lv for o in self.guards.values()) < 2
        )

    def ready(self, seat):
        return [v for v, g in self.guards.items() if g["seat"] == seat and g["on"] and not g["fresh"]]

    def rate(self, seat, kind):
        """은행에 몇 장을 내야 하나를 받는가."""
        if kind in self.ferry and seat == self.actor:
            return 2
        if kind in GOODS and self.level[seat]["market"] >= 3:
            return 2
        if self.stall and self.stall[1] == seat and self.board.tiles[self.stall[0]]["kind"] == kind:
            return 2
        r = 4
        for h in self.board.harbors:
            for v in self.board.edges[h["e"]]:
                if self.house.get(v, {}).get("seat") == seat:
                    if h["kind"] == kind:
                        return 2
                    if h["kind"] == "any":
                        r = 3
        return r

    def level_cost(self, seat, track):
        n = self.level[seat][track] + 1
        return None if n > 5 else {TRACKS[track]: max(0, n - self.discount)}

    # 계책을 쓸 수 있는 자리
    def open_roads(self):
        """한쪽 끝에 같은 편 길, 건물, 장수가 하나도 없는 길과 배."""
        out = []
        for e, (s, _) in self.road.items():
            for v in self.board.edges[e]:
                mine = any(p and p["seat"] == s for p in (self.house.get(v), self.guards.get(v)))
                if not mine and not any(o != e and self.road.get(o, (None,))[0] == s for o in self.board.vedges[v]):
                    out.append(e)
                    break
        return out

    def plot_spots(self, seat):
        return [v for v, g in self.guards.items() if g["seat"] != seat
                and any(self.road.get(e, (None,))[0] == seat for e in self.board.vedges[v])]

    def stall_spots(self, seat):
        return [i for i, t in enumerate(self.board.tiles) if t["kind"] in RES
                and any(self.house.get(v, {}).get("seat") == seat for v in t["v"])]

    def card_spots(self, seat, card):
        """지도에서 자리를 골라야 하는 카드의 후보. 아니면 None."""
        if card == "rampart":
            full = self.pieces(seat, "wall") >= LIMIT["wall"]
            return [] if full else [v for v in self.cities(seat) if not self.house[v]["wall"]]
        if card == "tiler":
            return self.city_spots(seat)
        if card == "stall":
            return self.stall_spots(seat)
        if card == "detour":
            return self.open_roads()
        if card == "plot":
            return self.plot_spots(seat)
        if card == "survey":
            return [i for i, t in enumerate(self.board.tiles) if t["num"] not in FIXED_NUMS]
        return None

    def options_for(self, seat):
        """지금 이 사람이 할 수 있는 일과 놓을 수 있는 자리."""
        can = {}
        if self.over or seat not in self.waiting():
            return can
        if self.stage == "setup":
            if self.setup_at is None:
                return {"village": self.village_spots(seat)}
            return {"road": self.edge_spots(seat, "road"), "ship": self.edge_spots(seat, "ship")}
        if self.pending:
            p = self.pending[0]
            if p["kind"] == "roads":
                return {k: self.edge_spots(seat, k) for k in ("road", "ship")}
            if p["kind"] == "robber":
                return {"robber": self.robber_spots()}
            if "spots" in p:
                return {p["kind"]: p["spots"]}
            return can
        if self.stage != "main":
            return can
        has = lambda what: self.has(seat, COST[what])
        for k in ("road", "ship"):
            if has(k):
                can[k] = self.edge_spots(seat, k)
        if has("village"):
            can["village"] = self.village_spots(seat)
        if has("city"):
            can["city"] = self.city_spots(seat)
        can["shipfrom"] = [e for e in self.loose_ships(seat) if self.edge_spots(seat, "ship", e)]
        if not self.town:
            can["scroll"] = bool(self.deck) and has("scroll")
            return can
        if has("wall") and self.pieces(seat, "wall") < LIMIT["wall"]:
            can["wall"] = [v for v in self.cities(seat) if not self.house[v]["wall"]]
        if has("guard"):
            can["guard"] = self.guard_spots(seat)
        if has("wake"):
            can["wake"] = [v for v, g in self.guards.items() if g["seat"] == seat and not g["on"]]
        if has("promote") or self.free_up:
            can["promote"] = [v for v, g in self.guards.items() if self.can_promote(seat, g)]
        ready = self.ready(seat)
        can["march"] = [v for v in ready if self.reach(seat, v, self.guards[v]["level"])]
        can["chase"] = [v for v in ready if self.chase_ok(v)]
        can["improve"] = [
            t for t in TRACKS
            if self.cities(seat) and (c := self.level_cost(seat, t)) is not None and self.has(seat, c)
            and self.crown_ok(seat, t)
        ]
        return can

    def chase_ok(self, v):
        return self.raids > 0 and any(t in (self.robber, self.pirate) for t in self.board.vtiles[v])

    def crown_ok(self, seat, track):
        """명소를 새로 얻게 된다면 올릴 고을이 있어야 한다."""
        if not self._takes_crown(seat, track, self.level[seat][track] + 1):
            return True
        return any(not self.house[v]["crown"] for v in self.cities(seat))

    def _takes_crown(self, seat, track, lv):
        owner = self.crown[track]
        if owner == seat or lv < 4:
            return False
        return owner is None or (lv == 5 and self.level[owner][track] < 5)

    def robber_spots(self):
        return [
            i for i, t in enumerate(self.board.tiles) if i not in (self.robber, self.pirate)
        ]

    # ── 동작 ──────────────────────────────────────────────
    def act(self, seat, data):
        kind = data.get("type")
        fn = getattr(self, f"do_{kind}", None) if isinstance(kind, str) else None
        if fn is None:
            raise Illegal("알 수 없는 동작이에요.")
        if self.over:
            raise Illegal("이미 끝난 판이에요.")
        rolls, shown, turn = self.rolls, self.show_id, (self.round, self.actor, self.partner)
        fn(seat, data)
        if kind == "timeout":  # 대신 움직이면서 이미 정리했다
            return
        self._settle()
        self._wind(self.rolls > rolls, (self.round, self.actor, self.partner) != turn)
        new = [x["kind"] for x in self.shows if x["id"] > shown]
        # 화면의 연출이 끝날 때까지 NPC가 기다릴 시간
        self.pace = 0.5 if kind in ("offer", "reply", "withdraw") else 2.9 if "card" in new else 1.6
        if self.rolls > rolls:
            self.pace = 3.2 + self.throw * 0.009 + (1.5 if "raid" in new else 0)
        if "rush" in new:
            self.pace += 2.5

    # ── 막바지 제한 시간 ──────────────────────────────────
    # 서버에는 시계가 없다. 시간이 되면 화면들이 {"type": "timeout"}으로 알리고, 여기서 정말 지났는지 확인한다.
    def limit(self, whole=False):
        """한 차례에 주는 시간(초). 은행 거래와 짓기만 하는 맞은편 차례는 절반."""
        t = self.options.get("clock", 1)
        t = (120 if self.town else 90) if t == 1 else t
        return t // 2 if self.partner and not whole else t

    def rush_at(self):
        return -(-self.goal * 3 // 5)

    def _wind(self, rolled, passed):
        """동작이 끝날 때마다 시계를 맞춘다. 다른 사람의 답을 기다리는 동안 차례의 시간은 멈춘다."""
        if self.over or self.stage == "setup" or not self.options.get("clock", 1):
            return
        now = time.time()
        if not self.rush:
            # 숨은 점수가 드러나지 않게 모두에게 보이는 점수로만 따진다
            top = max(range(self.n), key=lambda s: self.score(s, False))
            if self.score(top, False) >= self.rush_at():
                self.rush = True
                self.show("rush", seat=top)
                self.say(f"@{top}님이 {self.score(top, False)}점! 다음 차례부터 제한 시간이 있어요.")
                if not passed:
                    self.rest = None  # 지금 차례는 그대로 마치게 둔다
        if not self.rush:
            return
        asking = self.waiting() != [self.actor]
        if passed:
            self.rest, self.since, self.asked = self.limit(), now + 2, None
        elif self.rest is not None:
            if self.asked is None:
                self.rest -= max(0, now - self.since)
            if rolled:  # 주사위가 구르는 동안은 빼 주고, 굴린 뒤에는 적어도 30초를 준다
                self.rest = max(self.rest + 3, 30)
            self.since = now
        self.asked = now if asking else None
        self.clock_no += 1

    def left(self):
        if not self.rush or self.over:
            return None
        if self.asked is not None:
            return self.asked + ASK - time.time()
        return None if self.rest is None else self.rest - max(0, time.time() - self.since)

    def do_timeout(self, seat, data):
        left = self.left()
        if left is None or left > 0.5 or data.get("no") != self.clock_no:
            return  # 여러 화면이 함께 알리므로 늦게 온 쪽은 조용히 넘긴다
        if left < -20:  # 아무도 없던 동안 지나간 시간은 다시 센다
            if self.asked is not None:
                self.asked = time.time()
            else:
                self.rest, self.since = self.limit(), time.time()
            self.clock_no += 1
            return
        late = self.waiting()
        what = "pick" if self.pending else self.stage
        for s in late:
            self.show("late", seat=s, what=what)
            self.say(f"@{s}님의 시간이 다 됐어요.")
        if self.asked is not None or what != "main":
            for s in late:
                if s in self.waiting():
                    self.auto(s)
        else:
            turn = self.actor, self.partner, self.round
            while not self.over and (self.actor, self.partner, self.round) == turn and self.waiting() == [self.actor]:
                self.auto(self.actor)

    def _settle(self):
        self._clear()
        while self.due is not None and not self.pending:
            total, self.due = self.due, None
            self._reward(total)
            self._clear()
        if self.stage != "setup" and self.score(self.actor) >= self.goal:
            self.over, self.winners = True, [self.actor]
            self.pending, self.offer = [], None
            self.say(f"@{self.actor}님이 {self.score(self.actor)}점으로 이겼어요!")

    def _clear(self):
        """더 할 것이 없는 일을 치운다."""
        while self.pending:
            p = self.pending[0]
            if "need" in p:
                p["need"] = {s: n for s, n in p["need"].items() if n > 0}
                if p["need"]:
                    break
            elif p["kind"] == "deck":
                if any(self.plan_decks.values()):
                    break
            elif p["kind"] == "port":
                if p["left"] and any(self.hand[p["seat"]][k] for k in RES):
                    break
            elif p["kind"] == "roads":
                if p["left"] and any(self.edge_spots(p["seat"], k) for k in ("road", "ship")):
                    break
            else:
                break
            self.pending.pop(0)

    def _mine(self, seat, stage="main"):
        if self.pending or seat != self.actor:
            raise Illegal("지금은 할 수 없어요." if seat == self.actor else "아직 차례가 아니에요.")
        if self.stage != stage:
            raise Illegal("주사위를 먼저 굴려 주세요." if self.stage == "roll" else "지금은 할 수 없어요.")

    def _head(self, seat, kind):
        p = self.pending[0] if self.pending else None
        if not p or p["kind"] != kind or (seat not in p["need"] if "need" in p else p["seat"] != seat):
            raise Illegal("지금은 할 수 없어요.")
        return p

    @staticmethod
    def _int(data, key, allowed):
        v = data.get(key)
        if type(v) is not int or v not in allowed:
            raise Illegal("거기에는 할 수 없어요.")
        return v

    @staticmethod
    def _cards(value, kinds=RES + GOODS):
        if not isinstance(value, dict):
            raise Illegal("카드를 골라 주세요.")
        out = {}
        for k, n in value.items():
            if k not in kinds or type(n) is not int or not 0 <= n <= 99:
                raise Illegal("카드를 다시 골라 주세요.")
            if n:
                out[k] = n
        return out

    def _kind(self, data, kinds):
        k = data.get("kind")
        if k not in kinds:
            raise Illegal("종류를 골라 주세요.")
        return k

    def _other(self, seat, data, allowed=None):
        t = data.get("target")
        if type(t) is not int or t == seat or not 0 <= t < self.n or (allowed is not None and t not in allowed):
            raise Illegal("상대를 골라 주세요.")
        return t

    @staticmethod
    def words(cards):
        return ", ".join(f"{KO[k]} {n}" for k, n in cards.items() if n)

    # 짓기
    def do_build(self, seat, data):
        what = data.get("what")
        if not isinstance(what, str) or what not in BUILD_KO:
            raise Illegal("무엇을 지을지 골라 주세요.")
        if self.stage == "setup":
            return self._build_setup(seat, what, data)
        free = bool(self.pending) and self.pending[0]["kind"] == "roads" and what in ("road", "ship")
        if free:
            self._head(seat, "roads")
        else:
            self._mine(seat)
            if not self.has(seat, COST[what]):
                raise Illegal("재료가 모자라요.")
        spots = (
            self.edge_spots(seat, what) if what in ("road", "ship")
            else self.village_spots(seat) if what == "village" else self.city_spots(seat)
        )
        at = self._int(data, "at", spots)
        if free:
            self.pending[0]["left"] -= 1
        else:
            self.pay(seat, COST[what])
        self._put(seat, what, at)
        self.say(f"@{seat}님이 {BUILD_KO[what]}{'을' if what in ('road', 'village', 'city') else '를'} 놓았어요.")

    def _put(self, seat, what, at):
        if what in ("road", "ship"):
            self.road[at] = (seat, what)
            if what == "ship":
                self.new_ships.add(at)
        elif what == "village":
            self.house[at] = {"seat": seat, "city": False, "wall": False, "crown": None}
            zone = self.board.zone[at]
            if self.stage != "setup" and zone != "M" and zone not in self.isles[seat]:
                self.isles[seat].add(zone)
                self.say(f"@{seat}님이 새 섬에 닿았어요. (+2점)")
        else:
            self.house[at]["city"] = True
        self._routes()

    def _build_setup(self, seat, what, data):
        if seat != self.actor:
            raise Illegal("아직 차례가 아니에요.")
        if self.setup_at is None:
            if what != "village":
                raise Illegal("마을부터 놓아 주세요.")
            at = self._int(data, "at", self.village_spots(seat))
            self._put(seat, "village", at)
            second = len(self.queue) <= self.n
            if second:
                self.house[at]["city"] = self.town
                for i in self.board.vtiles[at]:
                    if self.board.tiles[i]["kind"] in RES:
                        self.gain(seat, self.board.tiles[i]["kind"], 1)
            self.setup_at = at
            return
        if what not in ("road", "ship"):
            raise Illegal("마을에 이어서 길을 놓아 주세요.")
        self._put(seat, what, self._int(data, "at", self.edge_spots(seat, what)))
        self.setup_at = None
        self.queue.pop(0)
        if self.queue:
            self.turn = self.actor = self.queue[0]
        else:
            self.turn = self.actor = self.first
            self.stage = "roll"
            self.round = 1
            self._reset_turn()
            self.say("자리를 다 잡았어요. 이제 시작!")

    def do_moveship(self, seat, data):
        self._mine(seat)
        src = self._int(data, "from", self.loose_ships(seat))
        dst = self._int(data, "at", self.edge_spots(seat, "ship", src))
        del self.road[src]
        self.road[dst] = (seat, "ship")
        self.ship_moved = True
        self._routes()
        self.say(f"@{seat}님이 배를 옮겼어요.")

    def do_done(self, seat, data):
        """공짜 길이나 교역을 그만둔다."""
        port = bool(self.pending) and self.pending[0]["kind"] == "port"
        self._head(seat, "port" if port else "roads")["left"] = [] if port else 0

    # 주사위
    def do_roll(self, seat, data):
        self._mine(seat, "roll")
        power = data.get("power")
        self.throw = power if type(power) is int and 0 <= power <= 100 else 50
        self._roll(self.rng.randint(1, 6), self.rng.randint(1, 6))

    def _roll(self, red, white):
        seat = self.actor
        self.stage = "main"
        self.dice = [red, white]
        self.rolls += 1
        self.gains = None
        total = red + white
        self.say(f"@{seat}님이 {total}을 굴렸어요.")
        if self.town:
            self.event = self.rng.choice(["raid"] * 3 + list(TRACKS))
            if self.event == "raid":
                self.raid += 1
                if self.raid == RAID_STEPS:
                    self._raid()
            else:
                self._draws(self.event, red)
        self.due = total

    def _reward(self, total):
        seat = self.actor
        if total == 7:
            need = {
                s: self.count(s) // 2 for s in range(self.n)
                if self.count(s) > 7 + 2 * self.pieces(s, "wall")
            }
            if need:
                self.pending.append({"kind": "discard", "need": need, "to": None})
            if not self.town or self.raids:
                self.pending.append({"kind": "robber", "seat": seat, "all": False})
            else:
                self.say("도적떼가 처음 오기 전까지 도깨비는 움직이지 않아요.")
        else:
            self._produce(total)

    def _produce(self, total):
        want = [dict.fromkeys(RES + GOODS, 0) for _ in range(self.n)]
        gold = {}
        for i, t in enumerate(self.board.tiles):
            if t["num"] != total or i == self.robber:
                continue
            for v in t["v"]:
                h = self.house.get(v)
                if not h:
                    continue
                k, n = t["kind"], 2 if h["city"] else 1
                if k == "gold":
                    gold[h["seat"]] = gold.get(h["seat"], 0) + n
                elif self.town and h["city"] and k in GOOD_OF:
                    want[h["seat"]][k] += 1
                    want[h["seat"]][GOOD_OF[k]] += 1
                else:
                    want[h["seat"]][k] += n
        got = [{} for _ in range(self.n)]
        for k in RES + GOODS:
            seats = [s for s in range(self.n) if want[s][k]]
            # 모자라면 한 사람 몫일 때만 남은 만큼 준다.
            if sum(want[s][k] for s in seats) > self.bank[k] and len(seats) > 1:
                self.say(f"{KO[k]} 카드가 모자라 아무도 받지 못했어요.")
                continue
            for s in seats:
                if n := self.gain(s, k, want[s][k]):
                    got[s][k] = n
        self.gains = got
        self.crops += 1
        for s, g in enumerate(got):
            if g:
                self.say(f"@{s}님: {self.words(g)}")
        if self.town:
            for s in range(self.n):
                if self.level[s]["school"] >= 3 and not got[s] and s not in gold:
                    gold[s] = 1
        self._choose(gold)

    def _choose(self, need):
        left = sum(self.bank[r] for r in RES)
        for s in need:
            need[s] = min(need[s], left)
            left -= need[s]
        if any(need.values()):
            self.pending.append({"kind": "gold", "need": need})

    def do_gold(self, seat, data):
        p = self._head(seat, "gold")
        cards = self._cards(data.get("cards"), RES)
        if sum(cards.values()) != p["need"][seat]:
            raise Illegal(f"{p['need'][seat]}장을 골라 주세요.")
        if any(self.bank[k] < n for k, n in cards.items()):
            raise Illegal("은행에 그만큼 없어요.")
        for k, n in cards.items():
            self.gain(seat, k, n)
        del p["need"][seat]
        self.show("take", to=seat, cards=cards)
        self.say(f"@{seat}님이 골라 받았어요: {self.words(cards)}")

    def do_discard(self, seat, data):
        p = self._head(seat, "discard")
        cards = self._cards(data.get("cards"))
        if sum(cards.values()) != p["need"][seat]:
            raise Illegal(f"{p['need'][seat]}장을 골라 주세요.")
        if not self.has(seat, cards):
            raise Illegal("가진 카드만 고를 수 있어요.")
        n = p["need"].pop(seat)
        if p["to"] is None:
            self.pay(seat, cards)
            self.show("drop", seat=seat, n=n)
            self.say(f"@{seat}님이 {n}장을 버렸어요.")
        else:
            for k, c in cards.items():
                self.hand[seat][k] -= c
                self.hand[p["to"]][k] += c
            self.show("steal", to=p["to"], target=seat, n=n)
            self.say(f"@{seat}님이 @{p['to']}님에게 {n}장을 주었어요.")

    # 도깨비와 이무기
    def do_robber(self, seat, data):
        p = self._head(seat, "robber")
        at = self._int(data, "at", self.robber_spots())
        self.pending.pop(0)
        if self.board.tiles[at]["kind"] == "sea":
            self.pirate = at
            who = {self.road[e][0] for e in self.board.tiles[at]["e"] if self.road.get(e, (0, ""))[1] == "ship"}
            self.say(f"@{seat}님이 이무기를 옮겼어요.")
        else:
            self.robber = at
            who = {self.house[v]["seat"] for v in self.board.tiles[at]["v"] if v in self.house}
            self.say(f"@{seat}님이 도깨비를 옮겼어요.")
        who = sorted(s for s in who if s != seat and self.count(s))
        if p["all"]:
            for s in who:
                self._steal(seat, s)
        elif len(who) == 1:
            self._steal(seat, who[0])
        elif who:
            self.pending.insert(0, {"kind": "steal", "seat": seat, "from": who})

    def do_steal(self, seat, data):
        p = self._head(seat, "steal")
        target = self._other(seat, data, p["from"])
        self.pending.pop(0)
        self._steal(seat, target)

    def _steal(self, seat, target, n=1):
        n = min(n, self.count(target))
        for _ in range(n):
            k = self.rng.choice(spread(self.hand[target]))
            self.hand[target][k] -= 1
            self.hand[seat][k] += 1
        if n:
            self.show("steal", to=seat, target=target, n=n)
            self.say(f"@{seat}님이 @{target}님의 카드 {n}장을 가져갔어요.")

    # 거래
    def do_bank(self, seat, data):
        self._mine(seat)
        kinds = RES + GOODS if self.town else RES
        give, get = data.get("give"), data.get("get")
        if give not in kinds or get not in kinds or give == get:
            raise Illegal("바꿀 카드를 골라 주세요.")
        r = self.rate(seat, give)
        if self.hand[seat][give] < r:
            raise Illegal(f"{KO[give]} {r}장이 필요해요.")
        if not self.bank[get]:
            raise Illegal("은행에 그 카드가 없어요.")
        self.pay(seat, {give: r})
        self.gain(seat, get, 1)
        self.show("bank", seat=seat, give={give: r}, get={get: 1})
        self.say(f"@{seat}님이 은행에서 {KO[give]} {r}장을 {KO[get]} 1장으로 바꿨어요.")

    def _terms(self, seat, data):
        """seat가 내놓을 것과 받을 것."""
        kinds = RES + GOODS if self.town else RES
        give, get = self._cards(data.get("give"), kinds), self._cards(data.get("get"), kinds)
        if not give or not get:
            raise Illegal("줄 카드와 받을 카드를 모두 골라 주세요.")
        if set(give) & set(get):
            raise Illegal("같은 카드를 주고받을 수는 없어요.")
        if not self.has(seat, give):
            raise Illegal("가진 카드만 줄 수 있어요.")
        return give, get

    def do_offer(self, seat, data):
        self._mine(seat)
        if self.partner:
            raise Illegal("맞은편 차례에는 은행하고만 바꿀 수 있어요.")
        give, get = self._terms(seat, data)
        self.offers += 1
        self.offer = {"id": self.offers, "give": give, "get": get, "replies": {}}
        self.say(f"@{seat}님의 제안: {self.words(give)} → {self.words(get)}")

    def _offer(self, data):
        if not self.offer or data.get("id") != self.offer["id"]:
            raise Illegal("제안이 바뀌었거나 끝났어요.")
        return self.offer

    def do_reply(self, seat, data):
        o = self._offer(data)
        if seat == self.actor:
            raise Illegal("내 제안이에요.")
        answer = data.get("answer")
        if answer == "yes":
            if not self.has(seat, o["get"]):
                raise Illegal("줄 카드가 모자라요.")
            o["replies"][seat] = {"answer": "yes"}
        elif answer in ("no", "none"):  # none은 "그 카드가 없어요". 참말인지는 따지지 않는다
            o["replies"][seat] = {"answer": answer}
        elif answer == "counter":
            give, get = self._terms(seat, data)
            o["replies"][seat] = {"answer": "counter", "give": give, "get": get}
        else:
            raise Illegal("답을 골라 주세요.")

    def do_deal(self, seat, data):
        self._mine(seat)
        o = self._offer(data)
        target = self._other(seat, data)
        r = o["replies"].get(target, {"answer": "no"})
        if r["answer"] in ("no", "none"):
            raise Illegal("그 사람은 아직 받아들이지 않았어요.")
        give, get = (r["get"], r["give"]) if r["answer"] == "counter" else (o["give"], o["get"])
        if data.get("seen") != {"give": give, "get": get}:
            raise Illegal("상대의 답이 바뀌었어요. 다시 확인해 주세요.")
        if not self.has(seat, give):
            raise Illegal("줄 카드가 모자라요.")
        if not self.has(target, get):
            raise Illegal("상대에게 그 카드가 없어요.")
        for k, n in give.items():
            self.hand[seat][k] -= n
            self.hand[target][k] += n
        for k, n in get.items():
            self.hand[target][k] -= n
            self.hand[seat][k] += n
        self.offer = None
        self.show("trade", seat=seat, target=target, give=give, get=get)
        self.say(f"@{seat}님과 @{target}님이 바꿨어요: {self.words(give)} ↔ {self.words(get)}")

    def do_withdraw(self, seat, data):
        self._mine(seat)
        self.offer = None

    # 두루마리
    def do_scroll(self, seat, data):
        self._mine(seat)
        if self.town:
            raise Illegal("이 확장에서는 두루마리 대신 계책을 써요.")
        if not self.deck:
            raise Illegal("두루마리가 다 떨어졌어요.")
        if not self.has(seat, COST["scroll"]):
            raise Illegal("재료가 모자라요.")
        self.pay(seat, COST["scroll"])
        self.fresh[seat].append(self.deck.pop())
        self.say(f"@{seat}님이 두루마리를 샀어요.")

    def do_play(self, seat, data):
        card = data.get("card")
        if self.pending or seat != self.actor or self.stage not in ("roll", "main"):
            raise Illegal("지금은 쓸 수 없어요.")
        if card not in self.cards[seat] or card == "feast":
            raise Illegal("이번 차례에 산 두루마리는 다음 차례부터 쓸 수 있어요."
                       if card in self.fresh[seat] and card != "feast" else "그 카드는 쓸 수 없어요.")
        if self.town:
            if (card == "fortune") != (self.stage == "roll"):
                raise Illegal("윷점은 주사위를 굴리기 전에만 쓸 수 있어요." if card == "fortune"
                           else "주사위를 굴린 뒤에 쓸 수 있어요.")
        elif self.played:
            raise Illegal("두루마리는 한 차례에 하나만 쓸 수 있어요.")
        self.cards[seat].remove(card)
        getattr(self, f"_card_{card}")(seat, data)
        self.offer = None
        if self.town:
            track = next(t for t, c in PLANS.items() if card in c)
            self.plan_decks[track].insert(0, card)
        else:
            self.played = True

    def _used(self, seat, card):
        self.show("card", seat=seat, card=card)
        self.say(f"@{seat}님이 '{(PLAN_KO if self.town else SCROLL_KO)[card]}' 카드를 썼어요.")

    def _card_jangseung(self, seat, data):
        self._used(seat, "jangseung")
        self.army[seat] += 1
        best = self.army[self.army_owner] if self.army_owner is not None else 2
        if self.army[seat] > best and self.army_owner != seat:
            self.army_owner = seat
            self.say(f"@{seat}님이 장승을 가장 많이 세웠어요. (+2점)")
        self.pending.insert(0, {"kind": "robber", "seat": seat, "all": False})

    def _card_paths(self, seat, data):
        if not any(self.edge_spots(seat, k) for k in ("road", "ship")):
            raise Illegal("길을 놓을 곳이 없어요.")
        self._used(seat, "paths")
        self.pending.insert(0, {"kind": "roads", "seat": seat, "left": 2})

    def _card_harvest(self, seat, data):
        cards = self._cards(data.get("cards"), RES)
        if sum(cards.values()) != min(2, sum(self.bank[r] for r in RES)):
            raise Illegal("두 장을 골라 주세요.")
        if any(self.bank[k] < n for k, n in cards.items()):
            raise Illegal("은행에 그만큼 없어요.")
        self._used(seat, "harvest")
        for k, n in cards.items():
            self.gain(seat, k, n)
        self.show("take", to=seat, cards=cards)

    def _collect(self, seat, kind, most):
        got = 0
        for s in range(self.n):
            if s != seat:
                n = min(most, self.hand[s][kind])
                self.hand[s][kind] -= n
                self.hand[seat][kind] += n
                got += n
                if n:
                    self.show("trade", seat=s, target=seat, give={kind: n}, get={})
        self.say(f"@{seat}님이 {KO[kind]} {got}장을 모았어요.")

    def _card_corner(self, seat, data):
        k = self._kind(data, RES)
        self._used(seat, "corner")
        self._collect(seat, k, 99)

    # 계책
    def _card_levy(self, seat, data):
        k = self._kind(data, RES)
        self._used(seat, "levy")
        self._collect(seat, k, 2)

    def _card_tribute(self, seat, data):
        k = self._kind(data, GOODS)
        self._used(seat, "tribute")
        self._collect(seat, k, 1)

    def _card_ferry(self, seat, data):
        k = self._kind(data, RES + GOODS)
        self._used(seat, "ferry")
        self.ferry.add(k)

    def _peek(self, seat, target, what, n):
        """상대의 패를 보고 n장을 고른다. 내용은 seat에게만 보인다."""
        self.pending.insert(0, {"kind": "peek", "seat": seat, "target": target, "what": what, "left": n})

    def _card_broker(self, seat, data):
        t = self._other(seat, data)
        if self.score(t, False) <= self.score(seat, False):
            raise Illegal("나보다 점수가 높은 사람에게만 쓸 수 있어요.")
        if not self.count(t):
            raise Illegal("그 사람에게는 카드가 없어요.")
        self._used(seat, "broker")
        self._peek(seat, t, "hand", min(2, self.count(t)))

    def do_peek(self, seat, data):
        p = self._head(seat, "peek")
        t = p["target"]
        if p["what"] == "plans":
            card = data.get("card")
            if card not in self.cards[t]:
                raise Illegal("가져올 계책을 골라 주세요.")
            self.cards[t].remove(card)
            self.cards[seat].append(card)
            self.say(f"@{seat}님이 @{t}님의 계책 하나를 가져갔어요.")
        else:
            cards = self._cards(data.get("cards"))
            if sum(cards.values()) != p["left"] or not self.has(t, cards):
                raise Illegal(f"{p['left']}장을 골라 주세요.")
            self._hand_over(t, seat, cards)
            self.show("steal", to=seat, target=t, n=p["left"])
            self.say(f"@{seat}님이 @{t}님의 카드 {p['left']}장을 골라 가져갔어요.")
        self.pending.pop(0)

    def _hand_over(self, giver, taker, cards):
        for k, n in cards.items():
            self.hand[giver][k] -= n
            self.hand[taker][k] += n

    def _card_port(self, seat, data):
        if not any(self.hand[seat][k] for k in RES):
            raise Illegal("건넬 재료가 없어요.")
        self._used(seat, "port")
        self.pending.insert(0, {"kind": "port", "seat": seat, "left": [s for s in range(self.n) if s != seat]})

    def do_port(self, seat, data):
        """한 사람에게 재료를 건네고 물품을 받는다. 물품은 그 사람이 고른다."""
        p = self._head(seat, "port")
        t, k = self._other(seat, data, p["left"]), self._kind(data, RES)
        if not self.hand[seat][k]:
            raise Illegal("그 재료가 없어요.")
        p["left"].remove(t)
        if not any(self.hand[t][g] for g in GOODS):
            self.say(f"@{t}님에게는 물품이 없어 @{seat}님이 재료를 돌려받았어요.")
            return
        self.pending.insert(0, {"kind": "pay", "seat": t, "to": seat, "get": k})

    def do_pay(self, seat, data):
        p = self._head(seat, "pay")
        k = self._kind(data, GOODS)
        if not self.hand[seat][k]:
            raise Illegal("그 물품이 없어요.")
        self.pending.pop(0)
        self._hand_over(seat, p["to"], {k: 1})
        self._hand_over(p["to"], seat, {p["get"]: 1})
        self.show("trade", seat=seat, target=p["to"], give={k: 1}, get={p["get"]: 1})
        self.say(f"@{seat}님과 @{p['to']}님이 바꿨어요: {KO[k]} 1 ↔ {KO[p['get']]} 1")

    def _card_stall(self, seat, data):
        at = self._int(data, "at", self.stall_spots(seat))
        self._used(seat, "stall")
        self.stall = (at, seat)
        self.say(f"@{seat}님이 {KO[self.board.tiles[at]['kind']]} 칸에 객주를 앉혔어요. (+1점)")

    def _card_defect(self, seat, data):
        t = self._other(seat, data)
        spots = [v for v, g in self.guards.items() if g["seat"] == t]
        if not spots:
            raise Illegal("그 사람에게는 장수가 없어요.")
        self._used(seat, "defect")
        self.pending.insert(0, {"kind": "desert", "seat": t, "to": seat, "spots": spots})

    def do_desert(self, seat, data):
        p = self._head(seat, "desert")
        at = self._int(data, "at", p["spots"])
        self.pending.pop(0)
        lost, to = self.guards.pop(at), p["to"]
        self._routes()
        self.say(f"@{seat}님의 장수가 @{to}님에게 넘어갔어요.")
        held = [g["level"] for g in self.guards.values() if g["seat"] == to]
        level = next((lv for lv in (lost["level"], 1) if held.count(lv) < 2), None)
        spots = self.guard_spots(to, full=True)
        if level and spots:
            new = {**lost, "seat": to, "level": level, "fresh": True, "up": False}
            self.pending.insert(0, {"kind": "enlist", "seat": to, "spots": spots, "guard": new})

    def do_enlist(self, seat, data):
        p = self._head(seat, "enlist")
        at = self._int(data, "at", p["spots"])
        self.pending.pop(0)
        self.guards[at] = p["guard"]
        self._routes()

    def _card_detour(self, seat, data):
        at = self._int(data, "at", self.open_roads())
        self._used(seat, "detour")
        owner, what = self.road.pop(at)
        self._routes()
        self.say(f"@{seat}님이 @{owner}님의 {BUILD_KO[what]} 하나를 치웠어요.")
        if owner == seat:
            self.pending.insert(0, {"kind": "roads", "seat": seat, "left": 1})

    def _card_plot(self, seat, data):
        at = self._int(data, "at", self.plot_spots(seat))
        self._used(seat, "plot")
        self._push(at, self.guards.pop(at))
        self._routes()

    def _push(self, at, loser):
        """밀려난 장수는 이어진 빈 자리로 물러나고, 없으면 떠난다."""
        spots = [v for v in self.reach(loser["seat"], at, 0) if v not in self.guards]
        if spots:
            self.pending.insert(0, {"kind": "retreat", "seat": loser["seat"], "spots": spots, "guard": loser})
        else:
            self.say(f"@{loser['seat']}님의 장수가 물러날 곳이 없어 떠났어요.")

    def _card_survey(self, seat, data):
        spots = self.card_spots(seat, "survey")
        a, b = self._int(data, "from", spots), self._int(data, "at", spots)
        if a == b:
            raise Illegal("서로 다른 두 칸을 골라 주세요.")
        self._used(seat, "survey")
        # 지도는 판의 사본끼리 함께 쓰므로 새로 만들어 바꾼다
        self.board = copy.copy(self.board)
        tiles = self.board.tiles = [dict(t) for t in self.board.tiles]
        tiles[a]["num"], tiles[b]["num"] = tiles[b]["num"], tiles[a]["num"]
        self.say(f"@{seat}님이 숫자 {tiles[b]['num']}과 {tiles[a]['num']}의 자리를 바꿨어요.")

    def _card_muster(self, seat, data):
        mine = [g for g in self.guards.values() if g["seat"] == seat and not g["on"]]
        if not mine:
            raise Illegal("깨울 장수가 없어요.")
        self._used(seat, "muster")
        for g in mine:
            g["on"] = g["fresh"] = True

    def _card_spy(self, seat, data):
        t = self._other(seat, data)
        if not self.cards[t]:
            raise Illegal("그 사람에게는 계책이 없어요.")
        self._used(seat, "spy")
        self._peek(seat, t, "plans", 1)

    def _card_goblinfire(self, seat, data):
        if not self.raids:
            raise Illegal("도적떼가 처음 온 뒤부터 쓸 수 있어요.")
        self._used(seat, "goblinfire")
        self.pending.insert(0, {"kind": "robber", "seat": seat, "all": True})

    def _card_banquet(self, seat, data):
        mine = self.score(seat, False)
        need = {s: min(2, self.count(s)) for s in range(self.n) if s != seat and self.score(s, False) > mine and self.count(s)}
        if not need:
            raise Illegal("나보다 점수가 높고 카드가 있는 사람이 없어요.")
        self._used(seat, "banquet")
        self.pending.insert(0, {"kind": "discard", "need": need, "to": seat})

    def _card_sabotage(self, seat, data):
        mine = self.score(seat, False)
        need = {s: self.count(s) // 2 for s in range(self.n)
                if s != seat and self.score(s, False) >= mine and self.count(s) > 1}
        if not need:
            raise Illegal("나와 점수가 같거나 높고 카드가 있는 사람이 없어요.")
        self._used(seat, "sabotage")
        self.pending.insert(0, {"kind": "discard", "need": need, "to": None})

    def _bounty(self, seat, card, kind):
        tiles = {i for v, h in self.house.items() if h["seat"] == seat for i in self.board.vtiles[v]
                 if self.board.tiles[i]["kind"] == kind}
        if not tiles:
            raise Illegal(f"{KO[kind]} 칸 옆에 내 건물이 없어요.")
        self._used(seat, card)
        n = self.gain(seat, kind, 2 * len(tiles))
        self.show("take", to=seat, cards={kind: n})
        self.say(f"@{seat}님: {KO[kind]} {n}")

    def _card_canal(self, seat, data):
        self._bounty(seat, "canal", "rice")

    def _card_quarry(self, seat, data):
        self._bounty(seat, "quarry", "stone")

    def _card_together(self, seat, data):
        self._used(seat, "together")
        self.discount = 1

    def _card_rampart(self, seat, data):
        spots = [v for v in self.cities(seat) if not self.house[v]["wall"]]
        if not spots or self.pieces(seat, "wall") >= LIMIT["wall"]:
            raise Illegal("성벽을 쌓을 고을이 없어요.")
        at = self._int(data, "at", spots)
        self._used(seat, "rampart")
        self.house[at]["wall"] = True

    def _card_tiler(self, seat, data):
        cost = {"stone": 2, "rice": 1}
        if not self.has(seat, cost):
            raise Illegal("돌 2, 쌀 1이 필요해요.")
        at = self._int(data, "at", self.city_spots(seat))
        self._used(seat, "tiler")
        self.pay(seat, cost)
        self._put(seat, "city", at)

    def _card_drill(self, seat, data):
        if not any(self.can_promote(seat, g) for g in self.guards.values()):
            raise Illegal("승급할 장수가 없어요.")
        self._used(seat, "drill")
        self.free_up = 2

    def _card_fortune(self, seat, data):
        a, b = self._int(data, "red", range(1, 7)), self._int(data, "white", range(1, 7))
        self._used(seat, "fortune")
        self.throw = 50
        self._roll(a, b)

    def _draws(self, track, red):
        for k in range(self.n):
            s = (self.actor + k) % self.n
            lv = self.level[s][track]
            if lv and red <= lv + 1:
                self._draw(s, track)

    def _draw(self, seat, track):
        deck = self.plan_decks[track]
        if not deck:
            return
        card = deck.pop()
        if card == "stele":
            self.stele[seat] += 1
            self.say(f"@{seat}님이 비석을 세웠어요. (+1점)")
            return
        self.cards[seat].append(card)
        self.say(f"@{seat}님이 {TRACK_KO[track]} 계책을 얻었어요.")
        # 자기 차례인 사람은 차례를 끝낼 때까지만 네 장으로 맞추면 된다
        if len(self.cards[seat]) > HAND_PLANS and seat != self.actor:
            self.pending.append({"kind": "drop", "need": {seat: 1}})

    def do_drop(self, seat, data):
        own = not self.pending and seat == self.actor and len(self.cards[seat]) > HAND_PLANS
        p = None if own else self._head(seat, "drop")
        card = data.get("card")
        if card not in self.cards[seat]:
            raise Illegal("버릴 계책을 골라 주세요.")
        self.cards[seat].remove(card)
        self.plan_decks[next(t for t, c in PLANS.items() if card in c)].insert(0, card)
        if p:
            del p["need"][seat]

    # 고을과 장수
    def _town(self, seat, what=None):
        self._mine(seat)
        if not self.town:
            raise Illegal("이 확장을 켜지 않은 판이에요.")
        if what and not self.has(seat, COST[what]):
            raise Illegal("재료가 모자라요.")

    def do_wall(self, seat, data):
        self._town(seat, "wall")
        if self.pieces(seat, "wall") >= LIMIT["wall"]:
            raise Illegal("성벽은 세 개까지예요.")
        at = self._int(data, "at", [v for v in self.cities(seat) if not self.house[v]["wall"]])
        self.pay(seat, COST["wall"])
        self.house[at]["wall"] = True
        self.say(f"@{seat}님이 성벽을 쌓았어요.")

    def do_guard(self, seat, data):
        self._town(seat, "guard")
        at = self._int(data, "at", self.guard_spots(seat))
        self.pay(seat, COST["guard"])
        self.guards[at] = {"seat": seat, "level": 1, "on": False, "fresh": False, "up": False}
        self._routes()
        self.say(f"@{seat}님이 장수를 들였어요.")

    def do_wake(self, seat, data):
        self._town(seat, "wake")
        at = self._int(data, "at", [v for v, g in self.guards.items() if g["seat"] == seat and not g["on"]])
        self.pay(seat, COST["wake"])
        self.guards[at]["on"] = self.guards[at]["fresh"] = True
        self.say(f"@{seat}님의 장수가 나설 채비를 했어요.")

    def do_promote(self, seat, data):
        self._town(seat, None if self.free_up else "promote")
        at = self._int(data, "at", [v for v, g in self.guards.items() if self.can_promote(seat, g)])
        if self.free_up:
            self.free_up -= 1
        else:
            self.pay(seat, COST["promote"])
        self.guards[at]["level"] += 1
        self.guards[at]["up"] = True
        self.say(f"@{seat}님의 장수가 {self.guards[at]['level']}단이 되었어요.")

    def do_march(self, seat, data):
        self._town(seat)
        src = self._int(data, "from", self.ready(seat))
        g = self.guards[src]
        dst = self._int(data, "at", self.reach(seat, src, g["level"]))
        del self.guards[src]
        loser = self.guards.pop(dst, None)
        self.guards[dst] = g
        g["on"] = False
        self.say(f"@{seat}님의 장수가 움직였어요.")
        if loser:
            self._push(dst, loser)
        self._routes()

    def do_retreat(self, seat, data):
        p = self._head(seat, "retreat")
        at = self._int(data, "at", p["spots"])
        self.pending.pop(0)
        self.guards[at] = p["guard"]
        self._routes()

    def do_chase(self, seat, data):
        self._town(seat)
        at = self._int(data, "at", [v for v in self.ready(seat) if self.chase_ok(v)])
        self.guards[at]["on"] = False
        self.say(f"@{seat}님의 장수가 훼방꾼을 쫓아냈어요.")
        self.pending.insert(0, {"kind": "robber", "seat": seat, "all": False})

    def do_improve(self, seat, data):
        self._town(seat)
        track = data.get("track")
        if not isinstance(track, str) or track not in TRACKS:
            raise Illegal("발전시킬 곳을 골라 주세요.")
        if not self.cities(seat):
            raise Illegal("고을이 있어야 발전시킬 수 있어요.")
        cost = self.level_cost(seat, track)
        if cost is None:
            raise Illegal("이미 끝까지 발전했어요.")
        if not self.has(seat, cost):
            raise Illegal("물품이 모자라요.")
        if not self.crown_ok(seat, track):
            raise Illegal("명소를 올릴 고을이 없어요.")
        self.pay(seat, cost)
        self.discount = 0
        self.level[seat][track] += 1
        lv = self.level[seat][track]
        self.say(f"@{seat}님의 {TRACK_KO[track]} {lv}단계.")
        # 앞선 판정은 level을 올리기 전 기준이므로 지금 값으로 다시 본다.
        if self._takes_crown(seat, track, lv):
            for h in self.house.values():
                if h["crown"] == track:
                    h["crown"] = None
            self.crown[track] = seat
            self.say(f"@{seat}님이 {TRACK_KO[track]} 명소를 세웠어요. (+2점)")
            spots = [v for v in self.cities(seat) if not self.house[v]["crown"]]
            if len(spots) == 1:
                self.house[spots[0]]["crown"] = track
            else:
                self.pending.insert(0, {"kind": "crown", "seat": seat, "track": track, "spots": spots})

    def do_crown(self, seat, data):
        p = self._head(seat, "crown")
        at = self._int(data, "at", p["spots"])
        self.pending.pop(0)
        self.house[at]["crown"] = p["track"]

    def do_deck(self, seat, data):
        """공이 같은 사람이 계책 더미를 고른다."""
        p = self._head(seat, "deck")
        track = data.get("track")
        if not isinstance(track, str) or not self.plan_decks.get(track):
            raise Illegal("더미를 골라 주세요.")
        self.pending.remove(p)
        self._draw(seat, track)

    def do_pillage(self, seat, data):
        p = self._head(seat, "pillage")
        at = self._int(data, "at", p["spots"])
        self.pending.pop(0)
        self._ruin(at)

    def _ruin(self, v):
        h = self.house[v]
        h["city"] = h["wall"] = False
        self.say(f"@{h['seat']}님의 고을 하나가 마을로 돌아갔어요.")

    def _raid(self):
        self.raid = 0
        self.raids += 1
        foes = sum(h["city"] for h in self.house.values())
        power = [self.power(s) for s in range(self.n)]
        self.show("raid", foes=foes, power=sum(power), held=sum(power) >= foes)
        self.say(f"도적떼 침입! 도적 {foes}, 장수 {sum(power)}.")
        if sum(power) >= foes:
            top = [s for s in range(self.n) if power[s] == max(power)]
            if len(top) == 1:
                self.hero[top[0]] += 1
                self.say(f"막아 냈어요! @{top[0]}님이 으뜸 공신이에요. (+1점)")
            else:
                self.say("막아 냈어요! 공이 같은 사람들은 계책을 하나씩 받아요.")
                if any(self.plan_decks.values()):
                    order = [(self.actor + k) % self.n for k in range(self.n)]
                    self.pending += [{"kind": "deck", "seat": s} for s in order if s in top]
        else:
            weak = {s: [v for v in self.cities(s) if not self.house[v]["crown"]] for s in range(self.n)}
            weak = {s: vs for s, vs in weak.items() if vs}
            if weak:
                low = min(power[s] for s in weak)
                for s in weak:
                    if power[s] == low:
                        if len(weak[s]) == 1:
                            self._ruin(weak[s][0])
                        else:
                            self.pending.append({"kind": "pillage", "seat": s, "spots": weak[s]})
        for g in self.guards.values():
            g["on"] = g["fresh"] = False

    # 가장 긴 길
    def _length(self, seat):
        b = self.board
        mine = {e: k for e, (s, k) in self.road.items() if s == seat}

        def walk(v, used, last):
            best = 0
            if last is not None and self.foe(seat, v):
                return 0
            own = self.house.get(v, {}).get("seat") == seat
            for e in b.vedges[v]:
                if e in mine and e not in used and (last is None or own or mine[e] == last):
                    used.add(e)
                    best = max(best, 1 + walk(sum(b.edges[e]) - v, used, mine[e]))
                    used.discard(e)
            return best

        return max((walk(v, set(), None) for v in {v for e in mine for v in b.edges[e]}), default=0)

    def _routes(self):
        self.routes = [self._length(s) for s in range(self.n)]
        top = max(self.routes)
        lead = [s for s in range(self.n) if self.routes[s] == top]
        old = self.route_owner
        if top < 5:
            self.route_owner = None
        elif old not in lead:
            self.route_owner = lead[0] if len(lead) == 1 else None
        if self.route_owner != old and self.route_owner is not None:
            self.say(f"@{self.route_owner}님의 길이 가장 길어요. (+2점)")

    def do_end(self, seat, data):
        self._mine(seat)
        if self.town and len(self.cards[seat]) > HAND_PLANS:
            raise Illegal("계책은 네 장까지예요. 하나를 쓰거나 버려 주세요.")
        self.cards[seat] += self.fresh[seat]
        self.fresh[seat] = []
        for g in self.guards.values():
            g["fresh"] = g["up"] = False
        if self.wide and not self.partner:
            self.partner = True
            self.actor = (self.turn + 3) % self.n
        else:
            self.partner = False
            self.turn = self.actor = (self.turn + 1) % self.n
            self.stage = "roll"
            self.round += self.turn == self.first
        self._reset_turn()

    # ── 자리를 비운 사람 대신 최소한만 움직인다 ───────────
    def auto(self, seat):
        self.act(seat, self._plain(seat))

    def _plain(self, seat):
        """규칙에 맞는 가장 무난한 동작 하나를 고른다."""
        can, tiles = self.options_for(seat), self.board.tiles
        if self.stage == "setup":
            if self.setup_at is None:
                def worth(v):
                    return sum(6 - abs(7 - tiles[i]["num"]) for i in self.board.vtiles[v] if tiles[i]["num"])
                return {"type": "build", "what": "village", "at": max(can["village"], key=worth)}
            what = "road" if can["road"] else "ship"
            return {"type": "build", "what": what, "at": self.rng.choice(can[what])}
        if not self.pending:
            if self.stage == "main" and self.town and len(self.cards[seat]) > HAND_PLANS:
                return {"type": "drop", "card": self.cards[seat][-1]}
            return {"type": "roll" if self.stage == "roll" else "end"}
        p = self.pending[0]
        kind = p["kind"]
        if kind in ("discard", "gold"):
            pool = spread(self.hand[seat] if kind == "discard" else {r: self.bank[r] for r in RES})
            cards = {}
            for k in self.rng.sample(pool, p["need"][seat]):
                cards[k] = cards.get(k, 0) + 1
            return {"type": kind, "cards": cards}
        if kind == "robber":
            land = [i for i in can["robber"] if tiles[i]["kind"] != "sea"]
            calm = [i for i in land if not any(v in self.house for v in tiles[i]["v"])]
            return {"type": "robber", "at": self.rng.choice(calm or land)}
        if kind == "steal":
            return {"type": "steal", "target": self.rng.choice(p["from"])}
        if kind == "drop":
            return {"type": "drop", "card": self.cards[seat][-1]}
        if "spots" in p:
            return {"type": kind, "at": p["spots"][0]}
        if kind == "deck":
            return {"type": "deck", "track": next(t for t, d in self.plan_decks.items() if d)}
        if kind == "pay":
            return {"type": "pay", "kind": next(k for k in GOODS if self.hand[seat][k])}
        if kind == "peek":
            if p["what"] == "plans":
                return {"type": "peek", "card": self.cards[p["target"]][0]}
            cards = {}
            for k in spread(self.hand[p["target"]])[:p["left"]]:
                cards[k] = cards.get(k, 0) + 1
            return {"type": "peek", "cards": cards}
        return {"type": "done"}

    def bot_waiting(self):
        seats = self.waiting()
        if self.offer and not self.pending and not self.over:
            seats = seats + [s for s in range(self.n) if s not in seats and s not in self.offer["replies"]]
        return seats

    def bot(self, seat, level, rng, waited):
        from ._catan_bot import Bot
        return Bot(self, seat, level, rng).move(waited)

    def bot_delay(self):
        return self.pace

    # ── 화면 ──────────────────────────────────────────────
    def ranking(self):
        return [((s in self.winners, self.score(s, True)), f"{self.score(s, True)}점") for s in range(self.players)]

    def view(self, seat):
        """seat가 None이면 관전자. 남의 손패는 장수만 보인다."""
        b = self.board
        me = None
        if seat is not None:
            me = {
                "hand": self.hand[seat], "cards": self.cards[seat], "fresh": self.fresh[seat],
                "can": self.options_for(seat), "score": self.score(seat),
                "rates": {k: self.rate(seat, k) for k in (RES + GOODS if self.town else RES)},
                "shipto": {e: self.edge_spots(seat, "ship", e) for e in self.loose_ships(seat)}
                if seat == self.actor and self.stage == "main" and not self.pending else {},
                "marchto": {v: self.reach(seat, v, self.guards[v]["level"]) for v in self.ready(seat)}
                if seat == self.actor and self.stage == "main" and not self.pending else {},
                "costs": {t: self.level_cost(seat, t) for t in TRACKS} if self.town else None,
                "spots": {c: x for c in set(self.cards[seat]) if (x := self.card_spots(seat, c)) is not None},
            }
        pend = None
        if self.pending:
            pend = {k: v for k, v in self.pending[0].items() if k not in ("guard", "spots")}
            if pend["kind"] == "peek" and seat == pend["seat"]:
                t = pend["target"]
                pend["cards"] = self.hand[t] if pend["what"] == "hand" else self.cards[t]
        return {
            "options": self.options, "goal": self.goal, "n": self.n, "wide": self.wide,
            "board": {
                "tiles": [{k: t[k] for k in ("x", "y", "kind", "num", "v")} for t in b.tiles],
                "verts": b.verts, "edges": b.edges, "harbors": b.harbors,
            },
            "robber": self.robber, "stall": self.stall, "crops": self.crops, "pirate": self.pirate,
            "roads": [[e, s, k] for e, (s, k) in self.road.items()],
            "houses": [{"at": v, **h} for v, h in self.house.items()],
            "guards": [{"at": v, **g} for v, g in self.guards.items()],
            "bank": self.bank, "deck": len(self.deck), "raid": self.raid, "raids": self.raids,
            "raiders": sum(h["city"] for h in self.house.values()),
            "seats": [
                {
                    "score": self.score(s, self.over), "count": self.count(s),
                    "cards": len(self.cards[s]) + len(self.fresh[s]), "army": self.army[s], "route": self.routes[s],
                    "power": self.power(s), "level": self.level[s], "isles": len(self.isles[s]),
                    "hero": self.hero[s], "stele": self.stele[s],
                    "left": {k: LIMIT[k] - self.pieces(s, k) for k in BUILD_KO},
                }
                for s in range(self.n)
            ],
            "route_owner": self.route_owner, "army_owner": self.army_owner, "crown": self.crown,
            "turn": self.turn, "actor": self.actor, "partner": self.partner, "stage": self.stage,
            "setup_at": self.setup_at, "pending": pend, "waiting": self.waiting(), "played": self.played,
            "dice": self.dice, "rolls": self.rolls, "power": self.throw, "shows": self.shows, "event": self.event, "gains": self.gains, "round": self.round,
            "discount": self.discount, "free_up": self.free_up,
            "rush": self.rush, "rush_at": self.rush_at(), "limit": self.limit(True),
            "clock": None if (left := self.left()) is None else {
                "left": round(left, 1), "total": self.limit() if self.asked is None else ASK, "no": self.clock_no,
                "ask": self.asked is not None,
            },
            "offer": self.offer, "log": self.log[-25:], "over": self.over, "me": me,
        }

