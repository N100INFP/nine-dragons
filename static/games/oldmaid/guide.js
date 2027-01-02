// 도둑잡기의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
// 조커가 누구 손에 있는지는 비밀이다. 설명이 뜨는 때와 소리로 새지 않게, 조커 이야기는 글만 다르게 쓴다.
import { el, button } from "/static/ui.js";
import { fly, flip, burst, wave, sfx } from "/static/fx.js";
import { face, back, label } from "/static/games/_cards/cards.js";
import { draggable, forceOf } from "/static/games/_cards/drag.js";
import { twinOf } from "./game.js";

const JOKER = "X2";
export const core = [
  "먼저 손에서 <b>같은 숫자 두 장</b>을 찾아 가운데로 던져 버려요.",
  "차례가 되면 옆 사람 카드를 <b>보지 않고 한 장 뽑아요.</b> 짝이 맞으면 또 버려요.",
  "손패를 다 버리면 탈출! <b>마지막까지 조커를 든 사람이 도둑</b>이에요.",
  "내 카드가 뽑힐 때는 <b>카드를 슬쩍 들어 올려</b> 조커를 뽑게 꾀어 보세요.",
];

/* 튜토리얼 */
const rowOf = (...kids) => { const r = el("div", "row", ...kids); r.style.setProperty("--n", Math.max(2, kids.length)); return el("div", "hand", r); };
const card = (c) => el("div", "pick", face(c));

// 같은 숫자 두 장을 찾아 던져 버린다
function matching(stage, done) {
  const cards = ["H4", "S9", "DK", "C9"], heap = el("div", "heap", el("small", "", "버리는 곳")), box = el("div", "fanbox", heap);
  let used = false, first = null;
  const spots = {};
  const glow = (c) => cards.forEach((x) => spots[x].classList.toggle("twin", x === twinOf(c ?? JOKER, cards)));
  const toss = async (c, force, from) => {
    const other = twinOf(c, cards);
    used = true;
    const starts = [from ?? spots[c].getBoundingClientRect(), spots[other].getBoundingClientRect()];
    spots[c].style.visibility = spots[other].style.visibility = "hidden";
    const two = el("span", "two", face(c), face(other));
    heap.replaceChildren(two);
    sfx("whoosh");
    await Promise.all([c, other].map((x, i) => fly(face(x), starts[i], two.children[i], { ms: 340, arc: 50, delay: i * 50, hide: two, scope: stage })));
    if (!stage.isConnected) return;
    sfx(force === 2 ? "slam" : "place");
    burst(two);
    done("9 두 장을 버렸어요! 무늬는 달라도 괜찮아요. 시작할 때는 모두가 이렇게 한꺼번에 짝을 버려요.");
  };
  const press = (c) => {
    if (used) return;
    if (first && twinOf(first, [c])) { toss(first, 1); return; }
    first = c;
    sfx("pick");
    cards.forEach((x) => spots[x].classList.toggle("chosen", x === c));
  };
  for (const c of cards) {
    const b = spots[c] = button(null, "pick", (e) => { if (!e.detail) press(c); });
    b.append(face(c));
    b.setAttribute("aria-label", label(c));
    draggable(b, {
      can: () => !used,
      move: (dx, dy) => { glow(dx || dy ? c : null); box.classList.toggle("aim", dy < -50 && !!twinOf(c, cards)); },
      drop: ({ dy, tap, speed, from, x, y }) => {
        if (tap) { press(c); return false; }
        const other = twinOf(c, cards), on = other && document.elementsFromPoint(x, y).some((n) => n.closest?.(".pick") === spots[other]);
        if (!other || (!on && dy > -50)) return false;
        toss(c, on ? 1 : forceOf(speed), from);
        return true;
      },
    });
  }
  stage.append(box, rowOf(...cards.map((c) => spots[c])));
}

// 상대 손에서 아래로 당겨 뽑는다
function pulling(stage, done) {
  const mine = rowOf(card("H5"), card("SQ"));
  let used = false;
  const pull = async (b, i, from) => {
    if (used) return;
    used = true;
    const got = ["DQ", JOKER, "C5"][i], show = el("div", "show", back());
    b.style.visibility = "hidden";
    mine.before(show);
    sfx("card");
    await fly(back(), from, show, { ms: 250, hide: show, scope: stage });
    sfx("flip");
    await flip(show, () => show.replaceChildren(face(got)), 320);
    if (!stage.isConnected) return;
    if (got === JOKER) { show.classList.add("joker"); wave(show, { color: "#e2442f", size: 2.4 }); } else burst(show);
    done(got === JOKER ? "앗, 조커예요! 이제 내가 도둑이에요. 다음 사람이 뽑아 가도록 꾀어야 해요." : `${got.slice(1)}이 짝이 맞았어요! 진짜 판에서는 이 두 장을 직접 던져 버려요.`);
  };
  const theirs = rowOf(...[0, 1, 2].map((i) => {
    const b = button(null, "pick", (e) => { if (!e.detail) pull(b, i, b.getBoundingClientRect()); });
    b.append(back());
    b.setAttribute("aria-label", `${i + 1}번째 카드`);
    draggable(b, { can: () => !used, move: (_, dy) => b.classList.toggle("out", dy > 50), drop: ({ dy, from }) => { if (dy <= 50) return false; pull(b, i, from); return true; } });
    return b;
  }));
  stage.append(el("small", "soft", "민지의 손"), theirs, mine, el("small", "soft", "내 손"));
}

