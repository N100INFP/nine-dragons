import random

import pytest

from games.base import Illegal
from games.janggi import Game, attacked, facing, initial, owner, points, targets, threatened


def new(**options):
    g = Game(2, {"first": "0", "bikjang": "draw", **options}, random.Random(1))
    g.act(1, {"type": "layout", "layout": "HEEH"})
    g.act(0, {"type": "layout", "layout": "EHHE"})
    return g


def board(**at):
    """board(K=(8, 4), ...) 대신 {"K84": ...} 꼴: 이름은 말+줄+칸."""
    b = ["."] * 90
    for spot in at["put"].split():
        b[int(spot[1]) * 9 + int(spot[2])] = spot[0]
    return "".join(b)


def place(g, put, side=0):
    g.board, g.side = board(put=put), side
    g.seen = [f"{g.board}{side}"]
    g.refresh()
    return g


def go(g, a, z):
    g.act(g.turn, {"type": "move", "from": int(a[0]) * 9 + int(a[1]), "to": int(z[0]) * 9 + int(z[1])})


def spots(b, a):
    return {f"{t // 9}{t % 9}" for t in targets(b, int(a[0]) * 9 + int(a[1]))}


def test_layout_order_and_orientation():
    g = Game(2, {"first": "0", "bikjang": "draw"}, random.Random(1))
    assert g.turn == 1  # 한이 먼저 고른다
    with pytest.raises(Illegal):
        g.act(0, {"type": "layout", "layout": "HEEH"})
    g.act(1, {"type": "layout", "layout": "HEHE"})
    g.act(0, {"type": "layout", "layout": "HEHE"})
    assert g.turn == 0
    assert g.board[81:] == "RHEA.AHER" and g.board[:9] == "reha.aehr"  # 서로 자기 쪽에서 본 모양
    assert points(g.board) == [72, 73.5]


def test_first_moves():
    g = new()
    # 졸 5개: 가장자리 2+2, 안쪽 3*3 = 13. 포는 넘을 말이 없어 못 움직인다
    assert sum(len(z) for a, z in g.moves.items() if g.board[a] == "P") == 13
    assert not any(g.board[a] == "C" for a in g.moves)


def test_cannon():
    b = board(put="K84 k14 C70 P72 c75 h77 C00 p02 r05")
    assert spots(b, "70") == {"73", "74"}  # 졸을 넘고, 포 앞에서 멈춘다
    assert spots(b, "00") == {"03", "04", "05"}
    # 궁성 대각선: 가운데 말을 넘어 귀에서 귀로
    assert "25" in spots(board(put="K84 k14 C03"), "03")
    assert "25" not in spots(board(put="K84 k04 c14 C03"), "03")
    assert "25" not in spots(board(put="K84 k04 C03"), "03")


def test_palace_lines():
    b = board(put="K84 k04 R25 P23 A73")
    assert {"14", "03"} <= spots(b, "25")
    assert "14" in spots(b, "23") and "33" not in spots(b, "23")
    assert spots(b, "73") == {"74", "83"}  # 73-84는 내 궁이 있다
    assert spots(board(put="K74 k04"), "74") == {"73", "75", "84"}  # 변의 가운데는 대각선이 없다


def test_horse_and_elephant_blocked():
    b = board(put="K84 k04 H55 E50")
    assert len(spots(b, "55")) == 8
    assert spots(b, "50") == {"22", "82", "33", "73"}
    b = board(put="K84 k04 H55 p45 E50 p31")
    assert not {"34", "36"} & spots(b, "55")
    assert "22" not in spots(b, "50") and "33" in spots(b, "50")


def test_threatened_agrees_with_moves():
    """빠른 장군 판정이 말의 움직임에서 바로 구한 답과 같은지 여러 판에서 본다."""
    rng, seen = random.Random(3), 0
    for _ in range(25):
        g = new()
        for _ in range(80):
            for king in "Kk":
                k = g.board.index(king)
                assert threatened(g.board, k) == attacked(g.board, k, 1 - owner(king)), g.board
            seen += g.check is not None
            if g.over:
                break
            if not g.moves:
                g.act(g.turn, {"type": "pass"})
                continue
            a = rng.choice(sorted(g.moves))
            g.act(g.turn, {"type": "move", "from": a, "to": rng.choice(g.moves[a])})
    assert seen > 10


def test_mate_and_forced_answer():
    g = place(new(), "K85 k03 R20 R81")
    go(g, "20", "00")  # 장군: 한 줄 내려가도 81의 차는 아직 멀다
    assert g.check == 3 and not g.over
    with pytest.raises(Illegal):
        g.act(1, {"type": "pass"})
    g = place(new(), "K85 k03 R20 R11")
    go(g, "20", "00")
    assert g.over and g.reason == "mate" and g.winners == [0]


def test_bikjang():
    for rule, winners in (("draw", []), ("score", [1])):
        g = place(new(bikjang=rule), "K85 k04 a05")
        go(g, "85", "84")
        assert not g.over and g.view(1)["bikjang"]
        g.act(1, {"type": "pass"})
        assert g.over and g.reason == "bikjang" and g.winners == winners
    g = place(new(bikjang="off"), "K85 k04")
    go(g, "85", "84")
    g.act(1, {"type": "pass"})
    assert not g.over
    assert not facing(initial(["HEEH", "HEEH"]))


def test_both_rest_ends_by_points():
    g = new()
    g.act(0, {"type": "pass"})
    g.act(1, {"type": "pass"})
    assert g.over and g.reason == "rest" and g.winners == [1]


def test_third_repetition_is_blocked():
    g = place(new(), "K85 k03 R70 r28")
    for a, z in (("70", "60"), ("28", "38"), ("60", "70"), ("38", "28"), ("70", "60"), ("28", "38"), ("60", "70")):
        go(g, a, z)
    assert 26 not in g.moves[35] and 44 in g.moves[35]


def test_undo_restores_everything():
    g = new()
    before = g.board
    go(g, "60", "61")
    g.act(0, {"type": "offer", "kind": "undo"})
    g.act(1, {"type": "answer", "yes": True})
    assert g.board == before and g.turn == 0 and len(g.seen) == 1 and g.last is None
