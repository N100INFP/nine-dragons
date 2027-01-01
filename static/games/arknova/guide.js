// 온누리 동물원의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el } from "/static/ui.js";
import { burst, fly, pop, sfx, wave } from "/static/fx.js";
import { ACTIONS, CARDS, ICON, KINDS, UNIS, tile } from "./info.js";
import { draw } from "./map.js";
import { createDrag } from "./drag.js";

export const core = [
  "우리를 짓고 동물을 들여 <b>매력 🎫</b>을, 보전 사업을 도와 <b>보전 🌿</b>을 얻어요.",
  "차례마다 <b>행동 카드 하나</b>를 써요. 오른쪽에 있을수록 세고, 쓰면 맨 왼쪽으로 가요.",
  "매력과 보전을 합친 <b>총점 114</b>에 누가 닿으면 한 바퀴만 더 하고 끝나요.",
];

/* 튜토리얼 */
const game = (...kids) => el("div", "z-game", ...kids);
const tag = (k) => el("i", `z-tag ${k}`, ICON[k]);
function paper(id) {
  const c = CARDS[id], b = el("div", `z-card animal ${c.sp[0]}`, el("span", "z-top", el("b", "", `💰${c.cost}`), el("small", "", `${c.size}칸`)), el("span", "z-pic", c.pic), el("span", "z-name", c.name), el("span", "z-gain", `🎫${c.appeal}`), el("span", "z-tags", ...[...c.sp, ...c.land].map(tag)));
  b.dataset.card = id;
  return b;
}
const acts = (order, tap) => el("div", "z-acts", ...order.map((a, i) => {
  const b = el(tap ? "button" : "div", "z-act", el("b", "", i + 1), el("span", "", ACTIONS[a].pic), el("small", "", ACTIONS[a].name));
  b.dataset.act = a;
  if (tap) { b.type = "button"; b.onclick = () => tap(a, i); }
  return b;
}));
const ground = { map: 0, build: [] }, PEN = [2, 3, 9];

function race(stage) {
  const t = el("b", "", ""), left = el("i", "z-lane a", "🎫"), right = el("i", "z-lane c", "🌿"), box = el("div", "z-race", left, right);
  stage.append(game(box, t));
  const steps = [[8, 4, "매력은 왼쪽에서, 보전은 오른쪽에서 출발해요"], [30, 18, "동물을 들이면 매력이 쑥쑥 올라요"], [45, 42, "보전은 1만 얻어도 성큼 다가와요"], [55, 45, "둘이 만나면 마지막 바퀴!"]];
  let i = 0;
  const go = () => { const [a, c, words] = steps[i++ % steps.length]; left.style.width = `${a}%`; right.style.width = `${c}%`; t.textContent = words; };
  go();
  const timer = setInterval(go, 2000);
  return () => clearInterval(timer);
}

// 행동 카드를 하나 써 본다
function power(stage, done) {
  let order = ["animals", "cards", "build", "sponsors", "assoc"], used = false;
  const box = game();
  const show = () => box.replaceChildren(acts(order, (a, i) => {
    if (used) return;
    used = true;
    const was = [...box.querySelectorAll(".z-act")].map((n) => [n.dataset.act, n.offsetLeft]);
    order = [a, ...order.filter((x) => x !== a)];
    sfx("whoosh");
    show();
    for (const n of box.querySelectorAll(".z-act")) n.animate([{ transform: `translateX(${was.find((w) => w[0] === n.dataset.act)[1] - n.offsetLeft}px)` }, { transform: "none" }], { duration: 450, easing: "ease-in-out" });
    done(`힘 ${i + 1}${i === 2 ? "으로" : "로"} ${ACTIONS[a].name} 행동을 했어요. 쓴 카드는 1번으로 가고, ${i ? "그 왼쪽에 있던 카드들이 한 칸씩 세졌어요!" : "이미 맨 왼쪽이라 그대로예요. 오른쪽 카드를 쓰면 왼쪽 카드들이 세져요."}`);
  }));
  show();
  stage.append(box);
}

// 3칸 우리를 놓아 본다
function fence(stage, done) {
  const spots = [PEN, [3, 4, 10], [2, 8, 9], [3, 9, 10]], box = game();
  let over = false;
  const show = (ghost) => box.replaceChildren(draw(ground, { ghost, ontap: (cell) => {
    const spot = spots.find((s) => s.includes(cell));
    if (over) return;
    if (!spot) { sfx("bad"); return; }
    over = true;
    box.replaceChildren(draw({ map: 0, build: [{ k: "e3", cells: spot, in: [] }] }));
    sfx("slam", 0.5); burst(box.querySelector(".b"), { count: 12 });
    done("3칸 우리를 지었어요! 돈은 한 칸에 2씩, 모두 6이 들어요. 다음 건물은 여기에 이어서 지어요. 그림이 있는 칸을 덮으면 그 보상도 받아요.");
  } }));
  show(PEN);
  stage.append(box);
}

