import copy
import random

import pytest

from games.base import Illegal
from games.seotda import DECK, Game, judge, rank

G1, G3, G8 = 0, 8, 28


def new(n=3, chips=100, rounds=10, hands=None):
    g = Game(n, {"rounds": rounds, "chips": chips}, random.Random(2))
    if hands:
        g.hands = [list(h) for h in hands]
    g.dealer = g.turn = 0
    return g


def say(g, *words):
    for w in words:
        g.act(g.turn, {"type": "bet", "say": w})


def test_rank_order():
    order = [(G3, G8), (G1, G8), (36, 37), (32, 33), (G1, 1), (G1, 4), (1, 13), (0, 33), (1, 37), (12, 36), (13, 20), (16, 13), (5, 25), (5, 29)]
    values = [rank(h)[0] for h in order]
    assert values == [27, 26, 25, 24, 16, 15, 14, 13, 12, 11, 10, 9, 9, 0]
    assert [rank(h)[1] for h in order] == ["38광땡", "18광땡", "장땡", "9땡", "1땡", "알리", "독사", "구삥", "장삥", "장사", "세륙", "갑오", "갑오", "망통"]
    assert rank((G1, G3))[0] == rank((G1, G8))[0] and rank((1, 9))[0] == 4
    assert rank((1, 29))[1] == "갑오" and rank((5, 29))[1] == "망통"


@pytest.mark.parametrize("hands,winners,why", [
    ([(8, 24), (32, 33)], [0], "hunter"), ([(8, 24), (36, 37)], [1], None), ([(8, 24), (1, 5)], [1], None),
    ([(12, 24), (G1, G8)], [0], "agent"), ([(12, 24), (G3, G8)], [1], None), ([(12, 24), (5, 29)], [0], None),
    ([(13, 33), (0, 4)], [0, 1], "nine"), ([(13, 33), (0, 1)], [1], None), ([(12, 32), (28, 29)], [0, 1], "fool"),
    ([(12, 32), (36, 37)], [1], None), ([(13, 33), (5, 29)], [0], None), ([(0, 16), (1, 17)], [0, 1], None),
])
def test_judge(hands, winners, why):
    assert judge(dict(enumerate(hands))) == (winners, why)


def test_bet_menu_and_amounts():
    g = new()
    assert g.pot == 3 and g.menu(0) == {"check": 0, "bbing": 1, "half": 1, "allin": 99}
    for bad in ("call", "die", "없음", None, 3):
        with pytest.raises(Illegal):
            say(g, bad)
    with pytest.raises(Illegal):
        g.act(1, {"type": "bet", "say": "check"})
    say(g, "bbing", "double")
    assert g.bet == [1, 2, 0] and g.turn == 2 and g.menu(2)["call"] == 2
    say(g, "half")  # 콜 2 + (판돈 8)의 절반 4
    assert g.bet[2] == 6 and g.pot == 12
    say(g, "call", "die")
    assert g.phase == "bet2" and g.alive == [0, 2] and g.bet == [0, 0, 0]


def test_second_card_is_hidden_until_second_betting():
    g = new()
    for s in range(3):
        assert g.view(s)["hand"] == g.hands[s][:1]
    assert g.view(None)["hand"] is None
    say(g, "check", "check", "check")
    assert g.view(1)["hand"] == g.hands[1] and g.view(1)["name"]


def test_walkover_keeps_cards_secret():
    g = new()
    say(g, "bbing", "die", "die")
    assert g.phase == "result" and g.chips == [102, 99, 99] and g.result["shown"] == {} and g.dealer == 0


def test_showdown():
    g = new(hands=[(36, 37), (G1, 4), (5, 29)])
    say(g, *["check"] * 6)
    assert g.chips == [102, 99, 99] and g.result["winner"] == 0 and g.result["shown"][1]["name"] == "알리"


def test_side_pot():
    g = new(hands=[(36, 37), (32, 33), (5, 29)])
    g.chips = [9, 99, 99]
    say(g, "allin", "double", "call")
    assert g.phase == "bet2" and g.turn == 1  # 올인한 사람에게는 더 묻지 않는다
    say(g, "check", "check")
    assert g.chips == [30, 99, 81]  # 0번은 낸 만큼씩만(30) 가져가고 나머지 18은 1번이


def test_uncalled_chips_return():
    g = new(2, hands=[(36, 37), (5, 29)])
    g.chips = [99, 5]
    say(g, "allin", "call")
    assert g.phase == "result" and g.chips == [106, 0] and g.over and g.winners == [0]


def test_rematch_keeps_pot():
    g = new(hands=[(13, 33), (G1, 4), (5, 29)])
    say(g, *["check"] * 6)
    assert g.phase == "bet1" and g.again == 1 and g.pot == 3 and g.alive == [0, 1, 2] and g.chips == [99] * 3
    assert [x["k"] for x in g.log] == ["say", "show", "deal"] and g.log[1]["reason"] == "nine"
    g = new(hands=[(G1, 16), (1, 17), (5, 29)])
    say(g, *["check"] * 6)
    assert g.alive == [0, 1] and g.log[1]["reason"] == "tie"
    say(g, "bbing", "die")
    assert g.chips == [102, 99, 99]


def test_broke_player_sits_out():
    g = new()
    g.chips, g.dealer = [0, 50, 50], 0
    g.deal()
    assert g.alive == [1, 2] and g.hands[0] == [] and g.dealer == 1


def test_random_games_keep_chips():
    rng, reasons = random.Random(8), set()
    for i in range(300):
        g = Game(2 + i % 5, {"rounds": (0, 10)[i % 2], "chips": 50}, rng)
        total = 50 * g.players
        for _ in range(4000):
            if g.over:
                break
            s = rng.choice(g.waiting())
            g.act(s, g.bot(s, rng.randint(1, 5), rng, 0))
            assert sum(g.chips) + (0 if g.phase == "result" else g.pot) == total and min(g.chips) >= 0
            dealt = [c for h in g.hands for c in h]
            assert len(set(dealt)) == len(dealt) and set(dealt) <= set(DECK)
            reasons |= {x["reason"] for x in g.log if x["k"] == "show"}
        assert g.over
    assert reasons >= {None, "tie", "nine", "fool", "hunter"}


def test_bot_does_not_peek():
    rng = random.Random(4)
    for _ in range(30):
        g = Game(3, {"rounds": 1, "chips": 100}, rng)
        while not g.over:
            s, other = g.turn, copy.deepcopy(g)
            known = g.view(s)["hand"]
            pool = [c for c in DECK if c not in known]
            rng.shuffle(pool)
            other.hands = [known + [pool.pop() for _ in range(2 - len(known))] if i == s else [pool.pop(), pool.pop()] if h else [] for i, h in enumerate(g.hands)]
            assert g.bot(s, 5, random.Random(1), 0) == other.bot(s, 5, random.Random(1), 0)
            g.act(s, g.bot(s, 3, rng, 0))
