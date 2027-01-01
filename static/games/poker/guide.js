// 포커의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { fly, flip, pop, shake, burst, sfx } from "/static/fx.js";
import { face, back } from "/static/games/_cards/cards.js";
import { chips, covered, grab, small } from "./game.js";

const num = (n) => n.toLocaleString("ko-KR");
const card = (c, cls = "") => el("span", `c ${cls}`, c ? face(c) : back());
const row = (...cards) => el("div", "lesson", ...cards);
const named = (name, ...kids) => el("figure", "", el("figcaption", "", name), ...kids);

export const core = [
  "가장 좋은 <b>다섯 장</b>을 만든 사람이 걸린 칩을 모두 가져요.",
  "패가 나쁘면 <b>다이</b>로 빠지고, 좋으면 칩을 더 걸어요. 모두 빠지게 하면 나쁜 패로도 이겨요.",
  "정한 판이 끝났을 때 <b>칩이 가장 많은 사람</b>이 승리해요. 진짜 돈은 쓰지 않아요.",
];

function tryPeek(stage, done) {
  const box = row(), cards = ["SA", "HA"], open = new Set();
  const draw = () => box.replaceChildren(...cards.map((c, k) => (open.has(k) ? card(c) : covered(c, { tap: () => lift([0, 1]), peel: () => lift([k]) }))));
  const lift = (list) => {
    list.forEach((k) => open.add(k));
    sfx("flip");
    draw();
    if (open.size === 2) done("A가 두 장, 시작부터 아주 좋은 패예요! 실제 판에서도 내 카드는 나만 볼 수 있어요.");
  };
  draw();
  stage.append(box);
}

function tryCall(stage, done) {
  const pot = el("div", "pot", chips(180), el("span", "", "판돈 ", el("b", "", "180"))), table = el("div", "middle lessonTable", pot);
  const tray = el("span", "tray", chips(2000, 21, 7));
  let used = false;
  const call = async (rect) => {
    if (used) return;
    used = true;
    tray.style.transform = "";
    await fly(chips(60), rect ?? tray, pot, { scope: stage, ms: 350 });
    sfx("coin");
    pot.replaceChildren(chips(240), el("span", "", "판돈 ", el("b", "", "240")));
    pop(pot);
    tray.replaceChildren(chips(1940, 21, 7));
    done("콜했어요! 앞사람과 똑같이 60칩을 냈으니 다음 카드를 볼 수 있어요. 더 많이 내면 레이즈예요.");
  };
  grab(tray, () => [tray], {
    zone: () => table.getBoundingClientRect().bottom,
    aim: (on) => table.classList.toggle("aim", on),
    drop: (_, rect) => call(rect),
  });
  stage.append(table, named("내 칩", tray), button("콜 60", "primary", () => call()));
}

function tryPick(stage, done) {
  const hand = ["D9", "C4", "S9", "HK"], box = el("div", "hand seven choosing"), picked = {};
  const draw = () => box.replaceChildren(...hand.map((c, k) => {
    const word = picked.drop === k ? "버리기" : picked.open === k ? "보여 주기" : "";
    const b = button("", `c ${picked.drop === k ? "drop" : picked.open === k ? "show" : ""}`, () => {
      if (picked.open !== undefined || picked.drop === k) return;
      if (picked.drop === undefined) picked.drop = k; else picked.open = k;
      sfx("pick");
      draw();
      if (picked.open !== undefined) {
        const pair = [0, 2].filter((x) => x !== picked.drop && x !== picked.open).length === 2;
        done(pair ? "9 두 장을 몰래 숨겼어요. 아무도 페어가 있는 줄 몰라요. 아주 좋아요!" : "이렇게도 할 수 있지만, 9 두 장을 숨겨 두면 상대가 내 페어를 눈치채지 못해요.");
      }
    });
    b.append(face(c), word ? el("em", "", word) : "");
    return b;
  }));
  draw();
  stage.append(box);
}

