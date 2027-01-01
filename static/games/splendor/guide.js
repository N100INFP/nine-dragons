// 용궁 보물전의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { burst, buzz, fly, pop, sfx } from "/static/fx.js";
import { defs } from "./art.js";
import { createDrag } from "./drag.js";
import { GOODS, LABEL, SHELF, art, card, icon } from "./game.js";

export const core = [
  "차례마다 <b>하나만</b> 해요: 보석 가져오기, 보물 얻기, 보물 찜하기.",
  "보석을 모아 값을 치르면 보물을 얻어요. 보물은 <b>다음 보물의 값을 깎아</b> 줘요.",
  "살 수 있는 보물은 <b>금빛으로 빛나요.</b> 꾹 눌러 내 자리로 끌어오세요.",
  "누군가 <b>15점</b>이 되면 그 라운드까지만 하고, 가장 높은 사람이 이겨요.",
];

/* 튜토리얼 장면 */
const board = (stage, ...kids) => {
  const b = el("div", "t-game t-lesson", ...kids);
  stage.append(art("", defs), b);
  return b;
};
const scene = (...a) => { board(...a); };  // show가 돌려주는 값은 치우는 함수로 쓰인다
const show = (c, opts) => card(c, opts).cloneNode(true);  // 누르면 열리는 자세히 보기는 떼어 낸다
const amt = (g, n, cls = "") => el("span", `t-amt ${cls}`, icon(g), el("b", "", n));
const have = (g, n, off = 0) => {
  const e = el("span", `t-have ${g}${n || off ? "" : " none"}`, icon(g), el("b", "", n), off > 0 && el("em", "", `+${off}`));
  e.dataset.have = g;
  return e;
};
const shelf = (...kids) => el("div", "t-mine", ...kids);
const RING = { id: "a", tier: 0, item: 0, good: "coral", points: 0, name: "산호 가락지", cost: { jade: 1, amber: 1, pearl: 1 } };
const LACE = { id: "b", tier: 1, item: 1, good: "amethyst", points: 2, name: "자수정 목걸이", cost: { coral: 3, pearl: 2 } };
const CROWN = { id: "c", tier: 2, item: 2, good: "jade", points: 5, name: "비취 왕관", cost: { amber: 4, coral: 3, amethyst: 7 } };

function tryGather(stage, done) {
  const got = [], mine = GOODS.map((g) => have(g, 0));
  const piles = GOODS.map((g, k) => {
    const b = button("", `t-pile ${g}`, async () => {
      if (got.includes(g) || got.length === 3) return;
      got.push(g);
      b.classList.add("on");
      sfx("pick");
      buzz(8);
      if (got.length < 3) return;
      await Promise.all(got.map((x, i) => fly(icon(x), piles[GOODS.indexOf(x)], mine[GOODS.indexOf(x)], { delay: i * 90, scope: stage, wrap: "t-game" })));
      got.forEach((x) => {
        const cell = mine[GOODS.indexOf(x)];
        cell.classList.remove("none");
        cell.querySelector("b").textContent = 1;
        pop(cell);
      });
      sfx("coin");
      done(`${got.map((x) => LABEL[x]).join(", ")} 보석을 얻었어요. 진짜 판에서는 셋을 고른 뒤 "가져오기"를 눌러요.`);
    });
    b.append(icon(g), el("small", "", LABEL[g]));
    return b;
  });
  board(stage, el("div", "t-pantry five", ...piles), shelf(el("small", "", "내 보석"), el("div", "t-goods five", ...mine)));
}

function tryDrag(stage, done) {
  const node = show(RING, { ready: true }), paid = ["jade", "amber", "pearl"];
  node.dataset.card = RING.id;
  const cells = GOODS.map((g) => have(g, paid.includes(g) ? 1 : 0));
  const home = shelf(el("small", "", "내 자리"), el("div", "t-goods five", ...cells)), layer = el("div", "t-fx");
  const b = board(stage, el("div", "t-one", node), home);
  stage.append(layer);
  const drag = createDrag({
    stage: b, layer, h: el, home: () => home,
    zones: () => [{ act: "open", ok: true, title: "여기에 놓아 얻기", more: el("span", "t-cost", ...paid.map((g) => amt(g, 1))) }],
    drop: async () => {
      node.style.visibility = "hidden";
      for (const g of paid) { const c = cells[GOODS.indexOf(g)]; c.querySelector("b").textContent = 0; c.classList.add("none"); }
      const mark = cells[GOODS.indexOf("coral")];
      mark.classList.remove("none");
      mark.append(el("em", "", "+1"));
      burst(mark, { colors: ["#ffe08a", "#fff", "#8ff3ff"], count: 18, spread: 80 });
      pop(mark);
      done("산호 가락지를 얻었어요! +1은 앞으로 산호 값을 늘 하나씩 깎아 준다는 뜻이에요.");
      return true;
    },
  });
  return () => drag.destroy();
}

