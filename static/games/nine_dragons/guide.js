// 아홉 용의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { flip, fly, shake, sfx } from "/static/fx.js";
import { decisive } from "./game.js";

const shade = (n) => (n % 2 ? "white" : "black");
const face = (n) => el("i", `tile ${shade(n)}`, n);
const back = (n) => el("i", `tile ${shade(n)} back`, "龍");
const row = (...kids) => el("div", "duel", ...kids);
const named = (name, tile, cls = "") => el("figure", cls, tile, el("figcaption", "", name));

export const core = [
  "서로 타일을 한 장씩 내고, <b>큰 숫자가 이겨요.</b> 단, 1은 9를 이겨요.",
  "상대 타일은 <b>색깔만</b> 보여요. 흰색은 홀수, 검은색은 짝수예요.",
  "아홉 번 겨뤄서 <b>더 많이 이긴 사람</b>이 승리해요.",
];

// 상대의 검은 타일(4)에 맞서 한 장을 내 보는 쪽
function tryOut(stage, done) {
  const theirs = back(4), slot = el("i", "tile empty");
  const hand = el("div", "duel");
  let used = false;
  hand.append(...[3, 6, 9].map((n) => {
    const b = button(n, `tile ${shade(n)}`, async () => {
      if (used) return;
      used = true;
      sfx("whoosh");
      b.style.visibility = "hidden";
      const mine = face(n);
      await fly(mine, b, slot, { scope: stage });
      slot.replaceWith(mine);
      sfx("slam", 0.7);
      shake(stage, 0.5);
      await flip(theirs, () => { theirs.textContent = 4; theirs.classList.remove("back"); });
      mine.parentNode.className = n > 4 ? "won" : "lost";
      done(n === 3 ? "상대는 4였어요. 3으로는 졌지만, 작은 숫자를 버리고 큰 숫자를 아꼈어요."
        : n === 6 ? "상대는 4였어요. 6으로 아슬아슬하게 이기고 9를 아꼈어요. 아주 좋아요!"
          : "상대는 4였어요. 이겼지만 가장 큰 9를 써 버렸네요. 6으로도 이길 수 있었어요.");
    });
    return b;
  }));
  stage.append(row(named("나", slot), named("상대", theirs)), hand);
}

export const tutorial = [
  {
    title: "타일은 아홉 장", text: "두 사람이 똑같이 1부터 9까지 가져요. <b>홀수는 흰색, 짝수는 검은색</b>이에요.",
    show: (stage) => stage.append(row(...[1, 3, 5].map(face)), row(...[2, 4, 6].map(face))),
  },
  {
    title: "큰 숫자가 이겨요", text: "한 장씩 내서 큰 쪽이 1점을 얻어요. 같으면 비겨서 아무도 점수를 얻지 못해요.",
    show: (stage) => stage.append(row(named("7", face(7), "won"), named("4", face(4), "lost"))),
  },
  {
    title: "1은 9를 이겨요", text: "가장 약한 1이 가장 센 9만은 이겨요. 9를 낼 때 상대의 흰색 타일을 조심하세요.",
    show: (stage) => stage.append(row(named("1", face(1), "won"), named("9", face(9), "lost"))),
  },
  {
    title: "색깔만 보고 겨뤄요", text: "상대가 검은색을 냈어요. 2, 4, 6, 8 중 하나예요. <b>한 장을 눌러서 내 보세요.</b>",
    task: true, show: tryOut,
  },
  {
    title: "숫자는 끝까지 비밀", text: "진짜 판에서는 누가 이겼는지만 알려 줘요. 상대가 무엇을 냈을지 기억하고 짐작하는 것이 재미예요. 이긴 사람이 다음 타일을 먼저 내요.",
    show: (stage) => stage.append(row(named("나", face(6), "won"), named("상대", back(4), "lost"))),
  },
  {
    title: "먼저 앞서면 끝", text: "아홉 번을 다 하거나, 더는 뒤집을 수 없게 되면 끝나요. 한 장을 내는 데 30초가 있고, 그다음 10초 초읽기를 넘기면 져요.",
    show: (stage) => stage.append(...[["나", 5], ["상대", 2]].map(([name, score]) =>
      el("section", "player", el("div", "who", el("div", "name", name)), el("div", "score", score)))),
  },
];

const last = (v) => v.rounds.at(-1);
const mineNow = ({ view, seat }) => seat !== null && view.turn === seat;
const between = ({ view, seat }) => seat !== null && !view.pending && !view.over && view.rounds.length > 0;
const color = (t) => (t.color === "white" ? "흰색" : "검은색");

