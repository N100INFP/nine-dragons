import copy
import random

import pytest

from games import _harmony_board as land
from games._harmony_cards import CARDS, deck
from games.base import Illegal
from games.harmony import Game


def new(players=2, seed=1, **options):
    return Game(players, {**{o["id"]: o["default"] for o in Game.options}, **options}, random.Random(seed))


def cell(board, q, y2):
    return land.LANDS[board].pos.index((q, y2))


def points(board, layout, towers=()):
    stacks = [""] * len(land.LANDS[board].cells)
    for at, stack in layout.items():
        stacks[cell(board, *at)] = stack
    return {k: v[0] for k, v in land.landscape(board, stacks, towers).items()}


def play(g, level=3, seed=0):
    rng = random.Random(seed)
    while not g.over:
        seat = g.waiting()[0]
        g.act(seat, copy.deepcopy(g).bot(seat, level, rng, 0))
    return g


def test_boards():
    assert {k: len(v.cells) for k, v in land.LANDS.items()} == {"river": 23, "isle": 23, "clearing": 26, "dry": 25}
    assert len(land.LANDS["dry"].wet) == 6
    for b in land.LANDS.values():
        assert all(i in b.near[n] for i, near in enumerate(b.near) for n in near)
        for i, near in enumerate(b.near):  # 화면의 위치와 이웃이 맞는지
            q, y = b.pos[i]
            assert {b.pos[n] for n in near} == {p for p in b.pos if (p[0] - q, p[1] - y) in
                                                {(0, 2), (0, -2), (1, 1), (1, -1), (-1, 1), (-1, -1)}}


def test_landscape_points():
    assert points("river", {(0, 0): "L", (0, 4): "TL", (0, 8): "TTL", (2, 0): "TT"})["tree"] == 11
    assert points("river", {(0, 0): "RRR"})["rock"] == 0
    assert points("river", {(0, 0): "RRR", (0, 2): "R", (4, 0): "RR"})["rock"] == 8
    assert points("river", {(0, 0): "F", (0, 2): "F", (0, 4): "F", (4, 0): "F", (4, 2): "F", (2, 8): "F"})["field"] == 10
    around = {(2, 4): "TH", (2, 2): "W", (2, 6): "TL"}
    assert points("river", around)["house"] == 0
    assert points("river", {**around, (1, 3): "HH"})["house"] == 5
    assert points("river", {**around, (1, 3): "H", (2, 4): "H"})["house"] == 0


def test_water():
    line = {(0, y): "W" for y in range(0, 10, 2)}
    assert points("river", {(0, 0): "W"})["water"] == 0
    assert points("river", line)["water"] == 11
    assert points("river", {**line, (1, 9 - 2): "W"})["water"] == 11  # 지름길이 생기면 길어지지 않는다
    assert points("river", {**line, (4, 0): "W", (4, 2): "W"})["water"] == 11
    assert land.river_points(8) == 23
    assert points("isle", {})["water"] == 5
    assert points("isle", {(2, y): "W" for y in range(0, 10, 2)})["water"] == 10


def test_expansion_boards():
    ring = {(2, 1 + 2): "RH", (2, 1): "W", (1, 2): "F", (1, 4): "L"}
    if (2, 3) in land.LANDS["clearing"].pos:
        assert points("clearing", ring)["house"] == 0
        assert points("clearing", {**ring, (3, 2): "R"})["house"] == 8
    assert points("dry", {(0, 0): "TTL", (0, 4): "TTL"})["tree"] == 9
    assert points("dry", {(0, 0): "TTL", (0, 4): "TTL", (0, 6): "W"})["tree"] == 18
    assert points("dry", {(0, 6): "F", (0, 8): "F"})["field"] == 0
    assert points("dry", {(0, 0): "F", (0, 2): "F"})["field"] == 6


def test_stacking():
    g = new()
    me = g.lands[0]
    allowed = {"": "WFRTLH", "R": "RH", "RR": "R", "T": "TLH", "TT": "L", "H": "H", "W": "", "F": "", "L": "",
               "RRR": "", "TL": "", "RH": "", "HH": ""}
    for stack, tokens in allowed.items():
        me["stacks"][0] = stack
        assert {t for t in land.TOKENS if g.fits(me, t, 0)} == set(tokens), stack
    me["stacks"][0] = "R"
    me["cubes"][0] = "a0"
    assert not g.fits(me, "R", 0)


