// 12지신 아바타의 그림. 모두 여기와 clothes.js에서 코드로 그린다. 코드와 이름은 avatars.py와 같다:
// "동물.성별.털색.성격.머리모양" 뒤에 입은 옷이 붙는다. 예: "tiger.f.red.fiery.2.hat=cap:pink1.suit=hanbok"
//
// 기준점은 열두 동물이 함께 쓴다: 눈 (70,112)와 (130,112), 모자 테 y=70, 목 y=160, 어깨 (68,176), 허리 y=204, 발 y=228.
// 머리가 낮거나 좁은 동물은 hat에 [세로로 옮김, 가로 배율]을 적어 모자를 맞춘다.
import { E, P, L, both, mix, halo } from "./draw.js";
import { wearing } from "./clothes.js";

export const ANIMALS = {
  rat: "쥐", ox: "소", tiger: "호랑이", rabbit: "토끼", dragon: "용", snake: "뱀",
  horse: "말", sheep: "양", monkey: "원숭이", rooster: "닭", dog: "개", pig: "돼지",
};
export const GENDERS = { m: "남자", f: "여자" };
export const HAIRS = { m: ["새싹", "옆으로 넘김", "삐죽", "가르마"], f: ["단발", "양 갈래", "올림머리", "긴 머리"] };
export const MOODS = { easy: "느긋이", fiery: "열혈이", prickly: "까칠이", prim: "새침이", kind: "다정이", perky: "발랄이", showy: "허세왕", shy: "수줍이" };
// 털색: [이름, 털, 그늘, 무늬와 머리카락, 주둥이]
export const FURS = {
  red: ["적색", "#ec9078", "#d67460", "#8a4038", "#fff0e2"],
  green: ["초록", "#9ccb9b", "#7db184", "#4a7356", "#f1f6dc"],
  black: ["검정", "#67616f", "#504b59", "#35313d", "#ece4e4"],
  yellow: ["노랑", "#f8c968", "#e7a947", "#855230", "#fff6e0"],
  white: ["흰색", "#fbf4ec", "#e7dad0", "#a78a7c", "#ffffff"],
};
const INK = "#4a3230", PINK = "#ef8b8b";

