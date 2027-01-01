// 바둑과 오목의 안내(guide.js)가 함께 쓰는 것: 혼자 두어 보는 판, 공통 설명, 남의 행동 알림.
import { el } from "/static/ui.js";
import { mountStones } from "./stones.js";

/**
 * 진짜 게임판으로 한 수를 두어 보게 한다. 나는 흑.
 *   rows, target        처음 모양과 두어야 할 자리
 *   after(view)         둔 뒤의 상태를 고친다(따낸 돌, 이긴 줄)
 *   done(view)          연출이 끝난 뒤
 */
export function trial(stage, { rows, target, cfg, view = {}, after, done }) {
  const box = el("div", "trial"), room = { seat: 0, players: [{ name: "나" }, { name: "상대" }], phase: "playing", winners: [0] };
  let now = {
    size: rows.length, board: rows.join(""), turn: 0, black: 0, last: null, count: 9, power: 0.3, ask: null, can_undo: false, over: false, reason: null,
    ko: null, caps: [0, 0], passes: 0, scoring: false, dead: [], ...view,
  };
  let timer = 0;
  const api = {
    toast() {}, turnIn() {},
    async act({ at, power }) {
      if (now.turn !== 0) return false;
      now = { ...now, board: `${now.board.slice(0, at)}0${now.board.slice(at + 1)}`, last: at, power, count: now.count + 1, turn: 1, caps: [...now.caps] };
      after?.(now);
      timer = setTimeout(() => done(now), table.update(now, room) + 150);
      return true;
    },
  };
  // 진짜 판과 마운트 방식은 같고, 정해진 자리에만 둘 수 있다
  const table = mountStones(box, api, {
    ...cfg, tools: null,
    illegal: (v, i) => (i === target ? "" : "초록 자리에 두어 보세요."),
    status: (v) => (v.turn === 0 ? "내 차례예요." : ""),
    paint(v, ui, change) {
      if (v.turn === 0) ui.marks.append(ui.place(el("i", "spot"), target));
      return cfg.paint?.(v, ui, change) ?? 0;
    },
  });
  stage.append(box);
  table.update(now, room);
  return () => { clearTimeout(timer); table.destroy(); };
}

const touch = matchMedia("(pointer: coarse)");
const mine = ({ view, seat }) => seat !== null && !view.over && view.turn === seat && view.ask === null;
const playing = ({ view, seat }) => seat !== null && !view.over && !view.scoring && view.ask === null;

export const stoneTips = {
  // 드물고 급한 것: 무르기, 기권
  urgent: [
    { id: "resigned", at: ".status", when: ({ view }) => view.reason === "resign", text: "한 사람이 기권해서 판이 끝났어요." },
    { id: "asked", do: true, at: ".tools", when: ({ view, seat }) => seat !== null && view.ask === 1 - seat, text: "상대가 잘못 두었다고 한 수만 물러 달래요. 들어줄지는 내 마음이에요." },
    { id: "asking", do: true, at: ".tools", when: ({ view, seat }) => seat !== null && view.ask === seat, text: "상대가 허락하면 내가 둔 마지막 수 앞으로 돌아가요." },
    { id: "refused", at: ".tools", when: (c) => playing(c) && c.root.dataset.refused, text: "상대가 거절했어요. 한 수가 더 놓인 뒤에 다시 부탁할 수 있어요." },
    { id: "undone", at: ".board", when: (c) => playing(c) && c.root.dataset.undone, text: "한 수를 물러서 그 전 모양으로 돌아왔어요." },
    { id: "resign", do: true, at: "[data-sure]", when: (c) => c.find("[data-sure]"), text: "한 번 더 누르면 기권하고 상대가 이겨요. 그냥 두면 3초 뒤에 취소돼요." },
  ],
  // 늘 나오는 것: 자리 고르기, 힘 모으기, 기다리기
  playing: (advice) => [
    {
      id: "hold", do: true, at: ".drop", when: (c) => mine(c) && touch.matches && c.find(".ghost:not(.no)"),
      text: "손가락을 끌면 자리를 옮길 수 있어요. 정했으면 <b>착수</b>를 누르세요. 누르고 있으면 힘이 모이고, 떼는 순간 내리쳐요.",
    },
    {
      id: "aim", do: true, at: ".bottom .player", when: (c) => mine(c) && !(touch.matches && c.find(".ghost")),
      text: () => `내 차례예요. 판에서 놓을 자리를 누르세요.${touch.matches ? "" : " 누르고 있다가 떼면 세게 내리쳐요."}`,
    },
    { id: "where", at: ".bottom .player", when: (c) => mine(c) && c.view.count < 8, text: advice },
    { id: "last", at: ".last", when: (c) => mine(c) && c.view.last !== null && c.view.count > 1, text: "작은 동그라미가 있는 돌이 상대가 방금 둔 돌이에요." },
    { id: "wait", do: true, at: ".top .player", when: (c) => playing(c) && c.view.turn === 1 - c.seat, text: "이제 상대 차례예요. 테두리가 빛나는 쪽이 둘 사람이에요." },
    { id: "undo", at: ".tools", when: (c) => mine(c) && c.view.count > 5 && c.view.can_undo, text: "잘못 두었으면 <b>무르기</b>로 부탁할 수 있어요. 상대가 허락해야 돌아가요." },
  ],
};

export function stoneNews(before, view, { who }) {
  if (view.ask !== null && before.ask === null) return { seat: view.ask, text: `${who(view.ask)} 한 수만 물러 달래요`, at: ".tools" };
  if (before.ask !== null && view.ask === null && view.count === before.count && !view.over && before.turn === view.turn) return { seat: 1 - before.ask, text: `${who(1 - before.ask)} 무르기를 거절했어요` };
  return null;
}
