// 카드 자료와, 그것을 우리말로 풀어 주는 도우미. 수치는 서버와 같은 data.json에서 온다.
export const D = await (await fetch("/static/games/arknova/data.json")).json();
export const CARDS = {};
for (const k of ["animals", "sea_animals", "sponsors", "sea_sponsors", "projects", "sea_projects", "base", "sea_base"]) for (const c of D[k]) CARDS[c.id] = c;
export const FINALS = Object.fromEntries([...D.finals, ...D.sea_finals].map((f) => [f.id, f]));
export const TILES = Object.fromEntries(D.tiles.map((t) => [t.id, t]));
export const VARIANTS = Object.fromEntries(D.variants.map((t) => [t.id, t]));
export const KINDS = D.kinds;

export const ACTIONS = {
  build: { name: "건설", pic: "🔨", up: "힘 안에서 서로 다른 건물을 여러 채 지어요. 파충류관, 큰 새장, 보라 칸도 열려요." },
  cards: { name: "카드", pic: "🃏", up: "더 많이 뽑고, 진열대에서 평판이 닿는 카드도 가져와요. 평판이 9를 넘을 수 있어요." },
  animals: { name: "동물", pic: "🐾", up: "낮은 힘으로도 두 마리까지, 진열대의 동물도 바로 들여요." },
  sponsors: { name: "후원", pic: "🤝", up: "힘보다 1 높게, 여러 장을 낼 수 있어요. 돈 받기는 두 배예요." },
  assoc: { name: "협회", pic: "🏛️", up: "힘 안에서 여러 일을 하고, 돈을 기부해 보전 점수를 얻어요." },
};
export const ICON = {
  pred: "맹수", herb: "초식", prim: "영장류", rept: "파충류", bird: "새", farm: "농장", sea: "바다", sci: "연구",
  africa: "아프리카", asia: "아시아", europe: "유럽", america: "아메리카", australia: "호주",
};
export const LANDS = ["africa", "asia", "europe", "america", "australia"];
export const UNIS = {
  study: { name: "연구 대학", text: "연구 표시 2개" }, fame: { name: "명문 대학", text: "연구 표시 1개, 평판 2" },
  hand: { name: "도서관 대학", text: "평판 1, 손패 5장까지" }, sea: { name: "해양 대학", text: "연구와 바다 표시 1개씩" },
};
export const RES = { money: "💰", appeal: "🎫", cons: "🌿", rep: "⭐", x: "⚡", draw: "🃏", worker: "🧑‍🌾" };
export const RESNAME = { money: "돈", appeal: "매력", cons: "보전", rep: "평판", x: "힘 토큰", draw: "카드", worker: "직원" };
export const TASKS = { rep: 2, partner: 3, uni: 4, project: 5 };
const NEAR = { water: "물에 닿은 칸", rock: "바위에 닿은 칸" };

