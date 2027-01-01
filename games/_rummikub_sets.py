"""무지개 타일의 타일 번호와 묶음 판정.

타일은 0~105의 번호다. 0~103은 색 번호 t // 26, 숫자 t % 13 + 1이고, 104와 105는 조커다.
묶음 안의 순서는 뜻이 없고, 보여 줄 순서는 arrange가 정한다. static/games/rummikub/sets.js와 같은 규칙이다.
"""
JOKERS = (104, 105)
TILES = 106


def color(t):
    return t // 26


def number(t):
    return t % 13 + 1


def arrange(tiles):
    """올바른 묶음이면 (늘어놓은 순서, 점수, 조커가 대신하는 (색들, 숫자) 사전), 아니면 None.

    두 가지로 볼 수 있으면 점수가 큰 쪽이다. 남는 조커는 큰 수 쪽에 붙인다.
    """
    if len(tiles) < 3:
        return None
    real = sorted((t for t in tiles if t < 104), key=lambda t: (number(t), t))
    jokers = [t for t in tiles if t >= 104]
    numbers, colors = [number(t) for t in real], [color(t) for t in real]
    found = []
    if len(set(colors)) == 1 and len(set(numbers)) == len(numbers) and len(tiles) <= 13:
        spare = len(jokers) - (numbers[-1] - numbers[0] + 1 - len(numbers))
        if spare >= 0:
            high = min(13, numbers[-1] + spare)
            low = high - len(tiles) + 1
            at, rest = dict(zip(numbers, real)), iter(jokers)
            order, roles = [], {}
            for n in range(low, high + 1):
                t = at.get(n)
                if t is None:
                    t = next(rest)
                    roles[t] = ({colors[0]}, n)
                order.append(t)
            found.append((order, sum(range(low, high + 1)), roles))
    if len(set(numbers)) == 1 and len(set(colors)) == len(colors) and len(tiles) <= 4:
        missing = set(range(4)) - set(colors)
        found.append(([*sorted(real), *jokers], numbers[0] * len(tiles), {j: (missing, numbers[0]) for j in jokers}))
    return max(found, key=lambda f: f[1], default=None)


def splits(tiles):
    """tiles를 그대로, 또는 이어진 줄 둘로 나누어 올바르게 놓을 수 있는지."""
    if arrange(tiles):
        return True
    order = sorted(tiles, key=lambda t: (t >= 104, number(t)))
    return any(arrange(order[:i]) and arrange(order[i:]) for i in range(3, len(order) - 2))


def loose_joker(old, new):
    """원작 규칙: 바닥의 조커는 그 자리를 채울 타일이 있거나 남은 타일만으로 묶음이 될 때만 빼낼 수 있다.

    규칙을 어기고 빼낸 조커가 있으면 True. 함께 있던 타일과 같이 움직인 것은 빼낸 것이 아니다.
    """
    have = {(color(t), number(t)) for s in new for t in s if t < 104}
    for before in old:
        for j in before:
            if j < 104:
                continue
            after = next(s for s in new if j in s)
            if any(t < 104 and t in before for t in after):
                continue
            if splits([t for t in before if t != j]):
                continue
            colors, n = arrange(before)[2][j]
            if not any((c, n) in have for c in colors):
                return True
    return False
