// 어울숲의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { burst, fly, pop, sfx, shake, wave } from "/static/fx.js";
import { HEX, NAMES, SQUASH, animal, cardFace, html, stackArt, tokenSvg, topOf } from "./art.js";
import { grabber, inside } from "./drag.js";
import { PARTS } from "./game.js";

export const core = [
  "접시 하나에서 <b>토큰 3개</b>를 가져와 내 땅에 놓아요. 쌓으면 나무, 산, 집이 돼요.",
  "내 땅이 카드의 무늬와 같아지면 그 자리에 <b>동물</b>이 찾아와요.",
  "누군가의 빈칸이 <b>2칸 이하</b>가 되면 마지막 라운드. 풍경과 동물 점수를 더해 가장 높은 사람이 이겨요.",
];

/* 튜토리얼 장면. cells는 [가로 줄, 세로 반 칸, 쌓은 토큰, 동물] */
function scene(cells, { on = [], small = false } = {}) {
  const at = cells.map(([q, y]) => [q * 75, y * 43.3 * SQUASH]), xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
  const x = Math.min(...xs) - 54, top = Math.min(...ys.map((y, i) => y + topOf(cells[i][2]) - 50)), w = Math.max(...xs) + 54 - x, h = Math.max(...ys) + 46 - top;
  const order = cells.map((_, i) => i).sort((a, b) => at[a][1] - at[b][1]);
  return html(`lesson${small ? " small" : ""}`, `<svg viewBox="${x} ${top} ${w} ${h}">${order.map((i) => {
    const [, , stack, pet] = cells[i];
    return `<g class="cell${on.includes(i) ? " on" : ""}" data-cell="${i}" transform="translate(${at[i][0]} ${at[i][1]})"><polygon points="${HEX}" class="ground"/>${stack ? stackArt(stack, pet && !stack.endsWith("L")) : ""}${pet ? animal(pet, topOf(stack) - (stack.endsWith("L") ? 20 : 0)) : ""}</g>`;
  }).join("")}</svg>`);
}
const cellAt = (stage) => (x, y) => { const n = document.elementFromPoint(x, y)?.closest?.(".cell.on"); return n && stage.contains(n) ? n : null; };
const FROG = { id: "g1", group: "animal", name: "개구리", face: "🐸", pattern: [["", "W"], ["0", "F"], ["5", "F"]], values: [4, 10, 16] };
const DEER = { id: "g2", group: "animal", name: "사슴", face: "🦌", pattern: [["", "L1"], ["00", "H"], ["0", "L1"]], values: [5, 10, 17] };
const EWE = { id: "g3", group: "animal", name: "양", face: "🐑", pattern: [["", "F"], ["5", "H"], ["3", "H"]], values: [4, 9] };

// 접시에서 토큰을 가져온다
function takeDish(stage, done) {
  const box = el("div", "dishes"), hand = el("div", "hand");
  let used = false;
  box.append(...["TLF", "WRR", "LHW"].map((set) => {
    const b = button("", "dish", async () => {
      if (used) return;
      used = true;
      b.classList.add("picked");
      sfx("whoosh");
      const from = b.getBoundingClientRect();
      b.replaceChildren();
      hand.innerHTML = [...set].map((t) => `<span class="tok">${tokenSvg(t)}</span>`).join("");
      await Promise.all([...hand.querySelectorAll(".token")].map((n, i) => fly(n, { left: from.left + 20, top: from.top + 20, width: 42, height: 42 }, n, { delay: i * 70, spin: 360, scope: stage, hide: n })));
      done(`${[...set].map((t) => NAMES[t]).join(", ")}을(를) 가져왔어요. 이제 이 셋을 모두 내 땅에 놓으면 돼요.`.replace(/(.)을\(를\)/, (_, c) => c + ((c.charCodeAt(0) - 0xac00) % 28 ? "을" : "를")));
    });
    b.innerHTML = [...set].map(tokenSvg).join("");
    return b;
  }));
  stage.append(box, hand);
}

