// 용궁 보물전의 그림. 보석은 색과 윤곽이 모두 다르고, 보물은 그 보석의 색(--a 밝은 색, --b 짙은 색)으로 물든다.
const svg = (box, body) => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;

// 번짐 색은 한 번만 정의해 두고 모든 그림이 함께 쓴다.
export const defs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="v-gold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff3bd"/><stop offset=".45" stop-color="#eeb73c"/><stop offset="1" stop-color="#9a5f10"/></linearGradient>
<radialGradient id="v-pearl" cx=".36" cy=".3" r=".8"><stop stop-color="#fff"/><stop offset=".45" stop-color="#f3ecee"/><stop offset=".8" stop-color="#b9b7d2"/><stop offset="1" stop-color="#8d95b8"/></radialGradient>
<linearGradient id="v-coral" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#ff9a86"/><stop offset="1" stop-color="#d3202c"/></linearGradient>
<radialGradient id="v-amber" cx=".4" cy=".35" r=".8"><stop stop-color="#fff0a0"/><stop offset=".45" stop-color="#ffb81f"/><stop offset="1" stop-color="#b65a00"/></radialGradient>
<linearGradient id="v-jade" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#a5f5c0"/><stop offset=".5" stop-color="#23b26d"/><stop offset="1" stop-color="#07613c"/></linearGradient>
<radialGradient id="v-orb" cx=".4" cy=".35" r=".75"><stop stop-color="#fff"/><stop offset=".35" stop-color="#8ff3ff"/><stop offset=".8" stop-color="#1e9ad6"/><stop offset="1" stop-color="#0b4f9c"/></radialGradient>
</defs></svg>`;

const GEM = {
  // 옥가락지
  jade: '<path fill="url(#v-jade)" stroke="#053f28" stroke-width="1.4" fill-rule="evenodd" d="M16 2a14 14 0 1 0 0 28 14 14 0 0 0 0-28zm0 8.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z"/><path d="M6.5 13a10 10 0 0 1 7-7" stroke="#e6ffef" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
  // 물방울 호박
  amber: '<path fill="url(#v-amber)" stroke="#7a3b00" stroke-width="1.4" d="M16 1.5c5 7 10.5 11.5 10.5 18a10.5 10.5 0 0 1-21 0C5.5 13 11 8.5 16 1.5z"/><path d="M10 20a6 6 0 0 0 4 6" stroke="#fff7cf" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
  // 조개 위의 진주
  pearl: '<path fill="#8a6f9e" stroke="#3e3354" stroke-width="1.4" d="M2 18c2 8 8 12 14 12s12-4 14-12c-5 3-9 4-14 4S7 21 2 18z"/><circle cx="16" cy="13" r="11" fill="url(#v-pearl)" stroke="#565b7e" stroke-width="1.4"/><ellipse cx="12" cy="8.5" rx="3.4" ry="2.3" fill="#fff"/>',
  // 산호 가지
  coral: '<path fill="none" stroke="#6d0712" stroke-width="7.6" stroke-linecap="round" stroke-linejoin="round" d="M16 28V13M16 21 7 14V7M16 18l9-6V6M16 13V4"/><path fill="none" stroke="url(#v-coral)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M16 28V13.010M16 21 7 14V7M16 18l9-6V6M16.010 13V4"/>',
  // 각진 자수정
  amethyst: '<g stroke="#37105f" stroke-width="1.4" stroke-linejoin="round"><path fill="#b76bf2" d="M16 1 25 9v15l-9 7-9-7V9z"/><path fill="#e7c3ff" d="M16 1 7 9l9 4z"/><path fill="#d49bff" d="M16 1l9 8-9 4z"/><path fill="#a04be6" d="M7 9l9 4v18l-9-7z"/><path fill="#6d1fb4" d="M25 9l-9 4v18l9-7z"/></g>',
  // 불꽃을 두른 여의주
  orb: '<path fill="#ffc93c" stroke="#8a4b00" stroke-width="1.2" d="M16 .5c2 3.5 4 3 6.5 2 0 3 1 4.5 4.5 5-1.5 3 0 4.5 3.5 7-3.5 1.5-3.5 4-2.5 7-3.5 0-4.5 2-5 5-3-1-4.5 0-7 4-2.5-4-4-5-7-4-.5-3-1.5-5-5-5 1-3 1-5.5-2.5-7C5 12 6.5 10.5 5 7.5c3.5-.5 4.5-2 4.5-5C12 3.5 14 4 16 .5z"/><circle cx="16" cy="15.5" r="8.8" fill="url(#v-orb)" stroke="#0a3b73" stroke-width="1.2"/><ellipse cx="13" cy="12" rx="2.6" ry="1.9" fill="#fff"/>',
};
export const gem = (good) => svg("0 0 32 32", GEM[good]);

const G = 'fill="url(#v-gold)" stroke="#5b3608" stroke-width="1.2" stroke-linejoin="round"';
const J = 'fill="var(--a)" stroke="var(--b)" stroke-width="1.4" stroke-linejoin="round"';
const L = 'fill="none" stroke="url(#v-gold)" stroke-linecap="round" stroke-linejoin="round"';
const S = 'fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".85"';
const dot = (x, y, r, a = J) => `<circle cx="${x}" cy="${y}" r="${r}" ${a}/>`;
// 순서는 games/splendor.py의 ITEMS와 같다.
const ITEMS = [
  [ // 가락지, 귀걸이, 비녀, 팔찌, 브로치, 술잔, 머리빗
    `<path ${G} fill-rule="evenodd" d="M32 17a15 14 0 1 0 0 28 15 14 0 0 0 0-28zm0 5.5a10 9 0 1 1 0 18 10 9 0 0 1 0-18z"/><path ${J} d="M24 9h16l5 6-13 11L19 15z"/><path ${S} d="M25 13h8"/>`,
    `${[20, 44].map((x) => `<path ${L} stroke-width="2.5" d="M${x} 16c-6-9 7-11 5-3"/><path ${G} d="M${x - 5} 16h10l-2 6h-6z"/><path ${J} d="M${x} 21c4 6 7 9 7 14a7 7 0 0 1-14 0c0-5 3-8 7-14z"/>`).join("")}`,
    `<path ${L} stroke-width="5" d="M14 42 46 14"/><path ${G} d="M42 9l10 9-6 6-10-9z"/>${dot(50, 11, 7)}${dot(20, 37, 3)}<path ${S} d="M47 9l3-2"/>`,
    `<ellipse cx="32" cy="26" rx="21" ry="14" ${L} stroke-width="5"/>${[[32, 40], [18, 36], [46, 36], [11, 26], [53, 26]].map(([x, y]) => dot(x, y, 5.5)).join("")}`,
    `<path ${G} d="M32 4l6 9 11-2-2 11 9 6-9 6 2 11-11-2-6 7-6-7-11 2 2-11-9-6 9-6-2-11 11 2z"/>${dot(32, 27, 11)}<path ${S} d="M26 24c1-3 3-4 6-4"/>`,
    `<path ${G} d="M16 8h32c0 14-5 21-13 23v8l9 5H20l9-5v-8C21 29 16 22 16 8z"/><path ${J} d="M20 12h24c-1 7-3 11-6 13H26c-3-2-5-6-6-13z"/>`,
    `<path ${J} d="M10 24C12 8 52 8 54 24z"/><path ${G} d="M10 23h44v6H10z"/><path ${L} stroke-width="3" d="M13 30v13M20 30v14M27 30v15M34 30v15M41 30v14M48 30v13"/>${dot(32, 17, 3, G)}`,
  ],
  [ // 노리개, 목걸이, 손거울, 부채, 향로
    `<path ${L} stroke-width="2.5" d="M32 3l.1 8"/><path ${G} d="M22 10h20l-3 5H25z"/><path ${J} d="M32 13l13 9-13 11-13-11z"/><path d="M26 33h12l3 14H23z" fill="var(--b)" stroke="url(#v-gold)" stroke-width="1.5"/><path ${L} stroke-width="1.3" d="M29 35l-1 11M32 35v11M35 35l1 11"/>`,
    `<path ${L} stroke-width="3" d="M10 6c0 22 10 27 22 27S54 28 54 6"/>${[[14, 19], [21, 27], [43, 27], [50, 19]].map(([x, y]) => dot(x, y, 4)).join("")}<path ${G} d="M25 30h14l3 6-10 11-10-11z"/><path ${J} d="M28 33h8l2 3-6 7-6-7z"/>`,
    `<path ${L} stroke-width="6" d="M32 32l.1 13"/><circle cx="32" cy="19" r="16" ${G}/><circle cx="32" cy="19" r="11" ${J}/><path ${S} d="M25 19c0-4 3-7 7-7"/>${dot(32, 46, 3)}`,
    `<path ${J} d="M32 43 6 21C16 3 48 3 58 21z"/><path ${L} stroke-width="1.8" d="M32 43 14 14M32 43 24 9M32 43V8M32 43l8-34M32 43l18-29"/><path ${L} stroke-width="3.5" d="M6 21C16 3 48 3 58 21"/>${dot(32, 43, 4, G)}`,
    `<path ${G} d="M22 15c0-9 20-9 20 0z"/>${dot(32, 6, 3.5)}<path ${J} d="M12 17h40c2 15-7 21-20 21S10 32 12 17z"/><path ${G} d="M10 15h44v5H10zM19 36l-5 10h6l5-8zM45 36l5 10h-6l-5-8z"/>${dot(32, 28, 4.5, G)}`,
  ],
  [ // 보석함, 보검, 왕관
    `<path ${J} d="M9 23C9 7 55 7 55 23z"/><path ${G} d="M7 21h50v6H7zM9 44h46v4H9z"/><path ${J} d="M10 27h44v17H10z"/><path ${G} d="M27 22h10v13H27z"/>${dot(32, 28, 3)}<path ${L} stroke-width="2.5" d="M18 28v15M46 28v15M19 12l-2 9M45 12l2 9"/>`,
    `<path d="M49 3 54 4 53 9 27 34l-5-5z" fill="#eaf4ff" stroke="#50657f" stroke-width="1.4"/><path ${S} d="M49 7 27 29"/><path ${G} d="M15 25l16 16-4 3-15-15z"/><path ${J} d="M18 33l5 5-9 9-5-5z"/>${dot(10, 46, 4.5, G)}${dot(21, 34, 3.5)}`,
    `<path ${G} d="M9 41 5 15l14 11L32 5l13 21 14-11-4 26z"/><path ${J} d="M32 16l6 10-6 9-6-9z"/><path ${G} d="M9 39h46v8H9z"/>${[[5, 13], [32, 5], [59, 13], [18, 43], [32, 43], [46, 43]].map(([x, y]) => dot(x, y, 3.4)).join("")}`,
  ],
];
export const treasure = (tier, item) => svg("0 0 64 50", ITEMS[tier][item]);
