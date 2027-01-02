"""12지신 아바타의 코드. 그림은 static/avatar.js가 같은 이름으로 그린다.

고르는 것은 "동물.성별.털색.성격.머리모양"(예: "tiger.f.red.fiery.2")이고 계정에 그대로 저장한다.
화면에는 입은 옷을 뒤에 붙여 보낸다: "tiger.f.red.fiery.2.hat=cap:pink1.suit=hanbok"
"""
import hashlib

ANIMALS = ["rat", "ox", "tiger", "rabbit", "dragon", "snake", "horse", "sheep", "monkey", "rooster", "dog", "pig"]
GENDERS = ["m", "f"]
FURS = ["red", "green", "black", "yellow", "white"]
MOODS = ["easy", "fiery", "prickly", "prim", "kind", "perky", "showy", "shy"]  # 느긋이 열혈이 까칠이 새침이 다정이 발랄이 허세왕 수줍이
HAIRS = ["1", "2", "3", "4"]
PARTS = (ANIMALS, GENDERS, FURS, MOODS, HAIRS)

# NPC는 이름에 어울리는 얼굴과 성격으로, 서로 잘 구별되게 둔다 (app.py의 BOT_NAMES)
BOTS = {
    "구름": "sheep.f.white.easy.1", "만두": "pig.m.red.kind.2", "호두": "monkey.m.yellow.showy.3", "감자": "dog.m.yellow.shy.1",
    "보리": "ox.f.green.prim.2", "콩떡": "rat.f.black.perky.3", "참깨": "horse.m.black.prickly.4", "누룽지": "tiger.m.yellow.fiery.1",
}


def valid(code):
    parts = code.split(".")
    return len(parts) == len(PARTS) and all(p in known for p, known in zip(parts, PARTS))


def default(key):
    """아직 고르지 않은 사람과 NPC의 얼굴. 같은 열쇠는 언제나 같은 얼굴이 된다."""
    if key in BOTS:
        return BOTS[key]
    d = hashlib.sha256(key.encode()).digest()
    return ".".join(known[n % len(known)] for known, n in zip(PARTS, d))


def modern(code, key):
    """2027-01-02까지의 코드("tiger.f.pink2.green1")에서 동물, 성별, 털색을 이어받는다. 분홍은 적색이 되었다."""
    parts = code.split(".")
    if len(parts) != 4:
        return code
    fur = parts[2][:-1].replace("pink", "red")
    return ".".join([parts[0], parts[1], fur, *default(key).split(".")[3:]])


def dressed(code, outfit):
    """입은 옷({자리: [옷, 염색]})을 뒤에 붙인다."""
    return ".".join([code, *(f"{slot}={item}" + (f":{dye}" if dye else "") for slot, (item, dye) in sorted(outfit.items()))])
