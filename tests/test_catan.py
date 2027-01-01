import copy
import json
import random

import pytest

from games.base import Illegal
from games.catan import COST, GOODS, RES, Board, Game as Rules


def Game(players, options=None, seed=0):
    return Rules(players, {"sea": False, "town": False, "goal": 0, **(options or {})}, random.Random(seed))


def act(g, seat, data):
    """공통 서버처럼 거절하면 상태를 되돌리고 까닭을 돌려준다."""
    saved = copy.deepcopy(g.__dict__)
    try:
        g.act(seat, data)
    except Illegal as e:
        g.__dict__ = saved
        return str(e)


def place(g):
    while g.stage == "setup":
        g.auto(g.actor)


def give(g, seat, **cards):
    for k, n in cards.items():
        g.hand[seat][k] += n
        g.bank[k] -= n


def clear(g):
    for h in g.hand:
        for k in h:
            g.bank[k] += h[k]
            h[k] = 0


def check(g):
    """어떤 때든 지켜져야 하는 것."""
    for k in RES + GOODS:
        total = g.bank[k] + sum(h[k] for h in g.hand)
        want = (24 if g.wide else 19) if k in RES else (18 if g.wide else 12) if g.town else 0
        assert total == want and g.bank[k] >= 0 and all(h[k] >= 0 for h in g.hand)
    for v in g.house:
        assert not any(sum(g.board.edges[e]) - v in g.house for e in g.board.vedges[v])
        assert v not in g.guards
    for s in range(g.n):
        assert g.pieces(s, "road") <= 15 and g.pieces(s, "ship") <= 15 and g.pieces(s, "city") <= 4
    assert g.robber != g.pirate


def bot(g, rng):
    """무작위로 두되 지을 수 있으면 짓는 사람."""
    s = rng.choice(g.waiting())
    if g.pending or g.stage == "setup":
        if g.pending and g.pending[0]["kind"] == "roads":
            can = g.options_for(s)
            what = rng.choice([k for k in ("road", "ship") if can[k]])
            return s, {"type": "build", "what": what, "at": rng.choice(can[what])}
        return s, None
    if g.cards[s] and rng.random() < 0.5:
        others = [o for o in range(g.n) if o != s]
        data = {"type": "play", "card": rng.choice(g.cards[s]), "kind": rng.choice(RES + GOODS),
                "target": rng.choice(others), "cards": {"rice": 1, "stone": 1}, "red": 3, "white": 5}
        spots = g.card_spots(s, data["card"])
        if spots:
            data["at"], data["from"] = rng.choice(spots), rng.choice(spots)
        return s, data
    if g.stage == "roll":
        return s, {"type": "roll"}
    can = g.options_for(s)
    for what in ("city", "village"):
        if can.get(what):
            return s, {"type": "build", "what": what, "at": rng.choice(can[what])}
    if can.get("improve"):
        return s, {"type": "improve", "track": rng.choice(can["improve"])}
    moves = [{"type": "build", "what": w, "at": e} for w in ("road", "ship") for e in can.get(w, [])[:4]]
    moves += [{"type": w, "at": v} for w in ("wall", "guard", "wake", "promote", "chase") for v in can.get(w, [])]
    moves += [{"type": "march", "from": v, "at": rng.choice(g.reach(s, v, g.guards[v]["level"]))}
              for v in can.get("march", [])]
    moves += [{"type": "moveship", "from": e, "at": rng.choice(g.edge_spots(s, "ship", e))}
              for e in can.get("shipfrom", [])]
    if can.get("scroll"):
        moves.append({"type": "scroll"})
    if moves and rng.random() < 0.7:
        return s, rng.choice(moves)
    rich = [k for k in RES + GOODS if g.hand[s][k] >= g.rate(s, k)]
    if rich and rng.random() < 0.8:
        return s, {"type": "bank", "give": rng.choice(rich), "get": min(RES, key=lambda r: g.hand[s][r])}
    if g.town and len(g.cards[s]) > 4:
        return s, {"type": "drop", "card": g.cards[s][0]}
    return s, {"type": "end"}


