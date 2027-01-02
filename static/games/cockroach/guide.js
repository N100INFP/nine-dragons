// 허풍 벌레의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { fly, shake, sfx, burst } from "/static/fx.js";
import { NAMES, said, bug, back, flipper, cell, peelable, grab } from "./cards.js";

export const core = [
  "카드 한 장을 뒤집어 건네며 <b>“이건 쥐예요”</b>처럼 말해요. 거짓말해도 돼요.",
  "받은 사람은 <b>진짜인지 거짓말인지</b> 맞혀요. 틀리면 그 카드를 떠안고, 맞히면 건넨 사람이 도로 가져가요.",
  "<b>같은 벌레가 정해진 수만큼 모인 사람 한 명만 져요.</b> 셋 이상이면 4장, 둘이면 5장이에요.",
];

/* 튜토리얼 */
const person = (name, counts, limit = 4) => el("ul", "board", el("li", "", el("div", "who", el("b", "", name)),
  el("div", "pile", ...NAMES.map((_, k) => cell(k, counts[k] ?? 0, limit)))));
const bubble = (who, k) => el("div", "bubble", el("small", "", who), el("div", `line k${k}`, bug(k), el("q", "", said(k))));
const wide = (...kids) => { const box = el("div", "", ...kids); box.style.cssText = "width:min(360px,100%);display:grid;gap:14px"; return box; };

// 쥐 카드를 끌어서 건네고, 뭐라고 말할지 고른다
function tryOffer(stage, done) {
  const list = person("민지", { 1: 2, 4: 3 }), row = list.firstChild, mid = el("div", "scene"), hand = el("div", "kinds hand live");
  row.classList.add("target", "call");
  const card = button("", "kind k4", () => give());
  card.append(bug(4), el("span", "", NAMES[4]));
  hand.style.gridTemplateColumns = "96px";
  hand.style.justifyContent = "center";
  hand.append(card);
  let given = false;
  const give = (_, force = 1) => {
    if (given) return;
    given = true;
    stop();
    row.classList.remove("target", "call");
    sfx(force === 2 ? "slam" : "place");
    hand.style.gridTemplateColumns = "repeat(2, 130px)";
    hand.replaceChildren(...[4, 1].map((k) => {
      const b = button("", `kind k${k}`, () => {
        hand.querySelectorAll("button").forEach((x) => (x.disabled = true));
        mid.replaceChildren(back(), bubble("나 → 민지", k));
        sfx("slam");
        done(k === 4 ? "진짜로 말했어요! 민지가 거짓말이라고 의심하면 쥐 4장이 모여서 져요. 진짜도 좋은 함정이에요."
          : "거짓말을 했어요! 민지가 믿으면 쥐를 떠안아 4장이 모이고, 그러면 져요.");
      });
      b.append(bug(k), el("span", "", `“${said(k)}”`));
      return b;
    }));
    mid.replaceChildren(back(), el("div", "bubble", el("small", "", "나 → 민지"), el("div", "line empty", "이건…")));
  };
  const stop = grab(card, {
    scope: stage, zoneAt: (x, y) => document.elementFromPoint(x, y)?.closest?.(".target") ?? null,
    over: (z) => row.classList.toggle("over", !!z), drop: give,
  });
  stage.append(wide(list, mid, hand));
  return stop;
}

// 거미를 쥐라고 말한 카드를 받아서 맞혀 본다
function tryGuess(stage, done) {
  const card = flipper(6), holder = el("div", "holder", card), row = el("div", "answers");
  const answer = (truth) => async () => {
    row.querySelectorAll("button").forEach((b) => (b.disabled = true));
    sfx("drum", 0.5);
    card.classList.add("tense");
    await new Promise((go) => setTimeout(go, 750));
    card.classList.remove("tense");
    card.classList.add("up");
    sfx("flip");
    await new Promise((go) => setTimeout(go, 400));
    if (!stage.isConnected) return;
    if (truth) shake(stage, 0.5); else burst(holder);
    done(truth ? "거미였어요. 속았네요! 틀렸으니 거미 카드가 내 앞에 놓여요."
      : "거미였어요. 거짓말을 잡아냈어요! 거미 카드는 거짓말한 준호가 도로 가져가요.");
  };
  row.append(button("진짜예요", "primary", answer(true)), button("거짓말이에요", "primary lie", answer(false)));
  stage.append(el("div", "scene", holder, bubble("준호 → 나", 4)), wide(row));
}

