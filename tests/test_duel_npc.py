"""브라우저에서 도는 장기, 체스 NPC가 서버 규칙과 어긋나지 않는지 node로 확인한다."""
import json
import random
import shutil
import subprocess
from pathlib import Path

import pytest

import games

pytestmark = pytest.mark.skipif(not shutil.which("node"), reason="node가 없음")


@pytest.fixture(scope="module")
def ask():
    p = subprocess.Popen(["node", Path(__file__).parent / "js" / "npc.mjs"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)

    def send(game, g, seat, level=0):
        p.stdin.write(json.dumps({"game": game, "view": g.view(seat), "seat": seat, "level": level}) + "\n")
        p.stdin.flush()
        return json.loads(p.stdout.readline())
    yield send
    p.stdin.close()
    p.wait(5)


def start(id, seed):
    cls = games.GAMES[id]
    g = cls(2, {o["id"]: o["default"] for o in cls.options}, random.Random(seed))
    rng = random.Random(seed)
    if id == "janggi":
        for _ in range(2):
            g.act(g.turn, {"type": "layout", "layout": rng.choice(["HEEH", "EHHE", "HEHE", "EHEH"])})
    return g, rng


@pytest.mark.parametrize("id", ["chess", "janggi"])
def test_same_moves_as_server(id, ask):
    for seed in range(12):
        g, rng = start(id, seed)
        for _ in range(90):
            if g.over:
                break
            mine = {(a, z) for a, to in g.moves.items() for z in to}
            if id == "janggi" and g.check is None:
                mine.add((127, 127))
            theirs = ask(id, g, g.turn)
            assert {tuple(m) for m in theirs} == mine, g.board
            moves = sorted(m for m in mine if m[0] != 127)
            if not moves:
                g.act(g.turn, {"type": "pass"})
                continue
            a, z = rng.choice(moves)
            g.act(g.turn, {"type": "move", "from": a, "to": z})


@pytest.mark.parametrize("id", ["chess", "janggi"])
def test_npc_plays_legally_and_answers(id, ask):
    g, _ = start(id, 5)
    for i in range(24):
        if g.over:
            break
        g.act(g.turn, ask(id, g, g.turn, 1 + i % 3))
    g, _ = start(id, 6)
    asker = g.turn
    g.act(asker, ask(id, g, asker, 1))
    g.act(asker, {"type": "offer", "kind": "undo"})
    assert g.bot_waiting() == [1 - asker]
    g.act(1 - asker, ask(id, g, 1 - asker, 3))
    assert g.offer is None and not g.past