def test_turn_flow_and_undo():
    g = new()
    s = g.turn
    with pytest.raises(Illegal):
        g.act(1 - s, {"type": "tokens", "spot": 0})
    with pytest.raises(Illegal):
        g.act(s, {"type": "end"})
    start, bag = copy.deepcopy(g.view(s)), len(g.bag)
    tokens = list(g.market[2])
    g.act(s, {"type": "tokens", "spot": 2})
    with pytest.raises(Illegal):
        copy.deepcopy(g).act(s, {"type": "tokens", "spot": 1})
    for i, t in enumerate(tokens):
        g.act(s, {"type": "place", "token": t, "cell": i})
    g.act(s, {"type": "card", "spot": 0})
    with pytest.raises(Illegal):
        copy.deepcopy(g).act(s, {"type": "card", "spot": 1})
    assert len(g.bag) == bag  # 차례가 끝나기 전에는 새 토큰이 나오지 않아 되돌려도 된다
    for _ in range(5):
        g.act(s, {"type": "undo"})
    after = g.view(s)
    assert all(after[k] == start[k] for k in ("players", "market", "row", "hand", "took", "drafted"))
    with pytest.raises(Illegal):
        g.act(s, {"type": "undo"})


def test_animals_follow_the_pattern():
    g = new()
    s = g.turn
    me = g.lands[s]
    duck = next(c for c in CARDS if CARDS[c]["name"] == "오리")
    me["held"] = [[duck, 0]]
    a, b, far = cell("river", 0, 0), cell("river", 0, 2), cell("river", 4, 8)
    me["stacks"][a] = "W"
    me["stacks"][far] = "F"
    with pytest.raises(Illegal):
        g.act(s, {"type": "settle", "card": duck, "cell": a})
    me["stacks"][b] = "F"
    g.act(s, {"type": "settle", "card": duck, "cell": a})
    assert g.score(s)["animals"] == CARDS[duck]["values"][0]
    with pytest.raises(Illegal):
        g.act(s, {"type": "settle", "card": duck, "cell": a})


def test_only_trios_can_be_mirrored():
    beaver = next(c for c in CARDS.values() if c["name"] == "비버")
    assert len(land.spots("river", beaver["pattern"], True)) == 2 * len(land.spots("river", beaver["pattern"], False))


def test_shrine():
    g = new(shrines=True)
    s = g.turn
    me = g.lands[s]
    shrine = CARDS["h0"]
    me["held"] = [["h0", 0]]
    spot = cell("river", 2, 4)
    g.took = 0
    for t in shrine["order"]:
        g.hand = [t]
        g.act(s, {"type": "place", "token": t, "cell": spot})
    assert me["held"] == [] and me["towers"][spot][0] == "h0"
    near = land.LANDS["river"].near[spot]
    me["stacks"][near[0]], me["stacks"][near[1]], me["stacks"][near[2]] = "R", "F", "W"
    assert g.score(s)["shrines"] == 6
    # 마지막 한 마리만 무늬 없이 샘터로 갈 수 있다
    bee = next(c for c in CARDS if CARDS[c]["name"] == "꿀벌")
    me["held"] = [[bee, 1]]
    assert spot not in g.homes(me, me["held"][0])
    me["held"] = [[bee, 2]]
    g.act(s, {"type": "settle", "card": bee, "cell": spot})
    assert me["done"] == [bee] and g.settled(s) == 1


def test_whispers_score_more_together():
    g = new(whispers=True)
    me = g.lands[0]
    me["notes"] = {0: "w0", 1: "w0"}
    me["cubes"] = {1: "a0"}
    assert g.score(0)["whispers"] == 7


def test_spirits_are_chosen_first_and_stay_secret():
    g = new(spirits=True)
    assert g.waiting() == [0, 1]
    with pytest.raises(Illegal):
        g.act(g.turn, {"type": "tokens", "spot": 0})
    pick = g.offers[0][0]
    g.act(0, {"type": "spirit", "card": pick})
    assert g.view(1)["players"][0]["held"] == [] and pick not in g.view(1)["cards"]
    assert g.view(1)["offer"] == g.offers[1] and g.view(None)["offer"] == []
    g.act(1, {"type": "spirit", "card": g.offers[1][1]})
    assert g.waiting() == [g.turn]
    assert len(deck("spirit")) == 10


@pytest.mark.parametrize("players", [1, 2, 3, 4])
def test_full_games(players):
    g = play(new(players, seed=players, board="clearing", spirits=True, trios=True, shrines=True, whispers=True))
    placed = sum(len(s) for me in g.lands for s in me["stacks"])
    assert placed == 3 * players * g.round  # 모두 같은 횟수
    tokens = placed + len(g.bag) + sum(map(len, g.market))
    assert tokens == 120 if players > 1 else tokens <= 120
    if players > 1:
        assert g.score(g.winners[0])["total"] == max(g.score(s)["total"] for s in range(players))


def test_views_hide_the_bag():
    view = new(spirits=True).view(0)
    assert view["bag"] == 105 and view["pile"] == 27