// 동물마다 다른 곳. tail: 몸 뒤, back: 머리 뒤(귀와 뿔), head: 머리 윤곽, mark: 얼굴 무늬, nose: 코와 주둥이, m: 입의 [x, y, 크기]
const ANIMAL = {
  rat: (c) => ({
    tail: L("M132 216c34 8 46-10 38-26-6-10-18-4-12 4", 6, mix(c.f, PINK, 0.5)),
    back: both(E(40, 62, 31, 31, c.f) + E(41, 64, 20, 20, mix(c.f, PINK, 0.55))),
    head: "M100 54c34 0 54 20 54 50 0 26-20 42-34 54-10 9-30 9-40 0-14-12-34-28-34-54 0-30 20-50 54-50z",
    nose: E(100, 142, 20, 15, c.w) + E(100, 130, 7.5, 6, "#e0717c") + both(L("M76 136l-24-4M76 142l-22 5", 2.4, c.d)), m: [100, 145, 0.75], cheek: 62,
  }),
  ox: (c) => ({
    tail: L("M132 212q34 6 38-24", 6, c.f) + E(171, 182, 8, 13, c.d),
    back: both(P("M50 86C26 72 8 78 6 92c10 16 32 18 50 8z", c.f) + P("M46 90c-12-6-22-4-28 2 8 8 18 8 28 4z", mix(c.f, PINK, 0.5)) + P("M62 70C38 66 26 46 34 22c4-6 10-4 11 2 2 16 12 24 31 30z", "#f3e3bd") + P("M34 22c4-6 10-4 11 2l1 8-13 3q-1-7 1-13z", "#b2946b")),
    head: "M100 50c36 0 54 16 54 42 0 12-2 18 2 32 4 20-18 38-56 38s-60-18-56-38c4-14 2-20 2-32 0-26 18-42 54-42z",
    mark: P("M118 51c26 5 38 20 36 48-2 14-16 30-32 22-16-12-16-50-4-70z", c.s), nose: E(100, 142, 45, 22, mix(c.w, "#f3b6ab", 0.45)) + both(E(84, 134, 4.5, 5.5, "#a8625f")), m: [100, 149, 0.8],
  }),
  tiger: (c) => ({
    tail: L("M134 214c26 4 36-14 28-36", 15, c.f) + L("M151 212l7 9M161 200l12 3M162 185l11-3", 5, c.d),
    back: both(E(48, 62, 21, 21, c.f) + E(50, 65, 11, 11, c.w)),
    head: "M100 50c44 0 72 20 75 56 2 10 8 14 6 20-4 6-10 4-12 8-10 22-38 30-69 30s-59-8-69-30c-2-4-8-2-12-8-2-6 4-10 6-20 3-36 31-56 75-56z",
    mark: P("M90 51q10 5 20 0l-4 21q-6 5-12 0zM67 57l13 16q-6 4-11 1zM133 57l-13 16q6 4 11 1z", c.d) + both(P("M26 100l17 6-16 6zM27 123l15 0-11 9z", c.d)),
    nose: E(100, 138, 29, 19, c.w) + P("M92 126q8-4 16 0-2 7-8 7t-8-7z", INK), m: [100, 143, 0.9],
  }),
  rabbit: (c) => ({
    tail: E(146, 208, 15, 14, c.w),
    back: P("M76 78C54 54 50 0 70-4s30 42 28 78z", c.f) + P("M77 66C66 46 62 14 71 10s16 28 15 50z", mix(c.f, PINK, 0.6)) + P("M108 76c0-36 12-80 32-76s8 58-14 80z", c.f) + P("M116 64c2-24 12-50 20-48s4 36-8 52z", mix(c.f, PINK, 0.6)),
    head: "M100 58c36 0 60 22 60 54s-26 50-60 50-60-18-60-50 24-54 60-54z",
    nose: E(100, 138, 20, 13, c.w) + P("M93 127q7-4 14 0-1 7-7 7t-7-7z", "#e88c93"), m: [100, 140, 0.75],
  }),
  dragon: (c) => ({
    tail: L("M130 216c36 8 48-14 38-38", 17, c.f) + P("M168 184c-14-6-12-20-2-30 0 8 12 12 12 22 0 6-4 10-10 8z", "#f0b865") + both(""),
    back: both(P("M66 64C50 50 46 26 56 8c6 2 8 8 8 16 6-6 12-7 17-4-2 8-8 10-10 14 2 8 8 14 14 18z", "#f0cf8c") + P("M44 100C22 96 8 80 10 60c12 2 18 8 22 14 0-8 2-16 10-20 8 10 14 22 14 38z", "#f0b865")),
    head: "M100 50c32 0 50 18 51 44 2 14 21 20 21 42 0 20-32 30-72 30s-72-10-72-30c0-22 19-28 21-42 1-26 19-44 51-44z",
    nose: P("M100 122c30 0 56 4 60 17-4 16-32 23-60 23s-56-7-60-23c4-13 30-17 60-17z", c.w) + both(E(88, 131, 3, 3.6, INK)), m: [100, 145, 0.85],
  }),
  snake: (c) => ({
    legs: E(100, 226, 42, 13, c.s) + E(100, 221, 34, 10, c.f), hat: [12, 1.08], eyes: 4,
    tail: L("M122 222c48 14 64-18 44-38-10-8-20 2-12 10", 17, c.f) + L("M136 226q32 0 38-24", 5, c.s),
    back: "",
    head: "M100 66c42 0 54 14 66 34 10 16 22 20 22 34 0 20-40 28-88 28s-88-8-88-28c0-14 12-18 22-34 12-20 24-34 66-34z",
    mark: P("M100 68l10 9-10 9-10-9z", c.d) + both(P("M72 73l9 6-8 8-8-8zM28 122l8 7-8 7-8-7z", c.d)),
    nose: P("M30 142q70-20 140 0c-6 14-36 20-70 20s-64-6-70-20z", c.w) + both(E(94, 130, 2.6, 3, INK)) + L("M132 150q10 4 14 14M141 155l10 4", 3.4, "#dd5563"), m: [100, 145, 0.8],
  }),
  horse: (c) => ({
    tail: P("M128 204c22-8 48 2 46 34-8 2-12-4-12-10-4 10-14 10-18 4-4 0-12-4-16-12z", c.d),
    back: both(P("M66 72C48 46 48 20 56 8c18 8 30 24 32 48z", c.f) + P("M69 62C58 46 56 30 59 22c10 6 17 18 19 34z", mix(c.f, PINK, 0.55))) + P("M128 50c34 8 48 50 30 104-10 2-14-4-14-12l-8-50z", c.d),
    head: "M100 48c32 0 50 18 50 46 0 16-10 26-10 44 2 24-14 36-40 36s-42-12-40-36c0-18-10-28-10-44 0-28 18-46 50-46z",
    mark: P("M93 78q7-6 14 0l6 50H87z", c.w), nose: P("M100 126c26 0 40 8 40 24 0 16-16 24-40 24s-40-8-40-24c0-16 14-24 40-24z", c.w) + both(E(83, 138, 4.5, 6, mix(c.d, PINK, 0.4))), m: [100, 153, 0.85],
    top: P("M92 44c12-10 32-8 40 6-10 0-14 4-16 10 2 8-2 16-10 22 0-8-4-14-10-18-6-4-8-12-4-20z", c.d), hat: [0, 0.98], cheek: 64,
  }),
  sheep: (c) => ({
    tail: E(146, 208, 16, 14, c.w),
    back: both(P("M46 104C24 96 8 104 8 118c10 12 30 10 44-2z", mix(c.f, "#f2c9b4", 0.4))) + [[100, 46, 25], [68, 52, 23], [132, 52, 23], [44, 74, 21], [156, 74, 21], [38, 102, 18], [162, 102, 18], [46, 128, 16], [154, 128, 16]].map(([x, y, r]) => E(x, y, r, r, c.f)).join(""),
    head: "M100 66c34 0 52 18 52 46 0 34-24 50-52 50s-52-16-52-50c0-28 18-46 52-46z", face: c.black ? "#e6d8cf" : "#fbe6d3",
    nose: P("M92 129q8-4 16 0-2 7-8 8t-8-8z", "#d98a88"), m: [100, 143, 0.8], hat: [-4, 1.12],
    top: [[100, 62, 19], [76, 67, 16], [124, 67, 16], [56, 80, 12], [144, 80, 12]].map(([x, y, r]) => E(x, y, r, r, c.f)).join(""),
    horn: both(L("M44 84C16 74 6 104 22 114c12 6 22-4 16-13", 13, "#dcb980") + L("M27 78l5 10M12 92l11 4M17 112l7-8", 2.6, "#b48c57")),
  }),
  monkey: (c) => ({
    tail: L("M130 214c42 8 56-22 40-42-12-10-28 2-16 14", 9, c.f),
    back: both(E(30, 102, 25, 26, c.f) + E(32, 103, 15, 16, c.skin)),
    head: "M100 48c38 0 58 24 58 58 0 36-24 58-58 58s-58-22-58-58c0-34 20-58 58-58z",
    mark: P("M100 86c-14-17-48-12-48 20 0 12 6 18 8 24 4 18 20 28 40 28s36-10 40-28c2-6 8-12 8-24 0-32-34-37-48-20z", c.skin),
    nose: both(E(95, 130, 2.4, 3, INK)), m: [100, 142, 1], pale: true,
  }),
  rooster: (c) => ({
    tail: P("M122 214c8-42 26-56 52-52-10 6-12 12-12 16 10-2 16 2 18 10-10 0-16 4-18 12 8 0 12 4 12 10-14 12-34 14-52 4z", c.d),
    back: "", comb: P("M70 62C54 42 64 22 78 30c-2-20 20-26 26-10 8-14 30-8 24 10 14-4 16 16 4 30z", "#e0635c"),
    head: "M100 46c30 0 46 20 50 50 4 26 14 30 14 44 0 18-30 26-64 26s-64-8-64-26c0-14 10-18 14-44 4-30 20-50 50-50z",
    mark: both(E(68, 114, 23, 25, c.w)), nose: P("M88 146q-4 26 12 26t12-26z", "#e0635c"), beak: true, m: [100, 136, 1], pale: true, cheek: 52,
  }),
  dog: (c) => ({
    tail: P("M126 212c32 6 56-16 42-40-10-12-28-4-20 10 2 10-8 14-22 10z", c.f), back: "",
    head: "M100 50c38 0 56 20 57 50 0 8 3 14 3 26 0 26-26 38-60 38s-60-12-60-38c0-12 3-18 3-26 1-30 19-50 57-50z",
    mark: E(130, 110, 25, 29, c.s), nose: E(100, 142, 31, 20, c.w) + P("M89 127q11-5 22 0-2 10-11 10t-11-10z", INK) + E(96, 128, 3, 1.8, "#fff"), m: [100, 145, 0.85],
    top: both(P("M62 58C36 44 12 66 12 104c0 26 20 34 30 18 8-14 6-34 24-46z", c.black ? c.d : mix(c.f, c.d, 0.55))),
  }),
  pig: (c) => ({
    tail: L("M134 212c22 6 26-16 13-16s-4 20 14 14 12-18 6-24", 6, c.f),
    back: both(P("M82 62C62 36 36 28 24 38c-4 22 4 44 22 58z", c.f) + P("M70 66C56 50 42 44 35 48c0 14 4 26 14 34z", mix(c.f, PINK, 0.55))), hat: [3, 1.05],
    head: "M100 56c48 0 78 22 78 56 0 36-34 54-78 54s-78-18-78-54c0-34 30-56 78-56z",
    nose: E(100, 133, 25, 17, mix(c.f, PINK, c.white ? 0.45 : 0.4)) + both(E(91, 133, 4, 6.5, mix(c.d, PINK, 0.35))), m: [100, 155, 0.7],
  }),
};

