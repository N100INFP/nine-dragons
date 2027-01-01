// 굴뚝골의 그림. 모두 이 게임을 위해 새로 그린 도형이다.
export const SEATS = ["#e2604a", "#4d9be0", "#e9b63c", "#a77ad9"];
export const VALE = [["윗골", "#cfdcec"], ["볕골", "#f6dca0"], ["여울골", "#bfe3dc"], ["아랫골", "#efc9b4"]];
export const GOOD = { c: "숯", s: "쇠", w: "천", p: "그릇" };
export const SHOP = { c: "숯가마", s: "대장간", w: "베틀집", p: "가마터" };

const GOODS = {
  c: `<path d="M3 15 6 7l6-3 7 4 2 8-6 5H7z" fill="#2b2a2e"/><path d="m6 7 6 4 7-3M12 11l-1 10" stroke="#6b6872" stroke-width="1.4" fill="none"/>`,
  s: `<path d="M6 8h12l4 10H2z" fill="#8fa3b3"/><path d="M6 8h12l1.4 3.4H4.6z" fill="#d3e0ea"/>`,
  w: `<rect x="3" y="7" width="18" height="11" rx="2" fill="#d9628a"/><ellipse cx="5" cy="12.500" rx="3" ry="5.500" fill="#f6c3d3"/><path d="M11 7v11M16 7v11" stroke="#f6c3d3" stroke-width="1.500"/>`,
  p: `<path d="M8 3h8l-1 4c5 2 6 11 1 14H8C3 18 4 9 9 7z" fill="#5fa897"/><path d="M5.500 13c4 2 9 2 13 0" stroke="#d9f1e7" stroke-width="1.800" fill="none"/>`,
};
export const good = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${GOODS[k]}</svg>`;
export const goodAt = (k, x, y, size) => `<g transform="translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})">${GOODS[k]}</g>`;

// 공방. 가로 44, 세로 44 안에 그린다. c는 주인 색
const BODY = {
  c: (c) => `<path d="M5 38C5 14 39 14 39 38z" fill="#8a6a4b"/><path d="M12 25c5-7 15-7 20 0" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M16 38c0-12 12-12 12 0z" fill="#26191a"/><path class="fire" d="M18 38c0-7 4-4 4-9 4 4 4 5 4 9z" fill="#ff9d3c"/>`,
  s: (c) => `<path d="M30 8h7v16h-7z" fill="#5a4238"/><path d="M7 21h30v17H7z" fill="#cdbb9b"/><path d="M4 22 12 11h20l8 11z" fill="${c}"/><path d="M13 38V28h9v10z" fill="#26191a"/><path class="fire" d="M15 38c0-6 3-4 3-8 3 3 3 5 3 8z" fill="#ff9d3c"/><path d="M26 31h9l-2 3h-1v4h-4v-4z" fill="#46525c"/>`,
  w: (c) => `<path d="M8 20h28v18H8z" fill="#efe0c0"/><path d="M4 21 22 7l18 14z" fill="${c}"/><path d="M12 24h7v14h-7z" fill="#d9628a"/><path d="M12 28h7M12 32h7" stroke="#f6c3d3" stroke-width="2"/><path d="M25 38V26h7v12z" fill="#6b4a34"/>`,
  p: (c) => `<path d="M3 38V29a6 6 0 0 1 12 0v-3a7 7 0 0 1 13 0v-4a7 7 0 0 1 13 0v16z" fill="#b8714a"/><path d="M3 29a6 6 0 0 1 12 0v-3a7 7 0 0 1 13 0v-4a7 7 0 0 1 13 0" fill="none" stroke="${c}" stroke-width="4"/><path d="M6 38v-5a3 3 0 0 1 6 0v5z" fill="#26191a"/><path class="fire" d="M7 38c0-4 2-3 2-6 2 2 2 4 2 6z" fill="#ff9d3c"/>`,
};
export function shop(x, y, kind, seat, level, stock, cap) {
  const c = SEATS[seat];
  let s = `<rect x="1" y="3" width="42" height="40" rx="7" fill="${level === 3 ? "#ffe08a" : "#fbf3e0"}" stroke="${c}" stroke-width="3.500"/>${level === 3 ? '<rect class="gilt" x="4.500" y="6.500" width="35" height="33" rx="4" fill="none" stroke="#b97a12" stroke-width="2"/>' : ""}${BODY[kind](c)}`;
  if (stock) s += `<g class="smoke"><circle cx="33" cy="4" r="4"/><circle cx="37" cy="-3" r="5"/></g>`;
  for (let i = 1; i < level; i++) s += `<path d="m${5 + i * 8 - 4} 5 1.600 3.300 3.600.5-2.600 2.500.6 3.600-3.200-1.700-3.200 1.700.6-3.600L${0.4 + i * 8 - 3} 8.800l3.600-.5z" fill="#ffcf4d" stroke="#5a3c12" stroke-width=".8"/>`;
  const step = Math.min(9, 38 / cap), from = 22 - ((cap - 1) * step) / 2;
  for (let i = 0; i < cap; i++) s += `<circle cx="${from + i * step}" cy="43" r="3.900" fill="${i < stock ? "#2f8f5b" : "#fbf3e0"}" stroke="#2a241c" stroke-width="1.300"/>`;
  return `<g transform="translate(${x - 22} ${y - 22})">${s}</g>`;
}
export function plot(x, y, kinds, closed) {
  const k = kinds.length;
  const icons = closed ? `<path d="m-9-9 18 18m0-18-18 18" stroke="#7a6c50" stroke-width="3" opacity=".6"/>`
    : [...kinds].map((g, i) => goodAt(g, k > 1 ? (i ? 9 : -9) : 0, k > 1 ? (i ? 7 : -7) : 0, k > 1 ? 20 : 26)).join("");
  return `<g transform="translate(${x} ${y})"${closed ? ' opacity=".55"' : ""}><rect x="-20" y="-19" width="40" height="39" rx="6" fill="#d8c79c" stroke="#7a6c50" stroke-width="1.800" stroke-dasharray="4 3"/><g opacity=".78">${icons}</g></g>`;
}