// 내 조커를 들어 올려 꾄다
function tempting(stage, done) {
  let once = false;
  const row = rowOf(...["H5", JOKER, "S8"].map((c) => {
    const b = button(null, "pick", () => {
      if (once) return;
      once = true;
      b.classList.add("raised");
      sfx("pick");
      setTimeout(() => { if (stage.isConnected) { b.classList.add("aimed"); b.append(el("span", "finger", "👆")); } }, 700);
      done(c === JOKER ? "조커를 슬쩍 올렸더니 준호가 그 카드를 짚었어요! 늘 조커만 올리면 들키니 가끔은 다른 카드도 올리세요."
        : `${label(c)}를 올렸네요. 이렇게 섞어 쓰면 조커를 올렸을 때 아무도 눈치채지 못해요.`);
    });
    b.append(face(c));
    b.setAttribute("aria-label", label(c));
    return b;
  }));
  stage.append(el("small", "soft", "준호가 내 카드를 뽑으려고 해요"), row);
}

export const tutorial = [
  { title: "같은 숫자는 버려요", text: "한 장을 집으면 짝이 빛나요. <b>짝 위에 겹치거나 가운데로 던져 보세요.</b> 두 장을 차례로 눌러도 돼요.", task: true, show: matching },
  { title: "한 장 뽑기", text: "민지 손에서 한 장을 뽑을 차례예요. <b>마음에 드는 카드를 아래로 쑥 당겨 보세요.</b>", task: true, show: pulling },
  { title: "내가 뽑힐 때", text: "내 손에 조커가 있어요. <b>카드 한 장을 눌러 슬쩍 올려 보세요.</b> 상대에게도 올라온 것이 보여요.", task: true, show: tempting },
  {
    title: "새 카드는 맨 끝에", text: "새로 뽑은 카드는 맨 오른쪽에 들어가요. 조커를 받았다면 상대가 자리를 기억하기 전에 <b>섞기</b>를 누르세요.",
    show: (stage) => stage.append(rowOf(card("H5"), card("S8"), card("CJ"), card(JOKER))),
  },
  {
    title: "도둑은 한 명", text: "짝이 모두 없어지면 조커 한 장만 남아요. 그 카드를 든 사람이 도둑, 나머지는 모두 이겨요.",
    show: (stage) => stage.append(el("div", "jail", face(JOKER), ...Array.from({ length: 5 }, () => el("i")))),
  },
];

/* 처음 나오는 상황 설명 */
const playing = ({ view, seat }) => seat !== null && !view.over && !view.safe.includes(seat);
const myTurn = (c) => playing(c) && c.view.turn === c.seat;
const hunted = (c) => playing(c) && c.view.target === c.seat;
const sorting = (c) => playing(c) && c.view.phase === "sort" && c.view.sorting.includes(c.seat);
const last = ({ view }) => view.last;
const joker = ({ view }) => view.hand.includes(JOKER);

