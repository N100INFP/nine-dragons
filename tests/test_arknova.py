import copy
import random

import pytest

from games import arknova as A
from games.arknova import CARDS, DATA, KINDS, MAPS, Game
from games.base import Illegal


def new(players=2, seed=1, start=True, **options):
    g = Game(players, {"sea": False, "variants": False, "goal": 100, "maps": "same", **options}, random.Random(seed))
    if start:
        for s in range(players):
            g.act(s, {"type": "choose", "ids": g.p[s]["hand"][:4]})
    return g


def order(g, s, *last):
    """last에 적은 행동들이 힘이 센 쪽에 오게 한다."""
    g.p[s]["order"] = [a for a in A.ACTIONS if a not in last] + list(last)


def build(g, kind, x=0, s=None):
    s = g.turn if s is None else s
    g.act(s, {"type": "build", "kind": kind, "cells": list(g.spots(s, kind)[0]), "x": x})


def give(g, s, *ids):
    g.p[s]["hand"] = list(ids)


def by_name(name):
    return next(i for i, c in CARDS.items() if c["name"] == name)


def refused(g, s, move):
    with pytest.raises(Illegal):
        copy.deepcopy(g).act(s, move)


def test_data_is_sound():
    ids = [c["id"] for k in DATA if isinstance(DATA[k], list) for c in DATA[k] if "id" in c]
    assert len(ids) == len(set(ids))
    for m in MAPS:
        assert len(m["rows"]) == 6 and all(len(r) == 9 for r in m["rows"])
    names = [c["name"] for c in CARDS.values()]
    assert len(names) == len(set(names))
    for c in CARDS.values():
        for eff in (c.get("do", {}), c.get("income", {})):
            assert "build" not in eff or eff["build"] in KINDS


def test_start_keeps_four_cards_and_waits_for_everyone():
    g = new(3, start=False)
    assert g.waiting() == [0, 1, 2] and g.display == []
    refused(g, 0, {"type": "choose", "ids": g.p[0]["hand"][:3]})
    for s in range(3):
        g.act(s, {"type": "choose", "ids": g.p[s]["hand"][:4]})
    assert g.waiting() == [g.turn] and len(g.display) == 6
    assert sorted(p["appeal"] for p in g.p) == [0, 1, 2]


def test_used_action_goes_to_the_weakest_slot():
    g = new()
    s = g.turn
    order(g, s, "build")
    before = list(g.p[s]["order"])
    build(g, "e3")
    assert g.p[s]["order"] == ["build"] + before[:4]
    assert g.p[s]["money"] >= 25 - 6 and g.turn != s


def test_build_limits():
    g = new()
    s = g.turn
    order(g, s, "cards")
    g.p[s]["order"] = ["animals", "build", "cards", "sponsors", "assoc"]
    refused(g, s, {"type": "build", "kind": "e3", "cells": list(g.spots(s, "e3")[0])})
    refused(g, s, {"type": "build", "kind": "e2", "cells": [31, 32]})  # 가장자리가 아니다
    refused(g, s, {"type": "build", "kind": "e2", "cells": [0, 2]})
    refused(g, s, {"type": "build", "kind": "rept", "cells": list(g.spots(s, "rept")[0])})
    g.p[s]["x"] = 1
    build(g, "e3", x=1)
    assert g.p[s]["x"] == 0
    full = g.covered(s)
    for cells in g.spots(s, "e2"):
        assert any(n in full for c in cells for n in A.NEAR[c]) and not full & set(cells)


def test_kiosks_stand_apart_and_earn():
    g = new()
    s = g.turn
    p = g.p[s]
    p["build"] = [{"k": "kiosk", "cells": [0], "in": []}, {"k": "e1", "cells": [1], "in": [by_name("미어캣")]}, {"k": "e1", "cells": [10], "in": []}]
    assert g.kiosks(s) == 1  # 빈 우리는 세지 않는다
    assert all(g._far(c[0], 0) >= 3 for c in g.spots(s, "kiosk"))


