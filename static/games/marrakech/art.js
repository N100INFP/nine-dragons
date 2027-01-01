// 낙타와 양탄자의 그림. 모두 이 게임을 위해 새로 그렸다.
// 색마다 무늬도 달라서 색을 가리기 어려워도 구별된다.
export const RUGS = [
  { name: "석류", base: "#b3273a", dark: "#6f1426", light: "#ffd9a0", mark: "M0-26 26 0 0 26-26 0Z M0-12 12 0 0 12-12 0Z" },
  { name: "쪽빛", base: "#24539c", dark: "#132f63", light: "#cfe6ff", mark: "M-8-26H8V-8H26V8H8V26H-8V8H-26V-8H-8Z M-5-5H5V5H-5Z" },
  { name: "치자", base: "#e79a1f", dark: "#93500c", light: "#fff3c4", mark: "M-26 4 0-24 26 4V20L0-8-26 20Z M-10 26 0 14 10 26Z" },
  { name: "박하", base: "#1f8a6b", dark: "#0d4d3b", light: "#d9ffe6", mark: "M0-26A26 26 0 1 1-.1-26Z M0-13A13 13 0 1 0 .1-13Z" },
];

const svg = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${body}</svg>`)}")`;
const range = (n) => Array.from({ length: n }, (_, i) => i);

export const RUG_IMAGE = RUGS.map(({ base, dark, light, mark }) => svg(200, 100, `
  <defs><linearGradient id="s" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="#000" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity=".16"/></linearGradient></defs>
  <g stroke="${light}" stroke-width="2.4">${range(13).map((i) => `<path d="M2 ${8 + i * 7}H12M188 ${8 + i * 7}H198"/>`).join("")}</g>
  <rect x="9" y="3" width="182" height="94" rx="2" fill="${dark}"/>
  <rect x="12" y="6" width="176" height="88" fill="none" stroke="#f3c95c" stroke-width="2.5"/>
  <g fill="${light}">${range(21).map((i) => `<path d="M${20 + i * 8} 9l3.500 3.500-3.500 3.500-3.500-3.500ZM${20 + i * 8} 84l3.500 3.500-3.500 3.500-3.500-3.500Z"/>`).join("")}${range(8).map((i) => `<path d="M17 ${18 + i * 9}l3.500 3.500-3.500 3.500-3.500-3.500ZM183 ${18 + i * 9}l3.500 3.500-3.500 3.500-3.500-3.500Z"/>`).join("")}</g>
  <rect x="23" y="18" width="154" height="64" fill="${base}" stroke="#f3c95c" stroke-width="1.5"/>
  ${[55, 145].map((x) => `<g transform="translate(${x} 50)"><path d="M-27-28q10 2 10 10q-9 0-10-10ZM27-28q-10 2-10 10q9 0 10-10ZM-27 28q10-2 10-10q-9 0-10 10ZM27 28q-10-2-10-10q9 0 10 10Z" fill="#f3c95c"/><path d="${mark}" fill="${light}" stroke="${dark}" stroke-width="1.5" fill-rule="evenodd"/></g>`).join("")}
  <path d="M100 20 108 35 100 50 92 35ZM100 50 108 65 100 80 92 65Z" fill="#f3c95c" stroke="${dark}" stroke-width="2"/>
  <rect x="9" y="3" width="182" height="94" rx="2" fill="url(#s)"/>`));

// 위에서 내려다본 낙타. 위쪽을 보고 있다.
export const CAMEL = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <g class="legs a"><ellipse cx="35" cy="46" rx="5" ry="9"/><ellipse cx="65" cy="82" rx="5" ry="9"/></g>
  <g class="legs b"><ellipse cx="65" cy="46" rx="5" ry="9"/><ellipse cx="35" cy="82" rx="5" ry="9"/></g>
  <path d="M50 91q6 4 2 9" fill="none" stroke="#7a4a1d" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M43 44 45 18H55L57 44Z" fill="#c98b4a" stroke="#5d3513" stroke-width="3"/>
  <ellipse cx="50" cy="65" rx="17" ry="28" fill="#d69a57" stroke="#5d3513" stroke-width="3"/>
  <ellipse cx="50" cy="51" rx="9" ry="8" fill="#edc084" stroke="#5d3513" stroke-width="2"/>
  <ellipse cx="50" cy="80" rx="9" ry="8" fill="#edc084" stroke="#5d3513" stroke-width="2"/>
  <path d="M29 58H71V73H29Z" class="saddle" stroke="#ffe0a0" stroke-width="2.5"/>
  <path d="M29 65.500H71" stroke="#ffe0a0" stroke-width="2.5" stroke-dasharray="5 4"/>
  <path d="M43 20 38 24M57 20 62 24" stroke="#5d3513" stroke-width="4" stroke-linecap="round"/>
  <path d="M42 18Q42 12 45 9L46 1Q50-3 54 1L55 9Q58 12 58 18 56 25 50 25 44 25 42 18Z" fill="#dba663" stroke="#5d3513" stroke-width="2.6"/>
  <path d="M46 3Q50-1 54 3L54 7H46Z" fill="#a86c33"/>
  <circle cx="45.500" cy="14" r="2" fill="#2b1605"/><circle cx="54.500" cy="14" r="2" fill="#2b1605"/>
</svg>`;

// 시장 바닥: 49칸의 돌바닥과 가장자리를 잇는 샛길. loops는 칸 단위 좌표의 점 목록들.
export function ground(pad, loops) {
  const size = 7 + 2 * pad;
  const tiles = range(49).map((i) => {
    const r = Math.floor(i / 7), c = i % 7, x = c + pad, y = r + pad;
    return `<rect x="${x + 0.025}" y="${y + 0.025}" width=".95" height=".95" rx=".07" fill="${(r + c) % 2 ? "#e6cb9b" : "#efd9b0"}"/>
      <path d="M${x + 0.5} ${y + 0.3}l.2.2-.2.2-.2-.2Z" fill="none" stroke="#c9a567" stroke-width=".025"/>`;
  }).join("");
  const line = (p) => p.map(([x, y], i) => `${i ? "L" : "M"}${(x + pad).toFixed(3)} ${(y + pad).toFixed(3)}`).join("");
  return `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <rect x="${pad - 0.06}" y="${pad - 0.06}" width="7.12" height="7.12" rx=".1" fill="#a8773d"/>
    ${loops.map((p) => `<path d="${line(p)}" fill="none" stroke="#a8773d" stroke-width=".2"/><path d="${line(p)}" fill="none" stroke="#e2b765" stroke-width=".13"/><path d="${line(p)}" fill="none" stroke="#8a5a24" stroke-width=".03" stroke-dasharray=".09 .08"/>`).join("")}
    ${tiles}</svg>`;
}
