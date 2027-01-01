// 바둑의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el } from "/static/ui.js";
import { sfx } from "/static/fx.js";
import { scene, sideOf } from "./stones.js";
import { trial, stoneTips, stoneNews } from "./lesson.js";
import { group } from "./rules.js";

export const core = [
  "빈 곳을 내 돌로 둘러싸면 <b>내 집</b>이에요. 집이 더 많은 사람이 이겨요.",
  "상대 돌의 <b>상하좌우 빈 길을 모두 막으면</b> 따낼 수 있어요.",
  "더 둘 곳이 없으면 <b>쉬기</b>. 둘이 이어서 쉬면 집을 세요.",
];

// 죽은 돌 하나를 눌러 들어내 보는 쪽
function markDead(stage, done) {
  const dead = 8, rows = ["...01..", ".1.01..", "...01..", "...01..", "...01..", "...01..", "...01.."];
  const board = scene(rows, [[dead, "spot"]]), marks = board.querySelector(".marks");
  board.style.cursor = "pointer";
  let over = false;
  board.onpointerup = (e) => {
    const r = board.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 7), y = Math.floor((e.clientY - r.top) / r.height * 7);
    if (over || y * 7 + x !== dead) return;
    over = true;
    sfx("pick");
    board.querySelector(`[data-i="${dead}"]`).classList.add("dead");
    const full = scene(rows, [...rows.join("")].flatMap((c, i) => {
      const col = i % 7;
      return col < 3 ? [[i, "land black new"]] : col > 4 ? [[i, "land white new"]] : [];
    }));
    marks.replaceChildren(...full.querySelector(".marks").children);
    done("따낸 돌 하나는 한 집이에요. 흑은 21집과 따낸 돌 1개, 백은 14집에 덤 6집 반. 흑이 1집 반 차이로 이겼어요.");
  };
  stage.append(board);
}

export const tutorial = [
  {
    title: "둘러싸면 내 집", text: "돌은 줄이 만나는 곳에 놓아요. 빈 곳을 내 돌로 둘러싸면 내 집이 돼요. <b>귀퉁이가 가장 적은 돌로 둘러쌀 수 있어요.</b>",
    show: (stage) => stage.append(scene(["...0...", "...0...", "...0...", "0000...", ".......", ".......", "......."], [0, 1, 2, 7, 8, 9, 14, 15, 16].map((i) => [i, "land black new"]))),
  },
  {
    title: "돌의 숨구멍, 활로", text: "돌에서 상하좌우로 이어진 빈 자리가 <b>활로</b>예요. 가운데의 돌은 네 개예요. 이어진 돌은 활로를 함께 써요.",
    show: (stage) => stage.append(scene([".......", ".......", ".......", "...1...", ".......", ".......", "......."], [17, 23, 25, 31].map((i) => [i, "spot"]))),
  },
  {
    title: "직접 따내 보세요", text: "백 돌 두 개의 활로가 하나만 남았어요. 이런 상태를 <b>단수</b>라고 해요. <b>초록 자리를 고르고 \"착수\"를 눌러 막아 보세요.</b>",
    task: true,
    show: (stage, done) => trial(stage, {
      rows: [".......", ".......", "..00...", ".011...", "..00...", ".......", "......."], target: 25,
      cfg: { info: (v, seat) => (seat ? "" : el("span", "", "따낸 돌 ", el("b", "", v.caps[0]))) },
      after: (v) => { v.board = v.board.slice(0, 23) + ".." + v.board.slice(25); v.caps[0] = 2; },
      done: () => done("두 개를 따냈어요! 따낸 돌은 마지막에 하나가 한 집이 돼요."),
    }),
  },
  {
    title: "둘 수 없는 자리", text: "활로가 없는 자리에는 둘 수 없어요. 여기에 흑을 두면 숨 쉴 곳이 없지요. 다만 거기 두어서 상대를 따낼 수 있다면 괜찮아요.",
    show: (stage) => stage.append(scene([".......", ".......", "...1...", "..1.1..", "...1...", ".......", "......."], [[24, "cant", "✕"]])),
  },
  {
    title: "패는 한 번 쉬었다가", text: "서로 한 개씩 끝없이 따내는 모양이 <b>패</b>예요. 방금 따인 자리는 빨간 네모로 보여요. 다른 곳에 한 번 둔 뒤에 되따낼 수 있어요.",
    show: (stage) => stage.append(scene([".......", ".......", "..01...", ".0.01..", "..01...", ".......", "......."], [[23, "ko"]])),
  },
  {
    title: "눈이 둘이면 살아요", text: "따로 떨어진 빈 자리가 안에 두 개 있으면, 상대는 둘을 한 번에 막을 수 없어서 <b>절대 잡히지 않아요.</b>",
    show: (stage) => stage.append(scene([".0.01..", "00001..", "11111..", ".......", ".......", ".......", "......."], [[0, "spot"], [2, "spot"]])),
  },
  {
    title: "마지막에 집을 세요", text: "둘 다 쉬면 계가예요. 살 길이 없는 돌은 눌러서 죽은 돌로 표시해요. <b>흑집에 갇힌 백 돌을 눌러 보세요.</b>",
    task: true, show: markDead,
  },
];