export function layout(map) {
  const at = [...map.places, ...map.markets].map((p) => [p[1], p[2]]);
  const seen = {}, total = {};
  for (const [p] of map.slots) total[p] = (total[p] ?? 0) + 1;
  const slots = map.slots.map(([p]) => {
    const i = seen[p] = (seen[p] ?? -1) + 1;
    return [at[p][0] + (i - (total[p] - 1) / 2) * 47, at[p][1]];
  });
  return { at, slots, wide: total };
}
const label = (x, y, text, cls = "") => `<text class="label ${cls}" x="${x}" y="${y}">${text}</text>`;

export function ground(map, L) {
  let s = `<defs><linearGradient id="ch-land" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fae7c"/><stop offset=".45" stop-color="#a9bd84"/><stop offset="1" stop-color="#c9b980"/></linearGradient></defs>
  <rect x="-300" y="10" width="1300" height="720" fill="url(#ch-land)"/>
  <path d="M-300 10h1300v40H720L640 28l-70 40-80-38-90 34-80-38-90 36-80-34-90 40-80-24z" fill="#58786a"/>
  <path d="m-10 60 90-44 60 30M170 60l50-40 60 40M420 62l60-42 70 44" fill="none" stroke="#7d9b87" stroke-width="5"/>
  <path d="M-300 285H-20C120 312 250 280 340 305s210 26 390 32h300" fill="none" stroke="#e5d6a5" stroke-width="42"/>
  <path d="M-300 285H-20C120 312 250 280 340 305s210 26 390 32h300" fill="none" stroke="#4f9ab4" stroke-width="32"/>
  <path class="flow" d="M-300 281H-20C120 308 250 276 340 301s210 26 390 32h300" fill="none" stroke="#b5dfe8" stroke-width="3" stroke-dasharray="26 40"/>`;
  for (const [x, y] of [[40, 190], [660, 190], [400, 150], [690, 480], [260, 460], [450, 455], [50, 560], [450, 640], [600, 640], [230, 610], [100, 235], [195, 150]])
    s += `<path d="m${x} ${y - 24} 11 18h-6l9 14h-28l9-14h-6z" fill="#4f7a55"/><path d="M${x - 2} ${y + 8}h4v7h-4z" fill="#6b4a34"/>`;
  for (const [a, b] of map.edges) s += `<path d="M${L.at[a]}L${L.at[b]}" stroke="#7a6c50" stroke-width="4" stroke-dasharray="3 9" stroke-linecap="round" opacity=".75"/>`;
  return s;
}
export function towns(map, L) {
  let s = "";
  map.places.forEach(([name, x, y], p) => {
    const w = L.wide[p] * 47 + 10;
    s += `<rect x="${x - w / 2}" y="${y - 27}" width="${w}" height="54" rx="12" fill="${VALE[map.district[p]][1]}" stroke="#6b5836" stroke-width="2"/>` + label(x, y + 45, name);
  });
  map.markets.forEach(([name, x, y]) => {
    s += `<g transform="translate(${x} ${y})"><circle r="30" fill="#7c3328" stroke="#ffd98a" stroke-width="4"/><path d="M-17-3 0-16 17-3z" fill="#ffd98a"/><path d="M-13-2h26v14h-26z" fill="#fbf3e0"/><path d="M-13-2h6v7h-6zM-1-2h6v7h-6zM11-2h2v7h-2z" fill="#d95b43"/></g>` + label(x, y + 49, name, "big");
  });
  return s;
}
export function road(a, b, seat, steam) {
  const c = SEATS[seat], d = `M${a}L${b}`;
  if (!steam) return `<path d="${d}" stroke="#2a241c" stroke-width="13" stroke-linecap="round"/><path d="${d}" stroke="${c}" stroke-width="9" stroke-linecap="round"/>`;
  return `<path d="${d}" stroke="#2a241c" stroke-width="17"/><path d="${d}" stroke="${c}" stroke-width="13"/><path d="${d}" stroke="#2a241c" stroke-width="13" stroke-dasharray="3 9"/><path d="${d}" stroke="#fbf3e0" stroke-width="3"/>`;
}
export const cart = (goods, steam) => (steam
  ? `<path d="M-20-9h12v-9h7v9H9l8 6v10h-37z" fill="#33414b"/><path d="M-19-22h14v13h-14z" fill="#d95b43"/><circle cx="-13" cy="8" r="5" fill="#ffd98a"/><circle cx="0" cy="8" r="5" fill="#ffd98a"/><circle cx="12" cy="8" r="5" fill="#ffd98a"/>`
  : `<path d="M-17-5h34l-5 12h-24z" fill="#8a5a34" stroke="#2a241c" stroke-width="1.500"/><circle cx="-8" cy="9" r="6" fill="#e8c98f" stroke="#2a241c" stroke-width="2"/><circle cx="8" cy="9" r="6" fill="#e8c98f" stroke="#2a241c" stroke-width="2"/>`)
  + goodAt(goods, steam ? 2 : 0, -20, 28);
