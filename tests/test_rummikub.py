import base64
import copy
import json
import random
import shutil
import subprocess
import time
from pathlib import Path

import pytest

from games._rummikub_bot import solve
from games._rummikub_sets import arrange
from games.base import Illegal
from games.rummikub import Game

J, K = 104, 105


def t(c, n, copy=0):
    return c * 26 + copy * 13 + n - 1


def run(c, a, b, copy=0):
    return [t(c, n, copy) for n in range(a, b + 1)]


def game(hand, table=(), opened=True, clock=0, players=2):
    g = Game(players, {"clock": clock}, random.Random(1))
    g.turn, g.hands[0], g.table, g.opened[0] = 0, list(hand), [list(s) for s in table], opened
    gone = {*hand, *(x for s in table for x in s)}
    rest = [x for x in range(106) if x not in gone]
    random.Random(2).shuffle(rest)
    for s in range(1, players):
        g.hands[s] = [rest.pop() for _ in range(14)]
    g.pool = rest
    return g


def play(g, *sets):
    g.act(0, {"type": "play", "table": [list(s) for s in sets]})


def test_deal():
    g = Game(4, {"clock": 60}, random.Random(3))
    assert sorted(g.pool + sum(g.hands, [])) == list(range(106))
    assert [len(h) for h in g.hands] == [14] * 4


def test_sets():
    assert arrange(run(0, 3, 5))[1] == 12
    assert arrange([t(0, 7), t(1, 7), t(2, 7), t(3, 7)])[1] == 28
    assert arrange([t(0, 7), t(0, 7, 1), t(2, 7)]) is None  # 같은 색이 겹침
    assert arrange([t(0, 12), t(0, 13), t(0, 1)]) is None  # 13 다음은 1이 아니다
    assert arrange([t(0, 1), t(0, 2)]) is None
    assert arrange([t(0, 1), t(1, 2), t(0, 3)]) is None
    assert arrange([t(0, 4), J, t(0, 6)])[0] == [t(0, 4), J, t(0, 6)]
    assert arrange([t(0, 8), t(0, 9), J])[1] == 27
    assert arrange([t(0, 12), t(0, 13), J])[0] == [J, t(0, 12), t(0, 13)]
    assert arrange([t(0, 7), t(1, 7), t(2, 7), t(3, 7), J]) is None


def test_opening():
    low, high = run(0, 1, 3), run(1, 10, 12)
    g = game([*low, *high, t(2, 9)], [run(1, 7, 9)], opened=False)
    with pytest.raises(Illegal, match="6점"):
        play(copy.deepcopy(g), run(1, 7, 9), low)
    with pytest.raises(Illegal, match="내 타일만"):
        play(copy.deepcopy(g), [*run(1, 7, 9), *high])
    play(g, run(1, 7, 9), low, high)
    assert g.opened[0] and g.turn == 1 and g.hands[0] == [t(2, 9)]


def test_rearranging():
    g = game([t(0, 4, 1), t(3, 1)], [run(0, 1, 7)])
    for bad in ([run(0, 1, 7)], [run(0, 1, 6) + [t(0, 4, 1)]], [[*run(0, 1, 4)], run(0, 5, 7), [t(3, 1)]],
                [run(0, 1, 7), run(2, 1, 3)], [run(0, 1, 7), run(0, 1, 7)], None, [5], [["x"]], [[True, 2, 3]]):
        with pytest.raises(Illegal):
            copy.deepcopy(g).act(0, {"type": "play", "table": bad})
    play(g, run(0, 1, 4), [t(0, 4, 1), *run(0, 5, 7)])
    assert g.last["mixed"] and g.hands[0] == [t(3, 1)]


def test_joker_needs_a_replacement():
    old = [[t(0, 3), J, t(0, 5)], [t(1, 3), t(2, 3), t(3, 3)], [t(1, 5), t(2, 5), t(3, 5)]]
    hand = [t(1, 9), t(1, 10), t(0, 4), t(3, 13)]
    with pytest.raises(Illegal, match="조커"):
        play(game(hand, old), [*old[1], t(0, 3)], [*old[2], t(0, 5)], [t(1, 9), t(1, 10), J])
    g = game(hand, old)
    play(g, run(0, 3, 5), old[1], old[2], [t(1, 9), t(1, 10), J])
    assert g.hands[0] == [t(3, 13)]
    # 셋뿐인 같은 숫자 묶음은 빠진 두 색 어느 쪽으로도 바꿀 수 있다
    g = game([t(3, 8), t(0, 1), t(0, 2), t(3, 13)], [[t(0, 8), t(1, 8), J]])
    play(g, [t(0, 8), t(1, 8), t(3, 8)], [t(0, 1), t(0, 2), J])
    # 조커 없이도 묶음이 되면 그냥 빼도 된다
    g = game([t(2, 1), t(2, 2), t(3, 13)], [[*run(0, 3, 5), J]])
    play(g, run(0, 3, 5), [t(2, 1), t(2, 2), J])


def test_winning_scores():
    g = game(run(0, 1, 3), players=3)
    g.hands[1], g.hands[2] = [J, t(1, 5)], [t(2, 9)]
    play(g, run(0, 1, 3))
    assert g.over and g.winners == [0] and g.scores == [44, -35, -9]
    assert g.view(None)["hands"]


def test_empty_pool_ends_when_nobody_can_play():
    g = game([t(0, 1)])
    g.pool, g.hands[1] = [], [t(1, 13)]
    g.act(0, {"type": "draw"})
    assert not g.over
    g.act(1, {"type": "draw"})
    assert g.over and g.winners == [0] and g.scores == [12, -12]


