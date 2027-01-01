import copy
import pickle
import random

import pytest

from games import arknova as A
from games.arknova import CARDS, CARDS_SEA, DATA, FINALS, KINDS, MAPS, TILES, VARIANTS, Game
from games.base import Illegal


def new(players=2, seed=1, start=True, **options):
    g = Game(players, {"sea": False, "variants": False, "goal": 114, "maps": "0", **options}, random.Random(seed))
    if start:
        for s in range(players):
            g.act(s, {"type": "choose", "ids": g.p[s]["hand"][:4]})
    return g


def order(g, s, *last):
    """last에 적은 행동들이 힘이 센 쪽에 오게 한다."""
    g.p[s]["order"] = [a for a in A.ACTIONS if a not in last] + list(last)


def give(g, s, *ids):
    g.p[s]["hand"] = list(ids)


def put(g, s, kind, *inside):
    """규칙에 맞는 첫 자리에 값을 치르지 않고 세운다."""
    b = {"k": kind, "cells": list(g.spots(s, kind)[0]), "in": list(inside)}
    g.p[s]["build"].append(b)
    return b


def refused(g, s, move):
    with pytest.raises(Illegal):
        copy.deepcopy(g).act(s, move)


def support(level, slot=0, **more):
    return {"type": "assoc", "task": "project", "level": level, "slot": slot, **more}


def settle(g, seat=None):
    """남은 물음에 NPC가 답하게 한다."""
    rng = random.Random(0)
    while g.pend and not g.over and (seat is None or g.pend[0]["s"] == seat):
        s = g.pend[0]["s"]
        g.act(s, copy.deepcopy(g).bot(s, 5, rng, 60))


ANIMALS = [c for c in CARDS.values() if c["t"] == "animal"]


def plain(**want):
    """조건도 재주도 없는 동물 하나."""
    return next(c for c in ANIMALS if not c.get("sea") and not c.get("need") and not c.get("do") and not c.get("rock") and not c.get("water") and not c.get("only")
                and all(c.get(k) == v for k, v in want.items()))


# ── 자료 ───────────────────────────────────────────
def test_data_is_sound():
    ids = [c["id"] for c in CARDS.values()]
    assert len(ids) == len(set(ids)) and len({c["name"] for c in CARDS.values()}) == len(ids)
    kinds = [sum(c["t"] == t and bool(c.get("sea")) == sea for c in CARDS.values()) for sea in (False, True) for t in ("animal", "sponsor", "project")]
    assert kinds[:3] == [128, 64, 32]  # 원작 기본판의 동물, 후원, 보전 사업 장수
    assert len(MAPS) == 10 and len(VARIANTS) == 20 and len(FINALS) == 17
    for m in MAPS:
        assert len(m["land"]) == 58 and set(m["land"]) <= set(".~^") and len(m["slots"]) == 7
        assert all(m["land"][int(c)] == "." for c in m["bonus"]) and all(m["land"][c] == "." for c in m["up"])
    for c in CARDS.values():
        assert c["t"] != "project" or len(c["levels"]) == 3
        assert c["t"] != "animal" or c["size"] in range(1, 6) and c["cost"] > 0
        assert not c.get("build") or c["build"] in KINDS
    assert len(DATA["tiles"]) == len(TILES)


def test_score_and_tracks_follow_the_original():
    # 원작은 매력 칸과 보전 칸이 만나면 끝난다. 보전 10까지 2칸, 그 뒤 3칸씩
    assert [A.worth(n) for n in (0, 1, 10, 11, 20)] == [0, 2, 20, 23, 50]
    assert [A.reach(r) for r in (1, 2, 4, 7, 10, 13, 15)] == [1, 2, 3, 4, 5, 6, 6]
    assert [A.income(a) for a in (0, 1, 5, 7)] == [5, 6, 10, 11]
    assert A.BREAK == {2: 9, 3: 12, 4: 15}


