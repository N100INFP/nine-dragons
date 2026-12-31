import copy
import json
import pickle
import random

import pytest

from games._chimney_bot import clone
from games.base import Illegal
from games.chimney import CLOSED, EDGES, HAND, N, RIVER, SLOTS, Game


def new(players=2, seed=1, **options):
    return Game(players, {"length": 5, "weather": False, "crafts": False, **options}, random.Random(seed))


def edge(a, b):
    return EDGES.index((a, b))


def slot(place, i=0):
    return [s for s, (p, _) in enumerate(SLOTS) if p == place][i]


def order(market, points=5, money=3, **goods):
    return {"market": market, "goods": goods, "points": points, "money": money}


def test_build_costs_money_and_buys_missing_charcoal():
    g = new()
    s = g.turn
    g.act(s, {"type": "build", "slot": slot(4), "kind": "s"})
    assert g.slots[slot(4)] == [s, "s", 1, 2]
    assert g.seats[s]["money"] == 16 - 6 - 3
    with pytest.raises(Illegal):      # 이어지지 않은 마을
        g.act(s, {"type": "build", "slot": slot(12), "kind": "p"})
    with pytest.raises(Illegal):      # 이 터에 없는 업종
        g.act(s, {"type": "build", "slot": slot(4, 2), "kind": "w"})


def test_two_acts_then_next_player():
    g = new()
    s = g.turn
    g.act(s, {"type": "labor"})
    assert g.turn == s
    g.act(s, {"type": "labor"})
    assert g.turn == 1 - s
    with pytest.raises(Illegal):
        g.act(s, {"type": "labor"})


def test_using_a_rivals_goods_pays_them():
    g = new()
    s, r = g.turn, 1 - g.turn
    g.slots[slot(8)] = [r, "p", 1, 2]
    g.slots[slot(11)] = [s, "c", 1, 3]
    g.roads[edge(8, 11)] = [r, False]
    g.roads[edge(11, 14)] = [s, False]
    g.seats[s]["orders"] = [order(1, p=1, c=1)]
    g.act(s, {"type": "deliver", "order": 0})
    assert g.seats[s]["money"] == 16 - 2 + 3 and g.seats[s]["score"] == 5
    assert g.seats[r]["money"] == 18 and g.seats[r]["score"] == 1
    assert g.slots[slot(8)][3] == 1 and g.slots[slot(11)][3] == 2
    routes = [m["route"] for m in g.events[0]["moved"]]
    assert [8, 11, N + 1] in routes


def test_delivery_needs_connected_goods():
    g = new()
    s = g.turn
    g.slots[slot(11)] = [s, "c", 1, 3]
    g.seats[s]["orders"] = [order(1, c=1)]
    with pytest.raises(Illegal):
        g.act(s, {"type": "deliver", "order": 0})


def test_rain_cuts_river_roads():
    g = new(weather=True)
    e = edge(4, 8)
    assert e in RIVER
    g.roads[e] = [0, False]
    assert 8 in g.reach(4)
    g.now = {"kind": "rain", "what": None}
    assert 8 not in g.reach(4)


def test_work_fills_charcoal_first():
    g = new()
    s = g.turn
    g.slots[slot(4, 2)] = [s, "c", 1, 0]
    g.slots[slot(4)] = [s, "s", 1, 0]
    g.act(s, {"type": "work", "slots": [slot(4), slot(4, 2)]})
    assert g.slots[slot(4)][3] == 2 and g.slots[slot(4, 2)][3] == 2
    assert g.seats[s]["money"] == 16


def test_steam_and_third_level_wait_for_second_era():
    g = new()
    s = g.turn
    g.roads[0] = [s, False]
    g.slots[slot(1)] = [s, "c", 2, 4]
    for a in ({"type": "steam", "edge": 0}, {"type": "upgrade", "slot": slot(1)}):
        with pytest.raises(Illegal):
            g.act(s, a)
    g.era = 2
    g.act(s, {"type": "steam", "edge": 0})
    assert g.roads[0] == [s, True]


def test_take_limits_and_hidden_orders():
    g = new()
    s = g.turn
    with pytest.raises(Illegal):
        g.act(s, {"type": "take", "picks": [0, 1]})
    before = g.board[0]
    g.act(s, {"type": "take", "picks": [0]})
    assert before in g.seats[s]["orders"] and len(g.seats[s]["orders"]) == HAND and len(g.board) == 4
    assert "orders" not in json.dumps(g.view(None)["me"])
    assert g.view(1 - s)["seats"][s]["orders"] == HAND


@pytest.mark.parametrize("bad", [None, [], "x", {}, {"type": "build", "slot": True, "kind": "c"}, {"type": "build", "slot": 0, "kind": []},
                                 {"type": "road", "edge": -1}, {"type": "work", "slots": ["a"]}, {"type": "work", "slots": [1, 1]},
                                 {"type": "take", "picks": [{}]}, {"type": "take", "picks": [-2]}, {"type": "deliver", "order": 9}])
def test_bad_actions(bad):
    g = new()
    with pytest.raises(Illegal):
        g.act(g.turn, bad)


def test_bot_sees_no_hidden_orders_and_changes_nothing():
    g = new(3)
    s = g.turn
    c = clone(g, s)
    assert all(not o["goods"] for i in range(3) if i != s for o in c.seats[i]["orders"])
    before = pickle.dumps(copy.deepcopy(g.__dict__))
    g.bot(s, 5, random.Random(1), 0)
    assert pickle.dumps(copy.deepcopy(g.__dict__)) == before


@pytest.mark.parametrize("players", [2, 3, 4])
@pytest.mark.parametrize("extra", [False, True])
def test_full_games(players, extra):
    g = new(players, players, length=4, weather=extra, crafts=extra)
    rng = random.Random(7)
    acts = 0
    while not g.over:
        s = g.turn
        g.act(s, g.bot(s, 1 + (s + acts) % 5, rng, 0))
        json.dumps(g.view(s))
        acts += 1
        assert all(p["money"] >= 0 and len(p["orders"]) <= HAND for p in g.seats)
    assert acts == players * 3 * 4 * 2
    assert g.winners
    assert all(p["score"] == sum(p["parts"].values()) for p in g.seats)
    assert all(s is None or SLOTS[i][0] not in CLOSED[players] for i, s in enumerate(g.slots))
