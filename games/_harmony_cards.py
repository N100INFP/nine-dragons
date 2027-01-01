"""어울숲의 카드. 무늬와 점수, 정령의 효과, 샘터의 층은 원작(기본판, 펄스, 크레센도)을 따른다.

동물과 카드의 이름, 그림, 글은 이 게임을 위해 새로 지었다. 앞의 번호는 카드마다 하나씩 붙인 id다.
무늬는 "동물 자리의 풍경|방향:풍경|..." 꼴. 방향은 60도씩 도는 숫자를 이어 적은 길이다.
"""


def parse(text):
    first, *rest = text.split("|")
    return (("", first), *(tuple(part.split(":")) for part in rest))


# 번호, 이름, 그림, 놓을 때마다의 점수, 무늬
ANIMALS = """
1 하마 🦛 4,9,15 W|00:L3|0:W
2 거북이 🐢 4,10,16 W|51:R1|5:R1
3 물고기 🐟 3,6,10,16 W|0:R3
4 비버 🦫 5,10,16 W|00:L1|0:L1
5 오리 🦆 2,4,6,10,15 W|0:L1
6 백조 🦢 2,4,8,13 W|0:H
7 개구리 🐸 4,10,16 W|0:F|5:F
8 고양이 🐈 5,10,16 H|00:F|0:F
9 닭 🐓 5,10,17 H|5:F|3:F
10 너구리 🦝 5,10,17 H|5:W|3:W
11 생쥐 🐁 4,9,15 H|0:L3
12 강아지 🐕 5,12 H|0:L2|5:L2
13 나비 🦋 8,18 L2|5:F|4:F|42:F
14 판다 🐼 5,11 L1|0:R2|5:R2
15 사슴 🦌 5,10,17 L1|00:H|0:L1
16 원숭이 🐒 4,9,14 L2|0:W|5:W
17 다람쥐 🐿️ 4,8,13 L2|0:H
18 나무늘보 🦥 3,6,10,15 L2|0:L1
19 여우 🦊 4,10,16 L3|0:F|5:F
20 공작 🦚 5,11,18 L3|5:W|3:W
21 바다표범 🦭 4,10,16 R1|5:W|3:W
22 고릴라 🦍 3,6,10,15 R1|0:L3
23 도마뱀 🦎 4,9,16 R1|00:F|0:R1
24 눈표범 🐆 5,11 R2|0:W|5:W
25 염소 🐐 5,11 R3|0:F
26 낙타 🐪 2,5,9,14 R1|0:F
27 양 🐑 4,9 F|5:H|3:H
28 들소 🦬 5,12 F|00:R2|0:F
29 얼룩말 🦓 5,10,17 F|5:L2|3:L2
30 물소 🐃 6,12 F|5:W|4:W|42:W
31 꿀벌 🐝 2,5,8,12,17 F|0:L1
32 호랑이 🐅 5,11 F|00:L2|0:L2
"""
# 세 빛깔 무늬
TRIOS = """
43 악어 🐊 6,13 W|05:F|0:L3
44 수달 🦦 7,16 W|15:R2|1:L2
45 고슴도치 🦔 4,10,17 H|0:L1|5:R1
46 앵무새 🦜 5,11 H|05:W|0:F
47 캥거루 🦘 3,10,16 L1|05:W|0:R1
48 기린 🦒 4,8,15 L1|5:W|3:F
49 독수리 🦅 4,9,16 R1|5:H|3:F
50 늑대 🐺 7,16 R2|0:W|3:F
51 코끼리 🐘 5,13 F|0:L3|5:R1
52 토끼 🐇 5,12 F|0:H|3:R1
"""
WHISPERS = """
53 들바람 F|3:H1
54 장작 노래 H|3:T1
55 메아리 R1|3:W
56 산들바람 L1|3:R1
57 윤슬 W|3:F
58 꽃내음 F|3:T1
59 처마 소리 H|3:L1
60 산울림 R1|3:L2
61 나뭇결 L2|3:W
62 물안개 W|3:T1
"""
# 번호, 이름, 무늬, 효과
SPIRITS = """
33 달빛 정령 F|0:L2|3:F vast
34 들판 정령 F|515:F|51:W|5:W fields
35 숲지기 정령 L2|0:L3|3:L1 tall
36 새싹 정령 L3|0:L1|5:L1 low
37 굴뚝 정령 H|00:H|0:L1 homes
38 화로 정령 H|00:F|0:H village
39 바람 정령 R3|0:R2 peak
40 돌 정령 R2|5:R1|3:R1 pebble
41 개울 정령 W|0:L2|3:L2 lakes
42 비 정령 W|0:R2|3:W rain
"""
EFFECTS = {
    "vast": "3칸 이상 이어진 꽃밭마다 10점, 1~2칸이면 2점",
    "fields": "꽃밭 묶음마다 5점 (한 칸짜리도)",
    "tall": "키가 2나 3인 나무마다 4점",
    "low": "키가 1이나 2인 나무마다 3점, 키가 3이면 1점",
    "homes": "이어진 집 묶음마다 4점 (한 채도)",
    "village": "두 채 이상 이어진 집 묶음마다 6점",
    "peak": "높이가 2나 3인 바위산마다 4점 (외딴 산도)",
    "pebble": "높이가 1이나 2인 바위산마다 3점, 3이면 1점 (외딴 산도)",
    "lakes": "2칸 이상 이어진 물마다 7점",
    "rain": "물 한 칸마다 2점",
}
GROUPED = {"vast", "fields", "homes", "village", "lakes"}  # 묶음을 세는 정령. 혼자 할 때 별이 하나 더 붙는다
# 샘터: 번호, 이름, 아래부터 쌓는 순서, 어울리는 두 빛깔
SHRINES = """
63 바위 샘터 RRWW RW
64 구름 샘터 FWWW WF
65 이끼 샘터 RRTL RL
66 벽돌 샘터 TTHL HL
67 안개 샘터 WTLL WL
68 노을 샘터 FTTH HF
69 별 샘터 WWTH HW
70 불꽃 샘터 THRR RH
71 꽃 샘터 FFRR RF
72 뿌리 샘터 LLFF FL
"""