const mine = ({ view, seat }) => seat !== null && !view.over && view.turn === seat && view.ask === null;
const has = (c) => c.seat !== null;
// 한 수짜리 단수인 돌이 있는지. 한 국면에서 한 번만 셈한다
let memo = ["", [false, false]];
function atari({ view }) {
  if (memo[0] === view.board) return memo[1];
  const seen = new Set(), out = [false, false];
  for (let i = 0; i < view.board.length; i++) {
    if (view.board[i] === "." || seen.has(i)) continue;
    const g = group(view.board, view.size, i);
    g.stones.forEach((s) => seen.add(s));
    if (g.edge.size === 1) out[+view.board[i]] = true;
  }
  memo = [view.board, out];
  return out;
}
const stonesOn = (v) => v.board.length - v.board.split(".").length + 1;

export const tips = [
  { id: "counted", at: ".count", when: ({ view }) => view.over && view.reason === "score", text: "집과 따낸 돌을 더한 수가 많은 쪽이 이겨요. 나중에 둔 백은 불리해서 <b>덤</b>을 더 받아요." },
  ...stoneTips.urgent,
  { id: "agreed", at: ".status", when: (c) => has(c) && c.view.scoring && !c.view.over && c.view.agreed[c.seat] && !c.view.agreed[1 - c.seat], text: "상대도 동의하면 집을 세요. 누구든 표시를 바꾸면 둘 다 다시 확인해요." },
  { id: "dead", do: true, at: ".board", when: (c) => has(c) && c.view.scoring && !c.view.over && !c.view.agreed[c.seat] && !c.view.dead.length, text: "네모는 누구의 집인지 보여 줘요. 살 길이 없는데 남아 있는 돌이 있으면 눌러서 <b>죽은 돌</b>로 표시하세요." },
  { id: "deadseen", at: ".stone.dead", when: (c) => has(c) && c.view.scoring && !c.view.over && c.view.dead.length, text: "흐린 돌은 죽은 돌이에요. 들어내서 상대의 집으로 세요. 틀렸으면 다시 눌러 되살리세요." },
  { id: "agree", do: true, at: ".tools", when: (c) => has(c) && c.view.scoring && !c.view.over && !c.view.agreed[c.seat], text: "맞으면 <b>이대로 계가</b>, 생각이 다르면 <b>이어서 두기</b>로 더 두어서 가려요." },
  { id: "passed", do: true, at: ".tools", when: (c) => mine(c) && c.view.passes === 1, text: "상대가 쉬었어요. 나도 <b>쉬기</b>를 누르면 집을 세고, 더 둘 곳이 있으면 계속 두어도 돼요." },
  { id: "ipassed", do: true, at: ".top .player", when: (c) => has(c) && !c.view.over && c.view.passes === 1 && c.view.turn === 1 - c.seat, text: "내가 쉬었어요. 상대도 쉬면 집을 세고, 상대가 두면 판이 이어져요." },
  { id: "nope", do: true, at: ".ghost.no", when: (c) => mine(c) && c.find(".ghost.no") && !/패/.test(c.find(".status").textContent), text: "여기는 <b>활로가 없어서</b> 둘 수 없어요. 거기 두어서 상대를 따낼 때만 둘 수 있어요." },
  { id: "ko", do: true, at: ".ko", when: (c) => mine(c) && c.view.ko !== null, text: "<b>패</b>예요. 빨간 네모에는 지금 바로 되따낼 수 없어요. 다른 급한 곳에 먼저 두세요." },
  { id: "took", at: ".bottom .player", when: (c) => has(c) && c.view.caps[sideOf(c.view, c.seat)] > 0, text: "상대 돌을 따냈어요! 따낸 돌은 마지막에 하나가 한 집이 돼요." },
  { id: "taken", at: ".top .player", when: (c) => has(c) && c.view.caps[1 - sideOf(c.view, c.seat)] > 0, text: "내 돌이 잡혔어요. 활로가 하나 남았을 때 늘려서 달아나거나, 작으면 버리고 더 큰 곳에 두세요." },
  { id: "save", do: true, at: ".board", when: (c) => mine(c) && atari(c)[sideOf(c.view, c.seat)], text: "<b>단수</b>예요! 활로가 하나만 남은 내 돌이 있어요. 이어서 늘리거나, 둘러싼 돌을 따내세요." },
  { id: "catch", do: true, at: ".board", when: (c) => mine(c) && atari(c)[1 - sideOf(c.view, c.seat)], text: "활로가 하나만 남은 상대 돌이 있어요. 그 자리를 막으면 따낼 수 있어요." },
  { id: "myatari", at: ".last", when: (c) => has(c) && !c.view.over && c.view.turn === 1 - c.seat && atari(c)[1 - sideOf(c.view, c.seat)], text: "상대 돌을 <b>단수</b>로 몰았어요. 빛난 돌이 다음에 따낼 수 있는 돌이에요. 이 빛은 나에게만 보여요." },
  { id: "handicap", at: ".board", when: (c) => has(c) && c.view.handicap > 0 && c.view.count === 0, text: "접바둑이에요. 흑이 돌을 미리 놓은 대신 백이 먼저 두고, 덤은 반 집이에요." },
  { id: "end", at: ".tools", when: (c) => mine(c) && stonesOn(c.view) > c.view.board.length * 0.5, text: "빈 곳이 줄었어요. 경계가 모두 막히고 더 얻을 곳이 없으면 <b>쉬기</b>를 누르세요. 내 집을 내가 메우면 손해예요." },
  ...stoneTips.playing("귀퉁이 가까이(가장자리에서 셋째 줄쯤)가 집을 짓기 쉬워요."),
  { id: "plan", at: ".board", when: (c) => mine(c) && c.view.count >= 6, text: "돌을 서로 이으면 활로가 늘어 튼튼해져요. 내 돌은 잇고, 상대 돌은 끊어 보세요." },
];

