// 트럼프 카드 그림. 여러 게임이 함께 쓴다.
// 카드는 문자열: 무늬(S 스페이드, H 하트, D 다이아몬드, C 클로버) + 숫자(2~10, J, Q, K, A).
// 조커는 "X1"(흑백)과 "X2"(컬러). 그림은 100×140 SVG이고, 너비는 쓰는 쪽의 CSS(.pcard)가 정한다.
const NS = "http://www.w3.org/2000/svg";
const INK = { S: "#1f2430", C: "#1f2430", H: "#c8283a", D: "#c8283a" };
const SUITS = { S: "스페이드", H: "하트", D: "다이아몬드", C: "클로버" };
// 가운데가 (0,0)이고 대략 20×20인 무늬
const SHAPE = {
  H: "M0 9.500C-4 5.5-10 1.5-10-4a5.4 5.4 0 0 1 10-2.800A5.4 5.4 0 0 1 10-4C10 1.5 4 5.5 0 9.500Z",
  D: "M0-10.500C2-6.5 5-3 8-0 5 3 2 6.5 0 10.5-2 6.5-5 3-8 0-5-3-2-6.5 0-10.500Z",
  S: "M0-10C3.5-5.5 10-2.5 10 3a4.8 4.8 0 0 1-8.3 3.200C2 8 2.7 9.2 4 10H-4C-2.7 9.2-2 8-1.7 6.200A4.8 4.8 0 0 1-10 3C-10-2.5-3.5-5.5 0-10Z",
  C: "M0-10a4.9 4.9 0 0 1 4 7.700A4.9 4.9 0 1 1 1.6 5C1.8 7.3 2.6 9 4 10H-4C-2.6 9-1.8 7.3-1.6 5A4.9 4.9 0 1 1-4-2.3 4.9 4.9 0 0 1 0-10Z",
};
const L = 34, M = 50, R = 66;
const PIPS = {
  2: [[M, 32], [M, 108]], 3: [[M, 32], [M, 70], [M, 108]],
  4: [[L, 32], [R, 32], [L, 108], [R, 108]], 5: [[L, 32], [R, 32], [M, 70], [L, 108], [R, 108]],
  6: [[L, 32], [R, 32], [L, 70], [R, 70], [L, 108], [R, 108]],
  7: [[L, 32], [R, 32], [M, 51], [L, 70], [R, 70], [L, 108], [R, 108]],
  8: [[L, 32], [R, 32], [M, 51], [L, 70], [R, 70], [M, 89], [L, 108], [R, 108]],
  9: [[L, 30], [R, 30], [L, 57], [R, 57], [M, 70], [L, 83], [R, 83], [L, 110], [R, 110]],
  10: [[L, 30], [R, 30], [M, 43.5], [L, 57], [R, 57], [L, 83], [R, 83], [M, 96.5], [L, 110], [R, 110]],
};
const pip = (s, x, y, k, turn = 0) => `<path d="${SHAPE[s]}" fill="${INK[s]}" transform="translate(${x} ${y})${turn ? " rotate(180)" : ""} scale(${k})"/>`;

