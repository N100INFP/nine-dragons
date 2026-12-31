"""NPC 단계끼리 붙여 본다: python tests/js/match.py janggi 5 4 [판 수] [시간을 몇 배 줄일지]"""
import json
import random
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parents[2]))
import games  # noqa: E402

id, high, low = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
count, haste = int(sys.argv[4]) if len(sys.argv) > 4 else 6, float(sys.argv[5]) if len(sys.argv) > 5 else 8


def game(n):
    cls = games.GAMES[id]
    g = cls(2, {**{o["id"]: o["default"] for o in cls.options}, "first": str(n % 2)}, random.Random(n))
    p = subprocess.Popen(["node", Path(__file__).parent / "npc.mjs"], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    while not g.over and len(g.past) < 220:
        s = g.turn
        p.stdin.write(json.dumps({"game": id, "view": g.view(s), "seat": s, "level": high if s == 0 else low, "haste": haste}) + "\n")
        p.stdin.flush()
        g.act(s, json.loads(p.stdout.readline()))
    p.stdin.close()
    return (g.winners[0] if g.winners else None), g.reason, len(g.past)


with ThreadPoolExecutor(4) as pool:
    results = list(pool.map(game, range(count)))
won = sum(w == 0 for w, _, _ in results)
print(id, f"{high}단계 {won}승 {sum(w is None for w, _, _ in results)}무 {sum(w == 1 for w, _, _ in results)}패 ({low}단계 상대)", [r[1:] for r in results])
