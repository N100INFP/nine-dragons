import os
from pathlib import Path

import pytest

import app as server
import avatars
import records
from test_rooms import ask, begin, join, last, toy, until  # noqa: F401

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
    records.badges.clear(), records.fails.clear(), records.owners.clear()
    with records.connect() as c:
        c.execute("TRUNCATE accounts, devices, plays, clothes")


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
    call("join", "c", name="c", password="1234")
    b, c = join("b", code), join("c", code)
    begin([a, b, c]), ask(b, "act", {"type": "end"})  # a와 c가 이긴다
    until(lambda: call("me", "b")["me"]["games"] == 1)
    me = call("me")["me"]
    assert (me["games"], me["wins"], me["points"], me["people"]) == (1, 1, 7, {"games": 1, "wins": 1})
    assert me["recent"][0]["others"] == ["아빠", "c"] and me["by_game"][0]["game"] == "toy"
    assert [(p["name"], p["points"]) for p in call("board")["board"]] == [("엄마", 7), ("c", 7), ("아빠", 2)]
    assert call("of", name="아빠")["player"]["wins"] == 0
    ask(a, "lobby")
    until(lambda: len(records.badges) == 3)
    ask(a, "option", "goal", 9)
    assert [p["rank"] for p in last(a)["players"]] == ["나그네"] * 3


def events(c):
    return [m["name"] for m in c.get_received()]


def test_only_accounts_get_in(db):
    a = join("a")
    assert events(a) == ["login"] and not server.rooms
    assert ask(a, "start")  # 들어가지 못했으니 방 안의 일도 할 수 없다
    call("join", name="엄마", password="1234")
    a = join("a")  # 보낸 이름 "a"가 아니라 계정의 닉네임으로 보인다
    v = last(a)
    assert [p["name"] for p in v["players"]] == ["엄마"]
    for game in server.games.GAMES:  # 어느 게임으로도 손님은 들어가지 못한다
        assert events(join("z", game=game)) == ["login"]
    assert events(join("z", v["code"])) == ["login"]
    call("logout")
    assert events(a)[-1] == "login" and ask(a, "start")
    assert events(join("a", v["code"])) == ["login"]


def test_forged_keys_are_ignored(db):
    call("join", name="엄마", password="1234")
    code = last(join("a"))["code"]
    c = server.socketio.test_client(server.app)
    c.emit("enter", {"name": "x", "token": "acct:엄마".ljust(20, "x"), "code": code})
    assert events(c) == []
    assert server.app.test_client().post("/records/me", json={"token": "acct:" + "x" * 20}).status_code == 400


def test_one_account_has_one_seat_on_every_device(db):
    call("join", name="엄마", password="1234"), call("login", "b", name="엄마", password="1234")
    a = join("a")
    code = last(a)["code"]
    b = join("b", code)
    v = last(b)
    assert len(v["players"]) == 1 and v["seat"] == 0 and v["watchers"] == []
    ask(a, "leave")
    room = server.rooms[code]
    assert room.seats == ["acct:엄마"] and room.humans_online()
    ask(b, "option", "goal", 9)
    assert last(b)["options"]["goal"] == 9


def test_nickname_changes_any_time(db):
    call("join", name="엄마", password="1234"), call("join", "b", name="아빠", password="1234"), call("join", "c", name="딸", password="1234")
    a = join("a")
    code = last(a)["code"]
    b, c = join("b", code), join("c", code)
    begin([a, b, c]), b.get_received()
    assert call("nick", name=" ")["error"] and call("nick", "z", name="손님")["error"]
    me = call("nick", name=" 여왕 ")["me"]
    assert (me["name"], me["nick"]) == ("엄마", "여왕")
    v = last(b)
    assert v["phase"] == "playing" and [p["name"] for p in v["players"]] == ["여왕", "아빠", "딸"]
    assert call("login", "d", name="엄마", password="1234")["me"]["nick"] == "여왕"  # 아이디는 그대로다
    assert "없는" in call("login", "e", name="여왕", password="1234")["error"]
    assert last(join("d", code))["players"][0]["name"] == "여왕"


def test_guest_seat_from_before_goes_to_the_account(db, monkeypatch):
    with monkeypatch.context() as m:
        m.setattr(records, "URL", None)
        a = join("a")
        code = last(a)["code"]
        begin([a, join("b", code), join("c", code)]), a.emit("talk", {"text": "안녕"}), a.disconnect()
    assert events(join("a", code)) == ["login"]
    call("join", name="엄마", password="1234")
    a = join("a", code)
    received = a.get_received()
    v = [m["args"][0] for m in received if m["name"] == "state"][-1]
    assert v["seat"] == 0 and v["game"]["mine"] == "secret0" and len(server.rooms[code].members) == 3
    assert [m["args"][0][0]["mine"] for m in received if m["name"] == "talks"] == [True]


def test_waits_when_the_database_is_away(db, monkeypatch):
    call("join", name="엄마", password="1234")
    records.owners.clear()
    monkeypatch.setattr(records, "connect", lambda: 1 / 0)
    assert events(join("a")) == ["busy"] and not server.rooms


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


def test_avatar(db):
    call("join", name="엄마", password="1234")
    me = call("me")["me"]
    assert avatars.valid(me["avatar"]) and not me["picked"]
    for bad in ("", "tiger", "cat.f.red.shy.1", "tiger.f.pink1.green2", "tiger.f.red.shy.5", "tiger.f.red.shy.1.hat=cap", 3):
        assert call("avatar", avatar=bad)["error"]
    assert call("avatar", "b", avatar="tiger.f.red.shy.1")["error"]  # 로그인하지 않은 기기
    a = join("a")
    assert last(a)["players"][0]["avatar"] == me["avatar"]
    me = call("avatar", avatar="tiger.f.red.shy.1")["me"]
    assert me["avatar"] == "tiger.f.red.shy.1" and me["picked"]
    assert last(a)["players"][0]["avatar"] == me["avatar"]  # 들어가 있는 방에도 바로 보인다
    assert call("nick", name="새이름")["me"]["avatar"] == me["avatar"] == call("board")["board"][0]["avatar"]
    assert last(a)["players"][0]["avatar"] == me["avatar"]


def test_default_avatar():
    faces = {avatars.default(f"bot{i}") for i in range(200)}
    assert all(map(avatars.valid, faces)) and len({f.split(".")[0] for f in faces}) == 12
    assert set(avatars.BOTS) == set(server.BOT_NAMES) and all(map(avatars.valid, avatars.BOTS.values()))


def test_avatar_names_match_the_drawing():
    drawing = (Path(server.__file__).parent / "static/avatar.js").read_text()
    for name in [*avatars.ANIMALS, *avatars.FURS, *avatars.MOODS]:
        assert f"{name}: " in drawing
