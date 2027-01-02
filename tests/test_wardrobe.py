import json
import os
import random
from collections import Counter
from pathlib import Path

import pytest

import avatars
import closet
import records
import wardrobe as w
from test_records import call, join, last, seat, server, toy  # noqa: F401

DB = os.environ.get("TEST_DATABASE_URL")


def test_the_list_matches_the_plan():
    count = Counter((i["rarity"], i["slot"]) for i in w.ITEMS.values())
    plan = {"common": (5, 4, 8, 6, 0, 1), "fine": (5, 2, 4, 2, 2, 1), "rare": (3, 1, 2, 0, 2, 2), "epic": (2, 1, 0, 0, 2, 1), "legend": (1, 0, 0, 0, 2, 1)}
    assert len(w.ITEMS) == 60
    assert {r: tuple(count[r, s] for s in w.SLOTS) for r in w.RARITIES} == plan
    assert sum(r[1] for r in w.RARITIES.values()) == 100


def test_every_item_has_a_drawing():
    drawing = (Path(server.__file__).parent / "static/clothes.js").read_text()
    for id in w.ITEMS:
        assert f"  {id}: [" in drawing, id
    for dye in {d[:-1] for d in w.DYES}:
        assert f"  {dye}: [" in drawing


def test_boxes_for():
    assert [w.boxes_for(m, "win", 1, []) for m in (10, 20, 21, 50, 51, 120)] == [1, 1, 2, 2, 3, 3]
    assert [w.boxes_for(m, "lose", 1, []) for m in (10, 30, 80)] == [1, 1, 2]
    assert w.boxes_for(30, "draw", 1, []) == 2
    assert w.boxes_for(30, "win", 0, [3, 5]) == 2 and w.boxes_for(30, "win", 0, [2, 5]) == 0
    assert w.boxes_for(30, "win", 1, [1]) == 2  # 사람이 함께했으면 NPC의 단계는 보지 않는다
    assert w.boxes_for(80, "win", 1, [], 119) == 0 and w.boxes_for(80, "win", 0, []) == 0


def test_odds_and_promises():
    rng, rare, legend, got = random.Random(1), 0, 0, Counter()
    since_rare = since_legend = 0
    for _ in range(100_000):
        item, rare, legend = w.roll(rng, rare, legend)
        r = w.ITEMS[item]["rarity"]
        got[r] += 1
        since_rare = 0 if r in ("rare", "epic", "legend") else since_rare + 1
        since_legend = 0 if r == "legend" else since_legend + 1
        assert since_rare < w.RARE_BY and since_legend < w.LEGEND_BY
        assert (since_rare, since_legend) == (rare, legend)
    for r, share in {"common": 51.3, "fine": 26.1, "rare": 15, "epic": 5, "legend": 2.6}.items():
        assert abs(got[r] / 1000 - share) < 0.7, (r, got[r])


@pytest.fixture
def db(monkeypatch):
    if not DB:
        pytest.skip("TEST_DATABASE_URL이 없음")
    monkeypatch.setattr(records, "URL", DB)
    monkeypatch.setattr(records, "ready", False)
    records.owners.clear(), closet.offers.clear()
    with records.connect() as c:
        c.execute("TRUNCATE accounts, devices, plays, clothes")
        for id in "ab":
            c.execute("INSERT INTO accounts (id, name, secret) VALUES (%s, %s, '')", (id, id))
    with records.connect() as c:
        yield c


def give(db, id, items=(), boxes=0):
    for i in items:
        w.add(db, id, i)
    db.execute("UPDATE accounts SET boxes = boxes + %s WHERE id = %s", (boxes, id))


def test_welcome_comes_once_after_a_game_with_people(db):
    assert w.state(db, "a")["boxes"] == 0
    assert w.reward(db, "a", 1, False) == (1, 0)
    assert w.reward(db, "a", 0, True) == (0, 0)
    assert w.reward(db, "a", 2, True) == (2, 3) and w.reward(db, "a", 2, True) == (2, 0)
    assert w.state(db, "a")["boxes"] == 8


def test_third_copy_becomes_yarn(db):
    with pytest.raises(w.Refused):
        w.open_box(db, "a")
    give(db, "a", boxes=300)
    for _ in range(300):
        w.open_box(db, "a")
    s = w.state(db, "a")
    assert s["boxes"] == 0 and max(s["clothes"].values()) == 2 and s["yarn"] > 0
    assert sum(s["clothes"].values()) < 120


def test_exchange(db):
    db.execute("UPDATE accounts SET yarn = 11 WHERE id = 'a'")
    w.exchange(db, "a", "cap"), w.exchange(db, "a", "cap")
    with pytest.raises(w.Refused, match="두 벌"):
        w.exchange(db, "a", "cap")
    with pytest.raises(w.Refused, match="모자라"):
        w.exchange(db, "a", "beanie")
    assert w.state(db, "a")["yarn"] == 1 and w.state(db, "a")["clothes"] == {"cap": 2}


