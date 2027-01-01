// 다도해 개척기의 그림. 모두 이 게임을 위해 새로 그렸다.
export const KO = {
  bamboo: "대나무", clay: "흙", cotton: "목화", rice: "쌀", stone: "돌",
  silk: "비단", brass: "놋쇠", paper: "한지", mud: "갯벌", gold: "보물섬", sea: "바다",
};
export const RES = ["bamboo", "clay", "cotton", "rice", "stone"];
export const GOODS = ["silk", "brass", "paper"];
export const SEATS = ["#d9432f", "#2f6fd6", "#f7f0de", "#f29a1f", "#1f9d6b", "#9250c8"];
export const LAND = {
  bamboo: "#5f9150", clay: "#bd6a45", cotton: "#c9d6a3", rice: "#e3b94f", stone: "#8d95a0",
  mud: "#a58f74", gold: "#2f8f8a", sea: "#1f5c78",
};

// 24×24 칸에 그린 작은 그림들
const ICONS = {
  bamboo: `<path d="M8 22V3M13 22V2M18 22V5" stroke="#2f6b34" stroke-width="3.4" stroke-linecap="round"/><path d="M6.4 9h3.2M6.4 15h3.2M11.4 7h3.2M11.4 14h3.2M16.4 10h3.2M16.4 17h3.2" stroke="#d6ecb4" stroke-width="1.2"/><path d="M13 5q-6-1-8 3q5 1 8-3zM18 8q4-3 5 1q-3 2-5-1z" fill="#7fbf5a"/>`,
  clay: `<path d="M8 4h8v2.5q5 3 4 8.500q-1 5-4 6.500H8q-3-1.500-4-6.500q-1-5.500 4-8.500z" fill="#8a3f23"/><path d="M7 3h10v2.400H7z" fill="#5f2914"/><path d="M5 11q7 3 14 0" stroke="#d98b62" stroke-width="1.400" fill="none"/>`,
  cotton: `<path d="M12 22v-8" stroke="#6d5a35" stroke-width="2"/><circle cx="8" cy="10" r="4.500" fill="#fff"/><circle cx="16" cy="10" r="4.500" fill="#fff"/><circle cx="12" cy="6.500" r="4.500" fill="#fff"/><circle cx="12" cy="11.500" r="4" fill="#eef0ee"/><path d="M6 15q6 4 12 0q-2 4-6 4t-6-4z" fill="#7a8f43"/>`,
  rice: `<path d="M12 23Q11 12 17 4" stroke="#8a6414" stroke-width="1.600" fill="none"/><g fill="#fff3c4" stroke="#8a6414" stroke-width=".8"><ellipse cx="17.500" cy="4.500" rx="1.800" ry="3"/><ellipse cx="13" cy="7" rx="1.800" ry="3" transform="rotate(-30 13 7)"/><ellipse cx="18" cy="9.500" rx="1.800" ry="3" transform="rotate(50 18 9.500)"/><ellipse cx="10.500" cy="11.500" rx="1.800" ry="3" transform="rotate(-35 10.500 11.500)"/><ellipse cx="16" cy="14.500" rx="1.800" ry="3" transform="rotate(50 16 14.500)"/></g>`,
  stone: `<path d="M4 21q-1-5 4-5.500h8q5 .5 4 5.500z" fill="#59616c"/><path d="M6 15q0-4 4-4h5q4 0 3 4z" fill="#78818c"/><path d="M8.500 10.500q0-3.500 3.500-3.500t3.500 3.500z" fill="#a1a9b3"/><ellipse cx="12" cy="4.800" rx="2.300" ry="1.900" fill="#c4cad1"/>`,
  silk: `<path d="M3 7q4-4 9 0t9 0v11q-4 4-9 0t-9 0z" fill="#c9417a"/><path d="M3 11q4-4 9 0t9 0M3 15q4-4 9 0t9 0" stroke="#ffc2d8" stroke-width="1.300" fill="none"/>`,
  brass: `<path d="M3 11h18q0 8-6 9.500h-6Q3 19 3 11z" fill="#c98f1c"/><ellipse cx="12" cy="11" rx="9" ry="3" fill="#ffd977"/><path d="M8 21h8" stroke="#8a5f0a" stroke-width="2"/>`,
  paper: `<path d="M5 4h13v15H5z" fill="#fbf6e6" stroke="#8a7a58"/><path d="M3.500 2.500h16v3h-16zM3.500 18.500h16v3h-16z" fill="#8c5a33"/><path d="M8 9h7M8 12h7M8 15h4" stroke="#4a4236" stroke-width="1.100"/>`,
  gold: `<path d="M4 11h16v9H4z" fill="#8c5426"/><path d="M4 11q0-6 8-6t8 6z" fill="#b87434"/><path d="M4 11h16M12 5v15" stroke="#ffd95c" stroke-width="1.800"/><circle cx="12" cy="12.500" r="2.200" fill="#ffd95c"/>`,
  any: `<circle cx="12" cy="12" r="9" fill="#f4e3b2" stroke="#7d5a23" stroke-width="1.500"/><path d="M8 9h7l-2-2.500M16 15H9l2 2.500" stroke="#7d5a23" stroke-width="1.800" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  market: `<path d="M3 10l2-6h14l2 6z" fill="#e6b53a"/><path d="M5 10h14v10H5z" fill="#fff1c9"/><path d="M9 20v-6h6v6" fill="#9a6b1c"/>`,
  office: `<path d="M2 10q5-1 6-5h8q1 4 6 5q-10-2-20 0z" fill="#3a6fc4"/><path d="M5 10h14v10H5z" fill="#dce8fb"/><path d="M8 11v9M12 11v9M16 11v9" stroke="#3a6fc4" stroke-width="1.500"/>`,
  school: `<path d="M12 6q-4-3-9-2v14q5-1 9 2q4-3 9-2V4q-5-1-9 2z" fill="#eaf6e2" stroke="#3f8a4a" stroke-width="1.600"/><path d="M12 6v14" stroke="#3f8a4a" stroke-width="1.600"/>`,
  raid: `<path d="M12 3v16" stroke="#a5713f" stroke-width="2.600"/><path d="M12 4q8-2 9 2q-3 5-9 5z" fill="#c23b2c"/><path d="M4 21q8 3 16 0" stroke="#a5713f" stroke-width="2.600" fill="none"/>`,
};
export const icon = (k, cls = "ic") => {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("class", cls);
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = ICONS[k];
  return s;
};

const S = 50, W = Math.sqrt(3) / 2;
export const X = (x) => x * W * S;
export const Y = (y) => y * S / 2;
const put = (k, x, y, size) => `<g transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})">${ICONS[k]}</g>`;
const poly = (pts) => pts.map((p) => p.map((n) => n.toFixed(1)).join(",")).join(" ");

