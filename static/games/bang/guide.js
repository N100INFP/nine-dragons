// 황야의 한 방의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "/static/ui.js";
import { burst, flip, fly, sfx, shake, wave } from "/static/fx.js";
import { CARDS, PEOPLE, ROLES, TRIO, freshEvents, lengthOf } from "./cards.js";
import { badge, portrait } from "./art.js";
import { cardFace } from "./game.js";
import { createDrag } from "./drag.js";

export const core = [
  "<b>정체를 숨긴 총싸움</b>이에요. 보안관만 공개돼요. 내 정체는 \"내 정체\"를 꾹 누르면 보여요.",
  "내 차례에는 카드 두 장이 들어와요. <b>카드를 상대나 가운데로 끌어다 놓아</b> 원하는 만큼 내요. 탕!은 한 차례에 한 장이에요.",
  "총알이 날아오면 <b>휙!</b>으로 피하고, 생명이 다 떨어지면 쓰러져요.",
];

const line = (...kids) => el("div", "line", ...kids);
const fig = (node, words) => el("figure", "", node, el("figcaption", "", words));
const card = (kind, suit = 0, rank = 7) => cardFace({ kind, suit, rank });
const hearts = (n, max = 4) => el("span", "hp", ...Array.from({ length: max }, (_, i) => el("i", i < n ? "" : "lost")));
function foe(person, name, life, cls = "") {
  const hp = hearts(life);
  const e = el("div", `seat foe ${cls}`, el("span", "top", portrait(person), el("span", "names", el("b", "", name), el("small", "", PEOPLE[person][0]), hp)));
  e.hp = hp;
  return e;
}

// 탕!을 끌어다 상대에게 놓기. 누른 뒤 상대를 눌러도 된다.
function tryShot(stage, done) {
  const target = foe("grudge", "무법자", 3), shot = card("bang", 2, 9);
  target.dataset.seat = 0;
  shot.dataset.drag = 1;
  let used = false;
  const fire = () => {
    if (used) return;
    used = true;
    drag.clear();
    shot.style.visibility = "hidden";
    sfx("slam", .9);
    burst(shot, { colors: ["#ffd257", "#e2502f", "#fff"], count: 14, spread: 70 });
    setTimeout(() => {
      if (!stage.isConnected) return;
      target.hp.replaceWith(hearts(2));
      shake(target, .9);
      wave(target, { color: "#ff4a2a", size: 1.35 });
      sfx("bad");
      done("명중! 상대가 휙!을 내지 않아 생명 하나를 잃었어요. 한 차례에 탕!은 한 장뿐이니 누구를 쏠지 잘 고르세요.");
    }, 260);
  };
  const drag = createDrag(stage, () => (used ? null : { zones: [target], drop: fire }));
  target.onclick = fire;
  stage.append(el("div", "posse", target), line(shot));
  return () => drag.destroy();
}
// 날아온 총알을 피하기
function tryDodge(stage, done) {
  const from = foe("twin", "무법자", 4), me = foe("tumbler", "나", 1), street = el("div", "street danger"), dodge = card("miss", 0, 5);
  street.style.cssText = "flex:none;width:260px;min-height:84px";
  street.append(el("p", "say", "무법자의 총알이 날아와요!"));
  dodge.dataset.drag = 1;
  let used = false;
  const go = () => {
    if (used) return;
    used = true;
    drag.clear();
    dodge.style.visibility = "hidden";
    street.classList.remove("danger", "zone", "over");
    street.firstChild.textContent = "휙!";
    sfx("whoosh");
    me.animate([{ transform: "none" }, { transform: "translateX(-26px) rotate(-7deg)" }, { transform: "none" }], 460);
    done("피했어요! 휙!이 없으면 생명 하나를 잃어요. 마지막 생명일 때는 국밥을 먹고 버틸 수도 있어요.");
  };
  const drag = createDrag(stage, () => { street.dataset.drop = "여기에 던져 피하기"; return used ? null : { zones: [street], drop: go }; });
  dodge.onclick = go;
  stage.append(from, street, me, line(dodge));
  return () => drag.destroy();
}
// 운 보기를 직접 뒤집어 보기
function tryLuck(stage, done) {
  const back = el("button", "card back"), word = el("b", "", "눌러서 뒤집기");
  back.type = "button";
  back.setAttribute("aria-label", "카드 뒤집기");
  back.onclick = async () => {
    back.onclick = null;
    sfx("flip");
    await flip(back, () => { const f = card("beer", 1, 8); back.replaceWith(f); return f; });
    word.textContent = "♥ 성공!";
    done("하트가 나와 나무통이 총알을 막았어요! 감옥에서 나올 때도 하트가 필요하고, 다이너마이트는 스페이드 2~9가 나오면 터져요.");
  };
  stage.append(line(card("barrel", 0, 12), back), word);
}