export const tutorial = [
  {
    title: "이기는 게 아니라, 지지 않는 게임", text: "벌레와 동물 8종류가 8장씩 있어요. <b>같은 종류 4장</b>이 내 앞에 모이면 나 혼자 져요. 나머지는 모두 이겨요.",
    show: (stage) => stage.append(wide(person("나", { 1: 1, 4: 2 }), person("민지", { 0: 1, 4: 1, 6: 2 }), person("준호", { 2: 1, 4: 4 }))),
  },
  {
    title: "뒤집어서 건네요", text: "민지 앞에 쥐가 벌써 3장이네요. <b>쥐 카드를 끌어서 민지에게 밀어 주고</b>, 뭐라고 말할지 골라 보세요.",
    task: true, show: tryOffer,
  },
  {
    title: "진짜일까, 거짓말일까", text: "이번에는 준호가 나에게 카드를 내밀었어요. 표정을 떠올리며 <b>맞혀 보세요.</b>",
    task: true, show: tryGuess,
  },
  {
    title: "몰래 보고 떠넘기기", text: "맞히기 싫으면 카드를 나만 보고 다른 사람에게 넘길 수 있어요. 새로 거짓말해도 돼요. <b>카드를 꾹 눌러 보세요.</b>",
    task: true, show: (stage, done) => {
      let once = false;
      stage.append(el("div", "scene", peelable(5, () => {
        if (once) return;
        once = true;
        done("전갈이네요! 누르는 동안만 보여서 옆 사람에게 들키지 않아요. 카드를 이미 본 사람에게는 넘길 수 없고, 마지막 남은 사람은 꼭 맞혀야 해요.");
      }), bubble("준호 → 나", 4)));
    },
  },
  {
    title: "빨간 테두리는 위험해요", text: "한 장만 더 모이면 지는 벌레예요. 상대의 빨간 벌레를 노리고, 내 빨간 벌레는 조심하세요. 내 차례에 낼 카드가 한 장도 없어도 져요.",
    show: (stage) => stage.append(wide(person("나", { 0: 1, 6: 3 }), person("민지", { 1: 2, 4: 3, 7: 1 }))),
  },
  {
    title: "둘이 할 때는", text: "모르는 10장을 빼고 시작해요. 넘길 사람이 없으니 꼭 맞혀야 하고, <b>5장</b>이 모이면 져요.",
    show: (stage) => stage.append(wide(person("나", { 2: 2, 5: 4 }, 5), person("민지", { 0: 3, 3: 1 }, 5))),
  },
];

/* 처음 나오는 상황 설명 */
const playing = ({ view, seat }) => seat !== null && !view.over;
const myTurn = (c) => playing(c) && c.view.turn === c.seat;
const shown = (c) => playing(c) && c.view.last && !c.view.trail.length;  // 방금 뒤집힌 카드가 놓여 있다
const near = (view, i) => view.table[i].findIndex((n) => n >= view.limit - 1);
const other = (c) => c.view.table.findIndex((_, i) => i !== c.seat && near(c.view, i) >= 0);
const claims = (c) => c.find(".claims");