# ── 시작과 차례 ─────────────────────────────────────
def test_start_keeps_four_cards_and_waits_for_everyone():
    g = new(3, start=False)
    assert g.waiting() == [0, 1, 2] and g.display == [None] * 6
    refused(g, 0, {"type": "choose", "ids": g.p[0]["hand"][:3]})
    for s in range(3):
        g.act(s, {"type": "choose", "ids": g.p[s]["hand"][:4]})
    assert g.waiting() == [g.turn] and all(g.display)
    assert sorted(p["appeal"] for p in g.p) == [0, 1, 2]
    assert all(p["money"] == 25 and p["order"][0] == "animals" and p["workers"] == 1 for p in g.p)


def test_two_players_block_one_level_of_each_base_project():
    assert sorted(b["by"].index(-1) for b in new().base) == [0, 1, 2]
    assert all(b["by"] == [None] * 3 for b in new(3).base) and len(new(4).base) == 4


def test_used_action_goes_to_the_weakest_slot():
    g = new()
    s = g.turn
    order(g, s, "build", "sponsors")
    g.act(s, {"type": "sponsors", "money": True})
    assert g.p[s]["order"][0] == "sponsors" and g.p[s]["order"][-1] == "build"
    assert g.p[s]["money"] == 30 and g.brk == 5 and g.turn != s
    refused(g, s, {"type": "token", "a": "build"})


def test_token_instead_of_an_action():
    g = new()
    s = g.turn
    order(g, s, "build")
    g.act(s, {"type": "token", "a": "build"})
    assert g.p[s]["x"] == 1 and g.p[s]["order"][0] == "build" and g.turn != s


# ── 건설 ───────────────────────────────────────────
def test_build_limits():
    g = new()
    s = g.turn
    order(g, s, "build")
    g.p[s]["order"] = ["animals", "cards", "build", "sponsors", "assoc"]
    refused(g, s, {"type": "build", "kind": "e4", "cells": list(g.spots(s, "e4")[0])})
    middle = next(c for c in range(58) if c not in A.EDGE and MAPS[0]["land"][c] == "." and c not in MAPS[0]["up"])
    refused(g, s, {"type": "build", "kind": "e1", "cells": [middle]})
    water = MAPS[0]["land"].index("~")
    refused(g, s, {"type": "build", "kind": "e1", "cells": [water]})
    g.act(s, {"type": "build", "kind": "e3", "cells": list(g.spots(s, "e3")[0])})
    assert g.p[s]["money"] + 0 >= 19 and g.p[s]["build"][0]["k"] == "e3"
    first = set(g.p[s]["build"][0]["cells"])
    assert all(any(n in first for c in spot for n in A.NEAR[c]) for spot in g.spots(s, "e2"))


def test_upgraded_build_makes_several_different_buildings():
    g = new()
    s = g.turn
    order(g, s, "build")
    g.p[s]["up"] = ["build"]
    for kind in ("kiosk", "pavilion"):
        g.act(s, {"type": "build", "kind": kind, "cells": list(g.spots(s, kind)[0])})
        settle(g, s)
    assert g.cur["left"] == 3 and g.turn == s
    refused(g, s, {"type": "build", "kind": "pavilion", "cells": list(g.spots(s, "pavilion")[0])})
    g.act(s, {"type": "done"})
    assert g.turn != s and g.p[s]["order"][0] == "build"


def test_kiosks_stand_apart_and_earn():
    g = new()
    b = put(g, 0, "kiosk")
    assert all(g._far(b["cells"][0], spot[0]) >= 3 for spot in g.spots(0, "kiosk"))
    near = next(spot for spot in g.spots(0, "pavilion") if b["cells"][0] in A.NEAR[spot[0]])
    g.p[0]["build"].append({"k": "pavilion", "cells": list(near), "in": []})
    assert g.kiosks(0) == 1
    empty = next(spot for spot in g.spots(0, "e1") if b["cells"][0] in A.NEAR[spot[0]])
    g.p[0]["build"].append({"k": "e1", "cells": list(empty), "in": []})
    assert g.kiosks(0) == 1  # 빈 우리는 돈을 벌지 않는다


