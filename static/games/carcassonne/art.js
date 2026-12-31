// 고을 잇기의 그림. 타일 하나는 100×100이고, 방향은 돌리기 전 기준으로 그린다.
export const SEATS = ["#e0402f", "#2f7be0", "#f5c518", "#2a2f3a", "#fbf6ea"];
// 어두운 화면 위의 이름표와 테두리. 검은 일꾼은 회색으로 보인다
export const LINES = SEATS.map((c, i) => (i === 3 ? "#8d97aa" : c));
export const KO = { city: "성", road: "길", temple: "암자", field: "들판" };

export const turnPoint = ([x, y], rot) => {
  for (let i = 0; i < rot; i++) [x, y] = [100 - y, x];
  return [x, y];
};
// 집과 깃발은 타일을 돌려도 똑바로 선다
const stand = (x, y, rot, art, size = 1) => `<g transform="translate(${x} ${y}) rotate(${-90 * rot}) scale(${size})">${art}</g>`;

const ROOF = ["#46586a", "#3d4c5c", "#57646c"];
const house = (i) => `<path d="M-7 0h14v7h-14z" fill="#f4e6c8" stroke="#4a3626" stroke-width="1"/><path d="M-1.8 7v-5h3.6v5z" fill="#8a5232"/>
  <path d="M-10.5 1.5q3.5-1.5 5-7.5h11q1.5 6 5 7.5q-10.5-2.5-21 0z" fill="${ROOF[i % 3]}" stroke="#222b33" stroke-width="1" stroke-linejoin="round"/><path d="M-5.5-6h11" stroke="#8fa0ad" stroke-width="1.6" stroke-linecap="round"/>`;
const thatch = `<path d="M-6 0h12v6h-12z" fill="#e9d3a5" stroke="#5b4129" stroke-width="1"/><path d="M-9 1.5q2-9 9-9t9 9q-9 2-18 0z" fill="#c9983f" stroke="#7b5a21" stroke-width="1"/>`;
const tree = `<ellipse cx="1" cy="6" rx="6" ry="2" fill="#0002"/><path d="M-1 6v-4h2v4z" fill="#6b4a2b"/><circle cy="-1.5" r="5.5" fill="#4c7d3a"/><circle cx="-1.5" cy="-3" r="2.8" fill="#6b9c4c"/>`;
const pine = `<path d="M-.8 7v-4h1.6v4z" fill="#6b4a2b"/><path d="M0-9l5 7h-2.5l4 6h-13l4-6h-2.5z" fill="#37684a" stroke="#285039" stroke-width=".7" stroke-linejoin="round"/>`;
const temple = `<ellipse cy="17" rx="29" ry="6" fill="#0002"/><path d="M-26 11h52l3 6h-58z" fill="#cfc7b6" stroke="#6f685c"/>
  <path d="M-20-3h40v14h-40z" fill="#c9553a" stroke="#4a2a1c"/><path d="M-13-3v14M-5-3v14M5-3v14M13-3v14" stroke="#4a2a1c" stroke-width="1.5"/><path d="M-4.5-1h9v12h-9z" fill="#f3e3b8"/>
  <path d="M-21-3h42v-3.5h-42z" fill="#3f8a72"/>
  <path d="M-32-1.5q9-3 13-19h38q4 16 13 19q-32-7-64 0z" fill="#3b4854" stroke="#1f272e" stroke-width="1.3" stroke-linejoin="round"/>
  <path d="M-19.5-20.5h39" stroke="#94a5b1" stroke-width="3" stroke-linecap="round"/><path d="M-13-19q-2 8-6 13M-4-19q0 8-1 12M4-19q0 8 1 12M13-19q2 8 6 13" stroke="#5a6a77" fill="none"/>`;
