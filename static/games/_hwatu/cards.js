// 화투 그림. 전통 화투의 열두 달 소재를 이 게임을 위해 새로 그렸다.
// 번호는 games/_hwatu.py와 같다: (월-1)*4 + 차례, 보너스 패는 48(쌍피)과 49(쓰리피).
const R = "#d2322d", K = "#1d1b20", Y = "#f0b429", G = "#2f7d4a", W = "#fffaf0", P = "#7a4fa3", B = "#2b57a7";
const at = (x, y, body, scale = 1, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})">${body}</g>`;
const p = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, color, w) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const around = (n, body, from = 0) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${from + (i * 360) / n})">${body}</g>`).join("");

/* 달마다의 풀과 꽃 */
const pineTuft = p("M-24 6Q-22-8-10-8Q-6-18 4-14Q16-16 17-5Q27-2 24 8Q12 13 0 10Q-14 13-24 6Z", K)
  + line("M-16 4L-10-3M-7 5L-3-7M3 5L6-8M13 5L15-2", G, 2.4);
const pine = (m) => line("M50 156Q40 128 54 106Q62 92 52 74", "#8c3b25", 9) + at(28, 108, pineTuft, m ? .95 : 1.1) + at(70, 90, pineTuft, 1.1) + at(46, 64, pineTuft, m ? 1.2 : 1);
const plumFlower = around(5, `<circle cy="-7" r="6" fill="${R}"/>`) + dot(0, 0, 4, Y) + around(5, line("M0-3L0-7", Y, 1.2), 36);
const plum = (m) => line("M12 156Q30 120 24 92Q20 70 44 52Q58 40 56 18M26 98Q52 92 74 66M40 56Q24 46 18 28", K, 5)
  + at(56, 30, plumFlower) + at(76, 62, plumFlower, 1.1) + at(20, 34, plumFlower, .9) + at(50, 88, plumFlower, m ? 1.1 : .8) + at(34, 62, plumFlower, .9) + (m ? "" : at(20, 120, plumFlower, .9));
const cherryFlower = around(5, `<path d="M0 0Q-9-7-4-14L0-11L4-14Q9-7 0 0Z" fill="#f2879b"/>`) + dot(0, 0, 2.6, R);
const cherry = (m) => p("M0 156V112Q16 96 30 108Q44 90 60 104Q78 92 100 110V156Z", "#b93a4c")
  + [[16, 122, 1.1], [40, 116, 1], [64, 122, 1.2], [86, 126, 1], [28, 142, 1], [52, 142, 1.1], [78, 146, 1]].map(([x, y, k]) => at(x, y, cherryFlower, k, x * 7)).join("")
  + (m === 2 ? "" : line("M0 30Q34 34 58 16", K, 4) + at(20, 36, cherryFlower, 1.1) + at(44, 30, cherryFlower, 1) + (m ? at(64, 20, cherryFlower, .9) + at(70, 62, cherryFlower, .7, 30) : at(32, 74, cherryFlower, .7, 20)));
const wisteriaVine = line("M0 0Q5 30-3 62", G, 2) + Array.from({ length: 9 }, (_, i) => `<ellipse cx="${(i % 2 ? 6 : -6) * (1 - i / 14)}" cy="${6 + i * 7}" rx="${6.5 - i * .35}" ry="5" fill="${i % 3 ? K : P}"/>`).join("");
const wisteria = (m) => line("M0 12Q40 2 100 14", "#8c3b25", 5) + [[18, 12, 1.15], [42, 9, m ? 1.5 : 1.25], [66, 10, m ? 1.1 : 1.55], [87, 13, 1.2]].map(([x, y, k]) => at(x, y, wisteriaVine, k)).join("");
const irisFlower = p("M0 8Q-18 10-17-6Q-7-9 0 0Q7-9 17-6Q18 10 0 8Z", P) + p("M0 2Q-9-14 0-22Q9-14 0 2Z", "#9a6cc4") + p("M0 4L-3 12L0 17L3 12Z", Y);
const iris = (m) => [[10, -6], [24, 4], [40, -3], [58, 4], [74, -4], [90, 5]].map(([x, t]) => p(`M${x - 5} 156Q${x - 3} 110 ${x + t} ${70 + (x % 20)}Q${x + 5} 112 ${x + 5} 156Z`, x % 20 ? G : K)).join("")
  + at(32, 62, irisFlower, 1.25) + at(70, 80, irisFlower, m ? 1.3 : 1.1) + (m ? "" : at(60, 36, irisFlower, .9));
