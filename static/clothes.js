// 옷 60벌의 그림. 이름과 등급은 wardrobe.py에 있다. 기준점은 avatar.js의 첫머리를 본다.
// 모자는 눈썹 위(y 76까지)만 쓰고, 상의는 y 158~208, 하의는 y 198~232, 안경은 눈 (70,112)와 (130,112)에 맞춘다.
import { E, P, L, both, mix } from "./draw.js";

// 염색: 계열마다 자연스러운 색 세 가지 [이름, 색]
export const DYES = {
  pink: ["핑크", ["벚꽃", "#f6c3c9"], ["복숭아", "#ee9c97"], ["장미", "#cf6f7c"]],
  black: ["블랙", ["잿빛", "#8a8590"], ["먹색", "#5d5864"], ["밤하늘", "#40404f"]],
  green: ["그린", ["새싹", "#bcd78c"], ["쑥", "#8cb07a"], ["솔잎", "#5a8767"]],
  yellow: ["옐로우", ["병아리", "#f8df8c"], ["꿀", "#eeb950"], ["황토", "#cb8d4a"]],
  white: ["화이트", ["눈", "#fbfaf8"], ["크림", "#f4e8d2"], ["모래", "#dccdb6"]],
};
const colorOf = (id) => DYES[id?.slice(0, -1)]?.[+id.at(-1)]?.[1];
const light = (c) => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11;
/** 한 색에서 그늘, 밝은 곳, 짙은 선, 어울리는 흰 장식을 만든다. */
const tone = (m) => ({ m, s: mix(m, "#4a3550", light(m) > 225 ? 0.13 : 0.18), l: mix(m, "#ffffff", 0.4), d: mix(m, "#33263c", 0.5), w: light(m) > 215 ? "#e2737c" : "#fffaf0" });

const BODY = "M75 160c8 9 42 9 50 0 10 7 16 22 18 40v8c-26 9-60 9-86 0v-8c2-18 8-33 18-40z";
const SHORTS = "M60 200c22 7 58 7 80 0l3 19c-11 6-24 7-37 6l-6-8-6 8c-13 1-26 0-37-6z";
const LONG = "M60 200c22 7 58 7 80 0l5 30c-13 5-27 5-39 2l-6-15-6 15c-12 3-26 3-39-2z";
const SKIRT = "M62 198c22 7 54 7 76 0l12 26c-30 9-70 9-100 0z";
const ROBE = "M75 160c8 9 42 9 50 0 12 8 20 34 26 66-32 10-70 10-102 0 6-32 14-58 26-66z";
const NECK = (c, w = 6) => L("M77 161c8 10 38 10 46 0", w, c);

/** 팔의 길을 따라 소매를 입힌다. long이면 손만 남긴다. */
const sleeve = (color, long = true, cuff = null) => (path) => {
  const cut = long ? 70 : 42;
  const [, x, y] = /^M([\d.]+) ([\d.]+)/.exec(path);
  return E(x, y, 11, 11, color) + L(path, 22, color, `pathLength="100" stroke-dasharray="${cut} 300" stroke-linecap="butt"`) + `<g stroke-linecap="butt">${cuff ? L(path, 22.5, cuff, `pathLength="100" stroke-dasharray="0 ${cut - 13} 13 300"`) : ""}</g>`;
};
// 상의 하나: 몸판 + 무늬 + 소매
const top = (c, more = "", s = {}) => ({ top: P(s.body ?? BODY, c.m) + more, sleeve: s.none ? null : sleeve(s.arm ?? c.m, s.long ?? true, s.cuff) });
const bottom = (d, c, more = "") => ({ bottom: P(d, c.m) + more });
const open = (c, inner) => P("M88 164q12 6 24 0l3 46q-15 3-30 0z", inner);  // 앞이 열린 겉옷의 속
const lens = (fill, line, d) => both(P(d, fill, `stroke="${line}" stroke-width="4.5"`));
const ROUND = "M51 112a19 19 0 1 0 38 0 19 19 0 1 0-38 0z";
const CROWN = "M54 72C52 38 72 24 100 24s48 14 46 48z";  // 머리를 덮는 모자의 기본 모양
const star = (x, y, r, fill, more = "") => P(`M${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? r * 0.48 : r; return `${(x + k * Math.cos(a)).toFixed(1)} ${(y + k * Math.sin(a)).toFixed(1)}`; }).join("L")}z`, fill, more);