// ── 성격 ── 팔은 어깨에서 시작하는 선이다. 오른팔도 왼쪽처럼 적고 비춘다.
const ARM = {
  down: "M68 177c-10 8-15 19-14 32", limp: "M69 180c-6 10-8 22-6 34", hip: "M68 177c-24 2-28 20-2 29", out: "M68 177c-12 2-24 8-32 18", clasp: "M68 178c-16 10-8 24 26 20",
  cross: "M68 178c-16 10-4 24 42 15", up: "M68 177c-16-4-26-16-28-36", high: "M68 177c-26-8-40-34-38-62", fist: "M68 177c-18 4-30-6-30-25", chin: "M68 178c-22 4-22-16 8-24", face: "M68 178c-34-6-26-44 2-58", hair: "M68 177c-36-2-50-34-34-62", belly: "M68 177c-22 6-22 24 12 22", sit: "M68 180c-16 10-24 20-24 36",
};
// [눈, 눈썹, 입, 왼팔, 오른팔, 더 그릴 것, 움직임]. 모두에게 공개된 일(차례, 승패)에만 바뀐다.
const LOOK = {
  easy: { calm: ["half", "", "smile", "limp", "limp"], turn: ["dot", "high", "o", "high", "high", "", "sway"], win: ["closed", "", "yawn", "limp", "fist", "thumb", "sway"], lose: ["closed", "", "small", "limp", "limp", "zzz", "sink"] },
  fiery: { calm: ["dot", "angry", "shout", "down", "fist", "fists"], turn: ["dot", "angry", "teeth", "fist", "fist", "fists fire", "shake"], win: ["squeeze", "angry", "roar", "high", "high", "fists", "jump"], lose: ["dot", "angry", "teeth", "down", "fist", "fists tears", "shake"] },
  prickly: { calm: ["low", "flat", "pout", "cross", "cross"], turn: ["low", "oneup", "pout", "cross", "cross", "", "sway"], win: ["away", "flat", "smirk", "cross", "cross", "", "sway"], lose: ["low", "flat", "pout", "cross", "cross", "puff", "shake"] },
  prim: { calm: ["side", "", "cat", "hip", "down", "lift"], turn: ["side", "high", "cat", "hip", "hair", "lift", "sway"], win: ["proud", "high", "cat", "hip", "chin", "lift spark", "sway"], lose: ["away", "", "small", "hip", "down", "lift note", "sway"] },
  kind: { calm: ["happy", "", "smile", "clasp", "clasp", "rosy"], turn: ["happy", "", "open", "down", "up", "rosy", "sway"], win: ["happy", "", "open", "up", "up", "rosy spark", "jump"], lose: ["happy", "sad", "smile", "clasp", "clasp", "rosy", "sink"] },
  perky: { calm: ["big", "", "open", "out", "out"], turn: ["big", "high", "open", "up", "up", "", "jump"], win: ["star", "high", "open", "high", "high", "spark", "spin"], lose: ["teary", "sad", "wave", "sit", "sit", "sit"] },
  showy: { calm: ["smug", "oneup", "grin", "hip", "hip"], turn: ["wink", "oneup", "grin", "hip", "fist", "snap", "sway"], win: ["happy", "high", "open", "hip", "hip", "belly", "shake"], lose: ["dot", "sad", "wave", "hip", "down", "sweat", "sink"] },
  shy: { calm: ["down", "sad", "tiny", "clasp", "clasp", "flush"], turn: ["shock", "high", "o", "chin", "chin", "flush bang", "jump"], win: ["happy", "", "tiny", "face", "face", "flush", "sway"], lose: ["closed", "sad", "tiny", "clasp", "clasp", "flush shrink", "sink"] },
};

