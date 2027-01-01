"""원카드 NPC. 자기 손패, 남의 장수, 지금까지 나온 카드만 보고 정한다.

  1 아무 카드나 내고 가끔 낼 수 있어도 먹는다. 아주 늦게 외친다
  2 낼 수 있는 카드 가운데 아무거나 낸다
  3 다음에 이어 낼 카드를 헤아리지만 자주 흔들린다
  4 공격 카드와 7을 아꼈다가 상대가 얼마 안 남았을 때 쓴다
  5 모르는 카드를 여러 번 상상해 끝까지 두어 보고 가장 자주 이긴 수를 고른다
"""
RANKS = ("A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K")
DECK = [s + r for s in "SHDC" for r in RANKS] + ["X1", "X2"]
DAMAGE = {"X1": 5, "X2": 7, "SA": 5, **{s + "A": 3 for s in "HDC"}, **{s + "2": 2 for s in "SHDC"}}
COLOR = {"S": 1, "C": 1, "H": 2, "D": 2}
RANK = {c: "X" if c[0] == "X" else c[1:] for c in DECK}
POWER = {"2": 1, "A": 2, "X": 3}
PLAYOUTS = 300


def _fits(card, top, suit, attacked, shield):
    rank, top_rank = RANK[card], RANK[top]
    if attacked:
        if rank == "3":
            return shield and top_rank == "2" and card[0] == suit
        if POWER.get(rank, 0) < POWER[top_rank]:
            return False  # 더 약한 공격으로는 못 막는다
    if rank == "X":
        return top_rank == "X" or COLOR[suit] == int(card[1])
    if top_rank == "X":
        return COLOR[card[0]] == int(top[1])
    return card[0] == suit or rank == top_rank


_table = {}


def allowed(top, suit, attacked, shield):
    """이 상황에서 낼 수 있는 카드 전부. 몇백 가지뿐이라 기억해 둔다."""
    key = top, suit, attacked, shield
    if key not in _table:
        _table[key] = frozenset(c for c in DECK if _fits(c, top, suit, attacked, shield))
    return _table[key]


def fits(card, top, suit, attacked, shield):
    return card in allowed(top, suit, attacked, shield)


def reaction(level, luck, mine):
    """한 장 남은 사람이 생긴 뒤 외치기까지 걸리는 시간(초)."""
    base = {1: 4.6, 2: 3.7, 3: 2.9, 4: 2.3, 5: 1.8}[level]
    return base * (0.75 + 0.5 * luck) + (0 if mine else 0.5)


def best_suit(hand, rng=None):
    counts = {s: 0 for s in "SHDC"}
    for c in hand:
        if c[0] != "X":
            counts[c[0]] += 1
    return max(counts, key=lambda s: (counts[s], rng.random() if rng else 0))


def play(card, hand, rng):
    rest = [c for c in hand if c != card]
    action = {"type": "play", "card": card, "force": 2 if card in DAMAGE else rng.choice((0, 1, 1))}
    if RANK[card] == "7":
        action["suit"] = best_suit(rest, rng) if rest else card[0]
    return action


KEEP = {"7": 3.0, "X": 3.2, "A": 2.4, "2": 1.6, "J": 0.9, "Q": 0.7, "3": 0.6}


def value(card, hand, threat, shield):
    """카드를 내는 것이 얼마나 좋은가. threat는 다음 사람의 손패 수."""
    rest = [c for c in hand if c != card]
    if not rest:
        return 100
    rank = RANK[card]
    suit = best_suit(rest) if rank == "7" else card[0]
    follow = sum(c in allowed(card, suit, False, shield) for c in rest)
    score = min(follow, 4) * 0.9 - KEEP.get(rank, 0)
    if rank == "K":
        score += 2.5 if follow else -2
    if threat <= 3:
        score += {"2": 2, "A": 3, "X": 4, "J": 2, "Q": 1}.get(rank, 0) * (4 - threat) * 0.7
    return score


def choose(game, seat, level, rng):
    hand, options = game.hands[seat], game.playable(seat)
    if not options or (level == 1 and rng.random() < 0.25):
        return {"type": "draw"}
    if level <= 2:
        return play(rng.choice(options), hand, rng)
    if level == 5:
        return dream(game, seat, options, rng)
    threat, shield = len(game.hands[game.next_seat(seat)]), game.options["shield"]
    blur = 3.5 if level == 3 else 0.2
    return play(max(options, key=lambda c: value(c, hand, threat, shield) + rng.gauss(0, blur)), hand, rng)


