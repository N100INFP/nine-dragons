"""아이디와 전적: 끝난 판을 밖의 Postgres(DATABASE_URL)에 오래 남긴다.

DATABASE_URL이 없으면 아무것도 하지 않고, 화면에도 전적이 나오지 않는다.
기기는 app.py의 기기 토큰으로 알아본다. 로그인은 그 토큰을 아이디에 잇는 일이다.
데이터베이스는 느리거나 잠들어 있을 수 있으므로, 방을 잠근 동안에는 절대 부르지 않는다.
"""
import hashlib
import hmac
import json
import logging
import os
import secrets
import threading
import time
import unicodedata
import uuid

from flask import Blueprint, jsonify, request

URL = os.environ.get("DATABASE_URL")
MAX_ACCOUNTS = 200
RETRIES = [0, 5, 20, 60, 180]  # 끝난 판을 적지 못했을 때 다시 해 보기 전에 기다리는 시간(초)

# 계급: (필요한 점수, 이름). 점수는 쌓이기만 하고 줄지 않는다.
RANKS = [(0, "나그네"), (20, "졸"), (60, "상"), (120, "마"), (220, "포"), (400, "차"), (700, "장군"), (1200, "임금")]

SCHEMA = """
CREATE TABLE IF NOT EXISTS accounts (
    id text PRIMARY KEY, name text NOT NULL, secret text NOT NULL, created timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS devices (
    token text PRIMARY KEY, account text NOT NULL REFERENCES accounts(id));
CREATE TABLE IF NOT EXISTS plays (
    play text, account text REFERENCES accounts(id), game text NOT NULL, ended timestamptz NOT NULL DEFAULT now(),
    result text NOT NULL, people int NOT NULL, bots int NOT NULL, points int NOT NULL, others text NOT NULL,
    PRIMARY KEY (play, account));
CREATE INDEX IF NOT EXISTS plays_account ON plays (account, ended DESC);
"""

api = Blueprint("records", __name__, url_prefix="/records")
ready = False
badges = {}  # 기기 토큰 -> 계급 이름. 대기실에서 이름 옆에 보인다
fails = {}  # 아이디 -> (연속으로 틀린 횟수, 다시 해 볼 수 있는 시각)


class Refused(Exception):
    """할 수 없는 일. 메시지는 화면에 그대로 보인다."""


def connect():
    """쓸 때만 잇고 바로 끊는다. 그래야 무료 데이터베이스가 쉴 수 있다."""
    global ready
    import psycopg

    db = psycopg.connect(URL, connect_timeout=15, prepare_threshold=None)
    if not ready:
        try:
            with db.transaction():
                db.execute("SELECT pg_advisory_xact_lock(7261)")
                db.execute(SCHEMA)
        except Exception:
            db.close()
            raise
        ready = True
    return db


# ── 계산 ─────────────────────────────────────────────


def rank_of(points):
    return [name for need, name in RANKS if points >= need][-1]


def next_rank(points):
    return next(({"name": name, "need": need - points} for need, name in RANKS if need > points), None)


def results(seats, winners):
    """끝난 판을 자리마다의 결과로 바꾼다. seats는 {"token", "name", "bot"}의 목록.

    끝까지 하면 2점. 이기면 이긴 상대마다 사람은 5점, NPC는 그 단계만큼(1~5점) 더한다.
    """
    rows = []
    for i, me in enumerate(seats):
        if me["bot"] is not None:
            continue
        others = [s for j, s in enumerate(seats) if j != i]
        beaten = [s for j, s in enumerate(seats) if j not in winners] if i in winners else []
        rows.append({
            "token": me["token"],
            "result": "win" if i in winners else "lose" if winners or not others else "draw",
            "people": sum(s["bot"] is None for s in others),
            "bots": sum(s["bot"] is not None for s in others),
            "points": 2 + sum(5 if s["bot"] is None else s["bot"] for s in beaten),
            "others": [s["name"] + ("" if s["bot"] is None else f" (NPC {s['bot']}단계)") for s in others],
        })
    return rows


# ── 방에서 부르는 것 ─────────────────────────────────


def finished(game_id, seats, winners):
    """끝난 판을 뒤에서 적는다."""
    if URL:
        job = (str(uuid.uuid4()), game_id, results(seats, winners))
        threading.Thread(target=write, args=job, daemon=True).start()


