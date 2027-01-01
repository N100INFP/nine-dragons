// 장기와 체스의 안내가 함께 쓰는 것: 튜토리얼의 작은 연습판, 두 게임에 똑같이 나오는 상황의 설명과 알림.
import { el, button } from "/static/ui.js";
import { mountDuel } from "./board.js";

const upper = (ch) => ch.toUpperCase();

/**
 * 진짜 판과 똑같이 움직이는 작은 연습판.
 *   rows: ["..k", …] 말 배치, moves: {"줄,칸": ["줄,칸", …]}, check: "줄,칸"(내 궁이 위험할 때)
 *   judge("줄,칸", "줄,칸", 바꿀 말) → {say, mate, check, retry}: retry면 말이 제자리로 돌아온다
 */
export function practice(stage, spec, { rows, background, moves = {}, check = null, judge = () => ({ retry: true }), crowns, last = null }, tell = () => {}) {
  const cols = rows[0].length, at = (t) => { const [r, c] = t.split(",").map(Number); return r * cols + c; };
  const text = (s) => `${Math.floor(s / cols)},${s % cols}`;
  const room = { seat: 0, players: [{ name: "나" }, { name: "상대" }], phase: "playing", winners: [], options: {} };
  const view = {
    board: rows.join(""), side: 0, sides: [0, 1], turn: 0, to_move: 0, ply: 9, last, offer: null, over: false, winner: null, reason: null,
    check: check === null ? null : at(check), moves: Object.fromEntries(Object.entries(moves).map(([a, to]) => [at(a), to.map(at)])),
    layouts: [], arranging: false, can_pass: false, bikjang: false, points: [0, 0], ep: null,
  };
  const api = {
    toast() {},
    async act({ type, from, to, promo, power }) {
      if (type !== "move") return false;
      const result = judge(text(from), text(to), promo);
      if (result.say) tell(result);
      if (result.retry) return false;
      const b = [...view.board], ep = spec.effect?.(view, from, to) ?? {}, taken = ep.taken ?? (b[to] === "." ? null : to);
      const captured = taken === null ? null : b[taken], piece = b[from];
      if (taken !== null) b[taken] = ".";
      b[to] = promo ?? piece; b[from] = ".";
      if (ep.castle) { const right = to > from; b[right ? to - 1 : to + 1] = b[right ? to + 1 : to - 2]; b[right ? to + 1 : to - 2] = "."; }
      setTimeout(() => duel.update({
        ...view, board: b.join(""), turn: 1, to_move: 1, ply: 10, moves: {}, check: result.check || result.mate ? b.indexOf(result.king ?? "k") : null,
        last: { kind: "move", from, to, piece, side: 0, taken, captured, power, promo, castle: !!ep.castle, escaped: check !== null },
        over: !!result.mate, winner: result.mate ? 0 : null, reason: result.mate ? "mate" : null,
      }, room), 0);
      return true;
    },
  };
  const duel = mountDuel(stage, api, { ...spec, cols, rows: rows.length, background, ...(crowns ? { crowns } : {}), extras: null, always: null, panel: null });
  duel.update(view, room);
  return duel;
}

/** 해 보는 쪽. 틀리면 이유를 말해 주고, 해내면 다음으로 넘어갈 수 있게 한다. */
export function trial(spec, scene) {
  return (stage, done) => {
    const say = el("p", "say", scene.hint ?? "");
    const duel = practice(stage, spec, scene, (r) => {
      if (r.retry) say.textContent = r.say;
      else { say.textContent = ""; done(r.say); }
    });
    if (scene.hint) stage.append(say);
    return () => duel.destroy();
  };
}

/** 말을 하나씩 골라 길을 보는 쪽. kinds: [{ch, name, text, rows, background, moves, from}] */
export function gallery(spec, kinds) {
  return (stage) => {
    const chips = el("div", "kinds"), say = el("p", "say");
    let duel = null, box = null;
    const choose = (k, i) => {
      duel?.destroy();
      box?.remove();
      box = el("div", stage.className.replace("stage", "stage scene"));
      box.style.cssText = "width:100%;flex:none;min-height:0";
      chips.after(box);
      duel = practice(box, spec, k);
      const cols = k.rows[0].length, [r, c] = k.from.split(",").map(Number);
      duel.pick(r * cols + c);
      say.textContent = k.text;
      [...chips.children].forEach((b, j) => b.setAttribute("aria-pressed", j === i));
    };
    chips.append(...kinds.map((k, i) => {
      const b = button("", "", () => choose(k, i));
      b.append(spec.draw(k.ch), k.name);
      return b;
    }));
    stage.append(chips, say);
    choose(kinds[0], 0);
    return () => duel.destroy();
  };
}

/** 빈 판 가운데의 말이 갈 수 있는 곳. way(r, c)가 참인 칸들. */
export function around(ch, size, way) {
  const mid = (size - 1) / 2, rows = Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => (r === mid && c === mid ? ch : ".")).join(""));
  const to = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if ((r !== mid || c !== mid) && way(r - mid, c - mid)) to.push(`${r},${c}`);
  return { rows, moves: { [`${mid},${mid}`]: to }, from: `${mid},${mid}` };
}

/* 상황 설명에 쓰는 조건들 */
export const playing = (c) => c.seat !== null && !c.view.over;
export const mine = (c) => playing(c) && c.view.turn === c.seat && !c.view.arranging;
export const theirs = (c) => playing(c) && c.view.turn !== c.seat && !c.view.arranging;
const last = (c) => c.view.last;
/** 받침이 있으면 첫 번째, 없으면 두 번째 토씨를 붙인다. */
export function josa(word, a, b) {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  return word + (code >= 0 && code % 28 ? a : b);
}
export const into = (word) => { const code = (word.charCodeAt(word.length - 1) - 0xac00) % 28; return word + (code && code !== 8 ? "으로" : "로"); };

