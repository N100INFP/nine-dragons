import os

import pytest

import app as server
import records
from test_rooms import ask, join, last, toy, until  # noqa: F401

DB = os.environ.get("TEST_DATABASE_URL")


def seat(name, bot=None):
    return {"token": name * 16, "name": name, "bot": bot}


def test_points():
    rows = records.results([seat("a"), seat("b"), seat("c", 4)], [0])
    assert [(r["result"], r["points"], r["people"], r["bots"]) for r in rows] == [("win", 11, 1, 1), ("lose", 2, 1, 1)]
    assert rows[0]["others"] == ["b", "c (NPC 4단계)"]
    # 진 사람이 한 명뿐인 게임은 이겨도 한 명만 이긴 것이다
    assert [r["points"] for r in records.results([seat("a"), seat("b"), seat("c")], [0, 2])] == [7, 2, 7]
    assert [r["result"] for r in records.results([seat("a"), seat("b")], [])] == ["draw", "draw"]
    assert records.results([seat("a")], [0])[0]["points"] == 2


def test_ranks():
    assert [records.rank_of(p) for p in (0, 19, 20, 5000)] == ["나그네", "나그네", "졸", "임금"]
    assert records.next_rank(15) == {"name": "졸", "need": 5} and records.next_rank(1200) is None


def test_off_without_a_database(monkeypatch):
    monkeypatch.setattr(records, "URL", None)
    assert server.app.test_client().post("/records/me", json={"token": "a" * 16}).json == {"off": True}


@pytest.fixture
def db(monkeypatch):
    if not DB:
        pytest.skip("TEST_DATABASE_URL이 없음")
    monkeypatch.setattr(records, "URL", DB)
    monkeypatch.setattr(records, "ready", False)
    records.badges.clear(), records.fails.clear()
    with records.connect() as c:
        c.execute("TRUNCATE accounts, devices, plays")


def call(path, letter="a", **data):
    return server.app.test_client().post(f"/records/{path}", json={"token": letter * 16, **data}).json


def test_accounts(db):
    assert call("me") == {"me": None} and call("board")["error"] and call("of", name="엄마")["error"]
    assert call("join", name="엄마", password="123")["error"]
    assert call("join", name=" ", password="1234")["error"] and call("join", name=3, password=None)["error"]
    assert call("join", name=" Mom ", password="1234")["me"]["name"] == "Mom"
    assert call("join", "b", name="mom", password="9999")["error"]
    assert call("login", "b", name="mom", password="1234")["me"]["name"] == "Mom"  # 두 번째 기기
    assert call("password", "b", password="abcd") == {"done": True}
    assert call("logout", "b") == {"me": None} and call("me", "b") == {"me": None}
    for _ in range(5):
        assert "맞지" in call("login", "b", name="Mom", password="1234")["error"]
    assert "1분" in call("login", "b", name="Mom", password="abcd")["error"]
    assert call("me")["me"]["rank"] == "나그네"


def test_finished_game_is_recorded(db):
    call("join", name="엄마", password="1234")
    call("join", "b", name="아빠", password="1234")
    a = join("a")
    code = last(a)["code"]
    b, c = join("b", code), join("c", code)
    ask(a, "start"), ask(b, "act", {"type": "end"})  # a와 c가 이긴다. c는 아이디가 없다
    until(lambda: call("me", "b")["me"]["games"] == 1)
    me = call("me")["me"]
    assert (me["games"], me["wins"], me["points"], me["people"]) == (1, 1, 7, {"games": 1, "wins": 1})
    assert me["recent"][0]["others"] == ["b", "c"] and me["by_game"][0]["game"] == "toy"
    assert [(p["name"], p["points"]) for p in call("board")["board"]] == [("엄마", 7), ("아빠", 2)]
    assert call("of", name="아빠")["player"]["wins"] == 0
    ask(a, "lobby")
    until(lambda: records.badges.get("a" * 16) == "나그네")
    ask(a, "option", "goal", 9)
    assert [p["rank"] for p in last(a)["players"]] == ["나그네", "나그네", None]


def test_one_account_in_two_seats_and_repeats(db, monkeypatch):
    call("join", name="엄마", password="1234")
    call("login", "b", name="엄마", password="1234")
    records.write("p1", "toy", records.results([seat("a"), seat("b")], [0]))
    assert call("me")["me"]["games"] == 0
    for _ in range(2):  # 적힌 줄 모르고 다시 적어도 한 번만 남는다
        records.write("p2", "toy", records.results([seat("a")], [0]))
    me = call("me")["me"]
    assert (me["games"], me["solo"], me["points"]) == (0, 1, 2)


def test_writing_is_retried(db, monkeypatch):
    call("join", name="엄마", password="1234")
    real, tries = records.connect, []

    def flaky():
        tries.append(1)
        if len(tries) < 3:
            raise OSError
        return real()

    monkeypatch.setattr(records, "connect", flaky)
    monkeypatch.setattr(records, "RETRIES", [0, 0, 0])
    records.write("p", "toy", records.results([seat("a"), seat("z", 3)], [0]))
    assert call("me")["me"]["points"] == 5