const peonyFlower = around(7, `<ellipse cy="-13" rx="9" ry="10" fill="${R}"/>`) + around(6, `<ellipse cy="-7" rx="6" ry="7" fill="#e85d5a"/>`, 20) + dot(0, 0, 5, Y);
const peonyLeaf = p("M0 0Q-16-4-22-20Q-10-20-6-26Q4-18 0 0Z", K) + line("M-1-2L-10-15", G, 2);
const peony = (m) => line("M50 156Q46 124 50 96", G, 4) + at(44, 130, peonyLeaf, 1.3, -40) + at(56, 136, peonyLeaf, 1.3, 70) + at(28, 112, peonyLeaf, 1.2, -60) + at(78, 108, peonyLeaf, 1.2, 80)
  + at(m ? 36 : 54, 84, peonyFlower, 1.35) + (m ? at(70, 52, peonyFlower, 1) : at(28, 44, peonyFlower, .8));
const cloverStem = (c) => line("M0 0Q6-40-4-84", c, 2.4) + Array.from({ length: 9 }, (_, i) => `<ellipse cx="${(i % 2 ? 7 : -7)}" cy="${-10 - i * 9}" rx="6.500" ry="3.800" transform="rotate(${i % 2 ? -25 : 25} ${i % 2 ? 7 : -7} ${-10 - i * 9})" fill="${i % 3 === 2 ? R : K}"/>`).join("");
const clover = (m) => [[14, 156, 1.1, -6], [36, 158, m ? 1.45 : 1.2, 3], [60, 156, m ? 1.15 : 1.5, 0], [84, 157, 1.2, 7]].map(([x, y, k, t]) => at(x, y, cloverStem("#8c3b25"), k, t)).join("");
const hill = p("M0 156V108Q26 74 54 80Q82 86 100 116V156Z", K) + line("M12 128L16 114M30 118L34 102M52 112L54 96M72 120L72 104M88 134L86 120M42 138L45 124M64 142L65 128M22 146L25 134", "#5a5661", 2.4);
const mumFlower = around(12, `<path d="M0-3Q-4-12 0-16Q4-12 0-3Z" fill="${Y}"/>`) + around(8, `<path d="M0-2Q-3-7 0-10Q3-7 0-2Z" fill="${R}"/>`, 20) + dot(0, 0, 3, Y);
const mumLeaf = p("M0 0Q-12-2-16-14Q-8-12-6-20Q0-14 2-20Q10-10 0 0Z", G);
const mum = (m) => line("M46 156Q52 126 40 100M50 140Q66 126 70 96", K, 3.5) + at(44, 132, mumLeaf, 1.2, -50) + at(58, 130, mumLeaf, 1.2, 60) + at(38, 112, mumLeaf, 1.1, -80) + at(76, 116, mumLeaf, 1.1, 70)
  + at(34, 88, mumFlower, 1.35) + at(70, 82, mumFlower, m ? 1.1 : 1.35) + (m ? at(52, 50, mumFlower, 1.2) : at(44, 48, mumFlower, .9));
const mapleLeaf = (c) => at(0, 0, around(5, `<path d="M0 2Q-7-8 0-19Q7-8 0 2Z" fill="${c}"/>`, -144)) + line("M0 0L0 10", c, 2);
const maple = (m) => line("M100 156Q74 110 78 62Q80 30 62 12M80 84Q50 74 30 50", K, 4.5)
  + [[30, 48, 1.2, R], [60, 30, 1.3, Y], [82, 60, 1.1, R], [52, 78, 1.25, R], [22, 84, 1, Y], [72, 104, 1.2, R], [36, 118, m ? 1.3 : .9, R], [64, 138, 1, Y]].map(([x, y, k, c], i) => at(x, y, mapleLeaf(c), k, i * 47)).join("");
const pawLeaf = p("M0 0Q-28-4-24-26Q-12-24-10-36Q0-28 10-36Q12-24 24-26Q28-4 0 0Z", K) + line("M0-2L0-26M-2-4L-15-20M2-4L15-20", "#6b6672", 1.8);
const pawBloom = line("M0 0V-30", "#8c3b25", 2.4) + [[-6, -10], [6, -16], [-5, -24], [0, -33]].map(([x, y]) => at(x, y, p("M0 5Q-6 0-3-6L0-3L3-6Q6 0 0 5Z", R))).join("");
const pawlonia = (m) => at(28, 150, pawLeaf, 1.05, -8) + at(74, 150, pawLeaf, 1.05, 8) + at(50, 128, pawLeaf, 1.2) + at(50, 94, pawBloom, m ? 1.2 : 1.5) + at(28, 108, pawBloom, 1) + at(73, 108, pawBloom, 1);
const willow = (drop = 96) => p("M0 0H100V16Q50 30 0 18Z", K) + [8, 20, 33, 46, 60, 74, 88].map((x, i) => line(`M${x} 12Q${x + 6} ${50 + (i % 3) * 12} ${x - 3} ${drop - (i % 3) * 16}`, i % 2 ? G : K, 3.2)).join("");

