# 아홉 용

가족끼리 휴대폰이나 컴퓨터로 즐기는 2인 숫자 대결. 계정 없이 방 번호나 링크로 들어갑니다.

- `game.py` 규칙 (홀수 흰색, 짝수 검은색, 1이 9를 이김, 숫자는 판이 끝나면 공개)
- `app.py` 방과 실시간 통신
- `templates/`, `static/` 화면

## 실행

```
pip install -r requirements.txt
python app.py            # http://localhost:10000
```

## 배포 (Render, 무료 요금제)

- Build: `pip install -r requirements.txt`
- Start: `gunicorn -w 1 --threads 100 --bind 0.0.0.0:$PORT app:app`

방은 서버 메모리에만 있어서 프로세스는 꼭 하나(`-w 1`)여야 하고, 서버가 다시 켜지면 방이 사라집니다.

## 테스트

```
pip install pytest && python -m pytest
```
