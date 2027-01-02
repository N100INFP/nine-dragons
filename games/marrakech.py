"""낙타와 양탄자 규칙."""
from .base import BaseGame, Illegal

SIZE = 7
STEPS = ((-1, 0), (0, 1), (1, 0), (0, -1))  # 방향 0위 1오른쪽 2아래 3왼쪽
DIE = (1, 2, 2, 3, 3, 4)
COINS = 30
RUGS = {2: 24, 3: 15, 4: 12}


def walk(r, c, h):
    """한 칸 걷는다. 가장자리에서는 샛길을 돌아 이웃한 줄로 되돌아 들어온다. (r, c, 방향, 샛길?)

    위는 0-1, 2-3, 4-5열, 아래는 1-2, 3-4, 5-6열이 이어지고 왼쪽과 오른쪽도 마찬가지다.
    남는 줄은 오른쪽 위, 왼쪽 아래 모서리에서 이어진다.
    """
    dr, dc = STEPS[h]
    if 0 <= r + dr < SIZE and 0 <= c + dc < SIZE:
        return r + dr, c + dc, h, False
    if (r, c, h) == (0, 6, 0):
        return 0, 6, 3, True
    if (r, c, h) == (0, 6, 1):
        return 0, 6, 2, True
    if (r, c, h) == (6, 0, 2):
        return 6, 0, 1, True
    if (r, c, h) == (6, 0, 3):
        return 6, 0, 0, True
    line = c if h in (0, 2) else r
    pair = line ^ 1 if h in (0, 3) else (line + 1 if line % 2 else line - 1)
    return (r, pair, h ^ 2, True) if h in (0, 2) else (pair, c, h ^ 2, True)


def route(r, c, h, n):
    path = []
    for _ in range(n):
        r, c, h, around = walk(r, c, h)
        path.append((r, c, h, around))
    return path


# 모든 자리와 방향에서 1~4칸 걸은 도착지. NPC가 수없이 찾아본다.
LANDING = {
    (r, c, h): [p[:3] for p in route(r, c, h, 4)]
    for r in range(SIZE) for c in range(SIZE) for h in range(4)
}


