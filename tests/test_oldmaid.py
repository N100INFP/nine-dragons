import random

import pytest

from games.base import Illegal
from games.oldmaid import JOKER, Game


def new(players=3, hands=None):
    g = Game(players, {}, random.Random(1))
    if hands:
        g.hands = [list(h) for h in hands]
        g.begin(0)
    return g


def draw(g, seat, i):
    g.act(seat, {"type": "draw", "i": i, "deal": g.deal[g.target]})


def test_deal_removes_pairs():
    for n in range(2, 7):
        g = new(n)
        for hand in g.hands:
            ranks = [c if c == JOKER else c[1:] for c in hand]
            assert hand and len(set(ranks)) == len(ranks)
        assert sum(map(len, g.hands)) + 2 * sum(g.pairs) == 53
        assert sum(JOKER in h for h in g.hands) == 1


def test_draw_from_previous_player():
    g = new(3, [["S4", "S5"], ["H4", "S6"], ["H5", JOKER, "H6"]])
    assert (g.turn, g.target) == (0, 2)
    for seat, i, deal in [(1, 0, 0), (0, 3, 0), (0, -1, 0), (0, True, 0), (0, 0, 9)]:
        with pytest.raises(Illegal):
            g.act(seat, {"type": "draw", "i": i, "deal": deal})
    draw(g, 0, 0)
    assert g.hands[0] == ["S4"] and g.last["pair"] == ["S5", "H5"] and g.turn == 1 and g.target == 0
    draw(g, 1, 0)
    assert g.safe == [0] and g.turn == 2 and g.target == 1


def test_joker_moves_secretly_and_loses():
    g = new(3, [["S4"], ["H4", "S6"], [JOKER, "H6"]])
    draw(g, 0, 0)
    assert [(g.view(s)["last"]["card"]) for s in (0, 1, 2, None)] == [JOKER, None, JOKER, None]
    assert all(JOKER not in str(g.view(s)) for s in (1, None))
    draw(g, 1, g.hands[0].index("S4"))  # 4 짝
    draw(g, 2, g.hands[1].index("S6"))  # 6 짝. 1과 2가 모두 턴다
    assert g.over and g.winners == [1, 2] and g.view(None)["thief"] == 0


def test_tempting():
    g = new(3, [["S4", "S5"], ["H4", "S6"], ["H5", JOKER, "H6"]])
    with pytest.raises(Illegal):
        g.act(0, {"type": "raise", "i": 0})
    g.act(2, {"type": "raise", "i": 1})
    g.act(0, {"type": "point", "i": 1, "deal": 0})
    assert g.view(1)["raised"] == g.view(1)["point"] == 1
    g.act(2, {"type": "shuffle"})
    assert g.raised is None and g.point is None
    with pytest.raises(Illegal):  # 섞기 전에 고른 자리로는 못 뽑는다
        g.act(0, {"type": "draw", "i": 1, "deal": 0})
    with pytest.raises(Illegal):
        for _ in range(20):
            g.act(2, {"type": "raise", "i": 0})
