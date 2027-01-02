# 게임 추가하기

방, 초대, 재접속, 관전, 대기방, 설정, "한 판 더"는 공통 코드가 맡습니다. 게임은 규칙과 게임판만 만듭니다.
가장 짧은 예시는 아홉 용입니다: `games/nine_dragons.py`, `static/games/nine_dragons/`.

## 파일

`<id>`는 영문 소문자와 `_`.

| 파일 | 내용 |
| --- | --- |
| `games/<id>.py` 또는 `games/<id>/__init__.py` | `class Game(BaseGame)`. 두면 자동으로 목록에 뜹니다 |
| `static/games/<id>/game.js` | 게임판 화면 |
| `static/games/<id>/style.css` | 모든 규칙 앞에 `.game-<id>`를 붙입니다 |
| `static/games/<id>/guide.js` | 튜토리얼, 상황 설명, 남의 행동 알림 (아래 "안내") |
| `static/games/<id>/icon.svg` | 목록 그림 (정사각형) |
| `tests/test_<id>.py` | 규칙 테스트 |

공통 파일(`app.py`, `static/app.js`, `static/style.css`, `games/__init__.py`, `games/base.py`)은 고치지 않는 것이 원칙입니다.

## 서버: `Game`

자세한 약속은 `games/base.py`에 있습니다.

- `title`, `based_on`, `summary`, `min_players`, `max_players`, `options` (확장판은 여기에)
- `category`, `minutes`: 목록에서 나누는 기준. 종류는 `games/__init__.py`의 `CATEGORIES`에 있는 `"bluff"`, `"light"`, `"cards"`, `"classic"`, `"strategy"` 가운데 하나, 시간은 한 판에 걸리는 대강의 분
- `player_range(options)`: 설정에 따라 인원이 바뀔 때만
- `setup()`: `self.players`, `self.options`, `self.rng`로 첫 상태를 만듭니다. 자리는 들어온 순서이므로 첫 차례는 `self.rng`로 정합니다
- `act(seat, action)`: `action`은 dict. 안 되는 행동은 `raise Illegal("이유")`. 복사본에서 실행되므로 되돌릴 필요가 없습니다
- `view(seat)`: 그 자리에 보일 정보만. **다른 사람의 손패, 덱 순서는 넣지 않습니다.** `seat=None`은 관전자
- 끝나면 `self.over = True`, `self.winners = [자리, ...]` (여럿이어도 되고, 진 사람만 있는 게임은 나머지 전부)
- 점수나 순위가 있는 게임은 `ranking()`에서 자리마다 `(클수록 앞서는 값, "12점")`을 돌려줍니다. 마무리 창이 이것으로 1등과 순위를 보입니다. 없으면 승과 패만 나옵니다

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

- `view`는 `view(seat)`의 결과, `room`은 `{seat, players: [{name, online, wins, ready, host}], phase, winners, standings, options, host, guide}`. 관전자는 `room.seat === null`
- `update`가 밀리초를 돌려주면 그동안 다음 상태를 미룹니다 (결과를 잠깐 보여 줄 때)
- `api.act({...})`: 행동 보내기. 거절 이유는 자동으로 뜨고, 성공하면 `true`인 Promise를 돌려줍니다. `api.toast(글)`, `api.showRules()`도 있습니다
- 끝났을 때 결과판은 게임이 그리고, 조금 뒤에 뜨는 마무리 창(`static/finish.js`: 1등, 순위, "한 판 더", "모두 대기방으로")은 공통 화면이 그립니다
- 시작, 설정, 게임 바꾸기, NPC, 대기방으로 돌아가기는 방장만 합니다. 나머지는 설정을 보기만 하고 "준비하기"를 누릅니다
- 이름은 꼭 `el`이나 `textContent`로 넣습니다. 휴대폰 폭 375px에서 가로로 넘치지 않아야 합니다
- 색은 `style.css`의 `--felt --deep --line --text --soft --gold --red`를 쓸 수 있습니다

## 움직임과 소리

`import { fly, shake, pop, flip, burst, wave, sfx, buzz, wait, calm } from "/static/fx.js";`

| 함수 | 쓰임 |
| --- | --- |
| `await fly(node, from, to, {ms, arc, spin, hide, scope, wrap})` | 복사본이 from에서 to로 날아갑니다. 화면을 다시 그려도 끊기지 않습니다. 다시 그리기 전 위치는 `getBoundingClientRect()`로 받아 두세요 |
| `shake(node, power)`, `pop(node)` | 부딪힘, 숫자가 바뀐 곳 강조 |
| `await flip(node, swap)` | 뒤집기. 옆면이 될 때 `swap()`에서 내용을 바꿉니다 |
| `burst(node, {colors, count})` | 조각이 튑니다 |
| `wave(node, {color, size, ms})` | 빛의 고리가 퍼집니다. 중요한 순간만 |
| `sfx(이름, power)` | `tap pick whoosh card flip place slam coin dice tick drum turn good bad start win lose` |
| `buzz(ms)` | 진동 (안드로이드만) |

