import random

import pytest

from games.base import Illegal
from games.oldmaid import JOKER, Game


def new(players=3, hands=None):
    g = Game(players, {}, random.Random(1))
    if hands:
        g.hands = [list(h) for h in hands]
        g.pairs, g.dropped, g.heap = [0] * players, None, []
        g.begin(0)
    return g


def draw(g, seat, i):
    g.act(seat, {"type": "draw", "i": i, "deal": g.deal[g.target]})


def drop(g, seat, a, b, **more):
    g.act(seat, {"type": "drop", "a": a, "b": b, **more})


def test_everyone_sorts_by_hand_before_the_first_turn():
    for n in range(2, 7):
        g = new(n)
        assert sum(map(len, g.hands)) == 53 and g.phase == "sort" and g.turn is None
        for seat in range(n):
            with pytest.raises(Illegal):
                g.act(seat, {"type": "draw", "i": 0, "deal": 0})
        while g.phase == "sort":
            seat = g.sorting()[-1]  # 순서 없이 저마다 버린다
            drop(g, seat, *g.twins(g.hands[seat]))
        assert g.turn == g.first and not any(g.twins(h) for h in g.hands) and all(g.hands)
        assert sum(map(len, g.hands)) + 2 * sum(g.pairs) == 53


def test_only_real_pairs_can_be_dropped():
    g = new(3)
    g.hands = [["S4", "H4", "D5", JOKER], ["H5", "S6", "C6"], ["C4", "D4"]]
    for bad in [("S4", "D5"), ("S4", "S4"), ("S4", "C4"), (JOKER, JOKER), (JOKER, "S4"), (None, "S4"), (["S4"], "H4")]:
        with pytest.raises(Illegal):
            drop(g, 0, *bad)
    with pytest.raises(Illegal):
        drop(g, 0, "S4", "H4", force=3)
    drop(g, 0, "S4", "H4")
    assert g.hands[0] == ["D5", JOKER] and g.view(1)["heap"] == [["S4", "H4"]] and g.phase == "sort"


def test_draw_from_previous_player():
    g = new(3, [["S4", "S5"], ["H4", "S6"], ["H5", JOKER, "H6"]])
    assert (g.turn, g.target) == (0, 2)
    for seat, i, deal in [(1, 0, 0), (0, 3, 0), (0, -1, 0), (0, True, 0), (0, 0, 9)]:
        with pytest.raises(Illegal):
            g.act(seat, {"type": "draw", "i": i, "deal": deal})
    draw(g, 0, 0)
    assert g.phase == "drop" and g.turn == 0 and g.last["match"] and g.view(1)["last"]["card"] is None
    for act in ({"type": "draw", "i": 0, "deal": 0}, {"type": "drop", "a": "S4", "b": "S5"}):
        with pytest.raises(Illegal):  # 버리기 전에는 다음으로 넘어가지 않는다
            g.act(0, act)
    with pytest.raises(Illegal):
        drop(g, 1, "H4", "S6")
    drop(g, 0, "H5", "S5")
    assert g.hands[0] == ["S4"] and g.turn == 1 and g.target == 0
    draw(g, 1, 0)
    assert g.safe == [0]
    drop(g, 1, "H4", "S4")
    assert g.turn == 2 and g.target == 1


def test_joker_moves_secretly_and_loses():
    g = new(3, [["S4"], ["H4", "S6"], [JOKER, "H6"]])
    draw(g, 0, 0)
    assert [(g.view(s)["last"]["card"]) for s in (0, 1, 2, None)] == [JOKER, None, JOKER, None]
    assert all(JOKER not in str(g.view(s)) for s in (1, None))
    draw(g, 1, g.hands[0].index("S4"))  # 4 짝
    drop(g, 1, "S4", "H4")
    draw(g, 2, g.hands[1].index("S6"))  # 6 짝. 1과 2가 모두 턴다
    assert not g.over  # 마지막 짝도 손으로 버려야 끝난다
    drop(g, 2, "S6", "H6")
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


def test_games_saved_before_hand_dropping_continue():
    g = new(3, [["S4", "S5"], ["H4", "S6"], ["H5", JOKER, "H6"]])
    for key in ("phase", "heap", "dropped", "first"):
        g.__dict__.pop(key, None)
    g.last = {"no": 1, "seat": 1, "from": 0, "i": 0, "card": "S9", "pair": None, "safe": []}
    assert g.view(0)["phase"] == "draw"
    draw(g, 0, 0)
    drop(g, 0, "H5", "S5")
    assert g.turn == 1 and g.view(None)["heap"] == [["H5", "S5"]]