// 칸마다 깔리는 풍경: 대숲, 황토 벼랑, 목화밭, 다랑논, 돌산. (0, 0)이 칸 가운데, 반지름 50
const clump = (x, y, c) => `<path d="M${x} ${y}v-25M${x + 7} ${y + 2}v-29M${x + 14} ${y}v-22" stroke="${c}" stroke-width="3.500"/><path d="M${x} ${y - 20}q-9-2-10 5M${x + 7} ${y - 24}q9-4 11 3M${x + 14} ${y - 17}q8-1 8 5" stroke="${c}" stroke-width="3"/>`;
const SCENE = {
  bamboo: `<g fill="none" stroke-linecap="round">${clump(-37, 2, "#4a7a3f")}${clump(22, 4, "#4a7a3f")}${clump(-34, 38, "#477740")}${clump(20, 40, "#477740")}${clump(-8, -24, "#4f8144")}</g>`,
  clay: `<path d="M-50-14l16-7 14 6 18-8 20 7 14-6 20 8V-2l-18-5-16 6-20-6-14 6-16-5-18 5z" fill="#a85a38"/><path d="M-50 20l20-6 14 6 30-6 14 5 24-5V34l-22 5-18-5-26 6-16-6-20 5z" fill="#a85a38"/><path d="M-50 2l22-4 20 5 24-5 34 4" fill="none" stroke="#d28a62" stroke-width="2.500"/>`,
  cotton: `<path d="M-50-20Q0-34 50-20M-50-2Q0-16 50-2M-50 18Q0 4 50 18M-50 38Q0 24 50 38" fill="none" stroke="#a9bd7c" stroke-width="5"/><g fill="#eef3de">${[[-33, -11], [30, -11], [-35, 9], [31, 9], [-26, 26], [25, 26]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.800"/><circle cx="${x + 4}" cy="${y + 2}" r="2.200"/>`).join("")}</g>`,
  rice: `<path d="M-50-24Q-20-38 8-26T50-28V-12Q20-24-6-13T-50-10z" fill="#d3a43a"/><path d="M-50 4Q-16-8 10 3T50 2V18Q22 8-4 18T-50 19z" fill="#d3a43a"/><path d="M-50 33Q-18 22 8 32T50 31V50H-50z" fill="#d3a43a"/><path d="M-50-10Q-32-24-6-13T50-12M-50 19Q-30 8-4 18T50 18" fill="none" stroke="#f6dc8d" stroke-width="2.500"/>`,
  stone: `<path d="M-50 22L-32-14L-20 2L0-44L20 0L34-16L50 20V50H-50z" fill="#747d89"/><path d="M0-44L-9-23L-2-27L4-20L9-24zM-32-14L-38-2L-32-5L-27-3zM34-16L28-5L34-7L40-4z" fill="#c3cad2"/>`,
  gold: `<path d="M-50 20q12-8 25 0t25 0 25 0 25 0M-50 36q12-8 25 0t25 0 25 0 25 0" fill="none" stroke="#54b3a8" stroke-width="3"/><g fill="#ffe27a"><path d="M-30-10l2.500 6 6 2.500-6 2.500-2.500 6-2.500-6-6-2.500 6-2.500zM31-16l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/></g>`,
};

