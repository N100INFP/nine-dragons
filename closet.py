"""옷장의 요청: 상자 열기, 교환, 입기, 대기방에서 선물하고 거래하기. 규칙은 wardrobe.py, 화면은 static/closet.js.

거래는 상대가 받아들일 때까지 메모리에만 있다. 서버가 다시 켜지면 사라지지만 물건은 그대로다.
"""
import json
import secrets
import time

import records
import wardrobe as w
from records import Refused, key_of, must_login, route

OFFER_SECONDS = 10 * 60
offers = {}  # 번호 -> {"from", "to": 아이디, "names": [닉네임 둘], "give", "want", "until"}
# app.py가 채운다
beside = lambda key, pid: None  # 같은 대기방에 있는 pid의 (계정 열쇠, 닉네임). 아니면 None
tell = lambda key, event, data: None  # 이 계정의 모든 화면에 보낸다
legend = lambda key, text: None  # 들어가 있는 방의 채팅에 한 줄 남긴다


def waiting(account):
    """이 사람이 걸었거나 받은 거래."""
    now = time.time()
    for id in [id for id, o in list(offers.items()) if o["until"] < now]:
        offers.pop(id, None)
    return [{"id": id, "mine": o["from"] == account, "name": o["names"][o["from"] == account], "give": o["give"], "want": o["want"]}
            for id, o in list(offers.items()) if account in (o["from"], o["to"])]


def mine(db, account):
    return {"closet": {**w.state(db, account), "offers": waiting(account)}}


def neighbor(owner, data):
    found = beside(key_of(owner[0]), data["pid"])
    if not found:
        raise Refused("같은 대기방에 있는 사람과만 할 수 있어요.")
    return found[0][5:], found[1]


def bundle_of(data, name):
    try:
        return w.bundle(json.loads(data[name] or "{}"))
    except ValueError:
        raise Refused("주고받을 수 없는 것이 들어 있어요.")


@route("/closet")
def closet(db, data):
    return mine(db, must_login(db, data)[0])


@route("/catalog")
def catalog(db, data):
    return {"items": w.ITEMS, "rarities": w.RARITIES, "slots": w.SLOTS}


@route("/open")
def open_box(db, data):
    id = must_login(db, data)[0]
    got = w.open_box(db, id)
    db.commit()
    if w.ITEMS[got["item"]]["rarity"] == "legend":
        legend(key_of(id), f"🎁 전설 의상을 얻었어요: {w.ITEMS[got['item']]['name']}")
    return {"got": got, **mine(db, id)}


@route("/exchange")
def exchange(db, data):
    id = must_login(db, data)[0]
    w.exchange(db, id, data["item"])
    return mine(db, id)


@route("/wear")
def wear(db, data):
    id = must_login(db, data)[0]
    try:
        outfit = json.loads(data["outfit"])
    except ValueError:
        raise Refused("입을 수 없는 옷이에요.")
    w.wear(db, id, outfit)
    records.spread(db, id)
    return {**records.me(db, data), **mine(db, id)}


@route("/shelf")
def shelf(db, data):
    """거래할 때 상대가 가진 것을 본다."""
    id, name = neighbor(must_login(db, data), data)
    s = w.state(db, id)
    return {"shelf": {"name": name, "clothes": s["clothes"], "boxes": s["boxes"]}}


@route("/gift")
def gift(db, data):
    me = must_login(db, data)
    to, name = neighbor(me, data)
    give = bundle_of(data, "give")
    w.deal(db, me[0], to, give)
    after(db, me[0], to)
    tell(key_of(to), "gift", {"name": me[2], "got": give})
    return {"to": name, **mine(db, me[0])}


@route("/offer")
def offer(db, data):
    me = must_login(db, data)
    to, name = neighbor(me, data)
    give, want = bundle_of(data, "give"), bundle_of(data, "want")
    if w.is_empty(give) or w.is_empty(want):
        raise Refused("줄 것과 받을 것을 모두 골라 주세요.")
    w.deal(db, me[0], to, give, want)  # 되는 거래인지만 보고 되돌린다
    db.rollback()
    for id in [id for id, o in list(offers.items()) if o["from"] == me[0]]:
        old = offers.pop(id, None)  # 한 사람이 하나씩만 건다
        if old and old["to"] != to:
            tell(key_of(old["to"]), "offers", None)
    offers[secrets.token_hex(6)] = {"from": me[0], "to": to, "names": [me[2], name], "give": give, "want": want, "until": time.time() + OFFER_SECONDS}
    tell(key_of(to), "offers", {"name": me[2], "state": "new"})
    return {"to": name, **mine(db, me[0])}


@route("/answer")
def answer(db, data):
    """받은 쪽은 받아들이거나 거절하고, 건 쪽은 거둔다."""
    me = must_login(db, data)
    o = offers.get(data["id"])
    if o is None or me[0] not in (o["from"], o["to"]) or o["until"] < time.time():
        raise Refused("이미 끝난 거래예요.")
    yes = data["yes"] == "yes" and me[0] == o["to"]
    if offers.pop(data["id"], None) is None:  # 두 번 눌러도 한 번만
        raise Refused("이미 끝난 거래예요.")
    other = o["from"] if me[0] == o["to"] else o["to"]
    if yes:
        try:
            w.deal(db, o["from"], o["to"], o["give"], o["want"])
        except Refused:
            tell(key_of(other), "offers", {"name": me[2], "state": "failed"})
            raise
        after(db, o["from"], o["to"])
    tell(key_of(other), "offers", {"name": me[2], "state": "done" if yes else "off"})
    return {"done": yes, **mine(db, me[0])}


def after(db, *accounts):
    """입고 있던 옷을 내주었을 수 있으니 두 사람의 모습을 다시 알린다."""
    db.commit()
    for id in accounts:
        records.spread(db, id)