// 잎을 줄기 위에 얹어 나무를 만든다
function buildTree(stage, done) {
  const land = el("div"), hand = html("hand", `<button class="tok on">${tokenSvg("L")}</button>`);
  const cells = [[0, 1, "W"], [1, 0, "TT"], [1, 2, ""], [2, 1, "T"]];
  let used = false;
  const draw = (on) => land.replaceChildren(scene(cells, { on }));
  const put = (i) => {
    if (used) return;
    used = true;
    cells[i][2] += "L";
    hand.style.visibility = "hidden";
    draw([]);
    const n = land.querySelector(`[data-cell="${i}"]`);
    sfx("place", 0.6);
    shake(land, 0.3);
    burst(n, { colors: ["#74bf4d", "#fff6d0"] });
    done(i === 1 ? "줄기 2개 위에 잎! 키 3 나무가 되어 7점이에요. 가장 비싼 나무예요."
      : i === 3 ? "줄기 위에 잎을 얹어 키 2 나무가 됐어요. 3점이에요."
        : "잎만 놓으면 키 1 나무, 1점이에요. 줄기 위에 얹으면 3점이나 7점이 돼요.");
  };
  draw([1, 2, 3]);
  land.onclick = (e) => { const n = e.target.closest(".cell.on"); if (n) put(+n.dataset.cell); };
  stage.append(land, hand);
  const g = grabber(stage, (t) => {
    const tok = !used && t.closest(".tok");
    return tok ? { from: tok, ghost: html("", tokenSvg("L")), size: [64, 64], quick: true, up: 44, over: cellAt(stage), drop: (n) => put(+n.dataset.cell) } : null;
  });
  return g.destroy;
}

// 카드를 꾹 눌러 내 자리로 데려온다
function takeCard(stage, done) {
  const row = el("div", "cards row-card", ...[DEER, FROG, EWE].map((c) => cardFace(c)));
  const slots = el("div", "cards held", ...[1, 2, 3, 4].map(() => el("div", "slot", "빈자리")));
  let used = false;
  const hint = el("small", "soft", "위에서 한 장을 꾹 눌러 아래로");
  stage.append(row, hint, slots);
  const g = grabber(stage, (t) => {
    const c = !used && t.closest(".row-card .card");
    return c ? {
      from: c, ghost: c.cloneNode(true), size: [c.offsetWidth, c.offsetHeight],
      start: () => slots.classList.add("zoned"), end: () => slots.classList.remove("zoned"),
      over: (x, y, finger) => (inside(slots, x, y, 16) || inside(slots, x, finger, 16) ? slots : null),
      drop: () => {
        used = true;
        slots.firstChild.replaceWith(c);
        row.append(el("div", "slot"));
        sfx("card");
        pop(c, 1.12);
        done("내 카드가 됐어요! 카드는 한 차례에 한 장, 모두 4장까지 가질 수 있어요. 눌러서 크게 볼 수도 있어요.");
      },
    } : null;
  });
  row.onclick = (e) => { if (!used && e.target.closest(".card")) { hint.textContent = "잠깐 누르고 있으면 카드가 들려요"; shake(hint, 0.3); } };
  return g.destroy;
}

// 무늬가 맞은 땅에 동물을 놓는다
function callFrog(stage, done) {
  const cells = [[0, 1, "R"], [0, 3, "TL"], [1, 0, "F"], [1, 2, "W"], [1, 4, ""], [2, 1, "F"], [2, 3, "W"]];
  // 개구리 무늬: 물에 꽃밭 두 칸이 나란히 맞닿은 곳
  cells[2][2] = "F"; cells[5][2] = "F";
  const land = el("div"), card = cardFace(FROG, 0, "ready");
  const cards = el("div", "cards held", card);
  cards.style.cssText = "width:96px;grid-template-columns:1fr";
  let used = false;
  const put = () => {
    if (used) return;
    used = true;
    cells[3][3] = "🐸";
    land.replaceChildren(scene(cells));
    card.replaceWith(cardFace(FROG, 1));
    const n = land.querySelector('[data-cell="3"] .pet');
    sfx("good");
    wave(n);
    burst(n, { colors: ["#ffd44d", "#ff9d7a", "#fff"] });
    done("개구리가 찾아와 4점! 같은 무늬를 또 만들면 10점, 16점으로 올라가요.");
  };
  land.append(scene(cells, { on: [3] }));
  land.onclick = (e) => { if (e.target.closest(".cell.on")) put(); };
  stage.append(el("div", "gallery", cards, land));
  land.firstChild.style.width = "210px";
  const g = grabber(stage, (t) => {
    const c = !used && t.closest(".card");
    return c ? { from: c, ghost: html("runner", "🐸"), size: [64, 64], up: 44, over: cellAt(stage), drop: put } : null;
  });
  return g.destroy;
}

