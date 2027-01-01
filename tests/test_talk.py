import json
import pickle

import pytest

import app as server


@pytest.fixture(autouse=True)
def clean():
    server.rooms.clear()
    server.sessions.clear()


def join(letter, code=""):
    c = server.socketio.test_client(server.app)
    c.emit("enter", {"name": letter, "token": letter * 16, "code": code, "game": "nine_dragons"})
    return c


def got(c, name):
    return [m["args"][0] for m in c.get_received() if m["name"] == name]


def table():
    a = join("a")
    code = got(a, "state")[-1]["code"]
    b, w = join("b", code), join("w", code)  # 둘이 앉으면 바로 시작하고 w는 관전한다
    for c in (a, b, w):
        c.get_received()
    return code, a, b, w


def test_everyone_hears_without_redrawing_the_game():
    code, a, b, w = table()
    assert a.emit("talk", {"text": "  안녕\n하세요 "}, callback=True) == []
    for c, mine in ((a, True), (b, False), (w, False)):
        events = c.get_received()
        assert [m["name"] for m in events] == ["talk"]
        m = events[0]["args"][0]
        assert (m["name"], m["text"], m["mine"]) == ("a", "안녕 하세요", mine)
    w.emit("talk", {"emote": "laugh"})
    assert got(b, "talk")[0]["emote"] == "laugh"


def test_history_for_those_who_come_back():
    code, a, b, _ = table()
    a.emit("talk", {"text": "하나"}), b.emit("talk", {"emote": "cry"})
    b.disconnect()
    seen = got(join("b", code), "talks")[-1]
    assert [m["mine"] for m in seen] == [False, True] and seen[0]["id"] < seen[1]["id"]
    assert "a" * 16 not in json.dumps(seen)


def test_bad_or_too_many():
    code, a, b, _ = table()
    for bad in (None, "글", {}, {"text": " "}, {"text": 3}, {"emote": "nope"}, {"emote": []}):
        assert a.emit("talk", bad, callback=True)
    a.emit("talk", {"text": "가" * 500})
    assert len(got(b, "talk")[0]["text"]) == 100
    answers = [a.emit("talk", {"emote": "clap"}, callback=True) for _ in range(8)]
    assert answers[0] == [] and answers[-1]
    assert b.emit("talk", {"emote": "clap"}, callback=True) == []
    assert server.socketio.test_client(server.app).emit("talk", {"text": "밖"}, callback=True)


def test_rooms_kept_before_talk_existed():
    code, a, b, _ = table()
    room = server.rooms[code]
    assert "talk" not in room.__dict__  # 예전 방과 같은 모양
    server.rooms[code] = pickle.loads(pickle.dumps(room))
    assert a.emit("talk", {"text": "이어서"}, callback=True) == []
