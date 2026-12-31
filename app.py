"""아홉 용: 방 번호로 모여 즐기는 가족용 2인 대전.

방은 서버 메모리에만 있으므로 반드시 프로세스 하나(-w 1)로 실행한다.
"""
import os
import secrets
import threading
import time

from flask import Flask, render_template, request
from flask_socketio import SocketIO, emit

from game import Game

MAX_ROOMS = 200
IDLE_SECONDS = 2 * 60 * 60

app = Flask(__name__)
socketio = SocketIO(app, async_mode="threading", ping_interval=20, ping_timeout=20)

lock = threading.RLock()
rooms = {}  # 방 번호 -> Room
sessions = {}  # sid -> (방 번호, 기기 토큰)


class Room:
    def __init__(self, code):
        self.code = code
        self.members = {}  # 토큰 -> {"name", "sids", "wins"}
        self.seats = [None, None]
        self.ready = [False, False]
        self.game = None
        self.touched = time.time()

    def seat_of(self, token):
        return self.seats.index(token) if token in self.seats else None

    def online(self, token):
        return bool(self.members[token]["sids"])

    def sit(self, token):
        if self.seat_of(token) is None and None in self.seats:
            seat = self.seats.index(None)
            self.seats[seat] = token
            self.set_ready(seat)

    def vacate(self, seat):
        """자리가 비면 진행 중이던 판은 무효가 되고, 남은 사람은 준비 상태로 기다린다."""
        self.seats[seat] = None
        self.game = None
        self.ready = [t is not None for t in self.seats]

    def set_ready(self, seat):
        self.ready[seat] = True
        if all(self.ready):
            self.game = Game()
            self.ready = [False, False]

    def view(self, token):
        seat = self.seat_of(token)
        return {
            "code": self.code,
            "seat": seat,
            "seats": [
                t
                and {
                    "name": self.members[t]["name"],
                    "wins": self.members[t]["wins"],
                    "online": self.online(t),
                    "ready": self.ready[i],
                }
                for i, t in enumerate(self.seats)
            ],
            "watchers": [
                m["name"]
                for t, m in self.members.items()
                if t not in self.seats and m["sids"]
            ],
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


def current():
    code, token = sessions.get(request.sid, (None, None))
    room = rooms.get(code)
    if room is None or token not in room.members:
        return None, None, None
    return room, token, room.seat_of(token)


def text(data, key, limit):
    value = data.get(key) if isinstance(data, dict) else None
    return value.strip()[:limit] if isinstance(value, str) else ""


@app.get("/")
@app.get("/r/<code>")
def index(code=""):
    return render_template("index.html")


@app.get("/healthz")
def healthz():
    return "ok"


@socketio.on("enter")
def enter(data):
    """code가 비어 있으면 새 방을 만든다."""
    name, token = text(data, "name", 10), text(data, "token", 64)
    code = text(data, "code", 4)
    if len(token) < 16:
        return
    with lock:
        sweep()
        if not code:
            if len(rooms) >= MAX_ROOMS:
                emit("refused", "지금은 방을 더 만들 수 없어요. 잠시 뒤에 다시 해 주세요.")
                return
            while not code or code in rooms:
                code = str(secrets.randbelow(9000) + 1000)
            rooms[code] = Room(code)
        room = rooms.get(code)
        if room is None:
            emit("refused", "그 번호의 방이 없어요. 번호를 확인하거나 새 방을 만들어 주세요.")
            return
        old = detach(request.sid)
        if old and old is not room:
            broadcast(old)
        member = room.members.get(token)
        if member is None:
            member = room.members[token] = {"name": "", "sids": set(), "wins": 0}
            room.sit(token)
        member["name"] = name or member["name"] or "이름 없음"
        member["sids"].add(request.sid)
        sessions[request.sid] = (code, token)
        broadcast(room)


@socketio.on("play")
def play(n):
    with lock:
        room, _, seat = current()
        if room is None or seat is None or room.game is None or type(n) is not int:
            return
        if room.game.play(seat, n):
            if room.game.winner is not None:
                room.members[room.seats[room.game.winner]]["wins"] += 1
            broadcast(room)


@socketio.on("again")
def again():
    with lock:
        room, _, seat = current()
        if room and seat is not None and room.game and room.game.over:
            room.set_ready(seat)
            broadcast(room)


@socketio.on("sit")
def sit():
    with lock:
        room, token, seat = current()
        if room and seat is None:
            room.sit(token)
            broadcast(room)


@socketio.on("stand")
def stand():
    with lock:
        room, _, seat = current()
        if room and seat is not None:
            room.vacate(seat)
            broadcast(room)


@socketio.on("kick")
def kick(seat):
    """연결이 끊긴 사람의 자리만 비울 수 있다."""
    with lock:
        room, _, _ = current()
        if room is None or type(seat) is not int or seat not in (0, 1):
            return
        target = room.seats[seat]
        if target and not room.online(target):
            room.vacate(seat)
            broadcast(room)


@socketio.on("leave")
def leave():
    with lock:
        room, token, seat = current()
        if room is None:
            return
        if seat is not None:
            room.vacate(seat)
        for sid in room.members.pop(token)["sids"]:
            sessions.pop(sid, None)
        broadcast(room)


@socketio.on("disconnect")
def disconnect(*_):
    with lock:
        room = detach(request.sid)
        if room:
            broadcast(room)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 10000))
    socketio.run(app, host="0.0.0.0", port=port, allow_unsafe_werkzeug=True)