// 동물 카드를 끌어 우리에 놓아 본다
function arrive(stage, done) {
  const id = "a428";
  const world = { map: 0, build: [{ k: "e3", cells: PEN, in: [] }] }, card = paper(id), box = game();
  let over = false;
  const finish = async (rect) => {
    if (over) return;
    over = true;
    world.build[0].in = [id];
    const g = box.querySelector(".z-map .b");
    card.style.visibility = "hidden";
    await fly(el("span", "z-hop", CARDS[id].pic), rect ?? card, g, { ms: 320, arc: 30, scope: stage });
    map.replaceWith(draw(world));
    const home = box.querySelector(".z-map .b");
    sfx("place", 0.7); burst(home, { colors: ["#ffd166", "#8fce7a", "#fff"] }); wave(home, { color: "#ffd166", size: 130 });
    done(`${CARDS[id].name}이 들어왔어요! 카드 값 ${CARDS[id].cost}을 내고 매력 ${CARDS[id].appeal}을 얻었어요. 매력이 높을수록 휴식 때 돈도 많이 들어와요.`);
  };
  const map = draw(world, { rooms: [0], ontap: (_, b) => b === 0 && finish() });
  box.append(map, el("div", "z-solo", card));
  stage.append(box);
  const drag = createDrag(stage, () => {
    if (over) return null;
    const copy = draw(world, { rooms: [0] });
    return { zone: el("div", "z-dropzone map", el("b", "", "빛나는 우리에 내려놓으세요"), copy), spots: () => [{ node: copy.querySelector(".pick"), value: 0 }], drop: (_, rect) => finish(rect) };
  });
  return () => drag.destroy();
}

// 보전 사업의 단계를 골라 본다
function protect(stage, done) {
  const mine = el("span", "z-tags", ...["herb", "herb", "herb", "herb", "africa", "africa"].map(tag)), cons = el("b", "", "🌿 0"), levels = el("div", "z-levels");
  let over = false;
  for (const [n, c] of [[5, 5], [4, 4], [2, 2]]) {
    const b = el("button", `z-level${n <= 4 ? " ok" : ""}`, el("small", "", `${n}개`), el("b", "", `🌿${c}`));
    b.type = "button"; b.disabled = n > 4;
    b.onclick = () => {
      if (over) return;
      over = true;
      const m = el("i", "z-token", "나"); m.style.background = "#e5533d";
      b.append(m); cons.textContent = `🌿 ${c}`;
      sfx("drum", 0.4); pop(cons); burst(b, { colors: ["#8fce7a", "#4c8c4a", "#ffd166"] });
      done(`보전 ${c}를 얻었어요! 총점으로는 ${c * 2}점이에요. 이 단계는 이제 나만의 자리라 다른 사람은 남은 단계만 쓸 수 있어요.`);
    };
    levels.append(b);
  }
  stage.append(game(el("div", "z-line", el("strong", "", "내 동물원의 표시"), cons), mine, el("div", "z-project", el("span", "z-pic", "🦓"), el("div", "", el("strong", "", "초식동물 지키기"), el("small", "", "초식 표시 수 · 지금 4"), levels))));
}

