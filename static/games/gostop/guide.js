// 고스톱의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { fly, shake, wave, burst, sfx } from "/static/fx.js";
import { ready, face, nameOf, kindOf, monthOf, junkOf } from "/static/games/_hwatu/cards.js";
import { draggable } from "/static/games/_cards/drag.js";

ready();
const row = (cards, cls = "", hit = []) => el("div", `lesson ${cls}`, ...cards.map((c) => face(c, hit.includes(c) ? "hit" : "")));
const named = (name, cards, cls = "tight") => el("figure", "", el("figcaption", "", name), row(cards, cls));
const josa = (word) => { const code = word.charCodeAt(word.length - 1) - 0xac00; return word + (code % 28 ? "을" : "를"); };

export const core = [
  "<b>같은 달</b>끼리 짝을 맞춰 바닥의 패를 가져와요. 달은 패 왼쪽 위의 숫자예요.",
  "패를 <b>끌어다 바닥에 놓으면</b> 내요. 그다음 더미에서 한 장이 저절로 뒤집혀요.",
  "점수가 나면 <b>고</b>(더 하기)와 <b>스톱</b>(끝내고 칩 받기) 가운데 골라요.",
];

/* ── 튜토리얼 ── */
// 바닥에 끌어다 놓아 짝을 맞춘다
function tryMatch(stage, done) {
  const ground = el("div", "lesson ground", face(4), face(20), face(36)), hand = el("div", "lesson");
  let used = false;
  const play = async (b, c) => {
    if (used) return false;
    const there = ground.querySelector(`[data-card="${{ 6: 4, 22: 20 }[c]}"]`);
    if (!there) { shake(b, .3); sfx("tap"); return false; }
    used = true;
    const from = b.getBoundingClientRect(), mine = face(c, "hit");
    b.style.visibility = "hidden";
    there.after(mine);
    there.classList.add("hit");
    await fly(face(c), from, mine, { scope: stage, hide: mine, ms: 200, lift: 1.3 });
    sfx("slam", .6);
    wave(mine);
    done(`${monthOf(c)}월끼리 짝이 맞았어요! 두 장 모두 내 것이 돼요. 짝이 없는 패를 내면 바닥에 그대로 남아요.`);
    return true;
  };
  hand.append(...[6, 22, 30].map((c) => {
    const b = button("", "mine", null);
    b.append(face(c));
    b.setAttribute("aria-label", nameOf(c));
    draggable(b, { can: () => !used, drop: ({ dy, tap }) => { if (tap || dy < -40) play(b, c); return used; } });
    b.onclick = (e) => { if (!e.detail) play(b, c); };
    return b;
  }));
  stage.append(ground, hand);
}
// 더미에서 뒤집어 한 번 더 먹기
function showFlip(stage) {
  const deck = face(null), ground = el("div", "lesson ground", face(12), deck, face(36));
  const note = el("p", "", "\u00a0");
  stage.append(ground, note);
  const timer = setTimeout(async () => {
    const c = face(38, "hit");
    ground.append(c);
    sfx("flip");
    await fly(face(38), deck, c, { scope: stage, hide: c, ms: 500, lift: 1.5 });
    ground.querySelector('[data-card="36"]').classList.add("hit");
    sfx("place");
    note.textContent = "10월이 나와서 바닥의 10월과 짝!";
  }, 900);
  return () => clearTimeout(timer);
}
function tryGo(stage, done) {
  let used = false;
  const pick = (go) => () => {
    if (used) return;
    used = true;
    sfx("slam", .8);
    shake(stage, .5);
    if (!go) burst(stage.querySelector(".row"), { count: 18 });
    done(go ? "고! 1점이 늘었지만, 다른 사람이 먼저 나면 내가 남의 몫까지 내야 해요(고박). 점수가 더 나야 다시 멈출 수 있어요."
      : "스톱! 3점만큼 칩을 받고 이번 판을 끝냈어요. 안전하지만 크게 벌 기회는 지나갔어요.");
  };
  stage.append(named("내가 먹은 패: 삼광 3점", [0, 8, 28], "", []), el("div", "row", button("1고!", "primary go", pick(true)), button("스톱", "primary stop", pick(false))));
}

