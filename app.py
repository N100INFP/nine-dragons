"""보드게임 모여라: 방 번호로 모여 즐기는 온라인 보드게임.

이 파일은 방, 자리, 재접속만 다루고 규칙은 games/에 있다.
진행 중인 방은 서버 메모리에 있으므로 반드시 프로세스 하나(-w 1)로 실행한다.
store.py가 사본을 맡아 두어 서버가 다시 켜져도 이어진다.
"""
import copy
import os
import random
import secrets
import threading
import time

from flask import Flask, render_template, request
from flask_socketio import SocketIO, emit

import avatars
import closet
import games
import records
import store
import talk
from games.base import Illegal

MAX_ROOMS = 200
BOT_NAMES = ["구름", "만두", "호두", "감자", "보리", "콩떡", "참깨", "누룽지"]
BOT_PACE = 1.0  # 테스트에서는 0으로 두어 NPC가 바로 움직이게 한다
IDLE_SECONDS = 2 * 60 * 60

app = Flask(__name__)
app.json.sort_keys = False  # 옷장의 등급과 자리를 적은 순서대로 보낸다
app.register_blueprint(records.api)
socketio = SocketIO(app, async_mode="threading", ping_interval=20, ping_timeout=20)

lock = threading.RLock()
rooms = {}  # 방 번호 -> Room
sessions = {}  # sid -> (방 번호, 사람의 열쇠)
devices = {}  # sid -> 기기 토큰. 로그아웃한 기기를 방에서 내보낼 때 쓴다


