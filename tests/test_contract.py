"""등록된 모든 게임이 공통 약속을 지키는지 확인한다. 새 게임도 자동으로 검사된다."""
import copy
import json
import pickle
import random
from pathlib import Path

import pytest

import games
from games.base import Illegal

STATIC = Path(__file__).parent.parent / "static" / "games"


def test_all_games_load():
    assert not games.FAILED


@pytest.mark.parametrize("id", games.GAMES)
def test_contract(id, monkeypatch):
    monkeypatch.setattr("time.time", lambda: 1000.0)  # 남은 시간을 보여 주는 게임도 같은 화면이 나오게
    cls = games.GAMES[id]
    assert cls.title and cls.summary
    assert cls.category in games.CATEGORIES and cls.minutes > 0  # 게임 목록을 나누는 기준
    for file in ("game.js", "style.css", "icon.svg"):
        assert (STATIC / id / file).is_file(), file
    if (STATIC / id / "guide.js").exists():
        guide = (STATIC / id / "guide.js").read_text()
        assert all(f"export const {part} =" in guide for part in ("core", "tutorial", "tips"))
    options = {o["id"]: o["default"] for o in cls.options}
    low, high = cls.player_range(options)
    assert 1 <= low <= high
    for players in range(low, high + 1):
        g = cls(players, dict(options), random.Random(7))
        assert not g.over
        for seat in [None, *range(players)]:
            json.dumps(g.view(seat), allow_nan=False)
        assert pickle.loads(pickle.dumps(g)).view(0) == g.view(0)  # 배포해도 판이 이어지는지
        for junk in ({}, {"type": None}, {"type": "없는 행동"}, {"type": ["x"]}):
            for seat in range(players):
                with pytest.raises(Illegal):
                    copy.deepcopy(g).act(seat, junk)


@pytest.mark.parametrize("level", [1, 5])
@pytest.mark.parametrize("id", [i for i, g in games.GAMES.items() if g.has_bots()])
def test_bots_can_finish_a_game(id, level):
    """NPC끼리 한 판을 끝낼 수 있는지 본다. 브라우저에서 생각하는 게임은 파일만 확인한다."""
    cls = games.GAMES[id]
    if cls.bot_in_browser:
        assert (STATIC / id / "ai.js").is_file()
        return
    options, rng = {o["id"]: o["default"] for o in cls.options}, random.Random(level)
    g = cls(cls.player_range(options)[0], options, rng)
    for _ in range(5000):
        if g.over:
            marks = g.ranking()
            if marks is not None:  # 순위표: 이긴 사람이 가장 앞이어야 한다
                assert len(marks) == cls.player_range(options)[0] and all(isinstance(text, str) for _, text in marks)
                best = max(key for key, _ in marks)
                assert not g.winners or set(g.winners) <= {i for i, (key, _) in enumerate(marks) if key == best}
            return
        assert g.bot_delay() >= 0
        for seat in g.bot_waiting():
            action = copy.deepcopy(g).bot(seat, level, rng, 60)
            if isinstance(action, dict):
                g.act(seat, action)
                break
        else:
            raise AssertionError("아무 NPC도 움직이지 않음")
    raise AssertionError("판이 끝나지 않음")
