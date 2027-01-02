// 오목의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { scene, sideOf } from "/static/games/baduk/stones.js";
import { trial, stoneTips, stoneNews } from "/static/games/baduk/lesson.js";
import { cfg } from "./game.js";
import { read, threat, makesFive } from "./rules.js";

export const core = [
  "번갈아 돌을 하나씩 놓아서 <b>다섯 개를 먼저 이으면</b> 이겨요.",
  "가로, 세로, 대각선 어느 쪽이든 좋아요.",
  "상대가 <b>양쪽이 빈 셋</b>이나 <b>넷</b>을 만들면 바로 막아야 해요.",
];

export const tutorial = [
  {
    title: "다섯을 이으면 이겨요", text: "흑과 백이 하나씩 번갈아 놓아요. 가로, 세로, 대각선으로 <b>다섯 개를 먼저 이은 사람</b>이 이겨요.",
    show: (stage) => {
      const b = scene([".......", ".01....", ".1011..", "...0...", "..1.0..", ".....0.", "......."]);
      b.querySelectorAll(".black").forEach((s) => s.classList.add("five"));
      stage.append(b);
    },
  },
  {
    title: "직접 이겨 보세요", text: "한 자리만 더 두면 다섯이에요. <b>초록 자리를 고르고 \"착수\"를 누르고 있다가 떼 보세요.</b> 게이지가 높을수록 세게 내리쳐요.",
    task: true,
    show: (stage, done) => trial(stage, {
      rows: [".......", ".......", ".1.1...", ".0000..", "..1.1..", ".......", "......."], target: 26, cfg,
      after: (v) => { v.line = [22, 23, 24, 25, 26]; v.over = true; v.reason = "five"; },
      done: () => done("다섯 개! 이렇게 이겨요. 세게 내리치는 것은 기분일 뿐, 승부에는 영향이 없어요."),
    }),
  },
  {
    title: "넷은 바로 막아요", text: "상대 백이 넷을 이었어요. 다음 차례에 다섯이 돼요. <b>비어 있는 끝을 막아 보세요.</b>",
    task: true,
    show: (stage, done) => trial(stage, {
      rows: [".......", "...0...", ".......", "01111..", "..0....", ".......", "......."], target: 26, cfg: { ...cfg, proud: null },
      done: () => done("막았어요! 양쪽이 다 비어 있는 넷이었다면 막을 수 없었을 거예요."),
    }),
  },
  {
    title: "양쪽이 빈 셋이 무서워요", text: "이 셋을 그냥 두면 <b>양쪽이 빈 넷</b>이 돼요. 한쪽을 막아도 다른 쪽으로 다섯이 되지요. 셋일 때 미리 막으세요.",
    show: (stage) => stage.append(scene([".......", ".......", "..0....", "..111..", "...0...", ".......", "......."], [[22, "spot"], [26, "spot"]])),
  },
  {
    title: "쌍삼은 둘 수 없어요", text: "양쪽이 빈 셋을 <b>한 번에 두 개</b> 만드는 자리는 너무 세서 금지예요. 다섯이 되는 자리라면 괜찮아요. 이 규칙은 대기방에서 끌 수 있어요.",
    show: (stage) => stage.append(scene([".......", ".......", "....0..", "..00...", "....0..", ".......", "......."], [[25, "cant", "✕"]])),
  },
];

const mine = ({ view, seat }) => seat !== null && !view.over && view.turn === seat && view.ask === null;
// 상대가 방금 만든 노림. 한 국면에서 한 번만 셈한다
let memo = ["", null];
function danger({ view }) {
  if (view.last === null) return null;
  if (memo[0] !== view.board) memo = [view.board, threat(read(view.board), view.last)];
  return memo[1];
}
let chance = ["", false];
function canWin({ view, seat }) {
  const key = view.board + seat;
  if (chance[0] !== key) { const c = read(view.board), me = sideOf(view, seat) + 1; chance = [key, c.some((v, i) => !v && makesFive(c, i, me))]; }
  return chance[1];
}

export const tips = [
  { id: "full", at: ".board", when: ({ view }) => view.over && view.reason === "full", text: "판이 가득 찼는데 다섯이 없어요. 비겼어요." },
  { id: "won", at: ".status", when: ({ view, room, seat }) => view.reason === "five" && seat !== null && room.winners.includes(seat), text: "다섯을 이었어요! 빨간 줄이 이긴 다섯 개예요." },
  { id: "lost", at: ".status", when: ({ view, room, seat }) => view.reason === "five" && seat !== null && !room.winners.includes(seat), text: "상대가 다섯을 이었어요. 넷이 되기 전, 양쪽이 빈 셋일 때 막는 것이 비결이에요." },
  ...stoneTips.urgent,
  { id: "win", do: true, at: ".board", when: (c) => mine(c) && canWin(c), text: "한 수만 더 두면 다섯이 되는 자리가 있어요. 찾아보세요!" },
  { id: "four", do: true, at: ".last", when: (c) => mine(c) && danger(c)?.n === 4, text: "상대가 <b>넷</b>을 만들었어요. 지금 막지 않으면 다음에 져요." },
  { id: "three", do: true, at: ".last", when: (c) => mine(c) && danger(c)?.n === 3, text: "상대가 <b>양쪽이 빈 셋</b>을 만들었어요. 더 커지기 전에 한쪽을 막는 편이 좋아요." },
  { id: "samsam", do: true, at: ".ghost.no", when: (c) => mine(c) && c.find(".ghost.no"), text: "여기는 <b>쌍삼</b>이에요. 양쪽이 빈 셋이 한 번에 두 개 생겨서 둘 수 없어요." },
  { id: "myfour", at: ".last", when: (c) => c.seat !== null && !c.view.over && c.view.turn === 1 - c.seat && danger(c)?.n === 4, text: "넷을 만들었어요! 상대는 지금 막아야 해요. 이 빛은 나에게만 보여요." },
  { id: "mythree", at: ".last", when: (c) => c.seat !== null && !c.view.over && c.view.turn === 1 - c.seat && danger(c)?.n === 3, text: "양쪽이 빈 셋이에요. 상대가 막지 않으면 다음에 이길 수 있어요. 이 빛은 나에게만 보여요." },
  ...stoneTips.playing("가운데 가까이에 두면 여러 방향으로 이을 수 있어요."),
];

export const news = stoneNews;