/* 동물과 물건 */
const sun = (x, y, r) => dot(x, y, r, R);
const crane = p("M-4 30Q-26 18-20-4Q-14-16 4-12Q24-8 26 8Q26 24-4 30Z", W, `stroke="${K}" stroke-width="2"`) + p("M10-8Q34-8 36 10Q36 22 22 24Q28 6 10-8Z", K)
  + line("M-14-4Q-24-20-14-34Q-8-42-16-46", K, 7) + line("M-14-4Q-24-20-14-34Q-8-42-16-46", W, 3.6) + p("M-20-50Q-14-54-10-46L-18-44Z", R) + line("M-20-46L-36-42", "#8a6d1d", 3) + dot(-16, -45, 1.300, K) + line("M0 30L-2 52M8 28L8 50", K, 2.6);
const songbird = p("M-26 6Q-16-16 4-14Q20-12 26 0Q12 16-8 14Z", Y, `stroke="${K}" stroke-width="1.500"`) + p("M-8 2Q8-10 24 0Q36 2 42-8Q40 10 22 12Q4 12-8 2Z", G) + dot(-15, -1, 2, K) + p("M-25 2L-36 4L-24 9Z", K) + line("M-4 14L-6 24M4 14L4 24", K, 2);
const curtain = p("M0 78Q50 64 100 78V122Q84 108 66 120Q50 104 34 120Q16 108 0 122Z", W, `stroke="${K}" stroke-width="2"`) + p("M0 78Q50 64 100 78V88Q50 74 0 88Z", R) + [20, 50, 80].map((x) => at(x, 100, cherryFlower, .75)).join("") + line("M34 76V118M66 76V118", K, 1.6);
const cuckoo = p("M-30-4Q-10-14 4-4Q20-26 40-26Q28-8 16 4Q24 14 38 16Q16 24-4 12Q-18 8-30-4Z", "#8a5a34", `stroke="${K}" stroke-width="1.500"`) + p("M-6 8Q8 4 16 8Q8 18-6 8Z", W) + dot(-18, -3, 2, K) + p("M-30-5L-42-2L-28 1Z", Y);
const bridge = [[2, 132, 34, 118], [30, 112, 66, 124], [60, 134, 98, 120]].map(([a, b, c, d]) => line(`M${a} ${b}L${c} ${d}`, K, 12) + line(`M${a} ${b}L${c} ${d}`, "#d99a4e", 8)).join("") + line("M12 146V126M46 142V120M82 148V128", K, 3) + line("M0 150Q20 144 40 150T80 150T104 148", B, 2.5);
const butterfly = (c) => p("M0 0Q-20-24-26-8Q-28 4-2 4Q-22 8-14 20Q-6 24 0 4Z", c, `stroke="${K}" stroke-width="1.500"`) + p("M0 0Q20-24 26-8Q28 4 2 4Q22 8 14 20Q6 24 0 4Z", c, `stroke="${K}" stroke-width="1.500"`) + dot(-15, -6, 3, R) + dot(15, -6, 3, R) + line("M0-6V12", K, 3.4) + line("M0-6Q-6-16-10-17M0-6Q6-16 10-17", K, 1.3);
const boar = p("M-34 12Q-40 2-28-6Q-16-24 8-20Q34-18 36 4Q36 18 26 18L24 28H16L15 18H-10L-12 28H-20L-20 16Q-30 18-34 12Z", "#3a2a22") + p("M-24-10L-22-20L-15-13Z", "#3a2a22") + line("M-14-18Q8-30 30-14", "#7b5a42", 3) + dot(-25, -1, 2, Y) + p("M-36 8L-40 2L-32 6Z", W) + line("M35 2Q42-2 40-9", "#3a2a22", 2.6);
const goose = p("M-20 0Q-8-6 0 0Q6-16 22-16Q14-4 8 4Q14 8 20 8Q4 14-4 6Q-12 6-20 0Z", K) + line("M-18 0L-25 2", Y, 2.6);
const wineCup = p("M-24-10H24Q22 14 8 16V22H-8V16Q-22 14-24-10Z", R, `stroke="${K}" stroke-width="2"`) + `<ellipse cy="-10" rx="24" ry="6" fill="${Y}" stroke="${K}" stroke-width="2"/>` + `<text y="11" text-anchor="middle" font-size="14" font-weight="800" fill="${W}">술</text>`;
const deer = p("M-22 8Q-24-8-10-10L-14-24Q-16-32-8-34Q0-34 0-26L2-12Q22-14 28 0Q30 10 26 14L26 34H20L18 16H-8L-10 34H-16L-16 16Q-20 14-22 8Z", "#c9782f", `stroke="${K}" stroke-width="1.500"`) + line("M-10-34Q-16-44-12-52M-12-42L-20-46M-4-34Q-2-46 4-52M-2-43L7-43", K, 2.4) + [[4, -4], [14, -2], [20, 6], [8, 6], [-4, 2]].map(([x, y]) => dot(x, y, 2, W)).join("") + dot(-10, -27, 1.800, K) + p("M-16-28L-22-23L-14-22Z", K);
const phoenix = p("M-30 2Q-22-16-4-12Q10-30 34-28Q24-18 26-8Q40-12 46-4Q28 0 20 8Q34 14 34 24Q14 22 6 12Q-14 20-30 2Z", Y, `stroke="${K}" stroke-width="2"`) + p("M-8-4Q8-16 24-20Q14-4-2 6Z", R) + p("M-28-2Q-36-10-30-18Q-26-12-22-14Q-20-8-20-4Z", R) + dot(-23, 0, 2, K) + p("M-30 1L-40 6L-27 7Z", K);
const walker = p("M-24-20Q0-52 24-20Q0-28-24-20Z", B, `stroke="${K}" stroke-width="2"`) + line("M0-38V14", K, 2.4) + dot(-2, -14, 7, "#f4cfa6") + p("M-10-16Q-2-26 6-16Z", K) + p("M-14 34Q-16-2-2-7Q14-2 14 34Z", R, `stroke="${K}" stroke-width="2"`) + line("M-10 6L2 10", "#f4cfa6", 4) + line("M-8 34V42M8 34V42", K, 4);
const swallow = p("M-30-2Q-12-12 0-4Q10-24 32-26Q22-8 10 2Q30 4 42 16Q20 14 2 10Q-16 10-30-2Z", K) + p("M-16 2Q-6 8 4 8Q-8 14-16 2Z", W) + p("M-31-2L-40 0L-29 2Z", Y) + dot(-20, -2, 1.700, W) + p("M-26 2Q-18 8-12 6L-18-1Z", R);
const ribbon = (color, text) => `<g transform="translate(50 82) rotate(-9)">` + p("M-15-56H15V56L0 47L-15 56Z", color, `stroke="${K}" stroke-width="2"`)
  + (text ? [...text].map((c, i) => `<text y="${text.length === 1 ? 7 : -12 + i * 30}" text-anchor="middle" font-size="22" font-weight="800" fill="${W}">${c}</text>`).join("") : "") + `</g>`;