export const tutorial = [
  {
    title: "바닷속 궁전의 보석들", text: "비취, 호박, 진주, 산호, 자수정을 모아요. <b>여의주</b>는 어떤 보석으로도 쓸 수 있는 특별한 구슬이에요.",
    show: (stage) => scene(stage, el("div", "t-gems", ...[...GOODS, "orb"].map((g) => el("span", "", icon(g), LABEL[g])))),
  },
  {
    title: "보물 카드 읽기", text: "왼쪽 위는 <b>점수</b>, 오른쪽 위는 이 보물이 <b>깎아 주는 보석</b>, 아래는 <b>값</b>이에요.",
    show: (stage) => scene(stage, el("div", "t-read", el("b", "", "5점"), show(CROWN), el("b", "", "비취 값 1개 할인"), el("b", "", "값"))),
  },
  { title: "보석 가져오기", text: "서로 다른 보석 3개를 가져와요. <b>세 가지를 눌러 보세요.</b>", task: true, show: tryGather },
  { title: "끌어와서 얻기", text: "값을 치를 수 있는 보물은 금빛으로 빛나요. <b>카드를 꾹 눌러 아래 내 자리로 끌어다 놓아 보세요.</b>", task: true, show: tryDrag },
  {
    title: "보물이 보물을 부르기", text: "산호 보물이 3개면 산호 3개 값이 공짜예요. <b>초록 숫자</b>는 이미 낼 수 있는 몫이니, 진주 2개만 더 모으면 돼요.",
    show: (stage) => {
      const me = { goods: Object.fromEntries(GOODS.map((g) => [g, 0])), discount: Object.fromEntries(GOODS.map((g) => [g, g === "coral" ? 3 : 0])) };
      scene(stage, el("div", "t-one", show(LACE, { me })), shelf(el("small", "", "내 자리"), el("div", "t-goods five", ...GOODS.map((g) => have(g, 0, me.discount[g])))));
    },
  },
  {
    title: "찜하기와 여의주", text: "탐나지만 아직 비싼 보물은 <b>파란 칸</b>에 놓아 찜해요. 나만 얻을 수 있게 되고 여의주도 하나 받아요. 찜은 3장까지예요.",
    show: (stage) => scene(stage, el("div", "t-one", show(CROWN)), el("div", "t-zone keep", el("b", "", "찜해 두기"), el("span", "t-cost", "+", icon("orb")))),
  },
  {
    title: "손님과 마지막 라운드", text: "보물을 종류별로 갖추면 손님이 찾아와 <b>3점</b>을 줘요. 누군가 15점이 되면 그 라운드를 마치고 점수를 견줘요.",
    show: (stage) => scene(stage, el("div", "t-guests one", el("div", "t-guest", el("span", "t-face", "🐢"), el("b", "t-pt", "3"), el("span", "t-name", "거북 재상"),
      el("span", "t-cost", amt("jade", 3, "done"), amt("amber", 3), amt("pearl", 2))))),
  },
];

/* 처음 나오는 상황마다 한 번씩 */
const me = ({ view, seat }) => view.players[seat];
const total = (p) => Object.values(p.goods).reduce((a, b) => a + b, 0);
const mine = ({ view, seat }) => seat !== null && !view.over && view.turn === seat;
const free = (c) => mine(c) && !c.view.returning && !c.view.choosing.length && !c.find(".t-sheet, .t-zones");
const watch = ({ view, seat }) => seat !== null && !view.over && view.turn !== seat;  // 지난 일은 남의 차례에 알려, 내 차례를 가리지 않는다
const others = ({ view, seat }) => view.players.filter((_, i) => i !== seat);
const name = ({ view, room }, test) => room.players[view.players.findIndex(test)].name;

