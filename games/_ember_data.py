"""마지막 불씨의 카드, 땅, 종족, 동료.

카드 구성과 값, 효과는 원작(중간계를 위한 결투와 확장 Allies)을 따르고, 이름과 글, 그림은 새로 만든 것이다.
원작 값은 공식 규칙서와 참조표, 공개된 카드 목록 셋을 맞대어 확인했다.

효과는 (종류, 값...)의 목록으로 적고 ember.py가 앞에서부터 하나씩 처리한다.
  coins n / drain n(상대 동전) / step n(길) / units n 땅들 / move n / kill n / killall(한 땅의 상대 부대) / raze(망루)
  again(한 번 더) / revive(버린 카드 골라) / fate(버린 카드 아무거나) / grey(상대 재주 버리기) / steal(상대 재주 빼앗기)
  mix n 종류들(n번 골라) / anytribe(종족을 골라 징표 둘 중 하나) / top 종족들(맨 위 징표) / forget(상대 징표)
  toss(카드 하나 치우기) / jam n(상대 길 막기) / lockstack, locksite(상대가 못 가져감) / freesite(명소 공짜)
  block 공격(길목 막기) / expose(상대 동료 드러내기) / copy(상대 동료 따라 하기) / force 팔기만(상대 다음 카드 정하기)
"""
EMBER, SHADOW = 0, 1  # 여명은 불씨를 나르고, 그믐은 뒤쫓는다
SKILLS = "SWCTL"  # 힘, 슬기, 용기, 꾀, 믿음
REGIONS = ("서리고개", "안개숲", "은빛호수", "바람들", "가시늪", "붉은벌판", "잿빛골")
EDGES = ((0, 1), (1, 2), (1, 3), (2, 3), (2, 4), (3, 4), (3, 5), (4, 5), (4, 6), (5, 6))
NEAR = [[b if a == r else a for a, b in EDGES if r in (a, b)] for r in range(7)]
ANY = tuple(range(7))
HOME = (1, 6)  # 처음 부대 둘이 서는 땅
TRIBES = ("숲요정", "난쟁이", "작은이", "기사단", "마법사", "나무거인")

TRACK = 14  # 불씨는 샛별봉까지, 그림자는 불씨까지 남은 칸. 불씨가 가면 그림자도 실려 가서 사이는 좁아지기만 한다
BONUS = {3: ("coins", 1), 6: ("units", 1, ANY), 9: ("again",), 12: ("raze",)}
CHARMS = ((2, 4), (7, 9), (9, 10))  # 확장에서 장마다 기운이 놓이는 자리

# 줄마다 카드 수. 아래 줄이 위 줄을 덮는다. 홀수째 줄(1, 3, 5)은 뒤집혀 있다
SHAPES = ((2, 3, 4, 5, 6), (6, 5, 4, 3, 2), (2, 3, 4, 2, 4, 3, 2))