const hands = [
  ["스트레이트 플러시", "H5 H6 H7 H8 H9"], ["포카드", "SQ HQ DQ CQ"], ["풀하우스", "S8 H8 D8 SK HK"], ["플러시", "D2 D6 D9 DJ DK"],
  ["스트레이트", "S4 H5 D6 C7 S8"], ["트리플", "S7 H7 D7"], ["투페어", "SJ HJ D3 C3"], ["원페어", "SA HA"],
];

export const tutorial = [
  {
    title: "칩을 모으는 게임", text: "패를 숨기고 칩을 걸어요. 가장 좋은 패를 가졌거나, <b>상대를 모두 물러나게 하면</b> 걸린 칩을 다 가져요.",
    show(stage) {
      const pot = chips(1950), b = row(card("SA"), card("SK"));
      stage.append(pot, b);
      burst(pot, { count: 16 });
    },
  },
  {
    title: "내 카드를 몰래 봐요", text: "카드는 엎어져서 와요. <b>카드를 눌러 펴거나, 위로 천천히 밀어 쪼아 보세요.</b>",
    task: true, show: tryPeek,
  },
  {
    title: "좋은 패의 순서", text: "위로 갈수록 좋아요. 외우지 않아도 내 패의 이름을 늘 알려 드려요. 놀이 방법에서도 다시 볼 수 있어요.",
    show: (stage) => stage.append(el("ol", "ranks", ...hands.map(([name, list]) => el("li", "", el("b", "", name), el("span", "", ...list.split(" ").map(small)))))),
  },
  {
    title: "텍사스 홀덤", text: "내 카드 2장과 모두가 함께 쓰는 가운데 5장, 이 일곱 장에서 가장 좋은 다섯 장을 골라요. 밑줄 친 세 장이 모여 <b>트리플</b>이에요.",
    show: (stage) => stage.append(named("가운데 카드", row(card("S7", "mineuse"), card("DK"), card("C2"), card("H7", "mineuse"), card("S5"))), named("내 카드", row(card("D7", "mineuse"), card("CQ")))),
  },
  {
    title: "따라가려면 콜", text: "앞사람이 60칩을 걸었어요. 계속하려면 똑같이 내야 해요. <b>내 칩을 테이블로 끌어다 놓거나 콜을 누르세요.</b> 안 낼 거면 다이, 아무도 안 걸었으면 공짜로 넘기는 체크예요.",
    task: true, show: tryCall,
  },
  {
    title: "세븐 포커의 시작", text: "세븐 포커는 일곱 장을 각자 받아요. 처음 네 장 중에서 <b>버릴 카드를 누르고, 보여 줄 카드를 누르세요.</b>",
    task: true, show: tryPick,
  },
  {
    title: "크게 걸 때와 끝날 때", text: "칩을 다 걸면 올인이에요. 5판마다 기본 판돈이 올라 점점 뜨거워져요. 정한 판이 끝나면 칩이 가장 많은 사람이 승리해요.",
    show(stage) {
      const pile = chips(2000, 21, 7), table = el("div", "middle lessonTable", el("div", "pot", el("b", "", "올인!")));
      stage.append(table, pile);
      const timer = setTimeout(async () => { await fly(pile, pile, table, { scope: stage, ms: 500 }); sfx("slam", 0.7); shake(table, 0.6); flip(table, () => table.replaceChildren(chips(2000, 21, 7)), 260); }, 700);
      return () => clearTimeout(timer);
    },
  },
];