const market = `<circle r="13" fill="#ecd9ae" stroke="#9a7a48" stroke-width="2"/><path d="M-6 6v-8h12v8z" fill="#8a5a34"/><path d="M-10-1l3-7h14l3 7z" fill="#e2694f"/><path d="M-3.5-1l1-7h5l1 7z" fill="#fbf1da"/><path d="M-10-1h20" stroke="#4a2a1c" stroke-width="1.2"/>`;
const gate = `<path d="M-13 9v-12h26v12h-8v-6a5 5 0 0 0-10 0v6z" fill="#bdb4a4" stroke="#4b453d" stroke-width="1.3"/><path d="M-17-2q4-2 6-9h22q2 7 6 9q-17-4-34 0z" fill="#3f8a72" stroke="#1f3f36" stroke-width="1.2" stroke-linejoin="round"/>`;
const flag = `<path d="M-6 12v-24" stroke="#4a2a1c" stroke-width="2" stroke-linecap="round"/><path d="M-5-12h17l-5 5.5 5 5.5h-17z" fill="#d8322b" stroke="#6f130f" stroke-width="1"/><circle cx="1" cy="-6.5" r="2.8" fill="#ffd45a"/>`;

const TOWN = {
  1: { fill: "M0 0Q50 46 100 0z", wall: ["M0 0Q50 46 100 0"], homes: [[28, 6], [71, 6]], at: [50, 11], flag: [50, 9] },
  "0,3": { fill: "M0 0H100Q36 36 0 100z", wall: ["M100 0Q36 36 0 100"], homes: [[54, 9], [76, 6], [9, 54], [7, 75], [31, 10], [9, 33]], at: [29, 28], flag: [14, 15] },
  "1,3": { fill: "M0 0Q50 32 100 0V100Q50 68 0 100z", wall: ["M0 0Q50 32 100 0", "M0 100Q50 68 100 100"], homes: [[10, 32], [30, 38], [72, 38], [91, 34], [12, 66], [34, 64], [68, 65], [90, 68]], at: [50, 51], flag: [50, 32] },
  "0,1,3": { fill: "M0 100V0H100V100Q50 50 0 100z", wall: ["M0 100Q50 50 100 100"], homes: [[13, 14], [35, 11], [66, 12], [88, 15], [11, 38], [27, 32], [74, 34], [90, 40], [9, 64], [28, 56], [70, 57], [91, 65]], at: [50, 45], flag: [50, 20] },
  "0,1,2,3": { fill: "M0 0H100V100H0z", wall: [], homes: [[13, 14], [35, 11], [66, 12], [88, 15], [11, 40], [28, 34], [73, 34], [90, 41], [11, 66], [28, 60], [72, 61], [90, 67], [16, 88], [38, 84], [62, 86], [85, 89]], at: [50, 50], flag: [50, 24] },
};
const town = (edges) => TOWN[edges.length === 1 ? 1 : edges.join(",")];

function roadPath(edges, info) {
  if (edges.length === 1) {
    const from = info.extra.includes("G") ? (info.cities[0].length === 3 ? 76 : 25) : 50;
    return { spin: edges[0] - 2, d: `M50 ${from}V100`, at: [50, info.extra.includes("G") ? (from + 104) / 2 : 82] };
  }
  const key = edges.join(",");
  if (key === "0,2") return { spin: 0, d: "M50 0C50 30 44 36 50 50S50 70 50 100", at: [50, 50] };
  if (key === "1,3") return { spin: 0, d: "M0 50C22 50 28 56 50 56S78 50 100 50", at: [50, 56] };
  return { spin: key === "2,3" ? 1 : 0, d: "M100 50C70 50 50 70 50 100", at: [64, 64] };
}
const mod4 = (n) => ((n % 4) + 4) % 4;

/** 조각마다 일꾼이 서는 곳 (돌리기 전 좌표) */
export function anchors(info) {
  return [
    ...info.cities.map((c) => turnPoint(town(c).at, c.length === 1 ? c[0] : 0)),
    ...info.roads.map((r) => { const p = roadPath(r, info); return turnPoint(p.at, mod4(p.spin)); }),
    ...(info.extra.includes("T") ? [[50, 46]] : []),
    ...info.fields,
  ];
}

// 타일 이름에서 늘 같은 무늬가 나오게 하는 난수
function dice(text) {
  let h = 7;
  for (const c of text) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return () => ((h = (h * 1103515245 + 12345) >>> 0) >>> 8) / 16777216;
}

