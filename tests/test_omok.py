import random

import pytest

from games.base import Illegal
from games.omok import SIZE, Game


def new(**options):
    return Game(2, {"black": "first", "samsam": True, **options}, random.Random(1))


def at(x, y):
    return y * SIZE + x


def play(g, *points):
    for x, y in points:
        g.act(g.turn, {"type": "play", "at": at(x, y)})


def put(g, black=(), white=()):
    b = list(g.board)
    for c, points in (("0", black), ("1", white)):
        for x, y in points:
            b[at(x, y)] = c
    g.board = "".join(b)


def test_five_wins_and_line_is_shown():
    g = new()
    play(g, (3, 3), (0, 0), (4, 4), (1, 0), (5, 5), (2, 0), (6, 6), (3, 0), (7, 7))
    assert g.over and g.winners == [0]
    assert g.view(None)["line"] == [at(i, i) for i in range(3, 8)]


def test_line_does_not_wrap_around_edges():
    g = new()
    put(g, black=[(12, 3), (13, 3), (14, 3), (0, 4)])
    play(g, (1, 4))
    assert not g.over


def test_double_three_is_illegal_for_both():
    for color in (0, 1):
        g = new()
        g.to_move = color
        cross = [(6, 7), (8, 7), (7, 6), (7, 8)]
        put(g, **{("black", "white")[color]: cross})
        with pytest.raises(Illegal, match="쌍삼"):
            play(g, (7, 7))
        g.options["samsam"] = False
        play(g, (7, 7))


def test_blocked_or_four_three_is_allowed():
    g = new()
    put(g, black=[(6, 7), (8, 7), (7, 6), (7, 8)], white=[(5, 7)])
    play(g, (7, 7))
    g = new()
    put(g, black=[(5, 7), (6, 7), (8, 7), (7, 6), (7, 8)])
    play(g, (7, 7))


def test_split_three_counts():
    g = new()
    put(g, black=[(5, 7), (8, 7), (7, 6), (7, 8)])  # 가로는 한 칸 띈 3
    with pytest.raises(Illegal):
        play(g, (7, 7))


def test_five_beats_double_three():
    g = new()
    put(g, black=[(6, 7), (8, 7), (7, 6), (7, 8), (3, 3), (4, 4), (5, 5), (6, 6)])
    play(g, (7, 7))
    assert g.winners == [0]


def test_undo_needs_consent():
    g = new()
    play(g, (7, 7), (8, 8))
    g.act(0, {"type": "undo"})
    with pytest.raises(Illegal):
        g.act(0, {"type": "answer", "ok": True})
    g.act(1, {"type": "answer", "ok": False})
    with pytest.raises(Illegal):  # 거절당하면 한 수가 더 놓여야 한다
        g.act(0, {"type": "undo"})
    play(g, (9, 9))
    g.act(0, {"type": "undo"})
    g.act(1, {"type": "answer", "ok": True})
    assert g.turn == 0 and g.count == 2 and g.board[at(9, 9)] == "."
    g.act(0, {"type": "undo"})  # 내 차례에 부탁하면 상대 수까지 두 수
    g.act(1, {"type": "answer", "ok": True})
    assert g.count == 0 and set(g.board) == {"."}


def test_turns_and_resign():
    g = new()
    with pytest.raises(Illegal):
        g.act(1, {"type": "play", "at": 0})
    for bad in (-1, 225, "3", True, None, 1.0):
        with pytest.raises(Illegal):
            g.act(0, {"type": "play", "at": bad})
    g.act(1, {"type": "resign"})
    assert g.over and g.winners == [0]


def test_full_board_is_a_draw():
    g = new(samsam=False)
    g.board = "." + "".join("01"[(i % 15 + 2 * (i // 15)) // 2 % 2] for i in range(1, 225))
    g.act(0, {"type": "play", "at": 0})
    assert g.over and g.winners == []
