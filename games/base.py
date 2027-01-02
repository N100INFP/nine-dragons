class Illegal(Exception):
    """할 수 없는 행동. 메시지는 그 행동을 한 사람에게만 그대로 보인다."""


class BaseGame:
    """게임 한 판. 자리(seat)는 0부터 players-1까지의 번호다.

    서버는 act를 복사본에 실행하고 성공했을 때만 반영하므로, 도중에
    Illegal을 던져도 상태가 망가지지 않는다. 그래서 self에는 copy.deepcopy가
    되는 값만 두고, 무작위는 전역 random 대신 self.rng를 쓴다.
    """

    title = ""
    based_on = ""  # 원작 이름. 목록에 "○○ 방식"으로 보인다
    summary = ""
    category = ""  # 목록에서 묶일 곳. games/__init__.py의 CATEGORIES 가운데 하나
    minutes = 0  # 여기서 한 판 하는 데 걸리는 시간(분). 대강 적는다
    min_players = 2
    max_players = 2
    # 대기방에서 고르는 설정(확장판 등). 값은 self.options[id]로 들어온다.
    #   {"id": "sea", "label": "바다 확장", "type": "bool", "default": False}
    #   {"id": "goal", "label": "목표 점수", "type": "choice", "default": 10,
    #    "choices": [{"value": 10, "label": "10점"}, ...]}
    options = []

    def __init__(self, players, options, rng):
        self.players = players
        self.options = options
        self.rng = rng
        self.over = False
        self.winners = []  # 이긴 자리 번호들. 무승부면 비워 둔다
        self.setup()

    @classmethod
    def player_range(cls, options):
        """설정에 따라 인원이 달라지면 재정의한다. (최소, 최대)"""
        return cls.min_players, cls.max_players

    def setup(self):
        raise NotImplementedError

    def act(self, seat, action):
        """action은 브라우저가 보낸 dict이므로 모든 값을 의심한다."""
        raise NotImplementedError

    def view(self, seat):
        """seat가 봐도 되는 정보만 담은 JSON용 dict. 관전자는 seat=None."""
        raise NotImplementedError

    def ranking(self):
        """끝난 판의 순위표에 쓸 자리마다의 (클수록 앞서는 값, 보일 글). 예: [(12, "12점"), (9, "9점")]

        값이 같으면 같은 등수다. winners와 어긋나지 않게 한다. None이면 이긴 사람만 알린다.
        """
        return None

    # ── NPC ──────────────────────────────────────────
    # 자세한 약속은 docs/ADDING_A_GAME.md의 "NPC" 참고.

    # True면 서버 대신 사람의 브라우저가 static/games/<id>/ai.js로 수를 고른다.
    bot_in_browser = False

    @classmethod
    def has_bots(cls):
        return cls.bot_in_browser or cls.bot is not BaseGame.bot

    def waiting(self):
        """지금 움직여야 하는 자리들. 차례가 self.turn 하나로 정해지지 않는 게임은 재정의한다."""
        turn = getattr(self, "turn", None)
        return [] if self.over or turn is None else [turn]

    def bot_waiting(self):
        """NPC라면 지금 bot을 불러야 하는 자리들. 거래 제안에 답하기처럼 기다리지 않는 일도 있으면 재정의한다."""
        return self.waiting()

    def bot(self, seat, level, rng, waited):
        """level(1~5)의 NPC가 할 action을 돌려준다. 할 일이 없으면 None.

        숫자를 돌려주면 그만큼(초) 지나도록 아무 일이 없을 때 다시 부른다.
        waited는 판의 상태가 마지막으로 바뀐 뒤 지난 시간(초)이다.

        게임의 복사본에서 불리므로 self를 바꿔도 되지만, 판단에는 그 자리의
        사람이 알 수 있는 것만 쓴다. 남의 손패나 덱을 들여다보지 않는다.
        """
        return None

    def bot_delay(self):
        """NPC가 움직이기 전에 두는 틈(초). 방금 일어난 일의 연출보다 길어야 한다."""
        return 1.6
