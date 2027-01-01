import copy
import random

import pytest

from games._hwatu import BONUS, KINDS, month
from games.base import Illegal
from games.gostop import Game, best, tally


def new(n=3, hands=None, table=(), stock=(), rounds=5):
    """stock은 뒤집힐 차례대로 적는다."""
    g = Game(n, {"rounds": rounds, "bonus": True}, random.Random(3))
    if hands:
        g.phase, g.turn, g.dealer, g.carry, g.round = "play", 0, 0, 1, 1
        g.over, g.result, g.winners, g.chips = False, None, [], [0] * n
        g.hands, g.stock = [list(h) for h in hands], list(reversed(stock))
        g.took, g.table, g.spots, g.extras = [[] for _ in range(n)], [], {}, {}
        for c in table:
            g.lay(c)
        g.stacks = {m: None for m in g.spots if len(g.pile(m)) == 3}
        g.goes, g.go_score, g.blanks, g.bombs = [[0] * n for _ in range(4)]
        g.drawn, g.turns, g.ppeoks, g.shakes, g.last_go = None, [1] * n, [0] * n, [[] for _ in range(n)], None
    return g


def play(g, seat, card, **more):
    g.act(seat, {"type": "play", "card": card, **more})


def everything(g):
    return sorted([c for h in g.hands for c in h] + [c for t in g.took for c in t] + g.table + g.stock + [c for e in g.extras.values() for c in e] + [c for c in [g.drawn] if c is not None])


def test_cards():
    assert len(KINDS) == 50
    assert [KINDS[:48].count(k) for k in "gytp"] == [5, 9, 10, 24]


@pytest.mark.parametrize("cards,points", [
    ([0, 8, 28], 3), ([0, 8, 44], 2), ([0, 8, 28, 44], 4), ([0, 8, 28, 40, 44], 15),
    ([4, 12, 29], 5), ([1, 5, 9], 3), ([1, 5, 9, 46, 13], 4), ([21, 33, 37], 3), ([13, 17, 25], 3),
    ([4, 16, 20, 24, 36], 1), ([2, 3, 6, 7, 10, 11, 14, 15, 41], 1), ([2, 3, 6, 7, 10, 11, 14, 15, 49, 48], 4),
    ([2, 3, 6, 7, 10, 11, 14, 15, 32], 1),  # 국진은 쌍피로 세는 쪽이 낫다
])
def test_scores(cards, points):
    assert best(cards)["total"] == points
    assert tally(cards)["total"] <= points


def test_deal_sizes():
    for n, each, floor in ((2, 10, 8), (3, 7, 6), (4, 7, 6)):
        for i in range(60):
            g = Game(n, {"rounds": 3, "bonus": True}, random.Random(i))
            assert [len(h) for h in g.hands] == [each] * n and len(g.table) == floor
            assert everything(g) == list(range(50)) and not set(g.table) & set(BONUS)
            assert max(len(g.pile(m)) for m in range(1, 13)) < 4


def test_plain_capture_and_illegal():
    g = new(3, [[1, 20], [5], [9]], [0, 16], [24, 25])
    for bad in ({"card": 5}, {"card": True}, {"card": "1"}, {"card": 1, "force": 9}, {"card": 1, "bomb": True}, {"card": 1, "shake": True}):
        with pytest.raises(Illegal):
            g.act(0, {"type": "play", **bad})
    with pytest.raises(Illegal):
        play(g, 1, 5)
    play(g, 0, 1)
    assert sorted(g.took[0]) == [0, 1] and sorted(g.table) == [16, 24] and g.turn == 1


def test_choose_from_hand_and_from_stock():
    g = new(3, [[2, 20], [5], [9]], [0, 1, 24, 26], [25, 3])
    with pytest.raises(Illegal):
        play(g, 0, 2)
    play(g, 0, 2, take=0)
    assert g.phase == "choose" and g.choices == [24, 26] and g.view(1)["turn"] == 0
    with pytest.raises(Illegal):
        g.act(0, {"type": "take", "card": 1})
    g.act(0, {"type": "take", "card": 24})
    assert sorted(g.took[0]) == [0, 2, 24, 25] and g.turn == 1


