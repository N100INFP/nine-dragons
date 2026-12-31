import json

import app as server
from game import Game, beats


def test_beats():
    assert beats(5, 3) == 1 and beats(3, 5) == -1 and beats(4, 4) == 0
    assert beats(1, 9) == 1 and beats(9, 1) == -1 and beats(1, 8) == -1


def test_turns_and_lead():
    g = Game(lead=0)
    assert not g.play(1, 5)
    assert g.play(0, 5) and not g.play(0, 6)
    assert g.play(1, 7)
    assert g.score == [0, 1] and g.turn == 1
    assert not g.play(1, 7)
    g.play(1, 3), g.play(0, 3)
    assert g.score == [0, 1] and g.turn == 1  # 비기면 선 유지


def test_ends_early_and_reveals():
    g = Game(lead=0)
    for a, b in [(2, 1), (3, 2), (4, 3), (5, 4)]:
        g.play(0, a), g.play(1, b)
    assert not g.over
    g.play(0, 6), g.play(1, 5)
    assert g.over and g.winner == 0 and g.turn is None
    assert g.view(1)["rounds"][0]["tiles"][0]["n"] == 2


def test_all_draws():
    g = Game(lead=0)
    for n in range(1, 10):
        g.play(0, n), g.play(1, n)
    assert g.over and g.winner is None


def client(token, code="", name="x"):
    c = server.socketio.test_client(server.app)
    c.emit("enter", {"name": name, "token": token * 16, "code": code})
    return c


def last(c):
    return [m["args"][0] for m in c.get_received() if m["name"] == "state"][-1]


def test_room_flow():
    a = client("a")
    code = last(a)["code"]
    b, w = client("b", code), client("c", code)
    va, vb, vw = last(a), last(b), last(w)
    assert (va["seat"], vb["seat"], vw["seat"]) == (0, 1, None)

    # 낸 숫자는 상대와 관전자에게 새지 않는다
    seat = va["game"]["turn"]
    leader, other = (a, b) if seat == 0 else (b, a)
    leader.emit("play", 7)
    assert last(leader)["game"]["pending"]["n"] == 7
    for c in (other, w):
        v = last(c)
        assert v["game"]["pending"] == {"color": "white", "n": None}
        assert "a" * 16 not in json.dumps(v)
    w.emit("play", 3), other.emit("play", "3"), other.emit("play", True)
    other.emit("play", 2)
    assert last(other)["game"]["rounds"][0]["tiles"][seat]["n"] is None

    # 접속 중인 사람은 내보낼 수 없고, 다시 들어오면 이어진다
    w.emit("kick", 0)
    assert last(w)["game"]
    a.disconnect()
    assert last(b)["seats"][0]["online"] is False
    a = client("a", code)
    v = last(a)
    assert v["seat"] == 0 and len(v["game"]["rounds"]) == 1 and len(v["game"]["hand"]) == 8

    # 끊긴 사람의 자리는 비울 수 있고 관전자가 앉으면 새 판이 시작된다
    a.disconnect()
    w.emit("kick", 0)
    assert last(w)["game"] is None
    w.emit("sit")
    v = last(w)
    assert v["seat"] == 0 and v["game"]["rounds"] == []


def test_unknown_room():
    c = client("d", "0000")
    assert c.get_received()[0]["name"] == "refused"