export const tips = [
  { id: "over", at: ".t-bar", when: (c) => c.view.over, text: "판이 끝났어요. 점수가 가장 높은 사람이 이기고, 같으면 보물을 적게 얻은 사람이 이겨요." },
  { id: "return", do: true, at: ".t-dock .t-goods", when: (c) => mine(c) && c.view.returning > 0, text: "보석은 10개까지만 가질 수 있어요. 내 보석에서 덜 필요한 것을 눌러 고르고 <b>돌려놓기</b>를 누르세요." },
  { id: "choose", do: true, at: ".t-act", when: (c) => mine(c) && c.view.choosing.length > 0, text: "찾아올 수 있는 손님이 여럿이에요. 이번에는 한 명만 맞이해요. 다음 차례에 또 올 수 있어요." },
  { id: "stuck", do: true, at: ".t-act", when: (c) => mine(c) && c.view.stuck, text: "지금은 가져올 것도 얻을 것도 없어요. 쉬어 가기를 누르세요." },
  { id: "last", at: ".t-player.turn", when: (c) => !c.view.over && c.view.players.some((p) => p.points >= c.view.goal), text: (c) => `${name(c, (p) => p.points >= c.view.goal)}님이 ${c.view.goal}점을 모았어요! 이번 라운드가 마지막이에요. 남은 사람은 한 번씩만 더 해요.` },
  { id: "sheet", do: true, at: ".t-sheet .t-act", when: (c) => mine(c) && c.find(".t-sheet"), text: "카드를 짧게 누르면 자세히 볼 수 있어요. 끌지 않고 여기 단추로 얻거나 찜해도 돼요." },
  { id: "myguest", at: ".t-dock strong", when: (c) => watch(c) && me(c).guests.length > 0, text: "손님이 찾아와 3점을 줬어요! 손님은 바라는 보물을 갖추면 저절로 와요." },
  { id: "theirguest", at: ".t-guests", when: (c) => watch(c) && others(c).some((p) => p.guests.length), text: "다른 사람이 손님을 맞이했어요. 손님은 한 번 가면 다시 오지 않으니 먼저 갖추는 사람이 임자예요." },
  { id: "bought", at: ".t-dock .t-have em", when: (c) => watch(c) && me(c).menus.length > 0, text: "첫 보물이에요! <b>+1</b>은 그 보석 값을 앞으로 늘 하나씩 깎아 준다는 뜻이에요. 쓰고도 없어지지 않아요." },
  { id: "kept", at: ".t-kept", when: (c) => watch(c) && me(c).kept.length > 0, text: "찜한 보물은 여기에 있어요. 나만 얻을 수 있고, 값이 모이면 똑같이 끌어와서 얻어요." },
  { id: "orb", at: '.t-dock [data-have="orb"]', when: (c) => watch(c) && me(c).goods.orb > 0, text: "여의주를 얻었어요. 보물을 얻을 때 모자란 보석을 저절로 대신해요." },
  { id: "got", at: ".t-dock .t-goods", when: (c) => watch(c) && total(me(c)) > 0, text: "내 보석은 여기에 모여요. 이 보석으로 위에 펼쳐진 보물의 값을 치러요." },
  { id: "near", at: ".t-player.turn", when: (c) => !c.view.over && c.view.players.some((p) => p.points >= c.view.goal - 3) && !c.view.players.some((p) => p.points >= c.view.goal), text: (c) => `${name(c, (p) => p.points >= c.view.goal - 3)}님이 ${c.view.goal}점에 가까워졌어요. 곧 끝날 수 있으니 점수가 큰 보물을 노려 보세요.` },
  { id: "take", do: true, at: ".t-act .primary", when: (c) => free(c) && c.find(".t-pile.on") && c.find(".t-act .primary:enabled"), text: "다 골랐어요. <b>가져오기</b>를 누르면 내 보석이 되고 차례가 끝나요." },
  { id: "more", do: true, at: ".t-pantry", when: (c) => free(c) && c.find(".t-pile.on") && !c.find(".t-act .primary:enabled"), text: "<b>서로 다른 보석 3개</b>를 고르세요. 아니면 같은 보석을 한 번 더 눌러 <b>2개</b>를 가져와도 돼요." },
  { id: "ready", do: true, at: ".t-card.ready", when: (c) => free(c) && !c.find(".t-pile.on") && c.find(".t-card.ready"), text: "빛나는 보물은 지금 얻을 수 있어요. <b>꾹 눌러서</b> 아래 노란 칸으로 끌어다 놓으세요." },
  { id: "gather", do: true, at: ".t-pantry", when: (c) => free(c) && total(me(c)) === 0, text: "내 차례예요. 먼저 보석을 모아요. 얻고 싶은 보물의 값을 보고 <b>필요한 보석을 누르세요.</b>" },
  { id: "full", at: ".t-dock .t-goods", when: (c) => free(c) && total(me(c)) >= 8, text: "보석이 많아졌어요. 차례를 마칠 때 10개를 넘으면 돌려놓아야 하니, 슬슬 보물을 얻거나 찜해 보세요." },
  { id: "done", at: ".t-shelves .t-amt.done", when: (c) => free(c) && c.find(".t-shelves .t-amt.done"), text: "<b>초록 숫자</b>는 내가 이미 낼 수 있는 몫이에요. 흰 숫자만 더 모으면 그 보물을 얻을 수 있어요." },
  { id: "keptfull", at: ".t-kept", when: (c) => free(c) && me(c).kept.length === 3, text: "찜이 3장 모두 찼어요. 하나를 얻어야 새로 찜할 수 있어요." },
  { id: "empty", at: ".t-pantry", when: (c) => free(c) && GOODS.some((g) => c.view.supply[g] === 0), text: "다 떨어진 보석이 있어요. 누군가 보물을 얻어 값을 치르면 그 보석이 다시 채워져요." },
  { id: "noorb", at: '[data-pile="orb"]', when: (c) => free(c) && c.view.supply.orb === 0, text: "여의주가 다 떨어졌어요. 지금 찜하면 보물만 맡아 두고 여의주는 받지 못해요." },
  { id: "few", at: ".t-pantry", when: (c) => free(c) && GOODS.some((g) => c.view.supply[g] > 0 && c.view.supply[g] < 4), text: "남은 수가 4개보다 적은 보석은 한꺼번에 2개를 가져올 수 없어요. 서로 다른 것으로 골라 주세요." },
  { id: "theirkeep", at: ".t-others", when: (c) => watch(c) && others(c).some((p) => p.kept.length), text: "다른 사람이 보물을 찜했어요. 찜한 보물은 그 사람만 얻을 수 있어요. 나도 탐나는 것을 먼저 찜할 수 있어요." },
  { id: "theirbuy", at: ".t-others", when: (c) => watch(c) && others(c).some((p) => p.menus.length), text: "다른 사람이 보물을 얻었어요. 이 칸에서 모두의 점수와 보석, 할인(+)을 볼 수 있어요." },
  { id: "keep", at: ".t-deck", when: (c) => free(c) && c.view.round >= 3 && !me(c).kept.length, text: "지금 못 사도 탐나는 보물은 끌어와 <b>파란 칸</b>에 찜하세요. 이 더미를 끌어오면 안 보이는 맨 위 장을 찜해요." },
  { id: "guests", at: ".t-guests", when: (c) => free(c) && c.view.round >= 2, text: "손님들이에요. 적힌 보석 색의 <b>보물 카드</b>를 그만큼 모으면 찾아와서 3점을 줘요. 보석이 아니라 보물을 세요." },
  { id: "tiers", at: ".t-shelves", when: (c) => free(c) && c.view.round >= 2, text: "아래 줄은 싸고, 위 줄은 비싸지만 점수가 커요. 싼 보물로 할인을 모은 뒤 위로 올라가 보세요." },
  { id: "watch", at: ".t-player.turn", when: watch, text: "테두리가 빛나는 사람의 차례예요. 무엇을 가져가는지 보면 어떤 보물을 노리는지 알 수 있어요." },
];

