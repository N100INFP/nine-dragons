// 카드 자료와, 그것을 우리말로 풀어 주는 도우미. 수치는 서버와 같은 data.json에서 온다.
export const D = await (await fetch("/static/games/arknova/data.json")).json();
export const CARDS = {};
for (const k of ["animals", "sponsors", "projects"]) for (const c of D[k]) CARDS[c.id] = c;
const by = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
export const FINALS = by(D.finals), TILES = by(D.tiles), VARIANTS = by(D.variants), KINDS = D.kinds, MAPS = D.maps;
const plain = { s250: CARDS.s250, p131: CARDS.p131 };
/** 바다 세계에서는 몇 장의 값이 다르다(서버의 CARDS_SEA와 같다). */
export function setSea(sea) {
  CARDS.s250 = sea ? { ...plain.s250, icons: ["rept", "sea", "water", "water"], water: 2 } : plain.s250;
  CARDS.p131 = sea ? { ...plain.p131, levels: plain.p131.alt } : plain.p131;
  for (const f of D.finals) f.now = (sea && f.alt) || f.at;
}

export const ACTIONS = {
  build: { name: "건설", pic: "🔨", up: "힘 안에서 서로 다른 건물을 여러 채 지어요. 파충류관, 큰 새장, 보라 칸도 열려요." },
  cards: { name: "카드", pic: "🃏", up: "더 많이 뽑고, 평판이 닿는 진열대 카드도 가져와요. 평판이 9를 넘을 수 있어요." },
  animals: { name: "동물", pic: "🐾", up: "힘 3이면 두 마리까지, 진열대의 동물도 바로 들여요. 힘 5면 평판 1도 얻어요." },
  sponsors: { name: "후원", pic: "🤝", up: "힘보다 1 높게, 여러 장을 낼 수 있어요. 돈 받기는 두 배예요." },
  assoc: { name: "협회", pic: "🏛️", up: "힘 안에서 여러 일을 하고, 돈을 기부해 보전을 얻어요. 협력 동물원을 네 곳까지 둬요." },
};
export const ICON = {
  pred: "맹수", herb: "초식", prim: "영장류", rept: "파충류", bird: "새", bear: "곰", farm: "농장", sea: "바다", sci: "연구", rock: "바위", water: "물",
  africa: "아프리카", asia: "아시아", europe: "유럽", america: "아메리카", australia: "호주",
};
export const LANDS = ["africa", "asia", "europe", "america", "australia"];
export const UNIS = {
  study: { name: "연구 대학", text: "연구 표시 2개" }, fame: { name: "명문 대학", text: "연구 표시 1개, 평판 2" },
  hand: { name: "도서관 대학", text: "평판 1, 손패 5장까지" }, kind: { name: "동물 대학", text: "연구 표시 1개, 고른 종 표시 1개와 그 종 카드 1장" },
};
export const RES = { money: "💰", appeal: "🎫", cons: "🌿", rep: "⭐", x: "⚡", draw: "🃏", worker: "🧑‍🌾" };
export const RESNAME = { money: "돈", appeal: "매력", cons: "보전", rep: "평판", x: "힘 토큰", draw: "카드", worker: "직원" };
export const TASKS = { rep: 2, partner: 3, uni: 4, project: 5 };
const WHERE = { water: "물 칸", rock: "바위 칸", border: "가장자리 칸", bonus: "보상 칸" };
const a = (x) => `${ACTIONS[x].name} 카드`;