function eyes(kind, c) {
  const k = c.line, one = (x, draw) => `<g transform="translate(${x} 0)">${draw}</g>`;
  const ring = (rx, ry) => c.black ? E(0, 112, rx + 4, ry + 4, "#fffaf2") : "";
  const dot = (dx = 0, dy = 0, rx = 7.5, ry = 10) => ring(rx, ry) + E(dx, 112 + dy, rx, ry, INK) + E(dx - 2.5, 108 + dy, 2.8, 3.4, "#fff");
  // 눈꺼풀: 눈 위쪽을 털색으로 덮고 굵은 선을 긋는다
  const lid = (y, tilt = 0, w = 13) => P(`M${-w} ${y - 16}h${w * 2}v${16 + tilt}L${-w} ${y - tilt}z`, c.lid) + L(`M${-w} ${y - tilt}L${w} ${y + tilt}`, 5.5, k);
  const two = (f) => one(70, f(-1)) + one(130, f(1));
  const mirror = (s) => one(70, s) + `<g transform="matrix(-1 0 0 1 130 0)">${s}</g>`;
  switch (kind) {
    case "half": return two(() => dot(0, 1, 8, 10) + lid(110));
    case "low": return two(() => dot(3, 2, 7.5, 9) + lid(109, 0)) ;
    case "smug": return mirror(dot(2, 1, 8, 9) + lid(108, 2.5));
    case "side": return two((s) => dot(6, 1, 7.5, 9.5) + L("M-13 107q12-11 27-3", 5.5, k) + (s < 0 ? L("M-12 107l-9-5M-7 101l-6-7", 4, k) : L("M13 104l10-5M8 99l6-8", 4, k)));
    case "away": return two(() => dot(8, -1, 6.5, 8) + lid(106, 0));
    case "proud": return mirror(L("M-13 110q13 12 26 1", 5.5, k) + L("M-12 111l-8 5M-5 116l-4 7", 4, k));
    case "happy": return two(() => L("M-13 117q13-20 26 0", 6.5, k));
    case "closed": return two(() => L("M-13 111q13 11 26 0", 6, k));
    case "squeeze": return mirror(L("M-11 102l20 10-20 10", 6.5, k));
    case "big": return two(() => ring(11, 14) + E(0, 112, 11.5, 15, INK) + E(-4, 106, 4.6, 5.6, "#fff") + E(4, 119, 3, 3.4, "#fff"));
    case "star": return two(() => E(0, 112, 14, 16, INK) + P("M0 98l4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z", "#ffd75e"));
    case "teary": return two(() => ring(11, 13) + E(0, 112, 11.5, 14, INK) + E(-4, 107, 4.6, 5, "#fff") + E(1, 120, 9, 5, "#a9dcf5"));
    case "wink": return one(70, dot(2, 1, 8, 10)) + one(130, L("M-13 108l24 5-22 7", 6, k));
    case "down": return two(() => ring(7, 8) + E(-2, 118, 7, 7.5, INK) + L("M-14 111q13-5 27 0", 5.5, k));
    case "shock": return two(() => E(0, 112, 14, 16, "#fff", `stroke="${INK}" stroke-width="3.5"`) + E(0, 112, 4, 5, INK));
    default: return two(() => dot());
  }
}
function brows(kind, c) {
  const b = (d, w) => L(d, w, c.brow);
  switch (kind) {
    case "angry": return both(b("M52 84l31 11", 8.5));
    case "flat": return both(b("M57 92h25", 5.5));
    case "oneup": return b("M56 94h26", 6) + b("M117 87q12-13 27-5", 6);
    case "high": return both(b("M60 89q9-7 18-3", 4.5));
    case "sad": return both(b("M57 95q12-1 21-10", 5));
    default: return "";
  }
}
function mouth(kind, [x, y, k], c, beak) {
  if (beak) {  // 부리는 벌린 만큼만 다르다
    const open = { shout: 12, teeth: 8, roar: 18, yawn: 16, o: 9, open: 11, grin: 4, wave: 3 }[kind] ?? 0;
    const turn = { pout: -5, smirk: 5, grin: 5 }[kind] ?? 0;
    return `<g transform="rotate(${turn} 100 132)">` + (open ? P(`M85 134h30q-3 ${open + 8}-15 ${open + 8}t-15-${open + 8}z`, "#d98a2b") + P(`M89 134h22q-3 ${open}-11 ${open}t-11-${open}z`, "#a8433f") : P("M88 136h24q-3 9-12 9t-12-9z", "#d98a2b"))
      + P("M80 134q20-24 40 0-6 6-20 6t-20-6z", "#f3ac3f") + "</g>";
  }
  const line = c.mouth, l = (d, w = 4.5) => L(d, w, line), RED = "#a8433f", T = "#f08f86";
  const draw = {
    smile: l("M-13-2q13 13 26 0"), small: l("M-7 2h14"), tiny: l("M-8 1q4-5 8 0t8 0", 4), wave: l("M-14 3q5-8 9 0t9 0 10-1"),
    pout: l("M-9 5q8-11 20-3", 5), smirk: l("M-9 1q12 6 20-5"), cat: l("M-12-3q3 9 12 2 9 7 12-2"),
    o: E(0, 3, 7, 8.5, RED), yawn: E(0, 5, 11, 13, RED) + E(0, 12, 7, 5, T),
    open: P("M-16-5q16 5 32 0-1 22-16 22t-16-22z", RED) + P("M-9 12q9-8 18 0-4 5-9 5t-9-5z", T),
    shout: P("M-17-4q17-7 34 0-3 19-17 19t-17-19z", RED) + P("M-12-6l5 8 4-9zM12-6l-5 8-4-9z", "#fff"),
    roar: P("M-20-8q20-8 40 0 0 31-20 31t-20-31z", RED) + P("M-15-10l6 10 5-11zM15-10l-6 10-5-11z", "#fff") + P("M-11 16q11-10 22 0-5 6-11 6t-11-6z", T),
    teeth: P("M-17-4h34q3 14-8 14h-18q-11 0-8-14z", "#fff", `stroke="${line}" stroke-width="4"`) + l("M-15 3h30M-5-3v12M6-3v12", 2.5),
    grin: P("M-12 2q16 3 27-10 4 18-12 20-10 0-15-10z", "#fff", `stroke="${line}" stroke-width="4"`),
  }[kind];
  return `<g transform="translate(${x} ${y}) scale(${k})">${draw}</g>`;
}