def test_animal_needs_house_money_and_conditions():
    g = new()
    s = g.turn
    order(g, s, "animals")
    lion = by_name("치타")
    give(g, s, lion, by_name("사자"))
    refused(g, s, {"type": "animals", "card": lion, "house": 0})
    g.p[s]["build"] = [{"k": "e4", "cells": list(g.spots(s, "e4")[0]), "in": []}]
    refused(g, s, {"type": "animals", "card": by_name("사자"), "house": 0})  # 맹수 표시가 없다
    refused(g, s, {"type": "animals", "card": lion})
    g.p[s]["partners"] = ["africa"]
    was = g.p[s]["appeal"]
    g.act(s, {"type": "animals", "card": lion, "house": 0})
    assert g.p[s]["money"] == 25 - (CARDS[lion]["cost"] - 3)
    assert g.p[s]["appeal"] == was + CARDS[lion]["appeal"]
    assert g.icons(s)["pred"] == 1 and g.icons(s)["africa"] == 2
    assert g.p[s]["build"][0]["in"] == [lion]


def test_water_condition_looks_at_the_enclosure():
    g = new()
    s = g.turn
    otter = CARDS[by_name("수달")]
    g.p[s]["build"] = [{"k": "e2", "cells": [0, 1], "in": []}, {"k": "e2", "cells": [80, 81], "in": []}]
    assert g.houses(s, otter) == [0]


def test_special_house_holds_several():
    g = new()
    s = g.turn
    g.p[s]["build"] = [{"k": "farm", "cells": [0, 10, 20], "in": [by_name("닭"), by_name("토끼")]}]
    assert g.houses(s, CARDS[by_name("면양")]) == [0]
    g.p[s]["build"][0]["in"].append(by_name("산양"))
    assert g.houses(s, CARDS[by_name("면양")]) == []


def test_association_workers():
    g = new()
    s = g.turn
    order(g, s, "assoc")
    g.act(s, {"type": "assoc", "task": "rep"})
    assert g.p[s]["rep"] == 3 and g.free_workers(s) == 0
    g.turn = s
    order(g, s, "assoc")
    refused(g, s, {"type": "assoc", "task": "partner", "land": "asia"})
    g.p[s]["workers"] = 3
    g.act(s, {"type": "assoc", "task": "rep"})
    assert g.p[s]["used"]["rep"] == 3


def test_second_partner_upgrades_an_action():
    g = new()
    s = g.turn
    g.p[s].update(workers=2, partners=["asia"])
    order(g, s, "assoc")
    g.act(s, {"type": "assoc", "task": "partner", "land": "africa"})
    assert g.waiting() == [s]
    refused(g, 1 - s, {"type": "cards"})
    g.act(s, {"type": "choose", "a": "build"})
    assert g.p[s]["up"] == ["build"] and g.turn == 1 - s


def test_support_and_release():
    g = new()
    s = g.turn
    order(g, s, "assoc")
    p = g.p[s]
    beast = by_name("사자")
    p.update(played=[beast], appeal=20, build=[{"k": "e4", "cells": list(g.spots(s, "e4")[0]), "in": [beast]}])
    give(g, s, "r0")
    move = {"type": "assoc", "task": "project", "card": "r0", "slot": 0, "animal": beast}
    refused(g, s, {**move, "level": 0, "animal": "a99"})
    refused(g, s, {**move, "level": 0, "slot": 9})
    g.act(s, {**move, "level": 0})
    p = g.p[s]
    assert p["cons"] >= 5 and p["appeal"] == 12 and p["played"] == [] and p["build"][0]["in"] == []
    assert p["money"] == 35 and p["slots"] == [0]
    assert [e["k"] for e in g.pend] == ["up", "tile"]


