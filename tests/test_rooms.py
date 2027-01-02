import json
import time

import pytest

import app as server
import games
from games.base import BaseGame, Illegal


class Toy(BaseGame):
    """3~4명(큰 판은 5명)이 비밀 숫자를 하나씩 갖는 시험용 게임."""

    title, summary = "시험", "시험"
    min_players, max_players = 3, 4
    options = [
        {"id": "big", "label": "큰 판", "type": "bool", "default": False},
        {"id": "goal", "label": "목표", "type": "choice", "default": 5,
         "choices": [{"value": 5, "label": "5"}, {"value": 9, "label": "9"}]},
    ]

    @classmethod
    def player_range(cls, options):
        return 3, 5 if options["big"] else 4

    def setup(self):
        self.secret = [f"secret{i}" for i in range(self.players)]

    def act(self, seat, action):
        self.secret[seat] = "changed"
        if action.get("type") == "end":
            self.over, self.winners = True, [0, 2]
        elif action.get("type") == "crash":
            raise RuntimeError
        else:
            raise Illegal("안 돼요")

    def view(self, seat):
        return {"mine": None if seat is None else self.secret[seat]}


class BotToy(Toy):
    """차례대로 한 번씩 세고, 9가 되면 끝난다. 남의 차례에도 인사에 답할 수 있다."""

    @classmethod
    def player_range(cls, options):
        return 2, 4

    def setup(self):
        self.turn, self.n, self.asked = 0, 0, False

    def act(self, seat, action):
        if action.get("type") == "ask":
            self.asked = True
        elif action.get("type") == "answer" and self.asked:
            self.asked = False
        elif action.get("type") == "count" and seat == self.turn:
            self.n, self.turn = self.n + 1, (seat + 1) % self.players
            self.over = self.n >= 9
        else:
            raise Illegal

    def view(self, seat):
        return {"n": self.n, "turn": self.turn, "asked": self.asked}

    def bot_waiting(self):
        return range(self.players)

    def bot(self, seat, level, rng, waited):
        if self.asked:
            return {"type": "answer"} if waited > 0.4 else 0.5
        return {"type": "count"} if seat == self.turn else None


class BrowserToy(BotToy):
    bot_in_browser = True


@pytest.fixture(autouse=True)
def toy(monkeypatch):
    monkeypatch.setattr(server, "BOT_PACE", 0)
    monkeypatch.setitem(games.GAMES, "bottoy", BotToy)
    monkeypatch.setitem(games.GAMES, "browsertoy", BrowserToy)
    monkeypatch.setitem(games.GAMES, "toy", Toy)
    server.rooms.clear()
    server.sessions.clear()


def join(letter, code="", game="toy"):
    c = server.socketio.test_client(server.app)
    c.emit("enter", {"name": letter, "token": letter * 16, "code": code, "game": game})
    return c


def last(c):
    return [m["args"][0] for m in c.get_received() if m["name"] == "state"][-1]


def ask(c, *args):
    return c.emit(*args, callback=True)


def begin(cs):
    """모두 준비하고 방장(첫 사람)이 시작한다."""
    for c in cs[1:]:
        ask(c, "ready", True)
    return ask(cs[0], "start")


def table(n):
    first = join("a")
    code = last(first)["code"]
    return code, [first] + [join(x, code) for x in "bcdefg"[: n - 1]]


def test_lobby_options_and_start():
    code, cs = table(5)
    a, b, c, d, e = cs
    v = last(e)
    assert v["phase"] == "lobby" and v["seat"] is None and v["watchers"] == ["e"]
    assert ask(e, "start")  # 관전자는 시작할 수 없다
    ask(a, "option", "goal", 7), ask(a, "option", "big", 1), ask(a, "option", "goal", 9)
    assert last(b)["options"] == {"big": False, "goal": 9}
    ask(a, "option", "big", True), ask(e, "sit")
    assert last(e)["seat"] == 4
    ask(a, "option", "big", False)
    assert last(e)["seat"] is None and len(last(a)["players"]) == 4
    assert begin(cs[:4]) == []
    views = [last(x) for x in cs]
    assert [v["game"]["mine"] for v in views] == ["secret0", "secret1", "secret2", "secret3", None]
    assert "a" * 16 not in json.dumps(views)  # 토큰은 새지 않는다


def test_failed_actions_change_nothing():
    _, (a, b, c) = table(3)
    begin([a, b, c])
    assert ask(a, "act", {"type": "x"}) == "안 돼요"
    assert ask(a, "act", {"type": "crash"}) and ask(a, "act", "문자") and ask(a, "act")
    ask(b, "sit")
    assert last(a)["game"]["mine"] == "secret0"


