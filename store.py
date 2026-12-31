"""방을 서버 밖(Render Key Value)에 잠시 맡겨, 배포하거나 서버가 잠들어도 판이 이어지게 한다.

REDIS_URL이 없거나 연결이 안 되면 아무것도 하지 않는다. 그때 방은 메모리에만 있다.
"""
import logging
import os
import pickle

KEEP_SECONDS = 24 * 60 * 60
db = None

if os.environ.get("REDIS_URL"):
    import redis

    db = redis.Redis.from_url(os.environ["REDIS_URL"], socket_timeout=1, socket_connect_timeout=1)
    try:
        db.ping()
        print("방 저장소에 연결됨", flush=True)
    except Exception:
        logging.exception("방 저장소에 연결하지 못함")


def save(code, room):
    if db is None:
        return
    try:
        db.set(f"room:{code}", pickle.dumps(room), ex=KEEP_SECONDS)
    except Exception:
        logging.exception("방을 맡기지 못함")


def load(code):
    """맡겨 둔 방. 없거나, 그사이 게임 코드가 바뀌어 되살릴 수 없으면 None."""
    if db is None:
        return None
    try:
        data = db.get(f"room:{code}")
        return pickle.loads(data) if data else None
    except Exception:
        logging.exception("맡긴 방을 되살리지 못함")
        return None
