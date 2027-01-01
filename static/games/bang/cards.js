// 카드와 인물의 이름과 설명. 효과 자체는 서버(games/bang.py)에 있다.
export const ROLES = {
  sheriff: { name: "보안관", goal: "무법자와 배신자를 모두 쓰러뜨리세요." },
  deputy: { name: "부관", goal: "보안관을 지키고, 무법자와 배신자를 모두 쓰러뜨리세요." },
  outlaw: { name: "무법자", goal: "보안관을 쓰러뜨리세요." },
  renegade: { name: "배신자", goal: "모두를 쓰러뜨리고, 보안관을 마지막에 쓰러뜨리세요." },
};
export const TRIO = { deputy: "배신자", renegade: "무법자", outlaw: "부관" };

export const CARDS = {
  bang: ["탕!", "총이 닿는 한 명을 쏴요. 한 차례에 한 장만 낼 수 있어요."],
  miss: ["휙!", "날아온 총알을 피해요. 총알이 올 때만 내요."],
  beer: ["국밥", "생명 1을 되찾아요. 쓰러지기 직전에도 먹을 수 있어요. 둘만 남으면 효과가 없어요."],
  panic: ["슬쩍", "거리 1인 사람의 카드 한 장을 가져와요."],
  kick: ["걷어차기", "거리와 상관없이 한 명의 카드 한 장을 버리게 해요."],
  duel: ["결투", "한 명과 번갈아 탕!을 내요. 먼저 못 내는 사람이 생명 1을 잃어요."],
  store: ["만물상", "살아 있는 사람 수만큼 펼치고, 나부터 한 장씩 가져가요."],
  wolves: ["늑대 떼", "다른 모두가 탕! 한 장을 내거나 생명 1을 잃어요."],
  wagon: ["보급 마차", "카드 두 장을 뽑아요."],
  safe: ["금고 마차", "카드 세 장을 뽑아요."],
  gatling: ["난사", "다른 모두에게 총알을 날려요. 한 장 제한과 상관없어요."],
  feast: ["동네 잔치", "살아 있는 모두가 생명 1을 되찾아요."],
  jail: ["감옥", "한 명을 가둬요. 그 사람 차례에 운 보기에서 하트가 나와야 차례를 해요. 보안관은 못 가둬요."],
  dynamite: ["다이너마이트", "내 앞에 놓아요. 다음 차례부터 운 보기에서 스페이드 2~9가 나오면 터져 생명 3을 잃고, 아니면 옆으로 넘어가요."],
  barrel: ["나무통", "총알이 날아오면 운 보기를 해서 하트가 나오면 피해요."],
  scope: ["망원경", "내가 보는 다른 사람과의 거리가 1 줄어요."],
  horse: ["날쌘 말", "다른 사람이 보는 나와의 거리가 1 늘어요."],
  rapid: ["연발총", "거리 1까지 닿고, 탕!을 몇 장이든 낼 수 있어요."],
  long: ["긴 권총", "거리 2까지 닿아요."],
  double: ["쌍열총", "거리 3까지 닿아요."],
  rider: ["기병총", "거리 4까지 닿아요."],
  sniper: ["저격총", "거리 5까지 닿아요."],
};
export const GUNS = { rapid: 1, long: 2, double: 3, rider: 4, sniper: 5 };
export const SUITS = ["♠", "♥", "♦", "♣"];
export const rankOf = (r) => ({ 11: "J", 12: "Q", 13: "K", 14: "A" }[r] ?? r);

export const PEOPLE = {
  tumbler: ["오뚝이 만수", "생명을 1 잃을 때마다 카드 한 장을 뽑아요."],
  gambler: ["타짜 장미", "뽑기 때 둘째 장을 보여 주고, 빨간 무늬면 한 장 더 뽑아요."],
  flip: ["거꾸로 순이", "탕!을 휙!으로, 휙!을 탕!으로 쓸 수 있어요."],
  grudge: ["앙갚음 칠복", "다른 사람 카드에 생명을 1 잃을 때마다 그 사람 손패 한 장을 가져와요."],
  pocket: ["소매치기 봉팔", "뽑기 때 첫 장을 다른 사람 손에서 가져올 수 있어요."],
  cask: ["나무통 삼식", "늘 나무통이 있는 것과 같아요. 진짜 나무통이 있으면 두 번 시도해요."],
  seer: ["천리안 보살", "뽑기 때 세 장을 보고 두 장을 골라요."],
  lucky: ["네잎클로버 단비", "운 보기를 할 때 두 장을 펼쳐 좋은 쪽을 써요."],
  far: ["멀찍이 갑수", "다른 사람이 보는 나와의 거리가 늘 1 멀어요."],
  recycle: ["알뜰 옥분", "뽑기 때 첫 장을 버린 더미 맨 위에서 가져올 수 있어요."],
  eagle: ["매눈 소라", "내가 보는 다른 사람과의 거리가 늘 1 가까워요."],
  herb: ["약초꾼 춘삼", "언제든 손패 두 장을 버리고 생명 1을 되찾아요."],
  fist: ["왕주먹 철구", "내 탕!을 피하려면 휙!이 두 장 필요해요. 나무통은 한 장으로 쳐요."],
  bare: ["빈손 미미", "손패가 다 떨어지면 바로 한 장을 뽑아요."],
  crow: ["까마귀 노인", "누가 쓰러지면 그 사람의 카드를 모두 가져요."],
  twin: ["쌍권총 달래", "탕!을 몇 장이든 낼 수 있어요."],
};

export const KEEP = new Set(["barrel", "scope", "horse", "jail", "dynamite", ...Object.keys(GUNS)]);
// 카드의 색: 공격은 빨강, 지키고 낫는 것은 초록, 뽑기는 금색, 방해는 보라, 앞에 놓는 것은 파랑
const GROUPS = { attack: ["bang", "duel", "wolves", "gatling"], guard: ["miss", "beer", "feast"], gain: ["wagon", "safe", "store"], trick: ["panic", "kick"] };
export const groupOf = (kind) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(kind)) ?? "keep";

// 이번에 새로 일어난 일. 너무 밀리면 뒤쪽만 보여 준다. guide.js도 같은 시간표를 쓴다.
export function freshEvents(before, view) {
  const last = before?.events.at(-1)?.no ?? 0;
  const fresh = before ? view.events.filter((e) => e.no > last) : [];
  let total = 0;
  return fresh.slice(fresh.findLastIndex((e) => (total += e.ms) > 9000) + 1);
}
// 내가 낸 카드는 이미 아는 것이라 짧게 보여 준다.
export const lengthOf = (e, seat) => (e.type === "play" && e.seat === seat ? Math.min(e.ms, 650) : e.ms);
