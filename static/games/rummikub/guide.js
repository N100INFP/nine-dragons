// 무지개 타일의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el } from "/static/ui.js";
import { sfx, pop, wave } from "/static/fx.js";
import { tile } from "./game.js";
import { arrange, settle, isJoker } from "./sets.js";

const t = (c, n, copy = 0) => c * 26 + copy * 13 + n - 1;
const RED = 0, BLUE = 1, GREEN = 2, BLACK = 3, JOKER = 104;
const run = (c, a, b) => Array.from({ length: b - a + 1 }, (_, i) => t(c, a + i));
const row = (ids, note) => el("div", "row", ...ids.map((x) => tile(x)), note && el("em", "", note));

export const core = [
  "<b>같은 색으로 이어지는 숫자</b>나 <b>색이 다른 같은 숫자</b>를 3개 이상 모아 바닥에 내요.",
  "처음 낼 때는 내 타일만으로 <b>30점 이상</b>이어야 해요. 숫자가 곧 점수예요.",
  "그다음부터는 바닥의 타일까지 <b>다시 짜 맞출 수</b> 있어요. 낼 게 없으면 하나 뽑아요.",
  "<b>손의 타일을 먼저 다 내면</b> 이겨요!",
];

// 진짜 판처럼 끌거나 눌러서 옮기는 작은 바닥. 손을 비우고 모두 맞으면 끝
function practice(stage, start, hand, finish) {
  let sets = start.map((s) => [...s]), picked = null, drag = null, over = false;
  const board = el("div", "table roomy active mini"), rack = el("div", "rack");
  rack.style.setProperty("--n", 8);
  stage.append(board, rack);
  const original = new Set(start.flat());

  function draw() {
    board.replaceChildren(...sets.map((s, i) => {
      const box = el("div", arrange(s) ? "set" : "set bad", ...s.map((x) => mark(tile(x, "button"), x)));
      box.dataset.i = i;
      box.style.setProperty("--n", s.length);
      return box;
    }), el("div", picked === null ? "set new" : "set new fits", "여기에 새 묶음"));
    rack.replaceChildren(...hand.map((x) => mark(tile(x, "button"), x)));
  }
  function mark(e, x) {
    e.classList.toggle("picked", picked === x);
    e.classList.toggle("own", !original.has(x) && !hand.includes(x));
    return e;
  }
  function drop(x, node) {
    const box = node?.closest?.(".set"), home = rack.contains(node);
    picked = null;
    if (over || (!box && !home && !board.contains(node)) || (home && original.has(x))) { draw(); return; }
    const target = box && !box.classList.contains("new") ? sets[box.dataset.i] : null;
    hand = hand.filter((y) => y !== x);
    const next = [];
    for (const s of sets) {
      const rest = s.filter((y) => y !== x);
      next.push(...(s === target ? settle([...rest, x]) : rest.length === s.length ? [s] : settle(rest)));
    }
    if (home) hand.push(x);
    else if (!target) next.push([x]);
    sets = next;
    draw();
    const good = sets.some((s) => s.includes(x) && arrange(s));
    sfx("place", good ? .7 : .2);
    if (hand.length || !sets.every(arrange)) return;
    over = true;
    board.querySelectorAll(".own").forEach((e) => pop(e, 1.3));
    wave(board, { size: 1.15 });
    finish();
  }
  function tap(node) {
    const held = node.closest(".tile"), x = held && Number(held.dataset.id);
    const box = node.closest(".set"), same = box && picked !== null && sets[box.dataset.i]?.includes(picked);
    if (picked !== null && !same && (box || !rack.contains(node))) { drop(picked, node); return; }
    if (!held || over) return;
    picked = picked === x ? null : x;
    sfx("pick");
    draw();
  }
  const down = (e) => { if (!drag && !over) drag = { id: e.pointerId, node: e.target, x: e.clientX, y: e.clientY }; };
  const moving = (e) => {
    if (e.pointerId !== drag?.id) return;
    const held = drag.node.closest(".tile");
    if (!drag.ghost && held && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) {
      drag.tile = Number(held.dataset.id);
      drag.ghost = el("div", "ghost", tile(drag.tile));
      stage.append(drag.ghost);
      held.classList.add("gone");
      sfx("pick");
    }
    if (!drag.ghost) return;
    const up = e.pointerType === "touch" ? 34 : 0;
    drag.ghost.style.transform = `translate(${e.clientX}px,${e.clientY - up}px) translate(-50%,-50%)`;
    drag.over = document.elementFromPoint(e.clientX, e.clientY - up);
    const box = drag.over?.closest?.(".set");
    board.querySelectorAll(".set").forEach((s) => s.classList.toggle("aim", s === box));
  };
  const up = (e) => {
    if (e.pointerId !== drag?.id) return;
    const d = drag;
    drag = null;
    d.ghost?.remove();
    if (d.ghost) drop(d.tile, e.type === "pointerup" ? d.over : null);
    else if (e.type === "pointerup") tap(d.node);
  };
  const key = (e) => { if (e.detail === 0) tap(e.target); };
  stage.addEventListener("pointerdown", down);
  stage.addEventListener("click", key);
  addEventListener("pointermove", moving);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  draw();
  return () => {
    removeEventListener("pointermove", moving);
    removeEventListener("pointerup", up);
    removeEventListener("pointercancel", up);
  };
}