@pytest.mark.parametrize("players", [2, 3, 4, 5, 6])
@pytest.mark.parametrize("sea", [False, True])
@pytest.mark.parametrize("town", [False, True])
def test_whole_games(players, sea, town):
    for seed in range(2):
        rng = random.Random(seed)
        g = Game(players, {"sea": sea, "town": town}, seed)
        for step in range(20000):
            if g.over:
                break
            s, move = bot(g, rng)
            if move is None:
                g.auto(s)
            else:
                error = act(g, s, move)
                assert error is None or move["type"] == "play", (move, error)
            check(g)
            if step % 50 == 0:
                for v in [None, *range(players)]:
                    json.dumps(g.view(v))
        assert g.over and g.score(g.winners[0]) >= g.goal


@pytest.mark.parametrize("size", [19, 24, 30, 37, 44])
@pytest.mark.parametrize("sea", [False, True])
def test_board(size, sea):
    for seed in range(40):
        b = Board(random.Random(seed), size, sea)
        main = [t for t in b.tiles if t["zone"] == "M"]
        assert len(main) == size
        assert all((t["num"] is None) == (t["kind"] in ("mud", "sea")) for t in b.tiles)
        for i, t in enumerate(b.tiles):
            if t["num"] in (6, 8):
                assert not any(b.tiles[j]["num"] in (6, 8) for j in b._around(i))
            # 섬끼리는 붙어 있지 않다
            for j in b._around(i):
                assert "." in (t["zone"], b.tiles[j]["zone"]) or t["zone"] == b.tiles[j]["zone"]
        ends = [v for h in b.harbors for v in b.edges[h["e"]]]
        assert len(b.harbors) == {19: 9, 24: 10, 30: 11, 37: 12, 44: 13}[size] and len(set(ends)) == len(ends)


@pytest.mark.parametrize("players,lands", [(2, [19, 24, 30]), (4, [19, 24, 30]), (5, [30, 37, 44]), (6, [30, 37, 44])])
def test_map_size(players, lands):
    for size, land in enumerate(lands):
        g = Game(players, {"size": size, "sea": size == 2, "town": size == 1}, seed=size)
        assert sum(t["zone"] == "M" for t in g.board.tiles) == land
        # 넓은 맵에서도 판이 끝까지 간다
        rng = random.Random(size)
        place(g)
        for _ in range(250):
            if g.over:
                break
            s, m = bot(g, rng)
            act(g, s, m) if m else g.auto(s)
        check(g)
    assert Game(players).board.tiles and len([t for t in Game(players).board.tiles if t["zone"] == "M"]) == lands[0]


def test_setup_order_and_start():
    g = Game(3, seed=1)
    order = []
    while g.stage == "setup":
        order.append(g.actor)
        g.auto(g.actor), g.auto(g.actor)
    f = g.first
    assert order == [f, (f + 1) % 3, (f + 2) % 3, (f + 2) % 3, (f + 1) % 3, f]
    assert g.actor == f and g.stage == "roll" and all(g.count(s) for s in range(3))
    assert act(g, (f + 1) % 3, {"type": "roll"}) and act(g, f, {"type": "end"})


def test_bad_input_changes_nothing():
    g = Game(3, {"sea": True, "town": True}, seed=2)
    place(g)
    g._roll(1, 1)
    g.pending = []
    before = json.dumps([g.hand, g.bank, g.view(g.actor)], ensure_ascii=False)
    s = g.actor
    junk = [{}, {"type": "build"}, {"type": "build", "what": []},
            {"type": "build", "what": "road", "at": True}, {"type": "bank", "give": [], "get": "rice"},
            {"type": "offer", "give": {"rice": -1}, "get": {"clay": 1}}, {"type": "offer", "give": [], "get": 1},
            {"type": "reply", "id": 1, "answer": "yes"}, {"type": "deal", "target": 1}, {"type": "play", "card": {}},
            {"type": "discard", "cards": {}}, {"type": "robber", "at": 0}, {"type": "march", "from": 1, "at": 1},
            {"type": "improve", "track": []}, {"type": "drop"}, {"type": "scroll"}]
    for j in junk:
        assert isinstance(act(g, s, j), str), j
    assert json.dumps([g.hand, g.bank, g.view(g.actor)], ensure_ascii=False) == before


