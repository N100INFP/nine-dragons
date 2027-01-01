"""황야의 한 방의 카드 80장과 인물 16명. 이름과 설명 글은 static/games/bang/cards.js에 있다."""
SPADES, HEARTS, DIAMONDS, CLUBS = range(4)
RED = (HEARTS, DIAMONDS)
J, Q, K, A = 11, 12, 13, 14

GUNS = {"rapid": 1, "long": 2, "double": 3, "rider": 4, "sniper": 5}
GEAR = {*GUNS, "barrel", "scope", "horse", "jail", "dynamite"}  # 앞에 놓아 두는 카드


def _deck():
    s, h, d, c = SPADES, HEARTS, DIAMONDS, CLUBS
    yield from (("bang", d, r) for r in range(2, A + 1))
    yield from (("bang", c, r) for r in range(2, 10))
    yield from (("bang", h, r) for r in (Q, K, A))
    yield "bang", s, A
    yield from (("miss", c, r) for r in (10, J, Q, K, A))
    yield from (("miss", s, r) for r in range(2, 9))
    yield from (("beer", h, r) for r in range(6, J + 1))
    yield from (("panic", *x) for x in ((h, J), (h, Q), (h, A), (d, 8)))
    yield from (("kick", *x) for x in ((h, K), (d, 9), (d, 10), (d, J)))
    yield from (("duel", *x) for x in ((d, Q), (s, J), (c, 8)))
    yield from (("store", *x) for x in ((c, 9), (s, Q)))
    yield from (("wolves", d, r) for r in (K, A))
    yield from (("wagon", s, 9), ("wagon", s, 9), ("safe", h, 3), ("gatling", h, 10), ("feast", h, 5))
    yield from (("jail", *x) for x in ((s, J), (s, 10), (h, 4)))
    yield from (("barrel", s, Q), ("barrel", s, K), ("horse", h, 8), ("horse", h, 9), ("scope", s, A), ("dynamite", h, 2))
    yield from (("rapid", s, 10), ("rapid", c, 10), ("long", c, J), ("long", c, Q), ("long", s, K))
    yield from (("double", c, K), ("rider", c, A), ("sniper", s, 8))


CARDS = list(_deck())


def card_info(card):
    kind, suit, rank = CARDS[card]
    return {"id": card, "kind": kind, "suit": suit, "rank": rank}


# 인물과 생명
PEOPLE = {
    "tumbler": 4,  # 다칠 때마다 한 장 뽑기
    "gambler": 4,  # 둘째 장이 빨간 무늬면 한 장 더
    "flip": 4,     # 탕!과 휙!을 바꿔 쓰기
    "grudge": 3,   # 나를 다치게 한 사람의 손패 가져오기
    "pocket": 4,   # 첫 장을 남의 손에서
    "cask": 4,     # 늘 나무통
    "seer": 4,     # 세 장 보고 두 장
    "lucky": 4,    # 운 보기 두 장
    "far": 3,      # 늘 날쌘 말
    "recycle": 4,  # 첫 장을 버린 더미에서
    "eagle": 4,    # 늘 망원경
    "herb": 4,     # 두 장 버리고 회복
    "fist": 4,     # 내 탕!은 휙! 두 장
    "bare": 4,     # 손이 비면 한 장
    "crow": 4,     # 쓰러진 사람의 카드 갖기
    "twin": 4,     # 탕! 무제한
}