// 변하지 않는 바탕: 바다, 땅, 항구, 숫자
export function ground(board) {
  const { tiles, verts, edges, harbors } = board;
  const pt = (v) => [X(verts[v][0]), Y(verts[v][1])];
  const land = tiles.filter((t) => t.kind !== "sea");
  const shape = (t) => poly(t.v.map(pt));
  let out = "";
  for (const t of tiles.filter((t) => t.kind === "sea")) {
    const x = X(t.x), y = Y(t.y);
    out += `<polygon points="${shape(t)}" fill="none" stroke="#3b7d97" stroke-width="1" stroke-dasharray="3 6"/>
      <path d="M${x - 18} ${y + 6}q6-6 12 0t12 0t12 0" fill="none" stroke="#3b7d97" stroke-width="2.500" stroke-linecap="round"/>`;
  }
  out += land.map((t) => `<polygon points="${shape(t)}" fill="#4d93a8" stroke="#4d93a8" stroke-width="30" stroke-linejoin="round"/>`).join("");
  out += land.map((t) => `<polygon points="${shape(t)}" fill="#ecd9a6" stroke="#ecd9a6" stroke-width="15" stroke-linejoin="round"/>`).join("");
  for (const h of harbors) {
    const [a, b] = edges[h.e].map(pt), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const t = land.find((t) => edges[h.e].every((v) => t.v.includes(v)));
    const x = m[0] + (m[0] - X(t.x)) * 0.62, y = m[1] + (m[1] - Y(t.y)) * 0.62;
    out += `<path d="M${a}L${x} ${y}L${b}" fill="none" stroke="#7a5230" stroke-width="5" stroke-dasharray="4 2"/>
      <circle cx="${x}" cy="${y}" r="17" fill="#fbf3dc" stroke="#7a5230" stroke-width="2.500"/>${put(h.kind, x, y - 5, 17)}
      <text x="${x}" y="${y + 13}" font-size="10.500" class="ratio">${h.kind === "any" ? "3:1" : "2:1"}</text>`;
  }
  for (const t of land) {
    const x = X(t.x), y = Y(t.y);
    out += `<polygon points="${shape(t)}" fill="${LAND[t.kind]}" stroke="#f5e8c4" stroke-width="3" stroke-linejoin="round"/>`;
    if (SCENE[t.kind]) {
      out += `<clipPath id="tile${t.x}_${t.y}"><polygon points="${shape(t)}"/></clipPath><g clip-path="url(#tile${t.x}_${t.y})"><g transform="translate(${x} ${y})">${SCENE[t.kind]}</g></g>
        <polygon points="${shape(t)}" fill="none" stroke="#f5e8c4" stroke-width="3" stroke-linejoin="round"/>`;
    }
    if (t.kind === "mud") {
      out += `<path d="M${x - 26} ${y - 8}q9-6 18 0t18 0M${x - 14} ${y + 12}q9-6 18 0t18 0" fill="none" stroke="#7d6a52" stroke-width="3" stroke-linecap="round"/>`;
      continue;
    }
    out += `<circle cx="${x}" cy="${y - 21}" r="17.500" fill="${LAND[t.kind]}" opacity=".85"/>${put(t.kind, x, y - 21, 31)}`;
    const hot = t.num === 6 || t.num === 8, dots = 6 - Math.abs(7 - t.num);
    out += `<rect x="${x - 16}" y="${y - 3}" width="32" height="31" rx="7" fill="#fffaf0" stroke="${hot ? "#c22f1d" : "#5a4a35"}" stroke-width="${hot ? 2.500 : 1.300}"/>
      <text x="${x}" y="${y + 17}" font-size="20" class="num" fill="${hot ? "#c22f1d" : "#2b2620"}">${t.num}</text>`;
    for (let i = 0; i < dots; i++) out += `<circle cx="${x + (i - (dots - 1) / 2) * 5}" cy="${y + 23}" r="1.700" fill="${hot ? "#c22f1d" : "#5a4a35"}"/>`;
  }
  return out;
}