export const tutorial = [
  {
    title: "누가 적일까요?", text: "보안관과 부관은 한편, 무법자들도 한편이에요. 배신자는 혼자예요. <b>보안관만 공개</b>되고 나머지는 서로 몰라요. 누가 누구를 쏘는지 보고 짐작하세요.",
    show: (stage) => stage.append(line(fig(badge("sheriff"), "보안관"), fig(badge("deputy"), "부관")), line(fig(badge("outlaw"), "무법자"), fig(badge("renegade"), "배신자"))),
  },
  {
    title: "이기는 법", text: "보안관과 부관은 무법자와 배신자를 모두 쓰러뜨리면 이겨요. 무법자는 보안관만 쓰러뜨리면 돼요. 배신자는 보안관을 맨 마지막에 쓰러뜨리고 혼자 남아야 해요. 먼저 쓰러져도 우리 편이 이기면 나도 이겨요.",
    show: (stage) => stage.append(line(fig(badge("outlaw"), "무법자"), fig(card("bang", 2, 9), "노려요"), fig(badge("sheriff"), "보안관"))),
  },
  { title: "탕! 쏴 보세요", text: "내 차례에는 카드를 끌어다 놓아서 내요. <b>탕! 카드를 무법자 위로 끌어다 놓아 보세요.</b>", task: true, show: tryShot },
  { title: "휙! 피해 보세요", text: "총알은 내 차례가 아닐 때 날아와요. <b>휙! 카드를 가운데로 끌어다 놓으세요.</b>", task: true, show: tryDodge },
  {
    title: "거리가 중요해요", text: "옆자리는 거리 1, 그다음 자리는 2예요. 기본 권총은 거리 1까지만 닿아요. 더 멀리 쏘려면 긴 총을 앞에 놓으세요. 망원경과 날쌘 말도 거리를 바꿔요.",
    show: (stage) => stage.append(line(fig(portrait("far"), "거리 2"), fig(portrait("eagle"), "거리 1"), fig(portrait("tumbler"), "나"), fig(portrait("cask"), "거리 1"), fig(portrait("seer"), "거리 2")), line(card("long", 3, 11), card("scope", 0, 14), card("horse", 1, 8))),
  },
  { title: "운 보기", text: "나무통, 감옥, 다이너마이트는 덱에서 한 장을 뒤집어 무늬로 정해요. 나무통은 하트면 막아요. <b>카드를 눌러 뒤집어 보세요.</b>", task: true, show: tryLuck },
  {
    title: "카드 색으로 구별해요", text: "빨강은 공격, 초록은 지키고 낫기, 금색은 카드 뽑기, 보라는 남의 카드 건드리기, 파랑은 앞에 놓아 두는 카드예요. 차례를 마칠 때는 <b>남은 생명 수만큼만</b> 들고 있을 수 있어요.",
    show: (stage) => stage.append(line(...[["bang", 2], ["beer", 1], ["wagon", 0], ["kick", 2], ["barrel", 0]].map(([k, s]) => card(k, s, 9)))),
  },
];

/* 상황 설명 */
const me = (c) => c.view.players[c.seat];
const plays = (c) => c.seat !== null && !c.view.over && me(c).alive;
const free = (c) => plays(c) && c.view.mine;                      // 카드를 낼 수 있는 내 차례
const asked = (c, kind) => plays(c) && c.view.ask?.kind === kind && c.view.ask.seat === c.seat;
const picked = (c) => { const n = c.find(".hand .chosen"); return n ? c.view.hand.find((x) => x.id === +n.dataset.hand) : null; };
const recent = (c, type, test = () => true) => c.view.events.slice(-7).find((e) => e.type === type && test(e));
const before = (c, seat, kind) => c.view.players[seat]?.table.some((x) => x.kind === kind);
const quiet = (c) => c.seat === null || c.view.ask?.seat !== c.seat;

// 남이 어떤 카드를 처음 냈을 때마다 그 카드가 무엇인지
const WHAT = Object.entries(CARDS).map(([kind, [name, words]]) => ({
  id: `card-${kind}`, at: ".street", when: (c) => quiet(c) && recent(c, "play", (e) => e.seat !== c.seat && (e.as_ === kind || e.card.kind === kind)),
  text: `<b>${name}</b>: ${words}`,
}));

