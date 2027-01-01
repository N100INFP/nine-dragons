// 원카드의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { fly, shake, burst, wave, sfx } from "/static/fx.js";
import { face, back, suit, label } from "/static/games/_cards/cards.js";
import { draggable, forceOf } from "/static/games/_cards/drag.js";
import { SUITS, DAMAGE, rankOf } from "./game.js";

export const core = [
  "가운데 카드와 <b>무늬나 숫자가 같은</b> 카드를 한 장씩 내요. 낼 게 없으면 한 장 먹어요.",
  "<b>2, A, 조커는 공격!</b> 막지 못하면 카드를 잔뜩 먹어요.",
  "한 장 남으면 남보다 먼저 <b>“원카드!”</b>를 눌러요. 손패를 먼저 다 내면 이겨요.",
];

/* 튜토리얼 */
const pileOf = (card) => el("div", "pile", face(card));
const badge = (...kids) => el("div", "need", ...kids);
const fire = (n) => { const e = el("div", "fire", el("small", "", "공격"), el("b", "", `+${n}`)); e.style.setProperty("--heat", Math.min(1, n / 15)); return e; };
const scene = (pile, side) => el("div", "middle", el("div", "deck", back()), pile, el("div", "side", side));
const named = (card, name, what) => el("figure", "", face(card), el("figcaption", "", el("b", "", name), what));

// 손패를 던져 보는 쪽. good(카드)이면 꽂히고, 아니면 bad의 설명이 뜬다
function throwing({ top, side, hand, good, bad, after }) {
  return (stage, done) => {
    const pile = pileOf(top), box = scene(pile, side), row = el("div", "row"), note = el("p", "why", "");
    let used = false;
    row.style.setProperty("--n", Math.max(2, hand.length));
    const play = async (b, c, force, from) => {
      if (used) return;
      if (!good(c)) { note.textContent = bad(c); sfx("bad"); shake(b, 0.4); return; }
      used = true;
      note.textContent = "";
      b.style.visibility = "hidden";
      pile.classList.remove("aim");
      sfx("whoosh");
      const card = face(c);
      pile.append(card);
      await fly(face(c), from, card, { ms: [480, 340, 230][force], arc: 40, spin: [0, 180, 360][force], hide: card, scope: stage });
      if (!stage.isConnected) return;
      sfx(force === 2 ? "slam" : "place");
      if (DAMAGE(c)) { burst(card, { colors: ["#ff7a2e", "#ffd24a", "#e2442f"] }); wave(card, { color: "#ff7a2e" }); shake(pile, 0.5); }
      box.lastChild.replaceChildren(...[after?.(c)].filter(Boolean));
      done(good(c));
    };
    row.append(...hand.map((c) => {
      const b = button(null, "hcard", (e) => { if (!e.detail) play(b, c, 1, b.getBoundingClientRect()); });
      b.append(face(c));
      b.setAttribute("aria-label", label(c));
      draggable(b, {
        can: () => !used,
        move: (_, dy) => pile.classList.toggle("aim", dy < -45),
        drop: ({ dy, tap, speed, from }) => { if (tap || dy < -45) play(b, c, tap ? 1 : forceOf(speed), from); },
      });
      return b;
    }));
    stage.append(box, note, el("div", "hand", row));
  };
}

// 낼 카드가 없어 더미에서 끌어오는 쪽
function drawing(stage, done) {
  const deck = button(null, "deck", (e) => { if (!e.detail) take(deck.getBoundingClientRect()); }), row = el("div", "row", ...["C4", "D10"].map((c) => el("div", "hcard", face(c))));
  deck.append(back());
  deck.setAttribute("aria-label", "카드 더미, 눌러서 먹기");
  row.style.setProperty("--n", 3);
  let used = false;
  const take = async (from) => {
    if (used) return;
    used = true;
    const b = el("div", "hcard", face("S8"));
    row.append(b);
    sfx("card");
    await fly(face("S8"), from, b, { ms: 320, hide: b, scope: stage });
    if (stage.isConnected) done("한 장 먹었어요. 먹으면 차례가 끝나요. 낼 카드가 있어도 아끼고 싶으면 일부러 먹을 수 있어요.");
  };
  draggable(deck, { can: () => !used, ghost: back, scope: stage, drop: ({ dy, tap, from }) => { if (tap || dy > 50) take(from); } });
  stage.append(el("div", "middle", deck, pileOf("H6"), el("div", "side", badge(el("small", "", "지금 무늬"), suit("H")))), el("div", "hand", row));
}

