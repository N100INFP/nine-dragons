import copy
import random

import pytest

from games.base import Illegal
from games.poker import Game
from games._poker_hands import RANKS, SUITS, best5, core, name, strength, value


def C(text):
    return [RANKS.index(t[1:]) << 2 | SUITS.index(t[0]) for t in text.split()]


ORDER = [
    "S2 H4 D6 C8 S10", "S2 H2 D6 C8 S10", "S2 H2 D6 C6 S10", "S2 H2 D2 C6 S10", "S2 H3 D4 C5 S6",
    "S2 S4 S6 S8 S10", "S2 H2 D2 C6 S6", "S2 H2 D2 C2 S10", "S2 S3 S4 S5 S6", "S10 SJ SQ SK SA",
]


def test_order_of_hands():
    for korean in (False, True):
        values = [value(C(h), korean) for h in ORDER]
        assert values == sorted(values) and len(set(values)) == len(values)
    low, king, top = C("SA H2 D3 C4 S5"), C("S9 H10 DJ CQ SK"), C("S10 HJ DQ CK SA")
    assert value(low) < value(C("S2 H3 D4 C5 S6")) < value(king) < value(top)
    assert value(king, True) < value(low, True) < value(top, True)


def test_seven_card_value_equals_best_five():
    rng = random.Random(2)
    for _ in range(3000):
        hand = rng.sample(range(52), 7)
        for korean in (False, True):
            assert value(hand, korean) == value(best5(hand, korean), korean)


def test_suits_break_ties_only_in_seven_poker():
    a, b = C("S9 C9 H2 D4 D6"), C("D9 H9 C2 C4 C6")
    assert strength(a) == strength(b) and strength(a, True) > strength(b, True)


@pytest.mark.parametrize("text,korean,result", [
    ("SA HA D3 C4 S5", False, "A 원페어"), ("SK HK D3 C3 S5", False, "K·3 투페어"), ("S3 H3 D3 C9 S9", False, "3·9 풀하우스"),
    ("SA H2 D3 C4 S5", True, "백스트레이트"), ("SA H2 D3 C4 S5", False, "5 스트레이트"), ("S10 HJ DQ CK SA", True, "마운틴"),
    ("S10 SJ SQ SK SA", False, "로열 스트레이트 플러시"), ("S9 H3", True, "9 하이 카드"),
])
def test_names(text, korean, result):
    assert name(C(text), korean) == result


def new(players=3, kind="holdem", length=10, seed=1):
    return Game(players, {"kind": kind, "length": length}, random.Random(seed))


def say(g, *moves):
    """차례대로 말한다. 숫자는 레이즈."""
    for m in moves:
        g.act(g.turn, {"type": "raise", "to": m} if isinstance(m, int) else {"type": m})


def chips(g):
    return sum(g.stacks) + sum(g.put)


def no(g, seat, action):
    with pytest.raises(Illegal):
        copy.deepcopy(g).act(seat, action)


def test_blinds_and_order():
    g = new(4)
    d = g.button
    assert [g.bets[(d + k) % 4] for k in range(4)] == [0, 10, 20, 0] and g.turn == (d + 3) % 4
    say(g, "call", "call", "call")
    assert g.turn == (d + 2) % 4 and g.moves()["check"]  # 빅 블라인드도 올릴 기회가 있다
    say(g, "check")
    assert len(g.board) == 3 and g.turn == (d + 1) % 4
    g = new(2)
    assert g.turn == g.button and g.bets[g.button] == 10  # 둘이면 딜러가 스몰이고 먼저 말한다
    say(g, "call", "check")
    assert g.turn != g.button


def test_raise_limits():
    g = new(3)
    for to in (30, 45, True, "40", None, 2010):
        no(g, g.turn, {"type": "raise", "to": to})
    no(g, g.turn, {"type": "check"})
    no(g, (g.turn + 1) % 3, {"type": "call"})
    say(g, 100)
    assert g.moves()["min"] == 180
    no(g, g.turn, {"type": "raise", "to": 180, "power": 9})


def test_short_all_in_does_not_reopen():
    g = new(3)
    a, b, c = g.turn, (g.turn + 1) % 3, (g.turn + 2) % 3
    g.stacks[c] = 110  # 빅 블라인드 20을 낸 뒤
    say(g, 100, "call", 130)
    assert g.turn == a and g.moves()["min"] is None and g.moves()["call"] == 30
    say(g, "call")
    assert g.turn == b and g.moves()["min"] is None


def test_side_pots_and_refund():
    g = new(3)
    a, b, c = g.turn, (g.turn + 1) % 3, (g.turn + 2) % 3
    g.stacks[b], g.stacks[c] = 290, 580  # 블라인드까지 300, 600
    total = chips(g)
    g.cards[a], g.cards[b], g.cards[c] = C("C2 D7"), C("SA HA"), C("SK HK")
    g.deck = C("C9 D3 S4 H8 DJ")
    say(g, 2000, "call", "call")
    assert g.phase == "result" and chips(g) == total
    assert g.stacks == [{a: 1400, b: 900, c: 600}[i] for i in range(3)]
    assert [w["amount"] for w in g.wins] == [600, 900]


def test_split_pot_and_odd_chip():
    g = new(3)
    d = g.button
    g.cards = [C("C2 D3"), C("H2 S3"), C("S2 H3")]
    g.deck = C("SA SK HQ DJ C10")
    say(g, "call", "call", "check")
    say(g, 20, "call", "fold")
    while g.phase == "bet":
        say(g, "check")
    assert g.wins[0]["amount"] == 100 and sorted(x for _, x in g.wins[0]["gains"]) == [50, 50]
    assert chips(g) == 6000 and g.button == d


