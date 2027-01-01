// 체스의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { around, commonTips, duelNews, gallery, josa, mine, playing, theirs, trial } from "../_duel/guide.js";
import { background, spec } from "./game.js";

const NAMES = { K: "킹", Q: "퀸", R: "룩", B: "비숍", N: "나이트", P: "폰" };
const ground = (rows) => background(rows[0].length, rows.length);
const scene = (s) => ({ ...s, background: ground(s.rows) });
const free = (ch, text, way) => scene({ ch, name: NAMES[ch], text, ...around(ch, 5, way) });

export const core = [
  "번갈아 한 수씩 둬서 상대의 <b>킹을 피할 곳 없이</b> 몰아넣으면 이겨요.",
  "말을 누르면 <b>갈 수 있는 곳</b>이 초록 점으로 보여요. 상대 말이 있는 곳으로 가면 잡아요.",
  "<b>체크!</b>가 뜨면 내 킹이 위험해요. 반드시 피하거나 막아야 해요.",
];

const line = (r, c) => !r || !c, slant = (r, c) => Math.abs(r) === Math.abs(c);
export const tutorial = [
  {
    title: "킹을 잡으면 이겨요", text: "흰 룩이 킹을 노리고 있어요. 양옆도 모두 룩의 길이고 앞은 자기 폰에 막혀서 킹이 갈 곳이 없어요. 이것이 <b>체크메이트</b>예요.",
    show: trial(spec, scene({ rows: ["R..k.", "..ppp", ".....", "....K"], check: "0,3" })),
  },
  {
    title: "말마다 가는 길이 달라요", text: "말을 하나씩 눌러 보세요. 초록 점이 그 말이 갈 수 있는 곳이에요. 나이트만 다른 말을 뛰어넘을 수 있어요.",
    show: gallery(spec, [
      free("R", "룩: 가로와 세로로 막힐 때까지 쭉 가요.", line),
      free("B", "비숍: 대각선으로 막힐 때까지 쭉 가요.", slant),
      free("Q", "퀸: 룩과 비숍을 합친 가장 센 말이에요.", (r, c) => line(r, c) || slant(r, c)),
      free("N", "나이트: 두 칸 가서 옆으로 한 칸. 사이에 말이 있어도 뛰어넘어요.", (r, c) => Math.abs(r * c) === 2),
      free("K", "킹: 어느 쪽으로든 한 칸씩 가요.", (r, c) => Math.abs(r) < 2 && Math.abs(c) < 2),
      free("P", "폰: 앞으로 한 칸씩 가요. 처음 움직일 때만 두 칸도 돼요.", (r, c) => !c && (r === -1 || r === -2)),
    ]),
  },
  {
    title: "폰은 비스듬히 잡아요", text: "폰은 앞으로만 가지만, 잡을 때는 <b>대각선 앞</b>으로 가요. <b>폰을 눌러서 상대 나이트를 잡아 보세요.</b>", task: true,
    show: trial(spec, scene({
      rows: ["....", "....", ".pn.", ".P.."], moves: { "3,1": ["2,2"] },
      judge: () => ({ say: "잡았어요! 바로 앞의 폰은 길만 막고 있을 뿐 잡을 수 없었어요. 잡은 말은 내 이름 옆에 모여요." }),
    })),
  },
  {
    title: "체크! 킹을 지켜요", text: "상대 룩이 내 킹을 노려요. <b>피하거나, 막거나, 룩을 잡거나</b> 셋 중 하나를 꼭 해야 해요. 마음에 드는 방법으로 해 보세요.", task: true,
    show: trial(spec, scene({
      rows: ["..r..", ".....", "...N.", ".B...", "..K.."], check: "4,2",
      moves: { "4,2": ["4,1", "4,3", "3,3"], "3,1": ["2,2"], "2,3": ["0,2"] },
      judge: (a, z) => ({ say: z === "0,2" ? "가장 좋은 방법이에요! 킹을 노리던 룩을 나이트로 잡았어요." : a === "3,1" ? "비숍으로 길을 막았어요. 룩이 비숍을 잡을 수도 있으니 지켜 주는 말이 있는지 봐야 해요." : "킹이 룩의 길에서 벗어났어요. 나이트로 룩을 잡는 방법도 있었어요." }),
    })),
  },
  {
    title: "체크메이트를 해 봐요", text: "검은 킹 앞을 자기 폰들이 막고 있어요. <b>룩을 움직여 킹을 꼼짝 못 하게 해 보세요.</b>", task: true,
    show: trial(spec, scene({
      rows: ["...k.", "..ppp", ".....", "R....", "...K."], moves: { "3,0": ["0,0", "1,0", "2,0", "4,0", "3,1", "3,2", "3,3", "3,4"] },
      hint: "킹이 있는 줄을 통째로 노리려면 어디로 가야 할까요?",
      judge: (a, z) => (z === "0,0" ? { mate: true, say: "체크메이트! 킹이 옆으로 가도 룩의 길이라 피할 수 없어요." } : { retry: true, say: "아직 킹이 안전해요. 킹과 같은 가로줄의 끝으로 가 보세요." }),
    })),
  },
  {
    title: "캐슬링: 킹을 숨겨요", text: "킹과 룩이 한 번도 안 움직였고 사이가 비었으면 <b>킹이 두 칸</b> 가고 룩이 넘어와요. 킹을 눌러 두 칸 옆으로 보내 보세요.", task: true,
    show: trial(spec, scene({
      rows: ["........", "PPPPPPPP", "R...K..R"], moves: { "2,4": ["2,6", "2,2"] },
      judge: () => ({ say: "킹은 안전한 구석으로, 룩은 가운데로 나왔어요. 킹이 체크일 때나 지나는 칸이 위험할 때는 할 수 없어요." }),
    })),
  },
  {
    title: "폰이 끝까지 가면", text: "끝줄에 닿은 폰은 퀸, 룩, 비숍, 나이트 중 하나로 바뀌어요. <b>폰을 끝줄로 보내 보세요.</b>", task: true,
    show: trial(spec, scene({
      rows: ["....", ".P..", "....", "..K."], moves: { "1,1": ["0,1"] }, crowns: () => true,
      judge: (a, z, promo) => ({ say: `${josa(NAMES[promo], "이", "가")} 됐어요! 보통은 가장 센 퀸을 골라요. 이제 진짜 판에서 처음 만나는 상황마다 또 알려 드릴게요.` }),
    })),
  },
];