CARDS = {}
for _group, _text in (("animal", ANIMALS), ("trio", TRIOS)):
    for _line in _text.strip().splitlines():
        _n, _name, _face, _values, _p = _line.split()
        CARDS[_group[0] + _n] = {"id": _group[0] + _n, "group": _group, "name": _name, "face": _face,
                                "pattern": parse(_p), "values": tuple(map(int, _values.split(",")))}
for _line in WHISPERS.strip().splitlines():
    _n, _rest = _line.split(" ", 1)
    _name, _p = _rest.rsplit(" ", 1)
    CARDS["w" + _n] = {"id": "w" + _n, "group": "whisper", "name": _name, "face": "🎵", "pattern": parse(_p),
                       "values": (2, 4)}
for _line in SPIRITS.strip().splitlines():
    _n, _rest = _line.split(" ", 1)
    _name, _p, _effect = _rest.rsplit(" ", 2)
    CARDS["s" + _n] = {"id": "s" + _n, "group": "spirit", "name": _name, "face": "🧚", "pattern": parse(_p),
                       "values": (0,), "effect": _effect, "text": EFFECTS[_effect]}
for _line in SHRINES.strip().splitlines():
    _n, _rest = _line.split(" ", 1)
    _name, _order, _pair = _rest.rsplit(" ", 2)
    CARDS["h" + _n] = {"id": "h" + _n, "group": "shrine", "name": _name, "face": "⛲", "order": _order, "pair": _pair}


def deck(group):
    return [c for c in CARDS if CARDS[c]["group"] == group]