def test_shared_win_and_rematch():
    _, cs = table(3)
    begin(cs)
    ask(cs[1], "act", {"type": "end"})
    v = last(cs[0])
    assert v["phase"] == "over" and v["winners"] == [0, 2]
    assert [p["wins"] for p in v["players"]] == [1, 0, 1]
    ask(cs[0], "again"), ask(cs[1], "again")
    assert last(cs[0])["phase"] == "over"
    ask(cs[2], "again")
    v = last(cs[0])
    assert v["phase"] == "playing" and v["serial"] == 2


def test_seat_survives_disconnect_and_leave():
    code, (a, b, c) = table(3)
    begin([a, b, c])
    a.disconnect(), b.emit("leave")
    v = last(c)
    assert v["phase"] == "playing" and [p["online"] for p in v["players"]] == [False, False, True]
    a = join("a", code)
    assert last(a)["game"]["mine"] == "secret0"
    assert ask(c, "vacate", 0)  # 접속 중인 사람은 뺄 수 없다
    w = join("w", code)
    ask(w, "takeover", 1)
    v = last(w)
    assert v["seat"] == 1 and v["phase"] == "playing" and v["game"]["mine"] == "secret1"
    assert last(join("b", code))["seat"] is None
    c.disconnect()
    assert ask(w, "vacate", 2)  # 방장만 할 수 있다
    ask(a, "vacate", 2)
    v = last(w)
    assert v["phase"] == "lobby" and len(v["players"]) == 2


def test_two_player_game_can_be_swapped():
    a = join("a", game="nine_dragons")
    code = last(a)["code"]
    b = join("b", code)
    assert last(b)["phase"] == "lobby"  # 설명을 볼 수 있게 저절로 시작하지 않는다
    begin([a, b])
    assert ask(a, "choose", "toy")
    assert ask(b, "lobby")
    ask(a, "lobby"), ask(a, "choose", "toy")
    v = last(b)
    assert v["phase"] == "lobby" and v["game_id"] == "toy" and v["range"] == [3, 4]


def test_unknown_room_and_unready_game():
    assert join("d", "0000").get_received()[0]["name"] == "refused"
    assert join("d", game="없는 게임").get_received()[0]["name"] == "refused"


def test_home_lists_every_planned_game():
    html = server.app.test_client().get("/").get_data(as_text=True)
    assert all(f'"id": "{id}"' in html for id in games.GAMES)


def until(check, seconds=3):
    end = time.time() + seconds
    while time.time() < end:
        if check():
            return
        time.sleep(0.01)
    raise AssertionError("시간 안에 일어나지 않음")


def test_solo_game_with_bots():
    a = join("a", game="bottoy")
    room = server.rooms[last(a)["code"]]
    assert ask(a, "bot_add", 6) and ask(a, "bot_add", True) and ask(a, "start")
    assert room.game is None
    ask(a, "bot_add", 2), ask(a, "bot_add", 5), ask(a, "bot_level", 1, 4)
    v = last(a)
    assert [p["bot"] for p in v["players"]] == [None, 4, 5] and v["phase"] == "lobby"
    ask(a, "start")
    for n in (3, 6):
        ask(a, "act", {"type": "count"})
        until(lambda: room.game.n == n and room.game.turn == 0)
    ask(a, "act", {"type": "ask"})  # 내 차례에 물어도 NPC가 잠시 뒤 답한다
    until(lambda: not room.game.asked)
    ask(a, "act", {"type": "count"})
    until(lambda: room.phase == "over")
    ask(a, "again")  # NPC는 늘 준비되어 있다
    assert room.phase == "playing" and room.serial == 2


def test_people_take_the_place_of_bots():
    a = join("a", game="bottoy")
    code = last(a)["code"]
    for _ in range(3):
        ask(a, "bot_add", 3)
    assert ask(a, "bot_add", 3)  # 자리가 없다
    b = join("b", code)
    assert [p["bot"] for p in last(b)["players"]] == [None, 3, 3, None]
    ask(a, "bot_remove", 1)
    assert ask(a, "bot_remove", 0)  # 사람은 뺄 수 없다
    ask(a, "choose", "toy")  # NPC가 없는 게임
    assert len(last(a)["players"]) == 2 and len(server.rooms[code].members) == 2


def test_bot_continues_for_someone_who_left():
    a = join("a", game="bottoy")
    code = last(a)["code"]
    room, b = server.rooms[code], join("b", code)
    begin([a, b])
    assert ask(a, "bot_takeover", 1, 3)  # 접속 중이면 안 된다
    b.disconnect()
    ask(a, "bot_takeover", 1, 3), ask(a, "act", {"type": "count"})
    until(lambda: room.game.n == 2)
    b = join("b", code)
    assert last(b)["seat"] is None
    ask(b, "takeover", 1)
    assert last(b)["seat"] == 1 and len(room.members) == 2


def test_bots_rest_while_nobody_is_here():
    a = join("a", game="bottoy")
    code = last(a)["code"]
    room = server.rooms[code]
    ask(a, "bot_add", 3), ask(a, "start")
    until(lambda: room.bot_job is None)
    a.disconnect()
    room.game.turn = 1
    server.wake_bots(room)
    assert room.bot_job is None and room.game.n == 0
    join("a", code)
    until(lambda: room.game.n == 1)