export const tutorial = [
  {
    title: "손을 먼저 비우면 승리", text: "14개씩 갖고 시작해요. 차례마다 타일을 바닥에 내려놓아, 가장 먼저 다 낸 사람이 이겨요.",
    show(stage) {
      const rack = el("div", "rack", ...[t(RED, 3), t(RED, 9), t(BLUE, 5), t(BLUE, 6), t(GREEN, 1), t(GREEN, 12), t(BLACK, 8), JOKER].map((x) => tile(x)));
      rack.style.setProperty("--n", 8);
      stage.append(rack);
    },
  },
  {
    title: "묶음은 두 가지", text: "<b>같은 색으로 이어지는 숫자</b> 3개 이상, 또는 <b>색이 모두 다른 같은 숫자</b> 3~4개예요. 13 다음에 1은 안 이어져요.",
    show: (stage) => stage.append(row(run(BLUE, 4, 7)), row([t(RED, 9), t(BLUE, 9), t(GREEN, 9)])),
  },
  {
    title: "첫 등록은 30점부터", text: "처음 낼 때는 <b>내 타일만으로</b> 만든 묶음의 숫자를 더해 30이 넘거나 같아야 해요. 못 만들면 하나 뽑고 기다려요.",
    show: (stage) => stage.append(row(run(RED, 10, 12), "= 33점"), row(run(GREEN, 1, 3), "= 6점, 아직 안 돼요")),
  },
  {
    title: "바닥에 붙여 보기", text: "등록한 뒤에는 바닥의 묶음에도 붙일 수 있어요. <b>손의 7을 끌어다 4, 5, 6에 놓아 보세요.</b> 눌러서 고른 뒤 놓을 곳을 눌러도 돼요.",
    task: true, show: (stage, done) => practice(stage, [run(BLUE, 4, 6)], [t(BLUE, 7)], () => done("착! 이어졌어요. 이렇게 하나씩 붙여 손을 줄여요.")),
  },
  {
    title: "빌려 와서 다시 짜기", text: "이 게임의 묘미예요. 네 개짜리 5 묶음에서 <b>빨강 5를 빌려 와, 손의 빨강 6, 7과 새 묶음</b>을 만들어 보세요.",
    task: true, show: (stage, done) => practice(stage, [[t(RED, 5), t(BLUE, 5), t(GREEN, 5), t(BLACK, 5)]], [t(RED, 6), t(RED, 7)],
      () => done("훌륭해요! 남은 5 세 개도 그대로 묶음이에요. 마칠 때 바닥이 모두 맞기만 하면 어떻게 옮겨도 돼요.")),
  },
  {
    title: "조커는 무엇이든", text: "도깨비는 아무 타일이나 될 수 있어요. 바닥의 조커는 <b>그 자리에 맞는 타일을 놓고</b> 가져와 바로 쓸 수 있어요. 손에 남긴 채 지면 30점을 잃어요.",
    show: (stage) => stage.append(row([t(RED, 3), JOKER, t(RED, 5)], "조커 = 빨강 4"), row([t(BLUE, 8), t(GREEN, 8), JOKER], "조커 = 8")),
  },
  {
    title: "낼 게 없으면 뽑기", text: "타일 하나를 뽑으면 차례가 끝나요. 한 차례는 1분이고, 덜 맞춘 채 시간이 다 되면 벌로 3개를 가져와요. 더미가 비고 아무도 못 내면 남은 숫자가 가장 작은 사람이 이겨요.",
    show: (stage) => stage.append(el("div", "pond", ...Array.from({ length: 5 }, (_, i) => {
      const b = el("i", "tile back");
      b.style.setProperty("--tilt", `${((i * 37) % 11) - 5}deg`);
      return b;
    }))),
  },
];