// 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다
export const tips = [
  { id: "count", do: true, at: ".timer", when: (c) => mineNow(c) && c.find(".timer.count"), text: "초읽기예요! 이 숫자가 0이 되기 전에 한 장을 내야 해요." },
  { id: "over", at: ".history", when: ({ view }) => view.over, text: "판이 끝나서 서로 냈던 숫자가 모두 공개됐어요. 짐작이 맞았는지 보세요." },
  { id: "upset", at: ".duel", when: (c) => between(c) && last(c.view).winner !== null && last(c.view).tiles[c.seat].n === (last(c.view).winner === c.seat ? 1 : 9), text: "1만이 9를 이겨요. 그래서 상대가 낸 숫자를 지금 확실히 알 수 있어요. 이 설명은 내 화면에만 나와요." },
  { id: "won", at: ".duel", when: (c) => between(c) && last(c.view).winner === c.seat, text: "이겼어요! 1점을 얻고, 다음 타일을 내가 먼저 내요. 상대가 낸 숫자는 아직 비밀이에요." },
  { id: "lost", at: ".duel", when: (c) => between(c) && last(c.view).winner === 1 - c.seat, text: "졌어요. 상대가 1점을 얻고 다음 타일을 먼저 내요. 무엇에 졌을지 기억해 두세요." },
  { id: "draw", at: ".duel", when: (c) => between(c) && last(c.view).winner === null, text: "같은 숫자라 비겼어요. 점수는 없고, 먼저 내던 사람이 다시 먼저 내요." },
  { id: "picked", do: true, at: ".submit", when: (c) => mineNow(c) && c.find(".picked"), text: "이 단추를 누르면 타일이 나가요. 다른 타일을 누르면 바꿀 수 있어요." },
  {
    id: "nine", at: '.hand [data-n="9"]', when: (c) => mineNow(c) && c.view.pending?.color === "white" && c.view.hand.includes(9) && c.view.rounds.length > 0,
    text: "상대가 흰색을 냈어요. 혹시 1이라면 내 9가 져요.",
  },
  {
    id: "answer", do: true, at: ".hand", when: (c) => mineNow(c) && c.view.pending && !c.find(".picked"),
    text: ({ view }) => `상대가 <b>${color(view.pending)}</b>을 냈어요. ${view.pending.color === "white" ? "1, 3, 5, 7, 9" : "2, 4, 6, 8"} 중 하나예요. 맞설 타일을 누르거나 위로 던지세요.`,
  },
  { id: "lead", do: true, at: ".hand", when: (c) => mineNow(c) && !c.view.pending && !c.find(".picked"), text: "내가 먼저 낼 차례예요. 타일 하나를 누르거나 위로 던지세요." },
  { id: "hidden", at: ".duel", when: ({ view, seat }) => seat !== null && view.pending && view.lead === seat, text: "내가 낸 타일은 상대에게 색깔만 보여요. 이제 상대가 한 장을 낼 거예요." },
  { id: "wait", do: true, at: ".player", when: ({ view, seat }) => seat !== null && !view.rounds.length && !view.pending && view.turn === 1 - seat, text: "이번에는 상대가 먼저 내요. 어떤 색을 내는지 잘 보세요." },
  { id: "left", at: ".player small", when: (c) => mineNow(c) && c.view.rounds.length >= 2, text: "상대에게 남은 타일의 색을 여기서 셀 수 있어요. 무엇이 남았을지 짐작해 보세요." },
  {
    id: "edge", at: ".history", when: (c) => between(c) && decisive(c.view),
    text: "이번 한 번으로 승부가 끝날 수도 있어요. 앞선 사람이 이기면 더는 뒤집을 수 없어요.",
  },
];

// 상대가 타일을 냈을 때. 승부의 결과는 게임판의 연출이 보여 준다.
export function news(before, view, { who }) {
  if (view.pending && !before.pending) return { seat: view.lead, text: `${who(view.lead)} ${color(view.pending)} 타일을 냈어요`, at: ".duel", after: 420 };
  if (view.rounds.length > before.rounds.length) {
    const r = last(view), second = 1 - r.lead;
    return [
      { seat: second, text: `${who(second)} ${color(r.tiles[second])} 타일로 맞섰어요`, after: 200 },
      decisive(view) && !decisive(before) && { big: true, text: "승부처!", sub: "이번 승부로 끝날 수 있어요" },
    ];
  }
  return null;
}