const shown = (cells, points, words) => el("figure", "", scene(cells, { small: true }), html("", `<b>${points}</b>${words}`, "figcaption"));
export const tutorial = [
  {
    title: "접시에서 토큰 3개", text: "내 차례에는 접시 하나를 골라 토큰 3개를 모두 가져와요. <b>접시 하나를 눌러 보세요.</b>",
    task: true, show: takeDish,
  },
  {
    title: "쌓아서 숲을 만들어요", text: "손에 잎이 있어요. <b>잎을 끌어서 빛나는 칸에 놓아 보세요.</b> 눌러도 돼요.",
    task: true, show: buildTree,
  },
  {
    title: "풍경마다 점수가 달라요", text: "무엇을 어떻게 놓느냐에 따라 점수가 나요. 외딴 바위산과 잎 없는 줄기는 0점이에요.",
    show: (stage) => stage.append(el("div", "gallery",
      shown([[0, 0, "TTL"]], "1·3·7점", "나무가 클수록"),
      shown([[0, 0, "RRR"], [1, 1, "R"]], "1·3·7점", "맞닿은 바위산"),
      shown([[0, 0, "F"], [1, 1, "F"]], "5점", "이어진 꽃밭"),
      shown([[0, 1, "W"], [1, 0, "RH"], [1, 2, "F"], [2, 1, "L"]], "5점", "집 둘레에 세 빛깔"),
      shown([[0, 1, "W"], [1, 0, "W"], [2, 1, "W"]], "길수록", "가장 긴 강 하나"))),
  },
  {
    title: "동물 카드를 데려와요", text: "카드에는 동물이 좋아하는 풍경이 그려져 있어요. <b>한 장을 꾹 눌러 내 자리로 끌어 보세요.</b>",
    task: true, show: takeCard,
  },
  {
    title: "풍경이 맞으면 동물이 와요", text: "물 옆에 꽃밭 두 칸, 개구리의 무늬와 같아졌어요! <b>카드를 꾹 눌러 개구리를 빛나는 칸에 놓아 보세요.</b> 칸을 눌러도 돼요.",
    task: true, show: callFrog,
  },
  {
    title: "숲이 차면 끝나요", text: "누군가의 빈칸이 2칸 이하가 되거나 주머니가 비면, 모두 같은 횟수를 하고 끝나요. 풍경과 동물 점수를 더해 가장 높은 사람이 이겨요.",
    show: (stage) => stage.append(scene([[0, 1, "TL", "🦊"], [0, 3, "F"], [1, 0, "F"], [1, 2, "W", "🐸"], [1, 4, "RH"], [2, 1, "RR"], [2, 3, "RRR", "🐐"], [3, 2, ""], [3, 4, ""]])),
  },
];