export function news(before, view, more) {
  const { who } = more, out = [];
  if (view.passes > before.passes && before.turn !== null) out.push({ seat: before.turn, text: `${who(before.turn)} 쉬었어요`, at: ".top .player" });
  if (view.scoring && !before.scoring) out.push({ big: true, text: "계가 시작", sub: "둘 다 쉬었어요. 집을 확인해요", after: 0 });
  for (const color of [0, 1]) {
    const n = view.caps[color] - before.caps[color], seat = color ? 1 - view.black : view.black;
    if (n >= 5 && view.count > before.count) out.push({ big: true, text: `${n}개를 따냈어요!`, sub: more.name(seat) });
    else if (n > 0 && view.count > before.count) out.push({ seat, text: `${who(seat)} 돌 ${n}개를 따냈어요`, after: 440 });
  }
  if (before.scoring && view.scoring && !view.over) {
    if (before.dead.join() !== view.dead.join()) out.push({ seat: view.actor, text: `${who(view.actor)} 죽은 돌 표시를 바꿨어요`, at: ".board" });
    for (const s of [0, 1]) if (view.agreed[s] && !before.agreed[s]) out.push({ seat: s, text: `${who(s)} 계가에 동의했어요` });
  }
  if (before.scoring && !view.scoring) out.push({ seat: view.actor, text: `${who(view.actor)} 이어서 두자고 했어요` });
  return [...out, stoneNews(before, view, more)];
}
