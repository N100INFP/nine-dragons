// 12지신 아바타. 그림은 모두 여기서 만든다. 코드는 "동물.성별.털색.옷색" (예: "tiger.f.yellow2.green1")이고 avatars.py와 같은 이름을 쓴다.
export const ANIMALS = {
  rat: "쥐", ox: "소", tiger: "호랑이", rabbit: "토끼", dragon: "용", snake: "뱀",
  horse: "말", sheep: "양", monkey: "원숭이", rooster: "닭", dog: "개", pig: "돼지",
};
export const GENDERS = { m: "남자", f: "여자" };
// 계열마다 자연스러운 색 세 가지: [이름, 색]
export const COLORS = {
  pink: ["핑크", ["벚꽃", "#f8cdd0"], ["복숭아", "#efa7a4"], ["장미", "#d0808a"]],
  black: ["블랙", ["잿빛", "#85808a"], ["먹색", "#5a5560"], ["밤하늘", "#413e4a"]],
  green: ["그린", ["새싹", "#bfd693"], ["쑥", "#92b07c"], ["솔잎", "#64886a"]],
  yellow: ["옐로우", ["병아리", "#f8e097"], ["꿀", "#ecbb58"], ["황토", "#cc9250"]],
  white: ["화이트", ["눈", "#fdfbf7"], ["크림", "#f5ead6"], ["모래", "#e2d5c1"]],
};
const colorOf = (id) => COLORS[id.slice(0, -1)][+id.at(-1)][1];