### 강약과 공개 범위

효과는 손맛을 위한 것이고 **판도에 영향을 주면 안 됩니다.** 순서, 확률, 남이 아는 정보가 달라지지 않아야 합니다.

- **조작이 단순한 게임일수록 실제로 하는 손동작에 가깝게** 만듭니다(카드를 끌어다 내려놓기, 패를 던지기). 모자란 촉감은 움직임, 소리, 흔들림으로 메웁니다
- **강약을 둡니다.** 매번 하는 일은 짧고 가볍게, 승부처나 큰 점수처럼 흐름이 갈리는 곳은 확실하게. 모든 것을 크게 하면 아무것도 크게 느껴지지 않습니다. 한 게임에서 가장 센 연출은 두세 군데로 고릅니다

| 정보 | 보여 주기 |
| --- | --- |
| 모두에게 똑같이 중요한 것: 차례, 승부처, 단계 바뀜, 끝 | 모두에게 크게. 차례와 끝은 공통 틀이 하고, 승부처와 단계는 `news`의 `big` |
| 지금 공개된 행동: 무엇을 가져가고 내고 짓는지, 얻은 점수 | 모두에게 또렷하게. 물건이 실제로 날아가고(`fly`), 한 줄로 알립니다(`news`) |
| 나만 아는 것: 내가 낸 숫자, 뽑은 카드, 속임수의 성공 | 내 화면에서만 마음껏. 남에게는 평소와 똑같이, 강조했다는 티도 나지 않게 |
| 가진 것이 비공개인 자원 | 얻는 순간은 모두에게 보이되, 모은 개수는 강조하지 않습니다 |

**나만 아는 것은 소리, 진동, 걸리는 시간으로도 새면 안 됩니다.** 한자리에 모여 각자 휴대폰으로 하므로 옆 사람 귀에도 들립니다. 비밀 효과는 눈에 보이는 것으로만 하고, 소리와 시간은 어떤 패든 같게 합니다.

### 지킬 것

- 시작 화면, 이긴 사람의 색종이와 승패 소리는 공통 화면이 냅니다. 게임에서 따로 넣지 않습니다
- `update`가 돌려준 시간이 지난 뒤에 다음 상태와 끝난 화면(색종이, "한 판 더")이 나옵니다. 연출이 끝나는 시간을 돌려주세요
- 새로고침하거나 다시 들어온 첫 `update`에서는 연출 없이 바로 그립니다. 연출 중에 상태가 여러 개 쌓이면 마지막 것만 오므로, 중간 단계를 건너뛰어도 맞게 그려져야 합니다
- 결과를 미리 흘리지 않게, 연출이 끝난 뒤에 점수와 글을 바꿉니다
- 내 차례의 조작은 막지 않습니다. 매번 나오는 연출은 0.5초 안팎, 승부가 갈리는 순간은 3초 안쪽으로 합니다
- `calm()`이 참이면(동작 줄이기) `fly`, `shake` 등은 바로 끝납니다

## 안내: 튜토리얼, 상황 설명, 차례 표시

`static/games/<id>/guide.js`를 만들면 아래가 한꺼번에 켜집니다. 공통 코드는 `static/guide.js`이고 예시는 `static/games/nine_dragons/guide.js`입니다.

- 대기방: "튜토리얼 보기" 단추와 "첫 턴 설명 듣기" 체크박스. 체크는 방장이 하고 방의 모두에게 적용되며, 처음에는 켜져 있습니다. 껐다 켜면 모두 처음부터 다시 듣습니다. 게임 중에는 각자 말풍선의 "그만 듣기"나 "방법" 창에서 그만 들을 수 있고, 이것은 기기에 남습니다
- 시작할 때: 핵심 규칙 카드(`core`). 게임마다 처음 한 번
- 하는 동안: 처음 나오는 상황마다 설명(`tips`). 이미 본 것은 다음 판에서도 다시 나오지 않습니다
- 차례 표시: 차례가 바뀌면 "내 차례!" 또는 "○○님 차례"가 잠깐 뜨고, 내 차례 동안 화면 가장자리가 빛납니다. 판이 끝나면 누가 이겼는지도 크게 뜹니다. 소리도 여기서 내므로 **게임에 있던 `sfx("turn")`과 "내 차례" 배너는 지웁니다**
- 남의 행동 알림(`news`): 화면 맨 위에 한 줄, 일어난 자리에 테두리