def test_covering_the_whole_map_gives_appeal():
    g = new()
    s = g.turn
    order(g, s, "build")
    g.p[s]["up"] = ["build"]
    last = next(iter(sorted(A.GROUND[0] - set(A.BONUS[0]))))
    g.p[s]["build"] = [{"k": "e1", "cells": [c], "in": []} for c in A.GROUND[0] - {last}]
    before = g.p[s]["appeal"]
    g.act(s, {"type": "build", "kind": "e1", "cells": [last]})
    assert g.p[s]["appeal"] == before + 7


# ── 동물 ───────────────────────────────────────────
def test_animal_needs_house_money_and_power():
    g = new()
    s = g.turn
    c = plain()
    give(g, s, c["id"])
    order(g, s, "animals")
    refused(g, s, {"type": "animals", "card": c["id"], "house": 0})
    put(g, s, f"e{c['size']}")
    weak = copy.deepcopy(g)
    weak.p[s]["order"] = list(A.ACTIONS) if A.ACTIONS[0] == "animals" else ["animals"] + [a for a in A.ACTIONS if a != "animals"]
    refused(weak, s, {"type": "animals", "card": c["id"], "house": 0})  # 힘 1로는 한 마리도 못 들인다
    poor = copy.deepcopy(g)
    poor.p[s]["money"] = c["cost"] - 1
    refused(poor, s, {"type": "animals", "card": c["id"], "house": 0})
    g.p[s]["money"], appeal = 40, g.p[s]["appeal"]
    g.act(s, {"type": "animals", "card": c["id"], "house": 0})
    assert g.p[s]["money"] == 40 - c["cost"] and g.p[s]["appeal"] == appeal + c["appeal"]
    assert g.p[s]["build"][0]["in"] == [c["id"]] and all(g.icons(s)[i] for i in c["sp"] + c["land"])


def test_partner_zoo_lowers_the_price():
    g, c = new(), plain()
    assert g.animal_cost(0, c) == c["cost"]
    g.p[0]["partners"] = [c["land"][0]]
    assert g.animal_cost(0, c) == c["cost"] - 3 * c["land"].count(c["land"][0])


def test_wet_animals_look_at_the_enclosure():
    g = new()
    c = next(c for c in ANIMALS if c.get("water") == 1 and not c.get("rock") and not c.get("only") and not c.get("sea") and c["size"] <= 3)
    spots = g.spots(0, f"e{c['size']}")
    wet = next(x for x in spots if g.touch(0, x, "water"))
    dry = next(x for x in spots if not g.touch(0, x, "water"))
    for spot, ok in ((wet, True), (dry, False)):
        g.p[0]["build"] = [{"k": f"e{c['size']}", "cells": list(spot), "in": []}]
        assert bool(g.houses(0, c)) == ok


# ── 협회 ───────────────────────────────────────────
def test_association_workers():
    g = new()
    s = g.turn
    order(g, s, "assoc")
    g.act(s, {"type": "assoc", "task": "rep"})
    assert g.p[s]["rep"] == 3 and g.free_workers(s) == 0
    g.turn = s
    order(g, s, "assoc")
    refused(g, s, {"type": "assoc", "task": "partner", "land": "africa"})
    g.p[s]["workers"] = 2
    refused(g, s, {"type": "assoc", "task": "rep"})  # 같은 일을 또 하려면 둘이 가야 한다
    g.p[s]["workers"] = 3
    g.act(s, {"type": "assoc", "task": "rep"})
    assert g.free_workers(s) == 0