def test_everyone_folds_keeps_cards_hidden():
    g = new(3)
    say(g, 100, "fold", "fold")
    assert g.phase == "result" and g.wins[0]["name"] is None and g.wins[0]["amount"] == 50
    winner = g.wins[0]["gains"][0][0]
    other = (winner + 1) % 3
    assert g.view(other)["hands"][winner] == [None, None]
    g.act(winner, {"type": "show"})
    assert None not in g.view(other)["hands"][winner]
    for i in range(3):
        g.act(i, {"type": "ready"})
    assert g.hand_no == 2 and g.phase == "bet"


def seven_ready(players=3, seed=1):
    g = new(players, "seven", seed=seed)
    for i in range(players):
        g.act(i, {"type": "pick", "drop": 0, "open": 3})
    return g


def test_seven_poker_deal_and_boss():
    g = new(3, "seven")
    first = list(g.cards[0])
    for bad in ((0, 0), (4, 1), (True, 2), (None, 1)):
        no(g, 0, {"type": "pick", "drop": bad[0], "open": bad[1]})
    g.act(0, {"type": "pick", "drop": 0, "open": 1})
    assert g.cards[0] == [first[2], first[3], first[1]] and g.view(1)["hands"][0] == [None] * 3
    no(g, 0, {"type": "pick", "drop": 0, "open": 1})
    for i in (1, 2):
        g.act(i, {"type": "pick", "drop": 0, "open": 1})
    seen = g.view(1)["hands"][0]
    assert len(seen) == 4 and seen[:2] == [None, None] and None not in seen[2:]
    assert g.turn == g.boss and [m["name"] for m in g.moves()["named"]][0] == "삥"
    while g.phase == "bet":
        say(g, "check")
    assert all(len(c) == 7 for c in g.cards) and g.street == 4 and chips(g) == 6000


def test_seven_poker_bets():
    g = seven_ready()
    assert {m["name"]: m["to"] for m in g.moves()["named"]} == {"삥": 10}  # 판돈 30의 절반도 10칩 단위로 내린다
    say(g, 10)
    assert {m["name"]: m["to"] for m in g.moves()["named"]} == {"따당": 20, "하프": 30}
    no(g, g.turn, {"type": "raise", "to": 50})
    say(g, 30, 60, 120)
    assert g.moves()["named"] == []  # 한 바퀴에 네 번까지
    say(g, "call", "call")
    assert g.street == 2


@pytest.mark.parametrize("kind", ["holdem", "seven"])
def test_random_games(kind):
    rng = random.Random(4)
    for n in range(60):
        g = new(2 + n % (7 if kind == "holdem" else 5), kind, 0 if n % 2 else 10, n)
        for _ in range(3000):
            if g.over:
                break
            s = rng.choice(g.waiting())
            if g.phase == "choice":
                action = {"type": "pick", "drop": 1, "open": 2}
            elif g.phase == "result":
                action = {"type": "ready"}
            else:
                m = g.moves()
                ups = [x["to"] for x in m["named"]] or [x for x in (m["min"], m["max"]) if x]
                action = {"type": "check" if m["check"] else rng.choice(["call", "call", "fold"])}
                if ups and rng.random() < 0.3:
                    action = {"type": "raise", "to": rng.choice(ups)}
            g.act(s, action)
            assert chips(g) == 2000 * g.players and min(g.stacks) >= 0
            assert all(x % 10 == 0 for x in g.stacks)
        assert g.over and g.winners and sorted(g.places()) == list(range(g.players))


def test_stop_needs_everyone_still_playing():
    g = new(3)
    g.gone, g.stacks[0] = [0], 0
    no(g, 1, {"type": "stop"})
    g.act(0, {"type": "stop"})
    assert g.bot_waiting() == [1, 2]
    g.act(1, {"type": "agree"})
    assert not g.over
    g.act(2, {"type": "agree"})
    assert g.over and g.winners


@pytest.mark.parametrize("kind", ["holdem", "seven"])
def test_bots_use_only_visible_information(kind):
    rng = random.Random(3)
    for n in range(6):
        g = new(4, kind, seed=n)
        for _ in range(60):
            if g.over:
                break
            s, level = g.waiting()[0], rng.randint(1, 5)
            other = copy.deepcopy(g)
            # 남의 숨은 카드와 덱을 뒤섞어도 판단이 같아야 한다
            slots = [(i, k) for i in range(4) if i != s for k, c in enumerate(g.cards[i]) if c not in g.open_cards(i)]
            pile = [other.cards[i][k] for i, k in slots] + other.deck
            rng.shuffle(pile)
            for i, k in slots:
                other.cards[i][k] = pile.pop()
            other.deck = pile
            seed = rng.random()
            action = g.bot(s, level, random.Random(seed), 0)
            assert action == other.bot(s, level, random.Random(seed), 0)
            g.act(s, action)


@pytest.mark.parametrize("kind", ["holdem", "seven"])
def test_higher_level_wins_more(kind):
    rng, wins = random.Random(5), 0
    for i in range(60):
        g = new(2, kind, seed=i // 2)
        levels = [5, 1] if i % 2 else [1, 5]
        while not g.over:
            s = g.waiting()[0]
            g.act(s, g.bot(s, levels[s], rng, 0))
        wins += levels[g.winners[0]] == 5
    assert wins > 36


@pytest.mark.parametrize("text,result", [
    ("SA HA D3 C4 S5 H9 CJ", "SA HA"), ("SK HK D3 C3 S5 H9", "SK HK D3 C3"), ("SA H9 D3 C5", "SA"),
    ("S4 H5 D6 C7 S8 HK DK", "S4 H5 D6 C7 S8"),
])
def test_cards_that_make_the_hand(text, result):
    assert sorted(core(C(text))) == sorted(C(result))