def test_wear_only_what_is_owned(db):
    give(db, "a", ["cap", "hanbok", "plain_tee", "gat"])
    for bad in ({"hat": ["beanie", None]}, {"top": ["cap", None]}, {"hat": ["cap", "blue"]}, {"hat": ["gat", "pink1"]}, {"hat": "cap"}):
        with pytest.raises(w.Refused):
            w.wear(db, "a", bad)
    w.wear(db, "a", {"hat": ["cap", "pink1"], "suit": ["hanbok", None], "top": ["plain_tee", None]})
    assert w.state(db, "a")["outfit"] == {"hat": ["cap", "pink1"], "suit": ["hanbok", None]}


def test_gift_and_trade(db):
    give(db, "a", ["cap", "cap", "gat"], boxes=2), give(db, "b", ["cap", "beanie"])
    w.wear(db, "a", {"hat": ["gat", None]})
    w.deal(db, "a", "b", {"items": {"gat": 1}, "boxes": 1}, {"items": {"beanie": 1}})
    a, b = w.state(db, "a"), w.state(db, "b")
    assert a["clothes"] == {"cap": 2, "beanie": 1} and a["outfit"] == {} and a["boxes"] == 1
    assert b["clothes"] == {"cap": 1, "gat": 1} and b["boxes"] == 1
    w.deal(db, "a", "b", {"items": {"cap": 1}})
    for give_, want in (({"items": {"cap": 1}}, None), ({"boxes": 5}, None), ({"boxes": 1}, {"items": {"moon_halo": 1}}), ({}, None),
                        ({"boxes": -1}, None), ({"items": {"cap": 0}}, None), ({"boxes": True}, None)):
        db.commit()
        with pytest.raises(w.Refused):
            w.deal(db, "a", "b", give_, want)
        db.rollback()
    with pytest.raises(w.Refused):
        w.deal(db, "a", "a", {"boxes": 1})
    assert w.state(db, "a")["clothes"] == {"cap": 1, "beanie": 1}


def test_boxes_come_once_with_the_record(db, monkeypatch):
    call("join", "a", name="가", password="1234"), call("join", "b", name="나", password="1234")
    told = []
    monkeypatch.setattr(records, "rewarded", lambda *a: told.append(a))
    rows = [{**r, "boxes": w.boxes_for(80, r["result"], r["people"], [])} for r in records.results([seat("a"), seat("b")], [0])]
    records.write("p1", "toy", rows), records.write("p1", "toy", rows)
    assert told == [("acct:가", 3, 3), ("acct:나", 2, 3)]
    assert call("me")["me"]["boxes"] == 6 and call("closet", "b")["closet"]["boxes"] == 5


def test_requests(db, toy):
    call("join", "a", name="가", password="1234"), call("join", "b", name="나", password="1234")
    a = join("a")
    code = last(a)["code"]
    b = join("b", code)
    host, pid = [p["pid"] for p in last(a)["players"]]
    give(db, "가", ["cap", "hanbok"], 1), give(db, "나", ["gat"]), db.commit()

    got = call("open")
    assert got["got"]["item"] in w.ITEMS and got["closet"]["boxes"] == 0 and call("open")["error"]
    worn = call("wear", outfit=json.dumps({"suit": ["hanbok", "green1"]}))
    assert worn["me"]["avatar"].endswith(".suit=hanbok:green1") and last(b)["players"][0]["avatar"] == worn["me"]["avatar"]
    for bad in ("", "3", "[]]", '{"hat": ["gat", null]}'):
        assert call("wear", outfit=bad).get("error") or bad == "3"

    call("wear", outfit=json.dumps({"suit": ["hanbok", "green1"]}))
    assert call("shelf", pid="x")["error"] and call("shelf", pid=pid)["shelf"]["clothes"] == {"gat": 1}
    hanbok, gat = json.dumps({"items": {"hanbok": 1}}), json.dumps({"items": {"gat": 1}})
    b.get_received()
    assert call("offer", pid=pid, give=hanbok)["error"] and call("offer", pid=pid, give=gat, want=hanbok)["error"]
    mine = call("offer", pid=pid, give=hanbok, want=gat)["closet"]["offers"]
    assert mine[0]["mine"] and mine[0]["name"] == "나" and [e["name"] for e in b.get_received()] == ["offers"]
    id = call("closet", "b")["closet"]["offers"][0]["id"]
    assert call("answer", id=id, yes="yes")["done"] is False  # 건 사람은 거둘 수만 있다
    assert call("answer", "b", id=id, yes="yes")["error"]
    id = call("offer", pid=pid, give=hanbok, want=gat)["closet"]["offers"][0]["id"]
    done = call("answer", "b", id=id, yes="yes")
    assert done["done"] and "hanbok" in done["closet"]["clothes"] and "gat" not in done["closet"]["clothes"]
    assert "suit" not in call("me")["me"]["avatar"] and last(a)["players"][0]["avatar"] == call("me")["me"]["avatar"]
    a.get_received()
    assert call("gift", "b", pid=host, give=hanbok)["to"] == "가"
    assert ("gift", [{"name": "나", "got": {"items": {"hanbok": 1}, "boxes": 0}}]) in [(e["name"], e["args"]) for e in a.get_received()]


def test_old_avatars_keep_the_animal(db):
    db.execute("UPDATE accounts SET avatar = 'tiger.f.pink2.green1' WHERE id = 'a'")
    face = records.face_of("a", "tiger.f.pink2.green1", "{}")
    assert face.startswith("tiger.f.red.") and avatars.valid(face)