const SPARK = (x, y, s, fill = "#ffcf4d") => P(`M${x} ${y - s}q${s * 0.2} ${s * 0.8} ${s} ${s}q${-s * 0.8} ${s * 0.2} ${-s} ${s}q${-s * 0.2} ${-s * 0.8} ${-s} ${-s}q${s * 0.8} ${-s * 0.2} ${s} ${-s}z`, fill);
function extras(list, c, cheek = 47) {
  const has = (x) => list.includes(x);
  return {
    face: both(E(cheek, 134, has("flush") ? 14 : 10, has("flush") ? 8 : 6.5, "#f0747a", `opacity="${has("flush") ? 0.75 : has("rosy") ? 0.65 : 0.4}"`))
      + (has("flush") ? both(L(`M${cheek - 6} 131l-3 6M${cheek + 1} 131l-3 6M${cheek + 8} 131l-3 6`, 2.4, "#c94f5c")) : "") + (has("puff") ? both(E(cheek - 3, 136, 17, 14, mix(c.f, "#f0747a", 0.45))) : "")
      + (has("tears") ? both(P("M64 122q12 0 10 30-2 8-9 8t-8-8q0-20 7-30z", "#8fd0f2")) : "") + (has("sweat") ? P("M150 74q-12 18 0 22 12-4 0-22z", "#8fd0f2") : ""),
    over: (has("zzz") ? L("M158 44h14l-14 16h14M178 20h10l-10 12h10", 4.5, "#6f86b8") : "") + (has("bang") ? L("M168 30v20M168 62v1M184 36l-4 18", 7, "#e8695e") : "")
      + (has("spark") ? SPARK(20, 40, 13) + SPARK(182, 52, 10) + SPARK(180, 20, 7) : "") + (has("note") ? L("M172 62V40l14-5v20", 4.5, "#6f86b8") + E(167, 63, 6, 5, "#6f86b8") + E(181, 57, 6, 5, "#6f86b8") : "")
      + (has("fire") ? P("M100 2c14 14 22 22 16 38-4 10-28 10-32 0-4-12 8-14 6-28 6 4 8 10 8 14 4-8 4-16 2-24z", "#ef7a45") + P("M100 24c6 8 10 12 8 18-4 6-12 6-16 0-2-8 6-8 8-18z", "#ffd25e") : "") + (has("snap") ? L("M176 134l12-8M180 148h14M168 126l4-13", 4.5, "#ffb93e") : ""),
  };
}

