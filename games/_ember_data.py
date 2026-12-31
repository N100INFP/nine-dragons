"""마지막 불씨의 카드, 땅, 부족, 동료. 이름과 숫자, 글은 모두 이 게임을 위해 새로 만든 것이다.

효과는 (종류, 값...)의 목록으로 적고 ember.py가 앞에서부터 하나씩 처리한다.
  coins n / drain n(상대 동전) / step n(길) / units n 땅들 / move n / kill n / raze(망루)
  / again(한 번 더) / revive(버린 카드) / grey(상대 재주) / forget(상대 징표) / waste(상대 차례)
"""
EMBER, SHADOW = 0, 1  # 여명은 불씨를 나르고, 그믐은 뒤쫓는다
SKILLS = "SWCTL"  # 힘, 슬기, 용기, 꾀, 믿음
REGIONS = ("서리고개", "안개숲", "은빛호수", "바람들", "가시늪", "붉은벌판", "잿빛골")
EDGES = ((0, 1), (0, 2), (0, 5), (1, 2), (1, 3), (2, 3), (2, 4), (2, 5), (3, 4), (4, 5), (4, 6), (5, 6))
NEAR = [[b if a == r else a for a, b in EDGES if r in (a, b)] for r in range(7)]
ANY = tuple(range(7))
HOME = (1, 6)  # 처음 부대 둘이 서는 땅
TRIBES = ("사슴", "곰", "여우", "수달", "부엉이", "두꺼비")

GOAL = 14  # 불씨가 샛별봉에 닿는 칸
GAP = 9  # 그림자가 처음에 뒤처진 칸
BONUS = {3: ("coins", 2), 6: ("units", 1, ANY), 9: ("again",), 12: ("raze",)}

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


# 1장. gives는 다음 장의 카드로 이어지는 표식, via는 그 표식이 있으면 공짜
add(0, "skill", "장작 패기", skill="S")
add(0, "skill", "별자리 읽기", skill="W")
add(0, "skill", "담력 시험", skill="C")
add(0, "skill", "수수께끼 놀이", skill="T")
add(0, "skill", "모닥불 맹세", skill="L")
add(0, "skill", "나무칼 수련", price=1, choice="SC")
add(0, "skill", "헌책 더미", price=1, choice="WT")
add(0, "skill", "짝꿍 줄넘기", price=1, choice="CL")
add(0, "coin", "주운 동전 주머니", coins=2, gives="a")
add(0, "coin", "산나물 장터", "S", coins=4)
add(0, "coin", "빈 병 모으기", coins=3)
add(0, "path", "샛길 발자국", step=1, gives="b")
add(0, "path", "달빛 이정표", step=1)
add(0, "path", "낡은 등잔", step=1, price=1, gives="c")
add(0, "path", "여울 징검다리", "C", step=2)
add(0, "tribe", "사슴의 약속", "L", tribe=0, gives="d")
add(0, "tribe", "곰의 악수", "S", tribe=1)
add(0, "tribe", "여우의 귀띔", "T", tribe=2, gives="e")
add(0, "tribe", "수달의 노래", "C", tribe=3)
add(0, "army", "산골 의병", units=1, where=(0, 1, 3), gives="f")
add(0, "army", "나루터 파수꾼", units=1, where=(2, 4, 5))
add(0, "army", "횃불 행렬", "L", units=2, where=(1, 2))
add(0, "army", "들판 기마대", "C", units=1, where=(5, 6), gives="g")
# 2장
add(1, "skill", "바위 들기 대회", "C", 1, skill="SS")
add(1, "skill", "천문대의 밤", "T", 1, skill="WW")
add(1, "skill", "폭포 뛰어들기", "S", 1, skill="CC")
add(1, "skill", "그림자놀이 달인", "L", 1, skill="TT")
add(1, "skill", "일곱 마을 회의", "W", 1, skill="LL")
add(1, "coin", "야시장", via="a", cost="TT", coins=6, gives="h")
add(1, "coin", "뱃삯", coins=4)
add(1, "coin", "보물 지도 조각", "W", coins=5)
add(1, "path", "구름다리", "SC", step=2, via="b", gives="i")
add(1, "path", "반딧불 길", "WW", step=2, via="c")
add(1, "path", "동굴 지름길", "TL", step=2, gives="j")
add(1, "path", "바람 타는 연", "CCT", step=3)
add(1, "tribe", "사슴 숲의 잔치", "LL", tribe=0, via="d")
add(1, "tribe", "곰 마을 씨름판", "SS", tribe=1, gives="k")
add(1, "tribe", "여우 골목 장사", "TT", tribe=2, via="e")
add(1, "tribe", "수달 뗏목 경주", "CS", tribe=3, gives="l")
add(1, "tribe", "부엉이 서당", "WW", tribe=4)
add(1, "tribe", "두꺼비 비 부르기", "WL", tribe=5)
add(1, "army", "고갯마루 산성", "SW", units=2, where=(0, 1, 5), via="f", gives="m")
add(1, "army", "붉은 깃발대", "CS", units=2, where=(4, 5, 6), via="g")
add(1, "army", "갈대밭 매복", "TC", units=2, where=(2, 3, 4))
add(1, "army", "철갑 수레", "SSL", units=3, where=(3, 6), gives="n")
add(1, "army", "호수 선단", "LC", units=2, where=(0, 2))
# 3장
add(2, "path", "별똥별 활강", "SCW", step=2, via="i")
add(2, "path", "마지막 고개", "TTL", step=2, via="j")
add(2, "path", "천 개의 등불", "WWL", step=2)
add(2, "path", "폭풍 속 질주", "CCSS", step=3)
add(2, "path", "꺼지지 않는 노래", "LLWT", step=3)
add(2, "tribe", "사슴왕의 뿔피리", "LLC", tribe=0)
add(2, "tribe", "곰 할아범의 옛이야기", "SSW", tribe=1, via="k")
add(2, "tribe", "여우 구슬", "TTS", tribe=2)
add(2, "tribe", "수달의 큰 둑", "CCL", tribe=3, via="l")
add(2, "tribe", "부엉이 대도서관", "WWT", tribe=4)
add(2, "tribe", "두꺼비 달맞이", "WLT", tribe=5)
add(2, "army", "구름 위 진지", "SSCC", units=4, where=(0, 1, 5), via="m")
add(2, "army", "쇠북 군단", "SSLL", units=4, where=(4, 5, 6), via="n")
add(2, "army", "물안개 기습", "TTC", units=3, where=(2, 3, 4))
add(2, "army", "별동대", "WTC", units=2, where=ANY)
add(2, "army", "마지막 깃발", "LLS", units=3, where=(1, 3, 6))
add(2, "army", "용병 장부", "T", 3, units=3, where=(0, 2, 5))
add(2, "trick", "그림자 바꿔치기", "TT", does=(("kill", 2),))
add(2, "trick", "강 건너기", "CS", does=(("move", 2), ("units", 1, ANY)))
add(2, "trick", "우레 폭죽", "WS", does=(("kill", 1), ("drain", 2)), via="h")
add(2, "trick", "야간 행군", "CL", does=(("move", 3), ("kill", 1)))
add(2, "trick", "소문 퍼뜨리기", "WT", does=(("drain", 3), ("move", 2)))
add(2, "trick", "깃발 뽑기", "LSW", does=(("kill", 3),))

