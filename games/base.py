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
    min_players = 2
    max_players = 2
    # 대기실에서 고르는 설정(확장판 등). 값은 self.options[id]로 들어온다.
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