// 이름: [기본 색, 그리는 법]. 돌려주는 값: hat, hatBack(머리 뒤), face, top, bottom, sleeve, back(몸 뒤), front(몸 앞), aura(빛), css
export const DRAW = {
  /* 일반 */
  cap: ["#e2737c", (c) => ({ hat: P(CROWN, c.m) + L("M100 24v40M76 30q-8 14-8 36M124 30q8 14 8 36", 2.5, c.s) + E(100, 25, 6, 4, c.s) + P("M50 70c28-12 72-12 100 0 10 6 12 12 8 14-36-12-80-12-116 0-4-2-2-8 8-14z", c.s) + E(100, 52, 11, 10, c.w) })],
  beanie: ["#5a8767", (c) => ({ hat: E(100, 18, 13, 12, c.w) + P(CROWN, c.m) + L("M78 32v30M100 26v36M122 32v30", 4, c.s) + P("M48 64q52-14 104 0v14q-52-13-104 0z", c.l) + L("M66 64v10M83 61v10M100 60v10M117 61v10M134 64v10", 3, c.s) })],
  bucket: ["#f4e8d2", (c) => ({ hat: P("M62 62l8-32q30-10 60 0l8 32z", c.m) + P("M62 58q38-10 76 0l16 18q-54-18-108 0z", c.s) + L("M62 58q38-10 76 0", 4, c.d) })],
  headband: ["#ee9c97", (c) => ({ hat: P("M46 64q54-20 108 0l1 14q-55-18-110 0z", c.m) + L("M47 71q53-19 106 0", 3, c.w) })],
  straw: ["#eecb78", (c) => ({ hat: P("M62 62c0-26 14-38 38-38s38 12 38 38z", c.m) + L("M68 46q32-10 64 0M74 34q26-8 52 0", 2.5, c.s) + P("M28 70c20-16 124-16 144 0 6 8-4 12-12 10-36-12-84-12-120 0-8 2-18-2-12-10z", c.m) + P("M62 54q38-10 76 0v9q-38-11-76 0z", "#d9676c") })],
  round_glasses: ["#855230", (c) => ({ face: lens("#ffffff38", c.m, ROUND) + L("M90 110q10-7 20 0M50 110l-10-4M150 110l10-4", 4.5, c.m) })],
  square_glasses: ["#40404f", (c) => ({ face: lens("#ffffff30", c.m, "M49 98q20-5 41 0 1 22-7 27-13 4-26 0-8-7-8-27z") + L("M50 99q20-5 40 0M110 99q20-5 40 0", 7, c.m) + L("M90 104q10-5 20 0M49 102l-9-3M151 102l9-3", 5, c.m) })],
  bandaid: ["#f2b98c", (c) => ({ face: `<g transform="rotate(-18 150 130)">${P("M134 124h32q6 6 0 13h-32q-6-7 0-13z", c.m)}${P("M144 124h12v13h-12z", c.l)}</g>` })],
  star_sticker: ["#f6c445", (c) => ({ face: star(48, 133, 13, c.m) + star(153, 128, 9, "#ee8d9a") })],
  stripe_tee: ["#5b7fb5", (c) => top({ ...c, m: "#fffaf2" }, L("M64 178q36 9 72 0M60 190q40 10 80 0M58 202q42 10 84 0", 5.5, c.m) + NECK(c.m), { long: false, arm: "#fffaf2", cuff: c.m })],
  plain_tee: ["#8cb07a", (c) => top(c, NECK(c.s), { long: false })],
  polo: ["#eeb950", (c) => top(c, P("M78 158l22 16 22-16 6 8-16 14-12-8-12 8-16-14z", c.w) + L("M100 176v16", 3.5, c.s) + E(100, 184, 2, 2, c.w), { long: false, cuff: c.w })],
  sweatshirt: ["#8a8590", (c) => top(c, NECK(c.s, 7) + P("M57 200q43 10 86 0v9q-43 10-86 0z", c.s) + P("M88 182h24v12H88z", c.w), { cuff: c.s })],
  shirt: ["#fbfaf8", (c) => top(c, L("M100 168v42", 3, c.s) + P("M78 157l22 14 22-14 5 9-17 13-10-8-10 8-17-13z", c.l, `stroke="${c.s}" stroke-width="2"`) + E(104, 184, 2, 2, c.d) + E(104, 197, 2, 2, c.d) + P("M114 182h13v13h-13z", c.s), { cuff: c.s })],
  knit: ["#cf6f7c", (c) => top(c, L("M84 172q8 6 0 12t0 12 0 12M100 174q8 6 0 12t0 12 0 12M116 172q8 6 0 12t0 12 0 12", 4, c.l) + NECK(c.s, 9), { cuff: c.s })],
  sleeveless: ["#d97b45", (c) => top(c, L("M78 160q-3 20-16 34M122 160q3 20 16 34", 4, c.w) + NECK(c.w, 4) + L("M88 182h10v8h-9M98 190v10h-10M106 182h10v18h-10z", 4, c.w), { none: true })],
  pajama_top: ["#a9c4e4", (c) => top(c, E(74, 180, 4, 4, c.w) + E(126, 178, 4, 4, c.w) + E(82, 199, 4, 4, c.w) + E(118, 198, 4, 4, c.w) + L("M100 170v40", 3, c.s) + P("M80 159l20 14 20-14 4 8q-8 10-24 8-16 2-24-8z", c.l), { cuff: c.l })],
  jeans: ["#5f7fae", (c) => bottom(LONG, c, L("M66 208q8 8 16 3M134 208q-8 8-16 3M100 206v10", 2.5, c.l) + L("M57 228q18 6 36 2M143 228q-18 6-36 2", 5, c.l))],
  shorts: ["#d97b45", (c) => bottom(SHORTS, c, L("M65 204l-4 17M135 204l4 17", 5, c.w))],
  slacks: ["#dccdb6", (c) => bottom(LONG, c, L("M76 208l-2 22M124 208l2 22", 2.5, c.s))],
  sweatpants: ["#8a8590", (c) => bottom(LONG, c, L("M63 206l-5 22M137 206l5 22", 5, c.w) + L("M96 206l-3 12M104 206l3 12", 3, c.w))],
  skirt: ["#40404f", (c) => bottom(SKIRT, c, L("M74 204l-8 22M91 206l-3 23M109 206l3 23M126 204l8 22", 3, c.l))],
  pajama_bottom: ["#a9c4e4", (c) => bottom(LONG, c, E(76, 212, 4, 4, c.w) + E(72, 226, 4, 4, c.w) + E(124, 212, 4, 4, c.w) + E(128, 226, 4, 4, c.w))],
  backpack: ["#d9676c", (c) => ({ back: P("M52 160h96q16 28 8 62H44q-8-34 8-62z", c.m) + P("M40 190q-8 14-2 28l12-2v-24zM160 190q8 14 2 28l-12-2v-24z", c.s), front: both(L("M78 161q-12 20-8 42", 7, c.s)) })],

  /* 고급 */
  beret: ["#cf6f7c", (c) => ({ hat: P("M50 70C26 50 48 24 94 22c48-2 72 20 54 48-30-12-68-12-98 0z", c.m) + P("M50 70q50-18 98 0l-2 8q-46-14-94 0z", c.s) + L("M94 22l4-12", 5, c.s) + star(70, 48, 9, c.w) })],
  earmuffs: ["#f6c3c9", (c) => ({ hat: L("M36 100C30 20 170 20 164 100", 8, c.d) + both(E(34, 104, 17, 21, c.m) + E(31, 104, 9, 12, c.l)) })],
  headphones: ["#5d5864", (c) => ({ hat: L("M36 100C28 14 172 14 164 100", 11, c.m) + L("M60 44q40-28 80 0", 4, c.l) + both(P("M20 88q0-8 10-8h12v46H30q-10 0-10-8z", c.m) + P("M38 80h10v46H38z", "#f2a25c")) })],
  chef_hat: ["#fbfaf8", (c) => ({ hat: E(70, 32, 24, 20, c.m) + E(130, 32, 24, 20, c.m) + E(100, 20, 28, 22, c.m) + P("M58 36h84l-2 34H60z", c.m) + L("M80 40v22M100 38v24M120 40v22", 3, c.s) + P("M56 60q44-11 88 0v15q-44-12-88 0z", c.s) })],
  party_hat: ["#8cb07a", (c) => ({ hat: P("M64 70L100-10l36 80q-36-10-72 0z", c.m) + P("M77 41l42-9 6 14-54 11zM91 10l14 2 5 12-25 2z", c.w) + star(100, -10, 15, "#f6c445") })],
  sunglasses: ["#40404f", (c) => ({ face: both(P("M48 100q20-5 42 0 0 27-19 27-23 0-23-27z", c.m) + L("M58 104l10 14", 4, c.l)) + L("M88 102h24M48 102l-10-4M152 102l10-4", 6, c.m) })],
  heart_glasses: ["#e2606f", (c) => ({ face: both(P("M70 132c-16-10-24-20-22-30 2-9 16-11 22 0 6-11 20-9 22 0 2 10-6 20-22 30z", mix(c.m, "#ffffff", 0.35), `stroke="${c.m}" stroke-width="5" fill-opacity=".75"`)) + L("M92 106h16M48 104l-9-4M152 104l9-4", 5, c.m) })],
  hoodie: ["#8cb07a", (c) => ({ ...top(c, P("M76 190h48l6 16q-30 6-60 0z", c.s) + P("M70 162c6 20 54 20 60 0l6 6c-8 24-64 24-72 0z", c.s) + L("M90 176v16M110 176v16", 3.5, c.w), { cuff: c.s }), back: P("M60 150q40-22 80 0l8 30H52z", c.s) })],
  bomber: ["#5a8767", (c) => top(c, open(c, "#fffaf2") + L("M88 164v44M112 164v44", 4, "#d9a441") + P("M57 200q16 6 30 7v8q-16-1-30-7zM143 200q-16 6-30 7v8q16-1 30-7z", c.d) + NECK(c.d, 8) + P("M66 180l14 3-1 8-14-3z", "#e88a4a"), { cuff: c.d })],
  varsity: ["#cf6f7c", (c) => top(c, L("M100 168v42", 3, c.d) + P("M57 199q43 10 86 0v10q-43 10-86 0z", c.w) + L("M58 204q42 9 84 0", 3, c.m) + NECK(c.w, 8) + star(120, 184, 9, "#f6c445") + E(94, 180, 2.5, 2.5, c.w) + E(94, 193, 2.5, 2.5, c.w), { arm: "#fff6e6", cuff: c.m })],
  cardigan: ["#eeb950", (c) => top(c, P("M84 162l16 22 16-22q-16 7-32 0z", "#fffaf2") + L("M83 162l17 24v24M117 162l-17 24", 5, c.l) + E(106, 193, 3, 3, c.d) + E(106, 204, 3, 3, c.d) + P("M66 190h16v12H67zM118 190h16l-1 12h-15z", c.s), { cuff: c.l })],
  cargo: ["#8c8a62", (c) => bottom(LONG, c, P("M58 210l16 1v14l-18-1zM142 210l-16 1v14l18-1z", c.s) + L("M58 214l15 1M142 214l-15 1", 3, c.l) + L("M62 203q38 7 76 0", 5, c.d))],
  check_skirt: ["#cf6f7c", (c) => bottom(SKIRT, c, L("M58 210q42 9 84 0M54 220q46 9 92 0", 3.5, c.w) + L("M78 204l-8 22M100 206v23M122 204l8 22", 3.5, c.d))],
  hanbok: ["#ee9c97", (c) => ({ ...top(c, P("M76 158l24 30 26-28-10-3-16 17-16-16z", "#fffdf6") + L("M104 186c12 2 14 14 10 32M103 188c-4 8-8 14-14 20", 6, "#5a8767") + E(104, 187, 5.5, 5, "#5a8767"), { body: "M75 160c8 9 42 9 50 0 10 7 16 20 18 32-26 8-60 8-86 0 2-12 8-25 18-32z", cuff: "#fffdf6" }), bottom: P("M60 188h80l12 38c-32 10-72 10-104 0z", "#5b7fb5") + L("M76 194l-8 32M100 196v36M124 194l8 32", 3, "#4b6a9c") })],
  overalls: ["#5f7fae", (c) => ({ ...top(tone("#fff3d6"), L("M64 180q36 9 72 0", 5, "#eeb950") + P("M76 178h48l6 30H70z", c.m) + L("M78 180l-4-20M122 180l4-20", 7, c.m) + E(79, 181, 4, 4, "#f6c445") + E(121, 181, 4, 4, "#f6c445") + P("M88 186h24v14H88z", c.s), { long: false, arm: "#fff3d6", cuff: "#eeb950" }), ...bottom(LONG, c, L("M57 227q18 6 36 2M143 227q-18 6-36 2", 6, c.l)) })],
  guitar: ["#cb8d4a", (c) => ({ back: `<g transform="rotate(34 100 190)">${P("M95 74h10v90H95z", "#6b4230")}${P("M91 62h18l-3 20H94z", "#4f3226")}${P("M100 156c26 0 28 20 20 28 16 8 14 44-20 44s-36-36-20-44c-8-8-6-28 20-28z", c.m)}</g>`, front: L("M76 162q34 14 62 40", 6, "#4f3226") })],

  /* 희귀: 우리 게임의 세계 */
  sheriff_hat: ["#9a6238", (c) => ({ hat: P("M64 60C60 20 78 8 90 20q10 8 20 0c12-12 30 0 26 40z", c.m) + P("M62 52q38-10 76 0v12H62z", "#4f3226") + P("M18 54c-8 16 24 26 82 26s90-10 82-26c-12 10-30 8-46 6q-36-8-72 0c-16 2-34 4-46-6z", c.m) + P("M18 54c-8 16 24 26 82 26s90-10 82-26c2 18-36 20-82 20s-84-2-82-20z", c.s) + star(100, 56, 13, "#f6c445") + E(100, 56, 4, 4, "#c98b2a") })],
  turban: ["#7d5aa6", (c) => ({ hat: P("M44 72C30 36 62 10 100 10s70 26 56 62c-30-14-82-14-112 0z", c.m) + L("M48 62q34-38 96-38M52 40q36-24 62-26M152 62q-22-28-62-42", 5, c.l) + P("M100 30c12 8 14 18 0 32-14-14-12-24 0-32z", "#3fb6a8") + E(100, 46, 5, 7, "#c9f4ea") + P("M100 30q-10-22 6-40 12 18-2 40z", "#f6c445") })],
  gat: ["#33303c", (c) => ({ hat: P("M72 66l4-60q24-8 48 0l4 60z", c.m) + P("M71 54h58v8H71z", "#8a4038") + E(100, 66, 80, 12, c.m, 'fill-opacity=".93"') + E(100, 64, 62, 7, c.l, 'opacity=".25"') + P("M71 50q29 6 58 0v12q-29 7-58 0z", "#8a4038"), face: L("M38 80q0 60 34 82M162 80q0 60-34 82", 3, "#4a3230", 'stroke-dasharray="1 8"') })],
  monocle: ["#e0a93a", (c) => ({ face: P("M111 112a19 19 0 1 0 38 0 19 19 0 1 0-38 0z", "#ffffff26", `stroke="${c.m}" stroke-width="5.5"`) + L("M122 102l8 6", 4, "#fff") + L("M148 120q14 16 6 46", 3, c.m, 'stroke-dasharray="2 6"') })],
  tajja: ["#2f2b3d", (c) => top(c, open(c, "#d9434e") + L("M88 164v44M112 164v44", 3, "#f6c445") + [[66, 184], [72, 199]].map(([x, y]) => E(x, y, 6, 6, "#e2606f") + E(x, y, 2.5, 2.5, "#ffe08a")).join("") + E(130, 186, 11, 11, "#f8df8c") + P("M122 192q8-8 16 0-4 6-8 6t-8-6z", "#5a8767") + NECK("#d9434e", 7), { cuff: "#d9434e" })],
  explorer: ["#b98d55", (c) => top(tone("#f4e8d2"), P("M75 160c6 6 10 7 14 8l-4 42c-12 0-20-2-28-4v-6c2-18 8-33 18-40zM125 160c-6 6-10 7-14 8l4 42c12 0 20-2 28-4v-6c-2-18-8-33-18-40z", c.m) + P("M64 186h17v14H62zM136 186h-17v14h19z", c.s) + L("M64 191h17M136 191h-17", 3, c.l) + P("M80 158q20 20 40 0l4 8-20 14-4 18-8-4 4-14-20-14z", "#d9676c"), { long: false, arm: "#f4e8d2", cuff: c.s })],
  zookeeper: ["#6f9a5c", (c) => ({ ...top(c, L("M100 168v42", 3, c.d) + P("M78 158l22 14 22-14 5 9-17 12-10-8-10 8-17-12z", c.l) + P("M64 184h17v14H62z", c.s) + E(127, 187, 9, 8, "#fff6e0") + E(127, 189, 4, 3.5, "#855230") + E(122, 184, 1.8, 2.2, "#855230") + E(127, 182, 1.8, 2.2, "#855230") + E(132, 184, 1.8, 2.2, "#855230") + P("M57 200q43 10 86 0v9q-43 10-86 0z", "#7a4d2c") + P("M93 202h14v10H93z", "#f6c445"), { cuff: c.l }), ...bottom(SHORTS, c, ""), front: both(P("M66 216h32v15q-16 5-34 1z", "#e9a33f")) })],
  baduk_master: ["#4d5566", (c) => ({ ...top(c, P("M76 158l24 32 24-32-8-2-16 18-16-18z", "#fffdf6") + L("M60 202q40 10 80 0", 8, "#22212b") + L("M102 204q8 10 4 26", 5, "#22212b") + E(72, 216, 7, 6, "#fffdf6") + E(86, 220, 7, 6, "#22212b") + E(128, 216, 7, 6, "#fffdf6"), { body: ROBE, cuff: "#fffdf6" }), bottom: "", back: P("M50 176C26 184 20 204 26 220l34-4zM150 176c24 8 30 28 24 44l-34-4z", c.s) })],
  rug_cape: ["#b8484e", (c) => ({ back: P("M66 162C34 176 18 210 14 232c56 14 116 14 172 0-4-22-20-56-52-70z", c.m) + P("M22 218q78 20 156 0l3 9q-81 20-162 0z", "#f0c36c") + L("M14 234l-3 8M30 238l-2 8M48 240l-1 8M152 240l1 8M170 238l2 8M186 234l3 8", 4, "#f0c36c") + both(P("M44 190l10 10-10 10-10-10z", "#3fa096") + E(44, 200, 3.5, 3.5, "#fff3d6")), front: L("M74 163q26 14 52 0", 9, "#f0c36c") + E(100, 170, 7, 7, "#3fa096") })],
  turtle_shell: ["#5f9a72", (c) => ({ back: E(100, 192, 64, 46, c.s) + E(100, 190, 56, 39, c.m) + L("M44 190h20M136 190h20M58 166l14 10M142 166l-14 10M56 214l14-8M144 214l-14-8", 5, c.l), front: both(L("M77 161q-12 20-10 44", 7, "#b98d55")) })],

  /* 영웅: 윤곽이 바뀌고 한 곳이 움직인다 */
  smoke_hat: ["#a5544a", (c) => ({ hat: P("M64 66L70 2h60l6 64q-36-9-72 0z", c.m) + L("M68 20h62M67 36h66M66 52h68M86 4v14M112 4v14M78 22v12M100 22v12M122 22v12M88 38v12M112 38v12", 3, c.l) + P("M62-6h76v13H62z", c.s) + P("M50 62q50-14 100 0v15q-50-14-100 0z", "#4f4552"),
    hatBack: `<g class="puff">${E(92, -14, 12, 10, "#e9e6ee")}</g><g class="puff p2">${E(112, -16, 15, 12, "#d9d5e2")}</g>` }), ".puff{animation:pf 2.6s linear infinite}.p2{animation-delay:-1.3s}@keyframes pf{0%{transform:translate(0,14px);opacity:0}30%{opacity:1}100%{transform:translate(12px,-22px);opacity:0}}"],
  crown_antler: ["#9a6d45", (c) => ({ hatBack: both(L("M66 58C46 40 34 24 38-12M46 22C30 18 20 8 18-8M52 36q-6-26 8-42", 8, c.m) + `<g class="bloom">${[[38, -12, "#f2a0ad"], [18, -8, "#fff0b8"], [60, -6, "#f2a0ad"], [34, 16, "#fff"]].map(([x, y, f]) => E(x - 5, y, 6, 6, f) + E(x + 5, y, 6, 6, f) + E(x, y - 5, 6, 6, f) + E(x, y + 5, 6, 6, f) + E(x, y, 3.5, 3.5, "#eeb950")).join("")}</g>`), hat: P("M48 70q52-20 104 0l1 9q-53-17-106 0z", "#6f9a5c") + [60, 80, 100, 120, 140].map((x, i) => E(x, 66 + Math.abs(i - 2) * 1.5, 7.5, 6.5, i % 2 ? "#f2a0ad" : "#fff0b8") + E(x, 66 + Math.abs(i - 2) * 1.5, 2.6, 2.6, "#eeb950")).join("") }), ".bloom{animation:bl 1.8s ease-in-out infinite alternate}@keyframes bl{0%{transform:translateY(1.500px)}100%{transform:translateY(-3px)}}"],
  ember_mask: ["#3a3040", (c) => ({ face: P("M40 96C60 82 84 90 100 98c16-8 40-16 60-2 2 26-16 38-32 36-14-2-20-10-28-10s-14 8-28 10c-16 2-34-10-32-36zM56 112q14-14 30 2-16 14-30-2zM144 112q-14-14-30 2 16 14 30-2z", c.m, 'fill-rule="evenodd"') + `<g class="flick">${both(P("M44 98C28 88 22 68 30 50c4 10 10 12 14 14 0-8 2-14 8-18 0 18 14 24 12 44z", "#ef6a3a") + P("M46 94c-8-8-10-18-8-26 6 6 14 10 16 22z", "#ffc24d"))}</g>` + L("M58 100q12-4 26 4M142 100q-12-4-26 4", 3, "#ef6a3a") }), ".flick{animation:fl .7s ease-in-out infinite alternate;transform-origin:100px 96px}@keyframes fl{0%{transform:scale(1,.94)}100%{transform:scale(1.03,1.06)}}"],
  ember_keeper: ["#4b4658", (c) => ({ ...top(c, P("M78 166q22 10 44 0l6 30-28 12-28-12z", c.l) + P("M100 174c8 8 12 14 8 22-4 5-12 5-16 0-4-8 6-12 8-22z", "#ef6a3a") + P("M100 184c4 4 5 8 3 11-2 3-5 3-7 0-1-4 3-6 4-11z", "#ffd25e") + P("M57 200q43 10 86 0v9q-43 10-86 0z", "#8a4038"), { cuff: "#c98b3c" }), ...bottom(LONG, c, L("M78 212l-3 18M122 212l3 18", 6, c.l)), front: both(P("M78 160C62 154 44 164 42 184q16 2 28-6z", "#c98b3c") + L("M46 180q12 0 22-8", 3, "#ffd98a")),
    back: `<g class="flap">${P("M70 162C40 174 22 206 10 236q14-4 22-2 8 4 18 0t20 0h60q10 4 20 0t18 0 22 2C178 206 160 174 130 162z", "#b8402f")}${P("M10 236q14-4 22-2 8 4 18 0t20 0h60q10 4 20 0t18 0 22 2l-7-16q-83 18-166 0z", "#ef8a3a")}</g>` }), ".flap{animation:ff 1.1s ease-in-out infinite alternate;transform-origin:100px 162px}@keyframes ff{0%{transform:skewX(-4deg)}100%{transform:skewX(5deg) scaleX(1.05)}}"],
  engineer: ["#3f5873", (c) => ({ ...top(c, L("M100 168v42", 3, c.d) + [176, 188, 200].map((y) => E(91, y, 3, 3, "#f0c05a") + E(109, y, 3, 3, "#f0c05a")).join("") + P("M76 158l24 14 24-14 6 9-18 13-12-9-12 9-18-13z", "#8a4038") + P("M57 200q43 10 86 0v9q-43 10-86 0z", "#6b4230") + E(130, 186, 9, 9, "#f0c05a") + E(130, 186, 6, 6, "#fffaf0") + L("M130 186v-4M130 186h3", 2, "#4a3230"), { cuff: "#f0c05a" }), ...bottom(LONG, tone("#57504f"), ""),
    back: P("M44 150h26v70H44zM130 150h26v70h-26z", "#b98245") + L("M44 166h26M44 204h26M130 166h26M130 204h26", 4, "#f0c05a") + P("M40 128h10v26H40zM150 128h10v26h-10z", "#8a5b32") + `<g class="steam">${E(40, 118, 11, 9, "#f0edf4")}${E(160, 118, 11, 9, "#f0edf4")}</g><g class="steam s2">${E(33, 108, 14, 11, "#dfdbe7")}${E(167, 108, 14, 11, "#dfdbe7")}</g>` }), ".steam{animation:st 1.8s linear infinite}.s2{animation-delay:-.9s}@keyframes st{0%{transform:translateY(16px);opacity:0}35%{opacity:1}100%{transform:translateY(-26px);opacity:0}}"],
  butterfly: ["#6fa8dc", (c) => ({ back: `<g class="wing">${both(P("M92 176C60 110 4 104-4 134c-4 26 22 46 52 48-28 4-40 22-28 40 16 16 56 0 72-34z", c.m) + P("M84 172C60 130 22 120 12 138c0 18 22 32 50 34zM80 186c-22 0-44 8-46 22 10 12 36 0 50-16z", c.l) + E(20, 142, 7, 7, "#f2a0ad") + E(36, 156, 5, 5, "#fff0b8") + E(38, 208, 6, 5, "#f2a0ad"))}</g>` }), ".wing{animation:wg .9s ease-in-out infinite alternate;transform-origin:100px 180px}@keyframes wg{0%{transform:scaleX(1)}100%{transform:scaleX(.8) translateY(-2px)}}"],

  /* 전설: 온몸이 한 주제이고 은은히 빛난다 */
  moon_halo: ["#ffe08a", (c) => ({ hatBack: E(100, 46, 84, 74, "#fff3c0", 'class="glow" opacity=".45"') + `<g class="orbit">${L("M100-26a74 74 0 1 0 74 74", 7, c.m) + E(174, 48, 9, 9, "#fff") + E(48, -5, 6, 6, "#cfe0ff")}</g>`, hat: P("M114 4a34 34 0 1 0 22 54 28 28 0 1 1-22-54z", c.m) + star(128, 30, 10, "#fff6d6") + star(70, 62, 7, "#cfe0ff") }), ".orbit{transform-origin:100px 48px;animation:ob 9s linear infinite}@keyframes ob{100%{transform:rotate(360deg)}}.glow{animation:gl 2.2s ease-in-out infinite alternate}@keyframes gl{0%{opacity:.25}100%{opacity:.6}}"],
  dragon_king: ["#2f8fa8", (c) => ({ aura: E(100, 150, 108, 104, "#aef0ee", 'class="glow" opacity=".4"'), ...top(c, P("M76 158l24 34 24-34-8-2-16 20-16-20z", "#fff3d6") + `<g class="wave">${L("M52 212q8-9 16 0t16 0 16 0 16 0 16 0 16 0", 5, "#bff3ee") + L("M56 200q7-8 14 0t14 0 14 0 14 0 14 0 14 0", 4, "#6fcfd2")}</g>` + E(100, 196, 9, 9, "#fff6ef") + E(97, 193, 3, 3, "#ffd0dc") + L("M62 196q38 10 76 0", 0.1, c.m), { body: ROBE, cuff: "#f0c05a" }), bottom: "", front: both(P("M78 159C56 150 36 160 30 178c10-2 14 2 18 6 4-6 10-6 14-2 2-6 8-10 12-12z", "#f0c05a") + E(50, 170, 4, 4, "#fff6ef")),
    back: P("M62 166C22 168-4 196-10 226c14-8 22-4 28 6 8-10 18-10 26 0 8-10 18-10 26 0h60c8-10 18-10 26 0 8-10 18-10 26 0 6-10 14-14 28-6-6-30-32-58-72-60z", "#1f6f8c") + `<g class="wave">${L("M2 220q8-9 16 0t16 0 16 0M150 220q8-9 16 0t16 0 16 0", 5, "#6fcfd2")}</g>` }), ".wave{animation:wv 1.6s ease-in-out infinite alternate}@keyframes wv{0%{transform:translate(-4px,1px)}100%{transform:translate(4px,-2px)}}.glow{animation:gl 2.2s ease-in-out infinite alternate}@keyframes gl{0%{opacity:.2}100%{opacity:.5}}"],
  night_sky: ["#2f3568", (c) => ({ aura: E(100, 150, 108, 104, "#b9b4ff", 'class="glow" opacity=".4"') + `<g class="ring">${[0, 60, 120, 180, 240, 300].map((a) => star(100 + 104 * Math.cos(a * Math.PI / 180), 140 + 104 * Math.sin(a * Math.PI / 180), a % 120 ? 6 : 10, a % 120 ? "#fff" : "#ffe08a", 'class="glow"')).join("")}</g>`, ...top(c, P("M76 158l24 32 24-32-8-2-16 18-16-18z", "#e9e4ff") + L("M58 200q42 11 84 0", 8, "#8f7fd6") + P("M104 202a9 9 0 1 0 6 12 8 8 0 0 1-6-12z", "#ffe08a") + `<g class="twinkle">${star(72, 186, 6, "#ffe08a") + star(128, 182, 5, "#fff") + star(68, 218, 7, "#fff") + star(132, 220, 6, "#ffe08a")}</g>` + E(84, 222, 2, 2, "#fff") + E(118, 214, 2, 2, "#fff"), { body: ROBE, cuff: "#8f7fd6" }), bottom: "",
    back: P("M66 164C26 172 4 204 2 234q98 20 196 0c-2-30-24-62-64-70z", "#232750") + `<g class="twinkle">${star(28, 214, 7, "#ffe08a") + star(172, 210, 7, "#fff") + star(46, 192, 4, "#fff") + star(156, 190, 4, "#ffe08a")}</g>` }), ".ring{transform-origin:100px 140px;animation:ob 16s linear infinite}@keyframes ob{100%{transform:rotate(360deg)}}.twinkle{animation:tw 1.2s ease-in-out infinite alternate}@keyframes tw{0%{opacity:.35}100%{opacity:1}}.glow{animation:gl 2.2s ease-in-out infinite alternate}@keyframes gl{0%{opacity:.25}100%{opacity:.6}}"],
  nine_dragon: ["#f0b23e", (c) => ({ aura: E(100, 130, 112, 120, "#ffe6a0", 'class="glow" opacity=".4"'), back: `<g class="ride">${both(
    [["M88 190C40 200 4 170 10 120c2-20 14-34 20-48", 11, c.m], ["M84 200C30 222-6 196-4 160", 9, "#e2605a"], ["M90 176C56 176 32 150 34 108", 9, "#57a98c"]].map(([d, w, f]) => L(d, w, f) + L(d, w / 3, mix(f, "#ffffff", 0.55), 'stroke-dasharray="1 9"')).join("")
    + [[30, 68, 1, c.m], [-3, 154, 0.8, "#e2605a"], [35, 102, 0.75, "#57a98c"]].map(([x, y, k, f]) => `<g transform="translate(${x} ${y}) scale(${k})">${P("M-12 8C-18-8-8-20 4-18c10 0 18 8 20 14-6 6-12 6-16 8-2 8-14 12-20 4z", f) + L("M-6-16l-8-12M2-18l0-13", 4, "#fff0c0") + E(4, -8, 3, 3.4, "#3a2229")}</g>`).join(""))}</g>` }), ".ride{animation:rd 2s ease-in-out infinite alternate;transform-origin:100px 200px}@keyframes rd{0%{transform:scale(1) translateY(3px)}100%{transform:scale(1.04,1.05) translateY(-4px)}}.glow{animation:gl 2.2s ease-in-out infinite alternate}@keyframes gl{0%{opacity:.2}100%{opacity:.55}}"],
};

