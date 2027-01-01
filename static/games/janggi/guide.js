// 장기의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { around, commonTips, duelNews, gallery, mine, playing, theirs, trial } from "../_duel/guide.js";
import { background, spec } from "./game.js";

const NAMES = { K: "궁", A: "사", R: "차", C: "포", H: "마", E: "상", P: "졸", p: "병" };
const scene = ({ palaces = [], ...s }) => ({ ...s, background: background(s.rows[0].length, s.rows.length, palaces, []) });
const line = (r, c) => !r || !c;
const free = (ch, text, way, size = 7) => scene({ ch, name: NAMES[ch], text, ...around(ch, size, way) });
const inPalace = (ch, text, rows, from, to) => scene({ ch, name: NAMES[ch], text, rows, from, moves: { [from]: to }, palaces: [[1, 1]] });

export const core = [
  "번갈아 한 수씩 둬서 상대의 <b>궁(초·한)을 피할 곳 없이</b> 몰아넣으면 이겨요.",
  "말을 누르면 <b>갈 수 있는 곳</b>이 초록 점으로 보여요. 상대 말이 있는 곳으로 가면 잡아요.",
  "<b>장군!</b>이 뜨면 내 궁이 위험해요. 반드시 피하거나 막아야 해요(멍군).",
  "한자가 어려우면 판 아래의 <b>한글로</b>를 누르세요.",
];

export const tutorial = [
  {
    title: "말마다 가는 길이 달라요", text: "말을 하나씩 눌러 보세요. 초록 점이 그 말이 갈 수 있는 곳이에요. 마와 상은 <b>지나는 길에 말이 있으면</b> 못 가요.",
    show: gallery(spec, [
      free("R", "차: 가로와 세로로 막힐 때까지 쭉 가요. 가장 센 말이에요.", line),
      scene({ ch: "C", name: "포", text: "포: 말 하나를 꼭 뛰어넘어야 가요. 여기서는 졸을 넘어 그 너머로 가요.", rows: ["...p...", ".......", ".......", "...P...", ".......", "...C...", "......."], from: "5,3", moves: { "5,3": ["2,3", "1,3", "0,3"] } }),
      free("H", "마: 곧게 한 칸 간 다음 대각선으로 한 칸 가요.", (r, c) => Math.abs(r * c) === 2),
      free("E", "상: 곧게 한 칸 간 다음 대각선으로 두 칸 가요.", (r, c) => Math.abs(r * c) === 6),
      free("P", "졸(병): 앞이나 옆으로 한 칸. 뒤로는 못 가요.", (r, c) => Math.abs(r) + Math.abs(c) === 1 && r < 1),
    ]),
  },
  {
    title: "궁성 안은 특별해요", text: "궁과 사는 X자가 그려진 <b>궁성</b> 밖으로 못 나가요. 궁성 안에서는 차, 포, 졸도 대각선을 탈 수 있어요.",
    show: gallery(spec, [
      inPalace("K", "궁: 선을 따라 한 칸씩, 궁성 안에서만 움직여요.", ["...", ".K.", "..."], "1,1", ["0,0", "0,1", "0,2", "1,0", "1,2", "2,0", "2,1", "2,2"]),
      inPalace("A", "사: 궁과 똑같이 움직이며 궁을 지켜요. 변의 가운데에서는 대각선이 없어요.", ["...", "...", ".A."], "2,1", ["2,0", "2,2", "1,1"]),
      inPalace("R", "차: 귀퉁이에서 대각선으로도 쭉 가요.", ["...", "...", "R.."], "2,0", ["1,0", "0,0", "2,1", "2,2", "1,1", "0,2"]),
      inPalace("C", "포: 가운데 말을 넘어 맞은편 귀퉁이로 가요.", ["..p", ".A.", "C.."], "2,0", ["0,2"]),
      inPalace("P", "졸: 상대 궁성에 들어가면 대각선 앞으로도 가요.", ["...", "...", "P.."], "2,0", ["1,0", "2,1", "1,1"]),
    ]),
  },
  {
    title: "포로 잡아 봐요", text: "포는 다른 말 하나를 <b>뛰어넘어서</b> 잡아요. 포끼리는 넘지도, 잡지도 못해요. <b>졸을 넘어 상대 마를 잡아 보세요.</b>", task: true,
    show: trial(spec, scene({
      rows: ["..h..", ".....", ".....", "..P..", "..C.."], moves: { "4,2": ["2,2", "1,2", "0,2"] }, hint: "포를 누르고, 빨간 고리가 있는 곳으로 가 보세요.",
      judge: (a, z) => (z === "0,2" ? { say: "졸을 뛰어넘어 마를 잡았어요! 포는 이렇게 멀리서 갑자기 나타나요." } : { retry: true, say: "그곳도 갈 수 있지만, 이번에는 빨간 고리의 마를 잡아 보세요." }),
    })),
  },
  {
    title: "장군을 받으면 멍군", text: "상대 차가 내 궁을 노려요. <b>피하거나, 막거나, 차를 잡거나</b> 셋 중 하나를 꼭 해야 해요. 마음에 드는 방법으로 해 보세요.", task: true,
    show: trial(spec, scene({
      rows: ["..r..", ".A...", "..KH.", "....."], check: "2,2", palaces: [[2, 2]],
      moves: { "2,2": ["1,3", "2,1", "3,1", "3,3"], "1,1": ["1,2"], "2,3": ["0,2"] },
      judge: (a, z) => ({ say: z === "0,2" ? "가장 좋은 방법이에요! 궁을 노리던 차를 마로 잡았어요." : a === "1,1" ? "사로 길을 막았어요. 궁 곁에 사를 두면 이렇게 든든해요." : "궁이 차의 길에서 벗어났어요. 마로 차를 잡는 방법도 있었어요." }),
    })),
  },
  {
    title: "외통으로 이겨 봐요", text: "차 하나가 둘째 줄을 막고 있어요. <b>남은 차를 움직여</b> 상대 궁이 피할 곳 없게 해 보세요. 이것이 <b>외통</b>이에요.", task: true,
    show: trial(spec, scene({
      rows: ["..k..", "R....", ".....", "....R"], palaces: [[1, 2]], moves: { "3,4": ["0,4", "1,4", "2,4", "3,3", "3,2", "3,1", "3,0"], "1,0": ["0,0", "1,1", "1,2", "1,3", "1,4", "2,0"] },
      hint: "궁이 있는 맨 윗줄을 통째로 노리려면 어디로 가야 할까요?",
      judge: (a, z) => (z === "0,4" ? { mate: true, say: "외통! 윗줄과 둘째 줄이 모두 차의 길이라 궁이 피할 곳이 없어요." } : { retry: true, say: a === "1,0" ? "이 차는 둘째 줄을 막고 있어야 해요. 다른 차를 움직여 보세요." : "아직 궁이 피할 수 있어요. 맨 윗줄 끝으로 가 보세요." }),
    })),
  },
  {
    title: "빅장과 점수", text: "두 궁이 사이에 아무것도 없이 마주 보면 <b>빅장</b>이에요. 상대가 풀지 않으면 비겨요. 둘이 이어서 쉬거나 200수가 되면 남은 말의 점수로 가려요. 나중에 두는 한은 1.5점을 더 받아요.",
    show: trial(spec, scene({ rows: [".....", "..k..", ".....", ".....", "..K..", "....."], palaces: [[1, 2], [4, 2]] })),
  },
];