```js
export const core = ["<b>가장 중요한</b> 규칙 한 줄", "…"];        // 2~4줄. HTML
export const tutorial = [                                         // 4~7쪽
  { title, text, show(stage) { … } },                             // stage에 게임과 같은 클래스로 장면을 그린다
  { title, text, task: true, show(stage, done) { … } },           // 직접 해 보는 쪽. 해내면 done("결과 설명")
];
export const tips = [
  { id: "lead", do: true, at: ".hand", when: (c) => …, text: "…" },  // text는 HTML 또는 (c) => HTML
];
export function news(before, view, { seat, room, name, who }) {   // 선택
  return { seat: 1, text: `${who(1)} 벽을 놓았어요`, at: ".wall.last", after: 300 };  // 여러 개면 배열, 없으면 null
  // { big: true, text: "승부처!", sub: "이번 승부로 끝날 수 있어요" }   // 모두의 화면 가운데에 크게. 한 판에 몇 번만
}
export const turn = (view, room) => view.turn;                    // 선택: 차례인 자리. 기본은 view.turn
```

**`tutorial`**: 규칙을 나열하지 말고 장면으로 보여 줍니다. 적어도 한 쪽은 `task`로 그 게임의 대표 동작을 해 보게 합니다. `show`가 함수를 돌려주면 쪽을 넘길 때 부릅니다(타이머 정리). 무대에는 `.stage.game-<id>` 클래스가 붙고 게임의 CSS가 들어옵니다. 서버와는 이어져 있지 않습니다.

**`tips`**: 게임에서 처음 만나는 행동과 상황을 **빠짐없이** 적습니다. 내 차례에 할 일, 고른 뒤에 누를 것, 점수가 난 순간, 벌칙, 특별한 칸이나 카드, 확장 규칙, 끝나기 직전, 끝난 뒤까지.

- `c`는 `{view, room, seat, root, find}`. `find(선택자)`는 지금 보이는 첫 요소입니다. 관전자는 `seat === null`이니 내 행동을 말하는 설명은 걸러 주세요
- 0.25초마다 위에서부터 살펴 처음으로 맞는 것 하나를 띄웁니다. 드물고 급한 상황을 위에, 늘 맞는 것은 아래에 둡니다. `when`은 가볍고 부작용이 없어야 합니다
- `do: true`는 지금 할 일: 그 일을 하면 바로 사라집니다. 나머지는 5초쯤 보이고, 어느 쪽이든 "알겠어요"로 닫습니다
- `at`은 짚을 곳. 한두 문장으로, 무엇을 왜 어떻게 하는지 씁니다
- 연출이 끝나기 전에는 나오지 않습니다

**`news`**: 상태가 올 때마다 불립니다. 게임판만 봐서는 놓치기 쉬운 남의 행동을 한 줄로 씁니다. 내 자리(`seat`)의 것은 자동으로 빠집니다. `big`은 누구의 것이든 모두에게 나오고, `after`가 없으면 연출이 끝난 뒤에 나옵니다. 연출로 밝혀질 결과를 미리 말하지 않도록 `after`(ms)로 늦춥니다. `who(i)`는 "민지님이", `name(i)`는 "민지"입니다. 마지막 알림은 "내 차례!" 아래에도 작게 나옵니다.

차례 표시는 `update`가 돌려준 시간 뒤에 나옵니다. 조작을 막지 않으려고 0을 돌려주지만 연출은 남아 있다면 `update` 안에서 `api.turnIn(ms)`로 늦춥니다. 제한 시간이 있는 게임은 `api.learning()`(설명을 처음 듣는 중)일 때 시간을 더 줍니다.

모두 휴대폰 폭 375px에서 확인합니다. 설명을 처음부터 다시 보려면 대기방에서 체크를 껐다 켭니다.

## 아바타

사람마다 고른 12지신 얼굴이 `room.players[i].avatar`로 옵니다. 게임 화면의 이름 앞에 `face(room.players[i])`를 넣으세요.

```js
import { face as avatar } from "/static/avatar.js";
el("b", "name", avatar(p), p.name)
```

크기는 CSS의 `--avatar`로 바꿉니다. 대기방, 차례 표시, 채팅, 마무리 창에는 저절로 나옵니다. `avatar`는 입은 옷까지 담긴 글이니 잘라 쓰지 말고 그대로 넘깁니다.

표정은 `face(p, "", "turn")`처럼 셋째 값으로 바꿉니다(`calm`, `turn`, `win`, `lose`). **모두에게 공개된 일에만** 바꾸세요. 손패가 좋거나 나쁘다고 얼굴이 바뀌면 비밀이 드러납니다.

동물, 털색, 성격의 이름은 `avatars.py`와 `static/avatar.js`가, 옷의 이름은 `wardrobe.py`와 `static/clothes.js`가 같아야 합니다. NPC 이름을 더하면 `avatars.BOTS`에도 얼굴을 정합니다.

### 선물상자