const HOW = {
  flip: "나는 휙!을 탕!처럼 쏠 수도, 탕!으로 피할 수도 있어요.",
  herb: "다쳤을 때 아래의 \"두 장 버리고 회복\"을 누르면 언제든 생명을 되찾을 수 있어요.",
  twin: "나는 탕!을 몇 장이든 쏠 수 있어요. 마음껏 쏘세요!",
};

export const tips = [
  // 드물고 급한 것
  { id: "over", at: ".posse", when: ({ view }) => view.over, text: "끝났어요! 모두의 정체가 공개됐어요. 짐작이 맞았는지 보세요." },
  { id: "save", do: true, at: ".panel", when: (c) => asked(c, "save"), text: "생명이 다 떨어졌어요! 지금 버티지 않으면 쓰러져요. 국밥을 가운데로 끌어다 놓거나 \"버티기!\"를 누르세요." },
  { id: "dead", at: ".me", when: (c) => c.seat !== null && !c.view.over && !me(c).alive, text: (c) => (c.view.trio || me(c).role === "renegade" ? "쓰러졌어요. 정체가 공개되고 카드는 모두 사라져요. 남은 승부를 지켜보세요." : "쓰러졌지만 끝난 게 아니에요. 우리 편이 이기면 나도 이겨요.") },
  { id: "dodge2", do: true, at: ".hand", when: (c) => asked(c, "dodge") && c.view.ask.need > 1, text: "왕주먹의 총알이에요. 피하려면 휙!이 두 장 필요해요." },
  { id: "dodge", do: true, at: ".hand", when: (c) => asked(c, "dodge") && c.view.ask.usable.length, text: "총알이 날아와요! 휙!을 가운데로 끌어다 놓거나 \"피하기!\"를 누르세요. 아껴 두고 맞을 수도 있어요." },
  { id: "nododge", do: true, at: ".panel", when: (c) => asked(c, "dodge") && !c.view.ask.usable.length, text: "총알이 날아오는데 휙!이 없어요. 이번에는 맞을 수밖에 없어요. 생명 하나를 잃어요." },
  { id: "wolves", do: true, at: ".panel", when: (c) => asked(c, "wolves"), text: "늑대는 휙!으로 못 피해요. 탕! 한 장을 내서 쫓거나 생명 하나를 잃어요." },
  { id: "duel", do: true, at: ".panel", when: (c) => asked(c, "duel"), text: "결투예요! 번갈아 탕!을 내다가 먼저 못 내는 쪽이 생명 하나를 잃어요." },
  { id: "store", do: true, at: ".goods", when: (c) => asked(c, "store"), text: "만물상이에요. 갖고 싶은 카드를 내 쪽으로 끌어 내리세요. 누르면 설명을 볼 수 있어요." },
  { id: "seer", do: true, at: ".goods", when: (c) => asked(c, "draw") && c.view.ask.cards.length, text: "내 능력이에요. 세 장을 미리 보고, 필요 없는 한 장을 골라 덱에 돌려놓으세요." },
  { id: "recycle", do: true, at: ".panel", when: (c) => asked(c, "draw") && me(c).person === "recycle", text: "내 능력이에요. 버린 카드 맨 위 한 장을 가져올 수도 있고, 평소처럼 덱에서 뽑아도 돼요." },
  { id: "pocket", do: true, at: ".posse", when: (c) => asked(c, "draw") && me(c).person === "pocket", text: "내 능력이에요. 빛나는 사람을 누르면 첫 장을 그 사람 손에서 가져와요. 덱에서 뽑아도 돼요." },

  // 내 차례에 고르는 중
  { id: "throw", do: true, at: ".hand", when: (c) => free(c) && c.find(".panel")?.textContent.includes("버릴 카드"), text: "차례를 마칠 때는 남은 생명 수만큼만 들 수 있어요. 덜 필요한 카드를 눌러 고르세요." },
  { id: "loot", do: true, at: ".panel", when: (c) => free(c) && ["panic", "kick"].includes(picked(c)?.kind) && c.find(".aimed"), text: "손패에서 아무거나 한 장을 고르거나, 앞에 놓인 카드를 콕 집을 수 있어요." },
  { id: "fire", do: true, at: ".panel .primary", when: (c) => free(c) && c.find(".aimed"), text: "상대를 골랐어요. 이 단추를 누르면 카드를 써요." },
  { id: "aim", do: true, at: ".aimable", when: (c) => free(c) && picked(c)?.to, text: "빨갛게 빛나는 사람에게 쓸 수 있어요. 그 사람을 누르거나 카드를 끌어다 놓으세요." },
  { id: "why", at: ".panel", when: (c) => free(c) && picked(c) && !picked(c).ok, text: "어두운 카드는 지금 낼 수 없어요. 까닭이 여기에 나와요." },
  { id: "use", do: true, at: ".panel .primary", when: (c) => free(c) && picked(c)?.ok && !picked(c).to, text: "설명을 읽고 이 단추를 누르거나, 카드를 가운데로 끌어다 놓으면 써요." },

  // 나에게 일어난 일
  { id: "myjail", at: ".me", when: (c) => plays(c) && before(c, c.seat, "jail"), text: "감옥에 갇혔어요! 내 차례가 오면 운 보기를 해요. 하트가 나오면 바로 풀려나고, 아니면 이번 차례를 쉬어요. 갇혀 있어도 총알은 피할 수 있어요." },
  { id: "mybomb", at: ".me", when: (c) => plays(c) && before(c, c.seat, "dynamite") && !free(c), text: "다이너마이트가 내 앞에 있어요. 내 차례에 운 보기를 해서 스페이드 2~9면 터져 생명 셋을 잃고, 아니면 옆 사람에게 넘어가요." },
  { id: "robbed", at: ".hand", when: (c) => plays(c) && recent(c, "steal", (e) => e.source === c.seat), text: "누가 내 카드를 가져갔어요. 무엇인지는 그 사람과 나만 알아요." },
  { id: "hurt", at: ".me .hp", when: (c) => plays(c) && recent(c, "hit", (e) => e.seat === c.seat), text: "생명을 잃었어요. 총알 그림이 내 생명이에요. 생명이 줄면 차례 끝에 들 수 있는 카드도 줄어요." },
  { id: "weak", at: ".me .hp", when: (c) => plays(c) && me(c).hp === 1, text: "생명이 하나뿐이에요. 한 번 더 맞으면 쓰러져요. 국밥이나 휙!을 아껴 두세요." },

  // 모두에게 일어난 일
  { id: "trio", at: ".posse", when: (c) => plays(c) && c.view.trio, text: (c) => `셋이 할 때는 정체가 모두 공개돼요. 나는 <b>${TRIO[me(c).role]}</b>을(를) 직접 쓰러뜨리면 이겨요. 나를 노리는 사람도 조심하세요.` },
  { id: "died", at: ".posse .dead", when: (c) => quiet(c) && recent(c, "die"), text: "누가 쓰러지면 정체가 공개돼요. 쓰러진 사람은 거리를 셀 때 빼므로 남은 사람끼리 더 가까워져요." },
  { id: "reward", at: ".posse .dead", when: (c) => quiet(c) && recent(c, "die", (e) => e.by != null && (e.role === "outlaw" || c.view.trio)), text: "쓰러뜨린 사람은 상으로 카드 세 장을 뽑았어요." },
  { id: "penalty", at: ".posse", when: (c) => quiet(c) && recent(c, "die", (e) => e.role === "deputy" && e.by != null && c.view.players[e.by].role === "sheriff"), text: "보안관이 자기편 부관을 쓰러뜨려서 벌로 카드를 모두 잃었어요." },
  { id: "two", at: ".posse", when: (c) => plays(c) && c.view.players.filter((p) => p.alive).length === 2, text: "둘만 남았어요! 이제 국밥은 효과가 없어요." },
  { id: "luck-barrel", at: ".street", when: (c) => quiet(c) && recent(c, "check", (e) => e.why === "barrel"), text: "나무통이 있으면 총알이 올 때 저절로 운 보기를 해요. 하트면 휙! 없이도 막아요." },
  { id: "luck-jail", at: ".street", when: (c) => quiet(c) && recent(c, "check", (e) => e.why === "jail"), text: "감옥에 갇힌 사람이 차례를 시작하며 운 보기를 했어요. 하트면 풀려나고, 아니면 차례를 쉬어요." },
  { id: "luck-dynamite", at: ".street", when: (c) => quiet(c) && recent(c, "check", (e) => e.why === "dynamite"), text: "다이너마이트는 차례가 시작될 때마다 운 보기를 해요. 안 터지면 옆 사람에게 넘어가요." },
  { id: "blast", at: ".street", when: (c) => quiet(c) && recent(c, "blast"), text: "다이너마이트가 터져 생명 셋을 잃었어요. 누구의 탓도 아니라서 상은 없어요." },
  { id: "dodged", at: ".street", when: (c) => quiet(c) && recent(c, "dodge", (e) => e.seat !== c.seat), text: "휙!을 내서 총알을 피했어요. 그만큼 그 사람의 손패가 줄었어요." },
  { id: "healed", at: ".street", when: (c) => quiet(c) && recent(c, "heal"), text: "생명을 되찾았어요. 처음 가진 생명보다 많아질 수는 없어요." },
  { id: "shuffle", at: ".deck", when: (c) => quiet(c) && recent(c, "shuffle"), text: "덱이 떨어져서 버린 카드를 섞어 다시 덱으로 만들었어요." },
  { id: "skill", at: ".posse", when: (c) => quiet(c) && recent(c, "steal", (e) => c.view.players[e.seat].person === "grudge" || c.view.players[e.seat].person === "crow"), text: "인물의 능력으로 카드를 가져갔어요. 사람을 누르면 어떤 능력인지 볼 수 있어요." },

  // 늘 맞는 것
  { id: "first", do: true, at: ".hand", when: (c) => free(c) && !picked(c) && c.view.hand.some((x) => x.ok), text: "내 차례예요. 카드 두 장이 들어왔어요. 밝은 카드를 상대나 가운데로 끌어다 놓으면 써요. 무슨 카드인지 모르면 눌러 보세요." },
  { id: "extra", at: ".panel", when: (c) => free(c) && !picked(c) && c.view.extra > 0, text: (c) => `지금 차례를 마치면 ${c.view.extra}장을 버려야 해요. 버리기 아까우면 먼저 쓰세요.` },
  { id: "end", at: ".panel", when: (c) => free(c) && !picked(c), text: "더 낼 카드가 없거나 아껴 두고 싶으면 \"차례 마치기\"를 누르세요." },
  { id: "role", at: ".role", when: (c) => plays(c) && !c.view.trio, text: (c) => (me(c).role === "sheriff" ? `나는 보안관이에요. 모두가 알고 있어요. ${ROLES.sheriff.goal} 대신 생명이 하나 더 많아요.` : "여기를 꾹 누르면 내 정체가 보여요. 옆 사람에게 들키지 않게 살짝 보세요.") },
  { id: "person", at: ".me", when: plays, text: (c) => `내 인물은 <b>${PEOPLE[me(c).person][0]}</b>. ${HOW[me(c).person] ?? PEOPLE[me(c).person][1]}` },
  { id: "sheriff", at: ".posse .star", when: (c) => plays(c) && !c.view.trio, text: "별이 달린 금빛 자리가 보안관이에요. 보안관을 쏘는 사람은 무법자일지도 몰라요." },
  ...WHAT,
  { id: "others", at: ".posse", when: (c) => plays(c) && !free(c) && !c.view.ask, text: "다른 사람을 누르면 그 인물의 능력과 앞에 놓인 카드를 볼 수 있어요. 거리 숫자는 나와의 거리예요." },
  { id: "log", at: "details", when: (c) => c.view.events.length > 25, text: "지나간 일을 놓쳤으면 \"지난 일 보기\"를 누르세요." },
];