export const tutorial = [
  { title: "멋진 동물원, 지켜 낸 자연", text: "우리를 짓고 동물을 들이면 <b>매력 🎫</b>이, 자연을 지키면 <b>보전 🌿</b>이 올라요. 보전은 10까지 1이 2점, 그 뒤로는 3점이에요. 합쳐서 <b>114점</b>에 닿으면 마지막 바퀴예요.", show: race },
  { title: "행동 카드 다섯 장", text: "동그라미 속 숫자가 그 행동의 <b>힘</b>이에요. 오른쪽일수록 세요. <b>아무 행동이나 눌러 보세요.</b>", task: true, show: power },
  { title: "우리를 지어요", text: "건설의 힘만큼 큰 건물을 지어요. 첫 건물은 <b>지도 가장자리</b>에 지어요. <b>왼쪽 가장자리를 눌러 보세요.</b>", task: true, show: fence },
  { title: "동물을 들여요", text: "카드에 적힌 칸 수 이상의 빈 우리가 필요해요. <b>카드를 꾹 눌러 우리로 끌어다 놓으세요.</b>", task: true, show: arrive },
  { title: "자연을 지켜요", text: "협회의 힘 5로 보전 사업을 도와요. 내 동물과 협력 동물원의 <b>표시</b>를 세요. 초식 표시가 네 개예요. <b>빛나는 단계를 눌러 보세요.</b>", task: true, show: protect },
  {
    title: "카드, 후원, 협회", text: "<b>카드</b>로 손패를 늘리고, <b>후원</b>으로 오래가는 도움이나 돈을 받고, <b>협회</b>에 직원을 보내 평판과 협력 동물원과 대학을 얻어요. 넷째 줄의 일이 보전 사업이에요.",
    show: (stage) => stage.append(game(acts(["animals", "build", "cards", "sponsors", "assoc"]), el("div", "z-tasks", ...[[2, "이름 알리기", "평판 2"], [3, "협력 동물원", "그 대륙 동물이 돈 3 싸져요"], [4, "대학", "연구 표시나 평판"], [5, "보전 사업", "표시를 모아 보전 얻기"]].map(([n, a, b]) => el("div", "z-task", el("b", "z-pow", n), el("div", "", el("strong", "", a), el("small", "", b))))))),
  },
  {
    title: "휴식과 확장", text: "카드와 후원 행동이 <b>휴식</b>을 당겨요. 휴식이 오면 손패를 3장으로 줄이고, 돈을 받고, 직원이 돌아와요. 확장은 대기실에서 켜요.",
    show: (stage) => { const bar = el("div", "z-break", el("span", "", "☕ 휴식까지 2"), el("i", ""), el("span", "", "목표 114점")); bar.children[1].style.setProperty("--f", 0.8);
      stage.append(game(bar, el("div", "z-tasks", ...[["🌊", "바다 세계", "수족관과 바다 동물, 표식과 물결"], ["✨", "특기 행동", "저마다 다른 행동 카드 두 장"], ["🗺️", "재주 있는 지도", "두 장 가운데 하나를 골라요"]].map(([p, a, b]) => el("div", "z-task", el("span", "z-pic", p), el("div", "", el("strong", "", a), el("small", "", b))))))); },
  },
];

/* 처음 나오는 상황 설명 */
const playing = (c) => c.seat !== null && !c.view.over;
const my = (c) => playing(c) && c.view.turn === c.seat && c.view.phase === "play" && !c.view.me.ask;
const me = (c) => c.view.players[c.seat];
const pick = (c) => my(c) && !c.view.cur && !c.view.allow && !c.find(".z-act.on");
const doing = (a) => (c) => my(c) && c.find(`.z-act.on[data-act=${a}]`);
const WORK = ".z-work", HAND = ".z-cards .z-row:not(.shelf)", SHELF = ".shelf";
const ask = (k, text, at = WORK) => ({ id: `ask-${k}`, do: true, at, when: (c) => playing(c) && c.view.me.ask?.k === k, text });
const ev = (c, k, more = () => true) => c.view.ev.some((e) => e.k === k && more(e));
// 지나간 일은 다음 상태에서 사라지므로 news가 적어 두고, 틈이 날 때 설명한다
const happened = new Set();
const told = (id, k, text, at, more = () => true) => ({ id, at, text, when: (c) => playing(c) && happened.has(id), saw: (c) => ev(c, k, (e) => more(e, c)) });
const own = (e, c) => e.s === c.seat;
const act = (a) => `.z-act[data-act=${a}]`;