def test_seven_discards_half_then_robber():
    g = Game(3, seed=3)
    place(g)
    clear(g)
    a, b = g.actor, (g.actor + 1) % 3
    give(g, a, rice=7), give(g, b, rice=5, stone=4)
    g._roll(3, 4)
    g._settle()
    assert g.waiting() == [b] and g.pending[0]["need"] == {b: 4}
    assert act(g, a, {"type": "robber", "at": 0})
    assert act(g, b, {"type": "discard", "cards": {"rice": 3}})
    assert act(g, b, {"type": "discard", "cards": {"rice": 4}}) is None
    assert g.waiting() == [a]
    assert act(g, a, {"type": "robber", "at": g.robber})


def test_robber_blocks_tile_and_bank_shortage():
    g = Game(2, seed=4)
    place(g)
    clear(g)
    g.house.clear()
    t = next(i for i, t in enumerate(g.board.tiles) if t["kind"] == "rice")
    tile = g.board.tiles[t]
    for v, s in ((tile["v"][0], 0), (tile["v"][2], 1)):
        g.house[v] = {"seat": s, "city": False, "wall": False, "crown": None}
    g.robber = t
    g._produce(tile["num"])
    assert g.hand[0]["rice"] == 0
    g.robber = None
    g.bank["rice"] = 1
    g._produce(tile["num"])
    assert g.hand[0]["rice"] == g.hand[1]["rice"] == 0
    del g.house[tile["v"][2]]
    g.house[tile["v"][0]]["city"] = True
    g._produce(tile["num"])
    assert g.hand[0]["rice"] == 1 and g.bank["rice"] == 0


def test_trade_and_counter():
    g = Game(3, seed=5)
    place(g)
    clear(g)
    a, b, c = g.actor, (g.actor + 1) % 3, (g.actor + 2) % 3
    g.stage = "main"
    give(g, a, rice=2), give(g, b, clay=1), give(g, c, stone=1)
    assert act(g, a, {"type": "offer", "give": {"rice": 1}, "get": {"clay": 1}}) is None
    o = g.offer["id"]
    assert act(g, c, {"type": "reply", "id": o, "answer": "yes"})  # 흙이 없다
    assert act(g, c, {"type": "reply", "id": o, "answer": "counter", "give": {"stone": 1}, "get": {"rice": 2}}) is None
    assert act(g, b, {"type": "reply", "id": o, "answer": "none"}) is None
    assert act(g, g.actor, {"type": "deal", "id": o, "target": b, "seen": None})  # 없다는 사람과는 바꿀 수 없다
    assert act(g, b, {"type": "reply", "id": o, "answer": "yes"}) is None
    # 화면에서 본 조건과 다르면 성사되지 않는다
    assert act(g, a, {"type": "deal", "id": o, "target": c, "seen": {"give": {"rice": 1}, "get": {"clay": 1}}})
    assert act(g, a, {"type": "deal", "id": o, "target": c, "seen": {"give": {"rice": 2}, "get": {"stone": 1}}}) is None
    assert g.hand[a]["stone"] == 1 and g.hand[c]["rice"] == 2 and g.offer is None


def line(g, start, n, seat, kind="road"):
    """start에서 안 겹치게 n칸 잇는다."""
    b, path, v = g.board, [], start
    seen = {v}

    def go(v):
        if len(path) == n:
            return True
        for e in b.vedges[v]:
            w = sum(b.edges[e]) - v
            if w not in seen and (b.eland if kind == "road" else b.esea)[e]:
                seen.add(w), path.append((e, w))
                if go(w):
                    return True
                seen.discard(w), path.pop()
        return False

    assert go(v)
    for e, _ in path:
        g.road[e] = (seat, kind)
    return path


def test_longest_route_breaks_and_ties():
    g = Game(2, seed=6)
    start = g.board.tiles[9]["v"][0]
    path = line(g, start, 6, 0)
    g._routes()
    assert g.routes[0] == 6 and g.route_owner == 0
    g.house[path[2][1]] = {"seat": 1, "city": False, "wall": False, "crown": None}
    g._routes()
    assert g.routes[0] == 3 and g.route_owner is None


