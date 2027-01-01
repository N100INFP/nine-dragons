// 고을 잇기의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { burst, calm, fly, pop, shake, sfx } from "/static/fx.js";
import { KO, anchors, man, manIcon, svg, tileArt, turnPoint } from "./art.js";
import { pace } from "./game.js";

export const core = [
  "타일 1장을 이어 놓아요. <b>성은 성끼리, 길은 길끼리</b> 맞닿아야 해요.",
  "놓은 타일에 <b>일꾼 1명</b>을 세워 성이나 길을 내 것으로 삼아요.",
  "성, 길, 암자가 <b>완성되면 점수</b>를 얻고 일꾼이 돌아와요.",
  "타일이 다 떨어졌을 때 점수가 가장 높은 사람이 이겨요.",
];

/* 튜토리얼 장면 */
const field = (n) => Array(n).fill("field");
const TILES = {
  start: { cities: [[0]], roads: [[1, 3]], extra: "", fields: [[84, 32], [50, 82]], segs: ["city", "road", ...field(2)] },
  bend: { cities: [], roads: [[2, 3]], extra: "", fields: [[68, 32], [14, 86]], segs: ["road", ...field(2)] },
  cap: { cities: [[0]], roads: [], extra: "", fields: [[50, 66]], segs: ["city", ...field(1)] },
  flag: { cities: [[1, 3]], roads: [], extra: "F", fields: [[50, 9], [50, 91]], segs: ["city", ...field(2)] },
  temple: { cities: [], roads: [], extra: "T", fields: [[50, 88]], segs: ["temple", ...field(1)] },
  cross: { cities: [], roads: [[1], [2], [3]], extra: "J", fields: [[50, 16], [82, 82], [18, 82]], segs: ["road", "road", "road", ...field(3)] },
};
const at = (x, y, inner, cls = "") => `<g class="${cls}" transform="translate(${x * 100} ${y * 100})">${inner}</g>`;
const tile = ([x, y, kind, rot = 0]) => at(x, y, tileArt(`guide-${kind}`, TILES[kind], rot), "tile");
function figure([x, y, kind, rot, k, seat]) {
  const [px, py] = turnPoint(anchors(TILES[kind])[k], rot);
  return at(x, y, `<g transform="translate(${px} ${py}) scale(${TILES[kind].segs[k] === "temple" ? 1 : 1.2})">${man(seat, TILES[kind].segs[k] === "field")}</g>`, "fig");
}
/** 타일과 일꾼으로 작은 지도를 그린다. width는 화면에서의 폭(px) */
function scene(cols, rows, width, tiles, men = [], extra = "") {
  const box = el("div", "scene");
  box.style.width = `${width}px`;
  box.innerHTML = svg(tiles.map(tile).join("") + extra + men.map(figure).join(""), `-4 -4 ${cols * 100 + 8} ${rows * 100 + 8}`);
  return box;
}
const line = (...kids) => el("div", "scenes", ...kids);
const named = (words, box) => el("figure", "", box, el("figcaption", "", words));

// 길이 이어지도록 돌려서 놓아 보는 쪽
function tryTile(stage, done) {
  let rot = 2, used = false;
  const map = scene(2, 1, 250, [[0, 0, "start"]], [], `<g class="opens mine"><rect x="105" y="5" width="90" height="90" rx="12"/></g>`);
  const hand = el("div", "sample"), note = el("small", "soft", "손에 든 타일");
  const draw = () => { hand.innerHTML = svg(tileArt("guide-bend", TILES.bend, rot)); };
  const put = async () => {
    if (used) return;
    if (rot !== 0 && rot !== 1) { sfx("bad"); shake(map, 0.4); note.textContent = "왼쪽 타일의 길이 끊겨요. 돌려 보세요."; return; }
    used = true;
    spin.disabled = true;
    sfx("whoosh");
    const slot = map.querySelector(".opens rect");
    await fly(hand, hand, slot, { scope: stage });
    hand.style.visibility = "hidden";
    slot.parentNode.outerHTML = tile([1, 0, "bend", rot]);
    sfx("slam", 0.6);
    shake(map, 0.5);
    note.textContent = "";
    done("길이 이어졌어요! 게임에서도 빛나는 자리에 끌어다 놓거나, 자리를 누르면 돼요.");
  };
  const spin = button("돌리기", "plain", () => {
    rot = (rot + 1) % 4;
    sfx("flip");
    draw();
    if (!calm()) hand.animate([{ transform: "rotate(-90deg)" }, { transform: "none" }], { duration: 200 });
  });
  draw();
  hand.onclick = put;
  map.onclick = put;
  stage.append(map, line(hand, el("div", "", note, spin)));
}

