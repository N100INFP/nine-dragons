import copy
import pickle
import random

import pytest

from games.base import Illegal
from games.cockroach import KINDS, Game


def new(players=3, hands=None):
    g = Game(players, {}, random.Random(1))
    if hands:
        g.turn, g.hands = 0, [list(h) for h in hands]
    return g


def offer(g, seat, to, claim, kind=None):
    g.act(seat, {"type": "offer", "to": to, "claim": claim, "kind": kind})


def peek(g, seat):
    g.act(seat, {"type": "peek"})


def guess(g, seat, truth):
    g.act(seat, {"type": "guess", "truth": truth})


def test_deal():
    for n in range(2, 7):
        g = new(n)
        sizes = [len(h) for h in g.hands]
        assert sum(sizes) == (54 if n == 2 else 64) and max(sizes) - min(sizes) <= 1
        assert g.limit == (5 if n == 2 else 4)


@pytest.mark.parametrize("claim,truth,taker", [(3, True, 0), (3, False, 1), (5, True, 1), (5, False, 0)])
def test_guess(claim, truth, taker):
    g = new(3, [[3, 1], [1], [1]])
    for bad in [(0, 0, 3, 3), (0, 1, 3, 7), (1, 0, 3, 1), (0, 1, True, 3), (0, 1, 8, 3), (0, 1, 3, None), (0, "1", 3, 3)]:
        with pytest.raises(Illegal):
            offer(g, *bad)
    offer(g, 0, 1, claim, 3)
    for seat, bad in [(2, True), (1, 1), (1, None)]:
        with pytest.raises(Illegal):
            guess(g, seat, bad)
    guess(g, 1, truth)
    assert g.table[taker][3] == 1 and g.turn == taker and g.phase == "offer"


def test_relay_hides_card_and_forces_last():
    g = new(3, [[3, 1], [1], [1]])
    offer(g, 0, 1, 2, 3)
    assert [g.view(s)["card"] for s in (0, 1, 2, None)] == [3, None, None, None]
    assert g.view(1)["canPeek"] and not g.view(2)["canPeek"]
    peek(g, 1)
    assert [g.view(s)["card"] for s in (0, 1, 2, None)] == [3, 3, None, None]
    with pytest.raises(Illegal):
        guess(g, 1, True)  # 본 뒤에는 맞힐 수 없다
    with pytest.raises(Illegal):
        offer(g, 1, 0, 3)  # 이미 본 사람에게는 못 준다
    offer(g, 1, 2, 3)
    with pytest.raises(Illegal):
        peek(g, 2)  # 마지막 사람은 반드시 맞혀야 한다
    guess(g, 2, True)
    assert g.turn == 1 and g.table[1][3] == 1  # 마지막에 내민 사람이 가져간다


def test_two_players_cannot_peek():
    g = new(2, [[3], [1]])
    offer(g, 0, 1, 0, 3)
    with pytest.raises(Illegal):
        peek(g, 1)


def test_endings():
    g = new(3, [[3, 1], [1], [1]])
    g.table[1][3] = 3
    offer(g, 0, 1, 3, 3), guess(g, 1, False)
    assert g.over and g.winners == [0, 2] and g.loser == 1 and g.reason == "set" and g.turn is None
    g = new(3, [[3], [1], [1]])
    offer(g, 0, 1, 3, 3), guess(g, 1, True)
    assert g.over and g.winners == [1, 2] and g.reason == "empty"


def test_random_games_always_finish():
    rng = random.Random(1)
    for i in range(300):
        g = Game(2 + i % 5, {}, rng)
        while not g.over:
            s = g.turn
            if g.phase == "respond":
                if g.can_peek() and rng.random() < .5:
                    peek(g, s)
                else:
                    guess(g, s, rng.random() < .5)
            else:
                kind = rng.choice(g.hands[s]) if g.phase == "offer" else None
                offer(g, s, rng.choice(g.targets()), rng.randrange(len(KINDS)), kind)
            total = sum(map(len, g.hands)) + sum(map(sum, g.table)) + (g.card is not None)
            assert total == (54 if g.players == 2 else 64)
        assert len(g.winners) == g.players - 1


def test_force_is_shown_to_everyone():
    g = new(3, [[3, 1], [1], [1]])
    for bad in (3, -1, True, "2", None):
        with pytest.raises(Illegal):
            g.act(0, {"type": "offer", "to": 1, "claim": 3, "kind": 3, "force": bad})
    g.act(0, {"type": "offer", "to": 1, "claim": 3, "kind": 3, "force": 2})
    assert g.view(None)["trail"][0]["force"] == 2


def test_bots_play_legally_with_only_visible_information():
    rng = random.Random(3)
    for i in range(40):
        g = Game(2 + i % 5, {}, rng)
        levels = [rng.randint(1, 5) for _ in range(g.players)]
        while not g.over:
            s = g.turn
            if i < 5 and g.phase == "respond":
                # 도는 카드와 남의 손패를 바꿔치기해도 판단이 같아야 한다.
                other = copy.deepcopy(g)
                other.card = (g.card + 1) % len(KINDS)
                other.hands = [h if j == s else [0] * len(h) for j, h in enumerate(g.hands)]
                seed = rng.random()
                assert g.bot(s, levels[s], random.Random(seed), 0) == other.bot(s, levels[s], random.Random(seed), 0)
            g.act(s, g.bot(s, levels[s], rng, 0))


def test_higher_level_wins_more():
    rng, wins = random.Random(5), 0
    for i in range(100):
        g = Game(2, {}, rng)
        levels = [5, 1] if i % 2 else [1, 5]
        while not g.over:
            g.act(g.turn, g.bot(g.turn, levels[g.turn], rng, 0))
        wins += levels[g.winners[0]] == 5
    assert wins > 65


def test_bot_refuses_impossible_claim():
    g = new(2, [[3], [1]])
    g.table[1][5] = 4
    g.table[0][5] = 4  # 8장이 모두 보이니 참말일 수 없다
    offer(g, 0, 1, 5, 3)
    answers = [g.bot(1, 5, random.Random(i), 0)["truth"] for i in range(50)]
    assert answers.count(False) > 45


def test_saved_game_from_before_bots_still_works():
    g = new(3)
    del g.habits
    old = pickle.loads(pickle.dumps(g))
    old.act(old.turn, old.bot(old.turn, 5, random.Random(1), 0))
    assert old.view(0)["habits"] == [[0, 0]] * 3
