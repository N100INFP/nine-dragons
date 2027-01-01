"""체스 규칙. 칸은 0(a8)부터 63(h1)까지, 흰색이 진영 0이다."""
from ._duel import Duel, first_option, owner
from .base import Illegal

START = "rnbqkbnr" + "p" * 8 + "." * 32 + "P" * 8 + "RNBQKBNR"
ROOK = [(-1, 0), (1, 0), (0, -1), (0, 1)]
BISHOP = [(-1, -1), (-1, 1), (1, -1), (1, 1)]
KNIGHT = [(-2, -1), (-2, 1), (-1, -2), (-1, 2), (1, -2), (1, 2), (2, -1), (2, 1)]
# 이 칸에서 말이 떠나거나 잡히면 캐슬링할 권리가 사라진다
RIGHTS = {0: "q", 7: "k", 4: "kq", 56: "Q", 63: "K", 60: "KQ"}


def rays(steps, slide):
    table = []
    for s in range(64):
        lines = []
        for dr, dc in steps:
            r, c, line = s // 8 + dr, s % 8 + dc, []
            while 0 <= r < 8 and 0 <= c < 8:
                line.append(r * 8 + c)
                if not slide:
                    break
                r, c = r + dr, c + dc
            if line:
                lines.append(line)
        table.append(lines)
    return table


LINES = {
    "N": rays(KNIGHT, False), "K": rays(ROOK + BISHOP, False),
    "R": rays(ROOK, True), "B": rays(BISHOP, True), "Q": rays(ROOK + BISHOP, True),
}
PAWN_HITS = [rays([(-1, -1), (-1, 1)], False), rays([(1, -1), (1, 1)], False)]


def attacked(b, s, by):
    """진영 by가 s를 공격하는가."""
    def mine(p):
        return p if by == 0 else p.lower()
    for kind, group in (("N", "N"), ("K", "K"), ("R", "RQ"), ("B", "BQ")):
        hit = mine(group)
        for line in LINES[kind][s]:
            for t in line:
                if b[t] != ".":
                    if b[t] in hit:
                        return True
                    break
    return any(b[line[0]] == mine("P") for line in PAWN_HITS[1 - by][s])


def pseudo(b, side, castle, ep):
    for s, p in enumerate(b):
        if owner(p) != side:
            continue
        kind = p.upper()
        if kind == "P":
            d = -8 if side == 0 else 8
            if b[s + d] == ".":
                yield s, s + d
                if s // 8 == (6 if side == 0 else 1) and b[s + 2 * d] == ".":
                    yield s, s + 2 * d
            for (t,) in PAWN_HITS[side][s]:
                if owner(b[t]) == 1 - side or t == ep:
                    yield s, t
            continue
        for line in LINES[kind][s]:
            for t in line:
                if owner(b[t]) != side:
                    yield s, t
                if b[t] != ".":
                    break
        if kind == "K":
            for right, way, empty in (("K", 1, (1, 2)), ("Q", -1, (-1, -2, -3))):
                if (right if side == 0 else right.lower()) in castle and all(b[s + e] == "." for e in empty):
                    if not any(attacked(b, s + k * way, 1 - side) for k in range(3)):
                        yield s, s + 2 * way


