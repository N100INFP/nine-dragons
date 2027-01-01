// 낙타와 양탄자의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { sfx } from "/static/fx.js";
import { RUGS } from "./art.js";
import { createBoard, rolled, same } from "./board.js";
import { LAY, SETTLE, dieTime, gauge, throwDie, timeOf, unroll } from "./motion.js";

export const core = [
  "낙타를 돌리고 주사위를 던져요. <b>남의 양탄자에 멈추면 자릿값</b>을 내요.",
  "자릿값은 그 자리와 <b>이어진 같은 색 칸 수</b>예요.",
  "그다음 낙타 옆에 <b>내 양탄자를 한 장</b> 깔아요. 남의 것을 덮어도 돼요.",
  "마지막에 <b>금화 + 보이는 내 양탄자 칸</b>이 가장 많은 사람이 이겨요.",
];

// 튜토리얼 장면. 게임판과 같은 판을 작게 쓴다.
function scene(stage, camel, rugs = []) {
  const market = createBoard();
  stage.append(market.node);
  market.lay(rugs);
  market.put(camel);
  return market;
}
const badge = (market, cell, n, rent) => market.mark(cell, "stop", el("b", "", n), rent && el("span", "", `-${rent}`));
const LAND = [[1, [1, 4], [1, 5]], [1, [2, 4], [2, 5]], [1, [3, 2], [4, 2]]];

function trySteer(stage, done) {
  const market = scene(stage, [4, 3, 0], [[1, [3, 3], [2, 3]], [1, [1, 3], [1, 4]], [0, [4, 5], [4, 6]]]);
  const stops = { "-1": [[[4, 2]], [[4, 1]], [[4, 0]], [[5, 0]]], 0: [[[3, 3], 4], [[2, 3], 4], [[1, 3], 4], [[0, 3]]], 1: [[[4, 4]], [[4, 5]], [[4, 6]], [[3, 6]]] };
  const draw = (way) => { market.marks.replaceChildren(); stops[way].forEach(([cell, rent], i) => badge(market, cell, i + 1, rent)); };
  draw(0);
  const ways = el("div", "ways");
  [[-1, "↰ 왼쪽"], [0, "그대로"], [1, "오른쪽 ↱"]].forEach(([way, text]) => {
    const b = button(text, `way${way ? "" : " on"}`, () => {
      sfx("pick");
      [...ways.children].forEach((x) => x.classList.toggle("on", x === b));
      market.turnTo(way, 220);
      draw(way);
      done(way === 0 ? "앞으로 가면 세 칸이나 남의 양탄자예요. 걸리면 4닢씩 내야 해요."
        : way === 1 ? "좋아요! 이쪽에는 내 양탄자가 있어요. 내 것 위에 멈추면 공짜예요."
          : "좋아요! 빈 바닥이라 돈을 내지 않아요.");
    });
    ways.append(b);
  });
  stage.append(ways);
}

function tryRoll(stage, done) {
  const market = scene(stage, [1, 2, 0]);
  const path = [[0, 2, 0, false], [0, 3, 2, true], [1, 3, 2, false]];
  let on = true;
  stage.append(gauge(async (power) => {
    throwDie(market.fx, 3, power, market.later);
    await market.wait(dieTime(power) + SETTLE);
    await market.walk([1, 2, 0], path, () => on);
    if (on) done("3칸 걸었어요! 시장 끝에서는 샛길을 돌아 옆줄로 들어와요. 샛길은 칸으로 세지 않아요.");
    return true;
  }));
  return () => { on = false; market.clear(); };
}

function showToll(stage) {
  const market = scene(stage, [2, 4, 0], LAND);
  [[2, 4], [1, 4], [2, 5], [1, 5]].forEach((cell, i) => market.later(500 + i * 350, () => { market.mark(cell, "toll", el("b", "", i + 1)); sfx("tick", 0.2 + i * 0.15); }));
  market.later(2100, () => { market.fx.append(el("div", "stamp", "자릿값 4닢")); sfx("coin"); });
  return market.clear;
}

