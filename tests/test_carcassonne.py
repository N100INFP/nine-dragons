import copy
import json
import random

import pytest

from games import _carcassonne_board as land
from games.base import Illegal
from games.carcassonne import MEN, Game


def game(players=2, size=72, fields=True, seed=1):
    return Game(players, {"size": size, "fields": fields}, random.Random(seed))


def give(g, kind):
    """다음에 놓을 타일을 정한다."""
    g.tile = kind
    g.moves = {p: g._spots(kind, p) for p in g.board.places(kind)}


def put(g, kind, x, y, rot, what=None, index=0):
    """what 종류의 index번째 조각에 일꾼을 세우며 놓는다."""
    give(g, kind)
    spot = None
    if what:
        spot = [k for k, s in enumerate(land.TILES[kind][0].segs) if s[0] == what][index]
    g.act(g.turn, {"type": "place", "x": x, "y": y, "rot": rot, "spot": spot})


def test_tiles_are_consistent():
    assert sum(land.FULL.values()) == 72
    flags = sum(n for kind, n in land.FULL.items() if "F" in land.KINDS[kind][3])
    temples = sum(n for kind, n in land.FULL.items() if "T" in land.KINDS[kind][3])
    assert (flags, temples) == (10, 6)  # 원작 기본판의 깃발과 수도원 수
    for kind, (_, _, _, _, spots) in land.KINDS.items():
        for tile in land.TILES[kind]:
            # 들판 칸은 성이 아닌 변마다 두 칸씩, 겹치지 않는다
            halves = [h for s in tile.segs for h in s[2]]
            assert sorted(halves) == [h for h in range(8) if tile.sides[h // 2] != "c"]
            for h in range(0, 8, 2):  # 길은 양옆 들판을 가르고, 들판 변은 한 조각이다
                if tile.sides[h // 2] == "f":
                    assert tile.half[h] == tile.half[h + 1]
        assert len(spots) == sum(s[0] == land.FIELD for s in tile.segs)


def test_two_tile_city_scores_and_returns_man():
    g = game()
    me = g.turn
    put(g, "c1", 0, -1, 2, land.CITY)
    assert g.points[me][land.CITY] == 4 and g.hands[me] == MEN
    assert g.last["scored"][0]["seats"] == [me] and g.turn != me


def test_flag_counts_double_when_finished():
    g = game()
    me = g.turn
    put(g, "cbf", 0, -1, 1, land.CITY)  # 남북으로 이어진 깃발 성
    assert g.hands[me] == MEN - 1
    put(g, "c1", 0, -2, 2)
    assert g.points[me][land.CITY] == 8


def test_road_and_occupied_road():
    g = game()
    me = g.turn
    put(g, "r3", 1, 0, 0, land.ROAD, 2)  # 서쪽 길. 시작 타일의 길과 이어진다
    give(g, "r3")
    west = [s for p, s in g.moves.items() if p == (-1, 0, 0)][0]
    assert 0 not in west  # 동쪽 길은 이미 주인이 있다
    put(g, "r3", -1, 0, 0)
    assert g.points[me][land.ROAD] == 3 and g.hands[me] == MEN


def test_shared_city_gives_both_full_points():
    g = game()
    a, b = g.turn, 1 - g.turn
    low, high = g.board.place("c1", 5, 5, 0), g.board.place("c1", 5, 3, 2)
    g.board.stand(a, low, 0)
    g.board.stand(b, high, 0)
    g.hands = [MEN - 1, MEN - 1]
    put(g, "cb", 5, 4, 1)  # 두 성을 잇는다
    assert g.points[a][land.CITY] == g.points[b][land.CITY] == 6
    assert g.hands == [MEN, MEN]


def test_majority_takes_all():
    men = ((0, 1), (1, 2), (1, 3))
    assert land.Feature(land.CITY, frozenset(), (), 0, men, frozenset()).owners == [1]


def test_temple_scores_nine_when_surrounded():
    g = game()
    me = g.turn
    put(g, "am", 0, 1, 0, land.TEMPLE)
    around = [(1, 0), (-1, 0), (1, 1), (-1, 1), (-1, 2), (0, 2), (1, 2)]
    for i, (x, y) in enumerate(around):
        g.board.place("c1s" if y == 0 else "am", x, y, 0)
    assert g.board.around(0, 1) == 9
    root = [r for r, f in g.board.feats.items() if f.what == land.TEMPLE and f.men][0]
    assert root in g.board.closed_by(g.board.cells[1, 2][2])


def test_fields_score_three_per_finished_city():
    g = game()
    me = g.turn
    put(g, "c1", 0, -1, 2)  # 시작 성을 완성
    n = g.board.cells[0, 0][2]
    top = [k for k, s in enumerate(land.TILES["c1s"][0].segs) if s[0] == land.FIELD][0]
    g.board.stand(me, n, top)
    root = g.board.find(n * land.SEGS + top)
    assert g.board.worth(g.board.feats[root], False) == 3


def test_fields_option_off():
    g = game(fields=False)
    give(g, "c1")
    segs = land.TILES["c1"][0].segs
    assert all(segs[k][0] != land.FIELD for spots in g.moves.values() for k in spots)


def test_illegal_moves():
    g = game()
    me, place = g.turn, next(iter(g.moves))
    ok = {"type": "place", "x": place[0], "y": place[1], "rot": place[2], "spot": None}
    for bad in ({**ok, "x": 40}, {**ok, "x": True}, {**ok, "rot": [1]}, {**ok, "spot": 99}, {**ok, "spot": "0"}):
        with pytest.raises(Illegal):
            copy.deepcopy(g).act(me, bad)
    with pytest.raises(Illegal):
        g.act(1 - me, ok)
    g.hands[me] = 0
    with pytest.raises(Illegal):
        g.act(me, {**ok, "spot": g.moves[place][0]})


def flood(board, start_cell, side):
    """성이나 길을 규칙 코드와 따로, 한 칸씩 따라가며 센다."""
    seen, todo, open = set(), [(start_cell, side)], 0
    while todo:
        cell, side = todo.pop()
        kind, rot, _ = board.cells[cell]
        tile = land.TILES[kind][rot]
        k = tile.edge[side]
        if (cell, k) in seen:
            continue
        seen.add((cell, k))
        for e in tile.segs[k][1]:
            there = (cell[0] + land.SIDES[e][0], cell[1] + land.SIDES[e][1])
            if there in board.cells:
                todo.append((there, (e + 2) % 4))
            else:
                open += 1
    return {c for c, _ in seen}, open


@pytest.mark.parametrize("seed", range(6))
def test_random_games_keep_books(seed):
    players = 2 + seed % 4
    g, rng = game(players, 36 if seed % 2 else 72, seed=seed), random.Random(seed)
    while not g.over:
        place = rng.choice(list(g.moves))
        spots = g.moves[place] if g.hands[g.turn] else []
        g.act(g.turn, {"type": "place", "x": place[0], "y": place[1], "rot": place[2],
                       "spot": rng.choice([None, *spots])})
        # 일꾼은 늘지도 줄지도 않는다
        for s in range(players):
            assert g.hands[s] + sum(o == s for f in g.board.feats.values() for o, _ in f.men) == MEN
    size = 36 if seed % 2 else 72
    assert len(g.board.cells) + len(g.gone) == size
    for cell, (kind, rot, n) in g.board.cells.items():
        for side, k in land.TILES[kind][rot].edge.items():
            f = g.board.feats[g.board.find(n * land.SEGS + k)]
            cells, open = flood(g.board, cell, side)
            assert (set(f.cells), len(f.open)) == (cells, open)
    assert g.winners == [s for s in range(players) if g.total(s) == max(map(g.total, range(players)))]


def test_view_hides_the_bag():
    g = game()
    for seat in (None, 0, 1):
        v = json.loads(json.dumps(g.view(seat)))
        assert v["left"] == len(g.bag) and "bag" not in v
        assert bool(v["moves"]) == (seat == g.turn)