const drum = (n) => dot(50, 78, 31, W) + `<circle cx="50" cy="78" r="31" fill="none" stroke="${K}" stroke-width="4"/>` + `<g transform="translate(50 78)">` + [[R, 0], [B, 120], [Y, 240]].map(([c, t]) => `<path transform="rotate(${t})" d="M0 0Q-15-8-10-21Q2-28 12-18Q4-14 0 0Z" fill="${c}"/>`).join("") + `</g>`
  + [20, 136].map((y) => line(`M14 ${y}H86`, R, 5) + line(`M14 ${y + (y > 80 ? -8 : 8)}H86`, B, 3)).join("") + tag(`피 ${n}장`, n > 2 ? R : B);
function tag(text, color) { return `<g transform="translate(50 143)"><rect x="-25" y="-11" width="50" height="19" rx="9.500" fill="${color}" stroke="${W}" stroke-width="2"/><text y="4" text-anchor="middle" font-size="13" font-weight="800" fill="${W}">${text}</text></g>`; }
const gwang = (x = 79, y = 134) => dot(x, y, 15, R) + `<circle cx="${x}" cy="${y}" r="15" fill="none" stroke="${W}" stroke-width="2"/><text x="${x}" y="${y + 7}" text-anchor="middle" font-size="19" font-weight="800" fill="${W}">광</text>`;
const RED = ribbon(R, "홍단"), BLUE = ribbon(B, "청단"), GRASS = ribbon(R, "초단");

