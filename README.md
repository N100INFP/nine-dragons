# 보드게임 모여라

친구, 지인과 휴대폰이나 컴퓨터로 즐기는 보드게임 모음. 로그인한 계정만 들어갈 수 있고, 게임에서 보이는 닉네임은 언제든 바꿀 수 있습니다.

- `app.py` 방, 자리, 재접속 / `static/app.js` 목록과 대기방 화면
- `games/` 게임별 규칙 / `static/games/` 게임별 화면
- 장기와 체스가 함께 쓰는 부분: `games/_duel.py`, `static/games/_duel/` (판 화면, 수 읽기). NPC 세기 비교: `python tests/js/match.py janggi 5 4`
- 고스톱과 섯다가 함께 쓰는 화투: `games/_hwatu.py`, `static/games/_hwatu/` (그림, 도우미)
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

환경 변수 `DATABASE_URL`에 Postgres 주소(지금은 Neon 무료)를 넣으면 아이디, 전적, 계급이 켜집니다(`records.py`, `static/records.js`). 표는 처음 쓸 때 저절로 만들어집니다. 없으면 로그인 없이 이름만 적고 놀 수 있으니 개발할 때만 비워 둡니다. 실제 서버에는 꼭 있어야 합니다.

## 테스트

```
pip install pytest && python -m pytest   # 전적은 TEST_DATABASE_URL에 빈 Postgres 주소를 넣어야 함께 시험합니다
```
