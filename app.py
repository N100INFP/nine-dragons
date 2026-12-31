"""우리집 보드게임: 방 번호로 모여 즐기는 가족용 온라인 보드게임.

이 파일은 방, 자리, 재접속만 다루고 규칙은 games/에 있다.
방은 서버 메모리에만 있으므로 반드시 프로세스 하나(-w 1)로 실행한다.
"""
import copy
import os
import random
import secrets
import threading
import time

from flask import Flask, render_template, request
from flask_socketio import SocketIO, emit

import games
from games.base import Illegal

MAX_ROOMS = 200
IDLE_SECONDS = 2 * 60 * 60

app = Flask(__name__)
socketio = SocketIO(app, async_mode="threading", ping_interval=20, ping_timeout=20)

lock = threading.RLock()
rooms = {}  # 방 번호 -> Room
sessions = {}  # sid -> (방 번호, 기기 토큰)


class Room:
    def __init__(self, code, game_id):
        self.code = code
        self.members = {}  # 토큰 -> {"name", "sids", "wins": {게임: 횟수}}
        self.seats = []  # 토큰. 판이 진행되는 동안(끝난 화면 포함) 순서와 길이가 바뀌지 않는다
        self.ready = set()  # 끝난 판에서 "한 판 더"를 누른 토큰
        self.game = None  # None이면 대기실
        self.serial = 0  # 몇 번째 판인지
        self.touched = time.time()
        self.choose(game_id)

    @property
    def rules(self):
        return games.GAMES[self.game_id]

    @property
    def range(self):
        return self.rules.player_range(self.options)

    @property
    def phase(self):
        return "lobby" if self.game is None else "over" if self.game.over else "playing"

    def choose(self, game_id):
        self.game_id = game_id
        self.options = {o["id"]: o["default"] for o in self.rules.options}
        self.trim()

    def trim(self):
        self.seats = self.seats[: self.range[1]]

    def set_option(self, id, value):
        for o in self.rules.options:
            if o["id"] != id:
                continue
            allowed = [True, False] if o["type"] == "bool" else [c["value"] for c in o["choices"]]
            # 1 == True가 통과하지 않도록 형도 비교한다
            if any(type(value) is type(a) and value == a for a in allowed):
                self.options[id] = value
                self.trim()

    def seat_of(self, token):
        return self.seats.index(token) if token in self.seats else None

    def online(self, token):
        return bool(self.members[token]["sids"])

    def sit(self, token):
        low, high = self.range
        if self.game is None and token not in self.seats and len(self.seats) < high:
            self.seats.append(token)
            if low == high == len(self.seats):  # 인원이 정해진 게임은 다 모이면 바로 시작
                self.start()

    def start(self):
        low, high = self.range
        if not low <= len(self.seats) <= high:
            return
        self.game = self.rules(len(self.seats), dict(self.options), random.Random(secrets.randbits(64)))
        self.serial += 1
        self.ready.clear()

    def to_lobby(self):
        self.game = None
        self.ready.clear()

    def act(self, seat, action):
        """성공한 결과만 반영한다. 화면 만들기까지 되는지 확인한 뒤 바꾼다."""
        trial = copy.deepcopy(self.game)
        trial.act(seat, action)
        for s in [None, *range(len(self.seats))]:
            trial.view(s)
        self.game = trial
        if trial.over:
            for s in trial.winners:
                wins = self.members[self.seats[s]]["wins"]
                wins[self.game_id] = wins.get(self.game_id, 0) + 1

    def view(self, token):
        seat = self.seat_of(token)
        return {
            "code": self.code,
            "game_id": self.game_id,
            "serial": self.serial,
            "phase": self.phase,
            "options": self.options,
            "range": self.range,
            "seat": seat,
            "players": [
                {
                    "name": self.members[t]["name"],
                    "wins": self.members[t]["wins"].get(self.game_id, 0),
                    "online": self.online(t),
                    "ready": t in self.ready,
                }
                for t in self.seats
            ],
            "watchers": [
                m["name"]
                for t, m in self.members.items()
                if t not in self.seats and m["sids"]
            ],
            "winners": self.game.winners if self.phase == "over" else [],
            "game": self.game and self.game.view(seat),
        }


def broadcast(room):
    room.touched = time.time()
    for token, member in room.members.items():
        if member["sids"]:
            view = room.view(token)
            for sid in member["sids"]:
                socketio.emit("state", view, to=sid)


def sweep():
    now = time.time()
    for code, room in list(rooms.items()):
        empty = not any(m["sids"] for m in room.members.values())
        if empty and now - room.touched > IDLE_SECONDS:
            del rooms[code]


def detach(sid):
    """이 연결을 방에서 뗀다. 자리는 남겨 두어 다시 접속하면 이어서 할 수 있다."""
    code, token = sessions.pop(sid, (None, None))
    room = rooms.get(code)
    if room and token in room.members:
        room.members[token]["sids"].discard(sid)
        return room
    return None