def write(play, game_id, rows):
    for pause in RETRIES:
        time.sleep(pause)
        try:
            with connect() as db:
                owners = {r["token"]: account_of(db, r["token"]) for r in rows}
                names = [o[0] for o in owners.values() if o]
                for r in rows:
                    owner = owners[r["token"]]
                    # 한 아이디로 두 자리에 앉은 판은 혼자 점수를 쌓는 길이 되므로 적지 않는다
                    if owner is None or names.count(owner[0]) > 1:
                        continue
                    db.execute(
                        "INSERT INTO plays (play, account, game, result, people, bots, points, others)"
                        " VALUES (%s, %s, %s, %s, %s, %s, %s, %s) ON CONFLICT DO NOTHING",
                        (play, owner[0], game_id, r["result"], r["people"], r["bots"], r["points"],
                         json.dumps(r["others"], ensure_ascii=False)),
                    )
            break
        except Exception:
            logging.exception("전적을 적지 못함")
    else:
        return
    for r in rows:
        look_up(r["token"])


def look_up(token, changed=None):
    """이 기기의 계급을 알아 둔다. 바뀌었으면 changed()를 부른다."""
    try:
        with connect() as db:
            owner = account_of(db, token)
            badge = owner and rank_of(points_of(db, owner[0]))
    except Exception:
        logging.exception("계급을 알아내지 못함")
        return
    if badges.get(token) != badge:
        badges[token] = badge
        if changed:
            changed()


def arrived(token, changed):
    if URL:
        threading.Thread(target=look_up, args=(token, changed), daemon=True).start()


# ── 데이터베이스 ─────────────────────────────────────


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def account_of(db, token):
    return db.execute(
        "SELECT a.id, a.name FROM devices d JOIN accounts a ON a.id = d.account WHERE d.token = %s", (digest(token),)
    ).fetchone()


def points_of(db, account):
    return db.execute("SELECT coalesce(sum(points), 0)::int FROM plays WHERE account = %s", (account,)).fetchone()[0]


def lock_up(password):
    salt = secrets.token_hex(16)
    return f"{salt}:{stretch(password, salt)}"


def stretch(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), 60_000).hex()


def fits(password, secret):
    salt, value = secret.split(":")
    return hmac.compare_digest(stretch(password, salt), value)


def link(db, token, account):
    db.execute(
        "INSERT INTO devices (token, account) VALUES (%s, %s) ON CONFLICT (token) DO UPDATE SET account = excluded.account",
        (digest(token), account),
    )


TALLY = """
    count(p.play) FILTER (WHERE people + bots > 0)::int,
    count(p.play) FILTER (WHERE people + bots > 0 AND result = 'win')::int,
    count(p.play) FILTER (WHERE people > 0)::int,
    count(p.play) FILTER (WHERE people > 0 AND result = 'win')::int,
    count(p.play) FILTER (WHERE result = 'draw')::int,
    count(p.play) FILTER (WHERE people + bots = 0)::int,
    coalesce(sum(points), 0)::int
"""


def tally(row):
    games, wins, human_games, human_wins, draws, solo, points = row
    return {
        "games": games, "wins": wins, "people": {"games": human_games, "wins": human_wins},
        "bots": {"games": games - human_games, "wins": wins - human_wins}, "draws": draws, "solo": solo, "points": points,
    }


def board(db):
    rows = db.execute(
        f"SELECT a.name, {TALLY} FROM accounts a LEFT JOIN plays p ON p.account = a.id"
        " GROUP BY a.id, a.name, a.created ORDER BY 8 DESC, a.created"
    ).fetchall()
    return [{"name": r[0], **tally(r[1:]), "rank": rank_of(r[7])} for r in rows]


def detail(db, account, name):
    total = tally(db.execute(f"SELECT {TALLY} FROM plays p WHERE account = %s", (account,)).fetchone())
    by_game = db.execute(
        f"SELECT game, {TALLY} FROM plays p WHERE account = %s GROUP BY game ORDER BY count(*) DESC, game", (account,)
    ).fetchall()
    recent = db.execute(
        "SELECT game, result, points, others, people + bots, extract(epoch FROM ended)::float FROM plays"
        " WHERE account = %s ORDER BY ended DESC LIMIT 15", (account,)
    ).fetchall()
    return {
        "name": name, **total, "rank": rank_of(total["points"]), "next": next_rank(total["points"]),
        "by_game": [{"game": r[0], **tally(r[1:])} for r in by_game],
        "recent": [
            {"game": g, "result": "solo" if n == 0 else result, "points": p, "others": json.loads(o), "ended": t}
            for g, result, p, o, n, t in recent
        ],
    }