def test_drawn_tile_is_secret():
    g = game([t(0, 1)])
    g.act(0, {"type": "draw"})
    assert len(g.hands[0]) == 2 and g.turn == 1
    assert g.view(0)["last"]["drawn"] == g.hands[0][1:]
    assert "drawn" not in g.view(1)["last"] and "drawn" not in g.view(None)["last"]
    assert g.view(1)["hands"] is None


def test_clock(monkeypatch):
    now = [1000.0]
    monkeypatch.setattr(time, "time", lambda: now[0])
    g = game([t(0, 1)], clock=60)
    g.since = now[0]
    late = {"type": "timeout", "no": 0, "messy": True}
    g.act(0, late)
    assert g.turn == 0  # 아직 시간이 남았다
    now[0] += 60
    other = copy.deepcopy(g)
    g.act(0, late)
    assert len(g.hands[0]) == 4 and g.turn == 1  # 맞추다 말았으면 벌로 셋
    g.act(1, late)
    assert g.turn == 1  # 늦게 온 같은 알림
    other.act(1, late)
    assert len(other.hands[0]) == 2
    other.act(1, {"type": "timeout", "no": 1})
    now[0] += 500
    other.act(0, {"type": "timeout", "no": 1})
    assert other.turn == 1 and other.left() == 60


def test_solver_against_known_tables():
    """올바른 바닥에서 몇 개를 손으로 옮겨도 모두 다시 낼 수 있어야 한다."""
    rng = random.Random(5)
    for _ in range(40):
        deck, sets = list(range(106)), []
        for _ in range(60):
            pick = rng.sample(deck, rng.choice((3, 3, 4)))
            if rng.random() < 0.5:
                c, n, k = rng.randrange(4), rng.randint(1, 10), rng.randrange(2)
                pick = run(c, n, n + rng.randint(2, 3), k) if n < 10 else run(c, n, n + 2, k)
            else:
                n = rng.randint(1, 13)
                pick = [t(c, n, rng.randrange(2)) for c in rng.sample(range(4), rng.choice((3, 4)))]
            if rng.random() < 0.15 and J in deck:
                pick[0] = J
            if set(pick) <= set(deck) and arrange(pick):
                sets.append(pick)
                deck = [x for x in deck if x not in pick]
        flat = [x for s in sets for x in s]
        hand = rng.sample(flat, min(8, len(flat)))
        score, found = solve([x for x in flat if x not in hand], hand)
        assert sorted(x for s in found for x in s) == sorted(flat)
        assert all(map(arrange, found))


def test_npc_rearranges():
    g = game([t(0, 4, 1)], [run(0, 1, 7)])
    for level, wins in ((2, False), (5, True)):
        trial = copy.deepcopy(g)
        trial.act(0, copy.deepcopy(g).bot(0, level, random.Random(1), 0))
        assert trial.over == wins


@pytest.mark.skipif(not shutil.which("node"), reason="node가 없음")
def test_browser_judges_the_same_sets():
    rng = random.Random(9)
    cases = [rng.sample([x for x in range(106) if x >= 104 or x // 26 < 2 and x % 13 < 5], rng.randint(3, 5)) for _ in range(3000)]
    path = Path(__file__).parent.parent / "static/games/rummikub/sets.js"
    code = f"""import {{ arrange, settle }} from {json.dumps("data:text/javascript;base64," + base64.b64encode(path.read_bytes()).decode())};
    const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
    console.log(JSON.stringify({json.dumps(cases)}.map((c) => [arrange(c), same(c, settle(c).flat())])));
    console.log(JSON.stringify([settle([0, 1, 2, 3, 4, 5, 6, 16]), settle([0, 1, 2, 4, 5, 6])]));"""
    out = subprocess.run(["node", "--input-type=module", "-e", code], capture_output=True, text=True, check=True).stdout.splitlines()
    for case, (found, kept) in zip(cases, json.loads(out[0]), strict=True):
        mine = arrange(case)
        assert kept and (found and (found["order"], found["points"])) == (mine and mine[:2]), case
    assert json.loads(out[1]) == [[[0, 1, 2, 3], [16, 4, 5, 6]], [[0, 1, 2], [4, 5, 6]]]


def test_arranging_is_shown_without_the_numbers():
    g = game([t(0, 4, 1), t(3, 1)], [run(0, 1, 7)])
    draft = [run(0, 1, 4), [t(0, 4, 1), *run(0, 5, 7)], []]
    g.act(1, {"type": "arrange", "table": draft})
    assert g.view(0)["draft"] is None  # 차례가 아니면 버린다
    with pytest.raises(Illegal):
        copy.deepcopy(g).act(0, {"type": "arrange", "table": [run(0, 1, 6)]})
    g.act(0, {"type": "arrange", "table": draft})
    assert g.view(0)["draft"] == draft[:2]
    for other in (1, None):
        assert g.view(other)["draft"] == [run(0, 1, 4), [*run(0, 5, 7), -1]]
        assert str(t(0, 4, 1)) not in json.dumps(g.view(other)["draft"]).replace("[", " ").replace(",", " ").replace("]", " ").split()
    assert g.table == [run(0, 1, 7)] and g.count == 0
    g.act(0, {"type": "draw"})
    assert g.view(1)["draft"] is None


def test_learner_gets_one_more_minute(monkeypatch):
    monkeypatch.setattr(time, "time", lambda: 1000.0)
    g = game([t(0, 1)], opened=False, clock=60)
    g.since = 1000.0
    for _ in range(2):
        g.act(0, {"type": "more"})
    assert g.left() == 120
