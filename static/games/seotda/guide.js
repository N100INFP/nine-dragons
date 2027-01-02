// 섯다의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
// 내 패가 얼마나 좋은지는 비밀이다. 설명이 뜨는 때와 소리로 새지 않게, 패의 좋고 나쁨은 글만 다르게 쓴다.
import { el, button } from "/static/ui.js";
import { fly, pop, shake, burst, sfx } from "/static/fx.js";
import { ready, face } from "/static/games/_hwatu/cards.js";
import { draggable } from "/static/games/_cards/drag.js";
import { coins, peel } from "./game.js";

ready();
const two = (name, cards, sub = "") => el("figure", "", el("div", "cards", ...cards.map((c) => face(c))), el("figcaption", "", name, sub ? el("small", "", sub) : null));
const lesson = (...kids) => el("div", "lesson", ...kids);

export const core = [
  "화투 <b>두 장의 족보</b>가 가장 센 사람이 걸린 칩을 모두 가져가요.",
  "한 장 받고 걸고, 두 장째 받고 또 걸어요. 나쁘면 <b>다이</b>로 빠질 수 있어요.",
  "모두 빠지게 하면 <b>나쁜 패로도 이겨요.</b> 칩은 이 게임 안에서만 쓰는 점수예요.",
];

function tryPeel(stage, done) {
  const open = new Set(), name = el("p", "", "\u00a0"), cards = [0, 1];
  stage.append(el("div", "lesson big", ...cards.map((c, k) => peel(c, { open: false, reveal: () => {
    open.add(k);
    if (open.size < 2) return;
    name.replaceChildren(el("b", "", "1땡!"));
    pop(name, 1.5);
    done("1월이 두 장이라 1땡이에요. 아주 센 패예요! 실제 판에서도 내 패는 나만 볼 수 있어요.");
  } }))), name);
}
function tryBet(stage, done) {
  const total = el("b", "", "판돈 9"), pot = el("div", "pot", coins(9), total), table = el("div", "middle", pot), tray = coins(97);
  tray.classList.add("tray");
  let used = false;
  const call = async () => {
    if (used) return;
    used = true;
    table.classList.remove("aim");
    await fly(coins(6), tray, pot.firstChild, { scope: stage, ms: 300 });
    sfx("coin");
    total.textContent = "판돈 12";
    pop(total);
    done("콜! 앞사람과 똑같이 3칩을 냈어요. 더 크게 걸고 싶으면 따당, 쿼터, 하프 단추를 누르면 돼요.");
  };
  draggable(tray, { can: () => !used, move: (dx, dy) => { table.dataset.aim = "콜 3"; table.classList.toggle("aim", dy < -45); }, drop: ({ dy }) => { if (dy > -45) return false; call(); return false; } });
  stage.append(table, el("figure", "stage-tray", tray, el("figcaption", "", "내 칩")), button("콜 (칩 3)", "primary", call));
}
function tryBluff(stage, done) {
  const foe = el("div", "lesson", two("상대", [null, null], "하프로 걸었어요")), mine = el("div", "lesson", two("나: 2끗", [4, 36]));
  let used = false;
  const pick = (die) => () => {
    if (used) return;
    used = true;
    sfx(die ? "card" : "slam", .6);
    if (!die) shake(stage, .4);
    foe.replaceChildren(two("상대: 7끗", [8, 12], die ? "아무도 모르게 끝났어요" : ""));
    if (die) foe.replaceChildren(two("상대", [null, null], "끝까지 비밀"));
    done(die ? "잘 참았어요. 이미 낸 칩만 잃고 끝났어요. 상대가 정말 셌는지는 아무도 몰라요."
      : "상대는 7끗이라 졌어요. 하지만 반대로 내가 크게 걸었다면 상대가 겁먹고 죽었을지도 몰라요. 그게 허세의 재미예요.");
  };
  stage.append(foe, mine, el("div", "who3", button("다이", "plain", pick(true)), button("콜", "primary", pick(false))));
}
const LADDER = [["38광땡", [8, 28]], ["13광땡, 18광땡", [0, 28]], ["장땡 (10월 둘)", [36, 37]], ["9땡 … 1땡", [32, 33]], ["알리 (1, 2월)", [1, 5]], ["독사 (1, 4월)", [1, 13]], ["구삥 · 장삥 · 장사 · 세륙", [1, 33]], ["갑오 (끝자리 9)", [5, 25]], ["8끗 … 망통(0)", [5, 29]]];