function tryLay(stage, done) {
  const market = scene(stage, [3, 3, 0], [[1, [2, 3], [2, 4]], [0, [4, 4], [5, 4]]]);
  const places = [];
  for (const a of [[2, 3], [3, 4], [4, 3], [3, 2]]) for (const [r, c] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const b = [a[0] + r, a[1] + c];
    if (!same(b, [3, 3]) && !(same(a, [2, 3]) && same(b, [2, 4]))) places.push([a, b]);
  }
  const shine = () => places.flat().filter((x, i, all) => all.findIndex((y) => same(x, y)) === i).forEach((cell) => market.mark(cell, "open"));
  shine();
  const hand = el("div", "hand", rolled(0), el("span", "", "집어서 판에 놓기"));
  let used = false;
  market.carry(hand, 0, places, {
    scope: stage, allowed: () => !used,
    drop(pair) {
      used = true;
      hand.style.visibility = "hidden";
      market.ghost(0, null);
      market.marks.replaceChildren();
      const all = [[1, [2, 3], [2, 4]], [0, [4, 4], [5, 4]], [0, ...pair]], covered = pair.some((p) => same(p, [2, 3]) || same(p, [2, 4]));
      market.lay(all);
      unroll(market.cloths.lastChild, market.later, true);
      market.later(LAY, () => done(covered ? "상대의 양탄자를 반쯤 덮었어요. 상대의 칸은 줄고 내 칸은 늘었어요!"
        : pair.some((p) => Math.abs(p[0] - 4) + Math.abs(p[1] - 4) === 1 || Math.abs(p[0] - 5) + Math.abs(p[1] - 4) === 1) ? "내 양탄자와 이어졌어요. 넓게 이을수록 자릿값이 커져요!"
          : "잘 깔았어요! 내 것끼리 이으면 자릿값이 더 커져요."));
    },
  });
  stage.append(hand);
  return market.clear;
}

function showCover(stage) {
  const pair = (name, ok, rugs) => {
    const market = scene(el("div", "half"), [3, 2, 0], rugs);
    return el("figure", ok ? "yes" : "no", market.node, el("figcaption", "", `${ok ? "○" : "×"} ${name}`));
  };
  stage.append(el("div", "compare",
    pair("반만 덮기", true, [[1, [3, 3], [3, 4]], [0, [3, 3], [2, 3]]]),
    pair("통째로 덮기", false, [[1, [3, 3], [3, 4]], [0, [3, 3], [3, 4]]])));
}

function showScore(stage) {
  const row = (color, name, coins, cells, best) => {
    const patch = el("i", "patch");
    const li = el("li", best ? "best" : "", el("span", "", name), el("small", "", `금화 ${coins} + 양탄자 ${cells}칸`), el("b", "", `${coins + cells}점`));
    patch.style.setProperty("--c", RUGS[color].base);
    li.prepend(patch);
    return li;
  };
  stage.append(el("ol", "result", row(0, "나", 34, 15, true), row(1, "두부", 38, 9), row(2, "만두", 18, 17)));
}

export const tutorial = [
  {
    title: "양탄자 시장의 상인", text: "모두 <b>금화 30닢</b>으로 시작해요. 시장에 내 양탄자를 넓게 깔고, 그 위에 멈춘 사람에게 자릿값을 받으세요.",
    show: (stage) => { scene(stage, [3, 3, 0], [[0, [1, 1], [1, 2]], [0, [2, 1], [2, 2]], [1, [1, 4], [1, 5]], [1, [2, 5], [3, 5]], [2, [5, 1], [5, 2]], [2, [4, 2], [4, 1]], [3, [5, 4], [5, 5]], [3, [4, 4], [4, 5]]]); },
  },
  { title: "낙타를 돌려요", text: "내 양탄자는 빨간색이에요. 판의 숫자는 그만큼 나왔을 때 멈출 칸이고, 빨간 숫자는 낼 돈이에요. <b>방향을 바꿔 보세요.</b> 뒤로는 못 돌아요.", task: true, show: trySteer },
  { title: "주사위를 던져요", text: "1, 2, 2, 3, 3, 4가 있는 주사위예요. 막대가 움직일 때 <b>눌러서 던져 보세요.</b> 세기는 구르는 모습만 바꿔요.", task: true, show: tryRoll },
  { title: "남의 땅에는 자릿값", text: "멈춘 칸과 <b>옆으로 이어진 같은 색 칸</b>을 모두 세요. 떨어진 칸이나 대각선은 세지 않아요. 내 양탄자나 빈 바닥은 공짜예요.", show: showToll },
  { title: "양탄자를 깔아요", text: "자릿값을 냈으면 낙타 바로 옆에 한 장 깔아요. <b>말아 둔 양탄자를 끌어다 밝은 칸에 놓아 보세요.</b>", task: true, show: tryLay },
  { title: "덮을 수도 있어요", text: "남의 양탄자도 덮을 수 있어요. 다만 <b>한 장을 통째로</b> 덮을 수는 없어요.", show: showCover },
  { title: "누가 이기나요?", text: "양탄자를 모두 깔면 끝나요. <b>금화 1닢도, 보이는 양탄자 1칸도 1점</b>이에요. 도중에 자릿값을 다 못 내면 탈락하니 조심하세요.", show: showScore },
];