/* 처음 나오는 상황 설명. 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다 */
const mine = ({ view, seat }) => seat !== null && view.turn === seat && !view.choosing && !view.over;
const me = (c) => c.view.players[c.seat];
const last = (v) => v.log.at(-1);
const did = (c, type) => c.seat !== null && !c.view.over && last(c.view)?.seat === c.seat && last(c.view).type === type;
const group = (c, id) => c.view.cards[id].group;
const placed = (c, groups) => did(c, "settle") && groups.includes(group(c, last(c.view).card));
const closed = (c) => c.find(".sheet[hidden]") || !c.find(".sheet .box");
const settled = (c) => mine(c) && c.view.took !== null && !c.view.hand.length;
const room4 = (c) => me(c).held.length < 4;
const holds = (c, g) => c.seat !== null && !c.view.over && c.find(".map.mine") && me(c).held.some(([id]) => group(c, id) === g);
const scored = (k) => (c) => c.seat !== null && !c.view.over && c.find(".map.mine") && me(c).score[k] > 0;
const onTally = (k) => `.tally [data-k="${k}"]`;
const holding = (t) => (c) => mine(c) && closed(c) && c.find(`.tok.on[data-t="${t}"]`);
const TOKENS = {
  W: "<b>물</b>은 빈칸에만 놓아요. 서로 이어 놓을수록 좋아요.",
  F: "<b>꽃밭</b>은 빈칸에만 놓아요. 두 칸 이상 이어져야 5점이에요.",
  R: "<b>바위</b>는 빈칸이나 바위 위에 3층까지 쌓아요. 다른 바위산과 맞닿아야 점수가 나요.",
  T: "<b>줄기</b>는 빈칸이나 줄기 위에 2층까지 놓아요. 그 위에 잎을 얹어야 나무가 돼요.",
  L: "<b>잎</b>은 빈칸이나 줄기 위에 놓아요. 줄기 2개 위에 얹으면 7점짜리 큰 나무예요.",
  H: "<b>벽돌</b>은 빈칸에 두거나 줄기, 바위, 벽돌 하나 위에 얹어요. 두 층이 되면 집이에요.",
};