def dream(game, seat, options, rng):
    """모르는 카드를 무작위로 나눠 놓고 끝까지 빠르게 두어 본다."""
    hand = game.hands[seat]
    moves = []
    for c in options:
        if RANK[c] == "7":
            rest = [x for x in hand if x != c]
            moves += [(c, s) for s in sorted({x[0] for x in rest if x[0] != "X"}) or [c[0]]]
        else:
            moves.append((c, c[0]))
    moves.append((None, None))
    if len(moves) == 2 and len(hand) == 1:
        return play(options[0], hand, rng)
    seen = {*hand, *game.pile}
    hidden = [c for c in DECK if c not in seen]
    left = [len(h) for h in game.hands]
    wins = [0.0] * len(moves)
    for _ in range(max(6, PLAYOUTS // len(moves))):
        rng.shuffle(hidden)
        at, hands = 0, []
        for s, n in enumerate(left):
            if s == seat:
                hands.append(hand)
            else:
                hands.append(hidden[at:at + n])
                at += n
        for i, move in enumerate(moves):
            wins[i] += playout(game, seat, [list(h) for h in hands], hidden[at:], move, rng)
    threat, shield = left[game.next_seat(seat)], game.options["shield"]
    rounds = max(6, PLAYOUTS // len(moves))
    # 상상한 횟수가 적으므로 4단계의 눈대중을 조금 섞는다.
    score = [w / rounds + (0.02 * value(c, hand, threat, shield) if c else -0.06) for w, (c, _) in zip(wins, moves)]
    card, suit = moves[score.index(max(score))]
    if card is None:
        return {"type": "draw"}
    action = play(card, hand, rng)
    if "suit" in action:
        action["suit"] = suit
    return action


ORDER = {"K": 0, "J": 2, "Q": 2, "3": 2, "2": 3, "A": 4, "7": 5, "X": 6}
RUSH = {"X": 0, "A": 0, "2": 0, "J": 1, "K": 1, "Q": 2, "7": 4}


def playout(game, me, hands, deck, move, rng):
    """이긴 정도(0~1). 오래 걸리면 손패 수로 어림한다."""
    top, suit, stack, way, n = game.pile[-1], game.suit, game.stack, game.dir, game.players
    shield, bust = game.options["shield"], game.options["bust"] or 99
    out, pile = set(game.out), game.pile[:-1]
    turn, first = me, True
    for _ in range(45):
        hand = hands[turn]
        if first:
            card, pick, first = move[0], move[1], False
        else:
            ok = allowed(top, suit, stack > 0, shield)
            can = [c for c in hand if c in ok]
            card = pick = None
            if can:
                if len(can) > 1:
                    near = (turn + way) % n
                    table = RUSH if near not in out and len(hands[near]) <= 2 else ORDER
                    card = min(can, key=lambda c: table.get(RANK[c], 1) + rng.random())
                else:
                    card = can[0]
        steps = 1
        if card is None:
            need, stack = stack or 1, 0
            while need > 0:
                if not deck:
                    deck, pile = pile, []
                    rng.shuffle(deck)
                    if not deck:
                        break
                hand.append(deck.pop())
                need -= 1
            if len(hand) >= bust:
                out.add(turn)
                pile += hand
                hands[turn] = []
                if turn == me:
                    return 0.0
                if len(out) == n - 1:
                    return 1.0
        else:
            hand.remove(card)
            pile.append(top)
            top, rank = card, RANK[card]
            suit = (pick or best_suit(hand)) if rank == "7" else card[0]
            if not hand:
                return 1.0 if turn == me else 0.0
            if card in DAMAGE:
                stack += DAMAGE[card]
            elif rank == "3":
                stack = 0
            elif rank == "K":
                steps = 0
            elif rank == "J":
                steps = 2
            elif rank == "Q":
                way = -way
                if n - len(out) == 2:
                    steps = 0
        for _ in range(steps):
            turn = (turn + way) % n
            while turn in out:
                turn = (turn + way) % n
    others = [1 / (1 + len(h)) for s, h in enumerate(hands) if s not in out and s != me]
    mine = 1 / (1 + len(hands[me]))
    return mine / (mine + sum(others))