export const tutorial = [
  { title: "열두 달의 그림", text: "화투는 1월부터 12월까지 <b>네 장씩</b> 있어요. 그림이 비슷하면 같은 달이에요. 헷갈리면 왼쪽 위 숫자를 보세요.",
    show: (stage) => stage.append(named("1월 솔", [0, 1, 2, 3]), named("2월 매화", [4, 5, 6, 7]), named("10월 단풍", [36, 37, 38, 39])) },
  { title: "짝을 맞춰 가져와요", text: "내 패는 아래 세 장이에요. <b>바닥에 같은 달이 있는 패를 끌어다 놓아 보세요.</b>", task: true, show: tryMatch },
  { title: "더미에서 한 장 더", text: "패를 내고 나면 더미에서 한 장이 뒤집혀요. 이것도 바닥과 짝이 맞으면 가져와요. 차례마다 두 번의 기회가 있는 셈이에요.", show: showFlip },
  { title: "무엇을 모을까요?", text: "광은 3장부터 3점. 새 세 마리 <b>고도리</b>는 5점, 같은 색 글자 띠 세 장은 3점이에요. 열끗과 띠는 5장부터, 피는 10장부터 1점씩 늘어요.",
    show: (stage) => stage.append(named("삼광 3점", [0, 8, 28]), named("고도리 5점", [4, 12, 29]), named("홍단 3점", [1, 5, 9])) },
  { title: "고 할까, 스톱할까?", text: "셋이 하면 3점, 둘이 하면 7점부터 고를 수 있어요. <b>하나를 눌러 보세요.</b>", task: true, show: tryGo },
  { title: "피를 빼앗는 순간", text: "낸 패를 뒤집은 패로 바로 먹으면 <b>쪽</b>, 바닥을 다 비우면 <b>싹쓸이</b>! 모두에게서 피를 한 장씩 받아요. 반대로 세 장이 한데 묶이면 <b>뻑</b>, 네 번째 장을 가진 사람이 모두 가져가요.",
    show: (stage) => stage.append(named("쪽!", [26, 27], "", []), named("뻑… 세 장이 묶였어요", [16, 18, 19], "", [])) },
  { title: "박을 조심해요", text: "상대가 피로 이겼는데 내 피가 5장 이하(둘이 하면 7장 이하)면 <b>피박</b>, 광으로 이겼는데 내 광이 없으면 <b>광박</b>. 칩을 두 배로 내요. 피도 부지런히 모으세요.",
    show: (stage) => stage.append(named("피 (한 장은 1장으로 세요)", [2, 6, 10]), named("쌍피와 보너스 (2장, 3장으로 세요)", [41, 47, 48, 49])) },
];

/* ── 방금 일어난 일을 적어 둔다 ──
   다음 사람이 금방 움직여도 설명할 틈이 있도록, 이번 판에 일어난 일을 기억한다. 모두 공개된 일이다. */
let diary = { round: 0, no: 0, did: new Map() };
const key = (s) => (s.k === "call" ? s.word : s.k);
function write(view) {
  if (view.round !== diary.round || view.no < diary.no || view.log[0]?.k === "deal") diary = { round: view.round, no: 0, did: new Map() };
  if (view.no === diary.no) return;
  diary.no = view.no;
  for (const s of view.log) {
    const list = [key(s)];
    if (s.k === "gain") for (const c of s.cards) list.push(kindOf(c) === "p" && junkOf(c) > 1 ? "double" : kindOf(c), ...(c === 32 ? ["cup"] : []));
    if (s.k === "flip" && s.card >= 48) list.push("bonusFlip");
    for (const k of list) diary.did.set(`${s.seat}/${k}`, s);
    if (s.k === "steal") diary.did.set(`${s.from}/robbed`, s);
  }
}
const mine = (c, k) => c.seat !== null && diary.round === c.view.round && diary.did.has(`${c.seat}/${k}`);
const theirs = (c, k) => diary.round === c.view.round && c.room.players.some((_, i) => i !== c.seat && diary.did.has(`${i}/${k}`));
const any = (c, k) => mine(c, k) || theirs(c, k);