const SAY = {
  draw: (n) => `덱에서 카드 ${n}장 뽑기`, up: () => "행동 카드 하나 강화", worker: () => "직원 1명 늘리기",
  take: (n) => (n > 1 ? `덱이나 평판이 닿는 진열대에서 카드 ${n}장` : "덱이나 평판이 닿는 진열대에서 카드 1장"), snap: (n) => `진열대에서 아무 카드나 ${n}장`,
  pack: () => "내 맹수 표시마다 매력 1", petting: () => "내 농장 표시마다 매력 3", iconic: (i) => `모든 동물원의 ${ICON[i]} 표시마다 매력 1 (8까지)`,
  xbear: () => "모든 동물원의 곰 표시마다 힘 토큰 1 (3까지)", xprim: () => "영장류 표시 1/3/5개면 힘 토큰 1/2/3",
  per: (i, w, n, b) => `내 ${ICON[i]} 표시 ${b > 1 ? `${b}개` : ""}마다 ${RESNAME[w]} ${n}`, tier: (i) => `${ICON[i]} 표시 1/3/5개면 돈 3/6/9`,
  sci_rep: (n) => `연구 표시 ${n}개마다 평판 1`, uni_money: () => "대학 1/2/3곳이면 돈 2/5/10", support_appeal: (n) => `후원한 보전 사업마다 매력 ${n}`,
  basic: () => "서로 다른 대륙과 종 표시 2가지마다 보전 1. 그때마다 이웃들은 돈 2", patent: () => "연구 표시마다 보전 1 (3까지). 그때마다 이웃들은 돈 2",
  terrain_money: (n) => `물과 바위 표시마다 돈 ${n}`, small_money: (n) => `작은 동물마다 돈 ${n}`, small_appeal: (n) => `작은 동물마다 매력 ${n}`, large_appeal: (n) => `큰 동물마다 매력 ${n}`,
  kinds_money: (n) => `서로 다른 대륙과 종 표시마다 돈 ${n}`, europe_money: () => "유럽 표시 1/3/5개면 돈 2/5/10", stall_appeal: () => "매점과 쉼터가 1/4/7채면 매력 1/3/5",
  pavilion_appeal: () => "내 쉼터마다 매력 1", edge_appeal: (w) => `내 건물에 닿은 빈 ${WHERE[w]}마다 매력 1`, rival_kiosks: () => "이웃들의 매점마다 돈 1", entrance: (n) => `옆문에 닿은 건물마다 돈 ${n} (빈 우리 빼고)`,
  hunt: (n) => `덱에서 ${ICON[n] ? `내 ${ICON[n]} 표시 수만큼` : `${n}장을`} 보고 동물 1장 가지기`, scuba: () => "덱에서 바다와 파충류 표시 수만큼 보고 후원 카드 1장 가지기", scuba3: () => "덱에서 3장을 보고 후원 카드 1장 가지기",
  percept: (n) => `덱에서 ${n}장을 보고 ${n / 2}장 가지기`, scavenge: (n) => `버린 카드를 섞어 ${n}장을 보고 1장 가지기`, seek: (i) => `덱에서 ${ICON[i]} 카드 1장 찾기`,
  magnet: (i) => `진열대의 ${i === "sponsor" ? "후원 카드" : "바다 카드"}를 모두 가지기`, dig: (n) => `${n}번까지: 진열대 카드 1장을 새로 바꾸거나 손패 1장을 버리고 1장 뽑기`, dig_pet: () => "버린 카드에서 농장 동물 1장 가지기",
  sell: (n) => `손패를 ${n}장까지 버리고 장마다 돈 4`, pouch: (n) => `손패를 ${n}장까지 품고 장마다 매력 2`, glide: (n) => `손패를 ${n}장까지 버리고 바다 표시마다 평판 1, 매력 2, 무료 매점 가운데 하나`,
  shark: (n) => `평판이 닿는 진열대 동물을 ${n}장까지 버리고 그 매력의 절반 얻기`, mark: () => "행동 뒤 진열대의 동물 1장에 내 표식 놓기", market: () => "손의 후원 카드 1장을 단계만큼 돈을 내고 바로 내기",
  resist: () => "마지막 목표 2장을 보고 1장 가지기", adapt: (n) => `마지막 목표를 ${n}장 뽑고 ${n}장 버리기`, assertion: () => "쓰지 않은 기본 보전 사업 1장 가지기", dominance: () => "쓰지 않았다면 영장류 지키기 사업 가지기",
  free: (k) => `${KINDS[k].name} 무료로 짓기`, posture: (n) => `매점이나 쉼터를 ${n}채까지 무료로 짓기`, hall: () => "파충류관이나 큰 새장 무료로 짓기", cutdown: () => "빈 일반 우리 하나를 없애고 값을 돌려받기",
  move: (n) => `건물을 ${n}채까지 다른 곳으로 옮기기`, grow: () => "일반 우리 하나를 1칸 키우기 (동물이 살면 매력 2)", jump: (n) => `휴식을 ${n}칸 당기고 돈 ${n}`,
  boost: (x) => `행동 뒤 ${a(x)}를 1번이나 5번 자리로 옮기기`, clever: (n) => `행동 뒤 아무 행동 카드나 1번 자리로 옮기기${n > 1 ? ` (${n}번)` : ""}`, again: (x) => (x === "any" ? "행동 뒤 다른 행동을 한 번 더" : `행동 뒤 ${ACTIONS[x].name} 행동을 한 번 더`),
  hypno: () => "행동 뒤 매력이 가장 높은 이웃의 1~3번 행동 카드 하나를 내가 쓰기", mult: (x) => `${x === "any" ? "행동 카드 하나" : a(x)}에 배수 표식 (그 행동을 한 번 더)`,
  camo: () => "이번 차례에 들이는 다른 동물은 조건 하나를 무시", venom: (n) => `나보다 매력이 높은 이웃의 1~${n}번 행동 카드에 독 (쓰지 않으면 차례마다 돈 2)`,
  tight: () => "나보다 매력이나 보전이 높은 이웃의 가장 센 행동 카드에 조이기 (힘 2 줄어듦)", pilfer: (n) => `매력이 가장 높은 이웃${n > 1 ? "과 보전이 가장 높은 이웃" : ""}에게서 카드 1장이나 돈 5`,
  trade: () => "힘 토큰 1개와 돈 5를 맞바꾸기", symbiosis: () => "내 다른 바다 동물의 재주 하나를 따라 하기", shift: () => "보낸 직원 1명 불러오기", reefs: () => "내 산호 친구 재주를 모두 쓰기",
  partner: () => "협력 동물원 하나", uni: () => "대학 하나", gift: () => "기부를 한 번 할 수 있어요", waza: () => "고른 크기의 첫 동물을 덱에서 찾기", exped: () => "사람 후원 카드 1장을 보내고 보전 1, 또는 덱 3장에서 후원 카드 1장",
  okapi: () => "표식 1개를 떼고 손의 후원 카드 1장을 단계만큼 돈을 내고 내기",
  tok: (x) => ({ market: "후원 카드 1장을 단계만큼 돈으로 내는 표 (아무 때나)", ignore: "동물 조건 3개까지 무시하는 표", shift: "직원 1명을 불러오는 표 (아무 때나)", icon: "사업 조건에 표시 1개를 보태는 표", hand: "손패 한도 1장 늘리기" })[x],
};
export const effect = ([k, ...v]) => (SAY[k] ? SAY[k](...v) : `${RESNAME[k]} ${v[0] ?? 1}`);
export const effects = (list) => (list ?? []).map(effect).join(", ");
export const tile = (t) => effects(TILES[t].do);
export const size = (c) => (c.size <= 2 ? "작은" : c.size === 3 ? "중간" : "큰");