// 처음 옷: 흰 난닝구와 무늬 없는 반바지
const UNDERSHIRT = P("M73 160l9 0c3 14 33 14 36 0l9 0c1 12 8 22 14 32l2 16c-26 9-60 9-86 0l2-16c6-10 13-20 14-32z", "#fffefb") + L("M68 196v8M84 199v8M100 200v8M116 199v8M132 196v8", 2.5, "#e2dce2") + L("M81 160c3 15 35 15 38 0", 3.5, "#ddd6de");
const PLAIN = P(SHORTS, "#8ea9cb");

/** 입은 옷({자리: [이름, 염색]})을 겹칠 층으로 나눈다. 모르는 옷은 안 입은 것으로 친다. */
export function wearing(outfit, full = true) {
  const on = { top: UNDERSHIRT, bottom: PLAIN, sleeve: null, css: "", back: "", front: "" };
  for (const slot of ["bottom", "top", "suit", "back", "face", "hat"]) {
    const [item, dye] = outfit[slot] ?? [], made = DRAW[item];
    if (!made) continue;
    const { back = "", front = "", ...rest } = made[1](tone(colorOf(dye) ?? made[0]));
    Object.assign(on, rest);
    on.back = back + on.back;
    on.front += front;
    if (made[2]) on.css += made[2];
  }
  if (!full) on.back = outfit.back && DRAW[outfit.back[0]] ? on.back : "";
  return on;
}