// 단추가 갑자기 뜨면 얼마나 빨리 누르는지 재어 본다
function calling(stage, done) {
  const spot = el("div", "calls"), area = el("div", "table", el("div", "foes", el("li", "one", el("div", "who", el("b", "", "엄마")), el("div", "cards", el("span", "fan", el("i")), el("em", "", "1장")))), spot);
  stage.append(area);
  const timer = setTimeout(() => {
    const born = performance.now(), b = button(null, "call", null);
    b.append(el("b", "", "원카드!"), el("small", "", "엄마 한 장! 먼저 외쳐요"));
    const shout = () => {
      if (b.disabled) return;
      b.disabled = true;
      const sec = (performance.now() - born) / 1000;
      sfx("slam", 0.3);
      burst(b);
      done(`${sec.toFixed(1)}초 만에 외쳤어요! ${sec < 1.2 ? "아주 빨라요." : "더 빨라야 이길 수 있어요."} 남이 먼저 외치면 한 장 남은 사람이 한 장 먹어요.`);
    };
    b.onpointerdown = b.onclick = shout;
    spot.append(b);
    sfx("pick");
  }, 1500 + Math.random() * 1500);
  return () => clearTimeout(timer);
}

export const tutorial = [
  {
    title: "무늬나 숫자를 맞춰요", text: "가운데에 하트 6이 있어요. 낼 수 있는 카드를 골라 <b>가운데로 휙 던져 보세요.</b> 눌러도 나가요.", task: true,
    show: throwing({
      top: "H6", side: badge(el("small", "", "지금 무늬"), suit("H")), hand: ["S6", "H9", "D8"],
      good: (c) => c === "S6" ? "숫자 6이 같아서 냈어요. 이제 다음 사람은 스페이드나 6을 내야 해요." : c === "H9" && "무늬가 같은 하트라서 냈어요. 이제 다음 사람은 하트나 9를 내야 해요.",
      bad: () => "다이아몬드 8은 무늬도 숫자도 달라서 낼 수 없어요.",
      after: (c) => badge(el("small", "", "지금 무늬"), suit(c[0])),
    }),
  },
  { title: "낼 카드가 없으면 먹어요", text: "하트도 6도 없네요. <b>왼쪽 더미에서 한 장을 내 손으로 끌어오세요.</b>", task: true, show: drawing },
  {
    title: "공격이다!", text: "앞사람이 2로 공격했어요. 이대로면 2장을 먹어요. <b>카드를 던져서 막아 보세요.</b>", task: true,
    show: throwing({
      top: "S2", side: fire(2), hand: ["S9", "S3", "H2", "SA"],
      good: (c) => ({ S3: "같은 무늬의 3은 방패예요! 2 공격이 사라졌어요.", H2: "2로 떠넘겼어요! 다음 사람은 4장을 막아야 해요.", SA: "스페이드 A는 5장! 이제 다음 사람은 7장을 막아야 해요." })[c],
      bad: () => "평범한 카드로는 공격을 막을 수 없어요. 공격 카드나 3이 필요해요.",
      after: (c) => (c === "S3" ? null : fire(2 + DAMAGE(c))),
    }),
  },
  {
    title: "공격 카드의 세기", text: "<b>같거나 더 센</b> 공격으로만 떠넘길 수 있어요. 2는 A를 못 막아요. 조커는 흑백이면 검은 무늬, 컬러면 빨간 무늬 위에 내요.",
    show: (stage) => stage.append(el("div", "gallery", named("H2", "2", "2장"), named("HA", "A", "3장"), named("SA", "스페이드 A", "5장"), named("X1", "흑백 조커", "5장"), named("X2", "컬러 조커", "7장"))),
  },
  {
    title: "재주 있는 카드", text: "이 카드들로 흐름을 바꿔요. 둘이 할 때는 J와 Q도 한 번 더 내는 카드가 돼요.",
    show: (stage) => stage.append(el("div", "gallery", named("H7", "7", "무늬 바꾸기"), named("SJ", "J", "건너뛰기"), named("DQ", "Q", "거꾸로"), named("CK", "K", "한 번 더"))),
  },
  { title: "원카드!", text: "누가 한 장 남으면 모두에게 단추가 떠요. 곧 엄마 손에 한 장이 남아요. <b>단추가 뜨면 바로 누르세요!</b>", task: true, show: calling },
];

/* 처음 나오는 상황 설명 */
const playing = ({ view, seat }) => seat !== null && !view.over && !view.out.includes(seat);
const myTurn = (c) => playing(c) && c.view.turn === c.seat;
const event = (view, type) => view.events.find((e) => e.type === type);
const played = (c, rank) => { const e = event(c.view, "play"); return e && rankOf(e.card) === rank ? e : null; };
const can = (c, test) => c.view.playable.some(test);