def layout(rows):
    slots = []
    for r, n in enumerate(rows):
        gap = 4 if n == 2 and r and rows[r - 1] == 4 and r + 1 < len(rows) else 2
        slots += [(r, gap * i - gap * (n - 1) // 2) for i in range(n)]
    over = [[j for j, (r2, x2) in enumerate(slots) if r2 == r + 1 and abs(x2 - x) == 1] for r, x in slots]
    return slots, over


LAYOUTS = [layout(s) for s in SHAPES]

CARDS = {}


def add(chapter, kind, name, cost="", price=0, gives="", via="", **what):
    id = f"{chapter}{len([c for c in CARDS.values() if c['chapter'] == chapter]):02d}"
    CARDS[id] = {"id": id, "chapter": chapter, "kind": kind, "name": name, "cost": cost, "price": price,
                 "gives": gives, "via": via, **what}


# gives는 나중 장의 카드로 이어지는 표식, via는 그 표식이 있으면 공짜
# 1장
add(0, "skill", "달그림자 잠행", skill="T")
add(0, "skill", "성벽 위의 첩자", skill="T")
add(0, "skill", "홀로 선 파수꾼", skill="C")
add(0, "skill", "끊어진 다리의 결투", skill="C")
add(0, "skill", "첫 담금질", skill="S")
add(0, "skill", "방패벽 훈련", skill="S")
add(0, "skill", "별자리의 예언", skill="W")
add(0, "skill", "모닥불의 맹세", skill="L")
add(0, "coin", "여행자의 주머니", coins=2)
add(0, "coin", "옛 병사의 보수", coins=2)
add(0, "coin", "봉인된 은화 상자", coins=2)
add(0, "coin", "상단의 답례", coins=2)
add(0, "path", "여울 징검다리", "S", step=1, gives="a")
add(0, "path", "사냥꾼의 샛길", "C", step=1, gives="b")
add(0, "path", "꺼져 가는 등불", price=1, step=1, gives="c")
add(0, "path", "달빛 이정표", step=1)
add(0, "tribe", "기사의 서약", "W", tribe=3, gives="d")
add(0, "tribe", "작은이의 귀띔", "L", tribe=2, gives="e")
add(0, "tribe", "난쟁이의 술잔", "L", tribe=1, gives="f")
add(0, "tribe", "숲요정의 약속", "W", tribe=0, gives="g")
add(0, "army", "횃불 행렬", "T", units=1, where=(4, 5), gives="h")
add(0, "army", "산골 의병", units=1, where=(2, 3), gives="i")
add(0, "army", "나루터 파수꾼", units=1, where=(0, 1), gives="j")
# 2장
add(1, "skill", "떠돌이 검객", "LW", 1, choice="TSC")
add(1, "skill", "일곱 왕의 회의", "T", 1, choice="LW")
add(1, "skill", "그림자 길드", price=1, skill="TT")
add(1, "skill", "거인의 쇠망치", price=1, skill="SS")
add(1, "skill", "용 앞에 선 자", price=1, skill="CC")
add(1, "skill", "꺾이지 않는 다짐", skill="L")
add(1, "skill", "천문대의 밤", skill="W")
add(1, "coin", "보물 지도 조각", coins=3, gives="k")
add(1, "coin", "국경의 밤시장", coins=4)
add(1, "path", "반딧불 길", price=1, step=1, via="b")
add(1, "path", "구름 위 돌다리", "CS", step=1, via="a")
add(1, "path", "바람을 탄 날개", "SCC", step=2, gives="l")
add(1, "path", "잊힌 지하 갱도", "SSW", step=2, gives="m")
add(1, "path", "안개 속 오솔길", "TS", step=1)
add(1, "tribe", "기사단의 돌격", "CCW", tribe=3, via="d", gives="n")
add(1, "tribe", "난쟁이 대전당", "SSL", tribe=1, via="f")
add(1, "tribe", "작은이들의 잔치", "TTL", tribe=2, via="e", gives="o")
add(1, "tribe", "숲요정의 은화살", "CLW", tribe=0, via="g")
add(1, "army", "고갯마루 산성", "SSC", units=2, where=(0, 3), via="i", gives="p")
add(1, "army", "붉은 깃발대", "TTW", units=2, where=(6, 4), via="j", gives="q")
add(1, "army", "갈대밭 매복", "TTT", units=2, where=(5, 6), via="h")
add(1, "army", "철갑 수레", "TSC", units=2, where=(0, 4))
add(1, "army", "호수 선단", "CCL", units=2, where=(1, 2))
# 3장
add(2, "coin", "용의 금고", "TTC", coins=5, via="k")
add(2, "coin", "가라앉은 보물선", "TLW", coins=5)
add(2, "path", "별똥별의 밤", "TSSS", step=2, via="l")
add(2, "path", "천 개의 봉화", "TTCC", step=2, via="c")
add(2, "path", "폭풍 속 질주", "TTTC", step=2, via="m")
add(2, "path", "마지막 고개", "SSL", step=2)
add(2, "path", "꺼지지 않는 노래", price=3, step=3)
add(2, "tribe", "마법사의 탑", "TTLL", tribe=4, via="n")
add(2, "tribe", "마법사의 금서", "SSLW", tribe=4)
add(2, "tribe", "나무거인의 행진", "SSWW", tribe=5, via="o")
add(2, "tribe", "나무거인의 분노", "CCLW", tribe=5)
add(2, "army", "구름 위 진지", "SSCC", units=3, where=(3, 4), via="p")
add(2, "army", "쇠북 군단", "TSLLW", units=3, where=(5, 1), via="q")
add(2, "army", "물안개 기습", "TSSCC", units=3, where=(2, 6))
add(2, "army", "검은 별동대", "TTCWW", units=3, where=(0, 6))
add(2, "army", "마지막 깃발", "TTTLL", units=3, where=(2, 5))
add(2, "army", "새벽 나팔", "TTCC", units=3, where=(3, 1))
add(2, "trick", "배신의 속삭임", "TSCW", does=(("drain", 1), ("move", 2)))
add(2, "trick", "무너지는 성벽", "CCCL", does=(("kill", 1), ("drain", 2)))
add(2, "trick", "망령의 안개", "SCWW", does=(("kill", 2), ("drain", 1)))
add(2, "trick", "눈보라 기병대", "SSSW", does=(("kill", 1), ("move", 2)))
add(2, "trick", "꺾인 깃발", "SSL", does=(("kill", 1), ("drain", 1), ("move", 1)))
add(2, "trick", "야간 행군", "CCLW", does=(("move", 3),))

# 땅마다 하나씩 있는 명소. 망루를 세우고 효과를 한 번 얻는다
SITES = (
    {"name": "서리 종탑", "cost": "SSSLLW", "does": (("anytribe",),), "text": "한 종족의 징표 둘을 보고 하나를 가져요"},
    {"name": "안개 신전", "cost": "SSSCCL", "does": (("units", 2, (1,)), ("move", 2)), "text": "그 땅에 부대 2개를 놓고 2번 이동해요"},
    {"name": "은빛 등대", "cost": "TSSCLW", "does": (("coins", 5), ("move", 1)), "text": "동전 5개를 받고 1번 이동해요"},
    {"name": "바람 성채", "cost": "TTCCCW", "does": (("grey",), ("step", 1)), "text": "상대 재주 카드 하나를 버리고 길에서 1칸 가요"},
    {"name": "가시 요새", "cost": "TTTLLW", "does": (("units", 3, (4,)),), "text": "그 땅에 부대 3개를 놓아요"},
    {"name": "붉은 왕성", "cost": "TTTSWW", "does": (("units", 1, (5,)), ("step", 2)), "text": "그 땅에 부대 1개를 놓고 길에서 2칸 가요"},
    {"name": "잿빛 용광로", "cost": "CCCLLW", "does": (("revive",),), "text": "버린 카드 하나를 골라 공짜로 써요"},
)

# 종족마다 셋. does는 받을 때 한 번, 나머지는 끝까지 이어진다(id로 규칙에서 찾는다)
TOKENS = {}
for _t, _rows in enumerate((
    (("market", "숲요정의 은화", "동전 카드를 쓰면 한 번 더 해요", ()),
     ("anywhere", "숲의 지름길", "부대 카드의 부대를 일곱 땅 어디든 놓아요", ()),
     ("sage", "은빛 지팡이", "차례마다 재주 하나를 덜 내요", ())),
    (("deed", "산왕의 인장", "명소에 망루 값을 더 내지 않아요", ()),
     ("pilgrim", "산왕의 환대", "명소를 차지하면 한 번 더 해요", ()),
     ("march", "산울림 행진", "종족 카드를 쓰면 부대를 2번 이동해요", ())),
    (("feather", "행운의 네잎풀", "종족 하나를 더 얻은 것으로 쳐요", ()),
     ("escort", "작은이 길동무", "길 카드를 쓰면 아무 땅에 부대 1개를 놓아요", ()),
     ("guide", "작은이 통행증", "표식으로 공짜로 쓸 때마다 동전 3개", ())),
    (("stride", "질풍의 군마", "동전 카드를 쓰면 길에서 1칸 가요", ()),
     ("muster", "출정의 북", "부대 카드로 부대를 1개 더 놓아요", ()),
     ("peddler", "기사단 보급대", "카드를 팔 때 동전을 두 배로 받아요", ())),
    (("dash", "회오리 주문", "길에서 2칸 나아가요", (("step", 2),)),
     ("reserve", "소환의 뿔피리", "아무 땅에 부대 1개, 또 1개를 놓아요", (("units", 1, ANY), ("units", 1, ANY))),
     ("archive", "금지된 두루마리", "버린 카드 하나를 골라 공짜로 써요", (("revive",),))),
    (("foresight", "천 년의 나이테", "한 번 더 해요", (("again",),)),
     ("roots", "뿌리의 분노", "상대 망루 하나를 무너뜨려요", (("raze",),)),
     ("curse", "가시덩굴의 저주", "세 번 골라요: 상대 부대 1 없애기, 상대 동전 1개 잃기, 1번 이동",
      (("mix", 3, ("kill", "drain", "move")),))),
)):
    for _id, _name, _text, _does in _rows:
        TOKENS[_id] = {"id": _id, "tribe": _t, "name": _name, "text": _text, "does": _does}

# 확장 "동료와 기운". 편마다 일곱 가운데 셋을 비밀로 받는다. (부를 때, 떠나보낼 때)
ALLIES = {}
for _side, _rows in enumerate((
    (("fiddler", "봉인의 음유시인 라온", "그림자의 길을 기운 1로 막기 (1칸이 헛걸음)", (("jam", 1),),
      "그림자의 길을 기운 2로 막기 (2칸이 헛걸음)", (("jam", 2),)),
     ("brook", "물의 정령 미리내", "동전 3개", (("coins", 3),), "동전 5개, 상대 동전 2개 잃기", (("coins", 5), ("drain", 2))),
     ("elder", "숲의 어르신 느티", "숲요정, 난쟁이, 작은이, 기사단 가운데 한 종족의 맨 위 징표", (("top", (0, 1, 2, 3)),),
      "마법사나 나무거인의 맨 위 징표", (("top", (4, 5)),)),
     ("firefly", "등불지기 반디", "장을 골라 버린 카드 하나를 무작위로 공짜로 쓰기", (("fate",),),
      "버린 카드 하나를 골라 공짜로 쓰기", (("revive",),)),
     ("mapmaker", "길잡이 달래", "아무 땅에 부대 1개, 1번 이동", (("units", 1, ANY), ("move", 1)),
      "부대 1개, 또 1개, 2번 이동", (("units", 1, ANY), ("units", 1, ANY), ("move", 2))),
     ("shield", "철벽의 방패 무쇠", "상대 부대 1 없애기", (("kill", 1),), "한 땅의 상대 부대 모두 없애기", (("killall",),)),
     ("ranger", "그림자 사냥꾼 솔", "가져올 수 있는 카드 하나 치우기", (("toss",),),
      "카드 하나 치우고, 또 하나 치우기", (("toss",), ("toss",)))),
    (("hawk", "밤하늘의 추적자 카라", "길 1칸 또는 아무 땅에 부대 1개", (("mix", 1, ("step", "units")),),
      "길 1칸, 아무 땅에 부대 1개", (("step", 1), ("units", 1, ANY))),
     ("tapir", "꿈을 먹는 자 몽", "한 종족의 징표를 상대가 못 가져가게 하기", (("lockstack",),),
      "상대 징표 하나 버리기", (("forget",),)),
     ("chief", "도깨비 군주 두억", "명소 하나를 상대가 못 차지하게 하기", (("locksite",),),
      "명소 하나를 공짜로 차지하기", (("freesite",),)),
     ("giant", "무쇠뿔 거인 가락", "길목 하나를 막아 상대가 못 지나가게 하기", (("block", False),),
      "길목을 막고, 양쪽 땅의 상대 부대를 1개씩 없애기", (("block", True),)),
     ("hound", "그믐의 사냥개 흑랑", "상대의 숨은 동료 하나를 효과 없이 드러내기", (("expose",),),
      "앞에 나온 상대 동료의 떠나보낼 때 효과 쓰기", (("copy",),)),
     ("king", "늪의 마왕 이무", "상대 재주 카드 하나 버리기", (("grey",),), "상대 재주 카드 하나 빼앗기", (("steal",),)),
     ("jester", "가면의 책사 은밤", "상대가 다음에 가져갈 카드를 정하기", (("force", False),),
      "상대가 다음에 팔 카드를 정하기", (("force", True),))),
)):
    for _id, _name, _t1, _in, _t2, _out in _rows:
        ALLIES[_id] = {"id": _id, "side": _side, "name": _name, "enter": _t1, "enter_does": _in,
                       "leave": _t2, "leave_does": _out}
