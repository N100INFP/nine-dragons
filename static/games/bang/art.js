// 직접 그린 그림. 모두 64x64 안에 단순한 도형으로 그린다.
import { GUNS } from "./cards.js";
const K = "#3a2114";
const gun = (body, extra = "") => `<g stroke="${K}" stroke-width="2" stroke-linejoin="round">${body}${extra}</g>`;
const WOOD = "#9a5a2c", STEEL = "#8d99a3";
const star = (cx, cy, r, n = 8, k = .5) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i * Math.PI) / n - Math.PI / 2, d = i % 2 ? r * k : r;
  return `${(cx + Math.cos(a) * d).toFixed(1)},${(cy + Math.sin(a) * d).toFixed(1)}`;
}).join(" ");
const wagon = (load) => `<g stroke="${K}" stroke-width="2"><path d="M10 30h42l-4 14H14z" fill="${WOOD}"/>${load}<circle cx="19" cy="48" r="8" fill="#e8c98d"/><circle cx="43" cy="48" r="8" fill="#e8c98d"/><path d="M19 40v16M11 48h16M43 40v16M35 48h16" fill="none"/></g>`;

const ICONS = {
  bang: `<polygon points="${star(32, 32, 29, 10, .55)}" fill="#e2502f"/><polygon points="${star(32, 32, 19, 9, .55)}" fill="#ffd257"/><circle cx="32" cy="32" r="6" fill="#fff"/>`,
  miss: `<g fill="none" stroke="#3c7f93" stroke-width="4" stroke-linecap="round"><path d="M6 22h20M4 34h16M8 46h22"/></g><path d="M34 58l6-18-8-8 6-14 10 6 8-2M38 32l12 10 2 14" fill="none" stroke="${K}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="44" cy="11" r="7" fill="${K}"/>`,
  beer: `<path d="M8 32h48q-2 22-24 22T8 32z" fill="#3c4a52" stroke="${K}" stroke-width="2"/><ellipse cx="32" cy="32" rx="24" ry="7" fill="#f3e3bd" stroke="${K}" stroke-width="2"/><circle cx="26" cy="31" r="3" fill="#5f9c4a"/><circle cx="36" cy="33" r="3" fill="#c8482f"/><path d="M22 20q-5-5 0-10M32 19q-5-5 0-11M42 20q-5-5 0-10" fill="none" stroke="#b79c76" stroke-width="3" stroke-linecap="round"/>`,
  panic: `<rect x="32" y="10" width="22" height="30" rx="3" fill="#a33a35" stroke="${K}" stroke-width="2" transform="rotate(12 43 25)"/><path d="M6 54V40l14-10h20q5 0 4 5l-12 2 10 1q5 1 3 6l-15 9H16z" fill="#e7b184" stroke="${K}" stroke-width="2.500" stroke-linejoin="round"/>`,
  kick: `<path d="M18 6h16v26l18 8q6 3 5 12H18z" fill="${WOOD}" stroke="${K}" stroke-width="2.500" stroke-linejoin="round"/><path d="M18 14h16M18 52v6h9v-5" stroke="${K}" stroke-width="3" fill="none"/><polygon points="${star(10, 40, 9, 6)}" fill="#ffcf4a"/>`,
  duel: gun(`<path d="M6 16l24 16-4 6L4 22z" fill="${STEEL}"/><path d="M26 32l10 4-2 14-7-1z" fill="${WOOD}"/><path d="M58 16L34 32l4 6 22-16z" fill="${STEEL}"/><path d="M38 32l-10 4 2 14 7-1z" fill="${WOOD}"/>`),
  store: `<path d="M10 28h44v28H10z" fill="#e6c48c" stroke="${K}" stroke-width="2"/><path d="M6 14h52l2 14H4z" fill="#c8482f" stroke="${K}" stroke-width="2"/><path d="M17 14l-2 14h10l1-14M38 14l1 14h10l-2-14" fill="#fff3d9"/><rect x="36" y="36" width="12" height="20" fill="${WOOD}"/><rect x="16" y="36" width="14" height="10" fill="#8fc4cf"/>`,
  wolves: `<path d="M8 12l12 8h24l12-8-4 24-20 20-20-20z" fill="#6e7680" stroke="${K}" stroke-width="2.500" stroke-linejoin="round"/><path d="M24 40l8 14 8-14-8-5z" fill="#d8dde0"/><path d="M19 29l8 4M45 29l-8 4" stroke="#ffcf4a" stroke-width="4" stroke-linecap="round"/><path d="M28 46h8l-4 5z" fill="${K}"/>`,
  wagon: wagon(`<path d="M12 30q0-20 20-20t18 20z" fill="#f2e6cb"/><path d="M24 12v18M40 12v18" stroke-width="1.500"/>`),
  safe: wagon(`<rect x="18" y="9" width="26" height="21" rx="2" fill="#5c6a74"/><circle cx="31" cy="19" r="6" fill="#e9b83f"/>`),
  gatling: gun(`<path d="M18 22h40v4H18zM18 28h42v4H18zM18 34h40v4H18z" fill="${STEEL}"/><path d="M8 18h14v24H8z" fill="#d6a23a"/>`, `<path d="M20 42l-8 16M24 42l10 16" fill="none" stroke-width="4"/>`),
  feast: `<path d="M6 40h52v5H6zM12 45v13M52 45v13" fill="${WOOD}" stroke="${K}" stroke-width="3"/><path d="M12 30h16v10H12z" fill="#3c4a52"/><path d="M34 40q0-14 9-14t9 14z" fill="#d98a3d" stroke="${K}" stroke-width="2"/><path d="M4 8q28 14 56 0" stroke="${K}" fill="none" stroke-width="2"/><path d="M14 12l4 9 4-8zM28 14l4 9 4-9zM43 13l4 8 4-9z" fill="#c8482f"/>`,
  jail: `<rect x="8" y="8" width="48" height="48" rx="3" fill="#56422f" stroke="${K}" stroke-width="3"/><path d="M18 8v48M28 8v48M38 8v48M48 8v48" stroke="#aab4bb" stroke-width="5"/><path d="M8 32h48" stroke="#aab4bb" stroke-width="4"/>`,
  dynamite: `<g stroke="${K}" stroke-width="2"><rect x="12" y="24" width="12" height="34" rx="2" fill="#c8362b"/><rect x="26" y="24" width="12" height="34" rx="2" fill="#dd4a38"/><rect x="40" y="24" width="12" height="34" rx="2" fill="#c8362b"/><path d="M10 36h44v7H10z" fill="#e8c98d"/></g><path d="M32 24q0-10 9-10t9-6" fill="none" stroke="${K}" stroke-width="3"/><polygon points="${star(52, 8, 8, 7)}" fill="#ffc02e"/>`,
  barrel: `<path d="M16 6h32q8 26 0 52H16Q8 32 16 6z" fill="${WOOD}" stroke="${K}" stroke-width="2.500"/><path d="M27 6q-4 26 0 52M37 6q4 26 0 52" fill="none" stroke="${K}" stroke-width="1.500"/><path d="M13 18h38M13 46h38" stroke="#5c6a74" stroke-width="5"/>`,
  scope: gun(`<path d="M6 36l12-5 6 13-12 5z" fill="#d6a23a"/><path d="M18 31l16-8 7 15-17 7z" fill="${WOOD}"/><path d="M33 22l18-10 10 21-19 7z" fill="#d6a23a"/>`),
  horse: `<path d="M14 58q-2-24 12-32l2-14 8 8q16 4 20 22l-6 6-14-8q-4 8 4 18z" fill="#a8693a" stroke="${K}" stroke-width="2.500" stroke-linejoin="round"/><path d="M26 22Q12 30 12 52" stroke="${K}" stroke-width="6" fill="none"/><circle cx="39" cy="29" r="2.500" fill="${K}"/>`,
  rapid: gun(`<path d="M22 20h36v9H22z" fill="${STEEL}"/><rect x="20" y="17" width="16" height="16" rx="4" fill="#d6a23a"/><path d="M20 30h12l-6 24H12z" fill="${WOOD}"/>`),
  long: gun(`<path d="M18 20h42v8H18z" fill="${STEEL}"/><rect x="18" y="18" width="13" height="13" rx="3" fill="${STEEL}"/><path d="M16 29h13l-6 24H9z" fill="${WOOD}"/>`),
  double: gun(`<path d="M24 22h38v5H24zM24 28h38v5H24z" fill="${STEEL}"/><path d="M2 32l22-10v11L4 46z" fill="${WOOD}"/>`),
  rider: gun(`<path d="M24 24h38v6H24z" fill="${STEEL}"/><path d="M26 31h22v5H26z" fill="${WOOD}"/><path d="M2 32l22-10v14L4 48z" fill="${WOOD}"/>`, `<path d="M22 37q3 8 9 0" fill="none"/>`),
  sniper: gun(`<path d="M22 28h40v5H22z" fill="${STEEL}"/><path d="M2 36l20-10v11L4 50z" fill="${WOOD}"/><rect x="22" y="17" width="22" height="7" rx="3" fill="#d6a23a"/><path d="M28 24v4M38 24v4" fill="none"/>`),
};