const bikRule = { draw: "풀지 않으면 <b>비겨요.</b>", score: "풀지 않으면 <b>점수</b>로 승패를 가려요." };
// 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다
export const tips = commonTips({
  names: NAMES,
  endings: {
    mate: "장군을 피할 방법이 없어서 <b>외통</b>으로 끝났어요.",
    bikjang: "두 궁이 마주 본 <b>빅장</b>을 풀지 않아서 끝났어요.",
    rest: "둘이 이어서 한수쉼을 해서, 남은 말의 점수로 가렸어요. 한은 덤 1.5점을 더 받아요.",
    long: "200수가 되어 남은 말의 점수로 가렸어요. 한은 덤 1.5점을 더 받아요.",
    agreed: "서로 비기기로 해서 무승부예요.",
    resign: "한쪽이 기권해서 끝났어요.",
  },
  special: [
    { id: "layout", do: true, when: (c) => playing(c) && c.view.arranging && c.view.turn === c.seat, text: "<b>상차림</b>을 골라요. 마(馬)와 상(象)을 놓는 순서예요. 처음이라면 어느 것이든 괜찮아요." },
    { id: "layout-wait", do: true, when: (c) => playing(c) && c.view.arranging && c.view.turn !== c.seat, text: "상대가 마와 상의 자리를 고르고 있어요. 한이 먼저, 초가 나중에 골라요." },
    { id: "check-me", do: true, at: ".danger", when: (c) => mine(c) && c.view.check != null && !c.find(".lifted"), text: "<b>장군!</b> 내 궁이 공격받고 있어요. 피하거나, 막거나, 공격하는 말을 잡아야 해요. 금색으로 빛나는 내 말만 움직일 수 있어요." },
    { id: "check-them", at: ".danger", when: (c) => theirs(c) && c.view.check != null, text: "장군을 불렀어요! 상대는 이번 차례에 꼭 궁을 지켜야 해요." },
    { id: "bik-me", when: (c) => mine(c) && c.view.bikjang, text: ({ view }) => `<b>빅장!</b> 두 궁이 마주 보고 있어요. 이번 차례에 궁을 옮기거나 사이를 막으세요. ${bikRule[view.bikjang_rule]}` },
    { id: "bik-them", when: (c) => theirs(c) && c.view.bikjang, text: ({ view }) => `<b>빅장!</b> 두 궁이 마주 보게 됐어요. 상대가 ${bikRule[view.bikjang_rule]}` },
    { id: "escaped", when: (c) => playing(c) && c.view.last?.escaped, text: "<b>멍군!</b> 장군을 막아 냈다는 뜻이에요." },
    { id: "stuck", do: true, at: ".tools", when: (c) => mine(c) && c.view.can_pass && !Object.keys(c.view.moves).length, text: "움직일 수 있는 말이 없어요. <b>한수쉼</b>을 눌러 차례를 넘기세요." },
    { id: "rested", at: ".tools", when: (c) => mine(c) && c.view.last?.kind === "pass", text: "상대가 한 수 쉬었어요. 나도 <b>한수쉼</b>을 하면 바로 끝나고 점수로 승패를 가려요." },
    { id: "twice", when: (c) => playing(c) && c.view.seen.length, text: "같은 모양이 두 번 나왔어요. <b>세 번째로 만드는 수</b>는 둘 수 없어서 초록 점이 나오지 않아요." },
    { id: "long", when: (c) => playing(c) && c.view.ply >= c.view.max_ply - 40, text: "곧 200수예요. 200수가 되면 남은 말의 점수로 승패를 가려요." },
  ],
  pieces: {
    P: "<b>졸(병)</b>은 앞이나 옆으로 한 칸 가요. 뒤로는 못 가니 신중하게 나가세요.",
    C: "<b>포</b>는 말 하나를 꼭 뛰어넘어야 가요. 포끼리는 넘지도, 잡지도 못해요.",
    R: "<b>차</b>는 가로와 세로로 쭉 가요. 13점짜리 가장 센 말이에요.",
    H: "<b>마</b>는 곧게 한 칸, 대각선 한 칸이에요. 곧게 가는 첫 칸에 말이 있으면 그쪽으로 못 가요.",
    E: "<b>상</b>은 곧게 한 칸, 대각선 두 칸이에요. 지나는 길에 말이 있으면 못 가요.",
    A: "<b>사</b>는 궁성 안에서 선을 따라 한 칸씩 가며 궁을 지켜요.",
    K: "<b>궁</b>은 궁성 안에서 선을 따라 한 칸씩 가요. 공격받는 곳으로는 못 가요.",
  },
  late: [
    { id: "points", at: ".bar.turn small", when: (c) => mine(c) && c.view.ply >= 8 && !c.find(".lifted"), text: "이름 아래 숫자는 남은 말의 점수예요. 차 13, 포 7, 마 5, 상 3, 사 3, 졸 2점이에요." },
    { id: "pass", at: ".tools", when: (c) => mine(c) && c.view.ply >= 6 && c.view.can_pass && !c.find(".lifted"), text: "둘 만한 곳이 없으면 <b>한수쉼</b>으로 차례를 넘길 수 있어요. 둘이 이어서 쉬면 점수로 끝나요." },
  ],
});

export const news = duelNews(NAMES, (before, view, { who }) => {
  if (view.ply === before.ply + 1 && view.last.kind === "pass") { const seat = view.sides.indexOf(view.last.side); return { seat, text: `${who(seat)} 한 수 쉬었어요`, at: ".bar" }; }
  if (view.layouts.filter(Boolean).length > before.layouts.filter(Boolean).length) { const side = before.layouts[1] ? 0 : 1, seat = view.sides.indexOf(side); return { seat, text: `${who(seat)} 상차림을 골랐어요`, at: ".frame" }; }
  return null;
});