/* ── 처음 나오는 상황 ── */
const MY = ".mine .hand";
const playing = ({ view, seat }) => seat !== null && !view.over && !view.gone.includes(seat);
const mineNow = (c) => playing(c) && c.view.phase === "bet" && c.view.turn === c.seat;
const inHand = (c) => playing(c) && c.view.inn[c.seat] && c.view.phase === "bet";
const holdem = (c) => c.view.kind === "holdem", seven = (c) => c.view.kind === "seven";
const choosing = (c) => playing(c) && c.view.phase === "choice" && !c.view.picked.includes(c.seat);
const result = (c) => c.view.phase === "result" && c.view.wins.length > 0;
const won = (c) => result(c) && c.view.wins.some((w) => w.gains.some(([i]) => i === c.seat));
const recent = (c) => c.view.events.filter((e) => e.hand === c.view.handNo);
const other = (c, what) => recent(c).slice(-4).find((e) => e.type === "act" && e.what === what && e.seat !== c.seat);
const others = (c, word) => c.room.players.findIndex((_, i) => i !== c.seat && c.view.said[i] === word);
const looked = (c) => !c.find(".mine .closed");
const board = (n) => (c) => holdem(c) && inHand(c) && looked(c) && c.view.board.length === n;
const capped = (c) => seven(c) && mineNow(c) && !c.view.moves.named.length && c.view.moves.call < c.view.stacks[c.seat] && c.view.street > 0;

