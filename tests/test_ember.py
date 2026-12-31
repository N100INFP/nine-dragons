import random

import pytest

from games._ember_data import CARDS, EMBER, GAP, GOAL, LAYOUTS, NEAR
from games.base import Illegal
from games.ember import UNITS, Game


def game(allies=False, seed=1):
    g = Game(2, {"allies": allies}, random.Random(seed))
    g.sides, g.turn = [EMBER, 1], 0
    g.units = [[0] * 7, [0] * 7]
    g.units[0][1] = g.units[1][6] = 2
    g.people[0]["coins"], g.people[1]["coins"] = 4, 2
    return g


def give(g, card, slot=19, coins=20):
    """맨 아래 줄의 카드를 바꿔 놓고 쓴다."""
    g.slots[slot] = card
    g.people[g.turn]["coins"] = coins
    g.act(g.turn, {"type": "take", "slot": slot, "how": "play"})


def find(**want):
    return next(c for c in CARDS if all(CARDS[c].get(k) == v for k, v in want.items()))


def test_data():
    for k in range(3):
        assert sum(c["chapter"] == k for c in CARDS.values()) == 23 and len(LAYOUTS[k][0]) == 20
        slots, over = LAYOUTS[k]
        last = slots[-1][0]
        assert all(over[i] or r == last for i, (r, _) in enumerate(slots))
    assert all(a in NEAR[b] for a in range(7) for b in NEAR[a])
    gives = {c["gives"]: c["chapter"] for c in CARDS.values() if c["gives"]}
    for c in CARDS.values():
        assert not c["via"] or gives[c["via"]] < c["chapter"]
    assert set(gives) == {c["via"] for c in CARDS.values() if c["via"]}


def test_take_sell_and_reveal():
    g = game()
    with pytest.raises(Illegal):
        g.act(1, {"type": "take", "slot": 19, "how": "sell"})
    for slot in (0, 13, 20, -1, True, None, "19"):
        with pytest.raises(Illegal):
            g.act(0, {"type": "take", "slot": slot, "how": "sell"})
    g.act(0, {"type": "take", "slot": 19, "how": "sell"})
    assert g.people[0]["coins"] == 5 and g.turn == 1 and not g.up[13]
    g.act(1, {"type": "take", "slot": 18, "how": "sell"})
    assert g.up[13] and g.view(0)["slots"][13]["card"]


def test_view_hides_secrets():
    g = game(True)
    text = str(g.view(0))
    down = [g.slots[i] for i in range(20) if not g.up[i]]
    assert all(CARDS[c]["name"] not in text for c in down)
    assert g.view(0)["people"][1]["hand"] == 3 and g.view(None)["people"][0]["hand"] == 3
    assert len(g.view(0)["people"][0]["hand"]) == 3


def test_prices():
    g = game()
    p = g.people[0]
    card = find(name="바람 타는 연")  # CCT
    assert g.card_price(0, card) == 3
    p["skills"] = [0, 0, 1, 0, 0]
    p["choices"] = ["SC", "WT"]
    assert g.card_price(0, card) == 0
    p["choices"] = ["SC"]
    p["tokens"] = ["sage"]
    assert g.card_price(0, card) == 0
    g.forts[0][3] = g.forts[0][4] = 1
    p.update(skills=[9] * 5, choices=[], tokens=[])
    assert g.site_price(0, 0) == 2
    p["tokens"] = ["deed"]
    assert g.site_price(0, 0) == 0
    p.update(skills=[0] * 5, tokens=["guide"], links=["b"])
    assert g.card_price(0, find(via="b")) == 0


def test_fight_and_conquest():
    g = game()
    g.units[1][2] = 1
    give(g, find(name="횃불 행렬"))
    assert g.view(0)["ask"]["values"] == [1, 2] and g.view(1)["ask"].get("values") is None
    with pytest.raises(Illegal):
        g.act(0, {"type": "pick", "value": 5})
    g.act(0, {"type": "pick", "value": 2})
    assert g.units[0][2] == 1 and g.units[1][2] == 0 and g.turn == 1
    g = game()
    g.units[0] = [1, 1, 0, 1, 1, 1, 0]
    g.forts[0][6] = 1  # 상대 부대가 있어도 망루는 싸우지 않는다
    give(g, find(name="횃불 행렬"))
    g.act(0, {"type": "pick", "value": 2})
    assert g.over and g.winners == [0] and g.how == "land"