class Game(BaseGame):
    """낙타를 돌리고, 주사위만큼 걷게 하고, 자릿값을 내고, 양탄자를 깐다.

    phase
      roll  turn이 방향을 정하고 주사위를 던진다
      lay   turn이 낙타 옆에 양탄자를 깐다
    """

    title = "낙타와 양탄자"
    based_on = "마라케시"
    summary = "낙타를 몰아 시장을 누비며, 양탄자를 넓게 깔아요."
    category, minutes = "light", 30
    min_players, max_players = 2, 4

    def setup(self):
        n = self.players
        # 둘이 할 때는 한 사람이 두 색을 섞어서 쓴다. owner[색] = 자리
        self.owner = [0, 1, 0, 1] if n == 2 else list(range(n))
        self.piles = []
        for s in range(n):
            mine = [c for c, o in enumerate(self.owner) if o == s]
            pile = mine * (RUGS[n] // len(mine))
            self.rng.shuffle(pile)
            self.piles.append(pile)
        self.coins = [COINS] * n
        self.out = [False] * n
        self.turn = self.rng.randrange(n)
        self.phase = "roll"
        self.camel = (3, 3, self.rng.randrange(4))
        self.rugs = []  # (색, 칸, 칸). 나중 것이 위에 있다
        self.top = {}  # 칸 -> 맨 위 양탄자의 번호
        self.events = []  # 화면에서 차례로 보여 줄 최근 일들
        self.count = 0

    # 판 읽기
    def color_at(self, cell):
        i = self.top.get(cell)
        return None if i is None else self.rugs[i][0]

    def area(self, cell):
        """cell과 변으로 이어진 같은 색 칸들. 가까운 칸부터."""
        color = self.color_at(cell)
        if color is None:
            return []
        found, seen = [cell], {cell}
        for r, c in found:
            for dr, dc in STEPS:
                p = (r + dr, c + dc)
                if p not in seen and self.color_at(p) == color:
                    seen.add(p)
                    found.append(p)
        return found

    def rent(self, seat, cell):
        """seat가 cell에 멈췄을 때 (받을 자리, 칸들). 낼 것이 없으면 (None, [])."""
        color = self.color_at(cell)
        if color is None or self.owner[color] == seat or self.out[self.owner[color]]:
            return None, []
        return self.owner[color], self.area(cell)

    def visible(self):
        count = [0] * self.players
        for cell in self.top:
            count[self.owner[self.color_at(cell)]] += 1
        return count

    def totals(self):
        seen = self.visible()
        return [0 if self.out[s] else self.coins[s] + seen[s] for s in range(self.players)]

    def places(self):
        """깔 수 있는 (칸, 칸)들. 첫 칸이 낙타와 맞닿는다."""
        r, c, _ = self.camel
        result = []
        for dr, dc in STEPS:
            a = (r + dr, c + dc)
            if not (0 <= a[0] < SIZE and 0 <= a[1] < SIZE):
                continue
            for er, ec in STEPS:
                b = (a[0] + er, a[1] + ec)
                if b == (r, c) or not (0 <= b[0] < SIZE and 0 <= b[1] < SIZE):
                    continue
                under = self.top.get(a)
                if under is None or under != self.top.get(b):  # 한 장을 통째로 덮을 수 없다
                    result.append((a, b))
        return result

    # 진행
    def act(self, seat, action):
        kind = action.get("type")
        if kind not in ("roll", "lay"):
            raise Illegal("알 수 없는 행동이에요.")
        if self.over or seat != self.turn:
            raise Illegal("아직 내 차례가 아니에요.")
        if kind != self.phase:
            raise Illegal("먼저 낙타를 움직여 주세요." if self.phase == "roll" else "양탄자를 깔 차례예요.")
        (self.roll if kind == "roll" else self.lay)(seat, action)

    def note(self, **event):
        self.count += 1
        self.events = [*self.events, {"no": self.count, **event}][-8:]

    def roll(self, seat, action):
        way, power = action.get("way"), action.get("power", 50)
        if type(way) is not int or way not in (-1, 0, 1):
            raise Illegal("낙타는 왼쪽이나 오른쪽으로만 돌 수 있어요.")
        if type(power) is not int or not 0 <= power <= 100:
            raise Illegal("다시 던져 주세요.")
        r, c, h = self.camel
        h = (h + way) % 4
        steps = self.rng.choice(DIE)  # 던진 세기는 구르는 모습만 바꾼다
        path = route(r, c, h, steps)
        self.camel = path[-1][:3]
        to, cells = self.rent(seat, self.camel[:2])
        paid = min(len(cells), self.coins[seat])
        broke = paid < len(cells)
        if to is not None:
            self.coins[seat] -= paid
            self.coins[to] += paid
        color = self.color_at(self.camel[:2])
        self.note(type="roll", seat=seat, way=way, heading=h, power=power, steps=steps, path=path,
                  to=to, cells=cells, paid=paid, out=broke,
                  own=color is not None and self.owner[color] == seat)
        if broke:
            self.out[seat] = True
            self.piles[seat] = []
            self.advance()
        else:
            self.phase = "lay"

    def lay(self, seat, action):
        cells = action.get("cells")
        try:
            a, b = ((r, c) for r, c in cells)
            ok = all(type(n) is int for n in (*a, *b))
        except (TypeError, ValueError):
            ok = False
        legal = self.places()
        if not ok or ((a, b) not in legal and (b, a) not in legal):
            raise Illegal("거기에는 깔 수 없어요.")
        color = self.piles[seat].pop()
        self.top[a] = self.top[b] = len(self.rugs)
        self.rugs.append((color, a, b))
        self.note(type="lay", seat=seat, color=color, cells=[a, b], area=len(self.area(a)))
        self.advance()

    def advance(self):
        self.phase = "roll"
        alive = [s for s in range(self.players) if not self.out[s]]
        if len(alive) > 1:
            for i in range(1, self.players + 1):
                s = (self.turn + i) % self.players
                if self.piles[s]:
                    self.turn = s
                    return
        self.over = True
        self.turn = None
        totals = self.totals()
        best = max((totals[s], self.coins[s]) for s in alive)  # 비기면 금화가 많은 쪽
        self.winners = [s for s in alive if (totals[s], self.coins[s]) == best]

    def bot(self, seat, level, rng, waited):
        from ._marrakech_npc import think
        return think(self, seat, level, rng)

    def bot_delay(self):
        """game.js의 연출 시간(rollTime, LAY)보다 조금 길게."""
        if not self.events:
            return 2.4  # 시작 화면이 지나가도록
        e = self.events[-1]
        if e["type"] == "lay":
            return 2.7 if e.get("area", 0) >= 4 else 1.9
        turns = sum(p[3] for p in e["path"])
        pay = 1.0 + 0.09 * min(len(e["cells"]), 12) + (0.5 if len(e["cells"]) >= 7 else 0) if e["to"] is not None else 0
        return 0.4 + 0.8 + 0.006 * e["power"] + 0.5 + 0.3 * e["steps"] + 0.35 * turns + pay + 0.9

    def ranking(self):
        totals = self.totals()
        return [((not self.out[s], totals[s], self.coins[s]), "파산" if self.out[s] else f"{totals[s]}점") for s in range(self.players)]

    def view(self, seat):
        """감출 것은 둘이 할 때의 양탄자 순서뿐이다. 다음 한 장의 색만 보인다."""
        choices = []
        if self.phase == "roll" and not self.over:
            r, c, h = self.camel
            for way in (-1, 0, 1):
                choices.append({"way": way, "stops": [
                    {"cell": p[:2], "rent": len(self.rent(self.turn, p[:2])[1])}
                    for p in LANDING[r, c, (h + way) % 4]
                ]})
        return {
            "phase": self.phase,
            "turn": self.turn,
            "camel": self.camel,
            "rugs": self.rugs,
            "owner": self.owner,
            "coins": self.coins,
            "visible": self.visible(),
            "totals": self.totals(),
            "left": [len(p) for p in self.piles],
            "next": [p[-1] if p else None for p in self.piles],
            "out": self.out,
            "choices": choices,
            "places": self.places() if self.phase == "lay" and not self.over else [],
            "events": self.events,
            "over": self.over,
        }
