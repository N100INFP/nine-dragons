import copy
import random

import pytest

from games.base import Illegal
from games.splendor import CARDS, GOODS, HOLD, MOON, MOONS, SUPPLY, Game


def game(n=2):
    g = Game(n, {}, random.Random(1))
    g.first = g.turn = 0
    return g


def ok(g, seat, move):
    try:
        g.act(seat, move)
    except Illegal:
        return False
    return True


def test_deck():
    assert len(CARDS) == 90 and len({c["name"] for c in CARDS.values()}) == 90
    for tier, (count, average) in enumerate(((40, 4.1), (30, 6.8), (20, 10.8))):
        costs = [sum(c["cost"].values()) for c in CARDS.values() if c["tier"] == tier]
        assert len(costs) == count and abs(sum(costs) / count - average) < 0.1
    assert all(len(c["cost"]) <= 3 for c in CARDS.values())  # 값은 카드 한 줄에 들어가야 한다


def test_gather_rules():
    g = game()
    assert not ok(g, 1, {"type": "gather", "goods": ["jade"]})
    for bad in (["jade", "jade", "amber"], ["orb"], [], list(GOODS[:4]), "jade", [1], None):
        assert not ok(g, 0, {"type": "gather", "goods": bad})
    assert ok(g, 0, {"type": "gather", "goods": ["jade", "jade"]})
    assert not ok(g, 1, {"type": "gather", "goods": ["jade", "jade"]})  # 4개 이상 남아야 한다
    assert ok(g, 1, {"type": "gather", "goods": ["jade", "amber", "pearl"]})
    assert g.round == 2 and g.turn == 0


def test_log_numbers_and_secrets():
    g = game()
    ok(g, 0, {"type": "keep", "tier": 1})
    assert g.view(1)["log"][-1]["id"] is None
    rng = random.Random(3)
    for _ in range(12):
        assert ok(g, g.turn, bot(g, rng))
    assert [e["n"] for e in g.view(0)["log"]] == list(range(len(g.log) - 6, len(g.log)))


def test_keep_is_secret():
    g = game()
    assert ok(g, 0, {"type": "keep", "tier": 2})
    card = g.shops[0]["kept"][0]
    assert g.shops[0]["goods"][MOON] == 1
    assert g.view(0)["players"][0]["kept"][0]["id"] == card
    for seat in (1, None):
        assert g.view(seat)["players"][0]["kept"] == [{"tier": 2}]
        assert CARDS[card]["name"] not in str(g.view(seat))


def test_open_uses_discount_and_moon():
    g = game()
    g.shelves[0][0] = "0jade0"  # 유자 2, 대추 1, 꽃 1
    g.shops[0]["menus"] = ["0amethyst1"]
    g.shops[0]["goods"].update(amber=1, orb=1)
    assert g.price(0, "0jade0") is None
    assert not ok(g, 0, {"type": "open", "card": "0jade0"})
    g.shops[0]["goods"]["orb"] = 2
    assert g.price(0, "0jade0") == {"amber": 1, "orb": 2}
    assert ok(g, 0, {"type": "open", "card": "0jade0"})
    assert g.shops[0]["goods"]["orb"] == 0 and "0jade0" in g.shops[0]["menus"]
    assert not ok(g, 1, {"type": "open", "card": "없는 것"})
    assert not ok(g, 1, {"type": "open", "card": []})


def test_gather_needs_three_kinds_when_available():
    g = game()
    assert not ok(g, 0, {"type": "gather", "goods": ["jade", "amber"]})
    g.supply.update(pearl=0, coral=0, amethyst=0)
    assert ok(g, 0, {"type": "gather", "goods": ["jade", "amber"]})


def test_choose_between_two_guests():
    g = game()
    g.guests = [{"name": n, "points": 3, "needs": {"jade": 1}} for n in ("가", "나", "다")]
    g.shops[0]["menus"] = ["0jade0"]
    assert ok(g, 0, {"type": "gather", "goods": ["amber", "amber"]})
    assert g.turn == 0 and g.view(0)["choosing"] == ["가", "나", "다"]
    assert not ok(g, 0, {"type": "gather", "goods": ["pearl", "pearl"]})
    for bad in (None, "라", ["가"]):
        assert not ok(g, 0, {"type": "guest", "guest": bad})
    assert ok(g, 0, {"type": "guest", "guest": "나"})
    assert g.turn == 1 and g.points(0) == 3 and [x["name"] for x in g.guests] == ["가", "다"]