끝난 판마다 서버가 `minutes`(예상 시간)에 맞춰 선물상자를 줍니다. 20분 이하 1개, 50분 이하 2개, 그보다 길면 3개이고 지면 하나 적습니다. 그래서 `minutes`를 꼭 적으세요. 규칙은 `wardrobe.py`에 모여 있습니다.

## 채팅과 감정표현

`talk.py`, `static/talk.js`, `static/talk.css`가 모든 게임에 똑같이 붙입니다. 게임에서 할 일은 없습니다. 판의 상태와 따로 오가므로 `update`가 불리지 않습니다.
말풍선과 단추는 z-index 8~10으로 화면 위쪽에 뜹니다. 화면 전체를 덮는 창은 z-index 7 아래로 둡니다.

## NPC

대기방의 추가와 빼기, 1~5단계 선택, 차례 진행, 끊긴 사람 대신 하기는 공통 코드가 맡습니다. 게임은 수를 고르기만 합니다.
방법은 둘 중 하나입니다. 하나라도 있으면 대기방에 "NPC 추가"가 저절로 나타납니다.

**서버에서 (손패가 있는 게임, 가벼운 계산).** `Game.bot(self, seat, level, rng, waited)`를 만듭니다.

- `act`에 넣을 dict를 돌려줍니다. 할 일이 없으면 `None`, 조금 더 기다리려면 숫자(초). 그동안 아무 변화가 없으면 다시 불립니다
- 복사본에서 불립니다. **사람이 알 수 있는 정보만** 씁니다. 남의 손패나 덱 순서는 보지 않습니다
- 서버가 무료 요금제라 CPU가 아주 느립니다(약 1/10). 개발 환경에서 한 수에 50ms 안쪽으로 맞춥니다
- 길면 `games/_<id>_bot.py`로 나눕니다. 밑줄로 시작하는 파일은 게임으로 등록되지 않습니다

**브라우저에서 (바둑, 장기처럼 다 보이고 계산이 많은 게임).** `bot_in_browser = True`로 두고 `static/games/<id>/ai.js`에서 `export function choose(view, seat, level)`을 내보냅니다.

- `view`는 그 NPC 자리의 `view(seat)`. 행동이나 `null`을 돌려줍니다(Promise도 됩니다)
- 접속한 사람 한 명의 Web Worker에서 돌므로 DOM을 쓸 수 없습니다. 휴대폰에서도 2초 안쪽으로, 시간을 재며 멈춥니다
- 그 사람이 나가면 다음 사람의 브라우저가 이어받습니다. 상태는 `view`에 있는 것이 전부여야 합니다

공통:

- `bot_waiting()`: NPC에게 물어볼 자리들. 기본은 `waiting()`이고, `waiting()`의 기본은 `[self.turn]`입니다. 거래 제안이나 무르기처럼 남의 차례에도 답할 일이 있으면 그 자리를 넣습니다. 상태가 바뀔 때마다 다시 물어봅니다
- `bot_delay()`: 움직이기 전에 두는 틈(초, 기본 1.6). 방금 일어난 일을 보여 주는 `update`의 시간보다 1초쯤 길게 합니다. 짧으면 사람 화면에서 연출이 건너뛰어집니다
- 화면에서는 `room.players[i].bot`이 단계(사람은 `null`)입니다
- 1단계는 아이도 이길 수 있게, 5단계는 낼 수 있는 가장 센 수로. 5단계가 4단계를, 4단계가 3단계를 이기는지 NPC끼리 붙여 확인합니다
- NPC의 행동도 사람과 같은 `act`를 거칩니다. 오류가 나면 1단계로 두 번 더 해 보고, 그래도 안 되면 화면에 알립니다

## 확인과 배포

```
pip install -r requirements.txt pytest
python -m pytest          # test_contract.py가 새 게임도 자동으로 검사합니다
python app.py             # http://localhost:10000
```

혼자 여러 사람 역할을 하려면 탭마다 주소에 `?p=1`, `?p=2`, `?p=3`을 붙입니다 (예: `/r/1234?p=2`).
`DATABASE_URL`이 없으면 로그인 없이 이름만 적고 들어갑니다. 실제 서버에서는 로그인한 계정만 들어갈 수 있고, 게임이 따로 할 일은 없습니다. 닉네임은 판 도중에도 바뀔 수 있으니 이름을 따로 저장하지 말고 `update`마다 `room.players[i].name`을 쓰세요.

Render에 연결된 배포 브랜치에 푸시하면 바로 배포됩니다. 진행 중인 판은 `pickle`로 맡겨 두었다가(`store.py`) 새 서버에서 이어집니다. 그래서 `self`에는 pickle이 되는 값만 두고, 이미 올라간 게임의 `self` 모양을 바꾸면 하던 판이 닫힐 수 있습니다. 작업은 다른 브랜치에서 하고 다 됐을 때 한 번에 합쳐 주세요.
