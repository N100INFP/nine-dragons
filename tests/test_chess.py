import random

import pytest

from games.base import Illegal
from games.chess import START, Game, attacked, dead, legal, moved


def new(**options):
    return Game(2, {"first": "0", **options}, random.Random(1))


def sq(name):
    return (8 - int(name[1])) * 8 + "abcdefgh".index(name[0])


def play(g, text):
    for m in text.split():
        action = {"type": "move", "from": sq(m[:2]), "to": sq(m[2:4])}
        if len(m) == 5:
            action["promo"] = m[4].upper()
        g.act(g.turn, action)
    return g


def perft(b, side, castle, ep, depth):
    """모든 갈래의 수. 널리 알려진 값과 비교해 규칙 전체를 확인한다."""
    from games.chess import RIGHTS
    if depth == 0:
        return 1
    total = 0
    for a, to in legal(b, side, castle, ep).items():
        for z in to:
            crowned = b[a] in "Pp" and z // 8 in (0, 7)
            for promo in "QRBN" if crowned else "Q":
                n, _ = moved(b, a, z, ep, promo)
                left = "".join(c for c in castle if c not in RIGHTS.get(a, "") + RIGHTS.get(z, ""))
                nep = (a + z) // 2 if b[a] in "Pp" and abs(a - z) == 16 else None
                total += perft("".join(n), 1 - side, left, nep, depth - 1)
    return total


def fen(text):
    board, side, castle, ep = text.split()[:4]
    for d in "12345678":
        board = board.replace(d, "." * int(d))
    return board.replace("/", ""), "wb".index(side), castle, None if ep == "-" else sq(ep)


@pytest.mark.parametrize("position, depth, count", [
    ("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -", 3, 8902),
    ("r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -", 2, 2039),
    ("8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -", 3, 2812),
    ("r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -", 3, 9467),
    ("rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -", 2, 1486),
])
def test_perft(position, depth, count):
    assert perft(*fen(position), depth) == count


def test_mate():
    g = play(new(), "f2f3 e7e5 g2g4 d8h4")
    assert (g.over, g.winners, g.reason) == (True, [1], "mate")


def test_stalemate_is_draw():
    g = play(new(), "e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6")
    assert (g.over, g.winners, g.reason) == (True, [], "stalemate")


def test_repetition_and_undo():
    g = play(new(), "g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1")
    assert not g.over
    g.act(0, {"type": "offer", "kind": "undo"})
    g.act(1, {"type": "answer", "yes": True})
    assert g.turn == 0 and len(g.past) == 6 and len(g.seen) == 7
    play(g, "f3g1 f6g8")
    assert g.over and g.reason == "repeat" and g.winners == []


def test_castling_and_promotion():
    g = play(new(), "e2e4 e7e5 g1f3 g8f6 f1c4 f8c5 e1g1")
    assert g.board[60:] == ".RK." and g.last["castle"] and g.castle == "kq"
    g = play(new(), "a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 h7h6 b7a8n")
    assert g.board[0] == "N" and g.last["promo"] == "N" and g.last["captured"] == "r"


def test_undo_goes_back_to_my_move():
    g = play(new(), "e2e4 e7e5")
    with pytest.raises(Illegal):
        g.act(0, {"type": "answer", "yes": True})
    g.act(0, {"type": "offer", "kind": "undo"})  # 내 차례에 무르면 두 수를 되돌린다
    with pytest.raises(Illegal):
        g.act(0, {"type": "answer", "yes": True})
    g.act(1, {"type": "answer", "yes": True})
    assert g.board == START and g.turn == 0 and g.last is None
    with pytest.raises(Illegal):
        g.act(1, {"type": "offer", "kind": "undo"})


def test_offer_refused_then_cleared_by_move():
    g = play(new(), "e2e4")
    g.act(0, {"type": "offer", "kind": "draw"})
    g.act(1, {"type": "answer", "yes": False})
    with pytest.raises(Illegal):
        g.act(0, {"type": "offer", "kind": "draw"})
    play(g, "e7e5")
    g.act(0, {"type": "offer", "kind": "draw"})
    g.act(1, {"type": "answer", "yes": True})
    assert g.over and g.winners == [] and g.reason == "agreed"


def test_stale_and_bad_moves():
    g = play(new(), "e2e4")
    for bad in ({"ply": 0, "from": 12, "to": 28}, {"from": 12, "to": 60}, {"from": "12", "to": 28}, {"from": 12, "to": 28, "promo": ["Q"]}):
        with pytest.raises(Illegal):
            g.act(1, {"type": "move", **bad})
    with pytest.raises(Illegal):
        g.act(0, {"type": "move", "from": 51, "to": 43})
    g.act(0, {"type": "resign"})
    assert g.winners == [1]


def test_dead_positions():
    assert dead("K" + "." * 62 + "k") and dead("KN" + "." * 61 + "k")
    assert not dead("KNN" + "." * 60 + "k") and not dead("KP" + "." * 61 + "k")
    assert dead("KB.b" + "." * 59 + "k") and not dead("KBb." + "." * 59 + "k")


def test_only_mover_sees_moves():
    g = new()
    assert g.view(0)["moves"] and not g.view(1)["moves"] and not g.view(None)["moves"]
    assert not attacked(g.board, 60, 1)
