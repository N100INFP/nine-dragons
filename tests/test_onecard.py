import copy
import random
import time

import pytest

from games.base import Illegal
from games.onecard import Game


def new(players=3, hands=None, top="S5", **options):
    g = Game(players, {"shield": True, "bust": 20, **options}, random.Random(1))
    if hands:
        used = {c for h in hands for c in h} | {top}
        every = {*g.deck, *g.pile, *(c for h in g.hands for c in h)}
        g.hands, g.pile, g.suit, g.turn = [list(h) for h in hands], [top], top[0], 0
        g.deck = sorted(every - used)
    return g


def play(g, seat, card, **more):
    g.act(seat, {"type": "play", "card": card, **more})


def total(g):
    return sorted([*g.deck, *g.pile, *(c for h in g.hands for c in h)])


def test_deal():
    for n in range(2, 7):
        g = new(n)
        assert {len(h) for h in g.hands} == {7 if n == 2 else 5}
        assert len(set(total(g))) == 54 and g.pile[0][1:] in ("4", "5", "6", "8", "9", "10")


def test_match_and_draw():
    g = new(3, [["S9", "H5", "D8"], ["C2", "C4"], ["C6", "C8"]])
    for seat, card in [(0, "D8"), (1, "C2"), (0, "S2"), (0, None), (0, ["S9"])]:
        with pytest.raises(Illegal):
            play(g, seat, card)
    play(g, 0, "H5")
    assert g.turn == 1 and g.suit == "H"
    g.act(1, {"type": "draw"})
    assert len(g.hands[1]) == 3 and g.turn == 2


def test_attack_stacks_and_weaker_cannot_answer():
    g = new(3, [["S2", "H9", "H8"], ["SA", "H2", "C9"], ["HA", "X1", "D2", "S3"]])
    play(g, 0, "S2")
    assert set(g.playable(1)) == {"SA", "H2"}
    play(g, 1, "SA")
    assert g.stack == 7 and set(g.playable(2)) == {"HA", "X1"}  # 2와 3으로는 A를 못 막는다
    g.act(2, {"type": "draw"})
    assert len(g.hands[2]) == 11 and g.stack == 0 and g.turn == 0


def test_shield_only_same_suit_and_optional():
    hands = [["S2", "H9", "H8"], ["S3", "H3", "C9"], ["HA", "X1"]]
    g = new(3, hands)
    play(g, 0, "S2")
    assert g.playable(1) == ["S3"]
    play(g, 1, "S3")
    assert g.stack == 0 and g.turn == 2
    g = new(3, hands, shield=False)
    play(g, 0, "S2")
    assert g.playable(1) == []


def test_jokers_follow_color():
    g = new(2, [["X1", "X2", "S9"], ["H4", "C4", "X2"]])
    assert set(g.playable(0)) == {"X1", "S9"}
    play(g, 0, "X1")
    assert g.playable(1) == ["X2"]
    g.act(1, {"type": "draw"})
    g.hands[0] = ["S9", "C9", "H9"]
    assert set(g.playable(0)) == {"S9", "C9"}


def test_special_ranks():
    g = new(3, [["S7", "SJ", "SQ", "SK", "S9", "H9"], ["C4", "C9"], ["D4", "D9"]])
    for card, turn in [("SJ", 2), ("SQ", 2), ("SK", 0)]:
        t = copy.deepcopy(g)
        play(t, 0, card)
        assert t.turn == turn, card
    for suit in (None, "", "SH", 3):
        with pytest.raises(Illegal):
            play(g, 0, "S7", suit=suit)
    play(g, 0, "S7", suit="D")
    assert g.suit == "D" and g.turn == 1 and g.playable(1) == []
    for card in ("SJ", "SQ", "SK"):  # 둘이면 모두 한 번 더
        t = new(2, [[card, "S9", "H9"], ["C4", "C9"]])
        play(t, 0, card)
        assert t.turn == 0


def test_call():
    g = new(3, [["S9", "S8"], ["C4", "C9"], ["D4", "D9"]])
    play(g, 0, "S9")
    assert g.view(1)["calls"] == [0]
    own, caught = copy.deepcopy(g), copy.deepcopy(g)
    own.act(0, {"type": "call", "seat": 0})
    assert len(own.hands[0]) == 1 and not own.calls
    with pytest.raises(Illegal):
        own.act(1, {"type": "call", "seat": 0})
    caught.act(2, {"type": "call", "seat": 0})
    assert len(caught.hands[0]) == 2 and not caught.calls
    g.turn = 0
    with pytest.raises(Illegal):  # 외치지 않고는 끝낼 수 없다
        play(g, 0, "S8")
    own.turn = 0
    play(own, 0, "S8")
    assert own.over and own.winners == [0]


def test_bust_and_reshuffle():
    g = new(3, [["S2", "S9"], ["C4", "C9"], ["D4", "D9"]], bust=15)
    g.hands[1] = [g.deck.pop() for _ in range(13)]
    g.deck, g.pile = g.deck[:1], g.deck[1:] + g.pile
    cards = total(g)
    play(g, 0, "S2")
    g.act(1, {"type": "draw"})
    assert g.out == [1] and not g.hands[1] and g.turn == 2 and not g.over
    assert total(g) != [] and len(total(g)) == len(cards)
    assert g.next_seat(0) == 2


def test_hidden():
    g = new(3)
    for seat in (None, 0, 1, 2):
        text = str(g.view(seat))
        for other in range(3):
            if other != seat:
                assert not any(f"'{c}'" in text for c in g.hands[other])


def test_bots_give_people_time_to_call():
    g = new(3, [["S9", "S8"], ["C4", "C9"], ["D4", "D9"]])
    play(g, 0, "S9")
    for level in range(1, 6):
        for seat in range(3):
            first = g.bot(seat, level, random.Random(1), 0)
            assert isinstance(first, (int, float)) and first > 1
    g.calls[0]["at"] = time.time() - 30
    assert g.bot(1, 5, random.Random(1), 0) == {"type": "call", "seat": 0}