def text(data, key, limit):
    value = data.get(key) if isinstance(data, dict) else None
    return value.strip()[:limit] if isinstance(value, str) else ""


@app.get("/")
@app.get("/r/<code>")
def index(code=""):
    return render_template("index.html", catalog=games.catalog())


@app.get("/healthz")
def healthz():
    return "ok"


@socketio.on("enter")
def enter(data):
    """code가 비어 있으면 game으로 새 방을 만든다."""
    name, token = text(data, "name", 10), text(data, "token", 64)
    code, game_id = text(data, "code", 4), text(data, "game", 40)
    if len(token) < 16:
        return
    with lock:
        sweep()
        if not code:
            if game_id not in games.GAMES:
                emit("refused", "아직 준비 중인 게임이에요.")
                return
            if len(rooms) >= MAX_ROOMS:
                emit("refused", "지금은 방을 더 만들 수 없어요. 잠시 뒤에 다시 해 주세요.")
                return
            while not code or code in rooms:
                code = str(secrets.randbelow(9000) + 1000)
            rooms[code] = Room(code, game_id)
        room = rooms.get(code)
        if room is None:
            emit("refused", "그 번호의 방이 없어요. 번호를 확인하거나 새 방을 만들어 주세요.")
            return
        old = detach(request.sid)
        if old and old is not room:
            broadcast(old)
        member = room.members.get(token)
        new = member is None
        if new:
            member = room.members[token] = {"name": "", "sids": set(), "wins": {}}
        member["name"] = name or member["name"] or "이름 없음"
        member["sids"].add(request.sid)
        sessions[request.sid] = (code, token)
        if new:
            room.sit(token)
        broadcast(room)


def in_room(event):
    """방 안에서만 되는 이벤트. handler(room, token, seat, *args)로 부르고 끝나면 모두에게 알린다."""

    def register(handler):
        @socketio.on(event)
        def wrapped(*args):
            with lock:
                code, token = sessions.get(request.sid, (None, None))
                room = rooms.get(code)
                if room is None or token not in room.members:
                    return "방에 들어와 있지 않아요."
                try:
                    handler(room, token, room.seat_of(token), *args)
                except Illegal as e:
                    return str(e) or "지금은 할 수 없어요."
                except Exception:
                    app.logger.exception("%s 처리 실패 (%s)", event, room.game_id)
                    return "처리하지 못했어요. 다시 해 주세요."
                broadcast(room)
                return None

        return handler

    return register


def need(condition, message="지금은 할 수 없어요."):
    if not condition:
        raise Illegal(message)


@in_room("act")
def act(room, token, seat, action):
    need(room.phase == "playing" and seat is not None and isinstance(action, dict))
    room.act(seat, action)


@in_room("choose")
def choose(room, token, seat, game_id):
    need(room.phase == "lobby" and isinstance(game_id, str) and game_id in games.GAMES)
    room.choose(game_id)


@in_room("option")
def option(room, token, seat, id, value):
    need(room.phase == "lobby" and seat is not None)
    room.set_option(id, value)


@in_room("start")
def start(room, token, seat):
    need(room.phase == "lobby" and seat is not None)
    room.start()


@in_room("again")
def again(room, token, seat):
    need(room.phase == "over" and seat is not None)
    room.ready.add(token)
    if room.ready >= set(room.seats):
        room.start()


@in_room("lobby")
def lobby(room, token, seat):
    """판을 접고 모두 대기실로 간다."""
    need(room.game and seat is not None)
    room.to_lobby()


@in_room("sit")
def sit(room, token, seat):
    room.sit(token)


@in_room("stand")
def stand(room, token, seat):
    need(room.phase == "lobby" and seat is not None)
    room.seats.remove(token)


@in_room("vacate")
def vacate(room, token, seat, target):
    """연결이 끊긴 사람의 자리를 비운다. 하던 판은 끝난다."""
    need(type(target) is int and 0 <= target < len(room.seats))
    need(not room.online(room.seats[target]), "다시 접속했어요.")
    room.to_lobby()
    room.seats.pop(target)


@in_room("takeover")
def takeover(room, token, seat, target):
    """관전자가 연결이 끊긴 사람을 대신해 이어서 한다."""
    need(seat is None and type(target) is int and 0 <= target < len(room.seats))
    need(not room.online(room.seats[target]), "다시 접속했어요.")
    room.ready.discard(room.seats[target])
    room.seats[target] = token


@in_room("leave")
def leave(room, token, seat):
    """판이 있을 때 나가면 자리는 남아서, 같은 번호로 들어와 이어 할 수 있다."""
    member = room.members[token]
    for sid in member["sids"]:
        sessions.pop(sid, None)
    member["sids"] = set()
    if room.game is None or seat is None:
        if seat is not None:
            room.seats.remove(token)
        del room.members[token]


@socketio.on("disconnect")
def disconnect(*_):
    with lock:
        room = detach(request.sid)
        if room:
            broadcast(room)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 10000))
    socketio.run(app, host="0.0.0.0", port=port, allow_unsafe_werkzeug=True)
