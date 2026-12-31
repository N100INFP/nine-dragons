"""낙타와 양탄자 NPC. 사람 눈에도 보이는 것만 보고 고른다.

1단계  아무 데나 돌리고 아무 데나 깐다
2단계  낼 돈이 적은 쪽으로 돌리고 가장 이득인 곳에 깔 줄 알지만, 넷에 셋은 한눈을 판다
3단계  2단계와 같은 생각을 하고, 둘에 하나만 한눈을 판다
4단계  거의 한눈팔지 않고, 양탄자를 이어 붙여 넓히고, 다음 사람이 걸릴 자리도 본다
5단계  한눈팔지 않고, 돌리기 전에 멈출 자리마다 어디에 깔지까지 내다본다
"""
from .marrakech import DIE, LANDING, SIZE

REACH = 0.7  # 넓은 땅에 실제로 걸리는 정도

CELLS = [(r, c) for r in range(SIZE) for c in range(SIZE)]
NEAR = {
    (r, c): [(r + dr, c + dc) for dr, dc in ((-1, 0), (0, 1), (1, 0), (0, -1))
             if 0 <= r + dr < SIZE and 0 <= c + dc < SIZE]
    for r, c in CELLS
}
PAIRS = {
    cell: [(a, b) for a in NEAR[cell] for b in NEAR[a] if b != cell] for cell in CELLS
}


FOCUS = {1: 0, 2: 0.25, 3: 0.5, 4: 0.8, 5: 1}  # 한눈팔지 않고 제대로 생각할 확률


def groups(board):
    """칸마다 이어진 같은 색 칸의 수, 그리고 (색, 크기) 목록."""
    size, found = {}, []
    for start, color in board.items():
        if start in size:
            continue
        group, seen = [start], {start}
        for cell in group:
            for p in NEAR[cell]:
                if p not in seen and board.get(p) == color:
                    seen.add(p)
                    group.append(p)
        for cell in group:
            size[cell] = len(group)
        found.append((color, len(group)))
    return size, found


class Mind:
    def __init__(self, game, seat, level):
        self.g, self.seat, self.level = game, seat, level
        self.board = {cell: game.rugs[i][0] for cell, i in game.top.items()}
        self.alive = [s for s in range(game.players) if not game.out[s]]
        self.rivals = max(1, len(self.alive) - 1)
        # 내가 지금 까는 것까지 끝난 뒤 다른 사람들이 던질 횟수
        self.throws = sum(len(p) for s, p in enumerate(game.piles) if s != seat) / self.rivals

    def swing(self, seat, amount):
        """seat가 amount를 벌었을 때 나에게 얼마나 이득인지."""
        return amount if seat == self.seat else -amount / self.rivals

    def toll(self, seat, cell, size, board):
        """seat가 cell에 멈춰서 자릿값을 치를 때 나에게 얼마나 이득인지."""
        color = board.get(cell)
        if color is None:
            return 0
        to = self.g.owner[color]
        if to == seat or self.g.out[to]:
            return 0
        paid = min(size[cell], self.g.coins[seat])
        value = self.swing(to, paid) + self.swing(seat, -paid)
        if size[cell] > self.g.coins[seat]:  # 빈털터리가 되면 판에서 빠진다
            value += -60 if seat == self.seat else 15
        return value

    def following(self):
        g = self.g
        for i in range(1, g.players):
            s = (self.seat + i) % g.players
            if g.piles[s]:
                return s
        return None

    def place_value(self, camel, pair):
        """camel이 선 자리에서 pair에 깔고 난 판이 나에게 얼마나 좋은지."""
        g, board = self.g, dict(self.board)
        board[pair[0]] = board[pair[1]] = g.piles[self.seat][-1]
        value = sum(self.swing(g.owner[c], 1) for c in board.values() if not g.out[g.owner[c]])
        if self.level < 4:
            return value
        size, found = groups(board)
        # 넓게 이어진 땅일수록 앞으로 자릿값을 많이 받는다
        ahead = 0
        for color, n in found:
            owner = g.owner[color]
            if not g.out[owner]:
                ahead += self.swing(owner, n * n)
        value += ahead / 49 * self.throws * REACH
        other = self.following()
        if other is not None:
            value += self.best_turn(other, camel, size, board)
        return value

    def best_turn(self, seat, camel, size, board):
        """seat가 자릿값만 보고 가장 좋은 쪽으로 돌렸을 때, 나에게 돌아오는 평균."""
        r, c, h = camel
        results = []
        for way in (-1, 0, 1):
            stops = LANDING[r, c, (h + way) % 4]
            results.append(sum(self.toll(seat, stops[n - 1][:2], size, board) for n in DIE) / len(DIE))
        return max(results) if seat == self.seat else min(results)

    def options(self, cell):
        top = self.g.top
        return [(a, b) for a, b in PAIRS[cell] if a not in top or top[a] != top.get(b)]

    def turn_value(self, way):
        r, c, h = self.g.camel
        size, _ = groups(self.board)
        value = 0
        stops = LANDING[r, c, (h + way) % 4]
        for n, chance in ((1, 1), (2, 2), (3, 2), (4, 1)):
            stop = stops[n - 1]
            gain = self.toll(self.seat, stop[:2], size, self.board)
            if self.level >= 5:
                gain += max(self.place_value(stop, p) for p in self.options(stop[:2]))
            value += gain * chance / len(DIE)
        return value


def think(game, seat, level, rng):
    """지금 차례인 seat가 할 행동."""
    mind = Mind(game, seat, level)
    careless = rng.random() >= FOCUS[level]
    if game.phase == "roll":
        ways = [-1, 0, 1]
        rng.shuffle(ways)
        way = ways[0] if careless else max(ways, key=mind.turn_value)
        return {"type": "roll", "way": way, "power": rng.randint(15, 100)}
    pairs = mind.options(game.camel[:2])
    rng.shuffle(pairs)
    pair = pairs[0] if careless else max(pairs, key=lambda p: mind.place_value(game.camel, p))
    return {"type": "lay", "cells": [list(pair[0]), list(pair[1])]}