/** 두 게임에 똑같이 나오는 상황. names{글자: 이름}, endings{까닭: 글}, 말마다 pieces{글자: 글} */
export function commonTips({ names, endings, pieces, special, late }) {
  const nameOf = (ch) => names[ch] ?? names[upper(ch)];
  return [
    ...Object.entries(endings).map(([reason, text]) => ({ id: `end-${reason}`, when: ({ view }) => view.over && view.reason === reason, text })),
    {
      id: "asked", do: true, at: ".tools", when: (c) => playing(c) && c.view.offer && c.view.offer.seat !== c.seat,
      text: ({ view }) => (view.offer.kind === "undo" ? "상대가 방금 둔 수를 <b>무르고</b> 싶어 해요. “좋아요”를 누르면 상대가 두기 전으로 돌아가요." : "상대가 <b>비기자고</b> 해요. 받아들이면 바로 무승부로 끝나고, 거절하면 계속 둬요."),
    },
    { id: "asking", at: ".status", when: (c) => playing(c) && c.view.offer?.seat === c.seat, text: "상대가 답하기를 기다려요. 거절하면 지금 판 그대로 이어지고, 한 수 더 둔 뒤에 다시 물어볼 수 있어요." },
    ...special,
    { id: "hit-me", at: ".bar .tray", when: (c) => mine(c) && last(c)?.captured && last(c).side !== c.view.side, text: (c) => `상대의 ${josa(nameOf(last(c).piece), "이", "가")} 내 ${josa(nameOf(last(c).captured), "을", "를")} 잡았어요. 잡힌 말은 잡은 사람 이름 옆에 모여요. 지금 그 말을 <b>되잡을 수 있는지</b> 먼저 보세요.` },
    { id: "hit", when: (c) => theirs(c) && last(c)?.captured && last(c).side === c.view.side, text: (c) => `${josa(nameOf(last(c).captured), "을", "를")} 잡았어요! 잡은 말은 내 이름 옆에 모여요. 상대가 되잡을 수 있으니 조심하세요.` },
    { id: "red", do: true, when: (c) => mine(c) && c.find(".goal.hit"), text: "<b>빨간 고리</b>가 있는 곳에는 잡을 수 있는 상대 말이 있어요. 그곳으로 가면 잡아요." },
    ...Object.entries(pieces).map(([kind, text]) => ({ id: `man-${kind}`, do: true, when: (c) => mine(c) && c.find(`.man.lifted.k-${kind}`), text })),
    { id: "goal", do: true, when: (c) => mine(c) && c.find(".lifted"), text: "초록 점을 누르면 그곳으로 가요. <b>말을 끌어다 놓아도</b> 되고, 점을 <b>꾹 눌렀다 떼면</b> 세게 내려쳐요. 다른 말을 누르면 바꿔 골라요." },
    { id: "trail", at: ".man.arrived", when: (c) => mine(c) && last(c)?.from != null, text: "상대가 방금 이 말을 움직였어요. 빨간 화살표가 온 길이에요. <b>내 어떤 말을 노리는지</b> 보세요." },
    { id: "first", do: true, at: ".bar.turn", when: (c) => mine(c) && !c.find(".lifted"), text: "내 차례예요. 움직일 <b>내 말을 하나 누르세요.</b> 갈 수 있는 곳이 초록 점으로 나타나요." },
    { id: "wait", do: true, at: ".bar.turn", when: theirs, text: "이제 상대 차례예요. 금색 테두리가 있는 쪽이 지금 둘 사람이에요." },
    ...late,
    { id: "tools", at: ".tools", when: (c) => mine(c) && c.view.ply >= 4 && !c.find(".lifted"), text: "잘못 뒀으면 <b>무르기</b>를 부탁할 수 있어요. 비슷하게 맞서면 <b>비기기</b>를, 더 둘 수 없겠으면 <b>기권</b>을 눌러요." },
  ];
}

/** 상대가 한 일을 한 줄로 알린다. */
export function duelNews(names, extra = () => null) {
  const nameOf = (ch) => names[ch] ?? names[upper(ch)];
  return (before, view, { who }) => {
    if (view.offer && !before.offer) return { seat: view.offer.seat, text: `${who(view.offer.seat)} ${view.offer.kind === "undo" ? "한 수 무르기를" : "비기기를"} 부탁했어요`, at: ".tools" };
    if (view.ply < before.ply) return { seat: -1, text: "한 수 무르기! 앞의 모양으로 돌아갔어요" };
    if (view.reason === "resign" && !before.over) { const loser = 1 - view.winner; return { seat: loser, text: `${who(loser)} 기권했어요` }; }
    const more = extra(before, view, { who });
    if (more) return more;
    if (view.ply !== before.ply + 1 || view.last?.from == null) return null;
    const { last } = view, seat = view.sides.indexOf(last.side), piece = nameOf(last.piece);
    // 잡거나 특별한 수만 말로 알린다. 조용한 수는 판 위의 움직임과 화살표로 충분하다
    if (last.promo) return { seat, text: `${who(seat)} ${josa(piece, "을", "를")} ${into(nameOf(last.promo))} 바꿨어요`, at: ".man.arrived", after: 700 };
    if (last.castle) return { seat, text: `${who(seat)} 캐슬링을 했어요`, at: ".man.arrived", after: 900 };
    if (last.captured) return { seat, text: `${who(seat)} ${into(piece)} ${josa(nameOf(last.captured), "을", "를")} 잡았어요`, at: ".man.arrived", after: 700 };
    return null;
  };
}