// ── 머리 모양 ── back: 머리 뒤, low: 모자를 써도 보이는 앞머리, top: 모자를 쓰면 눌리는 곳
function hair(girl, n, c) {
  const h = c.hair, s = mix(h, "#000000", 0.12);
  return girl ? [
    { low: P("M44 104C38 64 60 44 100 44s62 20 56 60c-8 4-14-4-16-18-12 4-28 4-34-4-10 8-34 10-46 4-2 14-8 22-16 18z", h), back: both(P("M46 88c-14 24-12 52-4 64 14 4 24-4 26-12z", s)) },
    { low: P("M100 44c26 0 46 12 52 36-22 4-40-4-52-20-12 16-30 24-52 20 6-24 26-36 52-36z", h), back: both(P("M44 78C14 74 0 106 10 148c4 10 10 12 14 6 2 6 8 6 10 0 10-22 20-40 20-66z", h) + E(40, 82, 8, 10, "#e9766f")) },
    { low: P("M100 46c28 0 46 12 50 32-16-2-28-8-36-18-10 14-36 22-64 18 4-20 22-32 50-32z", h), top: E(100, 32, 23, 20, h) + L("M84 32q14-16 32-4M88 42q14 4 24-8", 3.4, s) + L("M84 49q16 7 32 0", 6, "#e9a33f") },
    { low: P("M100 44c34 0 54 18 56 54-22-2-44-14-54-32-4 16-32 28-58 34-4-36 20-56 56-56z", h), back: P("M44 84C26 116 30 160 22 182c18 10 38 6 46-4h64c8 10 28 14 46 4-8-22-4-66-22-98z", s) },
  ][n - 1] : [
    { low: "", top: P("M98 54c-4-12-2-20 2-26-12-2-20-8-20-18 12-2 20 4 22 14 4-10 14-14 24-10-2 12-10 16-20 16-2 8-2 16 2 24z", h) },
    { low: P("M52 82C50 56 72 40 104 42c30 0 46 16 48 38-14-2-22-6-28-12-16 14-46 20-72 14z", h), top: P("M62 60C66 36 92 26 122 32c-4 2-6 4-6 8 12 0 22 4 28 12-10 4-60 14-82 8z", h) },
    { low: P("M50 82q2-34 50-38 48 4 50 38l-16-8-6 12-14-12-12 14-12-14-14 12-8-12z", h), top: P("M56 66L46 44l20 4-4-24 22 14 8-24 16 22 16-20 4 24 22-10-6 22 18 2-16 16z", h) },
    { low: P("M100 48c-12 24-34 36-58 40C42 60 64 42 100 42s58 18 58 46c-24-4-46-16-58-40z", h) },
  ][n - 1];
}

