"""어울숲의 카드. 동물, 무늬, 점수, 정령, 샘터, 속삭임은 모두 이 게임을 위해 새로 만들었다.

무늬는 "동물 자리의 풍경|방향:풍경|..." 꼴. 방향은 60도씩 도는 숫자를 이어 적은 길이다.
"""
EFFORT = {"W": 1, "F": 1, "H": 2, "R1": 1, "R2": 2, "R3": 3, "L1": 1, "L2": 2, "L3": 3}


def parse(text):
    first, *rest = text.split("|")
    return (("", first), *(tuple(part.split(":")) for part in rest))


def worth(pattern, count):
    """동물을 하나씩 놓을 때마다의 점수. 품이 드는 무늬일수록 높고, 뒤로 갈수록 많이 오른다."""
    effort = sum(EFFORT[k] for _, k in pattern)
    total = count * (0.6 + 1.05 * effort)
    return tuple(max(k, round(total * (k / count) ** 1.25)) for k in range(1, count + 1))


ANIMALS = """
오리 🦆 4 W|0:F
개구리 🐸 4 W|0:L1|1:L1
수달 🦦 3 W|0:W|3:L2
거북이 🐢 3 W|0:R1|2:F
물고기 🐟 3 W|0:W|2:W
악어 🐊 2 W|0:L3|1:W
백조 🦢 3 W|0:H|3:W
하마 🦛 2 W|0:R2|1:R2
나비 🦋 4 F|0:F|1:L1
토끼 🐇 4 F|0:L2
꿀벌 🐝 3 F|0:F|3:L2
무당벌레 🐞 4 F|0:R1|1:R1
얼룩말 🦓 3 F|0:F|2:W
캥거루 🦘 2 F|0:R2|3:R2
기린 🦒 2 F|0:L3|1:L1
염소 🐐 4 R1|0:F|2:F
독수리 🦅 2 R3|0:R1|3:F
도마뱀 🦎 4 R1|0:H
늑대 🐺 3 R2|0:L2
눈표범 🐆 2 R3|0:R2
라마 🦙 3 R2|0:F|1:F
박쥐 🦇 3 R2|0:W|2:W
다람쥐 🐿️ 3 L2|0:L1|2:L1
부엉이 🦉 2 L3|0:L2
여우 🦊 3 L1|0:R2|1:F
곰 🐻 2 L2|0:R2|2:W
판다 🐼 3 L2|0:W|1:W
원숭이 🐒 2 L3|0:F|3:F
사슴 🦌 3 L1|0:W|3:F
고양이 🐈 3 H|0:F|1:F
생쥐 🐁 3 H|0:L1|2:F
닭 🐓 3 H|0:F|3:L1
"""
# 세 빛깔 무늬. 거울처럼 뒤집어도 된다
TRIOS = """
비버 🦫 3 W|0:L1|01:R1
플라밍고 🦩 3 W|0:F|01:L1
고슴도치 🦔 3 F|0:L1|01:H
공작 🦚 2 F|0:H|2:W
코끼리 🐘 2 F|0:W|01:L3
낙타 🐪 3 R1|0:F|01:W
호랑이 🐅 2 R2|0:L2|01:W
앵무새 🦜 2 L3|0:W|01:F
코알라 🐨 2 L2|0:R2|01:F
너구리 🦝 2 H|0:W|01:L2
"""
WHISPERS = """
이슬 W|0:L1
물안개 W|0:R1
윤슬 W|0:F
꽃내음 F|0:L1
들바람 F|0:R1
메아리 R1|0:L2
조약돌 R2|0:W
산들바람 L1|0:H
나뭇결 L2|0:F
굴뚝새 노래 H|0:W
"""
# (이름, 무늬, 효과). 효과는 EFFECTS의 이름
SPIRITS = """
달빛 정령 L2|0:F|1:F tall
새싹 정령 F|0:L1|3:L1 low
바람 정령 R2|0:R1|1:F peak
돌 정령 R1|0:R1|2:W pebble
꽃 정령 F|0:F|2:L2 meadow
들판 정령 W|0:F|1:F wide
화로 정령 H|0:F|2:L1 home
비 정령 W|0:W|1:L2 rain
물가 정령 L2|0:W|3:W shore
길동무 정령 F|0:W|2:R2 friends
"""
EFFECTS = {
    "tall": "키가 3인 나무마다 4점",
    "low": "키가 1인 나무마다 3점",
    "peak": "높이 2 이상인 바위산마다 3점",
    "pebble": "높이 1인 바위마다 3점",
    "meadow": "점수가 난 꽃밭마다 4점",
    "wide": "4칸 이상 이어진 꽃밭마다 9점",
    "home": "점수가 난 집마다 4점",
    "rain": "물 두 칸마다 3점",
    "shore": "물과 맞닿은 나무마다 2점",
    "friends": "놓은 동물마다 1점",
}
# 샘터: 아래부터 차례로 네 층을 쌓는다. 완성하면 두 빛깔과 어울린다
SHRINES = (
    ("바위 샘터", "RWTF", "RF"), ("구름 샘터", "WRFL", "WL"), ("노을 샘터", "TFRH", "FH"),
    ("별 샘터", "FTWR", "TR"), ("이끼 샘터", "RLWT", "LT"), ("벽돌 샘터", "HWRL", "HL"),
    ("꽃 샘터", "LRHF", "WF"), ("안개 샘터", "TWLR", "WR"), ("불꽃 샘터", "FRLH", "RH"),
    ("뿌리 샘터", "WHFT", "LF"),
)

CARDS = {}
for _group, _text in (("animal", ANIMALS), ("trio", TRIOS)):
    for _i, _line in enumerate(_text.strip().splitlines()):
        _name, _face, _n, _p = _line.split()
        _pattern = parse(_p)
        _id = f"{_group[0]}{_i}"
        CARDS[_id] = {"id": _id, "group": _group, "name": _name, "face": _face, "pattern": _pattern,
                      "values": worth(_pattern, int(_n)), "mirror": _group == "trio"}
for _i, _line in enumerate(WHISPERS.strip().splitlines()):
    _name, _p = _line.rsplit(" ", 1)
    CARDS[f"w{_i}"] = {"id": f"w{_i}", "group": "whisper", "name": _name, "face": "🎵", "pattern": parse(_p),
                       "values": (2, 4), "mirror": False}
for _i, _line in enumerate(SPIRITS.strip().splitlines()):
    _name, _p, _effect = _line.rsplit(" ", 2)
    CARDS[f"s{_i}"] = {"id": f"s{_i}", "group": "spirit", "name": _name, "face": "🧚", "pattern": parse(_p),
                       "values": (0,), "mirror": False, "effect": _effect, "text": EFFECTS[_effect]}
for _i, (_name, _order, _pair) in enumerate(SHRINES):
    CARDS[f"h{_i}"] = {"id": f"h{_i}", "group": "shrine", "name": _name, "face": "⛲", "order": _order, "pair": _pair}


def deck(group):
    return [c for c in CARDS if CARDS[c]["group"] == group]