# ── 화면에서 부르는 것 ───────────────────────────────


def clean(data):
    """아이디를 (비교용, 보이는 이름)으로 다듬는다."""
    name = unicodedata.normalize("NFC", data["name"]).strip()
    if not 1 <= len(name) <= 10 or not name.isprintable():
        raise Refused("아이디는 1~10자로 적어 주세요.")
    return name.casefold(), name


def good_password(data):
    if not 4 <= len(data["password"]) <= 64:
        raise Refused("비밀번호는 4자 이상으로 적어 주세요.")
    return data["password"]


def route(path):
    """기기 토큰을 확인하고 handler(db, data)의 결과를 JSON으로 답한다."""

    def register(handler):
        def wrapped():
            sent = request.get_json(silent=True)
            sent = sent if isinstance(sent, dict) else {}
            data = {k: sent[k] if isinstance(sent.get(k), str) else "" for k in ("token", "name", "password")}
            if not URL:
                return jsonify(off=True)
            if not 16 <= len(data["token"]) <= 64:
                return jsonify(error="새로고침한 뒤 다시 해 주세요."), 400
            try:
                with connect() as db:
                    return jsonify(handler(db, data))
            except Refused as e:
                return jsonify(error=str(e)), 400
            except Exception:
                logging.exception("전적 요청 실패 (%s)", path)
                return jsonify(error="전적 저장소에 닿지 않았어요. 잠시 뒤에 다시 해 주세요."), 503

        api.add_url_rule(path, path.strip("/"), wrapped, methods=["POST"])
        return handler

    return register


def must_login(db, data):
    owner = account_of(db, data["token"])
    if owner is None:
        raise Refused("먼저 로그인해 주세요.")
    return owner


@route("/me")
def me(db, data):
    owner = account_of(db, data["token"])
    return {"me": owner and detail(db, *owner)}


@route("/join")
def join(db, data):
    id, name = clean(data)
    secret = lock_up(good_password(data))
    if db.execute("SELECT count(*) FROM accounts").fetchone()[0] >= MAX_ACCOUNTS:
        raise Refused("아이디를 더 만들 수 없어요.")
    made = db.execute(
        "INSERT INTO accounts (id, name, secret) VALUES (%s, %s, %s) ON CONFLICT DO NOTHING RETURNING id", (id, name, secret)
    ).fetchone()
    if made is None:
        raise Refused("이미 있는 아이디예요. 내 아이디라면 로그인을 눌러 주세요.")
    link(db, data["token"], id)
    badges[data["token"]] = rank_of(0)
    return me(db, data)


@route("/login")
def login(db, data):
    id, _ = clean(data)
    count, until = fails.get(id, (0, 0))
    if time.time() < until:
        raise Refused("여러 번 틀렸어요. 1분 뒤에 다시 해 주세요.")
    row = db.execute("SELECT secret FROM accounts WHERE id = %s", (id,)).fetchone()
    if row is None:
        raise Refused("없는 아이디예요. 처음이라면 아이디 만들기를 눌러 주세요.")
    if not fits(data["password"], row[0]):
        fails[id] = (count + 1, time.time() + 60 if count >= 4 else 0)
        raise Refused("비밀번호가 맞지 않아요.")
    fails.pop(id, None)
    link(db, data["token"], id)
    badges[data["token"]] = rank_of(points_of(db, id))
    return me(db, data)


@route("/logout")
def logout(db, data):
    db.execute("DELETE FROM devices WHERE token = %s", (digest(data["token"]),))
    badges.pop(data["token"], None)
    return {"me": None}


@route("/password")
def password(db, data):
    owner = must_login(db, data)
    db.execute("UPDATE accounts SET secret = %s WHERE id = %s", (lock_up(good_password(data)), owner[0]))
    return {"done": True}


@route("/board")
def everyone(db, data):
    must_login(db, data)
    return {"board": board(db)}


@route("/of")
def of(db, data):
    must_login(db, data)
    row = db.execute("SELECT id, name FROM accounts WHERE id = %s", (clean(data)[0],)).fetchone()
    if row is None:
        raise Refused("없는 아이디예요.")
    return {"player": detail(db, *row)}
