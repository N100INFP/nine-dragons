"""게임 목록. games/ 안의 모듈을 자동으로 찾아 등록한다.

새 게임은 games/<id>.py 또는 games/<id>/__init__.py에 Game 클래스를 두면 된다.
이 파일은 고칠 필요가 없다. 방법은 docs/ADDING_A_GAME.md 참고.
"""
import importlib
import logging
import pathlib
import pkgutil

from .base import BaseGame

# 목록에서 게임을 묶는 이름. 이 순서로 보이고, 게임이 하나도 없는 묶음은 나오지 않는다.
CATEGORIES = {
    "bluff": "눈치 싸움",
    "light": "가벼운 보드게임",
    "cards": "카드와 화투",
    "classic": "바둑과 장기",
    "strategy": "깊은 전략",
}

STATIC = pathlib.Path(__file__).parent.parent / "static" / "games"

GAMES = {}
FAILED = {}

for info in pkgutil.iter_modules(__path__):
    if info.name == "base" or info.name.startswith("_"):
        continue
    try:
        game = importlib.import_module(f"{__name__}.{info.name}").Game
        assert issubclass(game, BaseGame)
        GAMES[info.name] = game
    except Exception as e:  # 한 게임의 오류로 전체가 멈추지 않게 한다
        logging.exception("게임을 불러오지 못함: %s", info.name)
        FAILED[info.name] = e


def catalog():
    """묶음 순서로, 묶음 안에서는 짧은 게임부터."""
    order = list(CATEGORIES)

    def place(item):
        g = item[1]
        return order.index(g.category) if g.category in order else len(order), g.minutes, g.title

    return [
        {
            "id": id, "title": g.title, "based_on": g.based_on, "summary": g.summary,
            "category": CATEGORIES.get(g.category, "그 밖의 게임"), "minutes": g.minutes,
            "min": g.min_players, "max": g.max_players, "options": g.options, "bots": g.has_bots(),
            "guide": (STATIC / id / "guide.js").is_file(),
        }
        for id, g in sorted(GAMES.items(), key=place)
    ]