// 인물: 모자, 머리, 얼굴 장식을 조합한다. [배경, 모자색, 살색, 머리색, 모자 모양, 장식]
const LOOK = {
  tumbler: ["#d9785b", "#6b3c22", "#e9b48a", "#2d1a12", "round", `<path d="M20 30l8 3M36 46h9M40 42v8" stroke="#fff3d9" stroke-width="4"/>`],
  gambler: ["#7d3554", "#2b2026", "#f1c6a0", "#9c2b2b", "flat", `<path d="M25 48q7 6 14 0" fill="#b9273a"/><circle cx="48" cy="17" r="5" fill="#d8324a"/>`],
  flip: ["#5d8fa8", "#e0b04a", "#f1c6a0", "#8a5426", "wide", `<path d="M14 34v20M50 34v20" stroke="#8a5426" stroke-width="7" stroke-linecap="round"/>`],
  grudge: ["#8c3a2a", "#26221f", "#d29a6c", "#1e1512", "wide", `<path d="M20 32l9 4M44 32l-9 4" stroke="#1e1512" stroke-width="3"/><path d="M22 47q10-7 20 0" stroke="#1e1512" stroke-width="5" fill="none"/>`],
  pocket: ["#5c6b4a", "#4a5240", "#e9b48a", "#35261a", "cap", `<path d="M15 42h34v16H15z" fill="#3f6fa0"/>`],
  cask: ["#b98a4a", "#8a4d24", "#e9b48a", "#6a3a1c", "cask", `<path d="M20 44q12 18 24 0v9q-12 12-24 0z" fill="#6a3a1c"/>`],
  seer: ["#4b3f78", "#d9c06a", "#e0ab7e", "#d8d3e4", "wrap", `<circle cx="32" cy="15" r="4" fill="#56c7c0"/><path d="M22 44q10 4 20 0l-4 16H26z" fill="#e8e4f0"/>`],
  lucky: ["#6aa05a", "#f0e2b8", "#f5cfae", "#c0762c", "wide", `<g fill="#2f8a3c"><circle cx="45" cy="13" r="4"/><circle cx="51" cy="13" r="4"/><circle cx="48" cy="9" r="4"/><circle cx="48" cy="17" r="4"/></g>`],
  far: ["#9db3bd", "#5a6b78", "#f1c6a0", "#4d4038", "tall", `<path d="M24 46h16" stroke="#4d4038" stroke-width="3"/>`],
  recycle: ["#c79a55", "#b5532f", "#eebd94", "#9a9a9a", "scarf", `<circle cx="25" cy="37" r="5" fill="none" stroke="#3a2114" stroke-width="2"/><circle cx="39" cy="37" r="5" fill="none" stroke="#3a2114" stroke-width="2"/>`],
  eagle: ["#3f7f86", "#a66a34", "#dba278", "#1f1714", "band", `<path d="M44 20L54 4l2 18z" fill="#f4eedf"/>`],
  herb: ["#7c8f45", "#c9ad6b", "#d9a173", "#77695a", "wide", `<path d="M22 44q10 16 20 0-10 5-20 0z" fill="#77695a"/><path d="M46 20q10-8 8-14-9 2-8 14z" fill="#3f8a3a"/>`],
  fist: ["#a8472f", "#1f1d1f", "#c98d61", "#161211", "round", `<path d="M18 40h28v12q-14 12-28 0z" fill="#161211"/><path d="M26 48h12" stroke="#fff" stroke-width="3"/>`],
  bare: ["#d48fa0", "#f4eedf", "#f6d3b5", "#e0b04a", "bow", `<path d="M27 47q5 5 10 0" stroke="#b9273a" stroke-width="3" fill="none"/>`],
  crow: ["#45474f", "#17171b", "#d8bba0", "#c9c9c9", "tall", `<path d="M24 47q8 14 16 0z" fill="#c9c9c9"/><path d="M50 52q-8-6-3-11l9 3z" fill="#17171b"/>`],
  twin: ["#c9693a", "#7a3423", "#f1c6a0", "#54241a", "wide", `<path d="M14 36q-3 14 4 20M50 36q3 14-4 20" stroke="#54241a" stroke-width="6" fill="none"/><path d="M26 48q6 4 12 0" stroke="#b9273a" stroke-width="3" fill="none"/>`],
};
const HATS = {
  wide: (c) => `<path d="M6 25q26-9 52 0l-4 4q-22-7-44 0z" fill="${c}"/><path d="M18 24q0-16 8-16l6 3 6-3q8 0 8 16-14-4-28 0z" fill="${c}"/><path d="M18 22q14-4 28 0" stroke="#0005" stroke-width="3" fill="none"/>`,
  round: (c) => `<path d="M12 26h40v3H12z" fill="${c}"/><path d="M17 26q0-18 15-18t15 18z" fill="${c}"/>`,
  flat: (c) => `<path d="M8 24h48v4H8zM18 13h28v11H18z" fill="${c}"/><path d="M18 20h28" stroke="#d8324a" stroke-width="3"/>`,
  tall: (c) => `<path d="M12 25h40v4H12zM20 3h24v22H20z" fill="${c}"/><path d="M20 20h24" stroke="#0006" stroke-width="4"/>`,
  cap: (c) => `<path d="M16 28q0-16 16-16t16 16z" fill="${c}"/><path d="M40 25h18q0 5-18 4z" fill="${c}"/>`,
  cask: (c) => `<path d="M16 27V11q16-7 32 0v16z" fill="${c}"/><path d="M16 16h32M16 23h32" stroke="#5c6a74" stroke-width="3"/>`,
  wrap: (c) => `<path d="M15 29q-2-21 17-21t17 21q-17-9-34 0z" fill="${c}"/><path d="M18 20q14-10 28 0" stroke="#0003" stroke-width="3" fill="none"/>`,
  scarf: (c) => `<path d="M14 50Q8 10 32 10t18 40l-5-2q3-24-13-24T19 48z" fill="${c}"/>`,
  band: (c) => `<path d="M15 24h34v5H15z" fill="${c}"/>`,
  bow: (c) => `<path d="M32 16L20 8v15zM32 16l12-8v15z" fill="${c}"/><circle cx="32" cy="16" r="4" fill="#d8324a"/>`,
};
function face(id) {
  const [bg, hat, skin, hair, shape, extra] = LOOK[id];
  return `<rect width="64" height="64" fill="${bg}"/><path d="M8 64q3-14 24-14t24 14z" fill="${hat}"/><path d="M15 38q-2-25 17-25t17 25z" fill="${hair}"/><path d="M18 30q0-7 14-7t14 7v9q0 15-14 15T18 39z" fill="${skin}"/><circle cx="25" cy="37" r="2.300" fill="#1d1310"/><circle cx="39" cy="37" r="2.300" fill="#1d1310"/><path d="M31 38l-2 5h4" fill="none" stroke="#0005" stroke-width="2"/>${HATS[shape](hat)}${extra}`;
}
const ROLE = {
  sheriff: `<polygon points="${star(32, 32, 28, 5, .5)}" fill="#f0b84a" stroke="${K}" stroke-width="2.500"/><circle cx="32" cy="33" r="8" fill="#fff3d9"/>`,
  deputy: `<path d="M32 5l23 8v18q0 20-23 28Q9 51 9 31V13z" fill="#b9c4cc" stroke="${K}" stroke-width="2.500"/><polygon points="${star(32, 31, 14, 5, .5)}" fill="#4f6a7a"/>`,
  outlaw: `<path d="M8 20h48q-2 26-24 38Q10 46 8 20z" fill="#c8362b" stroke="${K}" stroke-width="2.500"/><path d="M8 20h48l-5 8H13z" fill="#8d2019"/><circle cx="24" cy="38" r="3" fill="#fff3d9"/><circle cx="40" cy="38" r="3" fill="#fff3d9"/><circle cx="32" cy="47" r="3" fill="#fff3d9"/>`,
  renegade: `<path d="M8 12q24 8 24 8v38Q8 52 8 12z" fill="#f4eedf" stroke="${K}" stroke-width="2.500"/><path d="M56 12q-24 8-24 8v38q24-6 24-46z" fill="#473a5e" stroke="${K}" stroke-width="2.500"/><path d="M15 29q5-4 10 0M39 32q5-5 10-1" stroke="#e2502f" stroke-width="4" fill="none"/><path d="M20 44q12 9 24-2" stroke="#e2502f" stroke-width="3" fill="none"/>`,
};
function svg(cls, inner) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  e.setAttribute("viewBox", "0 0 64 64");
  e.setAttribute("class", cls);
  e.setAttribute("aria-hidden", "true");
  e.innerHTML = inner;  // 위에 적힌 그림만 들어간다
  return e;
}
export const icon = (kind) => svg(kind in GUNS ? "ico gun" : "ico", ICONS[kind]);
export const portrait = (id) => svg("face", face(id));
export const badge = (role) => svg("badge", ROLE[role]);
