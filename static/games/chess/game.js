import { mountDuel } from "../_duel/board.js";

export const width = 620;
export const rules = `<ul>
  <li>번갈아 한 수씩 둬요. 흰색이 먼저예요. 말을 누르면 <b>갈 수 있는 곳</b>이 보여요.</li>
  <li><b>폰</b>은 앞으로 한 칸(처음엔 두 칸도), 잡을 때는 대각선 앞으로 가요. <b>나이트</b>는 L자로 다른 말을 뛰어넘고, <b>비숍</b>은 대각선, <b>룩</b>은 직선, <b>퀸</b>은 둘 다, <b>킹</b>은 한 칸씩 가요.</li>
  <li>킹이 공격받으면 <b>체크</b>예요. 꼭 막거나 피해야 해요. 피할 방법이 없으면 <b>체크메이트</b>로 져요.</li>
  <li><b>캐슬링</b>: 킹과 룩이 아직 안 움직였고 사이가 비었으면 킹이 룩 쪽으로 두 칸 가고 룩이 넘어와요.</li>
  <li><b>앙파상</b>: 방금 두 칸 나온 폰을 바로 옆의 내 폰이 한 칸 나온 것처럼 잡을 수 있어요.</li>
  <li>폰이 끝줄에 닿으면 퀸, 룩, 비숍, 나이트 가운데 하나로 바뀌어요.</li>
  <li>체크가 아닌데 둘 수가 없거나, 같은 모양이 세 번 나오거나, 50수 동안 잡기도 폰 이동도 없으면 비겨요.</li>
  <li>말을 끌어서 놓아도 되고, 갈 곳을 <b>꾹 눌렀다 떼면 세게</b> 내려쳐요.</li>
</ul>`;

const NS = "http://www.w3.org/2000/svg";
const BASE = '<path d="M27 88V84Q27 79 32 79H68Q73 79 73 84V88Q73 90 71 90H29Q27 90 27 88Z"/>';
const SHAPES = {
  P: `<path d="M41 44H59Q57 66 68 79H32Q43 66 41 44Z"/><circle cx="50" cy="34" r="14"/><path d="M38 47Q50 43 62 47V51H38Z"/>${BASE}`,
  R: `<path d="M36 44H64L68 79H32Z"/><path d="M28 20H39V28H45V20H55V28H61V20H72V40L65 47H35L28 40Z"/><path class="ink" d="M35 47H65M33 70H67"/>${BASE}`,
  N: `<path d="M32 79C31 63 48 60 48 48C42 53 37 53 33 58C28 63 19 56 23 49L34 33L35 16L45 24C66 23 76 44 70 79Z"/><circle class="dot" cx="41" cy="36" r="3"/><path class="ink" d="M55 31C64 40 64 56 61 72"/>${BASE}`,
  B: `<path d="M43 60H57Q58 70 68 79H32Q42 70 43 60Z"/><path d="M50 20C68 33 69 49 59 59H41C31 49 32 33 50 20Z"/><circle cx="50" cy="16" r="6"/><path d="M38 57H62V63H38Z"/><path class="ink" d="M50 32V48M43 40H57"/>${BASE}`,
  Q: `<path d="M36 58H64L69 79H31Z"/><path d="M22 30L37 45L38 20L50 42L62 20L63 45L78 30L68 61H32Z"/><circle cx="21" cy="27" r="5"/><circle cx="38" cy="17" r="5"/><circle cx="62" cy="17" r="5"/><circle cx="79" cy="27" r="5"/><path class="ink" d="M33 61H67M32 71H68"/>${BASE}`,
  K: `<path d="M35 60H65L69 79H31Z"/><path d="M50 33C58 25 78 26 78 42C78 52 69 55 67 63H33C31 55 22 52 22 42C22 26 42 25 50 33Z"/><path d="M46 6H54V13H61V20H54V31H46V20H39V13H46Z"/><path class="ink" d="M50 35V56M33 63H67M32 71H68"/>${BASE}`,
};
export function draw(ch) {
  const svg = document.createElementNS(NS, "svg"), white = ch === ch.toUpperCase();
  svg.setAttribute("viewBox", "7 2 86 91");
  const [fill, edge, ink] = white ? ["#fbf4e2", "#43331f", "#8a7350"] : ["#3b3431", "#0f0c0b", "#a3978c"];
  svg.innerHTML = `<g fill="${fill}" stroke="${edge}" stroke-width="3.5" stroke-linejoin="round">${SHAPES[ch.toUpperCase()]
    .replaceAll('class="ink"', `fill="none" stroke="${ink}" stroke-width="3" stroke-linecap="round"`)
    .replaceAll('class="dot"', `fill="${ink}" stroke="none"`)}</g>`;
  return svg;
}

export function background(cols = 8, rows = 8) {
  let squares = "";
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if ((r + c) % 2) squares += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="0 0 ${cols} ${rows}" aria-hidden="true"><rect width="${cols}" height="${rows}" fill="#ecd9b5"/><path d="${squares}" fill="#a97850"/></svg>`;
}

const ENDINGS = {
  mate: "체크메이트예요.", stalemate: "체크는 아닌데 둘 수 있는 수가 없어요.", dead: "남은 말로는 아무도 이길 수 없어요.",
  repeat: "같은 모양이 세 번 나왔어요.", fifty: "50수 동안 잡은 말도, 움직인 폰도 없어요.", agreed: "서로 비기기로 했어요.",
};

export const spec = {
  cols: 8, rows: 8, background: background(), draw,
  weight: (ch) => ({ Q: 1, R: 0.7, B: 0.35, N: 0.35 })[ch.toUpperCase()] ?? 0,
  sides: ["흰색", "검은색"],
  names: { Q: "퀸", R: "룩", B: "비숍", N: "나이트" },
  counts: { Q: 1, R: 2, B: 2, N: 2, P: 8 }, order: ["Q", "R", "B", "N", "P"],
  check: "체크!",
  path: (ch) => ("Nn".includes(ch) ? { arc: 1.1, ms: 330 } : { arc: 0.25, ms: 210 }),
  effect(view, from, to) {
    const piece = view.board[from];
    if ("Pp".includes(piece) && to === view.ep) return { taken: to + (piece === "P" ? 8 : -8) };
    return { castle: "Kk".includes(piece) && Math.abs(from - to) === 2 };
  },
  crowns: (view, from, to) => "Pp".includes(view.board[from]) && [0, 7].includes(Math.floor(to / 8)),
  notes: (last, view) => (view.reason === "mate" ? ["체크메이트!"] : view.check != null ? ["체크!"] : []),
  ending: (view, loser) => (view.reason === "resign" ? `${loser}님이 기권했어요.` : ENDINGS[view.reason]),
};
export const mount = (root, api) => mountDuel(root, api, spec);