// 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다
export const tips = [
  { id: "over", at: ".foes", when: ({ view }) => view.over, text: "한 사람이 손패를 다 내면 바로 끝나요. 혼자 남을 때까지 모두 파산해도 끝나요." },
  // 급한 것: 외치기
  { id: "callme", do: true, at: ".call.me", when: (c) => playing(c) && c.find(".call.me"), text: "빨리 누르세요! 내가 한 장 남았어요. 남이 먼저 누르면 한 장 먹어요." },
  { id: "callother", do: true, at: ".call:not(.me)", when: (c) => playing(c) && c.find(".call:not(.me)"), text: "한 장 남은 사람이 있어요. 그 사람보다 먼저 누르면 한 장을 먹일 수 있어요!" },
  { id: "caughtme", at: ".foes .me", when: (c) => playing(c) && event(c.view, "call")?.who === c.seat && event(c.view, "call").seat !== c.seat, text: "남이 먼저 외쳐서 한 장 먹었어요. 다음에는 한 장 남자마자 누르세요." },
  { id: "caught", at: ".foes", when: (c) => playing(c) && event(c.view, "call") && event(c.view, "call").who !== c.seat && event(c.view, "call").seat !== event(c.view, "call").who, text: "다른 사람이 먼저 외쳐서, 한 장 남았던 사람이 한 장 먹었어요." },
  { id: "called", at: ".foes", when: (c) => playing(c) && event(c.view, "call") && event(c.view, "call").seat === event(c.view, "call").who, text: "본인이 먼저 외쳐서 무사해요. 이제 마지막 한 장만 내면 이겨요. 낼 수 없게 막아야 해요!" },
  // 내가 파산했거나 누가 파산했을 때
  { id: "bustme", at: ".foes .me", when: ({ view, seat }) => seat !== null && !view.over && view.out.includes(seat), text: ({ view }) => `손패가 ${view.bust}장이 되어 파산했어요. 이번 판은 구경하고 다음 판에 다시 해요.` },
  { id: "bust", at: ".foes .gone", when: (c) => playing(c) && c.view.out.length > 0, text: ({ view }) => `손패가 ${view.bust}장이 되면 파산해서 빠져요. 그 카드는 더미로 돌아가요.` },
  // 내 차례에 할 일
  { id: "suits", do: true, at: ".suits", when: (c) => myTurn(c) && c.find(".suits"), text: "7은 무늬를 바꿔요. 내 손에 많은 무늬를 고르면 다음에 내기 쉬워요." },
  { id: "shield", do: true, at: ".hcard.ok", when: (c) => myTurn(c) && c.view.stack > 0 && can(c, (x) => rankOf(x) === "3"), text: "같은 무늬의 3은 방패예요. 내면 2 공격이 통째로 사라져요." },
  { id: "defend", do: true, at: ".hcard.ok", when: (c) => myTurn(c) && c.view.stack > 0 && c.view.playable.length, text: ({ view }) => `공격을 받았어요! 빛나는 카드를 던지면 다음 사람에게 떠넘겨요. 못 막으면 ${view.stack}장을 먹어요.` },
  { id: "hit", do: true, at: ".panel > button", when: (c) => myTurn(c) && c.view.stack > 0 && !c.view.playable.length, text: ({ view }) => `막을 카드가 없어요. ${view.stack}장을 먹어야 해요. 먹고 나면 공격은 사라지고 차례가 끝나요.` },
  { id: "last", do: true, at: ".hcard", when: (c) => myTurn(c) && c.view.hand.length === 1 && c.view.playable.length === 1 && !c.view.calls.includes(c.seat), text: "마지막 한 장이에요! 던지면 이겨요." },
  { id: "again", do: true, at: ".hand", when: (c) => myTurn(c) && !c.view.stack && event(c.view, "play")?.seat === c.seat, text: "한 번 더 내는 카드였어요. 이어서 한 장 더 내세요. 낼 게 없으면 한 장 먹어야 해요." },
  { id: "jokerturn", do: true, at: ".need", when: (c) => myTurn(c) && !c.view.stack && c.view.pile.at(-1)[0] === "X", text: ({ view }) => `조커 위에는 ${view.pile.at(-1) === "X2" ? "빨간" : "검은"} 무늬면 무엇이든 낼 수 있어요. 숫자는 상관없어요.` },
  { id: "changed", do: true, at: ".need", when: (c) => myTurn(c) && !c.view.stack && c.find(".need.changed"), text: ({ view }) => `누가 7로 무늬를 바꿨어요. 지금은 ${SUITS[view.suit]}나 7을 내야 해요.` },
  { id: "nothing", do: true, at: ".deck", when: (c) => myTurn(c) && !c.view.stack && !c.view.playable.length, text: "낼 수 있는 카드가 없어요. 더미에서 한 장을 내 손으로 끌어오거나, 아래 단추를 누르세요." },
  { id: "play", do: true, at: ".hcard.ok", when: (c) => myTurn(c) && !c.view.stack && c.view.playable.length, text: "빛나는 카드를 낼 수 있어요. 가운데로 휙 던지거나 눌러서 내세요." },
  // 방금 일어난 일
  { id: "attack", at: ".fire", when: (c) => playing(c) && c.view.stack > 0 && event(c.view, "play")?.seat === c.seat, text: "공격했어요! 다음 사람이 막지 못하면 이만큼 먹어요. 돌고 돌아 나에게 올 수도 있어요." },
  { id: "stack", at: ".fire", when: (c) => playing(c) && c.view.stack > 0, text: "공격이 오가고 있어요. 막을 때마다 장수가 쌓이고, 못 막는 사람이 모두 먹어요." },
  { id: "shielded", at: ".pile", when: (c) => playing(c) && event(c.view, "play")?.effect === "shield", text: "3으로 공격을 막았어요. 쌓였던 장수가 사라졌어요." },
  { id: "tookhit", at: ".foes", when: (c) => playing(c) && event(c.view, "draw")?.hit, text: "공격을 막지 못해 쌓인 장수를 모두 먹었어요. 다음 사람부터는 평소처럼 내요." },
  { id: "skipped", at: ".foes", when: (c) => playing(c) && played(c, "J")?.skipped !== undefined, text: "J가 나와서 다음 사람이 한 번 쉬어요." },
  { id: "reverse", at: ".ring", when: (c) => playing(c) && played(c, "Q") && c.view.left.length - c.view.out.length > 2, text: "Q가 나와서 도는 방향이 바뀌었어요. 둥근 화살표가 지금 방향이에요." },
  { id: "king", at: ".foes", when: (c) => playing(c) && played(c, "K") && c.view.turn !== c.seat, text: "K를 낸 사람은 한 번 더 내요." },
  { id: "reshuffle", at: ".deck", when: (c) => playing(c) && event(c.view, "shuffle"), text: "더미가 다 떨어져서, 냈던 카드를 섞어 다시 쌓았어요." },
  { id: "drew", at: ".hand", when: (c) => playing(c) && event(c.view, "draw")?.seat === c.seat, text: "먹으면 차례가 끝나요. 방금 먹은 카드는 다음 차례부터 낼 수 있어요." },
  { id: "nearbust", at: ".foes .me", when: (c) => playing(c) && c.view.bust && c.view.hand.length >= c.view.bust - 5, text: ({ view }) => `손패가 많아졌어요. ${view.bust}장이 되면 파산하니 조심하세요.` },
  { id: "wait", do: true, at: ".foes .turn", when: (c) => playing(c) && c.view.turn !== c.seat && !c.view.events.length, text: "노란 테두리가 지금 차례인 사람이에요. 화살표 방향으로 돌아가요." },
  { id: "one", at: ".foes .one:not(.me)", when: (c) => playing(c) && c.find(".foes .one:not(.me)"), text: "한 장 남은 사람이 있어요. 공격하거나 무늬를 바꿔서 막으세요." },
];