// 남의 행동을 연출과 같은 때에 한 줄로 알린다
export function news(old, view, { seat, who, name }) {
  const out = [], to = (i) => (i === seat ? "나" : name(i));
  let at = 0;
  for (const e of freshEvents(old, view)) {
    const ring = e.seat == null ? null : `[data-seat="${e.seat}"]`, tell = (text, after = 0) => out.push({ seat: e.seat, text, at: ring, after: at + after });
    if (e.type === "play") tell(`${who(e.seat)} ${e.to == null ? "" : `${to(e.to)}에게 `}${{ bang: "총을 쐈어요", duel: "결투를 걸었어요" }[e.as_] ?? `"${CARDS[e.as_][0]}" 카드를 냈어요`}`, 200);
    else if (e.type === "check") tell(`${name(e.seat)}님의 ${CARDS[e.why][0]} 운 보기: ${e.ok ? "성공!" : "실패"}`, 900);
    else if (e.type === "dodge") tell(`${who(e.seat)} 피했어요`);
    else if (e.type === "hit") tell(`${who(e.seat)} 생명 ${e.hits}을 잃었어요`);
    else if (e.type === "take") tell(`${who(e.seat)} ${CARDS[e.cards[0].kind][0]} 카드를 가져갔어요`);
    at += lengthOf(e, seat);
  }
  // 승부처: 보안관의 마지막 생명, 마지막 두 사람
  if (!view.over) {
    const boss = view.players.findIndex((p) => p.role === "sheriff"), left = (v) => v.players.filter((p) => p.alive).length;
    if (left(view) === 2 && left(old) > 2) out.push({ big: true, text: "마지막 결전!", sub: "이제 둘만 남았어요" });
    else if (boss >= 0 && view.players[boss].hp === 1 && old.players[boss].hp > 1) out.push({ big: true, text: "보안관 위기!", sub: "생명이 하나 남았어요" });
  }
  return out;
}