def test_road_and_ship_join_only_at_own_house():
    g = Game(2, {"sea": True}, seed=7)
    b = g.board
    v = next(v for v in range(len(b.verts)) if b.zone[v] == "M" and
             any(b.esea[e] and not b.eland[e] for e in b.vedges[v]) and any(b.eland[e] for e in b.vedges[v]))
    ship = next(e for e in b.vedges[v] if b.esea[e] and not b.eland[e])
    road = next(e for e in b.vedges[v] if b.eland[e])
    g.stage = "main"
    g.pirate = None
    g.road = {road: (0, "road")}
    assert not g.edge_ok(0, ship, "ship")
    g.house[v] = {"seat": 0, "city": False, "wall": False, "crown": None}
    assert g.edge_ok(0, ship, "ship")
    g.road[ship] = (0, "ship")
    assert g._length(0) == 2
    del g.house[v]
    assert g._length(0) == 1
    # 이무기 옆에서는 배를 놓거나 옮길 수 없다
    g.pirate = b.etiles[ship][0]
    assert ship not in g.loose_ships(0)


def test_new_island_bonus():
    g = Game(2, {"sea": True}, seed=8)
    place(g)
    g.stage = "main"
    v = next(v for v in range(len(g.board.verts)) if g.board.zone[v] == "B")
    before = g.score(0)
    g._put(0, "village", v)
    assert g.score(0) == before + 3
    w = next(w for w in range(len(g.board.verts)) if g.board.zone[w] == "B" and w != v)
    g._put(0, "village", w)
    assert g.score(0) == before + 4


def test_scroll_waits_a_turn_and_one_per_turn():
    g = Game(2, seed=9)
    place(g)
    s = g.actor
    g.stage = "main"
    clear(g)
    give(g, s, **COST["scroll"])
    g.deck.append("corner")
    assert act(g, s, {"type": "scroll"}) is None
    assert act(g, s, {"type": "play", "card": "corner", "kind": "rice"})
    act(g, s, {"type": "end"})
    g.turn = g.actor = s
    g.cards[s].append("corner")
    give(g, 1 - s, rice=3)
    assert act(g, s, {"type": "play", "card": "corner", "kind": "rice"}) is None
    assert g.hand[s]["rice"] == 3 and act(g, s, {"type": "play", "card": "corner", "kind": "rice"})


def test_paired_turn_for_five():
    g = Game(5, seed=10)
    place(g)
    t = g.turn
    g._roll(1, 1)
    assert act(g, t, {"type": "end"}) is None
    p = (t + 3) % 5
    assert g.actor == p and g.partner and g.stage == "main"
    clear(g)
    give(g, p, rice=1)
    assert "은행" in act(g, p, {"type": "offer", "give": {"rice": 1}, "get": {"clay": 1}})
    assert act(g, p, {"type": "end"}) is None
    assert g.actor == g.turn == (t + 1) % 5 and g.stage == "roll"


def test_raid_outcomes():
    g = Game(2, {"town": True}, seed=11)
    place(g)
    g.raid = 6
    g._raid()
    assert not any(h["city"] for h in g.house.values()) and g.raids == 1
    for h in g.house.values():
        h["city"] = True
    road = next(e for e, (s, _) in g.road.items() if s == 0)
    v = next(v for v in g.board.edges[road] if v not in g.house)
    g.guards[v] = {"seat": 0, "level": 3, "on": True, "fresh": False, "up": False}
    # 도적 4, 장수 3: 못 막으면 힘을 보태지 않은 사람만 고을 하나를 잃는다
    g._raid()
    assert act(g, 1, {"type": "pillage", "at": g.pending[0]["spots"][0]}) is None
    assert sorted(h["seat"] for h in g.house.values() if h["city"]) == [0, 0, 1]
    g.guards[v]["on"] = True
    for h in g.house.values():
        h["city"] = h["seat"] == 1
    g._raid()
    assert g.hero[0] == 1 and not g.guards[v]["on"]