def test_return_extra():
    g = game()
    g.shops[0]["goods"].update(jade=4, amber=4)
    assert ok(g, 0, {"type": "gather", "goods": ["pearl", "coral", "amethyst"]})
    assert g.turn == 0 and g.view(0)["returning"] == 1
    assert not ok(g, 0, {"type": "gather", "goods": ["amethyst"]})
    assert not ok(g, 0, {"type": "return", "goods": ["orb"]})
    assert ok(g, 0, {"type": "return", "goods": ["jade"]}) and g.turn == 1


def test_everyone_gets_equal_turns_and_tie_break():
    g = game()
    g.guests = []
    g.shops[0]["menus"] = ["2jade2", "2amber2", "2pearl2"]
    g.shops[1]["menus"] = ["2amethyst2", "2coral2", "2jade1", "0jade6"]
    ok(g, 0, {"type": "gather", "goods": ["jade", "jade"]})
    assert not g.over
    ok(g, 1, {"type": "gather", "goods": ["amber", "amber"]})
    assert g.over and g.winners == [0]  # 점수가 같으면 보물이 적은 쪽


def bot(g, rng):
    s = g.turn
    p = g.shops[s]
    if g.choosing:
        return {"type": "guest", "guest": rng.choice(g.visitors(s))["name"]}
    if g.returning:
        pool = [k for k, n in p["goods"].items() for _ in range(n)]
        return {"type": "return", "goods": rng.sample(pool, g.held(s) - HOLD)}
    can = g.buyable(s)
    if can:
        return {"type": "open", "card": max(can, key=lambda c: CARDS[c]["points"])}
    if g.held(s) >= 8 and len(p["kept"]) < 3:
        return {"type": "keep", "card": next(c for r in g.shelves for c in r if c)}
    left = [k for k in GOODS if g.supply[k]]
    if left:
        return {"type": "gather", "goods": rng.sample(left, min(3, len(left)))}
    return {"type": "pass"} if g.stuck(s) else {"type": "keep", "tier": next(
        t for t in range(3) if g.decks[t])}


@pytest.mark.parametrize("n", [2, 3, 4])
def test_full_games(n):
    rounds = []
    for seed in range(60):
        rng = random.Random(seed)
        g = Game(n, {}, rng)
        while not g.over:
            assert ok(g, g.turn, bot(g, rng))
            for k in (*GOODS, MOON):
                total = g.supply[k] + sum(p["goods"][k] for p in g.shops)
                assert g.supply[k] >= 0 and total == (MOONS if k == MOON else SUPPLY[n])
            assert g.round < 300
        rounds.append(g.round)
        assert g.winners
    assert max(rounds) < 60


@pytest.mark.parametrize("level", [1, 2, 3, 4, 5])
def test_bots_finish_and_never_peek(level):
    from games._splendor_bot import choose
    rng = random.Random(level)
    g = Game(3, {}, rng)
    while not g.over:
        # 남이 찜한 보물와 더미 순서가 달라져도 같은 수를 두어야 한다
        seat, other = g.turn, copy.deepcopy(g)
        for deck in other.decks:
            deck.reverse()
        for s, shop in enumerate(other.shops):
            if s != seat:
                shop["kept"] = [c[:-1] + "0" for c in shop["kept"]]
        state = rng.getstate()
        move = choose(g, seat, level, rng)
        after = rng.getstate()
        rng.setstate(state)
        assert choose(other, seat, level, rng) == move
        rng.setstate(after)
        g.act(seat, move)
        assert g.round < 150


def test_games_saved_under_old_names_continue():
    import pickle
    new = {"jade": "leaf", "amber": "yuja", "pearl": "honey", "coral": "jujube", "amethyst": "flower", "orb": "moon"}
    rng = random.Random(5)
    g = Game(3, {}, rng)
    for _ in range(40):
        g.act(g.turn, bot(g, rng))

    def back(x):
        if isinstance(x, dict):
            return {back(k): back(v) for k, v in x.items()}
        if isinstance(x, list):
            return [back(v) for v in x]
        if isinstance(x, str) and x[1:-1] in new and x[0] in "012":
            return x[0] + new[x[1:-1]] + x[-1]
        return new.get(x, x) if isinstance(x, str) else x
    old = Game.__new__(Game)
    old.__dict__.update({k: v if k == "rng" else back(v) for k, v in g.__dict__.items()})
    assert "leaf" in old.supply
    again = pickle.loads(pickle.dumps(old))
    assert again.view(0) == g.view(0)
