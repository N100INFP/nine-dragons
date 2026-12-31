"""고을 잇기 NPC. 사람이 볼 수 있는 정보만 쓴다 (타일 구성은 공개, 더미 순서는 모른다).

1단계 거의 아무 데나, 2단계 바로 얻는 점수만, 3단계 앞으로 완성될 가능성을 어림하고,
4단계 들판과 상대 점수까지, 5단계 남은 타일을 세어 빈칸마다 메워질 가능성까지 따진다.
숫자는 NPC끼리 수백 판을 붙여 고른 값이다.
"""
from collections import Counter

from . import _carcassonne_board as land

# 흔들림, 상대 점수를 보는 비중, 들판, 손에 든 일꾼의 값어치
PROFILE = {
    2: (1.5, 0, 0, 0),
    3: (0.8, 0, 0.3, 1.9),
    4: (0.8, 0.5, 0.4, 2.3),
    5: (0.01, 1, 0.4, 2.8),
}


def choose(game, seat, level, rng):
    """act에 그대로 넣을 행동."""
    options = [(p, spot) for p, spots in game.moves.items()
               for spot in [None, *(spots if game.hands[seat] else [])]]
    if level <= 1:
        place = rng.choice(list(game.moves))
        spots = [k for p, k in options if p == place and k is not None]
        spot = rng.choice(spots) if spots and rng.random() < 0.45 else None
        return _action(place, spot)
    mind = Mind(game, seat, level)
    scored = []
    after = {}
    for place, spot in options:
        if place not in after:
            board = game.board.copy()
            after[place] = (board, board.place(game.tile, *place))
        scored.append((mind.value(*after[place], spot) + rng.random() * mind.noise, place, spot))
    return _action(*max(scored, key=lambda s: s[0])[1:])


def _action(place, spot):
    return {"type": "place", "x": place[0], "y": place[1], "rot": place[2], "spot": spot}


class Mind:
    def __init__(self, game, seat, level):
        self.game, self.seat, self.level = game, seat, level
        self.noise, rivals, self.farm, self.man = PROFILE[min(5, level)]
        self.rivals = rivals / (game.players - 1)
        seen = Counter(t for t, _, _ in game.board.cells.values())
        self.unseen = land.FULL - seen - Counter(game.gone) - Counter([game.tile])
        self.pool = sum(self.unseen.values()) or 1
        self.left = len(game.bag)
        self.turns = self.left / game.players  # 앞으로 내 차례 수
        self.chance = {}

    def fill(self, board, cell):
        """빈칸이 놀이가 끝나기 전에 메워질 가능성."""
        if self.level < 5:
            return 1 - 0.5 ** min(3, self.turns / 3)
        need = board.need(*cell)
        if need not in self.chance:
            good = sum(n for t, n in self.unseen.items()
                       if any(land.fits(land.TILES[t][r].sides, need) for r in land.TURNS[t]))
            self.chance[need] = 1 - (1 - good / self.pool) ** (self.turns * 1.3)
        return self.chance[need]

    def finish(self, board, cells):
        p = 1.0
        for cell in cells:
            p *= self.fill(board, cell) * 0.87
        return p

    def hope(self, board, f):
        """끝날 때 이 땅이 줄 것으로 보이는 점수와, 일꾼이 돌아올 가능성."""
        if f.what == land.FIELD:
            if self.level < 4:
                return self.farm * board.worth(f, False), 0
            towns = {board.find(c) for c in f.near}
            return self.farm * sum(3 * (self.finish(board, set(board.feats[t].open)) if board.feats[t].open else 1)
                       for t in towns), 0
        now = board.worth(f, False)
        if f.what == land.TEMPLE:
            x, y = next(iter(f.cells))
            gaps = [(x + dx, y + dy) for dx, dy in land.AROUND if (x + dx, y + dy) not in board.cells]
            chances = [self.fill(board, g) for g in gaps]
            p = 1.0
            for c in chances:
                p *= c
            return now + sum(chances) * 0.8, p
        p = self.finish(board, set(f.open))
        if f.what == land.CITY:
            return now * (1 + p) + 0.4 * len(set(f.open)) * p, p
        return now + 0.4 * len(set(f.open)) * p, p

    def value(self, board, n, spot):
        """타일 n을 놓고 spot에 일꾼을 세운 뒤의 형세 (내 점수 - 상대 점수)."""
        seat = self.seat
        closing, hands = set(board.closed_by(n)), list(self.game.hands)
        gain = [0.0] * self.game.players
        stand = None if spot is None else board.find(n * land.SEGS + spot)
        if stand is not None:
            hands[seat] -= 1
        for root, f in board.feats.items():
            men = [s for s, _ in f.men]
            if root == stand:
                men.append(seat)
            if not men:
                continue
            if root in closing:
                worth = board.worth(f, True)
                for s in men:
                    hands[s] += 1
            elif self.level == 2:
                worth = 0.6 * board.worth(f, False) if f.what != land.FIELD else 0
            else:
                worth, back = self.hope(board, f)
                for s in men:
                    hands[s] += back * 0.5
            top = max(map(men.count, men))
            for s in {s for s in men if men.count(s) == top}:
                gain[s] += worth
        if self.level > 2:  # 손에 남은 일꾼의 값어치. 적게 남을수록, 많은 차례가 남을수록 귀하다
            for s, h in enumerate(hands):
                gain[s] += min(self.turns / 4, 1.6) * sum(self.man / (i + 1) ** 0.5 for i in range(int(h))) \
                    + min(self.turns / 4, 1.6) * (h % 1) * self.man / (int(h) + 1) ** 0.5
        return gain[seat] - self.rivals * sum(g for s, g in enumerate(gain) if s != seat)