// 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다
export const tips = [
  { id: "end", at: ".z-result", when: ({ view: v }) => v.over, text: "후원 카드의 마지막 보상과 나만 보던 마지막 목표까지 더한 총점이에요. 원작의 승점은 여기서 114를 뺀 값이에요." },

  /* 지금 골라야 하는 것 */
  ask("map", "지도마다 재주가 달라요. 처음이라면 설명이 쉬워 보이는 쪽을 고르세요."),
  ask("pick", "특기 행동 카드예요. 한 장을 갖고 나머지는 옆 사람에게 넘겨요. 나중에 서로 다른 행동 두 장을 쓰게 돼요."),
  ask("variant", "모은 특기 가운데 <b>서로 다른 행동</b> 두 장을 골라요. 이번 판 내내 그 행동이 달라져요."),
  ask("start", "받은 8장에서 <b>남길 4장</b>을 눌러 고르세요. 돈이 25라 값이 싼 작은 동물과 후원 카드가 처음에 좋아요.", HAND),
  ask("limit", "휴식이 왔어요. 손패를 정해진 수까지만 남겨요. 당장 못 쓸 카드를 골라 버리세요."),
  ask("drop", "뽑은 카드까지 보고 <b>한 장을 버려요.</b> 카드를 꾹 눌러 위로 끌어도 돼요."),
  ask("take", "평판이 닿는 진열대 카드를 가지거나 덱에서 뽑아요. 카드를 <b>꾹 눌러 위로 끌어</b> 가져오세요.", SHELF),
  ask("snap", "진열대의 <b>아무 카드나</b> 한 장 가져와요. 평판이 안 닿는 카드도 괜찮아요.", SHELF),
  ask("show", "덱에서 본 카드 가운데 마음에 드는 것을 가져요. 나머지는 버려져요."),
  ask("up", "행동 카드를 강화하면 <b>끝까지 더 세져요.</b> 큰 동물은 동물 강화가, 협력 동물원 세 곳째는 협회 강화가 있어야 해요."),
  ask("tile", "보전이나 평판이 높아져 상을 받아요. 진열된 보상은 <b>먼저 온 사람</b>만 가질 수 있어요."),
  ask("final", "나만 보는 마지막 목표예요. 이루기 어려운 것을 버리세요. 끝날 때 보전을 4까지 얻어요."),
  ask("build", "건물 하나를 <b>공짜로</b> 지어요. 노란 그림자를 손가락으로 끌어 옮기고 짓기를 누르세요.", ".z-zoo .z-map"),
  ask("put", "들어 올린 건물을 새 자리에 놓아요. 그림자를 끌어 옮기세요.", ".z-zoo .z-map"),
  ask("move", "옮기고 싶은 건물을 누르면 다음에 새 자리를 골라요. 안 옮겨도 괜찮아요.", ".z-zoo .z-map"),
  ask("cutdown", "빈 일반 우리 하나를 없애고 지은 값을 돌려받아요. 그 땅에 다시 지을 수 있어요.", ".z-zoo .z-map"),
  ask("grow", "일반 우리 하나를 한 칸 넓혀요. 동물이 살고 있으면 매력 2도 얻어요.", ".z-zoo .z-map"),
  ask("posture", "매점이나 쉼터를 공짜로 지어요. 매점은 휴식마다 돈을, 쉼터는 바로 매력 1을 줘요."),
  ask("partner", "협력 동물원을 맺으면 그 대륙의 표시 하나가 생기고, 그 대륙 동물이 돈 3 싸져요."),
  ask("uni", "대학은 연구 표시와 평판을 줘요. 도서관 대학은 손패를 5장까지 늘려 줘요."),
  ask("boost", "방금 쓴 행동 카드를 1번이나 5번 자리로 옮길 수 있어요. 5번이면 다음에 가장 세게 써요."),
  ask("clever", "행동 카드 하나를 1번 자리로 보내요. 그러면 그 왼쪽에 있던 카드들이 세져요."),
  ask("mult", "배수 표식을 놓은 행동은 다음에 <b>한 번 더</b> 할 수 있어요. 휴식이 오면 사라져요."),
  ask("pilfer", "이웃의 동물이 슬쩍하러 왔어요! 무엇을 줄지는 내가 골라요. 손패는 무작위로 한 장이 나가요."),
  ask("trade", "힘 토큰 1개와 돈 5를 맞바꿀 수 있어요."),
  ask("fame", "힘 토큰이나 돈을 내고 평판을 올려요. 평판이 높으면 진열대에서 더 멀리까지 닿아요."),
  ask("treat", "돈 2로 매력 1을 살 수 있어요."),
  ask("gift", "돈을 내고 보전 1을 얻어요. 누가 기부할 때마다 값이 비싸져요."),
  ask("based", "쓰지 않던 기본 보전 사업 하나를 손으로 가져와요. 내 표시와 맞는 것이 좋아요."),
  ask("shift", "일하러 간 직원 한 명을 바로 불러와요. 같은 일을 또 하고 싶을 때 좋아요."),
  ask("waza", "고른 크기의 동물을 들일 때마다 매력을 더 받지만, 다른 쪽 크기는 이제 들일 수 없어요. 신중히 고르세요."),
  ask("bonus", "지도의 칸 보상 가운데 하나를 더 받아요."),
  ask("sell", "안 쓸 손패를 버리고 장마다 돈 4를 받아요."),
  ask("pouch", "손패를 새끼주머니에 품으면 장마다 매력 2를 얻어요. 품은 카드는 돌아오지 않아요."),
  ask("glide", "손패를 버리고 그 카드의 바다 표시마다 보상을 골라요."),
  ask("glided", "바다 표시 하나의 보상을 골라 주세요."),
  ask("harbor", "항구에서 손패 한 장을 팔아요. 차례마다 한 번 할 수 있어요."),
  ask("cut", "손패 한 장을 버리면 이번에 낼 후원 카드의 단계가 2 낮아져요."),
  ask("swap", "한 장을 버리고 후원 카드를 내는 특기예요. 먼저 버릴 카드를 고르세요."),
  ask("sun", "카드 한 장을 버리고 돈 4를 받아요."),
  ask("pick1", "손의 후원 카드 한 장을 버리고 다른 후원 카드를 찾아요."),
  ask("dig", "진열대 카드 한 장을 새 카드로 바꾸거나, 손패 한 장을 바꿔요. 이웃이 노리는 카드를 치울 수도 있어요."),
  ask("shark", "진열대의 동물을 버리고 그 매력의 절반을 얻어요. 이웃이 노리는 동물을 없애기에도 좋아요.", SHELF),
  ask("mark", "진열대 동물에 <b>내 표식</b>을 놓아요. 그 카드가 쓸려 가면 내 손으로 오고, 남이 가져가면 돈 2를 받아요.", SHELF),
  ask("market", "후원 행동이 아니어도 단계만큼 돈을 내고 후원 카드를 바로 낼 수 있어요.", HAND),
  ask("pet", "버린 카드 더미에서 농장 동물 한 장을 가져와요."),
  ask("movein", "새 특별관이 생겼어요. 일반 우리에 살던 동물을 옮기면 그 우리가 비어 다시 쓸 수 있어요."),
  ask("symb", "내 다른 바다 동물의 재주를 그대로 따라 해요. 어느 동물을 따라 할지 고르세요."),
  ask("symbone", "그 동물의 재주가 여럿이라 하나를 골라요."),
  ask("exped", "사람 후원 카드를 떠나보내면 보전 1을, 아니면 덱 3장에서 후원 카드를 찾아요."),

  /* 행동을 고른 뒤에 할 일 */
  { id: "extra-own", do: true, at: ".z-acts", when: (c) => my(c) && c.view.allow?.own != null, text: "이웃의 행동 카드를 내가 한 번 쓸 수 있어요! 쓰고 나면 그 카드가 이웃의 1번 자리로 가요." },
  { id: "extra", do: true, at: ".z-acts", when: (c) => my(c) && c.view.allow && !c.view.cur, text: "행동을 <b>한 번 더</b> 할 수 있어요. 밝은 행동 카드를 고르거나 하지 않기를 누르세요." },
  { id: "slot", do: true, at: WORK, when: (c) => doing("assoc")(c) && c.find(".z-level.on"), text: "표식을 하나 떼어 사업에 놓아요. 뗀 자리의 보상을 함께 받고, <b>휴식마다</b>라고 적힌 것은 계속 받아요." },
  { id: "house", do: true, at: ".z-zoo .pick", when: (c) => doing("animals")(c) && c.find(".z-zoo .pick"), text: "빛나는 우리를 누르면 그곳에 살아요. 딱 맞는 크기에 넣고 큰 우리는 아껴 두세요." },
  { id: "spin", do: true, at: ".z-zoo .ghost", when: (c) => doing("build")(c) && c.find(".z-zoo .ghost"), text: "노란 그림자를 <b>손가락으로 끌어</b> 자리를 정하고, 돌리기로 방향을 바꾼 뒤 <b>짓기</b>를 누르세요. 그림이 있는 칸을 덮으면 보상을 받아요." },
  { id: "more", do: true, at: WORK, when: (c) => my(c) && c.view.cur?.did.length, text: "힘이 남아서 이어 할 수 있어요. 그만하려면 <b>마치기</b>를 누르세요." },
  { id: "do-cards", do: true, at: WORK, when: doing("cards"), text: "힘만큼 덱에서 카드를 뽑아요. 힘이 모자라지 않으면 진열대 카드를 꾹 눌러 가져올 수도 있어요. 휴식이 2칸 다가와요." },
  { id: "do-animals", do: true, at: ".z-card.glowing", when: (c) => doing("animals")(c) && c.find(".z-card.glowing"), text: "빛나는 동물을 <b>꾹 눌러 우리로 끌어다</b> 놓으세요. 살짝 누르면 자세히 볼 수 있어요." },
  { id: "no-animals", do: true, at: WORK, when: doing("animals"), text: "지금 들일 수 있는 동물이 없어요. 카드를 누르면 무엇이 모자란지 보여요. 취소하고 다른 행동을 해도 돼요." },
  { id: "do-sponsors", do: true, at: WORK, when: doing("sponsors"), text: "힘이 카드의 숫자 이상이면 후원 카드를 내요. 낼 것이 없으면 <b>돈을 받고</b> 휴식을 그만큼 당겨요." },
  { id: "do-assoc", do: true, at: ".z-tasks", when: doing("assoc"), text: "동그라미 숫자만큼의 힘으로 일을 하나 해요. 직원 한 명이 가고 휴식 때 돌아와요. 같은 일을 또 하려면 두 명이 필요해요." },

  /* 처음 일어난 일 */
  { id: "last", at: ".z-break", when: (c) => playing(c) && c.view.last !== null, text: "마지막 바퀴예요! 남은 한 번으로 매력이나 보전을 가장 많이 올리세요. 돈은 점수가 되지 않아요." },
  told("robbed", "rob", "이웃의 동물에게 슬쩍당했어요. 매력이나 보전이 가장 높으면 표적이 돼요.", ".z-people", (e, c) => e.v === c.seat),
  told("rob", "rob", "슬쩍하기에 성공했어요. 무엇을 줄지는 상대가 골랐어요.", ".z-people", own),
  { id: "venom", at: ".z-curse", when: (c) => playing(c) && me(c).venom.length, text: "☠️ 독이 묻었어요. 그 행동을 쓸 때까지 <b>차례마다 돈 2</b>를 내요. 휴식이 와도 풀려요." },
  { id: "tight", at: ".z-curse", when: (c) => playing(c) && Object.values(me(c).tight).some(Boolean), text: "⛓️ 조여서 그 행동의 힘이 2 줄었어요. 그 행동을 한 번 쓰거나 휴식이 오면 풀려요." },
  { ...told("curse-foe"), at: ".z-people", saw: (c) => ev(c, "venom", (e) => own(e, c)) || ev(c, "tight", (e) => own(e, c)), text: "나보다 앞선 이웃의 행동이 어려워졌어요. 매력이 5보다 낮은 이웃은 당하지 않아요." },
  { id: "mult", at: ".z-curse", when: (c) => playing(c) && Object.values(me(c).mult).some(Boolean), text: "✖2 표식이 있는 행동은 쓰고 나서 바로 한 번 더 할 수 있어요." },
  told("sick", "sick", "독 때문에 돈을 냈어요. 독이 묻은 행동을 얼른 써서 푸세요.", "[data-res=money]", own),
  told("wave", "wave", "물결 카드가 나와 진열대 맨 앞 카드가 쓸려 갔어요.", SHELF),
  { id: "marks", at: ".z-mark", when: (c) => playing(c) && Object.keys(c.view.marks).length && c.find(".z-mark"), text: "이름이 적힌 카드는 표식이 놓인 카드예요. 다른 사람이 가져가면 표식 주인이 돈 2를 받아요." },
  told("break", "break", "휴식이 끝났어요. 매력만큼 돈을 받고 직원이 돌아왔어요. 진열대 맨 앞 두 장도 새 카드로 바뀌었어요.", "[data-res=money]"),
  { id: "break-soon", at: ".z-break", when: (c) => pick(c) && c.view.brkmax - c.view.brk <= 2, text: "휴식이 코앞이에요. 카드 행동이나 후원으로 돈을 받으면 휴식이 오고, 부른 사람은 힘 토큰 1개를 얻어요." },
  told("support", "support", "보전 사업을 도왔어요! 보전은 10까지 1이 총점 2점, 그 뒤로는 3점이에요.", "[data-res=cons]", own),
  told("foe-support", "support", "이웃이 보전 사업의 한 단계를 차지했어요. 그 단계는 이제 쓸 수 없으니 노리던 사업이면 서두르세요.", ".z-people", (e, c) => !own(e, c)),
  told("release", "release", "동물이 자연으로 돌아갔어요. 매력은 줄지만 우리가 비고 보전을 많이 얻어요.", ".z-zoo .z-map", own),
  told("donate", "donate", "기부해서 보전 1을 얻었어요. 누가 기부할 때마다 다음 값이 비싸져요.", "[data-res=cons]", own),
  told("partner", "partner", "협력 동물원이 생겨 그 대륙의 표시가 하나 늘고, 그 대륙 동물이 돈 3 싸졌어요.", ".z-zoo .z-facts", own),
  told("uni", "uni", "대학이 생겼어요. 두 번째 대학과 두 번째 협력 동물원 때는 행동 카드를 강화해요.", ".z-zoo .z-facts", own),
  told("up", "up", "행동 카드가 강화돼 ★이 붙었어요. 누르면 새로 할 수 있는 일이 보여요.", ".z-act.up", own),
  told("foe-play", "play", "이웃이 새 카드를 냈어요. 맨 위 이름을 누르면 그 사람의 동물원을 볼 수 있어요.", ".z-people", (e, c) => !own(e, c)),
  told("sponsor", "play", "후원 카드는 계속 내 앞에 남아요. 내 동물원 아래쪽에서 효과를 다시 볼 수 있어요.", ".z-mini", (e, c) => own(e, c) && e.card[0] === "s"),
  told("animal", "play", "새 가족이 왔어요! 카드의 표시는 보전 사업 조건에 쓰여요. 매력이 높을수록 휴식 때 돈을 많이 받아요.", "[data-res=appeal]", (e, c) => own(e, c) && e.card[0] === "a"),
  told("built", "build", "건물을 지었어요. 지도를 다 덮으면 매력 7을 얻어요. 강화 표시가 있는 보라 칸은 건설을 강화해야 지을 수 있어요.", ".z-zoo .z-map", own),
  { id: "kiosk", at: ".z-zoo .shop", when: (c) => playing(c) && me(c).build.some((b) => b.k === "kiosk"), text: "매점은 휴식마다 맞닿은 건물 하나에 돈 1을 벌어요. 빈 우리는 세지 않아요. 매점끼리는 3칸 이상 떨어져야 해요." },
  { id: "hall", at: ".z-zoo .hall", when: (c) => playing(c) && me(c).build.some((b) => KINDS[b.k].hold), text: "특별관에는 맞는 동물이 여러 마리 함께 살아요. 아래 숫자가 남은 자리예요." },
  { id: "aqua", at: ".z-zoo .sea", when: (c) => playing(c) && me(c).build.some((b) => b.k.startsWith("aqua")), text: "수족관에는 바다 동물이 함께 살고, 지으면 물 표시도 하나 생겨요." },
  told("token", "token", "행동 대신 힘 토큰을 얻었어요. 다음 행동에 보태면 하나에 힘 1이 늘어요. 다섯 개까지 모아요.", "[data-res=x]", own),
  { id: "rep9", at: "[data-res=rep]", when: (c) => playing(c) && me(c).rep === 9 && !me(c).up.includes("cards"), text: "평판은 여기서 멈춰요. 카드 행동을 강화하면 9를 넘어 15까지 올라가요." },
  { id: "foe-near", at: ".z-people", when: (c) => playing(c) && c.view.players.some((p, s) => s !== c.seat && p.score >= c.view.goal - 20), text: "이웃이 목표에 가까워졌어요. 곧 끝날 수 있으니 큰돈을 아끼지 말고 점수로 바꾸세요." },
  { id: "my-near", at: ".z-people", when: (c) => playing(c) && me(c).score >= c.view.goal - 20, text: "목표가 눈앞이에요! 마지막 목표까지 확인하고 가장 유리할 때 끝내세요." },
  { id: "ten", at: ".z-goals", when: (c) => playing(c) && c.view.players.some((p) => p.cons >= 10) && c.find(".z-goals"), text: "누가 보전 10에 닿아 모두 마지막 목표를 한 장으로 줄였어요. 남은 목표를 노려 보세요." },

  /* 늘 맞는 것 */
  { id: "pick", do: true, at: ".z-acts", when: pick, text: "행동 카드 하나를 고르세요. <b>숫자가 클수록</b> 세게 할 수 있어요. 처음에는 건설로 우리부터 지으면 좋아요." },
  { id: "can", at: ".z-card.can", when: (c) => pick(c) && c.find(".z-card.can"), text: "연두 테두리는 <b>지금 바로 낼 수 있는 카드</b>예요. 꾹 눌러 끌면 행동까지 한 번에 해요." },
  { id: "tabs", at: ".z-tabs", when: (c) => pick(c) && c.find(".z-tabs"), text: "여기서 내 동물원, 손패와 진열대, 협회와 보전 사업을 오가요." },
  { id: "shelf", at: SHELF, when: (c) => my(c) && c.find(SHELF), text: "진열대는 모두가 함께 써요. 평판이 오르면 더 뒤쪽 카드까지 닿아요." },
  { id: "lock", at: ".z-token", when: (c) => my(c) && c.view.players.length === 2 && c.find(".z-token"), text: "두 사람이 할 때는 기본 사업마다 한 단계가 🔒로 막혀 있어요." },
  { id: "goals", at: ".z-goals", when: (c) => my(c) && c.find(".z-goals"), text: "나만 보는 마지막 목표예요. 끝날 때 이룬 만큼 보전을 얻으니 미리 눈여겨보세요." },
  { id: "x", at: ".z-step", when: (c) => my(c) && !c.view.cur && me(c).x && c.find(".z-act.on") && c.find(".z-step:not(:disabled)"), text: "＋를 누르면 힘 토큰을 보태 이번 행동을 더 세게 해요." },
  { id: "sides", at: ".z-sides", when: (c) => my(c) && c.view.me.sides?.length && c.find(".z-sides"), text: "차례 중에 덤으로 할 수 있는 일이에요. 행동을 쓰지 않아요." },
  { id: "tok", at: ".z-zoo .z-facts", when: (c) => my(c) && Object.values(me(c).tok).some(Boolean) && c.find(".z-zoo .z-facts"), text: "🎟️ 표는 필요할 때 한 번 쓰는 도움이에요. 조건이나 표시가 하나 모자랄 때 저절로 쓰이는 것도 있어요." },
  { id: "wild", at: ".z-zoo .z-facts", when: (c) => my(c) && Object.values(me(c).wild).some(Boolean) && c.find(".z-zoo .z-facts"), text: "만능 표식은 기본 보전 사업에서 모자란 표시 하나를 대신해요." },
  { id: "special", at: ".z-zoo .z-facts .z-chip", when: (c) => my(c) && me(c).variants.length && c.find(".z-zoo .z-facts .z-chip"), text: "✨는 내 특기 행동이에요. 누르면 무엇이 다른지 다시 읽을 수 있어요." },
  { id: "income", at: ".z-zoo .z-facts", when: (c) => my(c) && c.view.players[c.seat].income > 8 && c.find(".z-zoo .z-facts"), text: "휴식 수입은 다음 휴식 때 받을 돈이에요. 매력과 매점으로 늘어나요." },
  { id: "poor", at: "[data-res=money]", when: (c) => pick(c) && me(c).money < 6, text: "돈이 얼마 없어요. 후원 행동으로 돈을 받거나 휴식을 앞당기세요." },
];
// 할 일이 아닌 설명은 내가 무언가를 고르는 중에는 비켜 있는다
for (const t of tips) {
  const was = t.when;
  if (!t.do && t.id !== "end" && t.id !== "x" && t.id !== "sides") t.when = (c) => !c.view.me?.ask && !c.find(".z-sheet, .placing") && (t.saw || c.find(t.at)) && was(c);
}