export const tutorial = [
  { title: "두 장으로 겨뤄요", text: "1월부터 10월까지 두 장씩, 화투 20장으로 해요. 두 장을 받아 가장 센 사람이 <b>판돈</b>을 가져가요.",
    show(stage) { const won = two("이겼어요!", [32, 33], "9땡"); stage.append(lesson(won, two("졌어요", [5, 25], "9끗"))); burst(won, { count: 14 }); } },
  { title: "패를 쪼아 봐요", text: "패는 엎어져서 와요. <b>위로 천천히 밀어 쪼거나, 톡 눌러서 열어 보세요.</b> 두 장 다 열어 보세요.", task: true, show: tryPeel },
  { title: "센 순서", text: "위로 갈수록 세요. 족보가 아니면 두 달을 더한 <b>끝자리</b>로 겨뤄요. 이름은 늘 알려 드리니 외우지 않아도 돼요.",
    show: (stage) => stage.append(el("ol", "ladder", ...LADDER.map(([name, cards]) => el("li", "", el("b", "", name), ...cards.map((c) => face(c)))))) },
  { title: "칩을 밀어 넣어요", text: "앞사람이 3칩을 걸었어요. 계속하려면 똑같이 내야 해요. <b>내 칩을 위로 끌어 판돈에 넣으세요.</b>", task: true, show: tryBet },
  { title: "죽을까, 따라갈까?", text: "내 패는 2끗인데 상대가 크게 걸었어요. 정말 셀까요, 허세일까요? <b>하나를 골라 보세요.</b>", task: true, show: tryBluff },
  { title: "판을 뒤집는 패", text: "<b>땡잡이</b>는 9땡까지 잡고, <b>암행어사</b>는 13광땡과 18광땡을 잡아요. <b>구사</b>가 나오면 센 땡이 없을 때 판돈을 그대로 두고 다시 쳐요.",
    show: (stage) => stage.append(lesson(two("땡잡이", [8, 24]), two("암행어사", [12, 24]), two("구사", [13, 33]), two("멍텅구리 구사", [12, 32]))) },
  { title: "칩이 가장 많으면 승리", text: "정한 판이 끝났을 때 칩이 가장 많은 사람이 이겨요. 칩을 다 쓰면 남은 판은 구경해요. 아껴서 거세요!",
    show: (stage) => stage.append(el("div", "who3", ...[["나", 184], ["민지", 80], ["준호", 36]].map(([name, n]) => el("figure", "", coins(n), el("figcaption", "", `${name} ${n}`))))) },
];

/* ── 처음 나오는 상황 ── */
// 다음 사람이 금방 움직여도 설명할 틈이 있도록, 이번 판에 나온 말과 패를 기억한다. 모두 공개된 일이다.
let diary = { round: 0, no: 0, said: new Map(), show: null, again: false };
function write(view) {
  if (view.round !== diary.round || view.no < diary.no) diary = { round: view.round, no: 0, said: new Map(), show: null, again: false };
  if (view.no === diary.no) return;
  diary.no = view.no;
  for (const s of view.log) {
    if (s.k === "say") diary.said.set(`${s.seat}/${s.say}`, s);
    if (s.k === "show") { diary.show = s; diary.again ||= s.again.length > 0; }
  }
}
const now = (c) => diary.round === c.view.round;
const theySaid = (c, word) => now(c) && c.room.players.some((_, i) => i !== c.seat && diary.said.has(`${i}/${word}`));
const iSaid = (c, word) => now(c) && diary.said.has(`${c.seat}/${word}`);
const reason = (c) => (now(c) ? diary.show?.reason : null);
const again = (c, why) => now(c) && diary.again && c.view.phase !== "result" && reason(c) === why;