class Room:
    # 예전에 맡겨 둔 방에는 없어서 아래 다섯은 여기에 기본값을 둔다
    chosen_host = None  # 방장의 토큰. 방에서 나갔으면 host가 다음 사람을 찾는다
    guide = 1  # 설명 듣기. 0이면 끔. 방장이 다시 켤 때마다 커져서, 모두가 처음부터 다시 듣는다
    guides = 1  # 지금까지 켠 횟수
    talk = ()  # 최근 채팅과 감정표현 (talk.py)
    began = None  # 판을 시작한 시각

    def __init__(self, code, game_id):
        self.code = code
        # 아래의 "토큰"은 사람의 열쇠다: 계정이면 "acct:아이디", NPC면 "bot:..."
        self.members = {}  # 토큰 -> {"name", "sids", "wins": {게임: 횟수}, "bot": NPC의 단계 또는 None}
        self.seats = []  # 토큰. 판이 진행되는 동안(끝난 화면 포함) 순서와 길이가 바뀌지 않는다
        self.ready = set()  # 대기방에서 "준비"를, 끝난 판에서 "한 판 더"를 누른 토큰
        self.game = None  # None이면 대기방
        self.serial = 0  # 몇 번째 판인지
        self.moves = 0  # 판의 상태가 바뀐 횟수
        self.moved = 0  # 마지막으로 바뀐 시각
        self.bot_job = None  # NPC가 생각하고 있는 국면 (serial, moves)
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

    @property
    def host(self):
        """방장. 정한 사람이 나갔으면 먼저 앉은 사람이 이어받는다. 잠깐 끊긴 것으로는 바뀌지 않는다."""
        if self.chosen_host not in self.members:
            people = [t for t in [*self.seats, *self.members] if not self.is_bot(t)]
            self.chosen_host = people[0] if people else None
        return self.chosen_host

    def pid(self, token):
        """사람을 가리키는 공개 번호. 토큰에는 로그인 아이디가 들어 있어 내보내지 않는다."""
        return self.members[token].setdefault("pid", secrets.token_hex(4))

    def avatar(self, token):
        """사람은 고른 얼굴, NPC는 이름마다 정해진 얼굴. 예전에 맡겨 둔 방의 사람에게는 없을 수 있다."""
        m = self.members[token]
        key = m["name"] if self.is_bot(token) else token
        return avatars.modern(m.get("avatar") or avatars.default(key), key)

    def waiting_for(self):
        """시작하려면 더 준비해야 하는 사람들. 방장은 시작을 누르는 것이 준비다."""
        return [t for t in self.seats
                if not self.is_bot(t) and t != self.host and not (t in self.ready and self.online(t))]

    def choose(self, game_id):
        self.ready.clear()
        self.game_id = game_id
        self.options = {o["id"]: o["default"] for o in self.rules.options}
        self.trim()

    def trim(self):
        """정원과 NPC 지원 여부에 맞춰 자리를 줄인다. 사람보다 NPC를 먼저 뺀다."""
        if not self.rules.has_bots():
            self.seats = [t for t in self.seats if not self.is_bot(t)]
        while len(self.seats) > self.range[1]:
            bots = [t for t in self.seats if self.is_bot(t)]
            self.seats.remove(bots[-1] if bots else self.seats[-1])
        self.prune()

    def prune(self):
        for t in [t for t in self.members if self.is_bot(t) and t not in self.seats]:
            del self.members[t]

    def is_bot(self, token):
        return self.members[token]["bot"] is not None

    def new_bot(self, level):
        used = {m["name"] for m in self.members.values()}
        name = next((n for n in BOT_NAMES if n not in used), "NPC")
        token = "bot:" + secrets.token_hex(16)
        self.members[token] = {"name": name, "sids": set(), "wins": {}, "bot": level}
        return token

    @property
    def key(self):
        return self.serial, self.moves

    def set_option(self, id, value):
        for o in self.rules.options:
            if o["id"] != id:
                continue
            allowed = [True, False] if o["type"] == "bool" else [c["value"] for c in o["choices"]]
            # 1 == True가 통과하지 않도록 형도 비교한다
            if any(type(value) is type(a) and value == a for a in allowed):
                if self.options[id] != value:
                    self.ready.clear()  # 바뀐 규칙을 보고 다시 준비하게 한다
                self.options[id] = value
                self.trim()

    def seat_of(self, token):
        return self.seats.index(token) if token in self.seats else None

    def online(self, token):
        return self.is_bot(token) or bool(self.members[token]["sids"])

    def hand_over(self, old, new):
        """기기 토큰으로 들어와 있던 사람을 계정의 열쇠로 옮긴다. 계정으로만 놀기 전에 시작한 방에만 있다."""
        self.members = {new if t == old else t: m for t, m in self.members.items()}
        self.seats = [new if t == old else t for t in self.seats]
        self.ready = {new if t == old else t for t in self.ready}
        self.chosen_host = new if self.chosen_host == old else self.chosen_host
        self.talk = [{**m, "token": new} if m["token"] == old else m for m in self.talk]

    def humans_online(self):
        return any(m["sids"] for m in self.members.values())

    def sit(self, token):
        low, high = self.range
        if self.game is None and token not in self.seats and len(self.seats) == high:
            # 자리가 다 찼으면 NPC가 사람에게 자리를 내준다
            bots = [t for t in self.seats if self.is_bot(t)]
            if bots:
                self.seats[self.seats.index(bots[-1])] = token
                self.prune()
        if self.game is None and token not in self.seats and len(self.seats) < high:
            self.seats.append(token)

    def start(self):
        low, high = self.range
        if not low <= len(self.seats) <= high:
            return
        self.game = self.rules(len(self.seats), dict(self.options), random.Random(secrets.randbits(64)))
        self.serial += 1
        self.moves = 0
        self.moved = self.began = time.time()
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
        self.moves += 1
        self.moved = time.time()
        if trial.over:
            for s in trial.winners:
                wins = self.members[self.seats[s]]["wins"]
                wins[self.game_id] = wins.get(self.game_id, 0) + 1
            seats = [{"token": t, "name": self.members[t]["name"], "bot": self.members[t]["bot"]} for t in self.seats]
            records.finished(self.game_id, seats, trial.winners, self.rules.minutes, self.began and time.time() - self.began)

    def standings(self):
        """끝난 판의 순위표. 등수를 매길 수 없는 사람의 place는 None."""
        winners = self.game.winners
        try:
            marks = self.game.ranking()
        except Exception:  # 순위표 때문에 끝난 판이 안 보이면 안 된다
            app.logger.exception("순위표를 만들지 못함 (%s)", self.game_id)
            marks = None
        if not marks:
            rows = [{"seat": s, "place": 1 if s in winners else None, "note": ""} for s in range(len(self.seats))]
        else:
            keys = [k for k, _ in marks]
            rows = [{"seat": s, "place": 1 + sum(k > key for k in keys), "note": note} for s, (key, note) in enumerate(marks)]
        return sorted(rows, key=lambda r: r["place"] or 99)

    def view(self, token):
        seat = self.seat_of(token)
        lobby, host = self.phase == "lobby", self.host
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
                    "pid": self.pid(t),
                    "avatar": self.avatar(t),
                    "host": t == host,
                    "ready": t in self.ready or self.is_bot(t),
                    "bot": self.members[t]["bot"],
                    "rank": records.badges.get(t),
                }
                for t in self.seats
            ],
            "watchers": [
                m["name"]
                for t, m in self.members.items()
                if t not in self.seats and m["sids"]
            ],
            "host": None if host is None else {
                "me": token == host, "name": self.members[host]["name"], "online": self.online(host),
            },
            "can_start": lobby and self.range[0] <= len(self.seats) and not self.waiting_for(),
            "guide": self.guide,
            "standings": self.standings() if self.phase == "over" else [],
            "winners": self.game.winners if self.phase == "over" else [],
            "game": self.game and self.game.view(seat),
            "think": self.homework(token),
        }

    def bots_to_move(self):
        if self.phase != "playing":
            return []
        return [s for s in self.game.bot_waiting() if self.is_bot(self.seats[s])]

    def homework(self, token):
        """브라우저에서 생각하는 게임이면, 접속한 사람 가운데 한 명에게 NPC의 수를 부탁한다."""
        if self.phase != "playing" or not self.rules.bot_in_browser:
            return None
        if token != next((t for t, m in self.members.items() if m["sids"]), None):
            return None
        seats = self.bots_to_move()
        if not seats:
            return None
        return {
            "key": list(self.key), "delay": self.game.bot_delay() * BOT_PACE,
            "seats": [{"seat": s, "level": self.members[self.seats[s]]["bot"], "view": self.game.view(s)} for s in seats],
        }