def test_landmark_is_taken_over_at_five():
    g = Game(2, {"town": True}, seed=12)
    place(g)
    s, o = g.actor, 1 - g.actor
    g.stage = "main"
    clear(g)
    g.level[s]["market"] = 3
    give(g, s, silk=4)
    assert act(g, s, {"type": "improve", "track": "market"}) is None
    assert g.crown["market"] == s
    g.actor = g.turn = o
    clear(g)
    g.level[o]["market"] = 4
    give(g, o, silk=5)
    assert act(g, o, {"type": "improve", "track": "market"}) is None
    assert g.crown["market"] == o and sum(h["crown"] == "market" for h in g.house.values()) == 1


def test_view_hides_secrets():
    g = Game(3, seed=13)
    place(g)
    g.cards[0] = ["feast"]
    v = g.view(1)
    assert v["seats"][0]["score"] == g.score(0) - 1 and v["seats"][0]["cards"] == 1
    assert "feast" not in json.dumps(v) and v["me"]["hand"] == g.hand[1]
    assert g.view(None)["me"] is None


def test_throw_power_is_only_for_show():
    faces = []
    for power in (0, 100, "x", 999):
        g = Game(3, seed=15)
        place(g)
        assert act(g, g.actor, {"type": "roll", "power": power}) is None
        faces.append(g.dice)
        assert g.rolls == 1 and g.throw == (power if power in (0, 100) else 50)
    assert all(f == faces[0] for f in faces)


@pytest.mark.parametrize("sea", [False, True])
@pytest.mark.parametrize("town", [False, True])
@pytest.mark.parametrize("levels", [(1, 2, 3, 4, 5, 5), (1, 5)])
def test_bots_finish_without_illegal_moves(levels, sea, town):
    rng = random.Random(1)
    g = Game(len(levels), {"sea": sea, "town": town}, 21)
    for _ in range(9000):
        if g.over:
            break
        moves = ((s, g.bot(s, levels[s], rng, 99)) for s in g.bot_waiting())
        s, move = next((s, m) for s, m in moves if isinstance(m, dict))
        g.act(s, move)  # 규칙에 어긋나면 Illegal로 드러난다
        check(g)
    assert g.over


def test_bot_does_not_read_hidden_hands():
    for level in (2, 5):
        g = Game(4, {"town": True}, 22)
        place(g)
        g._roll(1, 1)
        g.pending = []
        me = g.actor
        other = copy.deepcopy(g)
        for s in range(4):
            if s != me:  # 장수는 그대로 두고 종류만 바꾼다
                n = other.count(s)
                other.hand[s] = dict.fromkeys(other.hand[s], 0)
                other.hand[s]["stone"] = n
        other.plan_decks = {t: d[::-1] for t, d in other.plan_decks.items()}
        for seed in range(20):
            assert g.bot(me, level, random.Random(seed), 0) == other.bot(me, level, random.Random(seed), 0)


def test_bot_answers_offer_and_waits_for_people():
    g = Game(3, seed=23)
    place(g)
    clear(g)
    a, b, c = g.actor, (g.actor + 1) % 3, (g.actor + 2) % 3
    g.stage = "main"
    give(g, a, rice=1), give(g, b, clay=1), give(g, c, clay=1)
    assert act(g, a, {"type": "offer", "give": {"rice": 1}, "get": {"clay": 1}}) is None
    assert set(g.bot_waiting()) == {a, b, c}
    rng = random.Random(0)
    g.act(b, g.bot(b, 3, rng, 0))
    assert g.bot(b, 3, rng, 0) is None and b in g.offer["replies"]
    assert not isinstance(g.bot(a, 3, rng, 0), dict)
    assert g.bot(a, 3, rng, 99)["type"] in ("withdraw", "deal")


def town(seed, players=3):
    g = Game(players, {"town": True}, seed)
    place(g)
    clear(g)
    g.stage = "main"
    return g, g.actor, [s for s in range(players) if s != g.actor]


def play(g, seat, card, **more):
    g.cards[seat] = [card]
    return act(g, seat, {"type": "play", "card": card, **more})


def hire(g, seat, level=1, on=True):
    v = g.guard_spots(seat)[0]
    g.guards[v] = {"seat": seat, "level": level, "on": on, "fresh": False, "up": False}
    return v