def moved(b, a, z, ep, promo="Q"):
    """수를 둔 뒤의 판(리스트)과 잡힌 칸."""
    n = list(b)
    p, side = n[a], owner(n[a])
    taken = z if n[z] != "." else None
    n[z], n[a] = p, "."
    if p in "Pp":
        if z == ep:
            taken = z + (8 if side == 0 else -8)
            n[taken] = "."
        elif z // 8 in (0, 7):
            n[z] = promo if side == 0 else promo.lower()
    elif p in "Kk" and abs(z - a) == 2:
        corner = z + 1 if z > a else z - 2
        n[(a + z) // 2], n[corner] = n[corner], "."
    return n, taken


def legal(b, side, castle, ep):
    king = "K" if side == 0 else "k"
    result = {}
    for a, z in pseudo(b, side, castle, ep):
        n, _ = moved(b, a, z, ep)
        if not attacked(n, n.index(king), 1 - side):
            result.setdefault(a, []).append(z)
    return result


def dead(b):
    """어느 쪽도 이길 수 없는 말 구성."""
    rest = [(p.upper(), (s // 8 + s % 8) % 2) for s, p in enumerate(b) if p not in ".Kk"]
    if len(rest) <= 1:
        return all(p in "BN" for p, _ in rest)
    return all(p == "B" for p, _ in rest) and len({c for _, c in rest}) == 1


class Game(Duel):
    title = "체스"
    based_on = "체스"
    summary = "킹을 피할 곳 없이 몰아넣으면 이겨요."
    category, minutes = "classic", 30
    options = [first_option("흰색(먼저)")]

    def begin(self):
        self.restore((START, 0, "KQkq", None, 0))
        self.seen = [self.key()]

    def restore(self, state):
        self.board, self.side, self.castle, self.ep, self.half = state
        self.moves = legal(self.board, self.side, self.castle, self.ep)
        if self.past or hasattr(self, "seen"):
            self.seen = self.seen[: len(self.past) + 1]

    def snapshot(self):
        return self.board, self.side, self.castle, self.ep, self.half

    def key(self):
        """같은 모양인지 비교할 때 쓴다. 앙파상은 실제로 잡을 수 있을 때만 다르게 본다."""
        ep = self.ep if any(self.board[a] in "Pp" and self.ep in to for a, to in self.moves.items()) else None
        return f"{self.board} {self.side} {self.castle} {ep}"

    def special(self, seat, action):
        if action.get("type") != "move":
            return False
        a, z, promo = action.get("from"), action.get("to"), action.get("promo", "Q")
        if type(a) is not int or type(z) is not int or z not in self.moves.get(a, ()):
            raise Illegal("그곳으로는 갈 수 없어요.")
        if promo not in ("Q", "R", "B", "N"):
            raise Illegal("무엇으로 바꿀지 골라 주세요.")
        b, piece, side = self.board, self.board[a], self.side
        n, taken = moved(b, a, z, self.ep, promo)
        crowned = piece in "Pp" and z // 8 in (0, 7)
        self.record({
            "from": a, "to": z, "piece": piece, "side": side, "taken": taken,
            "captured": b[taken] if taken is not None else None,
            "promo": promo if crowned else None,
            "castle": piece in "Kk" and abs(a - z) == 2,
            "power": self.power(action),
        })
        self.castle = "".join(c for c in self.castle if c not in RIGHTS.get(a, "") + RIGHTS.get(z, ""))
        self.ep = (a + z) // 2 if piece in "Pp" and abs(a - z) == 16 else None
        self.half = 0 if piece in "Pp" or taken is not None else self.half + 1
        self.board, self.side = "".join(n), 1 - side
        self.moves = legal(self.board, self.side, self.castle, self.ep)
        self.seen.append(self.key())
        if not self.moves:
            self.finish(side, "mate") if self.checked() is not None else self.finish(None, "stalemate")
        elif dead(self.board):
            self.finish(None, "dead")
        elif self.seen.count(self.seen[-1]) >= 3:
            self.finish(None, "repeat")
        elif self.half >= 100:
            self.finish(None, "fifty")
        return True

    def checked(self):
        k = self.board.index("K" if self.side == 0 else "k")
        return k if attacked(self.board, k, 1 - self.side) else None

    def board_view(self, seat):
        return {
            "board": self.board,
            "to_move": self.side,
            "castle": self.castle,
            "ep": self.ep,
            "half": self.half,
            "moves": self.moves if seat is not None and seat == self.turn else {},
            "check": self.checked(),
            # 되풀이를 피하려는 컴퓨터가 본다. 되돌릴 수 없는 수 앞은 필요 없다
            "seen": self.seen[-self.half - 1:],
        }
