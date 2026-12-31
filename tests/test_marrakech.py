import json
import random

import pytest

from games._marrakech_npc import think
from games.base import Illegal
from games.marrakech import COINS, LANDING, SIZE, Game, walk


class Dice:
    """정해 둔 눈만 나오는 주사위."""

    def __init__(self, *faces):
        self.faces = list(faces)

    def choice(self, _):
        return self.faces.pop(0)


def game(players=4, camel=(3, 3, 0), rugs=(), turn=0, dice=()):
    g = Game(players, {}, random.Random(1))
    g.camel, g.turn, g.rng = camel, turn, Dice(*dice)
    for color, a, b in rugs:
        g.top[a] = g.top[b] = len(g.rugs)
        g.rugs.append((color, a, b))
    return g


def roll(g, way=0):
    g.act(g.turn, {"type": "roll", "way": way, "power": 50})


def test_rugs_per_player():
    assert [len(p) for p in Game(4, {}, random.Random(1)).piles] == [12] * 4
    assert [len(p) for p in Game(3, {}, random.Random(1)).piles] == [15] * 3
    two = Game(2, {}, random.Random(1))
    assert [sorted(p) for p in two.piles] == [[0] * 12 + [2] * 12, [1] * 12 + [3] * 12]


def test_side_paths_pair_up():
    """샛길로 나갔다가 뒤돌아 걸으면 들어온 샛길로 되돌아 나간다. 빠지는 자리도 없다."""
    exits = [(r, c, h) for r, c, h in LANDING if walk(r, c, h)[3]]
    assert len(exits) == 4 * SIZE
    for r, c, h in exits:
        a, b, k, _ = walk(r, c, h)
        assert walk(a, b, k ^ 2) == (r, c, h ^ 2, True)
    assert walk(0, 2, 0) == (0, 3, 2, True)
    assert walk(6, 1, 2) == (6, 2, 0, True)
    assert walk(0, 6, 0) == (0, 6, 3, True)
    assert walk(6, 0, 3) == (6, 0, 0, True)


def test_turn_and_walk():
    g = game(dice=[3])
    roll(g, 1)
    assert g.camel == (3, 6, 1) and g.phase == "lay"
    with pytest.raises(Illegal):
        roll(g)
    for bad in (2, True, None, "1"):
        with pytest.raises(Illegal):
            game(dice=[1]).act(0, {"type": "roll", "way": bad})
    # 샛길에서 돌아 들어온 칸도 한 칸으로 센다
    g = game(camel=(1, 2, 0), dice=[3])
    roll(g)
    assert g.camel == (1, 3, 2)


def test_rent_is_connected_area():
    rugs = [(1, (2, 3), (2, 4)), (1, (1, 4), (0, 4)), (1, (1, 2), (1, 1)), (1, (6, 6), (6, 5))]
    g = game(rugs=rugs, dice=[1])
    roll(g)
    assert g.coins == [COINS - 4, COINS + 4, COINS, COINS]  # 대각선과 떨어진 칸은 세지 않는다
    own = game(rugs=[(0, *r[1:]) for r in rugs], dice=[1])
    roll(own)
    assert own.coins == [COINS] * 4 and own.events[-1]["own"]


def test_two_player_colors_do_not_join():
    g = game(2, rugs=[(1, (2, 3), (2, 4)), (3, (1, 3), (1, 4))], dice=[1])
    roll(g)
    assert g.coins == [COINS - 2, COINS + 2]


def test_broke_player_leaves_and_owes_nothing_more():
    g = game(3, rugs=[(1, (2, 3), (2, 4)), (0, (4, 3), (5, 3))], dice=[1, 2])
    g.coins[0] = 1
    roll(g)
    assert g.coins == [0, COINS + 1, COINS] and g.out[0] and g.turn == 1 and g.phase == "roll"
    assert g.totals()[0] == 0
    g.camel = (6, 3, 0)
    roll(g)  # 빠진 사람의 양탄자에는 자릿값이 없다
    assert g.coins == [0, COINS + 1, COINS]


def test_exactly_enough_stays():
    g = game(rugs=[(1, (2, 3), (2, 4))], dice=[1])
    g.coins[0] = 2
    roll(g)
    assert g.coins[0] == 0 and not g.out[0] and g.phase == "lay"


def test_last_one_standing_wins():
    g = game(2, rugs=[(1, (2, 3), (2, 4))], dice=[1])
    g.coins[0] = 0
    roll(g)
    assert g.over and g.winners == [1]
    json.dumps(g.view(None))


def test_laying():
    g = game(rugs=[(1, (3, 4), (3, 5)), (2, (2, 3), (1, 3)), (3, (2, 4), (1, 4))])
    g.phase = "lay"
    for cells in ([[3, 4], [3, 5]], [[3, 3], [3, 4]], [[5, 5], [5, 6]], [[4, 3], [5, 4]], [[6, 3], [7, 3]], [[4, 3]], None, "ab", [[4, 3], [5, True]]):
        with pytest.raises(Illegal):
            g.act(0, {"type": "lay", "cells": cells})
    g.act(0, {"type": "lay", "cells": [[2, 4], [2, 3]]})  # 서로 다른 두 장의 반쪽씩은 덮을 수 있다
    assert g.color_at((2, 3)) == g.color_at((2, 4)) == 0
    assert g.visible() == [2, 2, 1, 1] and g.turn == 1 and g.phase == "roll"


def test_tie_goes_to_coins():
    g = game(2, rugs=[(0, (0, 0), (0, 1))])
    g.coins = [30, 30]
    g.piles = [[], [1]]
    g.turn, g.phase = 1, "lay"
    g.coins = [29, 29]
    g.act(1, {"type": "lay", "cells": [[2, 3], [1, 3]]})
    assert g.over and g.winners == [0, 1]
    g = game(2, rugs=[(0, (0, 0), (0, 1)), (0, (0, 2), (0, 3))])
    g.piles, g.turn, g.phase, g.coins = [[], [1]], 1, "lay", [29, 31]
    g.act(1, {"type": "lay", "cells": [[2, 3], [1, 3]]})
    assert g.totals() == [33, 33] and g.winners == [1]


def test_two_player_view_shows_only_next_rug():
    v = Game(2, {}, random.Random(1)).view(0)
    assert "piles" not in v and len(v["next"]) == 2


@pytest.mark.parametrize("players", [2, 3, 4])
def test_full_games(players):
    for seed in range(12):
        rng = random.Random(seed)
        g = Game(players, {}, rng)
        for _ in range(200):
            if g.over:
                break
            g.act(g.turn, think(g, g.turn, 1 + seed % 5, rng))
            assert sum(g.coins) == COINS * players and min(g.coins) >= 0
            assert g.over or g.phase == "roll" or g.places()
        assert g.over and g.winners
        assert all(g.out[s] or not g.piles[s] for s in range(players))