export const turn = (view) => (view.phase === "play" && !view.over ? view.turn : null);

const last = (w) => (w.charCodeAt(w.length - 1) - 44032) % 28;
const obj = (w) => `${w}${/[가-힣]$/.test(w) && last(w) ? "을" : "를"}`;
const SAY = {
  move: (e) => `${ACTIONS[e.a].name} 행동을 해요 (힘 ${e.power})`, build: (e) => `${obj(KINDS[e.kind].name)} 지었어요`,
  play: (e) => `${obj(CARDS[e.card].name)} ${CARDS[e.card].t === "animal" ? "들였어요" : "후원으로 받았어요"}`, take: (e) => `진열대에서 ${obj(CARDS[e.card].name)} 가져갔어요`,
  partner: (e) => `${ICON[e.land]} 협력 동물원을 맺었어요`, uni: (e) => `${obj(UNIS[e.uni].name)} 얻었어요`, support: (e) => `${obj(CARDS[e.card].name)} 도와 보전 ${e.n}${/[013678]$/.test(e.n) ? "을" : "를"} 얻었어요`,
  donate: () => "기부해 보전 1을 얻었어요", token: () => "행동 대신 힘 토큰을 받았어요", up: (e) => `${ACTIONS[e.a].name} 행동을 강화했어요`, mark: (e) => `${CARDS[e.card].name}에 표식을 놓았어요`,
  tile: (e) => `보상을 골랐어요: ${e.tile === "money" ? "돈 5" : e.tile === "appeal" ? "매력 1" : tile(e.tile)}`,
};
const WEIGHT = ["support", "play", "up", "partner", "uni", "build", "take", "donate", "token", "mark", "tile", "move"];  // 여럿이면 중요한 것부터 둘
const PLACE = { support: "who", take: ".shelf", mark: ".shelf" };