export const coin = `<svg class="coin" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.500" fill="#e2ab3b" stroke="#7a5312" stroke-width="2"/><path d="M8.500 8.500h7v7h-7z" fill="#7a5312"/></svg>`;
// 가진 돈만큼 높아지는 엽전 더미
export function pile(money) {
  const n = Math.min(12, Math.ceil(money / 5));
  return `<svg viewBox="0 0 48 14" aria-hidden="true">${Array.from({ length: n }, (_, i) => { const x = 8 + Math.floor(i / 4) * 16, y = 11 - (i % 4) * 2.6; return `<ellipse cx="${x}" cy="${y}" rx="7" ry="2.600" fill="#ffcf4d" stroke="#8a5a10"/>`; }).join("")}</svg>`;
}
export const lanterns = (x, y) => `<g class="lanterns"><circle cx="${x}" cy="${y}" r="42" fill="#ffdf8a" opacity=".45"/>${[-34, -12, 12, 34].map((d, i) => `<path d="M${x + d} ${y - 44 + (i % 3 ? 0 : 8)}v6" stroke="#5a2018" stroke-width="2"/><ellipse cx="${x + d}" cy="${y - 32 + (i % 3 ? 0 : 8)}" rx="7" ry="8" fill="#ff6a3d" stroke="#ffe7a8" stroke-width="2"/>`).join("")}</g>`;
