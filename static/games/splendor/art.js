// 용궁 보물전의 그림. 한눈에 알아보도록 모두 단색이다. 보석은 색으로, 그다음 윤곽으로 구별한다.
// 색은 style.css의 .jade, .amber 등이 정한다: --c1 바탕, --a 밝은 색, --b 짙은 색, --g 쇠붙이.
const svg = (box, body) => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;

// 크기와 무게를 똑같이 맞춘 도형. 안에 개수가 적히므로 속은 비워 둔다.
const SHAPE = {
  jade: '<rect x="3.5" y="3.5" width="25" height="25" rx="7"/>',  // 둥근 네모
  amber: '<path d="M16 1.5c3 4.5 12.5 9 12.5 17a12.5 11.5 0 0 1-25 0c0-8 9.5-12.5 12.5-17z"/>',  // 물방울
  pearl: '<circle cx="16" cy="16" r="13.5"/>',  // 동그라미
  coral: '<path d="M9.5 3.5h13L30 16l-7.5 12.5h-13L2 16z"/>',  // 육각
  amethyst: '<path d="M16 1 30.5 16 16 31 1.5 16z"/>',  // 마름모
  orb: '<circle cx="16" cy="16" r="12.5"/>',  // 금테 두른 동그라미
};
export const gem = (good) => svg("0 0 32 32", `<g class="t-gem" stroke-linejoin="round">${SHAPE[good]}</g>`);