// 이웃이 한 일을 한 줄로. 휴식, 마지막 바퀴, 목표 직전은 모두에게 크게
export function news(before, view, { who, name, seat }) {
  if (view.n < before.n || view.phase === "start") happened.clear();
  for (const t of tips) if (t.saw?.({ view, seat })) happened.add(t.id);
  const out = [], seen = view.ev.filter((e) => e.s !== undefined && SAY[e.k]);
  for (const s of new Set(seen.map((e) => e.s))) {
    const all = seen.filter((e) => e.s === s), real = all.filter((e) => e.k !== "move");  // 무엇을 했는지 보이면 행동 이름은 뺀다
    const mine = (real.length ? real : all).sort((a, b) => WEIGHT.indexOf(a.k) - WEIGHT.indexOf(b.k)).slice(0, 2);
    mine.reverse().forEach((e, i) => out.push({ seat: s, text: `${who(s)} ${SAY[e.k](e)}`, at: PLACE[e.k] === ".shelf" ? ".shelf" : `[data-who="${s}"]`, after: 150 + i * 700 }));
  }
  const lines = out.slice(0, 4);
  if (view.ev.some((e) => e.k === "break")) lines.push({ big: true, text: "☕ 휴식 시간", sub: "매력만큼 돈을 받고 직원이 돌아왔어요" });
  const end = view.ev.find((e) => e.k === "last");
  if (end && !view.over) lines.push({ big: true, text: "마지막 바퀴!", sub: end.s === undefined ? "한 번씩만 더 해요" : `${who(end.s)} 목표에 닿았어요` });
  else if (!view.over && view.last === null) view.players.forEach((p, s) => {
    if (p.score >= view.goal - 12 && before.players[s].score < view.goal - 12) lines.push({ big: true, text: `${name(s)}님, 목표 코앞!`, sub: `총점 ${p.score} / ${view.goal}` });
  });
  return lines;
}