const MOVES = `.e{transform-origin:100px 112px;animation:b 4.2s infinite}@keyframes b{0%,94%,100%{transform:none}97%{transform:scaleY(.1)}}
.m{transform-origin:100px 232px}.jump{animation:j .5s ease-in-out infinite alternate}@keyframes j{0%{transform:scale(1.04,.95)}100%{transform:translateY(-12px)}}
.sway{animation:w 1.1s ease-in-out infinite alternate}@keyframes w{0%{transform:rotate(-2.5deg)}100%{transform:rotate(2.5deg)}}
.shake{animation:s .16s linear infinite alternate}@keyframes s{0%{transform:translateX(-1.2px)}100%{transform:translateX(1.2px)}}
.sink{animation:k 1.8s ease-in-out infinite alternate}@keyframes k{100%{transform:scale(1.02,.95)}}
.spin{animation:p 2.8s ease-in-out infinite}@keyframes p{0%,55%,100%{transform:none}65%{transform:scaleX(-.2) translateY(-10px)}75%{transform:scaleX(-1)}85%{transform:scaleX(.2) translateY(-10px)}}
@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;

/** 코드를 나눈다. 모르는 이름은 기본으로 바꾸어, 어떤 코드로도 그림이 나온다. */
export function parse(code) {
  const [animal, sex, fur, mood, hairs, ...rest] = `${code ?? ""}`.split(".");
  const pick = (list, x) => (x in list ? x : Object.keys(list)[0]);
  return {
    animal: pick(ANIMALS, animal), sex: pick(GENDERS, sex), fur: pick(FURS, fur), mood: pick(MOODS, mood), hair: /^[1-4]$/.test(hairs) ? hairs : "1",
    outfit: Object.fromEntries(rest.map((r) => { const [slot, worn = ""] = r.split("="), [item, dye] = worn.split(":"); return [slot, [item, dye ?? null]]; })),
  };
}

function picture(code, full, state) {
  const me = parse(code), girl = me.sex === "f", [, f, s, d, w] = FURS[me.fur], black = me.fur === "black", white = me.fur === "white";
  const c = { f, s, d, w, black, white, hair: black ? "#413c4a" : white ? "#c9ab97" : mix(f, d, 0.62), skin: black ? "#ecd6c4" : mix(w, "#f6cba8", 0.6) };
  const a = ANIMAL[me.animal](c), pale = a.pale || a.face;  // 얼굴 바탕이 밝은 동물
  c.line = black && !pale ? "#fff3e4" : INK;
  c.brow = black ? (pale ? INK : "#fff3e4") : mix(d, INK, 0.5);
  c.lid = a.face ?? (a.mark && a.pale ? (me.animal === "rooster" ? w : c.skin) : f);
  c.mouth = INK;
  if (pale) c.black = false;
  const [eye, brow, lips, left, right, more = "", move = ""] = LOOK[me.mood][state] ?? LOOK[me.mood].calm, list = more.split(" "), x = extras(list, c, a.cheek);
  const [hatY, hatX] = a.hat ?? [0, 1], hairs = hair(girl, +me.hair, c), on = wearing(me.outfit, full);
  const hat = (s) => s ? `<g transform="translate(${100 - 100 * hatX} ${hatY}) scale(${hatX} 1)">${s}</g>` : "";
  const low = hat(hairs.low), covered = !!on.hat;
  const tilt = list.includes("lift") ? "rotate(-5 100 160) translate(0 -2)" : me.mood === "shy" ? "translate(0 3)" : "";
  const mane = `<g transform="${tilt}">${hat(hairs.back)}</g>`;  // 긴 머리는 몸 뒤로 넘어간다
  const headBack = `${on.hatBack ? hat(on.hatBack) : ""}${a.back}${covered || me.hair === "3" ? "" : a.comb ?? ""}`;
  const skull = P(a.head, a.face ?? c.f) + (a.mark ?? "");
  // 눈을 깜박이는 부분만 따로 움직인다
  const still = `${skull}${a.nose}${x.face}${mouth(lips, a.m, c, a.beak)}`;
  const gaze = `<g transform="translate(0 ${a.eyes ?? 0})"><g class="e">${eyes(eye, c)}</g></g>`;
  const wool = me.animal === "sheep" || me.animal === "horse" ? (covered ? "" : a.top) : a.top ?? "";
  const crown = `${low}${covered ? "" : hat(hairs.top)}${wool}${a.horn ?? ""}${`<g transform="translate(0 ${a.eyes ?? 0})">${brows(brow, c)}${on.face ?? ""}</g>`}${hat(on.hat)}`;
  const base = list.includes("shrink") ? "translate(20 46) scale(.8)" : list.includes("sit") ? "translate(0 10) scale(1 .96)" : "";
  if (!full) {
    const all = ["rabbit", "ox", "dragon"].includes(me.animal) || ["turban", "party_hat", "chef_hat", "smoke_hat", "crown_antler", "moon_halo", "gat"].includes(me.outfit.hat?.[0]) ? "-10 -18 220 220" : "0 2 200 200";
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${all}"><g stroke-linecap="round" stroke-linejoin="round">${on.back ? `<g opacity=".95">${on.back}</g>` : ""}${mane}${P("M70 166c-12 18-16 40-8 54h76c8-14 4-36-8-54z", c.f)}${on.top}<g transform="${tilt}">${headBack}${still}${gaze}${crown}</g></g></svg>`;
  }
  const arm = (pose, right) => {
    const path = ARM[pose], flip = right ? 'transform="matrix(-1 0 0 1 200 0)"' : "";
    const end = list.includes("fists") || pose === "fist" ? /(-?[\d.]+) (-?[\d.]+)$/.exec(path) : null;
    const start = /^M([\d.]+) ([\d.]+)/.exec(path);
    const hand = end ? E(+start[1] + +end[1], +start[2] + +end[2], 12, 11.5, c.f) + (list.includes("thumb") && right ? L(`M${+start[1] + +end[1]} ${+start[2] + +end[2]}v-17`, 8, c.f) : "") : "";
    return `<g ${flip}>${L(path, 20.5, c.s)}${L(path, 18, c.f)}${hand}${on.sleeve ? on.sleeve(path) : ""}</g>`;
  };
  const before = (pose) => ["face", "chin", "fist", "hair"].includes(pose);  // 머리 앞으로 오는 팔
  const arms = (front) => (before(left) === front ? arm(left, false) : "") + (before(right) === front ? arm(right, true) : "");
  const sit = list.includes("sit"), legs = a.legs ?? both(sit ? E(64, 226, 17, 12, c.s) + E(58, 224, 8, 7, w) : E(82, 228, 15, 11, c.s));
  const belly = list.includes("belly") ? 'transform="translate(-8 0) scale(1.08 1)"' : "";
  const torso = `${legs}<g ${belly}>${P("M70 166c-12 18-16 40-8 54 22 10 54 10 76 0 8-14 4-36-8-54z", c.f)}${on.bottom}${on.top}</g>`;
  const bottom = `${on.back}${a.tail}${mane}${torso}${arms(false)}`, top = `<g transform="${tilt}">${headBack}${still}`;
  const line = `${bottom}${on.front ?? ""}${top}${crown}</g>${arms(true)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -38 240 288">${state === "still" ? "" : `<style>${MOVES}${on.css}</style>`}${E(100, 238, 52, 6, "#00000022")}<g class="m ${move}"><g transform="${base}" stroke-linecap="round" stroke-linejoin="round">${on.aura ?? ""}${halo(line)}${bottom}${on.front ?? ""}${top}${gaze}${crown}</g>${arms(true)}${x.over}</g></g></svg>`;
}