export const tips = [
  { id: "stars", at: ".result", when: ({ view }) => view.over && view.players.length === 1, text: "혼자 할 때는 점수가 높을수록 별을 많이 받아요. 다음에는 별을 더 모아 보세요." },
  { id: "over", at: ".result", when: ({ view }) => view.over && view.players.length > 1, text: "풍경과 동물의 점수를 모두 더했어요. 위의 이름을 누르면 다른 사람의 숲도 구경할 수 있어요." },
  { id: "spiritOpen", do: true, at: ".sheet .primary", when: (c) => mineTurn(c) && c.view.choosing && !closed(c), text: "무늬를 만들어 정령을 놓으면 끝날 때 보너스 점수를 줘요. 마음에 들면 눌러 주세요." },
  { id: "spirit", do: true, at: ".offer", when: (c) => mineTurn(c) && c.view.choosing && closed(c), text: "<b>숲의 정령</b> 둘 중 하나와 함께해요. 눌러서 보너스를 읽어 보세요. 카드 4장 중 한 자리를 차지해요." },
  { id: "spiritWait", at: ".dock", when: (c) => c.view.choosing && !mineTurn(c), text: "첫 차례에는 저마다 숲의 정령을 하나씩 골라요." },
  { id: "last", at: ".people", when: (c) => c.view.last && !c.view.over, text: "마지막 라운드예요. 모두 같은 횟수를 하고 끝나니, 내 마지막 차례에 동물을 놓을 자리를 살펴보세요." },

  // 방금 내가 한 일의 결과
  { id: "shrineDone", at: ".map", when: (c) => did(c, "place") && last(c.view).shrine, text: "<b>샘터 완성!</b> 맞닿은 칸의 맨 위가 카드의 두 빛깔이면 칸마다 3점이에요. 이 칸에는 더 쌓을 수 없어요." },
  { id: "towerPet", at: ".map", when: (c) => placed(c, ["animal", "trio"]) && me(c).towers.some(([cell]) => cell === last(c.view).cell), text: "카드의 마지막 동물은 빛깔이 맞는 샘터로 바로 갈 수 있어요. 무늬를 만들지 않아도 돼요." },
  { id: "cardDone", at: ".held", when: (c) => placed(c, ["animal", "trio"]) && last(c.view).done, text: "카드를 완성했어요! 가장 높은 점수를 얻었고, 자리가 비어 새 카드를 데려올 수 있어요." },
  { id: "spiritDone", at: onTally("spirits"), when: (c) => placed(c, ["spirit"]), text: "정령이 숲에 자리 잡았어요. 이제부터 보너스 점수가 여기에 쌓여요." },
  { id: "whisperDone", at: onTally("whispers"), when: (c) => placed(c, ["whisper"]), text: "속삭임은 혼자 있으면 2점, 같은 칸에 동물이나 정령이 오면 5점이에요. 한 장으로 두 번 놓을 수 있어요." },
  { id: "petDone", at: onTally("animals"), when: (c) => placed(c, ["animal", "trio"]), text: "첫 동물이에요! 카드의 점수는 놓을 때마다 더해지지 않고 <b>더 높은 숫자로 바뀌어요.</b> 이 칸에는 더 쌓을 수 없지만, 다른 무늬에는 다시 쓸 수 있어요." },
  { id: "undone", at: ".dock", when: (c) => did(c, "undo"), text: "한 걸음 되돌렸어요. 이번 차례에 한 일은 처음까지 되돌릴 수 있어요." },

  // 처음 점수가 난 풍경
  { id: "tree", at: onTally("tree"), when: scored("tree"), text: ({ view }) => `<b>나무</b> 점수가 났어요. 키 1, 2, 3에 ${view.board === "dry" ? "1, 3, 7점(갈라진 칸에서는 2, 4, 9점)" : "1, 3, 7점"}이에요.` },
  { id: "rock", at: onTally("rock"), when: scored("rock"), text: "<b>바위산</b>이 서로 맞닿아 점수가 났어요. 높이 1, 2, 3에 1, 3, 7점이에요." },
  { id: "field", at: onTally("field"), when: scored("field"), text: "<b>꽃밭</b>이 이어져 점수가 났어요. 더 넓혀도 같은 점수라서, 떨어진 곳에 새 꽃밭을 만드는 편이 좋아요." },
  { id: "house", at: onTally("house"), when: scored("house"), text: ({ view }) => `<b>집</b> 둘레에 ${view.board === "clearing" ? "네 빛깔이 모여 8점" : "세 빛깔이 모여 5점"}이에요. 둘레를 알록달록하게 꾸미세요.` },
  { id: "isle", at: onTally("water"), when: (c) => c.view.board === "isle" && scored("water")(c), text: "이 개인판은 <b>섬</b>이에요. 물로 나뉜 땅 하나마다 5점이에요. 물로 땅을 갈라 보세요." },
  { id: "river", at: onTally("water"), when: (c) => c.view.board !== "isle" && scored("water")(c), text: "<b>강</b>은 가장 긴 물길 하나만 세요. 2칸부터 2, 5, 8, 11, 15점이고 그 뒤로 한 칸에 4점씩이에요." },

  // 카드를 크게 보았을 때
  { id: "openShrine", at: ".sheet .box", when: (c) => mine(c) && c.find(".sheet .box") && !closed(c) && c.find(".sheet .say")?.textContent.includes("순서로 쌓아요"), text: "<b>샘터</b>는 그림과 똑같은 순서로 한 칸에 네 층을 쌓아요. 평소에는 안 되는 쌓기도 이 순서라면 돼요." },
  { id: "open", at: ".sheet .box", when: (c) => mine(c) && !closed(c), text: "흰 칸이 동물이 앉을 자리예요. 무늬는 돌리거나 뒤집어도 돼요." },

  // 내 차례에 할 일
  { id: "where", do: true, at: ".cell.on.pets", when: (c) => mine(c) && c.find(".card.chosen"), text: "놓을 수 있는 자리가 여럿이에요. 빛나는 칸 하나를 눌러 주세요." },
  { id: "pet", do: true, at: ".card.ready", when: (c) => mine(c) && closed(c) && c.find(".card.ready"), text: "무늬가 맞았어요! <b>빛나는 카드를 꾹 눌러 땅으로 끌어</b> 놓으세요. 카드를 눌러도 돼요." },
  { id: "undo", at: ".undo", when: (c) => mine(c) && c.view.hand.length === 2 && c.view.canUndo, text: "잘못 놓았으면 이 단추로 되돌려요. 차례를 마치기 전까지는 괜찮아요." },
  ...Object.entries(TOKENS).map(([t, text]) => ({ id: `token${t}`, do: true, at: `.tok.on`, when: holding(t), text })),
  { id: "place", do: true, at: ".hand", when: (c) => mine(c) && closed(c) && c.find(".hand .tok"), text: "토큰은 끌어서 빛나는 칸에 놓아요. 셋을 모두 놓아야 하고, 순서는 마음대로예요." },
  { id: "dry", at: ".map", when: (c) => c.view.board === "dry" && c.view.turn !== null, text: "<b>마른 땅</b>: 갈라진 칸의 나무와 꽃밭은 물과 맞닿아야 점수가 돼요. 대신 점수가 더 높아요." },
  { id: "clearing", at: ".map", when: (c) => c.view.board === "clearing" && c.view.turn !== null, text: "<b>빈터</b>: 가운데가 막혀 있고, 집은 둘레에 네 빛깔이 있어야 해요. 대신 8점이에요." },
  { id: "take", do: true, at: ".market", when: (c) => mine(c) && closed(c) && c.view.took === null, text: "접시 하나를 누르거나 땅으로 끌어오면 토큰 3개가 모두 내 것이 돼요." },
  { id: "soloDish", at: ".market", when: (c) => mine(c) && c.view.players.length === 1 && c.view.took !== null, text: "혼자 할 때는 차례마다 접시 3개가 모두 새로 바뀌어요." },
  { id: "full", at: ".held", when: (c) => settled(c) && !c.view.drafted && !room4(c), text: "카드 4장이 꽉 찼어요. 한 장을 완성해야 새 카드를 데려올 수 있어요." },
  { id: "draft", do: true, at: ".row-card", when: (c) => settled(c) && closed(c) && !c.view.drafted && room4(c) && c.view.row.some(Boolean), text: "동물 카드도 한 장 데려올 수 있어요. 아래에서 마음에 드는 카드를 <b>꾹 눌러 끌어오세요.</b> 그냥 차례를 마쳐도 돼요." },
  { id: "drafted", at: ".held", when: (c) => did(c, "card"), text: "내 카드가 됐어요. 이 무늬대로 땅을 꾸미면 동물을 부를 수 있어요. 눌러서 크게 볼 수 있어요." },
  { id: "trioHeld", at: ".held .trio", when: (c) => holds(c, "trio"), text: "<b>세 빛깔 동물</b>이에요. 세 가지 풍경이 그림처럼 이어져야 해요. 조금 어렵지만 점수가 커요." },
  { id: "whisperHeld", at: ".held .whisper", when: (c) => holds(c, "whisper"), text: "<b>속삭임</b>이에요. 무늬가 맞으면 흰 칸에 음표를 놓아요. 동물이 있는 칸에도 놓을 수 있어요." },
  { id: "shrineHeld", at: ".held .shrine", when: (c) => holds(c, "shrine"), text: "<b>샘터</b>를 데려왔어요. 한 칸을 정해 그림의 맨 아래부터 네 층을 그 순서로 쌓으세요." },
  { id: "spiritHeld", at: ".held .spirit", when: (c) => holds(c, "spirit"), text: "정령도 동물처럼 무늬를 맞춰 땅에 놓아야 보너스를 줘요. 일찍 놓을 필요는 없지만 잊지 마세요." },
  { id: "shrineRow", at: ".row-shrine", when: (c) => settled(c) && !c.view.shrined && room4(c) && c.view.shrines.some(Boolean), text: "<b>샘터</b>는 동물 카드와 따로 한 장 더 데려올 수 있어요. 카드 4장에는 함께 들어가요." },
  { id: "trioRow", at: ".row-card .trio", when: (c) => mine(c) && c.find(".row-card .trio"), text: "푸른 카드는 확장의 <b>세 빛깔 동물</b>이에요. 풍경 세 가지가 필요해요." },
  { id: "whisperRow", at: ".row-card .whisper", when: (c) => mine(c) && c.find(".row-card .whisper"), text: "보라색 카드는 확장의 <b>속삭임</b>이에요. 동물과 같은 칸에 모이면 5점이에요." },
  { id: "swap", at: ".row-card", when: (c) => settled(c) && c.view.players.length === 1 && !c.view.drafted && !c.view.swapped, text: "혼자 할 때는 카드를 눌러 한 장을 다른 카드로 바꿀 수도 있어요. 한 차례에 한 번이에요." },
  { id: "swapped", at: ".row-card", when: (c) => did(c, "swap"), text: "차례를 마치면 빈자리에 새 카드가 나와요. 카드를 바꾼 차례에도 한 장 데려올 수 있어요." },
  { id: "end", do: true, at: ".dock .primary", when: (c) => settled(c) && closed(c), text: "할 일을 다 했으면 차례를 마쳐요. 그러면 접시와 카드가 새로 채워져요." },

  // 남의 차례와 판의 흐름
  { id: "watch", at: ".map", when: (c) => c.seat !== null && !c.view.over && c.view.turn !== c.seat && c.find(".whose"), text: "다른 사람 차례에는 그 사람의 땅을 보여 줘요. 위의 이름을 누르면 누구의 땅이든 볼 수 있어요." },
  { id: "otherDone", at: ".people", when: (c) => c.seat !== null && !c.view.over && last(c.view)?.type === "settle" && last(c.view).seat !== c.seat && last(c.view).done, text: "누군가 카드를 완성했어요. 이름 옆의 숫자가 지금까지의 점수예요." },
  { id: "bag", at: ".bag", when: ({ view }) => !view.over && view.bag <= 24, text: "주머니에 남은 토큰이에요. 다 떨어져도 마지막 라운드가 돼요." },
  { id: "filling", at: ".map", when: (c) => c.seat !== null && !c.view.over && c.view.players.some((p) => p.stacks.filter((s) => !s).length <= 6), text: "땅이 거의 찼어요. 누군가의 빈칸이 2칸 이하가 되면 마지막 라운드예요." },
];
function mineTurn({ view, seat }) { return seat !== null && view.turn === seat; }