export function bounds(board) {
  const p = 50;
  const xs = board.verts.map((v) => X(v[0])), ys = board.verts.map((v) => Y(v[1]));
  const x = Math.min(...xs) - p, y = Math.min(...ys) - p;
  return [x, y, Math.max(...xs) + p - x, Math.max(...ys) + p - y];
}

const INK = "#1d1a17";
// 테두리를 두를 모양을 한 번 더 굵게 깔아, 내 것과 새로 생긴 것을 구별한다
const edge = (halo, d) => (halo ? `<path class="halo ${halo}" d="${d}"/>` : "");
export function road(a, b, seat, kind, cls = "", halo = "") {
  const c = SEATS[seat], k = 0.17;
  const p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], q = [b[0] - (b[0] - a[0]) * k, b[1] - (b[1] - a[1]) * k];
  if (kind === "road") {
    return `<g class="${cls}" stroke-linecap="round">${edge(halo && `${halo} long`, `M${p}L${q}`)}<path d="M${p}L${q}" stroke="${INK}" stroke-width="13"/><path d="M${p}L${q}" stroke="${c}" stroke-width="8.500"/></g>`;
  }
  const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
  return `<g class="${cls}" transform="translate(${x} ${y})" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round">${edge(halo, "M-15 5H15Q12 14 0 14T-15 5zM-11 4V-8L-1-16L11-6V4z")}<path d="M-15 5H15Q12 14 0 14T-15 5z" fill="${c}"/><path d="M-1 3V-16Q14-10 11 3z" fill="${c}"/><path d="M-4 3V-11Q-12-6-11 3z" fill="#fffaf0"/></g>`;
}
export function house([x, y], h, cls = "", halo = "") {
  const c = SEATS[h.seat];
  let s = `<g class="${cls}" transform="translate(${x} ${y})" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round">`;
  s += edge(halo, h.city ? "M-22-1Q-13-5-10-17H10Q13-5 22-1L14 1V11H-14V1z" : "M-14 1Q-13-13 0-14T14 1L9 2V10H-9V2z");
  if (h.wall) s += `<path d="M-23 7h6v4h6V7h6v4h10V7h6v4h6V7h6v12h-46z" fill="#c9c2b2"/>`;
  if (h.city) {
    s += `<path d="M-14-3h28v14h-28z" fill="#fffaf0"/><path d="M-5 11V2h10v9z" fill="${INK}"/><path d="M-22-1Q-13-5-10-17H10Q13-5 22-1Q0-7-22-1z" fill="${c}"/>`;
    if (h.crown) s += `<g transform="translate(-9 -36) scale(.75)" stroke="none"><circle cx="12" cy="12" r="14" fill="#fff" stroke="${INK}" stroke-width="2"/>${ICONS[h.crown]}</g>`;
  } else s += `<path d="M-9-1H9v11H-9z" fill="#fffaf0"/><path d="M-14 1Q-13-13 0-14T14 1Q0-4-14 1z" fill="${c}"/>`;
  return s + "</g>";
}
export function guard([x, y], g, cls = "", halo = "") {
  const c = SEATS[g.seat];
  return `<g class="${cls}" transform="translate(${x} ${y})" stroke="${INK}" stroke-width="2.200" stroke-linejoin="round" opacity="${g.on ? 1 : 0.72}">${edge(halo, "M0-15L13-9V3Q11 12 0 17Q-11 12-13 3V-9z")}
    <path d="M0-15L13-9V3Q11 12 0 17Q-11 12-13 3V-9z" fill="${g.on ? c : "#8b8578"}"/><circle r="7.500" cy="0" fill="${g.on ? "#fffaf0" : c}" stroke-width="1.500"/>
    <text y="4.500" font-size="12" class="num" stroke="none" fill="${INK}">${g.level}</text></g>`;
}
// 도깨비: 뿔 하나, 방망이
export const goblin = (x, y) => `<g transform="translate(${x + 22} ${y - 4})" stroke="${INK}" stroke-width="2" stroke-linejoin="round"><path d="M-4-14L0-25L5-14z" fill="#ffe08a"/><path d="M-12 15V-3Q-12-15 0-15T12-3V15Q0 20-12 15z" fill="#4a3f8f"/><circle cx="-4.500" cy="-3" r="3" fill="#fff"/><circle cx="4.500" cy="-3" r="3" fill="#fff"/><path d="M-5 5q5 4 10 0" fill="none" stroke="#fff"/><path d="M12 9L19-9" stroke="#7a4a22" stroke-width="5" stroke-linecap="round"/></g>`;
// 이무기: 물 위로 솟은 뱀
export const serpent = (x, y) => `<g transform="translate(${x} ${y})" stroke="${INK}" stroke-width="2" stroke-linejoin="round" fill="#3fae8c"><path d="M-26 14Q-20-6-13 14zM-9 14Q-2-12 6 14zM10 14Q8-12 14-18Q24-24 27-14L18-10Q18 2 20 14z"/><circle cx="20" cy="-14.500" r="1.800" fill="${INK}" stroke="none"/><path d="M-30 15q6-5 12 0t12 0t12 0t12 0t12 0" fill="none" stroke="#a9dbe6" stroke-width="2.500"/></g>`;
// 객주: 깃발 단 작은 천막
export const stall = (x, y, seat) => `<g transform="translate(${x - 25} ${y + 4})" stroke="${INK}" stroke-width="2" stroke-linejoin="round"><path d="M-11 0H11V14H-11z" fill="#fffaf0"/><path d="M-15 1Q-9-12 0-15Q9-12 15 1z" fill="${SEATS[seat]}"/><path d="M0-15V-26l9 4-9 4" fill="#ffe08a"/></g>`;