const last = ({ view }) => view.events.at(-1) ?? {};
const rolled1 = (c) => last(c).type === "roll";
const laid = (c) => last(c).type === "lay";
const playing = (c) => c.seat !== null && !c.view.over && !c.view.out[c.seat];
const mine = (c, phase) => playing(c) && c.view.turn === c.seat && c.view.phase === phase;
const ahead = (c) => c.view.choices.flatMap((x) => x.stops);
const under = (rugs, [a, b]) => [a, b].flatMap((cell) => { const r = rugs.findLast(([, x, y]) => same(x, cell) || same(y, cell)); return r ? [r[0]] : []; });

// 드물고 급한 것이 위, 늘 맞는 것이 아래
export const tips = [
  { id: "over", at: ".result", when: ({ view }) => view.over, text: "끝났어요! 금화와 보이는 양탄자 칸을 더한 점수예요. 같으면 금화가 많은 쪽이 이겨요." },
  { id: "outme", at: ".me", when: (c) => c.seat !== null && !c.view.over && c.view.out[c.seat], text: "자릿값을 다 못 내서 탈락했어요. 내 양탄자는 바닥에 남지만 이제 자릿값을 받지 못해요." },
  { id: "outother", at: ".who.out", when: (c) => playing(c) && c.view.out.some(Boolean), text: "자릿값을 다 못 낸 사람은 탈락해요. 그 사람의 양탄자에 멈춰도 이제 공짜예요." },
  { id: "paid", at: ".me .money", when: (c) => playing(c) && rolled1(c) && last(c).seat === c.seat && last(c).to !== null, text: (c) => `남의 양탄자에 멈췄어요. 이어진 ${last(c).cells.length}칸만큼 자릿값을 냈어요.` },
  { id: "earned", at: ".me .money", when: (c) => playing(c) && rolled1(c) && last(c).to === c.seat, text: (c) => `자릿값 ${last(c).paid}닢을 받았어요! 내 양탄자를 넓게 이을수록 더 많이 받아요.` },
  { id: "own", at: ".who.on", when: (c) => playing(c) && rolled1(c) && last(c).seat === c.seat && last(c).own, text: "내 양탄자에 멈췄어요. 돈을 내지 않아요." },
  { id: "around", at: ".who.on", when: (c) => playing(c) && rolled1(c) && last(c).path.some((p) => p[3]), text: "시장 끝에서는 샛길을 따라 옆줄로 돌아 들어와요. 샛길은 칸으로 세지 않아요." },
  { id: "free", at: ".who.on", when: (c) => playing(c) && rolled1(c) && last(c).seat === c.seat && last(c).to === null && !last(c).own, text: "빈 바닥에 멈춰서 낼 돈이 없어요." },
  { id: "chosen", do: true, at: ".go", when: (c) => mine(c, "lay") && c.find(".ghost") && c.find(".go"), text: "여기가 좋으면 이 단추를 눌러 펼쳐요. 다른 칸을 누르면 바꿀 수 있어요." },
  { id: "lay", do: true, at: ".hand", when: (c) => mine(c, "lay") && c.find(".hand") && !c.find(".ghost, .carrying"), text: "이제 양탄자를 깔 차례예요. 말아 둔 양탄자를 집어서 낙타 옆 밝은 칸에 놓으세요." },
  { id: "cover", at: ".open", when: (c) => mine(c, "lay") && !c.find(".carrying") && c.view.places.some((p) => under(c.view.rugs, p).some((x) => c.view.owner[x] !== c.seat)), text: "남의 양탄자도 덮을 수 있어요. 덮으면 상대의 칸이 줄어요. 한 장을 통째로 덮는 것만 안 돼요." },
  { id: "covered", at: ".latest", when: (c) => playing(c) && laid(c) && last(c).seat !== c.seat && under(c.view.rugs.slice(0, -1), last(c).cells).some((x) => c.view.owner[x] === c.seat), text: "상대가 내 양탄자를 덮었어요. 덮인 칸은 점수에서 빠지고 이어진 땅도 끊길 수 있어요." },
  { id: "joined", at: ".latest", when: (c) => playing(c) && laid(c) && last(c).seat === c.seat && last(c).area >= 4, text: (c) => `내 땅이 ${last(c).area}칸으로 이어졌어요. 누가 여기 멈추면 그만큼 받아요.` },
  { id: "grown", at: ".latest", when: (c) => playing(c) && laid(c) && last(c).seat !== c.seat && last(c).area >= 4, text: (c) => `상대의 땅이 ${last(c).area}칸으로 이어졌어요. 여기 멈추면 그만큼 내야 하니 덮거나 피하세요.` },
  { id: "area", at: ".me .area", when: (c) => playing(c) && laid(c) && last(c).seat === c.seat, text: "지금 보이는 내 양탄자 칸 수예요. 끝날 때 1칸이 1점이에요." },
  { id: "way", do: true, at: ".ways", when: (c) => mine(c, "roll") && !c.root.dataset.turned && !c.find(".thrown"), text: "낙타가 갈 방향을 골라요. 판의 숫자는 그만큼 나왔을 때 멈출 칸이에요." },
  { id: "throw", do: true, at: ".gauge", when: (c) => mine(c, "roll") && c.root.dataset.turned && !c.find(".thrown"), text: "막대가 움직일 때 눌러 주사위를 던져요. 세기는 구르는 모습만 바꿔요." },
  { id: "broke", at: ".me .money", when: (c) => mine(c, "roll") && ahead(c).some((s) => s.rent > c.view.coins[c.seat]), text: "조심하세요! 가진 금화보다 비싼 자리가 있어요. 거기 멈추면 탈락해요." },
  { id: "pricey", at: ".stop span", when: (c) => mine(c, "roll") && c.find(".stop span"), text: "빨간 숫자는 그 칸에 멈추면 낼 자릿값이에요. 주사위는 2와 3이 더 잘 나와요." },
  { id: "two", at: ".hand", when: (c) => c.view.owner.length > c.room.players.length && mine(c, "lay") && c.view.events.filter((e) => e.seat === c.seat).length > 2, text: "둘이 할 때는 한 사람이 두 색을 섞어 써요. 자릿값은 색마다 따로 세요." },
  { id: "double", at: ".stop", when: (c) => mine(c, "roll") && [...c.root.querySelectorAll(".stop b")].some((b) => b.textContent.includes("·")), text: "점으로 이은 두 숫자는 같은 칸에 멈춘다는 뜻이에요. 모서리 샛길은 같은 칸으로 돌아와요." },
  { id: "final", at: ".me .left", when: (c) => playing(c) && c.view.left[c.seat] === 1, text: "깔 양탄자가 한 장 남았어요. 모두 다 깔면 끝나요." },
  { id: "watch", at: ".who.on", when: (c) => playing(c) && c.view.turn !== c.seat, text: "테두리가 빛나는 사람의 차례예요. 낙타의 안장도 그 사람의 색으로 바뀌어요." },
];