/* 남의 행동 알림 */
const josa = (word) => { const k = word.charCodeAt(word.length - 1) - 0xac00; return `${word}${k >= 0 && k < 11172 && k % 28 && k % 28 !== 8 ? "으로" : "로"}`; };
export function news(before, view, { who, name, seat }) {
  if (view.no === before.no) return null;
  return view.events.flatMap((e) => {
    if (e.type === "play") {
      const hit = DAMAGE(e.card), card = label(e.card);
      const text = hit ? `${who(e.seat)} ${card} 공격! 모두 ${view.stack}장` : e.effect === "shield" ? `${who(e.seat)} 3으로 공격을 막았어요`
        : e.effect === "suit" ? `${who(e.seat)} 무늬를 ${josa(SUITS[view.suit])} 바꿨어요`
          : e.effect === "skip" && e.skipped !== undefined ? `${who(e.seat)} ${name(e.skipped)}님을 건너뛰었어요`
            : `${who(e.seat)} ${card} 냈어요`;
      return [{ seat: e.seat, text, after: 350 },
        hit && view.stack >= 10 && before.stack < 10 && !view.over && { big: true, text: `${view.stack}장 공격!`, sub: view.turn === seat ? "내가 막을 수 있을까요?" : `${name(view.turn)}님이 막을 수 있을까요?` }];
    }
    if (e.type === "draw") return { seat: e.seat, text: e.hit ? `${who(e.seat)} 공격을 못 막고 ${e.count}장 먹었어요` : `${who(e.seat)} 한 장 먹었어요`, after: 300 };
    if (e.type === "bust") return { big: true, text: `${name(e.seat)}님 파산!`, sub: `손패가 ${e.count}장이 됐어요` };
    return [];
  });
}