const FACES = [
  sun(72, 38, 22) + pineLow() + at(42, 82, crane, 1) + gwang(), pine(0) + RED, pine(0), pine(1),
  plum(1) + at(58, 112, songbird, 1.05), plum(0) + RED, plum(0), plum(1),
  cherry(1) + curtain + gwang(), cherry(0) + RED, cherry(0), cherry(1),
  wisteria(0) + at(50, 122, cuckoo, 1.05), wisteria(0) + GRASS, wisteria(0), wisteria(1),
  iris(0) + bridge, iris(0) + GRASS, iris(0), iris(1),
  peony(0) + at(76, 40, butterfly(Y), .85, 12) + at(46, 17, butterfly(W), .6, -14), peony(0) + BLUE, peony(0), peony(1),
  clover(0) + at(50, 128, boar, 1.15), clover(0) + GRASS, clover(0), clover(1),
  `<rect width="100" height="156" fill="${R}"/>` + dot(50, 54, 32, W) + hill + gwang(80, 136), hill + at(32, 34, goose, 1) + at(66, 48, goose, .95) + at(44, 66, goose, .85), hill, at(100, 0, `<g transform="scale(-1 1)">${hill}</g>`),
  mum(0) + at(50, 124, wineCup, 1.15), mum(0) + BLUE, mum(0), mum(1),
  maple(0) + at(44, 106, deer, 1.15), maple(0) + BLUE, maple(0), maple(1),
  pawlonia(0) + at(50, 42, phoenix, 1.05) + gwang(82, 136), pawlonia(0) + dot(50, 30, 16, Y) + tag("쌍피", B), pawlonia(0), pawlonia(1),
  willow(84) + at(40, 102, walker, 1.1) + line("M4 148Q26 140 48 148T96 146", B, 3) + gwang(80, 132), willow(92) + at(50, 118, swallow, 1.15), willow(112) + ribbon(R, "비"), `<rect width="100" height="156" fill="${R}"/>` + willow(70) + p("M0 156V122Q50 92 100 122V156Z", K) + line("M56 62L40 92H58L44 124", Y, 6) + tag("쌍피", B),
  drum(2), drum(3),
];
function pineLow() { return at(22, 134, pineTuft, 1.2) + at(60, 142, pineTuft, 1.3) + at(18, 66, pineTuft, .7); }

const NAMES = ["솔", "매화", "벚꽃", "흑싸리", "난초", "모란", "홍싸리", "공산", "국화", "단풍", "오동", "비"];
const KINDS = [..."gtpp", ..."ytpp", ..."gtpp", ..."ytpp", ..."ytpp", ..."ytpp", ..."ytpp", ..."gypp", ..."ytpp", ..."ytpp", ..."gppp", ..."gytp", ..."pp"];
const WORDS = { g: "광", y: "열끗", t: "띠", p: "피" };
export const kindOf = (c) => KINDS[c];
export const monthOf = (c) => Math.floor(c / 4) + 1;
export const junkOf = (c) => (KINDS[c] !== "p" ? 0 : c === 49 ? 3 : c === 41 || c === 47 || c === 48 ? 2 : 1);
export function nameOf(c) {
  if (c >= 48) return c === 48 ? "보너스 쌍피" : "보너스 쓰리피";
  return `${monthOf(c)}월 ${NAMES[monthOf(c) - 1]} ${junkOf(c) === 2 ? "쌍피" : WORDS[KINDS[c]]}`;
}

// 그림은 문서에 한 번만 넣고 <use>로 불러 쓴다.
export function ready() {
  if (document.getElementById("hwatu-sprite")) return;
  const box = document.createElement("div");
  box.id = "hwatu-sprite";
  box.setAttribute("aria-hidden", "true");
  box.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  box.innerHTML = `<svg width="0" height="0">${FACES.map((body, i) => `<symbol id="hw${i}" viewBox="0 0 100 156"><rect width="100" height="156" fill="#f7efda"/>${body}${i < 48 ? `<text x="7" y="18" font-size="16" font-weight="800" fill="${i === 28 || i === 47 ? W : K}" stroke="${i === 28 || i === 47 ? R : "#f7efda"}" stroke-width="4" paint-order="stroke">${Math.floor(i / 4) + 1}</text>` : ""}</symbol>`).join("")}</svg>`;
  document.body.append(box);
}

const SVG = "http://www.w3.org/2000/svg";
/** 앞면. c가 null이면 뒷면. */
export function face(c, cls = "") {
  const e = document.createElement("span");
  e.className = `hw ${c === null ? "hwback" : ""} ${cls}`;
  e.setAttribute("role", "img");
  e.setAttribute("aria-label", c === null ? "뒤집힌 패" : nameOf(c));
  if (c === null) return e;
  const svg = document.createElementNS(SVG, "svg"), use = document.createElementNS(SVG, "use");
  svg.setAttribute("viewBox", "0 0 100 156");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", `#hw${c}`);
  svg.append(use);
  e.append(svg);
  e.dataset.card = c;
  return e;
}