/* 남의 행동 */
export function news(before, view, { who, name: nameOf }) {
  const from = before.log.at(-1)?.n ?? -1;
  const list = (goods) => goods.map((g) => LABEL[g]).join(", ");
  const lines = view.log.filter((e) => e.n > from).map((e) => {
    const w = who(e.seat), at = `[data-seat="${e.seat}"]`;
    const text = {
      gather: () => `${w} ${list(e.goods)} 보석을 가져갔어요`,
      return: () => `${w} ${list(e.goods)} 보석을 돌려놓았어요`,
      open: () => `${w} ${e.card} 보물을 얻었어요`,
      keep: () => `${w} ${e.card ?? `${SHELF[e.tier]} 더미의 한 장`}${e.card ? " 보물" : ""}을 찜했어요`,
      guest: () => `${w} 손님 ${e.name}에게 3점을 받았어요`,
      pass: () => `${w} 쉬어 갔어요`,
    }[e.type]();
    return { seat: e.seat, text, at };
  });
  // 승부처: 누군가 목표 점수가 된 순간은 모두에게 크게 알린다.
  const top = view.players.findIndex((p) => p.points >= view.goal);
  if (!view.over && top >= 0 && before.players.every((p) => p.points < view.goal)) {
    lines.push({ big: true, text: "마지막 라운드!", sub: `${nameOf(top)}님이 ${view.goal}점을 모았어요` });
  }
  return lines;
}
