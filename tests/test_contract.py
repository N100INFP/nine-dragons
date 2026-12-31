"""등록된 모든 게임이 공통 약속을 지키는지 확인한다. 새 게임도 자동으로 검사된다."""
import copy
import json
import random
from pathlib import Path

import pytest

import games
from games.base import Illegal

STATIC = Path(__file__).parent.parent / "static" / "games"


def test_all_games_load():
    assert not games.FAILED


@pytest.mark.parametrize("id", games.GAMES)
def test_contract(id):
    cls = games.GAMES[id]
    assert cls.title and cls.summary
    for file in ("game.js", "style.css", "icon.svg"):
        assert (STATIC / id / file).is_file(), file
    options = {o["id"]: o["default"] for o in cls.options}
    low, high = cls.player_range(options)
    assert 1 <= low <= high
    for players in range(low, high + 1):
        g = cls(players, dict(options), random.Random(7))
        assert not g.over
        for seat in [None, *range(players)]:
            json.dumps(g.view(seat), allow_nan=False)
        for junk in ({}, {"type": None}, {"type": "없는 행동"}, {"type": ["x"]}):
            for seat in range(players):
                with pytest.raises(Illegal):
                    copy.deepcopy(g).act(seat, junk)