def test_browser_bots_ask_one_person():
    a = join("a", game="browsertoy")
    code = last(a)["code"]
    b = join("b", code)
    ask(a, "bot_add", 5), begin([a, b])
    task, none = last(a)["think"], last(b)["think"]
    assert none is None and task["seats"] == [{"seat": 2, "level": 5, "view": {"n": 0, "turn": 0, "asked": False}}]
    ask(a, "act", {"type": "count"}), ask(b, "act", {"type": "count"})
    ask(a, "bot_act", task["key"], 2, {"type": "count"})  # 지나간 국면
    ask(a, "bot_act", [1, 2], 0, {"type": "count"})  # 사람의 자리
    room = server.rooms[code]
    assert room.game.n == 2
    a.disconnect()
    task = last(b)["think"]  # 맡은 사람이 나가면 다음 사람이 이어받는다
    ask(b, "bot_act", task["key"], 2, {"type": "count"})
    assert room.game.n == 3


class Shelf(dict):
    """store.db 대신 쓰는 가짜 저장소."""

    def set(self, key, value, ex):
        self[key] = value


def test_room_survives_a_restart(monkeypatch):
    monkeypatch.setattr(server.store, "db", Shelf())
    a = join("a", game="nine_dragons")
    code = last(a)["code"]
    b = join("b", code)
    begin([a, b])
    turn = last(b)["game"]["turn"]
    ask([a, b][turn], "act", {"n": 5})
    server.rooms.clear(), server.sessions.clear()  # 서버가 다시 켜졌다
    a = join("a", code)
    v = last(a)
    assert v["seat"] == 0 and v["game"]["pending"]["color"] == "white"
    assert [p["online"] for p in v["players"]] == [True, False]
    server.rooms.clear()
    server.store.db[f"room:{code}"] = b"broken"
    assert join("a", code).get_received()[0]["name"] == "refused"


def test_host_and_ready():
    code, (a, b, c) = table(3)
    v = last(b)
    assert v["host"] == {"me": False, "name": "a", "online": True} and not v["can_start"]
    for refused in (("start",), ("option", "goal", 9), ("choose", "bottoy"), ("guide", False), ("host", v["players"][1]["pid"]), ("host",)):
        assert ask(b, *refused)
    ask(b, "ready", True)
    assert "c" in ask(a, "start")
    ask(c, "ready", True)
    assert last(a)["can_start"]
    ask(a, "option", "goal", 5)  # 그대로면 준비도 그대로다
    assert last(a)["can_start"]
    ask(a, "option", "goal", 9)  # 규칙이 바뀌면 다시 준비한다
    assert [p["ready"] for p in last(a)["players"]] == [False, False, False]
    ask(b, "ready", True), ask(c, "ready", True), c.disconnect()
    assert ask(a, "start")  # 끊긴 사람은 준비한 것으로 치지 않는다
    ask(a, "vacate", 2)
    ask(a, "host", last(a)["players"][1]["pid"])
    assert last(b)["host"]["me"] and ask(a, "start")
    b.disconnect()
    assert last(a)["host"] == {"me": False, "name": "b", "online": False}
    ask(a, "host")  # 방장이 끊기면 이어받을 수 있다
    assert last(a)["host"]["me"]


def test_host_leaving_passes_it_on():
    _, (a, b, c) = table(3)
    a.emit("leave")
    assert last(b)["host"]["me"] and not last(c)["host"]["me"]


def test_guide_is_set_for_everyone():
    _, (a, b, c) = table(3)
    assert last(b)["guide"] == 1
    ask(a, "guide", False)
    assert last(b)["guide"] == 0
    ask(a, "guide", True), ask(a, "guide", True)
    assert last(b)["guide"] == 2  # 다시 켜면 모두 처음부터 듣는다


def test_standings(monkeypatch):
    _, cs = table(3)
    begin(cs)
    ask(cs[1], "act", {"type": "end"})
    assert [(r["seat"], r["place"]) for r in last(cs[0])["standings"]] == [(0, 1), (2, 1), (1, None)]
    monkeypatch.setattr(Toy, "ranking", lambda self: [(5, "5점"), (2, "2점"), (5, "5점")])
    assert [(r["seat"], r["place"], r["note"]) for r in server.rooms[last(join("w", next(iter(server.rooms))))["code"]].standings()] == [
        (0, 1, "5점"), (2, 1, "5점"), (1, 3, "2점")]


def test_old_rooms_get_a_host():
    code, (a, b, c) = table(3)
    room = server.rooms[code]
    for name in ("chosen_host",):
        del room.__dict__[name]
    for m in room.members.values():
        m.pop("pid", None)
    assert ask(b, "sit") == [] and last(a)["host"]["me"]