def test_ppeok_then_grab_steals_junk():
    g = new(3, [[1, 20], [3, 5], [9, 12]], [0, 16], [48, 2, 24, 36])
    g.took[0], g.took[2] = [6], [41]
    play(g, 0, 1)
    assert g.stacks == {1: 0} and g.extras == {1: [48]} and g.took[0] == [6]
    play(g, 1, 3)
    assert sorted(g.took[1]) == [0, 1, 2, 3, 6, 41, 48]  # 홑피가 없으면 쌍피라도 준다
    assert g.took[0] == g.took[2] == []


def test_own_ppeok_steals_two_each():
    g = new(3, [[3, 20], [5], [9]], [0, 1, 2, 16], [24])
    g.stacks[1] = 0
    g.took[1], g.took[2] = [6, 7, 10], [11]
    play(g, 0, 3)
    assert g.took[1] == [10] and g.took[2] == []


def test_jjok_ttadak_sweep_and_last_turn():
    g = new(3, [[3, 20], [5], [9]], [16], [2])
    g.took[1] = [6]
    play(g, 0, 3)
    assert sorted(g.took[0]) == [2, 3, 6]
    g = new(3, [[3, 20], [5], [9]], [0, 1], [2])
    g.took[1] = [6, 7, 10]
    play(g, 0, 3, take=0)
    assert sorted(g.took[0]) == [0, 1, 2, 3, 6, 7] and [s["word"] for s in g.log if s["k"] == "call"] == ["따닥", "싹쓸이"]
    g = new(3, [[3], [], []], [0, 1], [2])
    g.took[1] = [6, 7, 10]
    play(g, 0, 3, take=0)
    assert g.took[1] == [6, 7, 10]  # 마지막 패에서는 뺏지 않는다


def test_first_ppeok_and_triple_ppeok():
    g = new(3, [[1, 20], [5], [9]], [0, 16], [2])
    g.turns[0] = 0
    play(g, 0, 1)
    assert g.chips == [6, -3, -3]
    g = new(3, [[1, 20], [5], [9]], [0, 16], [2])
    g.ppeoks[0] = 2
    play(g, 0, 1)
    assert g.phase == "result" and g.chips == [10, -5, -5] and g.result["reason"] == "ppeok"


def test_bomb_and_blank_turns():
    g = new(3, [[0, 1, 2, 20], [5, 6], [9, 10]], [3, 16], [24, 28, 32, 36, 12])
    g.took[1] = [6]
    play(g, 0, 0, bomb=True)
    assert sorted(g.took[0]) == [0, 1, 2, 3, 6] and g.blanks[0] == 2 and g.hands[0] == [20]
    play(g, 1, 5), play(g, 2, 9)
    g.act(0, {"type": "blank"})
    assert g.blanks[0] == 1 and g.hands[0] == [20]


def test_shake_shows_cards():
    g = new(3, [[0, 1, 2, 20], [5], [9]], [16], [24])
    play(g, 0, 2, shake=True)
    assert g.shakes[0] == [1] and g.log[0] == {"k": "shake", "seat": 0, "cards": [0, 1, 2]}


def score_state(n=3, **more):
    """0번이 삼광 3점으로 고/스톱을 고르는 국면."""
    g = new(n, [[20, 21], [5, 6], [9, 10]][:n], [], [24])
    g.took[0], g.took[1] = [0, 8, 28], [44] + [2, 3, 6, 7, 10, 11]
    g.phase = "go"
    for k, v in more.items():
        setattr(g, k, v)
    return g


def test_go_bonus_and_baks():
    g = score_state()
    assert [p["chips"] for p in g.bill(0)["pays"]] == [3, 6]  # 2번은 광이 없어 광박
    for goes, each in ((1, 4), (2, 5), (3, 12), (4, 28)):
        g.goes[0] = goes
        assert g.bill(0)["pays"][0]["chips"] == each
    g.goes[0], g.shakes[0], g.bombs[0], g.carry = 0, [1], 1, 2
    assert g.bill(0)["pays"][0]["chips"] == 24
    g.act(0, {"type": "go", "go": False})
    assert g.chips == [72, -24, -48] and g.carry == 1 and g.dealer == 0