const cache = {};
/** 타일 그림(svg 안쪽 글). rot은 시계 방향 90도 단위 */
export function tileArt(kind, info, rot) {
  return (cache[kind + rot] ??= draw(kind, info, rot));
}
function draw(kind, info, rot) {
  const rnd = dice(kind), out = [`<rect width="100" height="100" fill="#93b85c"/>`];
  for (let i = 0; i < 9; i++) out.push(`<ellipse cx="${rnd() * 100}" cy="${rnd() * 100}" rx="${6 + rnd() * 9}" ry="${3 + rnd() * 4}" fill="${i % 2 ? "#86ac50" : "#a0c369"}"/>`);
  for (let i = 0; i < 12; i++) out.push(`<path d="M${rnd() * 96 + 2} ${rnd() * 94 + 4}l1.5-4 1.5 4" stroke="#6b923d" fill="none"/>`);
  const roads = info.roads.map((r) => roadPath(r, info));
  for (const [w, c] of [[14, "#7f6336"], [10.5, "#ecd9ae"]]) {
    for (const r of roads) out.push(`<path d="${r.d}" transform="rotate(${90 * r.spin} 50 50)" fill="none" stroke="${c}" stroke-width="${w}"/>`);
  }
  // 나무는 들판 일꾼이 서는 곳 둘레에
  info.fields.forEach(([x, y], i) => {
    const wide = info.extra === "T" || (!info.roads.length && info.cities.length === 1 && info.cities[0].length === 1);
    out.push(stand(Math.min(93, x + 11), Math.max(8, y - 1), rot, i % 2 ? pine : tree, 0.8));
    if (wide) out.push(stand(Math.max(8, x - 34), Math.min(91, y + 5), rot, pine, 0.9), stand(Math.min(92, x + 36), Math.min(91, y + 3), rot, tree, 0.9));
  });
  info.cities.forEach((c, k) => {
    const t = town(c), spin = c.length === 1 ? c[0] : 0;
    out.push(`<g transform="rotate(${90 * spin} 50 50)"><path d="${t.fill}" fill="#dcb981"/>
      ${t.wall.map((d) => `<path d="${d}" fill="none" stroke="#4b453d" stroke-width="8"/><path d="${d}" fill="none" stroke="#cbc2b1" stroke-width="5.5"/><path d="${d}" fill="none" stroke="#8d8475" stroke-width="5.5" stroke-dasharray="2 5"/>`).join("")}</g>`);
    const homes = [...t.homes].map((p) => turnPoint(p, spin)).sort((a, b) => turnPoint(a, rot)[1] - turnPoint(b, rot)[1]);
    homes.forEach(([x, y], i) => out.push(stand(x, y, rot, (i + k) % 4 === 3 ? thatch : house(i), c.length === 1 ? 0.78 : 0.88)));
    if (info.extra.includes("F")) out.push(stand(...turnPoint(t.flag, spin), rot, flag, 1.1));
  });
  if (info.extra.includes("G")) out.push(stand(50, info.cities[0].length === 3 ? 75 : 23, rot, gate, 0.95));
  if (info.extra.includes("J")) out.push(stand(50, 50, rot, market, 0.95));
  if (info.extra.includes("T")) out.push(stand(50, 46, rot, temple, 0.95));
  return `<svg width="100" height="100" viewBox="0 0 100 100"><g transform="rotate(${90 * rot} 50 50)">${out.join("")}</g></svg><rect x=".6" y=".6" width="98.8" height="98.8" fill="none" stroke="#3d3a22" stroke-opacity=".45" stroke-width="1.2"/>`;
}

/** 갓 쓴 일꾼. 들판에서는 누워 쉰다 */
export function man(seat, lying = false) {
  const c = SEATS[seat], line = seat === 3 ? "#fff" : "#1d1a17";
  return `<g ${lying ? 'transform="rotate(-78)"' : ""} stroke="${line}" stroke-width="1.7" stroke-linejoin="round"><path d="M-9.5 12q1-10 5-15h9q4 5 5 15z" fill="${c}"/><circle cy="-6" r="4.8" fill="${c}"/><path d="M-10.5-8.5q10.5 3.5 21 0q-3-1.8-6-2l-1-6h-7l-1 6q-3 .2-6 2z" fill="${c}"/></g>`;
}
export const svg = (inner, box = "0 0 100 100", cls = "") => `<svg viewBox="${box}" class="${cls}" aria-hidden="true">${inner}</svg>`;
export const manIcon = (seat) => svg(man(seat), "-14 -19 28 34", "man");