const G = 'fill="var(--g)" stroke="var(--b)" stroke-opacity=".35" stroke-linejoin="round"';
const J = 'fill="var(--a)" stroke="var(--b)" stroke-opacity=".35" stroke-linejoin="round"';
const L = 'fill="none" stroke="var(--g)" stroke-linecap="round" stroke-linejoin="round"';
const dot = (x, y, r, a = J) => `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`;
// 순서는 games/splendor.py의 ITEMS와 같다.
const ITEMS = [
  [ // 가락지, 귀걸이, 비녀, 팔찌, 브로치, 술잔, 머리빗, 단추
    `<path ${G} fill-rule="evenodd" d="M32 17a15 14 0 1 0 0 28 15 14 0 0 0 0-28zm0 5.5a10 9 0 1 1 0 18 10 9 0 0 1 0-18z"/><path ${J} d="M24 9h16l5 6-13 11L19 15z"/>`,
    `${[20, 44].map((x) => `<path ${L} stroke-width="2.5" d="M${x} 16c-6-9 7-11 5-3"/><path ${G} d="M${x - 5} 16h10l-2 6h-6z"/><path ${J} d="M${x} 21c4 6 7 9 7 14a7 7 0 0 1-14 0c0-5 3-8 7-14z"/>`).join("")}`,
    `<path ${L} stroke-width="5" d="M14 42 46 14"/><path ${G} d="M42 9l10 9-6 6-10-9z"/>${dot(50, 11, 7)}${dot(20, 37, 3)}`,
    `<ellipse cx="32" cy="26" rx="21" ry="14" ${L} stroke-width="5"/>${[[32, 40], [18, 36], [46, 36], [11, 26], [53, 26]].map(([x, y]) => dot(x, y, 5.5)).join("")}`,
    `<path ${G} d="M32 4l6 9 11-2-2 11 9 6-9 6 2 11-11-2-6 7-6-7-11 2 2-11-9-6 9-6-2-11 11 2z"/>${dot(32, 27, 11)}`,
    `<path ${G} d="M16 8h32c0 14-5 21-13 23v8l9 5H20l9-5v-8C21 29 16 22 16 8z"/><path ${J} d="M20 12h24c-1 7-3 11-6 13H26c-3-2-5-6-6-13z"/>`,
    `<path ${J} d="M10 24C12 8 52 8 54 24z"/><path ${G} d="M10 23h44v6H10z"/><path ${L} stroke-width="3" d="M13 30v13M20 30v14M27 30v15M34 30v15M41 30v14M48 30v13"/>${dot(32, 17, 3, G)}`,
    `${dot(32, 25, 19, G)}${dot(32, 25, 14)}${[[27, 20], [37, 20], [27, 30], [37, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="var(--b)"/>`).join("")}`,
  ],
  [ // 노리개, 목걸이, 손거울, 부채, 향로, 화병
    `<path ${L} stroke-width="2.5" d="M32 3l.1 8"/><path ${G} d="M22 10h20l-3 5H25z"/><path ${J} d="M32 13l13 9-13 11-13-11z"/><path d="M26 33h12l3 14H23z" fill="var(--b)" stroke="var(--g)" stroke-width="1.5"/><path ${L} stroke-width="1.3" d="M29 35l-1 11M32 35v11M35 35l1 11"/>`,
    `<path ${L} stroke-width="3" d="M10 6c0 22 10 27 22 27S54 28 54 6"/>${[[14, 19], [21, 27], [43, 27], [50, 19]].map(([x, y]) => dot(x, y, 4)).join("")}<path ${G} d="M25 30h14l3 6-10 11-10-11z"/><path ${J} d="M28 33h8l2 3-6 7-6-7z"/>`,
    `<path ${L} stroke-width="6" d="M32 32l.1 13"/><circle cx="32" cy="19" r="16" ${G}/><circle cx="32" cy="19" r="11" ${J}/>${dot(32, 46, 3)}`,
    `<path ${J} d="M32 43 6 21C16 3 48 3 58 21z"/><path ${L} stroke-width="1.8" d="M32 43 14 14M32 43 24 9M32 43V8M32 43l8-34M32 43l18-29"/><path ${L} stroke-width="3.5" d="M6 21C16 3 48 3 58 21"/>${dot(32, 43, 4, G)}`,
    `<path ${G} d="M22 15c0-9 20-9 20 0z"/>${dot(32, 6, 3.5)}<path ${J} d="M12 17h40c2 15-7 21-20 21S10 32 12 17z"/><path ${G} d="M10 15h44v5H10zM19 36l-5 10h6l5-8zM45 36l5 10h-6l-5-8z"/>${dot(32, 28, 4.5, G)}`,
    `<path ${J} d="M26 8h12c-1 8 11 11 11 22 0 9-7 15-17 15s-17-6-17-15c0-11 12-14 11-22z"/><path ${G} d="M23 4h18v5H23zM23 44h18v4H23z"/><path ${L} stroke-width="3" d="M17 26c8 5 22 5 30 0"/>`,
  ],
  [ // 보석함, 보검, 왕관, 옥좌
    `<path ${J} d="M9 23C9 7 55 7 55 23z"/><path ${G} d="M7 21h50v6H7zM9 44h46v4H9z"/><path ${J} d="M10 27h44v17H10z"/><path ${G} d="M27 22h10v13H27z"/>${dot(32, 28, 3)}<path ${L} stroke-width="2.5" d="M18 28v15M46 28v15M19 12l-2 9M45 12l2 9"/>`,
    `<path d="M49 3 54 4 53 9 27 34l-5-5z" fill="var(--a)" stroke="var(--b)" stroke-opacity=".35"/><path ${G} d="M15 25l16 16-4 3-15-15z"/><path ${J} d="M18 33l5 5-9 9-5-5z"/>${dot(10, 46, 4.5, G)}${dot(21, 34, 3.5)}`,
    `<path ${G} d="M9 41 5 15l14 11L32 5l13 21 14-11-4 26z"/><path ${J} d="M32 16l6 10-6 9-6-9z"/><path ${G} d="M9 39h46v8H9z"/>${[[5, 13], [32, 5], [59, 13], [18, 43], [32, 43], [46, 43]].map(([x, y]) => dot(x, y, 3.4)).join("")}`,
    `<path ${G} d="M17 46V12c0-10 30-10 30 0v34h-6v-6H23v6z"/><path ${J} d="M22 28V14c0-6 20-6 20 0v14z"/><path ${J} d="M14 29h36v8H14z"/>${dot(32, 5, 3.5)}`,
  ],
];
export const treasure = (tier, item) => svg("0 0 64 50", ITEMS[tier][item]);
