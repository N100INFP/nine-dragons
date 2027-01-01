import { el, button } from "/static/ui.js";
import { mountDuel } from "../_duel/board.js";

export const width = 620;
export const rules = `<ul>
  <li>초(초록)와 한(빨강)이 번갈아 둬요. 초가 먼저예요. 말을 누르면 <b>갈 수 있는 곳</b>이 보여요.</li>
  <li><b>상차림</b>: 시작하기 전에 마와 상의 자리를 골라요. 한이 먼저, 초가 나중에 골라요.</li>
  <li><b>차</b>는 직선으로 끝까지, <b>포</b>는 말 하나를 꼭 뛰어넘어요(포는 넘지도 잡지도 못해요). <b>마</b>는 한 칸 곧게 가서 대각선 한 칸, <b>상</b>은 대각선 두 칸이고 길이 막히면 못 가요. <b>졸·병</b>은 앞이나 옆으로 한 칸이에요.</li>
  <li><b>궁과 사</b>는 궁성 안에서 선을 따라 한 칸씩 가요. 차, 포, 졸도 궁성 안에서는 대각선을 탈 수 있어요.</li>
  <li>궁을 공격하면 <b>장군</b>, 막거나 피하면 <b>멍군</b>! 피할 수 없으면 외통으로 져요.</li>
  <li><b>빅장</b>: 두 궁이 마주 보았는데 상대가 풀지 않으면 비겨요. 대기실에서 점수로 가리거나 없앨 수 있어요.</li>
  <li>장군이 아니면 <b>한수쉼</b>을 할 수 있어요. 둘이 이어서 쉬거나 200수가 되면 점수로 가려요. 차 13, 포 7, 마 5, 상 3, 사 3, 졸 2점이고 한은 덤 1.5점을 받아요.</li>
  <li>같은 모양을 세 번째로 만드는 수는 둘 수 없어요. 장군을 피할 때는 괜찮아요.</li>
  <li>말을 끌어서 놓아도 되고, 갈 곳을 <b>꾹 눌렀다 떼면 세게</b> 내려쳐요.</li>
</ul>`;

const NS = "http://www.w3.org/2000/svg";
const FACES = {
  hanja: { K: ["楚", "漢"], A: ["士", "士"], R: ["車", "車"], C: ["包", "包"], H: ["馬", "馬"], E: ["象", "象"], P: ["卒", "兵"] },
  hangul: { K: ["초", "한"], A: ["사", "사"], R: ["차", "차"], C: ["포", "포"], H: ["마", "마"], E: ["상", "상"], P: ["졸", "병"] },
};
const SIZE = { K: 49, R: 44, C: 44, H: 44, E: 44, A: 36, P: 36 };
let script = "hanja";
try { script = localStorage.getItem("janggi-script") === "hangul" ? "hangul" : "hanja"; } catch {}

const octagon = (r) => Array.from({ length: 8 }, (_, i) => {
  const a = ((i + 0.5) * Math.PI) / 4;
  return `${(50 + r * Math.cos(a)).toFixed(1)},${(50 + r * Math.sin(a)).toFixed(1)}`;
}).join(" ");
export function draw(ch) {
  const kind = ch.toUpperCase(), side = ch === kind ? 0 : 1, r = SIZE[kind];
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  const [rim, dark, ink] = side ? ["#c8362a", "#7c1710", "#b3231a"] : ["#1f8a4c", "#0c4d27", "#0f6636"];
  svg.innerHTML = `<g stroke-linejoin="round"><polygon points="${octagon(r)}" transform="translate(0 4)" fill="${dark}" stroke="${dark}" stroke-width="2"/>
    <polygon points="${octagon(r)}" fill="${rim}" stroke="${dark}" stroke-width="2"/>
    <polygon points="${octagon(r - 6.5)}" fill="${side ? "#fdebc6" : "#f6ecc4"}"/></g>
    <text x="50" y="51" text-anchor="middle" dominant-baseline="central" font-size="${r * 1.2}" font-weight="800" fill="${ink}" font-family="${script === "hanja" ? "'Songti SC','STSong','AppleMyungjo','Batang','Noto Serif CJK KR',serif" : "inherit"}">${FACES[script][kind][side]}</text>`;
  return svg;
}