def test_partners_and_universities():
    g = new()
    s = g.turn
    order(g, s, "assoc")
    g.p[s]["partners"] = ["asia"]
    g.p[s]["icons"]["asia"] = 1
    g.act(s, {"type": "assoc", "task": "partner", "land": "africa"})
    assert g.icons(s)["africa"] == 1 and g.pend[0]["k"] == "up"  # 두 번째 협력 동물원은 행동 카드를 강화한다
    g.act(s, {"type": "choose", "v": "cards"})
    assert g.p[s]["up"] == ["cards"]
    g.turn, g.p[s]["used"] = s, {}
    order(g, s, "assoc")
    refused(g, s, {"type": "assoc", "task": "partner", "land": "europe"})  # 세 번째는 강화한 협회가 있어야 한다
    g.act(s, {"type": "assoc", "task": "uni", "uni": "hand"})
    assert g.limit(s) == 5


def test_reputation_waits_for_better_cards_action():
    g = new()
    g.gain(0, "rep", 20)
    assert g.p[0]["rep"] == 9
    g.p[0]["up"] = ["cards"]
    g.gain(0, "rep", 3)
    assert g.p[0]["rep"] == 12


def test_donation_only_after_a_task_of_the_upgraded_association():
    g = new()
    s = g.turn
    order(g, s, "assoc")
    refused(g, s, {"type": "assoc", "task": "donate"})
    g.p[s]["up"] = ["assoc"]
    g.p[s]["workers"] = 2
    refused(g, s, {"type": "assoc", "task": "donate"})
    g.act(s, {"type": "assoc", "task": "rep"})
    price, money = g.donation(s), g.p[s]["money"]
    g.act(s, {"type": "assoc", "task": "donate"})
    assert g.p[s]["cons"] == 1 and g.p[s]["money"] == money - price and g.donation(s) > price


# ── 보전 사업 ───────────────────────────────────────
def test_base_project_levels_slots_and_rewards():
    g = new()
    s = g.turn
    b = next(x for x in g.base if CARDS[x["id"]]["kind"] in ("icon", "species", "lands"))
    c = CARDS[b["id"]]
    b["by"] = [None] * 3
    order(g, s, "assoc")
    refused(g, s, support(2, card=b["id"]))
    for i in A.SPECIES + A.LANDS:
        g.p[s]["icons"][i] = 9
    cons = c["levels"][0][1]
    g.act(s, support(0, card=b["id"]))
    settle(g, s)
    assert g.p[s]["cons"] >= cons and b["by"][0] == s and g.p[s]["slots"] == [0]
    other = g.turn
    order(g, other, "assoc")
    g.p[other]["icons"] = dict(g.p[s]["icons"])
    refused(g, other, support(0, card=b["id"]))  # 한 단계에는 한 사람만
    g.act(other, support(1, card=b["id"]))
    settle(g, other)
    g.turn, g.p[s]["used"] = s, {}
    order(g, s, "assoc")
    refused(g, s, support(2, 1, card=b["id"]))  # 한 사업에는 한 번만


def test_releasing_an_animal():
    g = new()
    s = g.turn
    c = next(x for x in CARDS.values() if x["t"] == "project" and x["kind"] == "release" and not x.get("sea"))
    level = next(i for i, want in enumerate(c["levels"]) if want[0] == "S")
    a = next(x for x in ANIMALS if c["icon"] in x["sp"] + x["land"] and A.band(x) == "S" and not x.get("sea") and not x.get("only"))
    order(g, s, "assoc")
    give(g, s, c["id"])
    house = put(g, s, "e5", a["id"])
    g.p[s]["played"], g.p[s]["appeal"] = [a["id"]], 20
    g._icons_in(s, a["sp"] + a["land"] + ["rock"] * a.get("rock", 0) + ["water"] * a.get("water", 0))
    refused(g, s, support(level, card=c["id"]))
    g.act(s, support(level, card=c["id"], animal=a["id"]))
    assert a["id"] not in g.p[s]["played"] and a["id"] in g.discard and house["in"] == []
    assert g.p[s]["appeal"] == 20 - a["appeal"] and sum(g.icons(s).values()) == 0
    assert g.p[s]["cons"] >= c["levels"][level][1]