// 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다
export const tips = [
  { id: "overset", at: ".board .lost", when: ({ view }) => view.over && view.reason === "set", text: ({ view }) => `같은 벌레 ${view.limit}장이 모여서 판이 끝났어요. 진 사람은 한 명이고 나머지는 모두 이겼어요.` },
  { id: "overempty", at: ".board .lost", when: ({ view }) => view.over && view.reason === "empty", text: "내밀 차례인데 손에 카드가 없어서 졌어요. 카드를 자주 떠안으면 손패도 빨리 줄어요." },

  // 받았을 때
  {
    id: "claimdanger", at: ".bubble", when: (c) => myTurn(c) && c.view.phase === "respond" && c.view.table[c.seat][c.view.trail.at(-1).claim] >= c.view.limit - 1,
    text: ({ view }) => `조심하세요! 이 말이 진짜인데 거짓말이라고 하면 ${NAMES[view.trail.at(-1).claim]} ${view.limit}장이 모여서 바로 져요.`,
  },
  {
    id: "forced", do: true, at: ".answers", when: (c) => myTurn(c) && c.view.phase === "respond" && !c.view.canPeek && c.view.left.length > 2,
    text: "다른 사람은 모두 카드를 봤어요. 마지막 사람은 넘길 수 없고 꼭 맞혀야 해요.",
  },
  {
    id: "respond", do: true, at: ".answers", when: (c) => myTurn(c) && c.view.phase === "respond",
    text: "나에게 온 카드예요. 말풍선이 진짜인지 거짓말인지 맞혀요. 틀리면 내가 떠안고, 맞히면 내민 사람이 가져가요.",
  },
  {
    id: "peek", at: ".answers .peek", when: (c) => playing(c) && c.find(".answers .peek"),
    text: "맞히기 어려우면 나만 보고 다른 사람에게 떠넘길 수 있어요. 대신 보고 나면 맞힐 수는 없어요.",
  },
  // 몰래 본 뒤
  { id: "hold", do: true, at: ".peel", when: (c) => myTurn(c) && c.view.phase === "relay" && !c.root.classList.contains("peeked"), text: "카드를 꾹 누르고 있으면 나에게만 앞면이 보여요. 옆 사람이 못 보게 살짝 보세요." },
  { id: "relay", do: true, at: ".peel", when: (c) => myTurn(c) && c.view.phase === "relay" && c.find(".target"), text: "이제 카드를 끌어서 아직 안 본 사람에게 밀어 주세요. 위에서 사람을 눌러도 돼요." },
  { id: "relayclaim", do: true, at: ".claims", when: (c) => myTurn(c) && c.view.phase === "relay" && claims(c) && !c.find(".claims .picked"), text: "앞사람과 똑같이 말해도 되고, 다른 이름으로 바꿔 말해도 돼요." },

  // 내밀 때
  { id: "say", do: true, at: ".claims", when: (c) => myTurn(c) && claims(c) && !c.find(".claims .picked"), text: "이 카드를 무엇이라고 말할지 골라요. 진짜를 말해도, 거짓말을 해도 돼요." },
  { id: "go", do: true, at: ".go", when: (c) => myTurn(c) && claims(c) && c.find(".claims .picked"), text: "누르면 카드와 함께 이 말이 나가요. 그 전까지는 아무에게도 보이지 않아요." },
  { id: "tapped", do: true, at: ".board .call", when: (c) => myTurn(c) && c.view.phase === "offer" && c.find(".hand .picked") && c.find(".board .call"), text: "카드를 골랐어요. 이제 받을 사람을 누르세요." },

  // 방금 뒤집힌 카드의 결말
  { id: "fooled", at: ".result", when: (c) => shown(c) && c.view.last.by === c.seat && !c.view.last.right, text: "틀려서 내가 카드를 떠안았어요. 떠안은 카드는 끝까지 내 앞에 남아요." },
  { id: "caught", at: ".result", when: (c) => shown(c) && c.view.last.from === c.seat && c.view.last.right, text: "상대가 맞혀서 내가 낸 카드가 내 앞으로 돌아왔어요." },
  { id: "guessed", at: ".result", when: (c) => shown(c) && c.view.last.by === c.seat && c.view.last.right, text: ({ room, view }) => view.last.truth ? "진짜라고 믿은 것이 맞았어요! 카드는 내민 사람이 도로 가져가요." : "거짓말을 잡아냈어요! 카드는 내민 사람이 도로 가져가요." },
  { id: "passed", at: ".result", when: (c) => shown(c) && c.view.last.from === c.seat && !c.view.last.right, text: "상대가 틀려서 카드를 떠안았어요. 성공이에요!" },
  { id: "others", at: ".result", when: (c) => shown(c) && ![c.view.last.by, c.view.last.from].includes(c.seat), text: "다른 두 사람의 승부예요. 누가 거짓말을 자주 하는지 기억해 두면 나중에 도움이 돼요." },
  { id: "mydanger", at: ".board .me .danger", when: (c) => playing(c) && near(c.view, c.seat) >= 0, text: ({ view, seat }) => `위험해요! ${NAMES[near(view, seat)]} 한 장만 더 모이면 져요. 누가 이 이름을 말하면 특히 조심하세요.` },
  { id: "danger", at: ".board li:not(.me) .danger", when: (c) => playing(c) && other(c) >= 0, text: "빨간 테두리는 한 장만 더 모이면 지는 벌레예요. 내 손에 같은 카드가 있다면 기회예요." },
  { id: "low", at: ".hand", when: (c) => myTurn(c) && c.view.phase === "offer" && c.view.left[c.seat] <= 2, text: "손패가 얼마 안 남았어요. 다 쓰고도 또 내가 내밀 차례가 되면 져요." },
  { id: "takerleads", at: ".hand", when: (c) => shown(c) && myTurn(c) && c.view.last.taker === c.seat, text: "카드를 떠안은 사람이 다음 카드를 내밀어요. 이번엔 내가 되갚을 차례예요." },
  { id: "offer", do: true, at: ".hand", when: (c) => myTurn(c) && c.view.phase === "offer" && !claims(c) && !c.find(".hand .picked"), text: "손패 한 장을 끌어서, 위에 있는 사람에게 밀어 주세요. 카드를 누른 다음 사람을 눌러도 돼요." },

  // 남의 차례
  { id: "seen", at: ".board .mark", when: (c) => playing(c) && c.view.trail.length > 1, text: "“봤어요”라고 적힌 사람은 진짜 정체를 알아요. 그 사람에게는 다시 넘길 수 없어요." },
  { id: "relaywatch", at: ".scene", when: (c) => playing(c) && c.view.phase === "relay" && c.view.turn !== c.seat, text: "맞히지 않고 몰래 봤어요. 이제 새로 말을 붙여 아직 안 본 사람에게 넘길 거예요. 나일 수도 있어요!" },
  { id: "sent", at: ".scene", when: (c) => playing(c) && c.view.phase === "respond" && c.view.trail.at(-1).from === c.seat, text: "내 카드가 나갔어요. 상대가 고민하는 동안 표정을 들키지 마세요. 내 카드는 꾹 누르면 다시 볼 수 있어요." },
  { id: "watch", at: ".scene", when: (c) => playing(c) && c.view.phase === "respond" && c.view.turn !== c.seat, text: "다른 사람에게 간 카드예요. 맞히지 않고 나에게 넘길 수도 있으니 잘 들어 두세요." },
  { id: "wait", at: ".arena .status", when: (c) => playing(c) && c.view.phase === "offer" && c.view.turn !== c.seat, text: "노란 테두리가 지금 차례인 사람이에요. 카드를 골라 누군가에게 내밀 거예요." },
];