// 일꾼을 세워 보는 쪽
function tryMan(stage, done) {
  const box = el("div", "sample big"), spots = anchors(TILES.start);
  const words = {
    city: "성을 차지했어요! 성벽이 다 이어지면 타일마다 2점이에요.",
    road: "길을 차지했어요! 양 끝이 막히면 타일마다 1점이에요.",
    field: "들판에 누웠어요. 끝까지 돌아오지 않지만, 마지막에 그 들판에 닿은 완성된 성마다 3점이에요.",
  };
  const draw = (picked) => {
    box.innerHTML = svg(tileArt("guide-start", TILES.start, 0) + (picked === undefined ? "" : figure([0, 0, "start", 0, picked, 0])));
    if (picked !== undefined) return;
    spots.forEach(([x, y], k) => {
      const what = TILES.start.segs[k], b = button("+", "dot", () => {
        draw(k);
        sfx("place", 0.6);
        pop(box, 1.05);
        done(words[what]);
      });
      b.setAttribute("aria-label", `${KO[what]}에 세우기`);
      b.style.left = `${x}%`;
      b.style.top = `${Math.max(9, y)}%`;
      box.append(b);
    });
  };
  draw();
  stage.append(box);
}

// 성이 완성되어 점수가 나는 장면
function showCity(stage) {
  const map = scene(1, 2, 130, [[0, 0, "cap", 2], [0, 1, "start"]], [[0, 1, "start", 0, 0, 0]]);
  const home = el("div", "sample man-home"), total = el("b", "", "0");
  home.innerHTML = manIcon(0);
  home.append(total);
  stage.append(line(map, home));
  const timers = [setTimeout(() => {
    const top = map.querySelector(".tile"), fig = map.querySelector(".fig");
    sfx("good");
    burst(fig, { colors: ["#ffd45a", "#fff6c9"], count: 12, spread: 70 });
    pop(top, 1.04);
    const runner = el("div", "runner");
    runner.innerHTML = manIcon(0);
    timers.push(setTimeout(() => {
      fly(runner, fig, home, { ms: 480, arc: 60, spin: 360, scope: stage });
      fig.remove();
      timers.push(setTimeout(() => { total.textContent = "+4"; pop(total); sfx("coin"); }, 480));
    }, 500));
  }, 700)];
  return () => timers.forEach(clearTimeout);
}

