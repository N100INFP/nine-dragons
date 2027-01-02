"""방 안의 채팅과 감정표현. 판의 상태와 따로 오가서, 게임 화면을 다시 그리거나 NPC를 깨우지 않는다."""
import time

from games.base import Illegal

# 그림과 움직임은 static/talk.js에 같은 이름으로 있다
EMOTES = {"laugh", "great", "love", "cool", "cry", "angry", "shock", "think", "sorry", "tease", "clap", "sleepy"}
TEXT_LIMIT = 100
KEEP = 60  # 방마다 남겨 두는 말의 수
BURST, WINDOW = 6, 5  # 한 사람이 WINDOW초 동안 보낼 수 있는 수


def say(room, token, data):
    """새 말을 방에 남기고 돌려준다. data는 {"emote": 이름} 또는 {"text": 글}."""
    data = data if isinstance(data, dict) else {}
    emote, text = data.get("emote"), data.get("text")
    if isinstance(emote, str) and emote in EMOTES:
        body = {"emote": emote}
    elif isinstance(text, str) and text.strip():
        body = {"text": " ".join(text.split())[:TEXT_LIMIT]}
    else:
        raise Illegal("보낼 말을 적어 주세요.")
    now = time.time()
    talk = list(room.talk)
    if sum(m["token"] == token and now - m["id"] / 1000 < WINDOW for m in talk) >= BURST:
        raise Illegal("조금만 천천히 보내 주세요.")
    return add(room, token, body)


def add(room, token, body):
    now, talk = time.time(), list(room.talk)
    # id는 보낸 시각(밀리초)이면서, 늘 앞의 말보다 크다
    id = max(int(now * 1000), talk[-1]["id"] + 1 if talk else 0)
    message = {"id": id, "token": token, "name": room.members[token]["name"], **body}
    room.talk = [*talk, message][-KEEP:]
    return message


def shown(room, message, token):
    """token인 사람에게 보낼 모양. 남의 토큰은 내보내지 않는다. pid로 대기방의 어느 자리인지 안다."""
    return {
        **{k: v for k, v in message.items() if k != "token"},
        "mine": message["token"] == token,
        **({"pid": room.pid(message["token"]), "avatar": room.avatar(message["token"])}
           if message["token"] in room.members else {"pid": None, "avatar": None}),
    }