const inPlay = ({ view, seat }) => seat !== null && !view.over && view.phase !== "result" && !view.resting.includes(seat);
const myTurn = (c) => inPlay(c) && c.view.turn === c.seat;
const toPlay = (c) => myTurn(c) && c.view.phase === "play";
const result = (c) => c.view.phase === "result" && c.view.result;
const same = (c) => [...new Set(c.view.hand.filter((x) => x < 48).map(monthOf))].filter((m) => c.view.hand.filter((x) => x < 48 && monthOf(x) === m).length === 3);
const onFloor = (c, m) => c.view.table.filter((x) => monthOf(x) === m).length;
const bak = (c, word) => result(c)?.pays?.some((p) => p.baks.includes(word));
const times = (c, word) => result(c)?.times?.some(([n]) => n.includes(word));
const ME = ".me .seat", TOOK = ".me .took", RESULT = ".result";

export const tips = [
  // 판이 끝난 뒤
  { id: "over", at: ".total", when: (c) => c.view.over, text: "정한 판이 모두 끝났어요. 칩이 가장 많은 사람이 승리해요." },
  { id: "nagari", at: RESULT, when: (c) => result(c)?.reason === "nagari", text: "손패를 다 쓰도록 아무도 스톱하지 못했어요. <b>나가리</b>예요. 다음 판은 주고받는 칩이 두 배가 돼요." },
  { id: "chongtong", at: RESULT, when: (c) => result(c)?.reason === "chongtong", text: "처음 받은 패에 같은 달 네 장이 다 있으면 <b>총통</b>! 치지 않고 바로 이겨요." },
  { id: "threePpeok", at: RESULT, when: (c) => result(c)?.reason === "ppeok", text: "한 판에 뻑을 세 번 하면 오히려 바로 이겨요." },
  { id: "gobak3", at: ".pays", when: (c) => result(c)?.pays?.some((p) => p.by !== p.seat), text: "고를 부른 뒤에 다른 사람이 이겨서, 고를 부른 사람이 모두의 몫을 혼자 내요. 이것도 <b>고박</b>이에요." },
  { id: "gobak2", at: ".pays", when: (c) => bak(c, "고박"), text: "고를 부르고 졌어요. <b>고박</b>이라서 두 배를 내요." },
  { id: "pibak", at: ".pays", when: (c) => bak(c, "피박"), text: "피로 점수가 났는데 상대의 피가 너무 적었어요. <b>피박</b>이라서 두 배예요." },
  { id: "gwangbak", at: ".pays", when: (c) => bak(c, "광박"), text: "광으로 점수가 났는데 상대에게 광이 한 장도 없었어요. <b>광박</b>이라서 두 배예요." },
  { id: "meong", at: ".sheet", when: (c) => times(c, "멍따"), text: "열끗을 7장 넘게 모으면 <b>멍따</b>, 두 배예요." },
  { id: "timesShake", at: ".sheet", when: (c) => times(c, "흔들기") || times(c, "폭탄"), text: "흔들거나 폭탄을 낸 사람이 이겨서 두 배가 됐어요." },
  { id: "timesGo", at: ".sheet", when: (c) => result(c)?.goes > 0, text: "고는 한 번에 1점씩 더해 주고, 3고부터는 전체가 2배, 4고는 4배로 커져요." },
  { id: "won", at: RESULT, when: (c) => result(c)?.reason === "stop" && c.seat !== null && result(c).winner === c.seat, text: "이겼어요! 점수만큼 모두에게 칩을 받았어요. 다음 판은 내가 먼저 시작해요." },
  { id: "lost", at: RESULT, when: (c) => result(c)?.reason === "stop" && c.seat !== null && result(c).winner !== c.seat, text: "다른 사람이 스톱했어요. 이긴 사람의 점수만큼 칩을 내요. 내 점수는 세지 않아요." },
  { id: "next", do: true, at: ".result .primary", when: (c) => result(c) && c.seat !== null && !c.view.over && !c.view.ready.includes(c.seat), text: "다 봤으면 눌러서 다음 판으로 가세요. 그냥 두어도 넘어가요." },

  // 내가 골라야 하는 것
  { id: "join", do: true, at: ".bar .row", when: (c) => myTurn(c) && c.view.phase === "join", text: "넷이 하면 세 명만 쳐요. 패가 좋으면 치고, 나쁘면 쉬세요. 쉬면 칩을 잃지 않아요." },
  { id: "go", do: true, at: ".bar .row", when: (c) => myTurn(c) && c.view.phase === "go", text: ({ view, seat }) => view.goes[seat]
    ? "점수가 더 나서 다시 고를 수 있어요. 3고부터는 두 배씩 커져요. 그만큼 위험해요!"
    : "점수가 났어요! <b>스톱</b>하면 지금 칩을 받고 끝나요. <b>고</b>를 하면 더 벌 수 있지만, 남이 먼저 나면 크게 잃어요." },
  { id: "choose", do: true, at: ".choice", when: (c) => myTurn(c) && c.view.phase === "choose", text: "더미에서 나온 패와 같은 달이 바닥에 두 장 있어요. 가져올 한 장을 누르세요." },
  { id: "take", do: true, at: ".choice", when: (c) => toPlay(c) && c.find(".picked") && c.find(".choice"), text: "같은 달이 바닥에 두 장이에요. 먹고 싶은 패를 누르거나, 내 패를 그 위에 놓으세요." },
  { id: "bomb", do: true, at: ".bar .stop", when: (c) => toPlay(c) && c.find(".bar .stop"), text: "내 손에 세 장, 바닥에 한 장! 한꺼번에 내는 <b>폭탄</b>이에요. 네 장을 다 먹고, 피를 빼앗고, 이기면 두 배예요." },
  { id: "shake", do: true, at: ".bar .row", when: (c) => toPlay(c) && c.find(".picked") && c.find(".bar .row"), text: "같은 달 세 장을 모두에게 보여 주고 내면 <b>흔들기</b>예요. 이기면 두 배지만, 내 패를 들켜요." },
  { id: "triple", at: ".hand", when: (c) => toPlay(c) && same(c).length && !c.find(".picked"), text: (c) => `내 손에 ${same(c)[0]}월이 세 장 있어요. ${onFloor(c, same(c)[0]) === 1 ? "바닥의 한 장과 함께 <b>폭탄</b>을 낼 수 있어요." : "내 차례에 <b>흔들기</b>를 할 수 있어요."} 그 패를 골라 보세요.` },
  { id: "bonusHand", do: true, at: '.hand [data-own="48"], .hand [data-own="49"]', when: (c) => toPlay(c) && c.view.hand.some((x) => x >= 48), text: "<b>보너스 패</b>예요. 끌어다 놓으면 내 피가 되고, 새 패를 한 장 받아요. 차례는 그대로라 아낄 필요가 없어요." },
  { id: "ppeokMine", do: true, at: ".cell.stack", when: (c) => toPlay(c) && c.view.hand.some((x) => x < 48 && onFloor(c, monthOf(x)) === 3), text: "세 장이 묶인 뻑이에요. 마지막 한 장이 내 손에 있어요! 내면 모두 가져오고 피도 빼앗아요." },
  { id: "blank", do: true, at: ".bar .plain", when: (c) => toPlay(c) && c.view.blanks[c.seat] > 0, text: "폭탄으로 세 장을 냈으니, 손패를 내지 않고 <b>뒤집기만</b> 할 수 있는 차례가 두 번 있어요." },
  { id: "picked", do: true, at: ".picked", when: (c) => toPlay(c) && c.find(".picked"), text: "골랐어요. 한 번 더 누르거나 바닥으로 끌면 나가요. 다른 패를 누르면 바뀌어요." },
  { id: "first", do: true, at: ".hand", when: (c) => toPlay(c) && c.find(".fits"), text: "<b>노란 점</b>이 붙은 패는 바닥에 같은 달이 있어요. 위로 끌어다 바닥에 놓아 보세요." },
  { id: "noMatch", do: true, at: ".hand", when: (c) => toPlay(c) && !c.find(".fits") && c.view.hand.length, text: "짝이 맞는 패가 없어요. 한 장을 바닥에 내려놓아야 해요. 남에게 덜 좋은 <b>피</b>를 내는 게 안전해요." },

  // 방금 일어난 큰일
  { id: "myGo", at: ME, when: (c) => inPlay(c) && mine(c, "go"), text: "고를 불렀어요. 이제 점수가 <b>더 올라야</b> 다시 멈출 수 있어요. 남이 먼저 나지 않게 조심하세요." },
  { id: "theirGo", at: ".foes .hot", when: (c) => inPlay(c) && theirs(c, "go"), text: "누군가 <b>고</b>를 불렀어요. 이 사람이 다시 점수를 내기 전에 내가 먼저 나면, 고를 부른 사람이 크게 내요." },
  { id: "set", at: ".foes", when: (c) => inPlay(c) && theirs(c, "set"), text: "누군가 족보를 완성했어요. 먹은 패를 누르면 크게 펼쳐서 무엇을 모았는지 볼 수 있어요." },
  { id: "mySet", at: TOOK, when: (c) => inPlay(c) && mine(c, "set"), text: "족보를 완성했어요! 한꺼번에 점수가 올라요. 완성한 족보는 아래에 적혀요." },
  { id: "myPpeok", at: ".cell.stack", when: (c) => inPlay(c) && mine(c, "ppeok"), text: "낸 패, 바닥 패, 뒤집은 패가 모두 같은 달이라 <b>뻑</b>이 났어요. 못 가져오고 묶여요. 네 번째 장이 나오면 통째로 먹어요." },
  { id: "theirPpeok", at: ".cell.stack", when: (c) => inPlay(c) && theirs(c, "ppeok") && c.find(".cell.stack"), text: "<b>뻑</b>! 같은 달 세 장이 묶였어요. 네 번째 장을 가진 사람이 다 가져가고 피까지 빼앗아요." },
  { id: "firstPpeok", at: ".chips", when: (c) => inPlay(c) && any(c, "첫뻑"), text: "첫 차례에 뻑이 나면 위로로 모두에게서 칩을 3개씩 받아요." },
  { id: "startStack", at: ".cell.stack", when: (c) => inPlay(c) && c.find(".cell.stack") && !any(c, "ppeok"), text: "바닥에 처음부터 같은 달 세 장이 묶여 있어요. 네 번째 장을 내면 모두 가져와요." },
  { id: "eatOwn", at: ME, when: (c) => inPlay(c) && any(c, "자뻑"), text: "자기가 만든 뻑을 자기가 먹으면 <b>자뻑</b>. 피를 두 장씩 빼앗아요." },
  { id: "eatPpeok", at: ME, when: (c) => inPlay(c) && any(c, "뻑 먹기"), text: "묶여 있던 세 장을 네 번째 장으로 먹었어요. 네 장을 얻고 피도 한 장씩 받아요." },
  { id: "jjok", at: ME, when: (c) => inPlay(c) && any(c, "쪽"), text: "<b>쪽</b>! 바닥에 내려놓은 패의 짝이 더미에서 바로 나왔어요. 모두에게서 피를 한 장씩 받아요." },
  { id: "ttadak", at: ME, when: (c) => inPlay(c) && any(c, "따닥"), text: "<b>따닥</b>! 바닥의 두 장과 낸 패, 뒤집은 패까지 네 장이 다 같은 달이에요. 네 장을 먹고 피도 받아요." },
  { id: "sweep", at: ".floor", when: (c) => inPlay(c) && any(c, "싹쓸이"), text: "<b>싹쓸이</b>! 바닥을 모두 비우면 모두에게서 피를 한 장씩 받아요." },
  { id: "theirBomb", at: ".foes .hot", when: (c) => inPlay(c) && theirs(c, "폭탄"), text: "누군가 같은 달 네 장을 한꺼번에 먹는 <b>폭탄</b>을 냈어요. 이 사람이 이기면 칩이 두 배예요." },
  { id: "theirShake", at: ".foes .hot", when: (c) => inPlay(c) && theirs(c, "shake"), text: "<b>흔들기</b>, 손에 같은 달 세 장이 있다고 보여 준 거예요. 이 사람이 이기면 칩이 두 배예요." },
  { id: "robbed", at: TOOK, when: (c) => inPlay(c) && mine(c, "robbed"), text: "내 피 한 장을 빼앗겼어요. 쪽, 따닥, 싹쓸이, 폭탄, 뻑 먹기를 하면 이렇게 피를 가져가요." },
  { id: "stole", at: TOOK, when: (c) => inPlay(c) && mine(c, "steal"), text: "다른 사람의 피를 가져왔어요. 피가 모이면 점수가 되고, 상대는 피박에 가까워져요." },
  { id: "bonusFlip", at: ".foes", when: (c) => inPlay(c) && any(c, "bonusFlip"), text: "더미에서 <b>보너스 패</b>가 나왔어요. 뒤집은 사람이 피로 가져가고 한 장을 더 뒤집어요." },
  { id: "theirBonus", at: ".foes", when: (c) => inPlay(c) && theirs(c, "bonus"), text: "손에 있던 보너스 패를 피로 가져가고 새 패를 받았어요. 차례는 계속돼요." },

  // 쉬는 사람
  { id: "resting", at: ".foes", when: (c) => c.seat !== null && c.view.resting.includes(c.seat) && !result(c), text: (c) => c.view.sold?.forced ? "앞의 두 사람이 모두 쳐서 나는 쉬어요. 대신 내가 쥔 광 한 장에 칩을 한 개씩 받았어요." : "이번 판은 쉬어요. 칩을 잃을 걱정 없이 구경하세요." },
  { id: "sold", at: ".seat.rest", when: (c) => inPlay(c) && c.view.resting.length, text: "넷이 하면 한 사람은 쉬어요. 마지막 사람이 밀려서 쉬게 되면 쥐고 있던 광을 팔아요." },

  // 내가 얻은 패와 판의 흐름
  { id: "gwang", at: TOOK, when: (c) => inPlay(c) && mine(c, "g"), text: "<b>광</b>을 얻었어요! 세 장을 모으면 3점이에요. 12월 비광이 끼면 2점이에요." },
  { id: "cup", at: TOOK, when: (c) => inPlay(c) && mine(c, "cup"), text: "국화 술잔은 특별해요. 열끗으로도, 피 두 장으로도 셀 수 있어서 유리한 쪽으로 계산해 드려요." },
  { id: "double", at: TOOK, when: (c) => inPlay(c) && mine(c, "double"), text: "<b>쌍피</b>를 얻었어요. 한 장이지만 피 두 장으로 세요." },
  { id: "animal", at: TOOK, when: (c) => inPlay(c) && mine(c, "y"), text: "<b>열끗</b>이에요. 다섯 장이면 1점. 새가 그려진 2월, 4월, 8월 세 장을 모으면 고도리 5점!" },
  { id: "ribbon", at: TOOK, when: (c) => inPlay(c) && mine(c, "t"), text: "<b>띠</b>예요. 다섯 장이면 1점. 홍단, 청단, 초단은 같은 글자 세 장을 모으면 3점이에요." },
  { id: "junk", at: TOOK, when: (c) => inPlay(c) && mine(c, "p"), text: "<b>피</b>예요. 열 장부터 1점씩 늘어요. 너무 적으면 피박을 당하니 꾸준히 모으세요." },
  { id: "score", at: ".me .score", when: (c) => inPlay(c) && c.view.scores[c.seat] > 0, text: ({ view }) => `점수가 나기 시작했어요. <b>${view.goal}점</b>이 되면 고나 스톱을 고를 수 있어요.` },
  { id: "danger", at: ".foes .score", when: (c) => inPlay(c) && c.view.scores.some((s, i) => i !== c.seat && s >= Math.max(1, c.view.goal - 2)), text: "점수가 난 사람이 있어요. 이 사람이 모으는 패를 바닥에 내주지 않도록 조심하세요." },
  { id: "carry", at: ".foes", when: (c) => inPlay(c) && c.view.carry > 1, text: ({ view }) => `지난 판이 나가리라서, 이번 판은 주고받는 칩이 <b>${view.carry}배</b>예요.` },
  { id: "zoom", at: TOOK, when: (c) => toPlay(c) && c.view.turns[c.seat] >= 2, text: "먹은 패를 누르면 크게 펼쳐져요. 다른 사람이 무엇을 모으는지도 볼 수 있어요." },
  { id: "dealer", at: ".who i", when: (c) => inPlay(c) && c.view.turns.some((n) => n), text: "<b>선</b>은 이번 판을 먼저 시작한 사람이에요. 이긴 사람이 다음 판의 선이 돼요." },
  { id: "deck", at: ".deck", when: (c) => inPlay(c) && c.view.stock <= 6, text: "더미가 얼마 안 남았어요. 아무도 나지 못하고 끝나면 나가리예요. 마지막 패에서 난 쪽, 따닥, 싹쓸이는 피를 받지 않아요." },
  { id: "last", at: ".foes", when: (c) => inPlay(c) && c.view.rounds > 1 && c.view.round === c.view.rounds, text: "마지막 판이에요. 이번 판까지 끝나고 칩이 가장 많은 사람이 승리해요." },
  { id: "wait", do: true, at: ".seat.turn", when: (c) => inPlay(c) && c.view.turn !== c.seat && c.find(".foes .seat.turn"), text: "다른 사람의 차례예요. 하얗게 빛나는 패가 방금 나온 패예요. 무엇을 가져가는지 잘 보세요." },
];

