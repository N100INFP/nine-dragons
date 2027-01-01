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


def test_clock(monkeypatch):
    now = [1000.0]
    monkeypatch.setattr("games.nine_dragons.time.time", lambda: now[0])
    g = Game(2, {"clock": True}, random.Random(1))
    g.lead = 0

    def ask(event, after):
        now[0] += after
        g.act(1, {"clock": event})

    ask("call", 32)
    ask("timeout", 0)
    assert g.called is None and not g.over  # 아직 이르다
    ask("call", 1)
    ask("timeout", 9)
    assert g.called and not g.over
    play(g, (0, 5))  # 초읽기 중에 내면 상대의 시간이 새로 시작된다
    assert g.view(1)["clock"] == {"left": 31, "count": None}
    ask("call", 31)
    ask("timeout", 100)  # 아무도 청하지 못한 초읽기는 다시 센다
    assert not g.over
    ask("call", 0)
    ask("timeout", 10)
    assert g.over and g.winners == [0] and g.timeout == 1 and g.view(0)["clock"] is None


def test_no_clock():
    g = new()
    g.since = g.called = 0
    play(g, (0, 5))
    g.since = 0
    g.act(0, {"clock": "call"})
    assert g.called is None and g.view(0)["clock"] is None


def test_learner_gets_more_time_once(monkeypatch):
    monkeypatch.setattr("games.nine_dragons.time.time", lambda: 1000.0)
    g = Game(2, {"clock": True}, random.Random(1))
    for _ in range(2):
        g.act(g.turn, {"clock": "more"})
    assert g.view(0)["clock"]["left"] == 93
