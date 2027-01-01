import copy
import random

import pytest

from games.baduk import Game, group
from games.base import Illegal


def new(**options):
    return Game(2, {"black": "first", "size": 9, "handicap": 0, **options}, random.Random(1))


def play(g, *points):
    for p in points:
        g.act(g.turn, {"type": "pass"} if p is None else {"type": "play", "at": p[1] * g.size + p[0]})


def draw(g, *rows):
    g.board = "".join(rows).ljust(g.size ** 2, ".")


def test_capture():
    g = new()
    play(g, (1, 0), (0, 0), (0, 1))
    assert g.board[0] == "." and g.caps == (1, 0)


def test_suicide_is_illegal_but_capturing_is_not():
    g = new()
    draw(g, ".1.......", "1........")
    with pytest.raises(Illegal, match="활로"):
        play(g, (0, 0))
    draw(g, ".10......", "10.......", "0........")
    play(g, (0, 0))
    assert g.caps == (2, 0) and g.board[0] == "0"


def test_ko():
    g = new()
    draw(g, ".01......", "01.1.....", ".01......")
    play(g, (2, 1))
    assert g.caps == (1, 0) and g.ko == 10
    with pytest.raises(Illegal, match="패"):
        play(g, (1, 1))
    play(g, (8, 8), (7, 8), (1, 1))
    assert g.caps == (1, 1)


def finished():
    g = new()
    draw(g, *["...01...."] * 9)
    play(g, (0, 0), (8, 0))  # 서로 집 안에 하나씩: 백 돌은 자기 집, 흑 돌도 자기 집
    return g


def test_scoring():
    g = finished()
    b = list(g.board)
    b[2 * 9 + 7] = "0"  # 백집 안의 죽은 흑 돌
    g.board = "".join(b)
    play(g, None)
    g.act(g.turn, {"type": "pass", "dead": [25, 25, -1, 999, "x", 0.5]})
    assert g.scoring and g.turn is None and g.dead == {25}
    s = g.view(0)["score"]
    assert s["area"] == [26, 35] and s["prisoners"] == [0, 1] and s["total"] == [26, 42.5]
    with pytest.raises(Illegal):
        play(g, (4, 4))
    g.act(0, {"type": "agree", "dead": [25]})
    g.act(1, {"type": "dead", "at": 25})
    assert g.agreed == [False, False]
    with pytest.raises(Illegal):
        g.act(0, {"type": "agree", "dead": [25]})
    g.act(1, {"type": "dead", "at": 25})
    g.act(0, {"type": "agree", "dead": [25]})
    g.act(1, {"type": "agree", "dead": [25]})
    assert g.over and g.winners == [1] and g.reason == "score"
    assert g.view(None)["score"]["total"] == [26, 42.5]


def test_resume_after_dispute():
    g = finished()
    play(g, None, None)
    g.act(0, {"type": "resume"})
    assert g.turn == 0 and g.passes == 0 and g.view(1)["actor"] == 0
    play(g, (1, 1))


def test_undo_restores_captures_and_ko():
    g = new()
    draw(g, ".01......", "01.1.....", ".01......")
    before = copy.deepcopy(g)
    play(g, (2, 1))
    g.act(0, {"type": "undo"})
    g.act(1, {"type": "answer", "ok": True})
    assert (g.board, g.caps, g.ko, g.to_move) == (before.board, before.caps, before.ko, 0)


@pytest.mark.parametrize("size,asked,placed", [(9, 2, 2), (9, 9, 5), (13, 6, 6), (19, 7, 7), (19, 8, 8), (19, 9, 9)])
def test_handicap(size, asked, placed):
    g = new(size=size, handicap=asked)
    assert g.board.count("0") == placed and g.turn == 1 and g.komi == 0.5


def test_npc_is_asked_for_undo_and_scoring():
    g = new()
    play(g, (4, 4), (2, 2))
    g.act(0, {"type": "undo"})
    assert g.bot_waiting() == [1]
    g.act(1, {"type": "answer", "ok": True})
    assert g.bot_waiting() == [0]
    play(g, None, None)
    assert g.bot_waiting() == [0, 1]
    g.act(1, {"type": "agree", "dead": []})
    assert g.bot_waiting() == [0]


def test_empty_board_has_no_territory_and_random_play_is_safe():
    g = new()
    play(g, None, None)
    assert g.score()["area"] == [0, 0]
    rng = random.Random(3)
    g = new()
    for _ in range(400):
        if g.scoring:
            break
        try:
            play(g, (rng.randrange(9), rng.randrange(9)))
        except Illegal:
            pass
        for s in (None, 0, 1):
            g.view(s)
    assert all(g.board[i] == "." or group(g.board, 9, i)[1] for i in range(81))