def test_ambush():
    g = game()
    g.people[0]["tokens"] = ["ambush"]
    g.units[1][2] = 2
    give(g, find(name="횃불 행렬"))
    g.act(0, {"type": "pick", "value": 2})
    assert g.units[0][2] == 1 and g.units[1][2] == 0


def test_path_bonus_and_wins():
    g = game()
    g.people[0]["step"] = 2
    give(g, find(name="달빛 이정표"), coins=0)
    assert g.people[0]["coins"] == 2
    g.turn = 1
    g.people[1]["step"] = GAP + 2
    give(g, find(name="여울 징검다리"), slot=18)
    assert g.over and g.winners == [1] and g.distance() == 0
    g = game()
    g.people[0]["step"] = GOAL - 1
    give(g, find(name="여울 징검다리"))
    assert g.over and g.winners == [0] and g.people[0]["step"] == GOAL


def test_tribes():
    g = game()
    g.people[0]["tribes"] = [1, 1, 0, 0, 0, 0]
    give(g, find(chapter=0, tribe=0))  # 같은 부족 둘: 그 부족 징표 둘 가운데 하나
    values = g.view(0)["ask"]["values"]
    assert [t["tribe"] for t in values] == [0, 0]
    assert g.view(1)["ask"] == {"kind": "token", "count": 1}
    g = game()
    g.people[0]["tribes"] = [0, 1, 1, 1, 1, 1]
    give(g, find(chapter=0, tribe=0))
    assert g.over and g.how == "tribes"


def test_again_and_last_card():
    g = game()
    g.slots = [None] * 19 + [g.slots[19]]
    g.act(0, {"type": "take", "slot": 19, "how": "sell"})
    assert g.chapter == 1 and g.turn == 1
    g.chapter = 2
    g.slots = [None] * 19 + [g.slots[19]]
    g.units = [[1] * 7, [0] * 7]
    g.units[0][0] = 0
    g.act(1, {"type": "take", "slot": 19, "how": "sell"})
    assert g.over and g.winners == [0] and g.how == "end"


def test_allies():
    g = game(True)
    p = g.people[0]
    p.update(hand=["fiddler", "firefly", "bell"], power=3)
    g.charms = []
    g.act(0, {"type": "ally", "ally": "fiddler"})
    assert p["coins"] == 7 and p["power"] == 2 and g.turn == 0
    with pytest.raises(Illegal):
        g.act(0, {"type": "ally", "ally": "firefly"})  # 차례마다 한 번
    g.act(0, {"type": "take", "slot": 19, "how": "sell"})
    assert g.turn == 1
    g.people[1].update(power=0)
    g.act(1, {"type": "take", "slot": 18, "how": "sell"})
    g.act(0, {"type": "take", "slot": 17, "how": "sell"})
    assert g.turn == 0 and g.acted  # 동료를 부를 수 있으면 기다린다
    g.act(0, {"type": "ally", "ally": "fiddler"})
    assert g.turn == 0 and not g.acted and p["out"] == [] and p["power"] <= 2


def test_waste_takes_last_card():
    g = game(True)
    g.people[0].update(out=["witch"], hand=[], power=2)
    g.slots = [None] * 19 + [g.slots[19]]
    g.act(0, {"type": "ally", "ally": "witch"})
    assert g.chapter == 1 and g.turn == 0


@pytest.mark.parametrize("allies", [False, True])
def test_random_games(allies):
    for seed in range(60):
        rng = random.Random(seed)
        g = Game(2, {"allies": allies}, rng)
        for _ in range(400):
            if g.over:
                break
            g.act(g.turn, g.bot(g.turn, 1 + seed % 2, rng, 0))
            for s in (0, 1):
                assert g.people[s]["coins"] >= 0 and 0 <= sum(g.units[s]) <= UNITS and min(g.units[s]) >= 0
                assert g.people[s]["power"] >= 0
            assert not any(a and b for a, b in zip(*g.units))
            g.view(0)
        assert g.over and g.winners