export const tutorial = [
  {
    title: "타일로 고을을 만들어요", text: "차례마다 타일 1장을 뽑아 지도를 넓혀요. 맞닿은 변은 <b>성은 성, 길은 길, 들판은 들판</b>끼리 이어져야 해요.",
    show: (stage) => stage.append(scene(3, 2, 290, [[0, 0, "cross", 1], [1, 0, "cap", 2], [2, 0, "temple"], [0, 1, "bend", 2], [1, 1, "start"], [2, 1, "bend"]])),
  },
  {
    title: "타일을 이어 놓기", text: "길이 이어지게 타일을 <b>돌린 다음, 빛나는 자리를 눌러</b> 놓아 보세요.",
    task: true, show: tryTile,
  },
  {
    title: "일꾼 세우기", text: "방금 놓은 타일에 일꾼 1명을 세워 내 땅으로 삼을 수 있어요. <b>동그라미를 하나 눌러 보세요.</b>",
    task: true, show: tryMan,
  },
  {
    title: "완성하면 점수", text: "성벽이 빈틈없이 이어지면 성이 완성돼요. 타일마다 2점, <b>깃발마다 2점 더!</b> 일꾼은 돌아와서 다시 쓸 수 있어요.",
    show: showCity,
  },
  {
    title: "길과 암자", text: "<b>길</b>은 양 끝이 막히면 타일마다 1점이에요. <b>암자</b>는 둘레 8칸이 모두 차면 9점이에요.",
    show: (stage) => stage.append(line(
      named("길 3점", scene(3, 1, 200, [[0, 0, "cross"], [1, 0, "start"], [2, 0, "cross"]], [[1, 0, "start", 0, 1, 1]])),
      named("암자 9점", scene(3, 3, 120, [...Array(9)].map((_, i) => [i % 3, Math.floor(i / 3), i === 4 ? "temple" : "cap", i < 3 ? 0 : i < 6 ? (i === 3 ? 3 : 1) : 2]), [[1, 1, "temple", 0, 0, 0]])))),
  },
  {
    title: "남의 땅에는 못 세워요", text: "이어진 성이나 길에 이미 일꾼이 있으면 세울 수 없어요. 따로 세운 땅이 나중에 이어지면 <b>일꾼이 많은 사람</b>이 점수를 받고, 같으면 모두 받아요.",
    show: (stage) => stage.append(scene(3, 1, 290, [[0, 0, "cap", 1], [1, 0, "flag"], [2, 0, "cap", 3]], [[0, 0, "cap", 1, 0, 0], [2, 0, "cap", 3, 0, 1]])),
  },
  {
    title: "타일이 떨어지면 끝", text: "완성하지 못한 땅도 조금씩 점수를 받아요. 일꾼은 7명뿐이니 <b>돌아올 수 있는 곳</b>에 세우는 것이 비결이에요.",
    show: (stage) => { const crew = el("div", "crowd"); crew.innerHTML = manIcon(0).repeat(7); stage.append(crew); },
  },
];

/* 처음 나오는 상황 */
const mine = ({ view, seat }) => seat !== null && !view.over && view.turn === seat;
const choosing = (c) => mine(c) && !c.find(".hold.set");
const placing = (c) => mine(c) && c.find(".hold.set");
const settled = (c) => c.seat !== null && !c.view.over && c.view.last;
const scored = (c, test) => settled(c) && c.view.last.scored.some(test);
const got = (what) => (c) => scored(c, (e) => e.what === what && e.seats.includes(c.seat));
const veteran = (c) => mine(c) && c.view.cells.length > c.room.players.length + 1;  // 첫 차례에는 놓는 법부터
const holding = (mark) => (c) => veteran(c) && choosing(c) && c.view.catalog[c.view.tile].extra.includes(mark);
const points = (c, what) => c.view.last.scored.find((e) => e.what === what && e.seats.includes(c.seat)).points;
const me = ".person.me";

