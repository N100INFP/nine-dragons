"""12지신 아바타의 코드: "동물.성별.털색.옷색" (예: "tiger.f.yellow2.green1"). 그림은 static/avatar.js가 같은 이름으로 그린다."""
import hashlib

ANIMALS = ["rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "sheep", "monkey", "rooster", "dog", "pig"]
GENDERS = ["m", "f"]
COLORS = [f"{family}{shade}" for family in ("pink", "black", "green", "yellow", "white") for shade in (1, 2, 3)]

# NPC는 이름에 어울리는 얼굴로, 서로 잘 구별되게 둔다 (app.py의 BOT_NAMES)
BOTS = {
    "구름": "sheep.f.white1.pink2", "만두": "pig.m.pink1.green2", "호두": "monkey.m.yellow3.white2", "감자": "dog.m.yellow2.black2",
    "보리": "ox.f.yellow1.green3", "콩떡": "rat.f.black1.yellow1", "참깨": "horse.m.black2.pink3", "누룽지": "tiger.m.yellow3.yellow1",
}


def valid(code):
    parts = code.split(".")
    return len(parts) == 4 and all(p in known for p, known in zip(parts, (ANIMALS, GENDERS, COLORS, COLORS)))


def default(key):
    """아직 고르지 않은 사람과 NPC의 얼굴. 같은 열쇠는 언제나 같은 얼굴이 된다."""
    if key in BOTS:
        return BOTS[key]
    d = hashlib.sha256(key.encode()).digest()
    cloth = [c for c in COLORS if c[:-1] != COLORS[d[2] % 15][:-1]]  # 털과 옷이 같은 계열이면 밋밋하다
    return ".".join([ANIMALS[d[0] % 12], GENDERS[d[1] % 2], COLORS[d[2] % 15], cloth[d[3] % 12]])