def test_deck_sizes_and_goals():
    g = Game(3, {"town": True}, 30)
    assert [len(d) for d in g.plan_decks.values()] == [18, 18, 18]
    goals = [Game(3, {"sea": s, "town": t}).goal for s, t in ((0, 0), (1, 0), (0, 1), (1, 1))]
    assert goals == [10, 14, 13, 16]


def test_stall_trades_two_to_one_and_moves():
    g, a, (b, _) = town(31)
    at = g.stall_spots(a)[0]
    kind, before = g.board.tiles[at]["kind"], g.score(a)
    assert play(g, a, "stall", at=at) is None
    assert g.score(a) == before + 1 and g.rate(a, kind) == 2
    g.stall = (at, b)
    assert g.score(a) == before


def test_port_lets_the_other_choose_goods():
    g, a, (b, c) = town(32)
    give(g, a, rice=2), give(g, b, silk=1, paper=1)
    assert play(g, a, "port") is None
    assert act(g, a, {"type": "port", "target": c, "kind": "rice"}) is None and g.hand[a]["rice"] == 2
    assert act(g, a, {"type": "port", "target": b, "kind": "rice"}) is None and g.waiting() == [b]
    assert act(g, b, {"type": "pay", "kind": "paper"}) is None
    assert g.hand[a]["paper"] == 1 and g.hand[b]["rice"] == 1 and not g.pending


def test_peek_is_private():
    g, a, (b, c) = town(33)
    g.cards[b] = ["canal", "plot"]
    assert play(g, a, "spy", target=b) is None
    assert g.view(a)["pending"]["cards"] == ["canal", "plot"]
    assert "cards" not in g.view(c)["pending"] and "cards" not in g.view(None)["pending"]
    assert act(g, a, {"type": "peek", "card": "plot"}) is None
    assert g.cards[a] == ["plot"] and g.cards[b] == ["canal"]


def test_defect_plot_and_detour():
    g, a, (b, _) = town(34)
    v = hire(g, b, 2)
    assert play(g, a, "defect", target=b) is None
    assert act(g, b, {"type": "desert", "at": v}) is None and v not in g.guards
    assert act(g, a, {"type": "enlist", "at": g.pending[0]["spots"][0]}) is None
    assert [(x["seat"], x["level"], x["on"]) for x in g.guards.values()] == [(a, 2, True)]
    e = next(e for e in g.open_roads() if g.road[e][0] == a)
    assert play(g, a, "detour", at=e) is None
    assert e not in g.road or g.pending[0]["kind"] == "roads"


def test_survey_swaps_numbers_without_touching_copies():
    g, a, _ = town(35)
    x, y = [i for i in g.card_spots(a, "survey")][:2]
    old = copy.deepcopy(g)
    nums = [g.board.tiles[i]["num"] for i in (x, y)]
    g.cards[a] = ["survey"]
    g.act(a, {"type": "play", "card": "survey", "from": x, "at": y})
    assert [g.board.tiles[i]["num"] for i in (y, x)] == nums
    assert [old.board.tiles[i]["num"] for i in (x, y)] == nums


def test_pillage_is_chosen_before_production():
    g, a, (b, c) = town(36)
    for h in g.house.values():
        h["city"] = h["seat"] == a
    g.raid, g.stage = 6, "roll"
    g.rng = type("R", (random.Random,), {"choice": lambda self, x: x[0]})(1)
    g._roll(3, 5)
    g._settle()
    assert g.pending[0]["kind"] == "pillage" and g.gains is None
    assert act(g, a, {"type": "pillage", "at": g.pending[0]["spots"][0]}) is None
    assert g.crops == 1 and len(g.cities(a)) == 1


def test_fifth_plan_waits_until_the_turn_ends():
    g, a, (b, _) = town(37)
    g.cards[a], g.cards[b] = ["canal"] * 4, ["canal"] * 4
    g.plan_decks["school"] = ["plot", "plot"]
    g._draw(a, "school"), g._draw(b, "school")
    assert g.waiting() == [b]
    assert act(g, b, {"type": "drop", "card": "canal"}) is None
    assert act(g, a, {"type": "end"}) and act(g, a, {"type": "drop", "card": "canal"}) is None
    assert act(g, a, {"type": "end"}) is None