// 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다
export const tips = [
  // 끝난 뒤
  { id: "over", at: ".places", when: ({ view }) => view.over, text: "정한 판이 모두 끝났어요. 칩이 가장 많은 사람이 1등이에요." },
  { id: "out", at: ".mine .money", when: ({ view, seat }) => seat !== null && !view.over && view.gone.includes(seat), text: "칩이 다 떨어져서 이제 구경해요. NPC만 남았다면 아래 단추로 바로 끝낼 수 있어요." },

  // 한 판의 결과
  { id: "side", at: ".news", when: (c) => result(c) && c.view.wins.length > 1, text: "올인한 사람은 자기가 낸 만큼만 겨뤄요. 더 낸 칩은 낸 사람끼리 <b>사이드 팟</b>으로 따로 가렸어요." },
  { id: "split", at: ".news", when: (c) => result(c) && c.view.wins.some((w) => w.gains.length > 1), text: "족보와 나머지 카드까지 똑같아서 칩을 나눠 가졌어요." },
  { id: "bluffed", at: ".news", when: (c) => won(c) && !c.view.wins.at(-1).name, text: "모두 물러나서 내가 이겼어요. 무슨 패였는지는 <b>비밀</b>이에요. 일부러 보여 줄 수도 있어요." },
  { id: "folded-win", at: ".news", when: (c) => result(c) && !won(c) && !c.view.wins.at(-1).name, text: "모두 물러나서 남은 한 사람이 가져갔어요. 정말 좋은 패였는지는 알 수 없어요." },
  { id: "won", at: ".mine .money", when: (c) => won(c) && c.view.wins.at(-1).name, text: "이겼어요! 걸린 칩이 내게 왔어요. 밝게 보이는 다섯 장이 이긴 패예요." },
  { id: "shown", at: ".news", when: (c) => result(c) && c.seat !== null && !won(c) && c.view.wins.at(-1).name, text: "끝까지 남은 사람끼리 패를 펴서 겨뤘어요. 밝게 보이는 다섯 장이 이긴 패예요." },
  { id: "suit", at: ".news", when: (c) => result(c) && seven(c) && c.view.wins.at(-1).name, text: "세븐 포커는 숫자까지 똑같으면 무늬로 가려요. 스페이드, 다이아몬드, 하트, 클로버 순서예요." },
  { id: "show", at: ".panel .plain", when: (c) => result(c) && c.find(".panel .plain"), text: "숨긴 패를 모두에게 보여 주는 단추예요. 안 보여 줘도 괜찮아요." },
  { id: "next", do: true, at: ".timed", when: (c) => result(c) && c.find(".timed"), text: "다 봤으면 다음 판을 누르세요. 그냥 두어도 저절로 넘어가요." },
  { id: "someone-out", at: ".pod.out", when: (c) => playing(c) && c.find(".pod.out"), text: "칩을 다 잃은 사람은 남은 판을 구경해요." },

  // 세븐 포커: 처음 네 장
  { id: "drop", do: true, at: MY, when: (c) => choosing(c) && !c.find(".hand .drop"), text: "네 장 중에서 <b>버릴 카드</b>를 먼저 누르세요. 같은 숫자나 같은 무늬는 남기는 게 좋아요." },
  { id: "open", do: true, at: MY, when: (c) => choosing(c) && c.find(".hand .drop") && !c.find(".hand .show"), text: "이제 모두에게 <b>보여 줄 카드</b>를 누르세요. 나머지 두 장은 비밀이에요. 좋은 짝은 숨기세요." },
  { id: "pick", do: true, at: ".panel .go", when: (c) => choosing(c) && c.find(".hand .show"), text: "이 단추를 누르면 정해져요. 바꾸려면 고른 카드를 다시 누르세요." },
  { id: "pick-wait", do: true, at: ".news", when: (c) => playing(c) && c.view.phase === "choice" && c.view.picked.includes(c.seat), text: "모두 고르면 한꺼번에 펴요. 잠깐만 기다려 주세요." },

  // 내 카드 보기
  { id: "peek", do: true, at: MY, when: (c) => holdem(c) && inHand(c) && c.find(".closed"), text: "내 카드 두 장이에요. <b>눌러서 펴거나 위로 천천히 밀어</b> 쪼아 보세요. 나만 볼 수 있어요." },
  { id: "hidden", do: true, at: ".mine .closed", when: (c) => seven(c) && inHand(c) && c.find(".closed"), text: "마지막 일곱 번째 카드, <b>히든</b>이에요. 엎어져 있어 나만 봐요. 위로 밀어 쪼아 보세요." },

  // 걸 만큼 고르는 중
  { id: "allin-push", do: true, at: ".push", when: (c) => mineNow(c) && c.find(".push"), text: "가진 칩을 모두 거는 <b>올인</b>이에요. 지면 다 잃을 수 있어서, 끝까지 밀어야 걸려요." },
  { id: "slider", do: true, at: ".slider", when: (c) => mineNow(c) && c.find(".slider"), text: "막대를 움직여 걸 칩을 쌓으세요. 쌓은 칩을 테이블로 던지거나 아래 단추를 누르면 걸려요." },

  // 내 차례에 할 일
  { id: "opening", do: true, at: ".panel", when: (c) => seven(c) && mineNow(c) && c.view.moves.check, text: "<b>체크</b>는 공짜로 넘기기, <b>삥</b>은 기본 칩만큼, <b>쿼터</b>와 <b>하프</b>는 판돈의 1/4과 절반을 걸어요." },
  { id: "ttadang", do: true, at: ".panel", when: (c) => seven(c) && mineNow(c) && !c.view.moves.check && c.view.moves.named.length, text: "<b>콜</b>은 앞사람만큼 내기, <b>따당</b>은 두 배로 올리기, 쿼터와 하프는 콜하고 더 걸기예요. 나쁜 패면 다이!" },
  { id: "call", do: true, at: ".panel", when: (c) => holdem(c) && mineNow(c) && c.view.moves.call > 0 && !c.find(".slider"), text: ({ view }) => `계속하려면 <b>${num(view.moves.call)}칩</b>을 더 내요. 콜을 누르거나 내 칩을 테이블로 끄세요. 나쁜 패면 다이, 좋은 패면 레이즈!` },
  { id: "check", do: true, at: ".panel", when: (c) => holdem(c) && mineNow(c) && c.view.moves.check && !c.find(".slider"), text: "공짜로 넘길 수 있어요. <b>체크</b>를 누르거나 테이블을 톡톡 두 번 두드리세요. 좋은 패라면 먼저 걸어도 돼요." },

  // 누군가의 큰 행동
  { id: "my-allin", at: ".mine .said", when: (c) => inHand(c) && c.view.said[c.seat] === "올인", text: "칩을 다 걸었어요. 이제 더 할 일은 없어요. 남은 카드가 깔리고 나면 결과가 나와요." },
  { id: "their-allin", at: ".pod .said.all", when: (c) => inHand(c) && others(c, "올인") >= 0, text: "가진 칩을 모두 건 <b>올인</b>이에요. 정말 좋은 패거나, 겁주려는 허풍이에요." },
  { id: "short-call", at: ".panel .calm", when: (c) => mineNow(c) && c.view.moves.call > 0 && c.view.moves.call >= c.view.stacks[c.seat], text: "받으려면 가진 칩을 다 내야 해요. 모자라도 괜찮아요. 낸 만큼만 겨루고, 나머지는 사이드 팟이 돼요." },
  { id: "no-raise", at: ".panel .calm", when: (c) => holdem(c) && mineNow(c) && c.view.moves.min === null && c.view.moves.call > 0 && c.view.moves.call < c.view.stacks[c.seat], text: "지금은 더 올릴 수 없어요. 받거나 물러나기만 할 수 있어요." },
  { id: "capped", at: ".panel .calm", when: capped, text: "지금은 더 올릴 수 없어요. 한 바퀴에 네 번까지만 올릴 수 있고, 받을 사람이 없을 때도 못 올려요." },
  { id: "raised", at: '.pod .said:not(:empty)', when: (c) => holdem(c) && mineNow(c) && other(c, "raise") && c.view.moves.call > 0, text: "누군가 더 걸었어요. 이름표 아래 숫자가 이번에 낸 칩이에요. 세게 걸수록 좋은 패일 수 있지만, 허풍일 수도 있어요." },
  { id: "folded", at: ".mine .said", when: (c) => playing(c) && c.view.phase === "bet" && !c.view.inn[c.seat], text: "이번 판은 빠졌어요. 이미 낸 칩은 돌아오지 않지만 더 잃지도 않아요. 다음 판에 다시 해요." },
  { id: "they-folded", at: ".pod .said.die", when: (c) => inHand(c) && others(c, "다이") >= 0, text: "<b>다이</b>, 이번 판을 포기했다는 뜻이에요. 이제 남은 사람끼리 겨뤄요." },

  // 세븐 포커에서 보이는 것
  { id: "boss", at: ".dealer.boss", when: (c) => seven(c) && inHand(c) && c.find(".dealer.boss"), text: "<b>보스</b>예요. 보이는 카드가 가장 좋은 사람이 먼저 걸어요. 카드를 받을 때마다 바뀔 수 있어요." },
  { id: "upcards", at: ".strip", when: (c) => seven(c) && inHand(c), text: "펴진 카드는 모두가 볼 수 있어요. 상대가 무엇을 모으는지 짐작해 보세요. 올려 놓은 내 카드도 남에게 보여요." },
  { id: "fifth", at: MY, when: (c) => seven(c) && inHand(c) && c.view.street === 2, text: "한 장씩 더 받고 다시 걸어요. 여섯 번째까지는 모두에게 보이고, 일곱 번째는 나만 봐요." },

  // 홀덤의 가운데 카드
  { id: "flop", at: ".board", when: board(3), text: "<b>플롭</b>, 모두가 함께 쓰는 카드 세 장이에요. 내 카드와 합쳐서 좋은 다섯 장을 만들어 보세요." },
  { id: "turn", at: ".board", when: board(4), text: "네 번째 카드 <b>턴</b>이에요. 다시 한 바퀴 걸어요. 이제 한 장만 더 남았어요." },
  { id: "river", at: ".board", when: board(5), text: "마지막 카드 <b>리버</b>예요. 이번에 걸고 나면 패를 펴서 겨뤄요." },

  // 여유 있을 때
  { id: "great", at: ".best.great", when: (c) => inHand(c) && c.find(".best.great"), text: "아주 좋은 패가 만들어졌어요! 이 반짝임은 내 화면에만 보여요. 들키지 않게 칩을 더 받아 내 보세요." },
  { id: "best", at: ".best", when: (c) => inHand(c) && c.find(".best"), text: "지금 내 패의 이름이에요. 밑줄 친 카드가 그 패를 이루고, 나에게만 보여요." },
  { id: "throw", at: MY, when: (c) => mineNow(c) && !c.view.moves.check && looked(c) && c.view.handNo > 1, text: "포기할 때는 내 카드를 잡아 테이블로 던져도 돼요. 다이와 똑같아요." },
  { id: "blinds", at: ".bet .chips", when: (c) => holdem(c) && inHand(c) && c.view.street === 0 && c.find(".bet .chips"), text: "딜러 다음 두 사람은 패를 보기 전에 칩을 먼저 내요. <b>블라인드</b>라고 해요. 판마다 돌아가며 내니 공평해요." },
  { id: "dealer", at: ".dealer", when: (c) => holdem(c) && inHand(c) && c.find(".dealer"), text: "<b>D</b>는 딜러 표시예요. 판마다 옆으로 옮겨 가고, 딜러 다음 사람부터 걸어요." },
  { id: "ante", at: ".pot", when: (c) => seven(c) && playing(c) && c.view.phase === "choice", text: "판마다 모두가 기본 칩을 조금씩 내고 시작해요." },
  { id: "pot", at: ".pot", when: (c) => inHand(c) && c.view.pot > 0, text: "지금까지 모인 <b>판돈</b>이에요. 이번 판에 이기면 모두 가져가요." },
  { id: "levels", at: ".info", when: (c) => playing(c) && c.view.handNo >= 5, text: "5판마다 기본 판돈이 올라요. 뒤로 갈수록 한 판 한 판이 커져요." },
  { id: "last", at: ".info", when: (c) => playing(c) && c.view.length && c.view.handNo === c.view.length, text: "마지막 판이에요! 이번 판이 끝나면 칩이 가장 많은 사람이 승리해요." },
  { id: "wait", do: true, at: ".pod.turn", when: (c) => playing(c) && c.find(".pod.turn"), text: "밝게 빛나는 사람의 차례예요. 얼마를 거는지 잘 보세요." },
];

