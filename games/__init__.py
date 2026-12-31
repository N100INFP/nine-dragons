"""게임 목록. games/ 안의 모듈을 자동으로 찾아 등록한다.

새 게임은 games/<id>.py 또는 games/<id>/__init__.py에 Game 클래스를 두면 된다.
이 파일은 고칠 필요가 없다. 방법은 docs/ADDING_A_GAME.md 참고.
"""
import importlib
import logging
import pkgutil

from .base import BaseGame

# 목록 순서와, 아직 없는 게임에 보여 줄 소개. 게임이 생기면 Game 클래스의 값이 쓰인다.
PLANNED = {
    "nine_dragons": {"title": "아홉 용", "based_on": "구룡투", "summary": ""},
    "splendor": {"title": "보석 상인", "based_on": "스플렌더", "summary": "보석을 모아 카드를 사고 점수를 겨뤄요."},
    "cockroach": {"title": "허풍 벌레", "based_on": "바퀴벌레 포커", "summary": "카드를 건네며 허풍을 치고, 알아맞혀요."},
    "catan": {"title": "섬 개척", "based_on": "카탄", "summary": "자원을 모으고 바꾸며 섬에 마을을 넓혀요."},
}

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
    result = []
    for id in [*PLANNED, *(g for g in GAMES if g not in PLANNED)]:
        g = GAMES.get(id)
        if g is None:
            result.append({"id": id, "ready": False, **PLANNED[id]})
        else:
            result.append({
                "id": id, "ready": True, "title": g.title, "based_on": g.based_on,
                "summary": g.summary, "min": g.min_players, "max": g.max_players,
                "options": g.options, "bots": g.has_bots(),
            })
    return result