def broadcast(room):
    room.touched = time.time()
    for token, member in room.members.items():
        if member["sids"]:
            view = room.view(token)
            for sid in member["sids"]:
                socketio.emit("state", view, to=sid)
    wake_bots(room)


def show_rank(room):
    """늦게 알아낸 계급을 대기방에 보인다. 판이 진행 중이면 다음에 바뀔 때 함께 간다."""
    with lock:
        if room.phase == "lobby":
            broadcast(room)


def wake_bots(room):
    """NPC 차례면 잠시 뒤에 움직이게 한다. 같은 국면에서는 한 번만 부른다."""
    if room.rules.bot_in_browser or room.bot_job == room.key or not room.humans_online() or not room.bots_to_move():
        return
    room.bot_job = room.key
    socketio.start_background_task(run_bot, room, room.key, room.game.bot_delay() * BOT_PACE)


def run_bot(room, key, delay):
    try:
        while delay is not None:
            time.sleep(delay)
            delay = bot_step(room, key)
    finally:
        with lock:
            if room.bot_job == key:
                room.bot_job = None


def bot_step(room, key):
    """NPC 하나를 움직인다. 더 기다렸다 다시 물어볼 일이 있으면 그 시간(초)을 돌려준다."""
    for attempt in range(3):
        with lock:
            if room.key != key or not room.humans_online():
                return None
            waited = time.time() - room.moved
            todo = [(s, room.members[room.seats[s]]["bot"], copy.deepcopy(room.game)) for s in room.bots_to_move()]
        try:
            again = []
            for seat, level, game in todo:  # 생각하는 동안에는 잠그지 않아 다른 방이 멈추지 않는다
                action = game.bot(seat, level if attempt == 0 else 1, random.Random(), waited)
                if isinstance(action, dict):
                    break
                if action is not None:
                    again.append(max(0.5, action))
            else:
                return min(again, default=None)
            with lock:
                if room.key == key and seat < len(room.seats) and room.is_bot(room.seats[seat]):
                    room.act(seat, action)
                    store.save(room.code, room)
                    broadcast(room)
            return None
        except Exception:
            app.logger.exception("NPC가 움직이지 못함 (%s)", room.game_id)
    with lock:
        for member in room.members.values():
            for sid in member["sids"]:
                socketio.emit("notice", "NPC가 움직이지 못했어요. 나가기를 눌러 대기방으로 갈 수 있어요.", to=sid)
    return None