export function needs(c) {
  const out = Object.entries(c.need ?? {}).map(([k, n]) => {
    if (k === "up") return `${c.t === "animal" ? "동물" : "후원"} 행동 강화`;
    if (k === "partner") return c.t === "animal" ? `${c.land.map((x) => ICON[x])[0]} 협력 동물원` : `협력 동물원 ${n}곳`;
    return { uni: "대학 1곳", kiosk: "매점 1채", rep: `평판 ${n} 이상`, calm: `매력 ${n} 이하` }[k] ?? `${ICON[k]} 표시 ${n}개`;
  });
  for (const k of ["water", "rock"]) if (c[k]) out.push(`${WHERE[k]} ${c[k]}개에 닿은 ${c.t === "animal" ? "우리" : "자리"}`);
  if (c.border) out.push(`가장자리 칸 ${c.border}개 위`);
  return out.join(", ");
}
const END = {
  sci: "연구 표시 3/6개면 보전 1/2", uni3: "대학이 3곳이면 보전 1", species5: "서로 다른 종 표시 5가지면 보전 1", lands5: "다섯 대륙 표시가 다 있으면 보전 1", kiosk5: "매점이 5채면 보전 1",
  tiny5: "동물이 사는 1칸 우리가 5채면 보전 1", support5: "보전 사업을 5번 후원했으면 보전 1", rep9: "평판이 9 이상이면 보전 1", border: "가장자리 땅을 다 덮었으면 보전 1", full: "지도를 다 덮었으면 매력 5",
  x_appeal: "힘 토큰마다 매력 1", pairs: "바위와 물 표시 짝마다 매력 2 (세 짝까지)", water_link: "물 칸이 모두 건물에 닿았으면 보전 1", rock_link: "바위 칸이 모두 건물에 닿았으면 보전 1",
  six_herb: "초식 표시 6개면 보전 1", six_bird: "새 표시 6개면 보전 1", six_water: "물 표시 6개면 보전 1", six_rock: "바위 표시 6개면 보전 1", six_prim: "영장류 표시 6개면 보전 1", bears: "곰 표시 3/6개면 보전 1/2",
  lone_water: "건물에 닿지 않은 물 칸 2개마다 보전 1", lone_rock: "건물에 닿지 않은 바위 칸 2개마다 보전 1", lone_bonus: "건물에 닿지 않은 보상 칸 2개마다 보전 1", groups6: "이어진 빈 땅 6칸마다 보전 1",
  roomy: "빈 땅 3칸에 닿은 매점마다 보전 1 (3까지)", donate3: "기부를 3번 했으면 보전 1", pouched: "품은 카드마다 매력 1 (5까지)", bonus_all: "보상 칸을 모두 덮었으면 보전 1", mascot: "나보다 매력이 높은 동물원마다 매력 2 (맨 나중에)", tunnel: "맞닿은 수족관 1/2채면 매력 3/5",
};
/** 카드 설명 줄들: [제목, 글] */
export function lines(c) {
  const out = [], add = (k, v) => v && out.push([k, v]);
  if (c.t === "project") {
    add("조건", condition(c));
    c.levels.forEach((l, i) => add(`${i + 1}단계`, `${levelText(c, l)} → ${[`보전 ${l[1]}`, l[2] && `평판 ${l[2]}`, l[3] && effects(l[3])].filter(Boolean).join(", ")}`));
    add("새로 내면", effects(c.place));
    return out;
  }
  if (c.t === "animal") {
    add("사는 곳", [!c.only && `${c.size}칸 이상 우리`, ...Object.entries(c.hall).map(([k, n]) => `${{ rept: "파충류관", bird: "큰 새장", farm: "농장 마당", sea: "수족관" }[k]} ${n ? `${n}자리` : "(자리를 차지하지 않음)"}`)].filter(Boolean).join(" 또는 "));
    add("크기", `${c.size} (${size(c)} 동물)`);
  } else add("필요한 힘", `${c.level}`);
  add("조건", needs(c));
  if (c.t === "animal") add("얻기", [c.appeal && `매력 ${c.appeal}`, c.cons && `보전 ${c.cons}`, c.rep && `평판 ${c.rep}`].filter(Boolean).join(", "));
  if (c.build) add("건물", `${KINDS[c.build].size}칸 볼거리를 무료로 지어요${c.loose ? " (떨어져 지어도 돼요)" : ""}${c.double ? " (칸 보상을 두 번 받아요)" : ""}`);
  if (c.flock) add("무리", `크기 ${c.flock} 이상 초식동물이 혼자 사는 우리에 함께 살 수 있어요`);
  add(c.t === "animal" ? "재주" : "바로", effects(c.do));
  if (c.reef) add("산호 친구", `${effects(c.reef)}. 산호 친구를 들일 때마다 모든 산호 친구가 다시 해요`);
  add("휴식마다", effects(c.income));
  for (const [i, who, e] of c.on ?? []) add("그 뒤로", `${who === "all" ? "누구의 동물원이든" : "내 동물원에"} ${ICON[i]} 표시가 늘 때마다 ${effect(e)}`);
  if (c.wild) add("표식", `${c.wild}개. 기본 보전 사업에서 모자란 표시 하나를 대신해요`);
  add("알아 두기", c.note);
  add("끝날 때", END[c.end]);
  if (c.wave) add("물결", "진열대에 나오면 맨 앞 카드가 떠내려가요");
  return out;
}
export function condition(c) {
  return {
    icon: `${ICON[c.icon]} 표시 수`, species: "서로 다른 종 표시", lands: "서로 다른 대륙 표시", big: "큰 동물 수 (크기 4 이상)", small: "작은 동물 수 (크기 2 이하)", plan: `${ICON[c.icon]} 표시 2개`,
    release: `${ICON[c.icon]} 동물 한 마리를 자연으로 보내요 (매력은 줄어요)`, breed: `${ICON[c.icon]} 동물과 그 동물 대륙의 협력 동물원`,
  }[c.kind];
}
export function levelText(c, l) {
  if (c.kind === "breed") return "갖추면";
  if (c.kind === "release") return { S: "작은", M: "중간", L: "큰" }[l[0]];
  return `${l[0]}개`;
}
export const reach = (rep) => 1 + [2, 4, 7, 10, 13].filter((r) => rep >= r).length;
export const drawOf = (up, power) => [["1/1", "1/0", "2/1", "2/0", "3/1"], ["1/0", "2/1", "2/0", "3/1", "4/1"]][+up][Math.min(power, 5) - 1].split("/").map(Number);