const closed = (word) => (word.charCodeAt(word.length - 1) - 0xac00) % 28 > 0;  // 받침이 있는가
const inHand = ({ view, seat }) => seat !== null && !view.over && view.phase !== "result" && view.alive.includes(seat);
const myTurn = (c) => inHand(c) && c.view.turn === c.seat && c.view.menu;
const opened = (c) => !c.find(".me .cover");
const result = (c) => c.view.phase === "result" && c.view.result;
const won = (c) => result(c) && c.seat !== null && result(c).winner === c.seat;
const fought = (c) => result(c) && Object.keys(result(c).shown).length > 0;
const MENU = ".menu", MIDDLE = ".middle", HAND = ".me .cards";

export const tips = [
  // 판이 끝난 뒤
  { id: "over", at: MIDDLE, when: (c) => c.view.over, text: "승부가 끝났어요. 칩이 가장 많은 사람이 승리해요." },
  { id: "hunter", at: MIDDLE, when: (c) => result(c)?.reason === "hunter", text: "<b>땡잡이</b>가 나왔어요! 3월 광과 7월 멧돼지는 1땡부터 9땡까지 잡아요. 땡이 없으면 가장 약한 망통이에요." },
  { id: "agent", at: MIDDLE, when: (c) => result(c)?.reason === "agent", text: "<b>암행어사</b>가 나왔어요! 4월 새와 7월 멧돼지는 13광땡과 18광땡을 잡아요." },
  { id: "side", at: MIDDLE, when: (c) => result(c)?.wins.length > 1, text: "올인한 사람은 자기가 낸 만큼씩만 가져갈 수 있어요. 나머지 칩은 더 낸 사람끼리 따로 가렸어요." },
  { id: "bluffed", at: MIDDLE, when: (c) => won(c) && !fought(c), text: "모두 죽어서 내가 가져왔어요! 무슨 패였는지는 아무도 몰라요." },
  { id: "allDied", at: MIDDLE, when: (c) => result(c) && !fought(c) && !won(c), text: "한 사람만 남아서 그 사람이 판돈을 가져갔어요. 정말 센 패였는지는 비밀이에요." },
  { id: "won", at: ".me", when: (c) => won(c) && fought(c), text: "족보를 겨뤄서 이겼어요! 판돈이 모두 내 것이에요. 이긴 사람이 다음 판의 <b>선</b>이 돼요." },
  { id: "lost", at: MIDDLE, when: (c) => fought(c) && c.seat !== null && !won(c), text: "끝까지 남은 사람들이 패를 펴서 겨뤘어요. 금색으로 빛나는 자리가 이긴 사람이에요." },
  { id: "broke", at: ".me .chips", when: (c) => c.seat !== null && !c.view.over && !c.view.chips[c.seat] && (result(c) || !c.view.playing.includes(c.seat)), text: "칩을 다 써서 남은 판은 구경해요." },
  { id: "next", do: true, at: ".bar .primary", when: (c) => result(c) && c.find(".bar .primary"), text: "다 봤으면 눌러서 다음 판으로 가세요. 그냥 두어도 넘어가요." },

  // 다시 치기
  { id: "nine", at: MIDDLE, when: (c) => again(c, "nine"), text: "<b>구사</b>(4월과 9월)가 나왔어요. 가장 센 패가 알리 이하라서 판돈을 그대로 두고 다시 쳐요." },
  { id: "fool", at: MIDDLE, when: (c) => again(c, "fool"), text: "<b>멍텅구리 구사</b>(4월 새와 9월 술잔)가 나왔어요. 9땡이 있어도 판돈을 그대로 두고 다시 쳐요." },
  { id: "tie", at: MIDDLE, when: (c) => again(c, "tie"), text: "가장 센 패가 똑같아서 비겼어요. 비긴 사람끼리 판돈을 그대로 두고 다시 쳐요." },

  // 내 패
  { id: "peel", do: true, at: HAND, when: (c) => inHand(c) && c.view.phase === "bet1" && !opened(c), text: "첫 번째 패예요. <b>위로 천천히 밀어 쪼거나</b>, 톡 눌러서 보세요. 나만 볼 수 있어요." },
  { id: "peel2", do: true, at: HAND, when: (c) => inHand(c) && c.view.phase === "bet2" && !opened(c), text: "두 번째 패가 왔어요! 두 장이 모이면 족보가 정해져요. 떨리는 마음으로 쪼아 보세요." },

  // 내 차례
  { id: "sure", do: true, at: ".sure", when: (c) => myTurn(c) && c.find(".sure"), text: "한 번 더 누르면 가진 칩을 <b>모두</b> 걸어요. 지면 다 잃을 수 있어요." },
  { id: "short", do: true, at: ".menu .call", when: (c) => myTurn(c) && c.view.menu.call === c.view.chips[c.seat], text: "콜하려면 가진 칩을 다 내야 해요. 모자라도 괜찮아요. 낸 만큼만 겨뤄요." },
  { id: "call", do: true, at: MENU, when: (c) => myTurn(c) && opened(c) && c.view.menu.call !== undefined, text: ({ view }) => `누군가 걸었어요. 계속하려면 <b>${view.menu.call}칩</b>을 내요. 내 칩을 판돈으로 밀거나 콜을 누르세요. 나쁜 패면 다이!` },
  { id: "check", do: true, at: MENU, when: (c) => myTurn(c) && opened(c) && c.view.menu.check !== undefined, text: "아직 아무도 안 걸었어요. <b>체크</b>는 공짜로 넘기기, <b>삥</b>은 기본 칩만 걸기예요. 판돈을 톡톡 두드려도 체크예요." },
  { id: "double", at: ".menu .double", when: (c) => myTurn(c) && opened(c) && c.find(".menu .double"), text: "<b>따당</b>은 앞사람이 건 칩의 두 배로 올리는 거예요. 다음 사람은 그만큼 내거나 죽어야 해요." },
  { id: "half", at: ".menu .half", when: (c) => myTurn(c) && opened(c) && c.find(".menu .half"), text: "<b>쿼터</b>는 판돈의 4분의 1, <b>하프</b>는 절반을 더 걸어요. 크게 걸수록 상대가 겁을 먹어요." },
  { id: "capped", at: MENU, when: (c) => myTurn(c) && c.view.menu.call !== undefined && c.view.menu.allin === undefined && c.view.menu.call < c.view.chips[c.seat], text: "지금은 더 올릴 수 없어요. 한 번의 베팅에서 두 번까지만 올릴 수 있고, 받을 사람이 없을 때도 못 올려요." },
  { id: "fold", at: HAND, when: (c) => myTurn(c) && opened(c) && c.view.menu.die !== undefined && c.view.round > 1, text: "포기할 때는 내 패를 잡아 판돈 쪽으로 던져도 돼요. 다이와 똑같아요." },

  // 누군가의 말
  { id: "iAllin", at: ".me", when: (c) => inHand(c) && iSaid(c, "allin"), text: "칩을 다 걸었어요. 이제 더 할 일은 없어요. 패를 펼 때까지 기다리면 돼요." },
  { id: "iDied", at: ".me", when: (c) => c.seat !== null && c.view.phase !== "result" && c.view.folded.includes(c.seat), text: "이번 판은 죽었어요. 이미 낸 칩은 돌아오지 않지만, 더 잃지도 않아요." },
  { id: "theirAllin", at: ".say.allin", when: (c) => inHand(c) && theySaid(c, "allin") && c.find(".say.allin"), text: "가진 칩을 모두 건 <b>올인</b>이에요. 정말 센 패이거나, 대단한 허세예요." },
  { id: "theirRaise", at: ".seat .say", when: (c) => inHand(c) && ["half", "quarter", "double"].some((w) => theySaid(c, w)) && c.find(".seat .say"), text: "누군가 판을 키웠어요. 말풍선의 숫자가 건 칩이에요. 세게 걸수록 좋은 패일 수 있지만, 허세일 수도 있어요." },
  { id: "theirDie", at: ".seat.dead", when: (c) => inHand(c) && theySaid(c, "die") && c.find(".seat.dead"), text: "<b>다이</b>, 이번 판을 포기한 사람이에요. 남은 사람이 적을수록 이기기 쉬워요." },

  // 여유 있을 때
  {
    id: "name", at: ".me .hint", when: (c) => inHand(c) && c.view.phase === "bet2" && opened(c) && c.view.name,
    text: ({ view }) => ({
      땡잡이: "<b>땡잡이</b>! 누군가 9땡 이하의 땡을 쥐고 있으면 내가 이겨요. 없으면 가장 약한 망통이에요.",
      암행어사: "<b>암행어사</b>! 13광땡이나 18광땡을 잡아요. 없으면 1끗이에요.",
      구사: "<b>구사</b>예요. 가장 센 패가 알리 이하면 다시 쳐요. 버틸 만한 패예요.",
      "멍텅구리 구사": "<b>멍텅구리 구사</b>예요. 9땡이 있어도 다시 쳐요. 끝까지 버텨 보세요.",
    })[view.name] ?? `내 족보는 <b>${view.name}</b>${closed(view.name) ? "이에요" : "예요"}. ${/땡$/.test(view.name) ? "아주 세요! 들키지 않게 칩을 더 받아 내 보세요." : /끗$|망통|갑오/.test(view.name) ? "족보가 아니라서 끝자리로 겨뤄요. 9끗(갑오)이 가장 높아요." : "끗보다 세지만 땡보다는 약해요."}`,
  },
  { id: "pot", at: ".pot", when: (c) => inHand(c), text: "지금까지 모인 <b>판돈</b>이에요. 시작할 때 모두 기본 칩을 내고, 이긴 사람이 다 가져가요." },
  { id: "unit", at: MIDDLE, when: (c) => inHand(c) && c.view.unit > 1, text: "한 명 남을 때까지 하는 판이라, 10판마다 기본 판돈이 두 배가 돼요." },
  { id: "dealer", at: ".sun", when: (c) => inHand(c) && c.view.round > 1 && c.find(".sun"), text: "<b>선</b>은 먼저 거는 사람이에요. 바로 앞 판을 이긴 사람이 맡아요." },
  { id: "someoneOut", at: ".seat.out", when: (c) => inHand(c) && c.find(".seat.out"), text: "칩을 다 쓴 사람은 남은 판을 구경해요." },
  { id: "last", at: MIDDLE, when: (c) => inHand(c) && c.view.rounds && c.view.round === c.view.rounds, text: "마지막 판이에요! 이번 판이 끝나면 칩이 가장 많은 사람이 승리해요." },
  { id: "wait", do: true, at: ".seat.turn", when: (c) => inHand(c) && c.view.turn !== c.seat && c.find(".seat.turn"), text: "노란 테두리가 있는 사람의 차례예요. 얼마를 거는지 잘 보세요." },
];