// 남의 행동. 답의 결과는 게임판의 연출이 보여 준다.
export function news(before, view, { seat, who, name }) {
  const lines = [], step = view.trail.at(-1), last = view.last;
  const revealed = last && last.no !== before.last?.no;
  if (revealed && !view.over && view.table[last.taker][last.kind] === view.limit - 1) {
    lines.push({ big: true, text: `${NAMES[last.kind]} ${view.limit - 1}장, 위험!`, sub: `${who(last.taker)} 한 장만 더 모으면 져요` });
  }
  if (revealed) lines.push({ seat: last.by, text: `${who(last.by)} “${last.truth ? "진짜!" : "거짓말!"}”이라고 했어요`.replace("진짜!”이라고", "진짜!”라고"), at: `.board [data-seat="${last.by}"]`, after: 100 });
  else if (before.phase === "respond" && view.phase === "relay") lines.push({ seat: view.turn, text: `${who(view.turn)} 카드를 몰래 봤어요`, at: `.board [data-seat="${view.turn}"]` });
  if (step && (revealed || view.trail.length > before.trail.length)) {
    lines.push({ seat: step.from, text: `${who(step.from)} ${step.to === seat ? "나" : `${name(step.to)}님`}에게 내밀었어요`, at: `.board [data-seat="${step.to}"]`, after: revealed ? 3400 : 300 });
  }
  return lines;
}