def find_room(code):
    """메모리에 없으면 서버가 다시 켜지기 전에 맡겨 둔 방을 되살린다."""
    if code not in rooms:
        room = store.load(code)
        if room is None:
            return None
        try:
            for member in room.members.values():
                member["sids"] = set()
                if member["bot"] and member["name"] not in BOT_NAMES:
                    member["name"] = BOT_NAMES[0]  # 이제 쓰지 않는 이름으로 맡겨 둔 NPC
            room.bot_job = None
            for token in room.members:  # 그사이 바뀐 코드로도 그릴 수 있는지 본다
                room.view(token)
        except Exception:
            app.logger.exception("맡긴 방이 지금 코드와 맞지 않음 (%s)", code)
            return None
        rooms[code] = room
    return rooms[code]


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
    """code가 비어 있으면 game으로 새 방을 만든다. 모든 게임이 이 문으로만 들어오고, 로그인한 계정만 지나간다."""
    name, token = text(data, "name", 10), text(data, "token", 64)
    code, game_id = text(data, "code", 4), text(data, "game", 40)
    if not records.good_token(token):
        return
    key, avatar = token, None
    if records.URL:
        try:
            owner = records.who(token)
        except Exception:
            app.logger.exception("로그인을 확인하지 못함")
            emit("busy", "로그인을 확인하는 중이에요. 잠시만 기다려 주세요.")
            return
        if owner is None:
            emit("login")
            return
        key, name, avatar = owner
    with lock:
        # 로그인을 확인하는 동안 끊겼거나 로그아웃했을 수 있다
        if not socketio.server.manager.is_connected(request.sid, "/") or (records.URL and token not in records.owners):
            return
        sweep()
        if not code:
            if game_id not in games.GAMES:
                emit("refused", "아직 준비 중인 게임이에요.")
                return
            if len(rooms) >= MAX_ROOMS:
                emit("refused", "지금은 방을 더 만들 수 없어요. 잠시 뒤에 다시 해 주세요.")
                return
            while not code or find_room(code):
                code = str(secrets.randbelow(9000) + 1000)
            rooms[code] = Room(code, game_id)
        room = find_room(code)
        if room is None:
            emit("refused", "그 번호의 방이 없어요. 번호를 확인하거나 새 방을 만들어 주세요.")
            return
        old = detach(request.sid)
        if old and old is not room:
            broadcast(old)
        if key not in room.members and token in room.members:
            room.hand_over(token, key)
        member = room.members.get(key)
        new = member is None
        if new:
            member = room.members[key] = {"name": "", "sids": set(), "wins": {}, "bot": None}
        member["name"] = name or member["name"] or "이름 없음"
        member["avatar"] = avatar
        member["sids"].add(request.sid)
        sessions[request.sid] = (code, key)
        devices[request.sid] = token
        if new:
            room.host  # 처음 들어온 사람이 방장이 된다
            room.sit(key)
            store.save(code, room)
        emit("talks", [talk.shown(room, m, key) for m in room.talk])
        broadcast(room)
        records.arrived(key, lambda: show_rank(room))


def logged_out(token):
    """로그아웃한 기기의 다른 창을 방에서 내보낸다."""
    with lock:
        for sid in [s for s, t in devices.items() if t == token]:
            del devices[sid]
            room = detach(sid)
            socketio.emit("login", to=sid)
            if room:
                broadcast(room)


def changed(key, nick, avatar):
    """들어가 있는 방에도 새 닉네임과 아바타를 바로 보인다."""
    with lock:
        for code, room in rooms.items():
            if key in room.members:
                room.members[key].update(name=nick, avatar=avatar)
                store.save(code, room)
                broadcast(room)


def tell(key, event, data):
    """이 계정으로 열어 둔 모든 화면에 보낸다."""
    with lock:
        for sid in [s for s, (_, k) in sessions.items() if k == key]:
            socketio.emit(event, data, to=sid)


