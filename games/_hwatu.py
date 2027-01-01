"""화투 48장과 보너스 패 2장. 고스톱과 섯다가 함께 쓴다.

패 번호는 (월-1)*4 + 차례(0~3), 보너스 패는 48(쌍피)과 49(쓰리피).
그림은 static/games/_hwatu/cards.js가 같은 번호로 그린다.
"""
# g 광, y 열끗, t 띠, p 피. 월마다 앞의 두 장이 섯다에 쓰는 패다.
KINDS = [*"gtpp", *"ytpp", *"gtpp", *"ytpp", *"ytpp", *"ytpp", *"ytpp", *"gypp", *"ytpp", *"ytpp", *"gppp", *"gytp", *"pp"]
BONUS = (48, 49)
JUNK = {c: 1 for c in range(48) if KINDS[c] == "p"} | {41: 2, 47: 2, 48: 2, 49: 3}  # 피로 셀 때의 장수
CUP = 32  # 국화 열끗(국진). 쌍피로도 쓸 수 있다
RAIN = 44  # 비광

GODORI = (4, 12, 29)
RED, BLUE, GRASS = (1, 5, 9), (21, 33, 37), (13, 17, 25)


def month(card):
    """1~12. 보너스 패는 13."""
    return card // 4 + 1