const mine = ({ view, seat }) => seat !== null && !view.over && view.turn === seat;
const did = (c, type) => c.seat !== null && c.view.last?.type === type && c.view.last.seat === c.seat;
const theirs = (c, type) => c.view.last?.type === type && c.view.last.seat !== c.seat;
const opened = ({ view, seat }) => view.opened[seat];
const clean = (c) => mine(c) && !c.find(".go") && !c.find(".picked") && !c.find(".pond");

// 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다
export const tips = [
  { id: "over-stuck", at: ".results", when: ({ view }) => view.over && view.reason === "stuck", text: "아무도 낼 수 없어 끝났어요. 남은 숫자의 합이 가장 작은 사람이 이기고, 나머지는 그 차이만큼 잃어요." },
  { id: "over", at: ".results", when: ({ view }) => view.over && view.reason === "out", text: "손에 남은 숫자만큼 점수를 잃고, 이긴 사람이 그만큼 얻어요. 남은 조커는 30점이에요." },
  { id: "hurry", do: true, at: ".clock", when: (c) => mine(c) && c.find(".clock.hurry"), text: "10초 남았어요! 다 맞춰 두면 저절로 나가지만, 덜 맞추면 되돌아가고 벌로 3개를 가져와요." },
  { id: "penalty", at: ".rack", when: (c) => did(c, "draw") && c.view.last.late && c.view.last.n > 1, text: "덜 맞춘 채 시간이 다 돼서, 바닥은 처음으로 돌아가고 벌로 타일을 가져왔어요." },
  { id: "late", at: ".rack", when: (c) => did(c, "draw") && c.view.last.late && c.view.last.n === 1, text: "시간이 다 돼서 저절로 하나 뽑고 차례가 넘어갔어요." },
  { id: "bad", do: true, at: ".set.bad", when: (c) => mine(c) && c.find(".set.bad"), text: "빨간 점선은 아직 맞지 않는 묶음이에요. 타일을 더 놓거나 옮겨서 맞추고, 막히면 <b>되돌리기</b>를 누르세요." },
  { id: "low", do: true, at: ".status", when: (c) => mine(c) && !opened(c) && c.find(".table .own") && c.find(".go:disabled"), text: "묶음은 맞았지만 첫 등록은 30점부터예요. 다른 묶음을 더하거나, 되돌리고 하나 뽑으세요." },
  { id: "split", at: ".set.split", when: (c) => mine(c) && c.find(".set.split"), text: "줄이 둘로 나뉘면 맞아떨어져서 저절로 갈라졌어요." },
  { id: "ready", do: true, at: ".go", when: (c) => mine(c) && c.find(".go:not(:disabled)"), text: "모두 맞았어요! 더 놓아도 되고, 이 단추를 누르면 나가면서 차례가 끝나요." },
  { id: "moved", do: true, at: ".go", when: (c) => mine(c) && opened(c) && c.find(".go:disabled") && !c.find(".table .own"), text: "바닥만 옮겨서는 낼 수 없어요. 내 타일도 하나 이상 내야 해요." },
  { id: "pond", do: true, at: ".pond", when: (c) => mine(c) && c.find(".pond"), text: "엎어 놓은 타일 중 하나를 누르면 내 것이 되고 차례가 끝나요. 무엇이 나올지는 아무도 몰라요." },
  { id: "picked-table", do: true, at: ".table", when: (c) => mine(c) && c.find(".table .picked"), text: "바닥의 타일을 골랐어요. 다른 묶음이나 새 묶음 칸을 누르면 옮겨 가요." },
  { id: "picked", do: true, at: ".set.new", when: (c) => mine(c) && c.find(".rack .picked"), text: "여러 개를 골라도 돼요. 이제 <b>금빛 칸</b>을 누르면 그리로 가요. 끌어다 놓아도 돼요." },
  { id: "registered", at: ".table", when: (c) => did(c, "play") && c.view.last.opening, text: "첫 등록을 마쳤어요! 다음 차례부터는 바닥의 타일도 옮겨 짤 수 있어요." },
  { id: "drew-joker", at: ".rack .joker", when: (c) => c.seat !== null && !c.view.over && c.find(".rack .joker"), text: "조커예요! 아무 타일이나 될 수 있지만, 남긴 채 지면 30점을 잃어요. 이 설명은 내 화면에만 나와요." },
  { id: "drew", at: ".rack .fresh", when: (c) => did(c, "draw") && c.find(".fresh"), text: "금빛 테두리가 방금 뽑은 타일이에요. 다음 차례부터 쓸 수 있어요." },
  { id: "empty", at: ".pile", when: (c) => c.seat !== null && !c.view.over && c.view.pool === 0, text: "더미가 비었어요. 이제 낼 수 없으면 그냥 쉬어요. 모두가 잇달아 쉬면 판이 끝나요." },
  { id: "mine-few", at: ".rack", when: (c) => mine(c) && c.view.counts[c.seat] <= 3, text: "거의 다 냈어요! 바닥을 다시 짜서 마지막 타일이 들어갈 자리를 찾아보세요." },
  { id: "their-few", at: ".left.few", when: (c) => c.seat !== null && !c.view.over && c.view.counts.some((n, i) => i !== c.seat && n <= 3), text: "빨간 숫자는 타일이 3개 이하로 남았다는 뜻이에요. 큰 숫자와 조커를 쥐고 있으면 서둘러 내세요." },
  {
    id: "their-draft", do: true, at: ".table", when: (c) => c.seat !== null && !mine(c) && c.view.draft,
    text: "상대가 타일을 맞춰 보는 중이에요. 아직 내지 않은 타일은 뒷면으로 보이고, 되돌릴 수도 있어요.",
  },
  { id: "their-mixed", at: ".set.hot", when: (c) => theirs(c, "play") && c.view.last.mixed && c.find(".set.hot"), text: "바닥을 다시 짜서 냈어요. 금빛 테두리가 방금 나온 타일이에요." },
  { id: "their-play", at: ".set.hot", when: (c) => theirs(c, "play") && c.find(".set.hot"), text: "금빛 테두리가 방금 나온 타일이에요. 내 타일을 붙일 수 있는지 살펴보세요." },
  { id: "their-draw", at: ".seats .left", when: (c) => c.seat !== null && theirs(c, "draw"), text: "낼 게 없어서 뽑았어요. 이 숫자가 그 사람에게 남은 타일 수예요." },
  { id: "table-joker", at: ".table .joker", when: (c) => clean(c) && opened(c) && c.view.table.flat().some(isJoker), text: "바닥의 조커는 그 자리에 맞는 타일을 놓으면 빼낼 수 있어요. 빼냈으면 이번 차례에 바로 써야 해요." },
  { id: "rearrange", do: true, at: ".table", when: (c) => clean(c) && opened(c), text: "이제 바닥의 묶음에 <b>붙이거나, 빌려 오거나, 쪼갤</b> 수 있어요. 타일을 끌거나 눌러서 옮겨 보세요. 낼 게 없으면 하나 뽑아요." },
  { id: "lead", do: true, at: ".rack", when: (c) => clean(c) && !opened(c), text: "내 타일로 <b>30점 이상</b>의 묶음을 만들어 바닥으로 끌거나 눌러서 옮기세요. 아직 안 되면 <b>타일 뽑기</b>를 누르세요." },
  { id: "sort", at: ".tools", when: (c) => c.seat !== null && !c.view.over && c.find(".tools"), text: "색깔순은 이어지는 숫자를, 숫자순은 같은 숫자를 찾기 쉬워요. 남의 차례에 미리 살펴보세요." },
  { id: "clock", at: ".clock", when: (c) => mine(c) && c.view.left !== null, text: "이 막대가 이번 차례에 남은 시간이에요." },
];

export function news(before, view, { who, name }) {
  const l = view.last, list = [];
  if (!l || view.no === before.no) return null;
  if (l.type === "play") {
    const n = `타일 ${l.tiles.length}개`;
    list.push({ seat: l.seat, text: `${who(l.seat)} ${l.opening ? `${n}로 첫 등록을 했어요` : l.mixed ? `바닥을 다시 짜서 ${l.tiles.length}개를 냈어요` : `${n}를 냈어요`}` });
    const left = view.counts[l.seat];
    if (!view.over && left <= 2 && before.counts[l.seat] > 2) list.push({ big: true, text: "끝내기 직전!", sub: `${name(l.seat)}님에게 타일이 ${left}개 남았어요` });
  } else if (l.type === "draw") {
    list.push({ seat: l.seat, text: `${who(l.seat)} ${l.late ? "시간이 다 돼서 " : ""}타일 ${l.n}개를 뽑았어요` });
    if (view.pool === 0) list.push({ big: true, text: "더미가 비었어요", sub: "모두 잇달아 쉬면 판이 끝나요" });
  } else list.push({ seat: l.seat, text: `${who(l.seat)} 낼 타일이 없어서 쉬었어요` });
  return list;
}