def rewarded(key, boxes, welcome):
    tell(key, "boxes", {"boxes": boxes, "welcome": welcome})


def beside(key, pid):
    """key와 같은 대기방에 접속해 있는 pid의 (열쇠, 닉네임)."""
    with lock:
        for room in rooms.values():
            if room.phase == "lobby" and key in room.members and room.online(key):
                for t, m in room.members.items():
                    if t != key and t.startswith("acct:") and room.online(t) and room.pid(t) == pid:
                        return t, m["name"]


def legend(key, text):
    """여는 연출이 끝날 즈음에 방 채팅으로 알린다."""

    def say():
        with lock:
            for code, room in rooms.items():
                if key in room.members and room.online(key):
                    speak(room, talk.add(room, key, {"text": text}))
                    store.save(code, room)

    timer = threading.Timer(3.5, say)
    timer.daemon = True
    timer.start()


records.left, records.changed, records.rewarded = logged_out, changed, rewarded
closet.beside, closet.tell, closet.legend = beside, tell, legend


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
                store.save(code, room)
                broadcast(room)
                return None

        return handler

    return register


def need(condition, message="지금은 할 수 없어요."):
    if not condition:
        raise Illegal(message)


def need_host(room, token):
    need(token == room.host, "방장만 할 수 있어요.")


@in_room("act")
def act(room, token, seat, action):
    need(room.phase == "playing" and seat is not None and isinstance(action, dict))
    room.act(seat, action)


@in_room("choose")
def choose(room, token, seat, game_id):
    need_host(room, token)
    need(room.phase == "lobby" and isinstance(game_id, str) and game_id in games.GAMES)
    room.choose(game_id)


@in_room("option")
def option(room, token, seat, id, value):
    need_host(room, token)
    need(room.phase == "lobby")
    room.set_option(id, value)


@in_room("guide")
def guide(room, token, seat, on):
    """설명 듣기를 모두에게 한꺼번에 켜고 끈다. 각자 그만 듣는 것은 기기에서 한다."""
    need_host(room, token)
    need(room.phase == "lobby" and type(on) is bool)
    if on and not room.guide:
        room.guides += 1
    room.guide = room.guides if on else 0


@in_room("ready")
def ready(room, token, seat, on):
    need(room.phase == "lobby" and seat is not None and type(on) is bool)
    (room.ready.add if on else room.ready.discard)(token)


@in_room("start")
def start(room, token, seat):
    need_host(room, token)
    need(room.phase == "lobby")
    late = [room.members[t]["name"] for t in room.waiting_for()]
    need(not late, f"{', '.join(late)}님이 아직 준비하지 않았어요.")
    need(room.range[0] <= len(room.seats), "사람이 더 있어야 시작할 수 있어요.")
    room.start()


@in_room("host")
def hand_host(room, token, seat, pid=None):
    """방장이 pid에게 넘기거나, 방장의 연결이 끊겼을 때 누른 사람이 이어받는다."""
    if pid is None:
        need(room.host is None or not room.online(room.host), "방장이 접속해 있어요.")
        room.chosen_host = token
        return
    need_host(room, token)
    found = next((t for t in room.members if not room.is_bot(t) and room.pid(t) == pid and room.online(t)), None)
    need(found, "지금은 넘길 수 없는 사람이에요.")
    room.ready.discard(found)
    room.chosen_host = found


@in_room("again")
def again(room, token, seat):
    need(room.phase == "over" and seat is not None)
    room.ready.add(token)
    if room.ready >= {t for t in room.seats if not room.is_bot(t)}:
        room.start()


@in_room("lobby")
def lobby(room, token, seat):
    """판을 접고 모두 대기방으로 간다. 결과를 보는 사람이 끌려가지 않게 방장만 한다."""
    need_host(room, token)
    need(room.game)
    room.to_lobby()


@in_room("sit")
def sit(room, token, seat):
    room.sit(token)


@in_room("stand")
def stand(room, token, seat):
    need(room.phase == "lobby" and seat is not None)
    room.seats.remove(token)
    room.ready.discard(token)


