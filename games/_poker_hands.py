"""트럼프 카드와 포커 족보.

카드는 0~51. 숫자는 c >> 2 (0이 2, 12가 A), 무늬는 c & 3.
무늬 번호는 세븐 포커의 무늬 순서(클로버 < 하트 < 다이아몬드 < 스페이드)를 따른다.
"""
from itertools import combinations

SUITS, RANKS = "CHDS", ("2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A")
HIGH, PAIR, TWO, TRIPLE, STRAIGHT, FLUSH, FULL, FOUR, SFLUSH = range(9)
NAMES = ["하이 카드", "원페어", "투페어", "트리플", "스트레이트", "플러시", "풀하우스", "포카드", "스트레이트 플러시"]


def code(card):
    """static/games/_cards/cards.js가 쓰는 이름. "S10" 등"""
    return SUITS[card & 3] + RANKS[card >> 2]


# 숫자 13개가 있고 없음을 나타내는 8192가지를 미리 계산해 둔다. NPC가 수천 번씩 부르기 때문이다.
def _run(mask):
    """가장 높은 스트레이트의 꼭대기 숫자 + 1. 없으면 0. A-2-3-4-5는 4."""
    for top in range(12, 3, -1):
        if (mask >> (top - 4)) & 31 == 31:
            return top + 1
    return 4 if mask & 0x100F == 0x100F else 0


def _tops(mask, n):
    value = 0
    for r in range(12, -1, -1):
        if n and mask >> r & 1:
            value, n = value << 4 | r + 1, n - 1
    return value << 4 * n  # 카드가 모자라도 자리를 맞춘다


RUN = [_run(m) for m in range(8192)]
TOP5, TOP3, TOP2, TOP1 = ([_tops(m, n) for m in range(8192)] for n in (5, 3, 2, 1))


def value(cards, korean=False):
    """7장까지에서 가장 좋은 5장의 세기. 클수록 세고, 같으면 비긴 것이다.

    korean이면 A-2-3-4-5(백스트레이트)가 마운틴(10-J-Q-K-A) 바로 아래다.
    """
    m = [0, 0, 0, 0]
    for c in cards:
        m[c & 3] |= 1 << (c >> 2)
    a, b, c, d = m
    every = a | b | c | d
    for s in m:
        if s.bit_count() >= 5:
            run = RUN[s]
            if korean and run < 13 and s & 0x100F == 0x100F:
                run = 12.5
            if run:
                return (SFLUSH << 20) + int(run * 2)
            return (FLUSH << 20) + TOP5[s]
    three = (a & b | c & d) & (a & c | b & d)
    two = a & b | c & d | (a | b) & (c | d)
    if three:
        four = a & b & c & d
        if four:
            return (FOUR << 20) + (TOP1[four] << 4) + TOP1[every & ~four]
        top = 1 << three.bit_length() - 1
        if two & ~top:
            return (FULL << 20) + (TOP1[top] << 4) + TOP1[two & ~top]
    run = RUN[every]
    if korean and run < 13 and every & 0x100F == 0x100F:
        run = 12.5
    if run:
        return (STRAIGHT << 20) + int(run * 2)
    if three:
        return (TRIPLE << 20) + (TOP1[top] << 8) + TOP2[every & ~top]
    if two:
        high = 1 << two.bit_length() - 1
        low = two & ~high
        if low:
            low = 1 << low.bit_length() - 1
            return (TWO << 20) + (TOP1[high] << 8) + (TOP1[low] << 4) + TOP1[every & ~high & ~low]
        return (PAIR << 20) + (TOP1[high] << 12) + TOP3[every & ~high]
    return TOP5[every]


def best5(cards, korean=False):
    """가장 좋은 다섯 장. 세븐 포커에서는 무늬까지 가장 좋은 것."""
    if len(cards) <= 5:
        return list(cards)
    return list(max(combinations(cards, 5), key=lambda five: strength(five, korean)))


def lead(cards, v):
    """족보를 대표하는 카드들의 숫자."""
    kind = v >> 20
    ranks = [c >> 2 for c in cards]
    if kind in (STRAIGHT, SFLUSH):
        return 12 if v & 0xFFFFF in (8, 25, 26) else (v & 0xFFFFF) // 2 - 1
    if kind in (HIGH, FLUSH):
        return max(ranks)
    return max(ranks, key=lambda r: (ranks.count(r), r))


def strength(cards, korean=False):
    """다섯 장 이하의 세기. 세븐 포커는 끝까지 같으면 대표 카드의 무늬로 가린다."""
    v = value(cards, korean)
    if not korean:
        return v, 0
    top = lead(cards, v)
    return v, max((c & 3 for c in cards if c >> 2 == top), default=0)


def name(cards, korean=False):
    """"K 원페어"처럼 읽는 이름."""
    v = value(cards, korean)
    kind, low = v >> 20, v & 0xFFFFF
    if kind in (STRAIGHT, SFLUSH):
        if low == 26:
            return "로열 스트레이트 플러시" if kind == SFLUSH else "마운틴" if korean else "A 스트레이트"
        if low in (8, 25):
            return ("백" if korean else "5 ") + NAMES[kind]
        return f"{RANKS[low // 2 - 1]} {NAMES[kind]}"
    five = best5(cards, korean)
    top = RANKS[lead(five, v)]
    if kind in (TWO, FULL):
        second = RANKS[(low >> 4 & 15 if kind == TWO else low & 15) - 1]
        return f"{top}·{second} {NAMES[kind]}"
    return f"{top} {NAMES[kind]}"


def core(cards, korean=False):
    """족보를 이루는 카드만. 원페어면 두 장, 하이 카드면 한 장."""
    five = best5(cards, korean)
    kind = value(cards, korean) >> 20
    if kind in (STRAIGHT, FLUSH, SFLUSH):
        return five
    ranks = [c >> 2 for c in five]
    return [c for c in five if ranks.count(c >> 2) > 1 or kind == HIGH and c >> 2 == max(ranks)]
