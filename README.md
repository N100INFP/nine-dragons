# 우리집 보드게임

가족끼리 휴대폰이나 컴퓨터로 즐기는 보드게임 모음. 계정 없이 방 번호나 링크로 들어갑니다.

- `app.py` 방, 자리, 재접속 / `static/app.js` 목록과 대기실 화면
- `games/` 게임별 규칙 / `static/games/` 게임별 화면
- 장기와 체스가 함께 쓰는 부분: `games/_duel.py`, `static/games/_duel/` (판 화면, 수 읽기). NPC 세기 비교: `python tests/js/match.py janggi 5 4`
- 새 게임 만들기: [docs/ADDING_A_GAME.md](docs/ADDING_A_GAME.md)

## 실행

```
pip install -r requirements.txt
python app.py            # http://localhost:10000
```

## 배포 (Render, 무료 요금제)

- Build: `pip install -r requirements.txt`
- Start: `gunicorn -w 1 --threads 100 --bind 0.0.0.0:$PORT app:app`

프로세스는 꼭 하나(`-w 1`)여야 합니다. 환경 변수 `REDIS_URL`에 Render Key Value 주소를 넣으면 서버가 다시 켜져도 하던 판이 24시간 동안 이어집니다. 없으면 방은 메모리에만 있습니다.

## 테스트

```
pip install pytest && python -m pytest
```