# 땅마다 하나씩 있는 명소. 망루를 세우고 효과를 한 번 얻는다
SITES = (
    {"name": "서리 종탑", "cost": "SWL", "does": (("revive",),), "text": "버린 카드 하나를 공짜로 써요"},
    {"name": "안개 신전", "cost": "WWC", "does": (("step", 2),), "text": "길에서 2칸 나아가요"},
    {"name": "호수 등대", "cost": "CTL", "does": (("again",),), "text": "한 번 더 해요"},
    {"name": "바람 풍차", "cost": "SST", "does": (("coins", 5),), "text": "동전 5개를 받아요"},
    {"name": "가시 요새", "cost": "TTS", "does": (("units", 2, ANY),), "text": "아무 땅에 부대 2를 놓아요"},
    {"name": "붉은 경기장", "cost": "CCL", "does": (("kill", 2), ("move", 1)), "text": "상대 부대 2를 없애고 1번 이동해요"},
    {"name": "잿빛 대장간", "cost": "LLW", "does": (("grey",), ("step", 1)), "text": "상대 재주 카드 하나를 버리고 길에서 1칸 가요"},
)

# 부족마다 셋. does는 받을 때 한 번, 나머지는 끝까지 이어진다(id로 규칙에서 찾는다)
TOKENS = {}
for _t, _rows in enumerate((
    (("feather", "하늘 깃털", "부족 하나를 더 얻은 것으로 쳐요", ()),
     ("roots", "덩굴 뿌리", "상대 망루 하나를 무너뜨려요", (("raze",),)),
     ("pilgrim", "숲의 환대", "명소를 차지할 때마다 한 번 더 해요", ())),
    (("muster", "곰의 북", "부대 카드로 부대를 1 더 놓아요", ()),
     ("ambush", "곰의 앞발", "싸움이 나면 먼저 상대 부대 1을 없애요", ()),
     ("reserve", "겨울잠 깬 곰", "아무 땅에 부대 2, 또 1을 놓아요", (("units", 2, ANY), ("units", 1, ANY)))),
    (("guide", "여우 통행증", "표식으로 공짜로 쓸 때마다 동전 3개", ()),
     ("deed", "여우 도장", "명소에 망루 값을 더 내지 않아요", ()),
     ("peddler", "여우 좌판", "카드를 팔 때 동전 2개를 더 받아요", ())),
    (("stride", "수달의 물길", "길 카드로 1칸 더 나아가요", ()),
     ("dash", "급류 타기", "바로 2칸 나아가요", (("step", 2),)),
     ("ferry", "나룻배", "부대를 3번 이동하고 부대 1을 놓아요", (("move", 3), ("units", 1, ANY)))),
    (("sage", "부엉이 깃펜", "차례마다 재주 하나를 덜 내요", ()),
     ("archive", "묵은 두루마리", "버린 카드 하나를 공짜로 써요", (("revive",),)),
     ("foresight", "밤눈", "동전 2개를 받고 한 번 더 해요", (("coins", 2), ("again",)))),
    (("hoard", "두꺼비 항아리", "동전 6개를 받아요", (("coins", 6),)),
     ("curse", "두꺼비 침", "상대가 동전 3개를 잃고 부대 1을 없애요", (("drain", 3), ("kill", 1))),
     ("festival", "두꺼비 잔치", "부족 카드를 쓸 때마다 동전 3개", ())),
)):
    for _id, _name, _text, _does in _rows:
        TOKENS[_id] = {"id": _id, "tribe": _t, "name": _name, "text": _text, "does": _does}