/* ── 남의 행동과 모두에게 중요한 순간 ── */
const SECONDS = { play: 700, flip: 600, call: 700, set: 1000, gain: 400, steal: 300, ppeok: 800, shake: 1300, bonus: 500 };
export function news(before, view, { who }) {
  write(view);
  if (view.round !== before.round) {
    if (view.rounds > 1 && view.round === view.rounds) return { big: true, text: "마지막 판!", sub: view.carry > 1 ? `게다가 나가리 뒤라 ${view.carry}배예요` : "끝나고 칩이 가장 많은 사람이 이겨요" };
    if (view.carry > 1) return { big: true, text: `이번 판은 ${view.carry}배!`, sub: "지난 판이 나가리였어요" };
    return null;
  }
  if (view.no !== before.no + 1) return null;
  const played = view.log.find((s) => s.k === "play"), got = view.log.filter((s) => s.k === "gain").flatMap((s) => s.cards);
  const seat = (played ?? view.log.find((s) => s.k === "gain" || s.k === "flip"))?.seat;
  if (seat === undefined) return null;
  const after = view.log.reduce((sum, s) => sum + (SECONDS[s.k] ?? 0), 0), at = `[data-seat="${seat}"]`;
  const good = got.filter((c) => kindOf(c) !== "p").sort((a, b) => "gyt".indexOf(kindOf(a)) - "gyt".indexOf(kindOf(b)));
  if (good.length) return { seat, text: `${who(seat)} ${nameOf(good[0])}${got.length > 1 ? ` 등 ${got.length}장을` : josa(nameOf(good[0])).slice(-1)} 먹었어요`, at, after };
  if (got.length) return { seat, text: `${who(seat)} 피 ${got.length}장을 먹었어요`, at, after };
  return played ? { seat, text: `${who(seat)} ${monthOf(played.cards[0])}월 패를 내려놓았어요`, after } : null;
}