const mix = (a, b, t) => "#" + [1, 3, 5].map((i) =>
  Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
const light = (c) => parseInt(c.slice(1, 3), 16) * 0.3 + parseInt(c.slice(3, 5), 16) * 0.59 + parseInt(c.slice(5, 7), 16) * 0.11;
const ell = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const path = (d, fill = "none", more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
// 왼쪽에 그린 것을 오른쪽에도 비춘다
const both = (s) => `${s}<g transform="matrix(-1 0 0 1 200 0)">${s}</g>`;

/** 털색에서 나머지 색을 만든다. 검은 털에서는 얼굴 선과 머리카락이 오히려 밝아야 보인다. */
function tones(fur, cloth) {
  const dark = light(fur) < 110, pale = light(fur) > 225;
  return {
    fur, cloth, dark,
    line: mix(fur, "#2a161c", dark ? 0.72 : pale ? 0.6 : 0.62),
    shade: mix(fur, dark ? "#1d1a26" : "#a0566a", dark ? 0.35 : 0.2),
    glow: mix(fur, "#ffffff", dark ? 0.16 : 0.45),
    hair: dark ? mix(fur, "#b9b2c8", 0.28) : mix(fur, "#7a4430", pale ? 0.24 : 0.38),
    muzzle: mix(fur, "#fffaf2", dark ? 0.8 : 0.78),
    inner: mix(fur, "#f29aa4", dark ? 0.6 : 0.65),
    seam: mix(cloth, "#2a161c", light(cloth) < 110 ? 0.6 : 0.5),
    clothShade: mix(cloth, "#5b3350", 0.2),
    tint: mix(cloth, "#fffaf0", light(cloth) < 110 ? 0.82 : 0.78),
    ribbon: light(cloth) > 215 ? "#e2717a" : cloth,
  };
}

// 동물마다 다른 곳. back: 몸 뒤(꼬리), ears: 머리 뒤, skin: 얼굴 무늬, nose: 코와 입, top: 머리 위.
const SMILE = (y, c) => path(`M90 ${y}q5 7 10 0q5 7 10 0`, "none", `stroke="${c}" stroke-width="2.800"`);
const INK = "#3a2229";
const DRAW = {
  rat: (c) => ({
    back: path("M128 212c34 6 50-10 42-30-5-12-18-6-13 3", "none", `stroke="${c.line}" stroke-width="10"`) + path("M128 212c34 6 50-10 42-30-5-12-18-6-13 3", "none", `stroke="${c.inner}" stroke-width="5"`),
    ears: both(ell(46, 56, 29, 29, "url(#f)") + ell(47, 58, 18, 18, c.inner, 'stroke="none"')),
    skin: ell(100, 128, 25, 17, c.muzzle, 'stroke="none"'),
    nose: path("M94 137h12v8q-6 3-12 0z", "#fff", `stroke="${INK}" stroke-width="2"`) + path("M100 137v8", "none", `stroke="${INK}" stroke-width="1.500"`) + SMILE(131, INK) + ell(100, 122, 7, 5.5, "#e8808c")
      + both(path("M66 124l-22-5M66 130l-22 3", "none", `stroke="${c.line}" stroke-width="2"`)),
  }),
  ox: (c) => ({
    back: path("M130 208q34 4 36-26", "none", `stroke="${c.line}" stroke-width="9"`) + path("M130 208q34 4 36-26", "none", `stroke="${c.fur}" stroke-width="4"`) + ell(166, 177, 8, 12, c.hair),
    ears: both(path("M52 80Q20 62 14 84q8 22 42 14z", "url(#f)") + path("M46 84q-16-8-24 0 8 10 24 6z", c.inner, 'stroke="none"') + path("M66 62Q40 52 42 22q16 4 20 16 6 10 20 14z", "#f4e6c8") + path("M43 24q5 2 9 6l-8 8z", "#a98a6b", 'stroke="none"')),
    skin: path("M124 50q34 8 35 46-12 18-32 8-14-20-3-54z", c.dark ? c.glow : c.hair, 'stroke="none" opacity=".55"') + ell(100, 130, 36, 20, mix(c.muzzle, "#f3b0a8", 0.45)),
    nose: both(ell(88, 125, 4, 5, "#8d4e54", 'stroke="none"')) + SMILE(136, INK),
  }),
  tiger: (c) => ({
    back: path("M128 212c40 4 46-20 36-46", "none", `stroke="${c.line}" stroke-width="19"`) + path("M128 212c40 4 46-20 36-46", "none", `stroke="${c.fur}" stroke-width="13"`) + path("M128 212c40 4 46-20 36-46", "none", `stroke="${c.stripe}" stroke-width="13" stroke-dasharray="6 11" stroke-linecap="butt"`),
    ears: both(ell(52, 60, 21, 21, "url(#f)") + ell(53, 62, 11, 11, c.muzzle, 'stroke="none"')),
    skin: both(path("M39 96l17 4-17 5zM42 116l15 1-12 7z", c.stripe, 'stroke="none"') + path("M71 84q5-7 13-5", "none", `stroke="${c.muzzle}" stroke-width="7"`) + ell(88, 129, 17, 14, c.muzzle, 'stroke="none"')) + path("M100 66v22M87 71q13 5 26 0M90 80q10 4 20 0", "none", `stroke="${c.stripe}" stroke-width="5"`),
    nose: path("M92 118q8-4 16 0-2 8-8 9-6-1-8-9z", "#d9717c") + SMILE(129, INK) + both(path("M90 133l3 6 3-4z", "#fff", 'stroke="none"')),
  }),
  rabbit: (c, girl) => ({
    back: ell(146, 208, 15, 14, c.glow),
    ears: path("M66 66C48 46 44 4 62 2s28 38 24 58z", "url(#f)") + path("M68 56C58 40 54 14 62 12s18 28 15 44z", c.inner, 'stroke="none"')
      + (girl ? path("M114 60C112 30 122 2 138 3s20 38-6 62z", "url(#f)") + path("M122 56c0-22 8-42 15-43s11 22-7 46z", c.inner, 'stroke="none"')
        : path("M114 60c-2-26 4-40 20-42 24-2 36 20 30 38-10 2-14-10-22-14-4 8-6 16-12 24z", "url(#f)") + path("M136 20c20 0 30 18 27 34-10 0-12-12-21-15z", c.inner)),
    skin: ell(100, 128, 24, 15, c.muzzle, 'stroke="none"'),
    nose: path("M94 134h12v9q-6 3-12 0z", "#fff", `stroke="${INK}" stroke-width="2"`) + path("M100 134v9", "none", `stroke="${INK}" stroke-width="1.500"`) + SMILE(128, INK) + path("M94 119q6-4 12 0-1 6-6 7-5-1-6-7z", "#e8808c"),
  }),
  dragon: (c) => ({
    back: path("M124 214c44 8 56-20 44-44 2 20-18 24-42 18z", "url(#f)") + path("M168 176c-12-10-6-22 2-30 2 8 14 8 12 20-2 8-8 12-14 10z", c.hair) + path("M146 205l8-12 6 9 6-12", "none", `stroke="${c.hair}" stroke-width="4"`),
    ears: both(path("M48 92Q20 84 12 62q14 2 20 8-4-14 0-24 20 10 32 30z", c.hair) + path("M46 86Q30 76 24 68M50 78Q42 66 38 58", "none", `stroke="${c.line}" stroke-width="2"`)
      + path("M72 58C62 44 58 34 60 14q8 0 10 12 6-6 12-4 0 10-6 14 2 8 10 14z", "#f2dca4")),
    skin: both(path("M56 74l7-6 7 6-7 6z", c.glow, 'stroke="none"')) + ell(100, 130, 33, 19, c.muzzle),
    nose: both(path("M85 121q5-5 9 1", "none", `stroke="${INK}" stroke-width="3.500"`) + path("M70 128C50 126 44 142 28 134", "none", `stroke="${c.line}" stroke-width="6"`) + path("M70 128C50 126 44 142 28 134", "none", 'stroke="#f2dca4" stroke-width="2.500"') + path("M84 139l3 6 4-5z", "#fff", 'stroke="none"')) + path("M82 136q18 10 36 0", "none", `stroke="${INK}" stroke-width="2.800"`),
  }),
  snake: (c) => ({
    back: path("M120 214c48 14 64-16 46-36-8-8-18 0-12 8", "none", `stroke="${c.line}" stroke-width="21"`) + path("M120 214c48 14 64-16 46-36-8-8-18 0-12 8", "none", `stroke="${c.fur}" stroke-width="15"`) + path("M120 214c48 14 64-16 46-36", "none", `stroke="${c.stripe}" stroke-width="7" stroke-dasharray="1 13"`),
    ears: "",
    skin: path("M100 54l9 10-9 10-9-10z", c.stripe, 'stroke="none"') + both(path("M76 58l6 7-6 7-6-7zM52 80l5 6-5 6-5-6z", c.stripe, 'stroke="none"')) + path("M62 124q38-14 76 0-6 24-38 25-32-1-38-25z", c.muzzle, 'stroke="none"'),
    nose: path("M100 137v10l-5 6M100 147l5 6", "none", 'stroke="#d84f5f" stroke-width="3.200"') + both(ell(94, 124, 1.8, 2.4, INK, 'stroke="none"')) + path("M80 131q20 11 40 0", "none", `stroke="${INK}" stroke-width="2.800"`),
  }),
  horse: (c) => ({
    back: path("M128 204c20-8 44 0 42 32-8 2-10-4-10-10-4 10-12 10-16 4-4 2-12-4-16-12z", c.hair),
    ears: path("M128 50c34 4 46 40 34 92-8 4-12-2-12-10l-8-50z", c.hair) + both(path("M62 64C48 42 50 24 56 14c16 6 26 20 30 40z", "url(#f)") + path("M66 56C58 42 56 32 58 25c9 5 15 15 18 27z", c.inner, 'stroke="none"')),
    skin: path("M92 62q8-6 16 0l7 54H85z", c.muzzle, 'stroke="none"') + ell(100, 130, 35, 21, c.muzzle),
    nose: both(ell(86, 125, 3.6, 5, "#8d5a58", 'stroke="none"')) + SMILE(137, INK),
    top: path("M84 46c6-12 26-14 38-4-4 2-4 4-4 6 6 2 10 8 10 16-8-4-12-4-16-2 0 8-4 14-12 18-4-8-4-12-4-16-6 2-10 6-14 12-4-12-2-22 2-30z", c.hair),
  }),
  sheep: (c) => {
    const puff = [[100, 42, 22], [68, 48, 20], [132, 48, 20], [44, 70, 18], [156, 70, 18], [38, 100, 17], [162, 100, 17], [48, 128, 16], [152, 128, 16]];
    return {
      back: ell(144, 206, 15, 13, c.glow),
      ears: puff.map(([x, y, r]) => ell(x, y, r, r, "url(#f)")).join(""),
      face: c.dark ? "#eadfd6" : "#fdeee0",
      skin: "",
      nose: path("M93 120q7-4 14 0-2 7-7 8-5-1-7-8z", "#d98a88") + SMILE(129, INK),
      top: [[100, 54, 17], [78, 60, 15], [122, 60, 15], [60, 74, 12], [140, 74, 12]].map(([x, y, r]) => ell(x, y, r, r, c.fur, 'stroke="none"')).join("") + path("M50 82a12 12 0 0 1 14-14 15 15 0 0 1 21-4 17 17 0 0 1 30 0 15 15 0 0 1 21 4 12 12 0 0 1 14 14")
        + both(path("M50 68C22 58 10 82 20 100c8 14 28 12 30-2 0-10-12-14-16-6", "none", `stroke="#7c5a45" stroke-width="18"`) + path("M50 68C22 58 10 82 20 100c8 14 28 12 30-2 0-10-12-14-16-6", "none", 'stroke="#ecd3a4" stroke-width="12"') + path("M30 62l4 9M14 80l10 3M18 102l7-6M38 110l-2-9", "none", 'stroke="#c29a68" stroke-width="2.500"')),
    };
  },
  monkey: (c) => ({
    back: path("M126 212c40 8 56-20 42-40-10-12-28 0-18 12", "none", `stroke="${c.line}" stroke-width="13"`) + path("M126 212c40 8 56-20 42-40-10-12-28 0-18 12", "none", `stroke="${c.fur}" stroke-width="7"`),
    ears: both(ell(34, 98, 22, 23, "url(#f)") + ell(35, 99, 13, 14, c.skin, 'stroke="none"')),
    skin: path("M100 84c-12-16-46-12-46 20 0 12 6 18 10 22 2 16 18 24 36 24s34-8 36-24c4-4 10-10 10-22 0-32-34-36-46-20z", c.skin, 'stroke="none"'),
    nose: both(ell(96, 120, 1.8, 2.4, INK, 'stroke="none"')) + path("M82 129q18 16 36 0", "none", `stroke="${INK}" stroke-width="2.800"`),
  }),
  rooster: (c, girl) => ({
    back: path("M124 212c10-40 26-50 46-46-8 6-10 10-10 14 8-2 14 2 16 8-8 0-14 4-16 10 6 0 10 4 10 10-14 10-30 12-46 4z", c.hair) + path("M134 206c8-20 16-28 28-32M138 208c8-10 14-14 24-16", "none", `stroke="${c.line}" stroke-width="2"`),
    ears: girl ? path("M86 54c-6-16 4-24 12-16 4-10 18-6 16 6 8 0 8 10 2 14z", "#dd5a55")
      : path("M74 58C56 40 66 24 78 32c0-18 18-22 24-8 8-12 26-4 20 12 12-2 14 14 2 24z", "#dd5a55"),
    skin: both(ell(74, 108, 21, 23, c.muzzle, 'stroke="none"')),
    nose: path("M92 136q-4 18 8 18t8-18z", "#dd5a55") + path("M84 124q16-16 32 0-4 14-16 16-12-2-16-16z", "#f3ac3f", 'stroke="#8a5118"') + path("M86 125q14 7 28 0", "none", 'stroke="#8a5118" stroke-width="2.500"'),
  }),
  dog: (c) => ({
    back: path("M126 210c30 6 52-14 40-36-8-12-26-4-20 8 2 10-6 14-20 10z", "url(#f)"),
    ears: "",
    skin: ell(125, 103, 21, 24, c.dark ? c.glow : c.hair, 'stroke="none" opacity=".6"') + both(ell(89, 129, 17, 14, c.muzzle, 'stroke="none"')),
    nose: path("M94 133q6 4 12 0v8q-6 8-12 0z", "#ee8590", `stroke="${INK}" stroke-width="2.200"`) + SMILE(128, INK) + ell(100, 119, 8.5, 6.5, INK, 'stroke="none"') + ell(97, 117, 2.6, 1.7, "#fff", 'stroke="none"'),
    top: both(path("M66 54C40 44 20 66 20 94c0 20 18 26 26 12 8-12 8-26 24-40z", c.dark ? c.shade : c.hair)),
  }),
  pig: (c) => ({
    back: path("M132 206c20 6 24-16 12-16s-4 20 14 14 12-18 6-22", "none", `stroke="${c.line}" stroke-width="10"`) + path("M132 206c20 6 24-16 12-16s-4 20 14 14 12-18 6-22", "none", `stroke="${c.fur}" stroke-width="5"`),
    ears: both(path("M80 54C60 34 42 32 32 40c-2 18 2 34 16 48z", "url(#f)") + path("M68 58C56 48 46 46 41 50c0 10 2 18 8 26z", c.inner, 'stroke="none"')),
    skin: "",
    nose: ell(100, 125, 20, 14, mix(c.inner, c.muzzle, 0.25)) + both(ell(92.500, 125, 3.400, 5.200, "#a34c5b", 'stroke="none"')) + path("M88 142q12 8 24 0", "none", `stroke="${c.face_line}" stroke-width="2.800"`),
  }),
};

function eye(girl, c) {
  const brow = c.dark ? mix(c.fur, "#ffffff", 0.55) : c.line;
  return `<g class="eye">${ell(75, 106, 11.5, 14, "#fff", `stroke="${INK}" stroke-width="1.500"`)}${ell(76, 107, 9.3, 12.2, INK, 'stroke="none"')}`
    + path("M68.500 110q7.500 12 15 0-1 9-7.500 9t-7.500-9z", girl ? "#b0606c" : "#6d6fa8", 'stroke="none"')
    + `${ell(73, 101.500, 3.600, 4.300, "#fff", 'stroke="none"')}${ell(79.500, 112, 2, 2.200, "#fff", 'stroke="none"')}`
    + path(girl ? "M62 101q4-10 14-10 7 0 11 5M63 99l-7-4M65.500 95l-5-6" : "M64 97q4-6 12-6 6 0 10 4", "none", `stroke="${INK}" stroke-width="3.400"`) + "</g>"
    + path(girl ? "M68 82q6-4 12-2" : "M64 82q8-6 18 0", "none", `stroke="${brow}" stroke-width="${girl ? 2.500 : 4.500}"`);
}

function body(c, girl, snake) {
  const hand = both(ell(51, 189, 9.5, 9.5, "url(#f)"));
  const feet = snake ? path("M72 190h56l8 34H64z", "url(#f)") + path("M72 207q28 9 56 0", "none") + ell(100, 226, 38, 13, "url(#f)") + path("M68 226q32 12 64 0", "none", `stroke="${c.stripe}" stroke-width="4" stroke-dasharray="1 11"`)
    : both(ell(84, 230, 15, 9, "url(#f)"));
  const trousers = snake ? "" : path("M70 190h60l6 34q-16 8-32 2l-4-12-4 12q-16 6-32-2z", c.tint) + path("M100 200v14");
  // 저고리: 동정과 고름
  const collar = (ribbon) => path("M80 148l20 24 20-24-8-4-12 14-12-14z", "#fffdf6") + path("M100 172c10 2 12 12 8 30M100 172c-2 8-8 14-14 18", "none", `stroke="${c.seam}" stroke-width="9"`) + path("M100 172c10 2 12 12 8 30M100 172c-2 8-8 14-14 18", "none", `stroke="${ribbon}" stroke-width="4.500"`) + ell(100, 173, 5.5, 5, ribbon);
  const sleeves = (fill, cuff) => both(path("M74 150C54 154 44 168 40 184q10 8 22 5 6-14 14-20z", fill) + path("M40 184q10 8 22 5l2-7q-12 2-21-6z", cuff));
  if (girl) {
    return feet + path("M72 176C58 190 50 208 46 224q54 14 108 0c-4-16-12-34-26-48z", c.cloth) + path("M76 190q-8 16-12 36M100 192v37M124 190q8 16 12 36", "none", `stroke="${c.seam}" stroke-width="2" opacity=".55"`)
      + path("M47 217q53 14 106 0", "none", `stroke="${c.tint}" stroke-width="4"`) + hand + path("M74 148q26-8 52 0l6 32q-32 8-64 0z", c.tint) + sleeves(c.tint, c.cloth) + collar(c.ribbon);
  }
  return feet + trousers + hand + path("M72 148q28-8 56 0l8 50q-36 10-72 0z", c.cloth) + sleeves(c.cloth, c.tint) + path("M65 190q35 10 70 0", "none", `stroke="${c.seam}" stroke-width="9"`) + path("M65 190q35 10 70 0", "none", `stroke="${c.tint}" stroke-width="5"`) + collar(c.tint);
}

const BOW = (c, x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn})">${path("M0 0C-8-16-26-14-24 0s16 12 24 0z", c.ribbon)}${path("M0 0C8-16 26-14 24 0S8 12 0 0z", c.ribbon)}${ell(0, 0, 6, 6.5, mix(c.ribbon, "#ffffff", 0.3))}</g>`;
// 리본이 귀나 뿔과 겹치지 않는 자리
const BOW_AT = { rabbit: [128, 58, 18], ox: [134, 54, 22], dragon: [136, 56, 24], sheep: [122, 50, 14], rooster: [136, 58, 26], horse: [140, 58, 28] };

function picture(code, full) {
  const [animal, gender, fur, cloth] = code.split("."), girl = gender === "f", c = tones(colorOf(fur), colorOf(cloth));
  c.stripe = c.dark ? mix(c.fur, "#d8d0dd", 0.5) : mix(c.fur, "#4a2c2a", light(c.fur) > 225 ? 0.55 : 0.68);
  c.skin = mix(c.muzzle, "#f6cdb0", 0.55);
  c.face_line = c.dark ? "#f0e6ea" : INK;
  const d = DRAW[animal](c, girl), plain = !["sheep", "horse", "rooster"].includes(animal);
  // 머리카락: 남자는 삐죽한 앞머리, 여자는 땋은 머리
  const braids = girl ? both(path("M44 122c-16 4-22 18-14 28-6 8-2 20 8 24 8-2 12-14 6-22 8-8 10-18 6-28z", c.hair) + path("M29 151q8 4 16 0", "none") + ell(37, 167, 7.5, 5, c.ribbon)) : "";
  const tuft = !plain ? "" : girl ? path("M72 56c12-12 44-12 56 0-10 2-16 8-18 14-4-6-8-8-12-8-6 0-14 4-18 12-4-6-6-12-8-18z", c.hair)
    : path("M78 56c-2-10 2-18 8-22 0 4 2 6 4 8 2-8 8-14 16-14-2 6 0 10 2 12 4-4 8-4 12-2-4 6-2 12 0 18-8 0-10 6-12 12-4-4-6-6-8-6s-6 2-10 8c-2-8-6-12-12-14z", c.hair);
  const face = d.face ?? "url(#f)";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${full ? "0 -6 200 252" : "8 -4 184 184"}"><defs><radialGradient id="f" cx=".38" cy=".28" r=".85"><stop offset="0" stop-color="${c.glow}"/><stop offset=".45" stop-color="${c.fur}"/><stop offset="1" stop-color="${c.shade}"/></radialGradient></defs>`
    + (full ? `<style>.eye{transform-origin:100px 108px;animation:b 4.200s infinite}@keyframes b{0%,94%,100%{transform:none}97%{transform:scaleY(.08)}}@media(prefers-reduced-motion:reduce){.eye{animation:none}}</style>${ell(100, 236, 56, 7, "#0003")}` : "")
    + `<g stroke="${c.line}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${d.back}${braids}${body(c, girl, animal === "snake")}${d.ears}`
    + path("M100 48c38 0 62 22 62 54 0 34-28 50-62 50s-62-16-62-50c0-32 24-54 62-54z", face) + d.skin
    + both(ell(58, 125, 9, 5.5, "#f27f8c", `stroke="none" opacity="${c.dark ? 0.55 : 0.5}"`)) + both(eye(girl, c)) + d.nose + tuft + (d.top ?? "")
    + (girl ? BOW(c, ...(BOW_AT[animal] ?? [134, 54, 24])) : "") + "</g></svg>";
}

const made = new Map();
export function avatarUrl(code, full = false) {
  const key = code + full;
  if (!made.has(key)) made.set(key, `data:image/svg+xml,${encodeURIComponent(picture(code, full))}`);
  return made.get(key);
}
export function describe(code) {
  const [animal, gender] = code.split(".");
  return `${GENDERS[gender]} ${ANIMALS[animal]}`;
}
/** 동그란 얼굴. p는 방의 players 가운데 하나. 이름 옆에 붙이는 꾸밈이라 화면 낭독기는 읽지 않는다. */
export function face(p, cls = "") {
  const img = document.createElement("img");
  img.className = `avatar ${cls}`;
  img.alt = "";
  img.draggable = false;
  if (p?.avatar) img.src = avatarUrl(p.avatar);
  else img.hidden = true;  // 튜토리얼의 가짜 상대에게는 얼굴이 없다
  return img;
}
/** 머리부터 발까지. */
export function figure(code, cls = "") {
  const img = document.createElement("img");
  img.className = `figure ${cls}`;
  img.alt = describe(code);
  img.draggable = false;
  img.src = avatarUrl(code, true);
  return img;
}