# 확장 "동료와 기운". 편마다 일곱 가운데 셋을 비밀로 받는다. (부를 때, 떠나보낼 때)
ALLIES = {}
for _side, _rows in enumerate((
    (("fiddler", "떠돌이 악사 해금이", "동전 3개", (("coins", 3),), "한 번 더 해요", (("again",),)),
     ("firefly", "등불지기 반디", "길 1칸", (("step", 1),), "길 2칸", (("step", 2),)),
     ("shield", "방패 장수 돌쇠", "아무 땅에 부대 1", (("units", 1, ANY),), "아무 땅에 부대 3", (("units", 3, ANY),)),
     ("herbalist", "약초 할멈 쑥떡", "상대 부대 1 없애기", (("kill", 1),), "버린 카드 하나를 공짜로", (("revive",),)),
     ("mapmaker", "지도 그리는 달래", "부대 이동 3번", (("move", 3),), "길 1칸, 부대 1", (("step", 1), ("units", 1, ANY))),
     ("bell", "종치기 한별", "상대 동전 3개 잃기", (("drain", 3),), "상대 망루 하나 무너뜨리기", (("raze",),)),
     ("dragon", "아기 이무기 여울", "상대 부대 2 없애기", (("kill", 2),), "부대 2, 상대 부대 1 없애기",
      (("units", 2, ANY), ("kill", 1)))),
    (("burglar", "밤손님 소리없", "상대 동전 2개를 가져오기", (("drain", 2), ("coins", 2)), "상대 재주 카드 하나 버리기", (("grey",),)),
     ("witch", "안개 마녀 스멀", "길 1칸", (("step", 1),), "상대가 다음 차례를 카드 하나 팔며 보내기", (("waste",),)),
     ("giant", "뿔 거인 쿵", "상대 부대 2 없애기", (("kill", 2),), "아무 땅에 부대 3", (("units", 3, ANY),)),
     ("hawk", "그림자 매 휙", "부대 이동 3번", (("move", 3),), "상대 부대 3 없애기", (("kill", 3),)),
     ("king", "늪의 왕 꿀꺽", "아무 땅에 부대 1", (("units", 1, ANY),), "상대 망루 하나 무너뜨리기", (("raze",),)),
     ("tapir", "꿈 먹는 맥 냠", "상대 동전 3개 잃기", (("drain", 3),), "상대 징표 하나 버리기", (("forget",),)),
     ("jester", "가면 광대 히죽", "동전 3개", (("coins", 3),), "한 번 더 해요", (("again",),))),
)):
    for _id, _name, _t1, _in, _t2, _out in _rows:
        ALLIES[_id] = {"id": _id, "side": _side, "name": _name, "enter": _t1, "enter_does": _in,
                       "leave": _t2, "leave_does": _out}