export const tips = [
  { id: "over", at: "table", when: ({ view }) => view.over, text: "놀이가 끝나면 미완성 땅과 들판 점수까지 더해요. 어디서 점수를 얻었는지 표에서 볼 수 있어요." },
  // 점수가 난 순간
  { id: "outnumbered", at: ".people", when: (c) => scored(c, (e) => e.men.some((m) => m[0] === c.seat) && !e.seats.includes(c.seat)), text: "내 일꾼도 있었지만 상대 일꾼이 더 많아서 점수는 상대가 받았어요. 일꾼은 돌아왔어요." },
  { id: "shared", at: ".people", when: (c) => scored(c, (e) => e.seats.length > 1), text: "일꾼 수가 같아서 모두 점수를 그대로 받았어요. 나누지 않아요." },
  { id: "gift", at: me, when: (c) => scored(c, (e) => e.seats.includes(c.seat)) && c.view.last.seat !== c.seat, text: "다른 사람이 내 땅을 완성해 줬어요! 누가 완성해도 점수는 일꾼 주인이 받아요." },
  { id: "flagged", at: me, when: (c) => scored(c, (e) => e.what === "city" && e.seats.includes(c.seat) && e.points > 2 * e.cells.length), text: (c) => `성 완성! 깃발 덕분에 더 얻어서 <b>${points(c, "city")}점</b>이에요. 일꾼도 돌아왔어요.` },
  { id: "city", at: me, when: got("city"), text: (c) => `성을 완성해 <b>${points(c, "city")}점</b>을 얻었어요. 타일마다 2점이고, 일꾼은 돌아와서 다시 쓸 수 있어요.` },
  { id: "road", at: me, when: got("road"), text: (c) => `길을 완성해 <b>${points(c, "road")}점</b>을 얻었어요. 타일마다 1점이고, 일꾼도 돌아왔어요.` },
  { id: "temple", at: me, when: got("temple"), text: "암자 둘레가 다 차서 <b>9점</b>을 얻었어요. 일꾼도 돌아왔어요." },
  { id: "theirs", at: ".people", when: (c) => scored(c, (e) => !e.men.some((m) => m[0] === c.seat)), text: "상대가 땅을 완성해 점수를 얻었어요. 커지는 성은 미리 막거나 나눠 가질 방법을 찾아보세요." },
  { id: "skipped", at: ".pile", when: (c) => settled(c) && c.view.last.skipped?.length, text: "지도 어디에도 맞지 않는 타일이 나오면 빼고 새로 뽑아요." },
  // 타일을 놓아 본 뒤
  { id: "stand-field", do: true, at: ".stamp", when: (c) => placing(c) && c.find(".mark.on.field"), text: "들판 일꾼은 <b>끝까지 돌아오지 않아요.</b> 대신 마지막에 그 들판에 닿은 완성된 성마다 3점이에요. 괜찮으면 놓기를 누르세요." },
  { id: "stand-city", do: true, at: ".stamp", when: (c) => placing(c) && c.find(".mark.on.city"), text: "성은 완성하면 타일마다 2점이에요. <b>놓기</b>를 누르면 정해져요. 꾹 누르면 세게 놓아요." },
  { id: "stand-road", do: true, at: ".stamp", when: (c) => placing(c) && c.find(".mark.on.road"), text: "길은 완성하면 타일마다 1점이에요. 빨리 끝나서 일꾼이 금방 돌아와요. <b>놓기</b>를 누르면 정해져요." },
  { id: "stand-temple", do: true, at: ".stamp", when: (c) => placing(c) && c.find(".mark.on.temple"), text: "암자는 둘레 8칸이 모두 차면 9점이에요. <b>놓기</b>를 누르면 정해져요." },
  { id: "turn", do: true, at: ".spinner", when: (c) => placing(c) && c.find(".spinner.many:not(.used)") && !c.find(".mark.on"), text: "이 자리에는 다른 방향으로도 맞아요. 여기나 지도의 타일을 누르면 돌아가요." },
  { id: "man", do: true, at: ".worker", when: (c) => placing(c) && c.find(".worker"), text: "일꾼을 끌어 타일 위에 세우면 그 땅이 내 것이 돼요. 세우지 않고 <b>놓기</b>를 눌러도 괜찮아요." },
  { id: "nomen", at: me, when: (c) => placing(c) && !c.view.players[c.seat].men, text: "남은 일꾼이 없어요. 내 땅을 완성하면 돌아와요. 이번에는 타일만 놓아요." },
  { id: "taken", at: ".hold", when: (c) => placing(c) && c.view.players[c.seat].men > 0 && !c.find(".mark"), text: "이어진 땅마다 이미 일꾼이 있어서 세울 수 없어요. 다른 자리로 옮기거나 타일만 놓으세요." },
  { id: "put", do: true, at: ".stamp", when: (c) => placing(c) && !c.find(".worker") && !c.find(".mark.on"), text: "<b>놓기</b>를 누르면 타일이 정해지고 차례가 넘어가요." },
  // 차례를 시작할 때
  { id: "last-man", at: me, when: (c) => veteran(c) && choosing(c) && c.view.players[c.seat].men === 1, text: "일꾼이 1명 남았어요. 금방 완성될 곳에 쓰면 빨리 돌아와요." },
  { id: "ending", at: ".pile", when: (c) => veteran(c) && c.view.left <= 10, text: "타일이 얼마 남지 않았어요. 완성하지 못해도 점수를 조금 받으니, 남은 일꾼은 아끼지 말고 세우세요." },
  { id: "is-temple", at: ".hold", when: holding("T"), text: "암자 타일이에요. 둘레가 이미 많이 찬 자리에 놓고 일꾼을 세우면 좋아요." },
  { id: "is-flag", at: ".hold", when: holding("F"), text: "깃발이 있는 성이에요. 이 타일이 든 성을 완성하면 2점을 더 받아요." },
  { id: "is-cross", at: ".hold", when: holding("J"), text: "장터에서는 길이 모두 끊겨요. 긴 길을 끝내 완성하기에 좋아요." },
  { id: "is-gate", at: ".hold", when: holding("G"), text: "길이 성문에서 끝나는 타일이에요. 성과 길을 모두 이을 수 있어요." },
  { id: "place", do: true, at: ".hold", when: choosing, text: "이번에 뽑은 타일이에요. <b>지도의 빛나는 자리로 끌어다</b> 놓거나 자리를 누르세요." },
  // 기다리는 동안
  { id: "stood", at: me, when: (c) => settled(c) && c.view.last.seat === c.seat && c.view.last.spot !== null && !c.view.last.scored.length, text: "일꾼을 보냈어요. 일꾼은 모두 7명이고, 남은 수는 여기서 볼 수 있어요." },
  { id: "peek", at: ".peek", when: (c) => c.seat !== null && !c.view.over && c.view.turn !== c.seat && c.find(".peek"), text: "상대가 뽑은 타일도 모두에게 보여요. 어디에 놓을지 지켜보세요." },
  { id: "zoom", at: ".map", when: (c) => c.seat !== null && !c.view.over && c.view.cells.length >= 12, text: "지도가 넓어졌어요. 두 손가락이나 마우스 휠로 키우고, 끌어서 움직일 수 있어요." },
  { id: "fit", at: ".fit", when: (c) => !c.view.over && c.find(".fit"), text: "이 단추를 누르면 지도 전체가 다시 보여요." },
];