/* ── 남의 행동과 모두에게 중요한 순간 ── */
const verb = { fold: "이번 판을 포기했어요", check: "체크했어요", call: "콜했어요" };

export function news(before, view, { seat, name, who }) {
  const fresh = view.events.filter((e) => e.no > before.serial), list = [];
  let time = 0;
  for (const e of fresh) {
    if (e.type === "act" && e.what !== "allin") {
      // 체크와 콜은 자리의 말풍선으로 충분하다. 바로 내 차례가 될 때만 한 줄로 알린다
      const loud = e.what === "raise" || view.turn === seat;
      const word = e.now.said[e.seat], text = e.what === "raise" ? `${num(e.now.bets[e.seat])}칩까지 걸었어요${["벳", "레이즈"].includes(word) ? "" : ` (${word})`}` : verb[e.what];
      if (loud) list.push({ seat: e.seat, text: `${who(e.seat)} ${text}`, after: time });
    } else if (e.what === "allin") list.push({ seat: e.seat, text: `${who(e.seat)} ${num(e.paid)}칩을 내고 올인했어요`, at: `.pod[data-seat="${e.seat}"]`, after: time });
    else if (e.type === "show" && e.alone) list.push({ seat: e.seats[0], text: `${who(e.seats[0])} 숨겼던 패를 보여 줬어요`, at: `.pod[data-seat="${e.seats[0]}"]`, after: time });
    else if (e.type === "hand") {
      const last = view.length && view.handNo === view.length;
      if (last) list.push({ big: true, text: "마지막 판!", sub: "이번 판이 끝나면 칩이 가장 많은 사람이 이겨요" });
      else if (view.small !== before.small) list.push({ big: true, text: "판돈이 올라요", sub: view.kind === "holdem" ? `블라인드 ${num(view.small)}/${num(view.small * 2)}` : `기본 ${num(view.small)}칩` });
    }
    time += e.ms;
  }
  for (const i of view.gone) if (!before.gone.includes(i)) list.push({ seat: i, text: `${name(i)}님은 칩이 다 떨어졌어요`, after: time });
  return list;
}