def test_wild_token_stands_for_one_missing_icon():
    g = new()
    b = g.base[0]
    c, level = CARDS[b["id"]], 2
    want = c["levels"][level][0]
    g.tally = lambda s, card: want - 1
    assert g.level_ok(0, b["id"], level) is None
    g.p[0]["tok"]["icon"] = 1
    assert g.level_ok(0, b["id"], level) == "icon"


# ── 이웃에게 미치는 재주 ─────────────────────────────
def test_venom_costs_money_until_the_card_is_used():
    g = new()
    s, q = g.turn, 1 - g.turn
    g.p[s]["appeal"], g.p[q]["appeal"] = 5, 9
    g._do(s, ["venom", 1])
    first = g.p[q]["order"][0]
    assert g.p[q]["venom"] == [first]
    order(g, s, "sponsors")
    g.act(s, {"type": "sponsors", "money": True})
    g.p[q]["order"] = [first] + [a for a in A.ACTIONS if a not in (first, "sponsors")] + ["sponsors"]
    money = g.p[q]["money"]
    g.act(q, {"type": "token", "a": "sponsors"})
    assert g.p[q]["money"] == money - 2


def test_constriction_weakens_and_small_zoos_are_safe():
    g = new()
    g.p[0]["appeal"], g.p[1]["appeal"] = 3, 9
    top = g.p[1]["order"][-1]
    g._do(0, ["tight", 1])
    assert g.p[1]["tight"] == {top: 1} and g.strength(1, top) == 3
    g = new()
    g.p[0]["appeal"], g.p[1]["appeal"] = 0, 4
    g._do(0, ["tight", 1])
    g._do(0, ["venom", 1])
    assert not g.p[1]["tight"] and not g.p[1]["venom"]


def test_multiplier_repeats_the_action():
    g = new()
    s = g.turn
    order(g, s, "sponsors")
    g.p[s]["mult"] = {"sponsors": 1}
    g.act(s, {"type": "sponsors", "money": True})
    assert g.turn == s and g.allow["only"] == ["sponsors"] and g.p[s]["order"][-1] == "sponsors"
    g.act(s, {"type": "sponsors", "money": True})
    assert g.p[s]["money"] == 35 and g.p[s]["order"][0] == "sponsors" and g.p[s]["mult"]["sponsors"] == 0


# ── 휴식과 끝 ───────────────────────────────────────
def test_break_pays_and_returns_workers():
    g = new()
    s, q = g.turn, 1 - g.turn
    order(g, s, "sponsors")
    g.brk = 8
    g.p[s]["used"], g.p[s]["workers"], g.p[q]["tight"] = {"rep": 1}, 1, {"build": 1}
    give(g, q, *g.deck[:5])
    want = g.p[q]["money"] + A.income(g.p[q]["appeal"])
    g.act(s, {"type": "sponsors", "money": True})
    assert g.p[s]["x"] == 1  # 휴식을 부른 사람은 힘 토큰 1개
    assert [e["k"] for e in g.pend if e["s"] == q] == ["limit"]
    g.act(q, {"type": "choose", "ids": g.p[q]["hand"][:2]})
    settle(g)
    assert g.brk == 0 and g.p[q]["money"] == want and g.p[s]["used"] == {} and g.p[q]["tight"] == {}
    assert len(g.p[q]["hand"]) == 3 and all(g.display)


def test_everyone_gets_one_more_turn_then_scores():
    g = new(3)
    s = g.turn
    g.p[s]["appeal"], g.p[s]["cons"] = 100, 7
    g.first10 = True
    for p in g.p:
        p["finals"] = p["finals"][:1]
    order(g, s, "sponsors")
    g.act(s, {"type": "sponsors", "money": True})
    assert g.last == 2 and not g.over
    for _ in range(2):
        t = g.turn
        assert t != s
        g.act(t, {"type": "token", "a": "cards"})
        settle(g)
    assert g.over and g.winners == [s]
    r = g.result[s]
    assert r["score"] == g.score(s) == A.worth(g.p[s]["cons"]) + g.p[s]["appeal"] and r["before"] == 114


