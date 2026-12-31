import copy
import random

import pytest

from games.base import Illegal
from games._dog_hill_cards import CARDS, DOGS
from games.dog_hill import Game, end_score, payment, show_score, walk, wish_score

OPTIONS = {"days": 5, "world": False, "toys": False, "weather": False}


def new(players=2, seed=1, **options):
    return Game(players, {**OPTIONS, **options}, random.Random(seed))


def home(*ids, treats=(0, 0, 0), asleep=()):
    return {"treats": list(treats), "hearts": 0, "coupon": 0, "wishes": [],
            "yard": [[id, id not in asleep, False] for id in ids]}


def go(p, start=0, limit=None, leash=5, weather=None):
    return walk(p, start, limit, leash, weather, random.Random(1))


def test_payment_substitutes_two_for_one_and_uses_coupon():
    p = home(treats=(1, 4, 0))
    assert payment(p, [1, 0, 1]) == ([1, 2, 0], False)
    assert payment(p, [2, 0, 2]) is None
    p["coupon"] = 1
    assert payment(p, [1, 0, 1]) == ([1, 0, 0], True)
    assert payment(home(), [0, 0, 0]) == ([0, 0, 0], False)


def test_walk_runs_in_order_and_puts_dogs_to_sleep():
    p = home("maltese", "collie", "jindo")
    steps = go(p)
    assert [s["hearts"] for s in steps] == [1, 2, 2]
    assert p["hearts"] == 5
    assert [i[1] for i in p["yard"]] == [False, False, True]  # 진돗개는 잠들지 않는다


def test_walk_stops_at_sleeping_dog_and_leash():
    assert len(go(home("maltese", "collie", "vizsla", asleep=("collie",)))) == 1
    assert len(go(home("maltese", "collie", "vizsla"), leash=2)) == 2
    assert len(go(home("maltese", "collie", "vizsla"), limit=1)) == 1


def test_leash_trick_extends_only_a_full_walk():
    ids = ("border", "maltese", "collie")
    assert len(go(home(*ids), leash=2)) == 3
    assert len(go(home(*ids), leash=2, limit=1)) == 1


def test_lead_tail_and_pals():
    p = home("pointer", "malinois", "vizsla")
    assert [s["hearts"] for s in go(p)] == [3, 1, 3]
    assert go(home("corgi", "collie", "maltese"))[0]["hearts"] == 1


def test_long_walk_bonus():
    p = home("maltese", "collie", "setter", "newfie")
    assert go(p)[-1]["bonus"] == 3
    assert p["hearts"] == 1 + 2 + 2 + 3 + 3


def test_dogs_without_walk_trick_are_skipped_and_toys_are_free():
    p = home("oes", "maltese", "seesaw", "collie")
    assert [s["at"] for s in go(p, leash=2)] == [1, 2, 3]
    assert p["yard"][0][1]


def test_snow_and_bloom():
    assert go(home("newfie"), weather="snow")[0]["hearts"] == 4
    assert go(home("maltese"), weather="bloom")[0]["hearts"] == 2


def test_show_counts_only_awake_dogs():
    p = home("jindo", "greyhound", "seesaw", asleep=("greyhound",))
    assert show_score("run", p["yard"]) == DOGS["jindo"]["stats"][0]
    assert show_score("awake", p["yard"]) == 1


def test_wishes_and_end_tricks():
    p = home("bouvier", "corgi", "border", "maltese")
    assert end_score(p) == 3
    assert wish_score("herd", p) == 6
    assert wish_score("pairs", p) == 4
    assert wish_score("mix", p) == 2


def test_join_fires_once_between_own_turns_only_when_awake():
    g = new(3, world=True)
    a, b, c = g.turn, (g.turn + 1) % 3, (g.turn + 2) % 3
    g.homes[c]["yard"] = [["komondor", True, False]]
    g.act(a, {"type": "nap", "treat": 0})
    g.act(b, {"type": "nap", "treat": 0})
    assert g.homes[c]["hearts"] == 2


def test_season_wakes_dogs_and_awards_show():
    g = new(days=4)
    g.shows[0] = "awake"
    first = g.turn
    g.homes[first]["yard"] = [["maltese", True, False], ["collie", False, False]]
    for _ in range(8):
        g.act(g.turn, {"type": "gather", "plate": 0})
    assert g.season == 1 and g.turn != first
    assert g.homes[first]["hearts"] == 4
    assert all(i[1] for i in g.homes[first]["yard"])


@pytest.mark.parametrize("action", [
    {"type": "gather", "plate": True}, {"type": "gather", "plate": 9}, {"type": "nap", "treat": -1},
    {"type": "walk", "at": 0}, {"type": "adopt", "card": [], "at": 0}, {"type": "adopt", "card": "없음", "at": 0},
    {"type": "build", "card": "seesaw", "at": 0},
])
def test_bad_actions(action):
    g = new()
    with pytest.raises(Illegal):
        g.act(g.turn, action)


def test_view_hides_other_wishes_and_deck():
    g = new()
    v = g.view(0)
    assert v["homes"][0]["wishes"] and not v["homes"][1]["wishes"]
    assert v["homes"][1]["parts"]["wishes"] is None
    assert isinstance(v["deck"], int)


@pytest.mark.parametrize("players", [2, 3, 4, 5])
def test_bot_games_with_all_expansions(players):
    g, rng = new(players, players, world=True, toys=True, weather=True), random.Random(3)
    while not g.over:
        seat, before = g.turn, [len(p["yard"]) for p in g.homes]
        previews = g.view(seat)["walks"]
        action = copy.deepcopy(g).bot(seat, 1 + (seat + players) % 5, rng, 0)
        hearts = g.homes[seat]["hearts"]
        if action["type"] == "walk":  # 미리 보여 준 결과와 실제가 같다
            plan = next(o for o in previews[action["at"]] if o["count"] == action["count"]) if any(
                o["count"] == action["count"] for o in previews[action["at"]]) else None
            season = g.season
            g.act(seat, action)
            if plan and g.season == season and not g.over:
                assert g.homes[seat]["hearts"] - hearts == plan["hearts"]
        else:
            g.act(seat, action)
        assert all(min(p["treats"]) >= 0 for p in g.homes)
        assert all(len(p["yard"]) >= n for p, n in zip(g.homes, before))
        placed = [i[0] for p in g.homes for i in p["yard"] if i[0] in DOGS]
        assert len(placed + g.park + g.deck) == len(set(placed + g.park + g.deck)) == 75
    assert g.winners
    assert all(CARDS[i[0]] for p in g.homes for i in p["yard"])