/* ── 남의 행동과 모두에게 중요한 순간 ── */
const WORDS = { check: "체크했어요", call: "콜했어요", die: "이번 판을 포기했어요", bbing: "삥을 걸었어요", double: "따당!", quarter: "쿼터!", half: "하프!" };
export function news(before, view, { seat, who }) {
  write(view);
  const list = [];
  if (view.round !== before.round) {
    if (view.rounds && view.round === view.rounds) list.push({ big: true, text: "마지막 판!", sub: "끝나면 칩이 가장 많은 사람이 이겨요" });
    else if (view.unit > before.unit) list.push({ big: true, text: "판돈이 올라요", sub: `이제 기본 ${view.unit}칩이에요` });
  }
  if (view.no === before.no) return list;
  const s = view.log.find((x) => x.k === "say");
  const raise = s && ["double", "quarter", "half"].includes(s.say);
  // 올인은 화면 가운데에 크게 나온다. 체크, 콜, 다이는 바로 내 차례가 될 때만 한 줄로 알린다
  if (s && WORDS[s.say] && (raise || view.turn === seat)) {
    list.push({ seat: s.seat, text: `${who(s.seat)} ${WORDS[s.say]}${raise ? ` ${s.chips}칩을 냈어요` : ""}`, at: raise ? `[data-seat="${s.seat}"]` : undefined });
  }
  if (before.phase === "bet1" && view.phase === "bet2") list.push({ text: "두 장째를 받았어요. 다시 걸어요", after: 1100 });
  return list;
}
