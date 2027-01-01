import random

import pytest

from games._ember_data import ALLIES, CARDS, EMBER, LAYOUTS, NEAR, SITES, TOKENS, TRACK
from games.base import Illegal
from games.ember import UNITS, Game


def game(allies=False, seed=1):
    g = Game(2, {"allies": allies}, random.Random(seed))
    g.sides, g.turn = [EMBER, 1], 0
    g.units = [[0] * 7, [0] * 7]
    g.units[0][1] = g.units[1][6] = 2
    g.people[0]["coins"], g.people[1]["coins"] = 3, 2
    return g


def give(g, card, slot=19, coins=20):
    """맨 아래 줄의 카드를 바꿔 놓고 쓴다."""
    g.slots[slot] = card
    g.people[g.turn]["coins"] = coins
    g.act(g.turn, {"type": "take", "slot": slot, "how": "play"})


def find(**want):
    return next(c for c in CARDS if all(CARDS[c].get(k) == v for k, v in want.items()))


def test_data_matches_original_counts():
    kinds = [dict(skill=8, coin=4, path=4, tribe=4, army=3), dict(skill=7, coin=2, path=5, tribe=4, army=5),
             dict(coin=2, path=5, tribe=4, army=6, trick=6)]
    for k in range(3):
        mine = [c for c in CARDS.values() if c["chapter"] == k]
        assert {t: sum(c["kind"] == t for c in mine) for t in kinds[k]} == kinds[k] and len(mine) == 23
        slots, over = LAYOUTS[k]
        assert len(slots) == 20 and all(over[i] or r == slots[-1][0] for i, (r, _) in enumerate(slots))
    assert all(a in NEAR[b] for a in range(7) for b in NEAR[a]) and sum(map(len, NEAR)) == 20
    gives = {c["gives"]: c["chapter"] for c in CARDS.values() if c["gives"]}
    assert len(gives) == 17 and sorted(gives) == sorted(c["via"] for c in CARDS.values() if c["via"])
    assert all(gives[c["via"]] < c["chapter"] for c in CARDS.values() if c["via"])
    assert all(len(s["cost"]) == 6 for s in SITES) and len(TOKENS) == 18
    assert [sum(a["side"] == s for a in ALLIES.values()) for s in (0, 1)] == [7, 7]


def test_take_sell_and_reveal():
    g = game()
    with pytest.raises(Illegal):
        g.act(1, {"type": "take", "slot": 19, "how": "sell"})
    for slot in (0, 13, 20, -1, True, None, "19"):
        with pytest.raises(Illegal):
            g.act(0, {"type": "take", "slot": slot, "how": "sell"})
    g.act(0, {"type": "take", "slot": 19, "how": "sell"})
    assert g.people[0]["coins"] == 4 and g.turn == 1 and not g.up[13]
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
    card = find(name="바람을 탄 날개")  # SCC
    assert g.card_price(0, card) == 3
    p["skills"] = [0, 0, 1, 0, 0]
    p["choices"] = ["TSC", "LW"]  # 여럿 가운데 하나만 쓴다
    assert g.card_price(0, card) == 1
    p["tokens"] = ["sage"]
    assert g.card_price(0, card) == 0
    g.forts[0][3] = g.forts[0][4] = 1
    p.update(skills=[9] * 5, choices=[], tokens=[])
    assert g.site_price(0, 0) == 2
    p["tokens"] = ["deed"]
    assert g.site_price(0, 0) == 0
    p.update(skills=[0] * 5, tokens=["peddler"], links=["b"])
    assert g.card_price(0, find(via="b")) == 0 and g.sale(0) == 2


def test_fight_and_conquest():
    g = game()
    g.units[1][2] = 1
    give(g, find(name="호수 선단"))
    assert g.view(0)["ask"]["values"] == [1, 2] and g.view(1)["ask"].get("values") is None
    with pytest.raises(Illegal):
        g.act(0, {"type": "pick", "value": 5})
    g.act(0, {"type": "pick", "value": 2})
    assert g.units[0][2] == 1 and g.units[1][2] == 0 and g.turn == 1
    g = game()
    g.units[0] = [1, 1, 0, 1, 1, 1, 0]
    g.forts[0][6] = 1  # 상대 부대가 있어도 망루는 싸우지 않는다
    give(g, find(name="호수 선단"))
    g.act(0, {"type": "pick", "value": 2})
    assert g.over and g.winners == [0] and g.how == "land"


def test_path_rides_along_and_wins():
    g = game()
    g.people[0]["step"] = 2
    give(g, find(name="달빛 이정표"), coins=0)
    assert g.people[0]["coins"] == 1 and g.view(0)["track"] == TRACK
    for seat in (0, 1):  # 불씨가 얼마나 갔든 그림자는 자기 14칸을 채우면 따라잡는다
        g = game()
        g.turn = seat
        g.people[0]["step"], g.people[1]["step"] = 13, 13
        give(g, find(name="마지막 고개"))
        assert g.over and g.winners == [seat] and g.people[seat]["step"] == TRACK