const made = new Map();
/** state: calm(평소), turn(내 차례), win, lose, still(평소 얼굴로 움직이지 않음) */
export function avatarUrl(code, full = false, state = "calm") {
  const key = `${code}|${full}|${state}`;
  if (!made.has(key)) {
    if (made.size > 600) made.clear();
    made.set(key, `data:image/svg+xml,${encodeURIComponent(picture(code, full, state))}`);
  }
  return made.get(key);
}
export function describe(code) {
  const { animal, sex, mood } = parse(code);
  return `${MOODS[mood]} ${GENDERS[sex]} ${ANIMALS[animal]}`;
}
/** 동그란 얼굴. p는 방의 players 가운데 하나. 이름 옆에 붙이는 꾸밈이라 화면 낭독기는 읽지 않는다. */
export function face(p, cls = "", state = "calm") {
  const img = document.createElement("img");
  img.className = `avatar ${cls}`;
  img.alt = "";
  img.draggable = false;
  if (p?.avatar) img.src = avatarUrl(p.avatar, false, state);
  else img.hidden = true;  // 튜토리얼의 가짜 상대에게는 얼굴이 없다
  return img;
}
/** 머리부터 발까지. */
export function figure(code, cls = "", state = "calm") {
  const img = document.createElement("img");
  img.className = `figure ${cls}`;
  img.alt = describe(code);
  img.draggable = false;
  img.src = avatarUrl(code, true, state);
  return img;
}