// 위아래가 똑같은 인물 그림의 위쪽 절반
function person(rank, s) {
  const c = INK[s], gold = "#e8b23e", red = s === "H" || s === "D", hair = red ? "#a8612a" : "#4a3528";
  const robe = `<path d="M24 70V62C26 54 36 51 43 50H57C64 51 74 54 76 62V70Z" fill="${c}"/><path d="M43 50 50 62 57 50Z" fill="#fff"/><path d="M34 54 42 70M66 54 58 70" stroke="${gold}" stroke-width="3"/>`;
  const head = `<path d="M41 33V42C41 48 46 51 50 51S59 48 59 42V33Z" fill="#f6d7b8"/><circle cx="46" cy="40" r="1.3" fill="#2a1c16"/><circle cx="54" cy="40" r="1.3" fill="#2a1c16"/><path d="M47.5 45.500Q50 47 52.5 45.5" stroke="#a4483a" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
  if (rank === "K") return robe + `<path d="M38 32V44C38 56 46 59 50 61 54 59 62 56 62 44V32Z" fill="${hair}"/>` + head
    + `<path d="M43 43.500C46 42 54 42 57 43.500L55 50C52 52.5 48 52.5 45 50Z" fill="${hair}"/><path d="M48 46.500H52" stroke="#f0b0a0" stroke-width="1.2"/>`
    + `<path d="M38 34V19L44 25 50 16 56 25 62 19V34Z" fill="${gold}"/><path d="M38 31H62" stroke="${c}" stroke-width="2.5"/><circle cx="50" cy="24" r="2" fill="${c}"/>`;
  if (rank === "Q") return `<path d="M50 26C36 26 35 38 35 46S32 58 34 62H66C68 58 65 54 65 46S64 26 50 26Z" fill="${hair}"/>` + robe + head
    + `<path d="M41 37C44 36 48 34 50 31 52 34 56 36 59 37V31C57 27 43 27 41 31Z" fill="${hair}"/>`
    + `<path d="M40 29 38 20 44 24 50 17 56 24 62 20 60 29C54 26.5 46 26.5 40 29Z" fill="${gold}"/><circle cx="50" cy="17" r="2" fill="${c}"/><circle cx="38" cy="20" r="1.6" fill="${c}"/><circle cx="62" cy="20" r="1.6" fill="${c}"/><circle cx="50" cy="56" r="2.2" fill="${gold}"/>`;
  return robe + `<path d="M38 34H62V46C62 49 59 50 58 49V36H42V49C41 50 38 49 38 46Z" fill="${hair}"/>` + head
    + `<path d="M36 34C36 24 44 20 52 21 60 21 65 27 64 34Z" fill="${c}"/><path d="M36 33H64" stroke="${gold}" stroke-width="3"/><path d="M60 26C66 22 70 17 69 12 63 13 58 18 58 24Z" fill="${gold}"/>`;
}

function joker(color) {
  const a = color ? "#c8283a" : "#3a3f4b", b = color ? "#2f7d6b" : "#8b909c", g = color ? "#e8b23e" : "#c9ccd3";
  const word = [..."JOKER"].map((ch, i) => `<text x="12" y="${22 + i * 13}" text-anchor="middle" font-size="13">${ch}</text>`).join("");
  return `<g fill="${a}" font-family="Georgia,serif" font-weight="700">${word}<g transform="rotate(180 50 70)">${word}</g></g>
<path d="M50 52C42 30 24 34 23 56 29 50 35 54 36 66Z" fill="${a}"/><path d="M50 52C58 30 76 34 77 56 71 50 65 54 64 66Z" fill="${b}"/><path d="M36 64C38 44 46 34 50 28 54 34 62 44 64 64Z" fill="${g}"/>
<circle cx="23" cy="58" r="4" fill="${g}"/><circle cx="77" cy="58" r="4" fill="${g}"/><circle cx="50" cy="27" r="4" fill="${a}"/>
<path d="M35 62H65V74C65 86 57 92 50 92S35 86 35 74Z" fill="#f6e0c8"/><path d="M34 60Q50 68 66 60V66Q50 74 34 66Z" fill="${a}"/>
<circle cx="43.5" cy="75" r="2" fill="#2a1c16"/><circle cx="56.5" cy="75" r="2" fill="#2a1c16"/><path d="M41 81Q50 91 59 81Q50 85 41 81Z" fill="${a}"/><circle cx="50" cy="79" r="2.4" fill="${a}"/>
<path d="M30 112 36 94 43 102 50 94 57 102 64 94 70 112 60 106 50 114 40 106Z" fill="${b}"/>`;
}

const made = new Map();
function svg(key, label, draw) {
  if (!made.has(key)) {
    const e = document.createElementNS(NS, "svg");
    e.setAttribute("viewBox", "0 0 100 140");
    e.setAttribute("class", "pcard");
    e.setAttribute("role", "img");
    e.setAttribute("aria-label", label);
    e.innerHTML = draw();  // 아래의 고정된 그림만 들어온다
    made.set(key, e);
  }
  return made.get(key).cloneNode(true);
}
const sheet = (fill, line) => `<rect x=".75" y=".75" width="98.5" height="138.5" rx="9" fill="${fill}" stroke="${line}" stroke-width="1.5"/>`;

/** 읽기용 이름. "스페이드 7", "컬러 조커" */
export const label = (card) => (card[0] === "X" ? (card === "X2" ? "컬러 조커" : "흑백 조커") : `${SUITS[card[0]]} ${card.slice(1)}`);

/** 카드 앞면 */
export const face = (card) => svg(card, label(card), () => {
  const paper = sheet("#fffdf7", "#c9c1ae");
  if (card[0] === "X") return paper + joker(card === "X2");
  const s = card[0], rank = card.slice(1);
  const corner = `<text x="13" y="24" text-anchor="middle" font-family="Georgia,'Times New Roman',serif" font-weight="700" font-size="${rank === "10" ? 20 : 24}"${rank === "10" ? ' textLength="20" lengthAdjust="spacingAndGlyphs"' : ""} fill="${INK[s]}">${rank}</text>${pip(s, 13, 37, 0.75)}`;
  const middle = rank === "A" ? pip(s, 50, 70, 2.5)
    : PIPS[rank] ? PIPS[rank].map(([x, y]) => pip(s, x, y, 0.8, y > 70)).join("")
    : `<rect x="24" y="12" width="52" height="116" rx="3" fill="#faf0d8" stroke="${INK[s]}"/>${person(rank, s)}<g transform="rotate(180 50 70)">${person(rank, s)}</g><path d="M24 70H76" stroke="#e8b23e" stroke-width="2.5"/>`;
  return `${paper}${middle}${corner}<g transform="rotate(180 50 70)">${corner}</g>`;
});

/** 카드 뒷면 */
export const back = () => svg("back", "뒤집힌 카드", () => {
  let lace = "";
  for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) lace += `<path d="M${18 + x * 16} ${10 + y * 17}l7 9-7 9-7-9z"/>`;
  return `${sheet("#fffdf7", "#c9c1ae")}<rect x="6" y="6" width="88" height="128" rx="5" fill="#254a86"/><g fill="none" stroke="#9fbbe6" stroke-width="1.4">${lace}<rect x="9.5" y="9.5" width="81" height="121" rx="3"/></g><circle cx="50" cy="70" r="15" fill="#254a86" stroke="#f0cf7a" stroke-width="2"/><path d="M50 59l3.2 7.4 8 .8-6 5.3 1.8 7.9-7-4.2-7 4.2 1.8-7.9-6-5.3 8-.8z" fill="#f0cf7a"/>`;
});

/** 무늬 그림만. 너비는 CSS(.psuit)가 정한다. */
export const suit = (s) => {
  const e = document.createElementNS(NS, "svg");
  e.setAttribute("viewBox", "-11 -11 22 22");
  e.setAttribute("class", "psuit");
  e.setAttribute("role", "img");
  e.setAttribute("aria-label", SUITS[s]);
  e.innerHTML = pip(s, 0, 0, 1);
  return e;
};