def test_pibak_thresholds():
    for n, limit in ((2, 7), (3, 5)):
        g = new(n, [[20], [5], [9]][:n])
        g.took[0] = [41, 47, 48, 49, 2]
        for count in (limit, limit + 1):
            g.took[1] = [6, 7, 10, 11, 14, 15, 18, 19][:count]
            assert g.bill(0)["pays"][0]["baks"] == (["피박"] if count == limit else [])


def test_go_bak():
    g = score_state()
    g.goes[1], g.last_go = 1, 1
    g.act(0, {"type": "go", "go": False})
    assert g.chips == [9, -9, 0]  # 고를 부른 1번이 2번 몫까지
    g = score_state(2)
    g.goes[1], g.last_go = 1, 1
    assert g.bill(0)["pays"][0]["baks"] == ["고박"]


def test_go_needs_more_points():
    g = score_state()
    g.turn = 0
    g.act(0, {"type": "go", "go": True})
    assert g.goes == [1, 0, 0] and g.go_score[0] == 3 and g.turn == 1


def test_nagari_doubles_next_round():
    g = new(3, [[3], [], []], [16], [24])
    play(g, 0, 3)
    assert g.result["reason"] == "nagari" and g.carry == 2 and g.chips == [0, 0, 0]
    for s in range(3):
        g.act(s, {"type": "next"})
    assert g.round == 2 and g.carry == 2 and g.dealer == 0


def test_four_players_one_rests():
    g = new(4)
    d = g.dealer
    one, two, three = ((d + k) % 4 for k in (1, 2, 3))
    early = copy.deepcopy(g)
    early.act(one, {"type": "join", "in": False})
    assert early.resting == [one] and early.chips == [0] * 4 and early.hands[one] == []
    gwang = sum(KINDS[c] == "g" for c in g.hands[three])
    g.act(one, {"type": "join", "in": True}), g.act(two, {"type": "join", "in": True})
    assert g.resting == [three] and g.chips[three] == 3 * gwang
    assert everything(g) == list(range(50))


def test_view_hides_hands():
    g = new(3)
    for s in (None, 0, 1, 2):
        v = g.view(s)
        assert v["hand"] == (None if s is None else sorted(g.hands[s])) and v["shown"] is None
        assert "hands" not in v and v["stock"] == len(g.stock)


def test_random_games_keep_every_card_and_chip():
    rng = random.Random(9)
    words, reasons = set(), set()
    for i in range(240):
        g = Game(2 + i % 3, {"rounds": 3, "bonus": i % 2 == 0}, rng)
        while not g.over:
            s = rng.choice(g.waiting())
            g.act(s, g.bot(s, 1 + i % 3, rng, 0))
            assert everything(g) == list(range(50 if i % 2 == 0 else 48)) and sum(g.chips) == 0
            assert set(g.spots) == {month(c) for c in g.table} and len(set(g.spots.values())) == len(g.spots)
            words |= {x["word"] for x in g.log if x["k"] == "call"}
            if g.phase == "result":
                reasons.add(g.result["reason"])
                if g.result["reason"] == "nagari":
                    assert g.finished()
    assert words >= {"쪽", "따닥", "싹쓸이", "폭탄", "첫뻑", "뻑 먹기", "자뻑"}
    assert reasons >= {"stop", "nagari", "chongtong"}


def test_bot_does_not_peek():
    rng = random.Random(4)
    g = Game(2, {"rounds": 1, "bonus": True}, rng)
    for _ in range(12):
        if g.over:
            break
        s = g.turn
        other = copy.deepcopy(g)
        pool = other.hands[1 - s] + other.stock
        rng.shuffle(pool)
        k = len(other.hands[1 - s])
        other.hands[1 - s], other.stock = pool[:k], pool[k:]
        assert g.bot(s, 5, random.Random(1), 0) == other.bot(s, 5, random.Random(1), 0)
        g.act(s, g.bot(s, 2, rng, 0))


def test_higher_level_wins_more():
    rng, chips = random.Random(6), 0
    for i in range(80):
        g = Game(2, {"rounds": 3, "bonus": True}, rng)
        levels = [4, 1] if i % 2 else [1, 4]
        while not g.over:
            s = g.waiting()[0]
            g.act(s, g.bot(s, levels[s], rng, 0))
        chips += g.chips[levels.index(4)]
    assert chips > 0