def test_final_goals_count_up_to_four():
    g = new()
    for id, f in FINALS.items():
        if not f.get("sea"):
            assert 0 <= g.final_points(0, id) <= len(f["at"]) == 4
    g.p[0]["icons"]["sci"] = 99
    assert g.final_points(0, next(i for i in FINALS if i == "sci")) == 4


# ── 확장 ───────────────────────────────────────────
def test_sea_expansion_adds_cards_marks_and_waves():
    g = new(2, 3, sea=True)
    assert any(CARDS[c].get("sea") for c in g.deck) and "kind" in g.unis and g.kinds(0)
    assert {"aqua1", "aqua2"} <= set(g.kinds(0)) and not any(k[:4] == "aqua" for k in new().kinds(0))
    base = new()
    assert not any(CARDS[c].get("sea") for c in base.deck + base.display)
    # 표식을 놓은 카드를 남이 가져가면 돈 2, 쓸려 가면 내 손으로 온다
    c, d = g.display[0], g.display[1]
    g.marks = {c: 0, d: 0}
    money = g.p[0]["money"]
    g._leave(c)
    assert g.p[0]["money"] == money + 2
    g._toss(1)
    assert d in g.p[0]["hand"] and not g.marks


def test_variant_draft_gives_two_different_actions():
    g = new(3, 3, start=False, variants=True)
    settle(g)
    for p in g.p:
        assert len(p["variants"]) == 2 and len({VARIANTS[v]["a"] for v in p["variants"]}) == 2
    assert len({v for p in g.p for v in p["variants"]}) == 6


def test_each_player_picks_one_of_two_maps():
    g = new(4, start=False, maps="each")
    asks = [e for e in g.pend if e["k"] == "map"]
    assert len({m for e in asks for m in e["opts"]}) == 8 and not {"0", "A"} & {m for e in asks for m in e["opts"]}


# ── 화면과 NPC ──────────────────────────────────────
def test_hidden_information():
    g = new()
    for seat in (0, 1, None):
        text = str({**g.view(seat), "me": None})
        assert not any(f"'{c}'" in text for p in g.p for c in p["hand"] if c not in g.display)
        assert isinstance(g.view(seat)["deck"], int)
    assert g.view(None)["me"] is None
    draft = new(2, start=False, variants=True)
    assert not any(f"'{v}'" in str(draft.view(None)) for v in VARIANTS)


@pytest.mark.parametrize("players,level,options", [(2, 1, {}), (3, 3, {"sea": True}), (4, 5, {"sea": True, "variants": True, "maps": "each"}), (2, 4, {"goal": 65, "variants": True, "maps": "A"})])
def test_npcs_play_legal_games(players, level, options):
    for seed in range(2):
        g, rng = new(players, seed, start=False, **options), random.Random(seed)
        for k in range(4000):
            if g.over:
                break
            s = g.waiting()[0]
            g.view(s)
            g.act(s, copy.deepcopy(g).bot(s, level, rng, 60))
            if k % 50 == 0:
                g = pickle.loads(pickle.dumps(g))  # 방은 저장했다가 이어서 할 수 있다
            for p in g.p:
                cells = [c for b in p["build"] for c in b["cells"]]
                assert len(cells) == len(set(cells))
                assert p["money"] >= 0 and 0 <= p["x"] <= 5 and sum(p["used"].values()) <= p["workers"]
            cards = g.deck + g.discard + [c for c in g.display if c] + [c for p in g.p for c in p["hand"] + p["played"]]
            assert len(cards) == len(set(cards))
        assert g.over and len(g.result) == players