@in_room("vacate")
def vacate(room, token, seat, target):
    """연결이 끊긴 사람의 자리를 비운다. 하던 판은 끝난다."""
    need_host(room, token)
    need(type(target) is int and 0 <= target < len(room.seats))
    need(not room.online(room.seats[target]), "다시 접속했어요.")
    if room.game:
        room.to_lobby()
    room.ready.discard(room.seats.pop(target))


@in_room("takeover")
def takeover(room, token, seat, target):
    """관전자가 연결이 끊긴 사람이나 NPC를 대신해 이어서 한다."""
    need(seat is None and type(target) is int and 0 <= target < len(room.seats))
    need(room.is_bot(room.seats[target]) or not room.online(room.seats[target]), "다시 접속했어요.")
    room.ready.discard(room.seats[target])
    room.seats[target] = token
    room.prune()


def a_level(level):
    need(type(level) is int and 1 <= level <= 5)
    return level


def a_bot(room, target):
    need(type(target) is int and 0 <= target < len(room.seats) and room.is_bot(room.seats[target]))
    return room.seats[target]


@in_room("bot_add")
def bot_add(room, token, seat, level):
    need_host(room, token)
    need(room.phase == "lobby" and room.rules.has_bots() and len(room.seats) < room.range[1])
    room.seats.append(room.new_bot(a_level(level)))


@in_room("bot_level")
def bot_level(room, token, seat, target, level):
    need_host(room, token)
    need(room.phase == "lobby")
    room.members[a_bot(room, target)]["bot"] = a_level(level)


@in_room("bot_remove")
def bot_remove(room, token, seat, target):
    need_host(room, token)
    need(room.phase == "lobby")
    room.seats.remove(a_bot(room, target))
    room.prune()


@in_room("bot_takeover")
def bot_takeover(room, token, seat, target, level):
    """연결이 끊긴 사람의 자리를 NPC가 이어서 한다."""
    need(room.game and room.rules.has_bots() and type(target) is int and 0 <= target < len(room.seats))
    need(not room.online(room.seats[target]), "다시 접속했어요.")
    room.ready.discard(room.seats[target])
    room.seats[target] = room.new_bot(a_level(level))
    if room.phase == "over" and room.ready >= {t for t in room.seats if not room.is_bot(t)}:
        room.start()


@in_room("bot_act")
def bot_act(room, token, seat, key, bot_seat, action):
    """사람의 브라우저가 대신 골라 준 NPC의 수. 이미 지나간 국면이면 조용히 버린다."""
    need(room.rules.bot_in_browser and isinstance(action, dict))
    if key == list(room.key) and bot_seat in room.bots_to_move():
        room.act(bot_seat, action)


@in_room("leave")
def leave(room, token, seat):
    """판이 있을 때 나가면 자리는 남아서, 같은 번호로 들어와 이어 할 수 있다."""
    member = room.members[token]
    sessions.pop(request.sid, None)
    devices.pop(request.sid, None)
    member["sids"].discard(request.sid)
    if member["sids"]:  # 같은 계정으로 다른 기기에서도 보고 있다
        return
    if room.game is None or seat is None:
        if seat is not None:
            room.seats.remove(token)
        room.ready.discard(token)
        del room.members[token]


@socketio.on("talk")
def on_talk(data):
    """채팅과 감정표현. 판은 그대로이므로 broadcast하지 않고 말만 전한다."""
    with lock:
        code, token = sessions.get(request.sid, (None, None))
        room = rooms.get(code)
        if room is None or token not in room.members:
            return "방에 들어와 있지 않아요."
        try:
            message = talk.say(room, token, data)
        except Illegal as e:
            return str(e)
        room.touched = time.time()
        if "text" in message:  # 감정표현은 다음에 맡길 때 함께 간다
            store.save(code, room)
        speak(room, message)
        return None


def speak(room, message):
    for t, member in room.members.items():
        for sid in member["sids"]:
            socketio.emit("talk", talk.shown(room, message, t), to=sid)


@socketio.on("disconnect")
def disconnect(*_):
    with lock:
        devices.pop(request.sid, None)
        room = detach(request.sid)
        if room:
            broadcast(room)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 10000))
    socketio.run(app, host="0.0.0.0", port=port, allow_unsafe_werkzeug=True)