/* 남의 행동. 점수는 지도의 연출이 나온 뒤에 말한다 */
export function news(before, view, { seat, who }) {
  const last = view.last;
  if (!last || last.n !== (before.last?.n ?? 0) + 1) return null;
  const by = last.seat, what = last.spot === null ? null : view.catalog[last.tile].segs[last.spot];
  const out = [{ seat: by, text: what ? `${who(by)} ${KO[what]}에 일꾼을 세웠어요` : `${who(by)} 타일을 놓았어요`, after: 700 }];
  last.scored.forEach((e, i) => {
    const names = e.seats.map((s) => (s === seat ? "내가" : who(s))).join(", ");
    out.push({ seat: by, text: `${names} ${KO[e.what]} 완성으로 ${e.points}점을 얻었어요`, after: (pace.scored[i] ?? 0) + 300 });
  });
  // 모두에게 중요한 고비: 마지막 바퀴와 마지막 셈
  const n = view.players.length;
  if (!view.over && view.left < n && before.left >= n) out.push({ big: true, text: "마지막 바퀴!", sub: `타일이 ${view.left + 1}장 남았어요` });
  if (view.over) out.push({ big: true, text: "마지막 점수 계산", sub: "남은 땅과 들판의 점수를 더해요", after: pace.final });
  return out;
}
