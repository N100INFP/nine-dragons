import random

import pytest

from games.base import Illegal
from games.nine_dragons import Game, beats


def new(lead=0):
    g = Game(2, {}, random.Random(1))
    g.lead = lead
    return g


def play(g, *moves):
    for seat, n in moves:
        g.act(seat, {"n": n})


def test_beats():
    assert beats(5, 3) == 1 and beats(3, 5) == -1 and beats(4, 4) == 0
    assert beats(1, 9) == 1 and beats(9, 1) == -1 and beats(1, 8) == -1


def test_turns_and_lead():
    g = new()
    with pytest.raises(Illegal):
        play(g, (1, 5))
    play(g, (0, 5))
    with pytest.raises(Illegal):
        play(g, (0, 6))
    play(g, (1, 7))
    assert g.score == [0, 1] and g.turn == 1
    for bad in (7, "3", True, None):
        with pytest.raises(Illegal):
            play(g, (1, bad))
    play(g, (1, 3), (0, 3))
    assert g.score == [0, 1] and g.turn == 1  # 비기면 선 유지


def test_numbers_stay_secret_until_the_end():
    g = new()
    play(g, (0, 2))
    assert g.view(1)["pending"] == g.view(None)["pending"] == {"color": "black", "n": None}
    play(g, (1, 1), (0, 3), (1, 2), (0, 4), (1, 3), (0, 5), (1, 4))
    assert not g.over and g.view(1)["rounds"][0]["tiles"][0]["n"] is None
    play(g, (0, 6), (1, 5))
    assert g.over and g.winners == [0] and g.turn is None
    assert g.view(1)["rounds"][0]["tiles"][0]["n"] == 2


def test_all_draws():
    g = new()
    for n in range(1, 10):
        play(g, (0, n), (1, n))
    assert g.over and g.winners == []