def test_project_level_is_taken_once():
    g = new(3)
    s = g.turn
    order(g, s, "assoc")
    t = g.base[0] = {"id": "b3", "by": [None, None, None]}
    g.p[s]["played"] = [by_name(n) for n in ("치타", "스라소니")]
    move = {"type": "assoc", "task": "project", "card": "b3", "slot": 3}
    refused(g, s, {**move, "level": 1})
    t["by"][2] = (s + 1) % 3
    refused(g, s, {**move, "level": 2})
    t["by"][2] = None
    g.act(s, {**move, "level": 2})
    assert g.base[0]["by"][2] == s and g.p[s]["cons"] == 2 and g.p[s]["x"] == 3


def test_break_pays_and_returns_workers():
    g = new()
    s = g.turn
    g.brk = 8
    g.p[s].update(appeal=10, used={"rep": 1})
    g.p[s]["hand"], g.p[1 - s]["hand"] = g.deck[5:8], g.deck[:5]
    order(g, s, "sponsors")
    g.act(s, {"type": "sponsors", "money": True})
    assert g.p[s]["x"] == 1 and g.waiting() == [1 - s]
    g.act(1 - s, {"type": "choose", "ids": g.p[1 - s]["hand"][:2]})
    assert g.brk == 0 and g.p[s]["used"] == {}
    assert g.p[s]["money"] == 25 + 5 + A.income(10) and g.turn == 1 - s


def test_reputation_waits_for_better_cards_action():
    g = new()
    g.gain(0, "rep", 20)
    assert g.p[0]["rep"] == 9 and g.p[0]["workers"] == 2
    g.p[0]["up"].append("cards")
    g.gain(0, "rep", 7)
    assert g.p[0]["rep"] == 15 and g.p[0]["cons"] == 2


def test_everyone_gets_one_more_turn_then_scores():
    g = new(3)
    s = g.turn
    g.p[s]["appeal"] = 100
    for i in range(3):
        assert not g.over
        t = g.turn
        g.act(t, {"type": "token", "a": "build"})
    assert g.over and s in g.winners and len(g.view(None)["result"]) == 3


def test_hidden_information():
    g = new()
    for seat in (0, 1, None):
        v = g.view(seat)
        text = str({**v, "me": None})
        assert not any(f"'{c}'" in text for p in g.p for c in p["hand"] if c not in g.display)
        assert isinstance(v["deck"], int)
    assert g.view(None)["me"] is None
    assert not any(k in str(new(2, start=False).view(None)) for k in ("'ids'",))


def test_expansions():
    g = new(2, 3, start=False, sea=True, variants=True)
    assert "sea" in g.kinds(0) and "sea" in g.unis and g.base[0]["id"] == "bs"
    assert "sea" not in new().kinds(0)
    every = set(g.deck) | {c for p in g.p for c in p["hand"]}
    assert any(CARDS[c].get("sea") for c in every)
    plain = new()
    assert not any(CARDS[c].get("sea") for c in plain.deck + plain.display)
    g.act(0, {"type": "choose", "ids": g.p[0]["hand"][:4]})
    asked = next(e for e in g.pend if e["s"] == 0)
    g.act(0, {"type": "choose", "ids": asked["ids"][:2]})
    assert g.p[0]["variants"] == asked["ids"][:2]


@pytest.mark.parametrize("players,level,options", [(2, 1, {}), (3, 3, {"sea": True}), (4, 5, {"sea": True, "variants": True, "maps": "each"}), (2, 4, {"goal": 50, "variants": True})])
def test_npcs_play_legal_games(players, level, options):
    for seed in range(3):
        g, rng = new(players, seed, start=False, **options), random.Random(seed)
        for _ in range(4000):
            if g.over:
                break
            s = g.waiting()[0]
            g.act(s, copy.deepcopy(g).bot(s, level, rng, 60))
            for p in g.p:
                cells = [c for b in p["build"] for c in b["cells"]]
                assert len(cells) == len(set(cells))
                assert p["money"] >= 0 and 0 <= p["x"] <= 5 and sum(p["used"].values()) <= p["workers"]
            cards = g.deck + g.discard + g.display + [c for p in g.p for c in p["hand"] + p["played"]]
            assert len(cards) == len(set(cards))
        assert g.over