// 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다
export const tips = [
  { id: "over", at: ".jail", when: ({ view }) => view.over, text: "끝까지 조커를 들고 있던 사람이 도둑이에요. 나머지는 모두 이겼어요." },
  { id: "safe", at: ".foes", when: ({ view, seat }) => seat !== null && !view.over && view.safe.includes(seat), text: "손패를 다 털고 탈출했어요! 이긴 거예요. 이제 누가 도둑이 될지 구경하세요." },
  { id: "sortpair", do: true, at: ".panel .twin", when: (c) => sorting(c) && c.find(".panel .chosen"), text: "빛나는 카드가 짝이에요. 이어서 누르면 두 장이 함께 나가요." },
  { id: "sort", do: true, at: ".panel .hand", when: (c) => sorting(c) && c.view.pairs[c.seat] === 0, text: "손에서 같은 숫자 두 장을 찾으세요. 한 장을 집어 짝 위에 겹치거나 가운데로 던지면 버려져요. 조커는 짝이 없어요." },
  { id: "sorted", do: true, at: ".foes", when: (c) => playing(c) && c.view.phase === "sort" && !sorting(c), text: "내 짝은 다 버렸어요. 모두가 다 버리면 첫 차례가 시작돼요." },
  { id: "drop", do: true, at: ".panel .twin", when: (c) => myTurn(c) && c.view.phase === "drop", text: "뽑은 카드가 짝이 맞았어요! 빛나는 두 장을 가운데로 던져 버리세요. 버려야 다음 차례로 넘어가요." },
  { id: "pulled", do: true, at: ".fanbox .aimed", when: (c) => myTurn(c) && c.find(".fanbox .mine .aimed"), text: "짚은 카드예요. 아래로 쑥 당기거나 한 번 더 누르면 뽑아요. 옆 카드로 바꿔도 돼요." },
  { id: "raisedother", do: true, at: ".fanbox .raised", when: (c) => myTurn(c) && c.find(".fanbox .raised"), text: "상대가 한 장을 슬쩍 올렸어요. 뽑으라는 걸까요, 함정일까요?" },
  { id: "pick", do: true, at: ".fanbox", when: (c) => myTurn(c) && c.view.phase === "draw", text: "뽑을 차례예요. 카드를 눌러서 짚어 보세요. 짚기만 하면 아직 뽑은 게 아니에요." },
  { id: "pointed", at: ".fanbox .aimed", when: (c) => hunted(c) && c.find(".fanbox .aimed"), text: "상대가 이 카드를 짚었어요. 아직 마음을 바꿀 수 있으니 표정에 드러내지 마세요." },
  {
    id: "hunted", do: true, at: ".fanbox", when: (c) => hunted(c) && c.view.raised === null,
    text: (c) => joker(c) ? "내 카드가 뽑힐 차례예요. 카드를 누르면 슬쩍 올라와요. 조커를 뽑게 꾀어 보세요." : "내 카드가 뽑힐 차례예요. 카드를 누르면 슬쩍 올라와서 상대를 헷갈리게 할 수 있어요.",
  },
  { id: "raised", at: ".fanbox .raised", when: (c) => hunted(c) && c.view.raised !== null, text: "올라온 카드는 상대에게도 보여요. 다시 누르면 내려가요." },
  { id: "pair", at: ".tray", when: (c) => playing(c) && c.view.phase === "draw" && last(c) && c.view.dropped?.seat === c.seat, text: "짝을 버려서 손패가 줄었어요. 이렇게 다 털면 탈출이에요." },
  {
    id: "kept", at: ".panel .hand", when: (c) => playing(c) && last(c)?.seat === c.seat && !last(c).match && !hunted(c),
    text: "짝이 없어서 맨 끝에 들어갔어요. 자리를 들키기 싫으면 섞기를 누르세요.",
  },
  { id: "someoneout", at: ".foes .gone", when: (c) => playing(c) && c.view.safe.length > 0, text: "손패를 다 턴 사람은 탈출해서 빠져요. 이제 그 사람을 건너뛰고 뽑아요." },
  { id: "final", at: ".foes", when: (c) => playing(c) && c.view.phase !== "sort" && c.view.left.length - c.view.safe.length === 2, text: "둘만 남았어요. 이 둘 가운데 한 명이 도둑이에요. 조커를 뽑지 않게 조심하세요." },
  { id: "watch", do: true, at: ".foes .turn", when: (c) => playing(c) && c.view.phase === "draw" && !myTurn(c) && !hunted(c), text: "노란 테두리가 뽑는 사람, 보라색 점선이 뽑히는 사람이에요. 내 차례도 곧 와요." },
];

/* 남의 행동 알림. 짝이 안 맞은 카드가 무엇이었는지는 절대 적지 않는다. */
export function news(before, view, { who }) {
  const l = view.last, d = view.dropped;
  const drew = l && l.no !== before.last?.no, dropped = d && d.no !== before.dropped?.no && before.phase === "drop";
  if (!drew && !dropped) return null;  // 시작할 때 다 같이 버리는 것은 화면의 더미로 충분하다
  const alive = (v) => v.left.length - v.safe.length, cards = (v) => v.left.reduce((a, b) => a + b, 0);
  const close = !view.over && ((alive(view) === 2 && alive(before) > 2) ? "이제 둘만 남았어요" : alive(view) === 2 && cards(view) === 3 && cards(before) > 3 ? "한 장이면 끝날 수 있어요" : "");
  return [
    drew && { seat: l.seat, text: `${who(l.seat)} 뽑${l.match ? "아서 짝을 맞췄어요!" : "았지만 짝이 안 맞았어요"}`, after: 900 },
    dropped && { seat: d.seat, text: `${who(d.seat)} ${d.pair[0].slice(1)} 두 장을 버렸어요`, after: 300 },
    ...view.safe.filter((s) => !view.over && !before.safe.includes(s)).map((s) => ({ seat: s, text: `${who(s)} 손을 다 털고 탈출했어요!`, at: ".foes .gone" })),
    close && { big: true, text: "누가 도둑일까?", sub: close },
  ];
}