class Clock:
    """시험에서 시간을 마음대로 흘린다."""

    def __init__(self, monkeypatch):
        self.now = 1000.0
        monkeypatch.setattr("games.catan.time.time", lambda: self.now)


def rushing(monkeypatch, players=3, **options):
    clock = Clock(monkeypatch)
    g = Game(players, options, seed=4)
    place(g)
    clear(g)
    s = g.actor
    g.stage = "main"
    g.hero[s] = g.rush_at() - g.score(s, False) - 1
    return clock, g, s


def test_rush_starts_at_sixty_percent(monkeypatch):
    for options, at in (({}, 6), ({"sea": True}, 9), ({"town": True}, 8), ({"sea": True, "town": True}, 10), ({"goal": 7}, 5)):
        assert Game(3, options).rush_at() == at
    clock, g, s = rushing(monkeypatch)
    # 숨은 점수로는 시작하지 않는다. 시작하면 숨은 점수가 드러난다
    g.cards[s] = ["feast"]
    assert act(g, s, {"type": "withdraw"}) is None and not g.rush and g.left() is None
    g.hero[s] += 1
    assert act(g, s, {"type": "withdraw"}) is None and g.rush and g.shows[-1]["kind"] == "rush"
    assert g.left() is None and g.view(None)["clock"] is None  # 지금 차례는 그대로
    assert act(g, s, {"type": "end"}) is None and 90 <= g.left() <= 92


def test_timeout(monkeypatch):
    clock, g, s = rushing(monkeypatch)
    g.hero[s] += 1
    act(g, s, {"type": "end"})
    a, no = g.actor, g.clock_no
    assert act(g, s, {"type": "timeout", "no": no}) is None and g.stage == "roll"  # 아직 시간이 남았다
    clock.now += 92
    assert act(g, s, {"type": "timeout", "no": no - 1}) is None and g.stage == "roll"
    # 굴리지 않았으면 대신 굴리고 30초를 준다
    monkeypatch.setattr(g.rng, "randint", lambda a, b: 2)
    act(g, s, {"type": "timeout", "no": no})
    assert g.stage == "main" and g.actor == a and (g.pending or 29 <= g.left() <= 31)
    act(g, s, {"type": "timeout", "no": no})
    assert g.actor == a
    clock.now += 31
    act(g, s, {"type": "timeout", "no": g.clock_no})
    assert g.actor == (a + 1) % 3 and g.stage == "roll" and g.left() > 80
    # 오래 비어 있었으면 다시 센다
    clock.now += 5000
    act(g, s, {"type": "timeout", "no": g.clock_no})
    assert g.stage == "roll" and g.left() > 80


def test_clock_waits_for_others(monkeypatch):
    clock, g, s = rushing(monkeypatch)
    g.hero[s] += 1
    act(g, s, {"type": "end"})
    a, o = g.actor, (g.actor + 1) % 3
    give(g, o, rice=9)
    clock.now += 12
    g.pending = [{"kind": "discard", "need": {o: 4}, "to": None}, {"kind": "robber", "seat": a, "all": False}]
    g.stage = "main"
    g._wind(False, False)
    assert g.view(o)["clock"]["ask"] and g.left() == 40
    clock.now += 40
    act(g, a, {"type": "timeout", "no": g.clock_no})
    assert g.count(o) == 5 and g.waiting() == [a] and g.left() == 80  # 남이 고르는 동안 내 시간은 멈춰 있었다
    check(g)


@pytest.mark.parametrize("town", [False, True])
def test_game_on_timeouts_only(monkeypatch, town):
    """모두가 손을 놓아도 판은 멈추지 않는다."""
    clock, g, s = rushing(monkeypatch, 5, town=town, sea=True)
    g.hero[s] += 1
    act(g, s, {"type": "end"})
    for _ in range(150):
        before = g.clock_no
        clock.now += 125
        if g.left() < -19:
            clock.now += g.left()
        assert act(g, 0, {"type": "timeout", "no": before}) is None
        assert g.clock_no > before
        check(g)
    assert g.round > 2


def test_no_clock(monkeypatch):
    clock, g, s = rushing(monkeypatch, clock=0)
    g.hero[s] += 1
    act(g, s, {"type": "end"})
    assert not g.rush and g.view(0)["clock"] is None