export function effects(e) {
  return Object.entries(e ?? {}).map(([k, n]) => {
    if (k === "per") return `${ICON[n.icon]} 표시마다 ${RESNAME[n.gain]} ${n.n} (${n.max}개까지)`;
    if (k === "scout") return `덱에서 ${n}장을 보고 1장 가지기`;
    if (k === "snap") return n > 1 ? `진열대에서 ${n}번 골라 가지기` : "진열대에서 1장 골라 가지기";
    if (k === "boost") return "이 행동 뒤에 행동 카드 하나를 힘 5 자리로";
    if (k === "again") return "이 행동 뒤에 행동을 한 번 더";
    if (k === "sell") return `손패를 ${n}장까지 버리고 장마다 돈 4`;
    if (k === "pouch") return `손패를 ${n}장까지 품고 장마다 매력 2`;
    if (k === "build") return `${KINDS[n].name} 무료로 짓기`;
    if (k === "partner") return "협력 동물원 하나 얻기";
    if (k === "uni") return "대학 하나 얻기";
    if (k === "rob") return `매력이 가장 높은 이웃에게서 돈 ${n} (매력 5부터)`;
    if (k === "goal") return "마지막 목표를 한 장 더 보고 한 장 버리기";
    if (k === "up") return "행동 카드 하나 강화";
    if (k === "worker") return `직원 ${n}명 늘리기`;
    if (k === "draw") return `카드 ${n}장 뽑기`;
    return `${RESNAME[k]} ${n}`;
  }).join(", ");
}
export function needs(c) {
  return Object.entries(c.need ?? {}).map(([k, n]) => {
    if (k === "up") return `${c.t === "animal" ? "동물" : "후원"} 행동 강화`;
    if (k === "partner") return `${ICON[c.land]} 협력 동물원`;
    if (k === "rep") return `평판 ${n} 이상`;
    if (NEAR[k]) return `${NEAR[k]} ${n}개`;
    return `${ICON[k]} 표시 ${n}개`;
  }).join(", ");
}
const END = {
  cons_sci: "연구 표시 3개마다 보전 1 (3까지)", cons_sea: "바다 표시 2개마다 보전 1 (3까지)", cons_forest: "후원한 사업 2개마다 보전 1 (3까지)",
  cons_land: "두 번째 협력 동물원부터 하나마다 보전 1", big: "큰 동물 2마리마다 보전 1 (3까지)", empty: "비워 둔 땅 6칸마다 보전 1 (3까지)",
};
/** 카드 설명 줄들: [제목, 글] */
export function lines(c) {
  const out = [];
  if (c.t === "project") {
    out.push(["조건", condition(c)]);
    out.push(["단계", c.levels.map((l) => `${levelText(c, l)} → 보전 ${l[1]}${l[2] ? `, 평판 ${l[2]}` : ""}`).join(" / ")]);
    return out;
  }
  if (c.t === "animal") out.push(["사는 곳", c.size ? `${c.size}칸 이상 우리${c.unit ? ` 또는 ${KINDS[c.sp].name} ${c.unit}칸` : ""}` : `${KINDS[c.sp].name} ${c.unit}칸`]);
  else out.push(["필요한 힘", `${c.level}`]);
  if (needs(c)) out.push(["조건", needs(c)]);
  if (c.t === "animal") out.push(["얻기", [c.appeal && `매력 ${c.appeal}`, c.cons && `보전 ${c.cons}`, c.rep && `평판 ${c.rep}`].filter(Boolean).join(", ")]);
  if (c.icons?.length) out.push(["표시", c.icons.map((i) => ICON[i]).join(", ")]);
  if (c.building) out.push(["건물", `${KINDS[c.building].size}칸 볼거리를 무료로 지어요`]);
  if (effects(c.do)) out.push([c.t === "animal" ? "재주" : "바로", effects(c.do)]);
  if (c.income) out.push(["휴식마다", effects(c.income)]);
  if (c.on) out.push(["그 뒤로", `${c.on.who === "all" ? "누구든 동물을 들일" : `내 동물원에 ${ICON[c.on.icon]} 표시가 늘`} 때마다 ${RESNAME[c.on.gain]} ${c.on.n}`]);
  if (c.end) out.push(["끝날 때", END[c.end]]);
  if (c.wave) out.push(["물결", "진열대에 나오면 맨 앞 카드가 떠내려가요"]);
  return out;
}
export function condition(c) {
  return {
    icon: `${ICON[c.icon]} 표시 수`, species: "서로 다른 종 수", lands: "서로 다른 대륙 수", big: "우리 크기 4 이상 동물 수", small: "우리 크기 2 이하 동물 수",
    release: `${ICON[c.icon]} 동물 한 마리를 자연으로 보내요 (매력은 줄어요)`, breed: `${ICON[c.land]} 협력 동물원과 ${ICON[c.icon]} 표시`,
  }[c.kind];
}
export function levelText(c, l) {
  if (c.kind === "breed") return "갖추면";
  if (c.kind === "release") return l[0] === 1 ? "아무 크기" : `크기 ${l[0]}+`;
  return `${l[0]}개`;
}
export const bulk = (c) => c.size || c.unit + 1;
export function animalCost(p, c) {
  return Math.max(0, c.cost - (p.partners.includes(c.land) ? 3 : 0) - (p.variants.includes("animals1") && bulk(c) >= 4 ? 3 : 0));
}
export const buildCost = (p, k) => 2 * KINDS[k].size - (KINDS[k].size >= 4 && p.variants.includes("build1") ? 3 : 0);
export const reach = (rep) => 1 + [2, 4, 7, 10, 13].filter((r) => rep >= r).length;
export const drawOf = (up, power) => [["1/1", "1/0", "2/1", "2/0", "3/1"], ["1/0", "2/1", "2/0", "3/1", "4/1"]][+up][Math.min(power, 5) - 1].split("/").map(Number);
export const snapAt = (p) => (p.up.includes("cards") ? 3 : 5) - (p.variants.includes("cards2") ? (p.up.includes("cards") ? 1 : 2) : 0);
export const animalCount = (up, power) => [[0, 1, 1, 1, 2], [1, 1, 2, 2, 2]][+up][Math.min(power, 5) - 1];
export const taskCost = (p, t) => TASKS[t] - (["partner", "uni"].includes(t) && p.variants.includes("assoc2") ? 1 : 0);