// 선은 점(칸의 가운데)을 지난다. palaces는 궁성 가운데 점 [줄, 칸], stars는 작은 표시가 있는 점
export function background(cols = 9, rows = 10, palaces = [[1, 4], [8, 4]], stars = [[2, [1, 7]], [7, [1, 7]], [3, [0, 2, 4, 6, 8]], [6, [0, 2, 4, 6, 8]]]) {
  let path = "", dots = "";
  for (let r = 0; r < rows; r++) path += `M.5 ${r + 0.5}H${cols - 0.5}`;
  for (let c = 0; c < cols; c++) path += `M${c + 0.5} .5V${rows - 0.5}`;
  for (const [r, c] of palaces) path += `M${c - 0.5} ${r - 0.5}l2 2M${c + 1.5} ${r - 0.5}l-2 2`;
  for (const [r, cs] of stars) for (const c of cs) dots += `<circle cx="${c + 0.5}" cy="${r + 0.5}" r=".07"/>`;
  return `<svg viewBox="0 0 ${cols} ${rows}" aria-hidden="true"><defs><linearGradient id="jwood" x2=".3" y2="1"><stop stop-color="#e2b26b"/><stop offset="1" stop-color="#cf9850"/></linearGradient></defs>
  <rect width="${cols}" height="${rows}" fill="url(#jwood)"/><path d="${path}" fill="none" stroke="#5a3512" stroke-width=".035"/><rect x=".5" y=".5" width="${cols - 1}" height="${rows - 1}" fill="none" stroke="#5a3512" stroke-width=".07"/><g fill="#5a3512">${dots}</g></svg>`;
}

const LAYOUTS = { HEEH: "마상상마", EHHE: "상마마상", HEHE: "마상마상", EHEH: "상마상마" };
const NAMES = { mate: "외통이에요.", agreed: "서로 비기기로 했어요." };

export const spec = {
  cols: 9, rows: 10, background: background(), draw,
  weight: (ch) => ({ R: 1, C: 0.75, H: 0.5, E: 0.3, A: 0.3 })[ch.toUpperCase()] ?? 0,
  sides: ["초", "한"],
  counts: { R: 2, C: 2, H: 2, E: 2, A: 2, P: 5 }, order: ["R", "C", "H", "E", "A", "P"],
  check: "장군!",
  info: (view, side) => (view.arranging ? null : `${view.points[side]}점`),
  path: (ch) => ({ c: { arc: 1.3, ms: 360 }, h: { arc: 0.7, ms: 290 }, e: { arc: 0.8, ms: 320 } })[ch.toLowerCase()] ?? { arc: 0.25, ms: 210 },
  notes(last, view) {
    if (last.kind === "pass") return ["한수쉼"];
    if (view.reason === "mate") return ["외통!"];
    const notes = last.escaped ? ["멍군!"] : [];
    if (view.check != null) notes.push("장군!");
    else if (view.bikjang) notes.push("빅장!");
    return notes;
  },
  ending(view, loser) {
    if (view.reason === "resign") return `${loser}님이 기권했어요.`;
    if (NAMES[view.reason]) return NAMES[view.reason];
    const why = { bikjang: "빅장", rest: "둘 다 쉬어서", long: "200수가 되어" }[view.reason];
    if (view.winner === null) return "빅장이에요.";
    return `${why} 점수로 가렸어요. 초 ${view.points[0]}점, 한 ${view.points[1]}점.`;
  },
  extras: ({ game, api, free }) => {
    const b = button("한수쉼", "plain small", () => api.act({ type: "pass", ply: game.ply }));
    b.disabled = !free || !game.can_pass;
    return game.arranging ? [] : [b];
  },
  always: (redraw) => [button(script === "hanja" ? "한글로" : "한자로", "plain small", () => {
    script = script === "hanja" ? "hangul" : "hanja";
    try { localStorage.setItem("janggi-script", script); } catch {}
    redraw();
  })],
  panel({ game, room, api, my }) {
    if (!game.arranging || !my || room.seat === null) return null;
    return el("div", "layouts", ...Object.entries(LAYOUTS).map(([id, name]) => {
      const faces = [...id].map((k) => draw(game.side ? k.toLowerCase() : k));
      const b = button("", "", () => api.act({ type: "layout", layout: id }));
      b.append(el("span", "", faces[0], faces[1], el("em"), faces[2], faces[3]), el("small", "", name));
      return b;
    }));
  },
};
export const mount = (root, api) => mountDuel(root, api, spec);
