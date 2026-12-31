# 게임 추가하기

방, 초대, 재접속, 관전, 대기실, 설정, "한 판 더"는 공통 코드가 맡습니다. 게임은 규칙과 게임판만 만듭니다.
가장 짧은 예시는 아홉 용입니다: `games/nine_dragons.py`, `static/games/nine_dragons/`.

## 파일

`<id>`는 영문 소문자와 `_`. 목록에 자리가 있는 게임은 `games/__init__.py`의 `PLANNED`에 있는 id를 그대로 씁니다.

| 파일 | 내용 |
| --- | --- |
| `games/<id>.py` 또는 `games/<id>/__init__.py` | `class Game(BaseGame)`. 두면 자동으로 목록에 뜹니다 |
| `static/games/<id>/game.js` | 게임판 화면 |
| `static/games/<id>/style.css` | 모든 규칙 앞에 `.game-<id>`를 붙입니다 |
| `static/games/<id>/icon.svg` | 목록 그림 (정사각형) |
| `tests/test_<id>.py` | 규칙 테스트 |

공통 파일(`app.py`, `static/app.js`, `static/style.css`, `games/__init__.py`, `games/base.py`)은 고치지 않는 것이 원칙입니다.

## 서버: `Game`

자세한 약속은 `games/base.py`에 있습니다.

- `title`, `based_on`, `summary`, `min_players`, `max_players`, `options` (확장판은 여기에)
- `player_range(options)`: 설정에 따라 인원이 바뀔 때만
- `setup()`: `self.players`, `self.options`, `self.rng`로 첫 상태를 만듭니다. 자리는 들어온 순서이므로 첫 차례는 `self.rng`로 정합니다
- `act(seat, action)`: `action`은 dict. 안 되는 행동은 `raise Illegal("이유")`. 복사본에서 실행되므로 되돌릴 필요가 없습니다
- `view(seat)`: 그 자리에 보일 정보만. **다른 사람의 손패, 덱 순서는 넣지 않습니다.** `seat=None`은 관전자
- 끝나면 `self.over = True`, `self.winners = [자리, ...]` (여럿이어도 되고, 진 사람만 있는 게임은 나머지 전부)

사람 이름은 게임이 모릅니다. 화면에서 자리 번호로 `room.players[i].name`을 씁니다.

## 화면: `game.js`

```js
import { el, button } from "/static/ui.js";
export const rules = `<ul><li>…</li></ul>`;   // 놀이 방법
export const width = 1100;                    // 선택: 넓은 화면에서의 최대 폭(px), 기본 560
export function mount(root, api) {            // 판마다 한 번
  return {
    update(view, room) { … },                 // 상태가 올 때마다 다시 그리기
    destroy() { … },                          // 선택: 타이머 정리
  };
}
```

- `view`는 `view(seat)`의 결과, `room`은 `{seat, players: [{name, online, wins, ready}], phase, winners, options}`. 관전자는 `room.seat === null`
- `update`가 밀리초를 돌려주면 그동안 다음 상태를 미룹니다 (결과를 잠깐 보여 줄 때)
- `api.act({...})`: 행동 보내기. 거절 이유는 자동으로 뜨고, 성공하면 `true`인 Promise를 돌려줍니다. `api.toast(글)`, `api.showRules()`도 있습니다
- 끝났을 때 결과판은 게임이 그리고, "한 판 더"와 "대기실로"는 공통 화면이 그립니다
- 이름은 꼭 `el`이나 `textContent`로 넣습니다. 휴대폰 폭 375px에서 가로로 넘치지 않아야 합니다
- 색은 `style.css`의 `--felt --deep --line --text --soft --gold --red`를 쓸 수 있습니다

## 확인과 배포

```
pip install -r requirements.txt pytest
python -m pytest          # test_contract.py가 새 게임도 자동으로 검사합니다
python app.py             # http://localhost:10000
```

혼자 여러 사람 역할을 하려면 탭마다 주소에 `?p=1`, `?p=2`, `?p=3`을 붙입니다 (예: `/r/1234?p=2`).

`family-online`에 푸시하면 바로 배포되고, 그때 **진행 중인 판이 모두 사라집니다.** 작업은 다른 브랜치에서 하고 다 됐을 때 한 번에 합쳐 주세요.
