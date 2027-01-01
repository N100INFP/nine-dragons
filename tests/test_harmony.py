import copy
import pickle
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
    """칸 수와 마른 땅의 보통 칸은 원작과 같다."""
    assert {k: len(v.cells) for k, v in land.LANDS.items()} == {"river": 23, "isle": 25, "clearing": 26, "dry": 25}
    assert len(land.LANDS["dry"].wet) == 7
    for b in land.LANDS.values():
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
    assert points("isle", {(2, y): "W" for y in range(0, 8, 2)})["water"] == 10


def test_expansion_boards():
    ring = {(1, 5): "RH", (1, 3): "W", (1, 7): "F", (0, 4): "L"}
    assert points("clearing", ring)["house"] == 0
    assert points("clearing", {**ring, (2, 4): "R"})["house"] == 8
    dry = {(2, 4): "L", (3, 3): "TL", (4, 4): "TTL"}
    assert points("dry", dry)["tree"] == 0
    assert points("dry", {**dry, (3, 5): "W"})["tree"] == 15
    assert points("dry", {(0, 2): "L"})["tree"] == 2
    assert points("dry", {(4, 4): "F", (4, 6): "F"})["field"] == 0
    assert points("dry", {(0, 2): "F", (0, 4): "F"})["field"] == 6


def test_unfinished_shrines_count_by_top_and_height():
    assert points("river", {(0, 0): "LL", (4, 0): "FF", (4, 2): "FF"}) == {
        "tree": 3, "rock": 0, "field": 0, "house": 0, "water": 0}


def test_spirit_bonuses():
    def bless(effect, layout):
        stacks = [""] * 23
        for at, stack in layout.items():
            stacks[cell("river", *at)] = stack
        return land.blessing("river", stacks, (), effect)
    fields = {(0, 0): "F", (0, 2): "F", (0, 4): "F", (4, 0): "F", (4, 4): "F"}
    assert (bless("vast", fields), bless("fields", fields)) == (14, 15)
    trees = {(0, 0): "L", (0, 2): "TL", (0, 4): "TTL"}
    assert (bless("tall", trees), bless("low", trees)) == (8, 7)
    rocks = {(0, 0): "R", (2, 0): "RR", (4, 0): "RRR"}
    assert (bless("peak", rocks), bless("pebble", rocks)) == (8, 7)
    homes = {(0, 0): "RH", (0, 2): "HH", (4, 0): "TH", (4, 4): "H"}
    assert (bless("homes", homes), bless("village", homes)) == (8, 6)
    water = {(0, 0): "W", (0, 2): "W", (4, 0): "W"}
    assert (bless("lakes", water), bless("rain", water)) == (7, 6)


def test_cards_match_the_original_counts():
    assert [len(deck(g)) for g in ("animal", "trio", "whisper", "spirit", "shrine")] == [32, 10, 10, 10, 10]
    fits = set(land.SHAPES.values())
    for c in CARDS.values():
        if c["group"] == "shrine":
            assert len(c["order"]) == 4 and len(c["pair"]) == 2
        else:
            assert all(kind in fits for _, kind in c["pattern"])
            assert land.spots("river", c["pattern"])


def test_stacking():
    g = new()
    me = g.lands[0]
    allowed = {"": "WFRTLH", "R": "RH", "RR": "R", "T": "TLH", "TT": "L", "H": "H", "W": "", "F": "", "L": "",
               "RRR": "", "TL": "", "RH": "", "HH": ""}
    for stack, tokens in allowed.items():
        me["stacks"][0] = stack
        assert {t for t in land.TOKENS if g.fits(me, t, 0)} == set(tokens), stack
    me["stacks"][0] = "R"
    me["cubes"][0] = "a1"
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
    me["stacks"][far] = "L"
    with pytest.raises(Illegal):
        g.act(s, {"type": "settle", "card": duck, "cell": a})
    me["stacks"][b] = "L"
    g.act(s, {"type": "settle", "card": duck, "cell": a})
    assert g.score(s)["animals"] == CARDS[duck]["values"][0]
    with pytest.raises(Illegal):
        g.act(s, {"type": "settle", "card": duck, "cell": a})


def test_shrine():
    g = new(shrines=True)
    s = g.turn
    me = g.lands[s]
    shrine = CARDS["h63"]
    me["held"] = [["h63", 0]]
    spot = cell("river", 2, 4)
    g.took = 0
    for t in shrine["order"]:
        g.hand = [t]
        g.act(s, {"type": "place", "token": t, "cell": spot})
    assert me["held"] == [] and me["towers"][spot][0] == "h63"
    near = land.LANDS["river"].near[spot]
    me["stacks"][near[0]], me["stacks"][near[1]], me["stacks"][near[2]] = "R", "W", "F"
    assert g.score(s)["shrines"] == 6
    # 마지막 한 마리만 무늬 없이 샘터로 갈 수 있다
    fish = next(c for c in CARDS if CARDS[c]["name"] == "하마")
    me["held"] = [[fish, 1]]
    assert spot not in g.homes(me, me["held"][0])
    me["held"] = [[fish, 2]]
    g.act(s, {"type": "settle", "card": fish, "cell": spot})
    assert me["done"] == [fish] and g.settled(s) == 1


def test_whispers_score_more_together():
    g = new(whispers=True)
    me = g.lands[0]
    me["notes"] = {0: "w53", 1: "w53"}
    me["cubes"] = {1: "a1"}
    assert g.score(0)["whispers"] == 7


def test_spirit_is_chosen_on_the_first_turn():
    g = new(spirits=True)
    s = g.turn
    with pytest.raises(Illegal):
        g.act(s, {"type": "tokens", "spot": 0})
    with pytest.raises(Illegal):
        g.act(1 - s, {"type": "spirit", "card": g.offers[1 - s][0]})
    assert g.view(s)["offer"] == g.offers[s] and g.view(1 - s)["offer"] == [] == g.view(None)["offer"]
    pick = g.offers[s][0]
    g.act(s, {"type": "spirit", "card": pick})
    assert g.lands[s]["held"] == [[pick, 0]]
    g.act(s, {"type": "tokens", "spot": 0})


def test_solo_stars():
    g = new(1)
    assert g.stars() == 3  # 강 개인판 +1, 정령 없이 +2
    g = new(1, spirits=True, board="isle")
    g.lands[0]["held"] = [["s33", 0]]
    assert g.stars() == 1
    g.lands[0]["held"] = [["s35", 0]]
    assert g.stars() == 0


def test_games_saved_before_the_rules_changed_start_over():
    g = new(3, spirits=True, board="isle")
    del g.edition
    g.lands[0]["held"] = [["a0", 1]]
    g.lands[0]["stacks"] = [""] * 23
    again = pickle.loads(pickle.dumps(g))
    assert again.players == 3 and len(again.view(0)["players"][0]["stacks"]) == 25
    play(again)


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