def test_tokens_that_last():
    g = game()
    g.people[0]["tokens"] = ["market", "stride"]
    give(g, find(name="국경의 밤시장"))
    assert g.turn == 0 and g.people[0]["coins"] == 24 and g.people[0]["step"] == 1
    g = game()
    g.people[0]["tokens"] = ["muster", "anywhere"]
    give(g, find(name="나루터 파수꾼"))
    g.act(0, {"type": "pick", "value": 4})
    assert g.units[0][4] == 2
    g = game()
    g.people[0]["tokens"] = ["march"]
    give(g, find(chapter=0, tribe=0))
    assert g.view(0)["ask"]["kind"] == "move" and g.view(0)["ask"]["count"] == 2


def test_sites():
    g = game()
    g.sites, g.people[0]["coins"] = [1, 4, 6], 30
    g.act(0, {"type": "site", "region": 4})
    assert g.forts[0][4] == 1 and g.units[0][4] == 3 and g.people[0]["coins"] == 24 and g.turn == 1
    with pytest.raises(Illegal):
        g.act(1, {"type": "site", "region": 4})
    g.turn = 0
    g.act(0, {"type": "site", "region": 6})  # 빠진 세 장까지 고를 수 있다
    assert len(g.view(0)["ask"]["items"]) == 3 and not g.units[0][6] and g.units[1][6] == 2


def test_tribes():
    g = game()
    g.people[0]["tribes"] = [1, 1, 0, 0, 0, 0]
    give(g, find(chapter=0, tribe=0))  # 같은 종족 둘: 그 종족 징표 둘 가운데 하나
    values = g.view(0)["ask"]["values"]
    assert [TOKENS[t]["tribe"] for t in values] == [0, 0]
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
    p.update(hand=["brook", "firefly", "shield"], power=3)
    g.charms = []
    g.act(0, {"type": "ally", "ally": "brook"})
    assert p["coins"] == 6 and p["power"] == 2 and g.turn == 0
    with pytest.raises(Illegal):
        g.act(0, {"type": "ally", "ally": "firefly"})  # 차례마다 한 번
    g.act(0, {"type": "take", "slot": 19, "how": "sell"})
    assert g.turn == 1
    g.people[1].update(power=0)
    g.act(1, {"type": "take", "slot": 18, "how": "sell"})
    g.act(0, {"type": "take", "slot": 17, "how": "sell"})
    assert g.turn == 0 and g.acted  # 동료를 부를 수 있으면 기다린다
    g.act(0, {"type": "ally", "ally": "brook"})
    assert g.turn == 1 and p["out"] == [] and p["power"] == 0 and p["coins"] == 13 and g.people[1]["coins"] == 1


def call(g, ally, out, *picks):
    """ally를 부르거나(out=False) 떠나보낸다."""
    p = g.people[g.turn]
    p.update(power=3, hand=[] if out else [ally], out=[ally] if out else [])
    g.called = g.acted = False
    g.act(g.turn, {"type": "ally", "ally": ally})
    for v in picks:
        g.act(g.turn, {"type": "pick", "value": v})
    p["power"] = 0


def test_allies_that_hinder():
    g = game(True)
    call(g, "fiddler", True)
    assert g.people[1]["jam"] == 2
    g.turn = 1
    give(g, find(name="꺼지지 않는 노래"))
    assert g.people[1]["jam"] == 0 and g.people[1]["step"] == 1
    g = game(True)
    g.turn = 1
    g.units[0] = [0, 2, 0, 1, 0, 0, 0]
    call(g, "giant", True, [1, 3])
    assert g.units[0][1] == 1 and g.units[0][3] == 0 and 3 not in g.paths(0, 1) and 3 in g.paths(1, 1)
    call(g, "tapir", False, 0)
    call(g, "chief", False, g.sites[0])
    g.turn, g.people[0]["tribes"], g.people[0]["coins"] = 0, [1, 0, 0, 0, 0, 0], 30
    with pytest.raises(Illegal):
        g.act(0, {"type": "site", "region": g.sites[0]})
    give(g, find(chapter=0, tribe=0))
    assert g.people[0]["tokens"] == []


def test_forced_card():
    g = game(True)
    g.turn = 1
    g.people[0]["power"] = 0
    call(g, "jester", True, 17)
    g.act(1, {"type": "take", "slot": 19, "how": "sell"})
    for bad in ({"slot": 18, "how": "sell"}, {"slot": 17, "how": "play"}):
        with pytest.raises(Illegal):
            g.act(0, {"type": "take", **bad})
    g.act(0, {"type": "take", "slot": 17, "how": "sell"})
    assert g.forced is None and g.view(0)["forced"] is None


def test_hound_and_king():
    g = game(True)
    g.turn = 1
    g.people[0].update(hand=["brook"], out=[])
    call(g, "hound", False)
    assert g.people[0]["out"] == ["brook"] and g.people[0]["coins"] == 3
    call(g, "hound", True)  # 하나뿐이면 저절로 골라진다
    assert g.people[1]["coins"] == 7 and g.people[0]["coins"] == 1 and g.people[0]["out"] == ["brook"]
    skill = find(skill="SS")
    g.people[0].update(cards=[skill], skills=[2, 0, 0, 0, 0])
    call(g, "king", True)
    assert g.people[1]["skills"][0] == 2 and g.people[0]["skills"][0] == 0


def test_ranger_takes_last_card():
    g = game(True)
    g.slots = [None] * 19 + [g.slots[19]]
    call(g, "ranger", False)
    assert g.chapter == 1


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