/* 남의 행동 알림. 큰 그림은 게임판의 연출이 보여 주고, 여기서는 한 줄로 말한다 */
export function news(before, view, { who }) {
  const seen = last(before)?.n ?? 0, out = [];
  for (const e of view.log.filter((x) => x.n > seen)) {
    const s = e.seat, c = view.cards[e.card];
    if (e.type === "tokens") out.push({ seat: s, text: `${who(s)} ${e.tokens.map((t) => NAMES[t]).join("·")} 토큰을 가져가요` });
    else if (e.type === "card" || e.type === "shrine") out.push({ seat: s, text: `${who(s)} ${c.name} 카드를 데려가요` });
    else if (e.type === "spirit") out.push({ seat: s, text: `${who(s)} ${c.name}을 골랐어요` });
    else if (e.type === "settle") {
      const thing = { whisper: "속삭임을", spirit: "정령을" }[c.group] ?? `${c.face} 동물을`;
      out.push({ seat: s, after: 550, text: e.done && c.group !== "spirit" ? `${who(s)} ${c.name} 카드를 완성했어요!` : `${who(s)} ${thing} 놓았어요` });
    } else if (e.type === "place" && e.shrine) out.push({ seat: s, after: 300, text: `${who(s)} ${view.cards[e.shrine].name}를 완성했어요!` });
    else if (e.type === "place" && e === last(view)) {
      const big = PARTS.map(([k, name]) => [name, (view.players[s].score[k] ?? 0) - (before.players[s].score[k] ?? 0)]).find(([, n]) => n > 4);
      if (big) out.push({ seat: s, after: 300, text: `${who(s)} ${big[0]}에서 ${big[1]}점을 얻었어요` });
    } else if (e.type === "undo") out.push({ seat: s, text: `${who(s)} 한 걸음 되돌렸어요` });
  }
  if (view.last && !before.last && !view.over) out.push({ big: true, text: "마지막 라운드!", sub: "모두 같은 횟수를 하고 끝나요" });
  return out;
}