const twice = (view) => view.seen.some((x, i) => view.seen.indexOf(x) !== i);
const kingMoves = ({ view }) => { const k = view.board.indexOf(view.side ? "k" : "K"); return (view.moves[k] ?? []).some((z) => Math.abs(z - k) === 2); };
const epMove = ({ view }) => view.ep != null && Object.entries(view.moves).some(([a, to]) => "Pp".includes(view.board[a]) && to.includes(view.ep));

// 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다
export const tips = commonTips({
  names: NAMES,
  endings: {
    mate: "킹이 공격받는데 피할 방법이 없어서 <b>체크메이트</b>로 끝났어요.",
    stalemate: "체크가 아닌데 둘 수 있는 수가 하나도 없으면 <b>비겨요.</b> 많이 이기고 있을 때 특히 조심하세요.",
    repeat: "같은 모양이 세 번 나오면 비겨요. 이기고 있다면 다른 수를 찾아야 해요.",
    fifty: "50수 동안 잡은 말도, 움직인 폰도 없으면 비겨요.",
    dead: "남은 말로는 누구도 체크메이트를 할 수 없어서 비겼어요.",
    agreed: "서로 비기기로 해서 무승부예요.",
    resign: "한쪽이 기권해서 끝났어요.",
  },
  special: [
    { id: "crown", do: true, when: (c) => c.find(".crown"), text: "폰이 끝줄에 닿았어요! 바꿀 말을 고르세요. 보통은 <b>퀸</b>이 가장 세요." },
    { id: "check-me", do: true, at: ".danger", when: (c) => mine(c) && c.view.check != null && !c.find(".lifted"), text: "<b>체크!</b> 내 킹이 공격받고 있어요. 피하거나, 막거나, 공격하는 말을 잡아야 해요. 금색으로 빛나는 내 말만 움직일 수 있어요." },
    { id: "check-them", at: ".danger", when: (c) => theirs(c) && c.view.check != null, text: "체크를 불렀어요! 상대는 이번 차례에 꼭 킹을 지켜야 해요." },
    { id: "crowned", at: ".man.arrived", when: (c) => mine(c) && c.view.last?.promo && c.view.last.side !== c.view.side, text: "상대 폰이 끝줄에 닿아서 더 센 말로 바뀌었어요." },
    { id: "castled", at: ".man.arrived", when: (c) => mine(c) && c.view.last?.castle, text: "상대가 <b>캐슬링</b>을 했어요. 킹과 룩을 한 번에 움직여 킹을 안전하게 숨기는 수예요." },
    { id: "ep-done", when: (c) => playing(c) && c.view.last?.captured && c.view.last.taken !== c.view.last.to, text: "<b>앙파상</b>이에요. 두 칸 나온 폰은 바로 다음 차례에만 한 칸 나온 것처럼 잡을 수 있어요." },
    { id: "ep", when: (c) => mine(c) && epMove(c), text: "<b>앙파상</b>을 할 수 있어요. 방금 두 칸 나온 폰 옆에 있는 내 폰이, 그 폰을 지나친 칸에서 잡을 수 있어요. 지금만 돼요." },
    { id: "castle", at: ".man.able.k-K", when: (c) => mine(c) && kingMoves(c), text: "<b>캐슬링</b>을 할 수 있어요. 킹을 룩 쪽으로 두 칸 보내면 룩이 넘어와 킹을 지켜요." },
    { id: "twice", when: (c) => playing(c) && twice(c.view), text: "같은 모양이 두 번 나왔어요. <b>세 번</b> 나오면 비겨요." },
    { id: "slow", when: (c) => playing(c) && c.view.half >= 60, text: "30수 넘게 잡은 말도, 움직인 폰도 없어요. 50수가 되면 비겨요." },
  ],
  pieces: {
    P: "<b>폰</b>은 앞으로 한 칸(처음엔 두 칸도) 가요. 잡을 때만 대각선 앞으로 가고, 뒤로는 못 가요.",
    N: "<b>나이트</b>는 두 칸 가서 옆으로 한 칸. 다른 말을 뛰어넘을 수 있어요.",
    B: "<b>비숍</b>은 대각선으로 쭉 가요. 처음 놓인 칸의 색을 떠나지 못해요.",
    R: "<b>룩</b>은 가로와 세로로 쭉 가요. 길이 트인 줄에서 힘이 세요.",
    Q: "<b>퀸</b>은 가로, 세로, 대각선 모두 쭉 가요. 가장 센 말이니 함부로 잃지 마세요.",
    K: "<b>킹</b>은 한 칸씩만 가요. 공격받는 칸으로는 갈 수 없어요.",
  },
  late: [],
});

export const news = duelNews(NAMES);