// 누구나 봐야 할 남의 일: 오간 자릿값, 탈락, 덮인 내 양탄자. 그냥 지나간 일은 판의 연출로 충분하다.
export function news(before, view, { seat, who, name }) {
  const from = before.events.at(-1)?.no ?? 0, lines = [];
  let heading = before.camel[2], at = 0, rugs = before.rugs;
  for (const e of view.events.filter((x) => x.no > from).slice(-2)) {
    at += timeOf(e, e.type === "roll" && e.heading !== heading);
    if (e.type === "roll") {
      heading = e.path.at(-1)[2];
      const to = e.to === seat ? "나" : e.to !== null && `${name(e.to)}님`;
      if (e.out) lines.push({ seat: e.seat, text: `${who(e.seat)} 자릿값을 다 못 내고 탈락했어요`, at: ".who.out", after: at });
      else if (to) lines.push({ seat: e.seat, text: `${who(e.seat)} ${to}에게 자릿값 ${e.paid}닢을 냈어요`, after: at - 500 });
    } else {
      if (seat !== null && under(rugs, e.cells).some((c) => view.owner[c] === seat)) lines.push({ seat: e.seat, text: `${who(e.seat)} 내 양탄자를 덮었어요`, at: ".rug:last-child .cloth", after: LAY });
      rugs = [...rugs, [e.color, ...e.cells]];
    }
  }
  const most = (v) => Math.max(...v.left);
  if (!view.over && most(before) > 1 && most(view) === 1) lines.push({ big: true, text: "마지막 한 바퀴!", sub: "이제 한 장씩만 더 깔면 끝나요" });
  return lines;
}
