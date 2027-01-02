// 마지막 불씨의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el } from "/static/ui.js";
import { burst, fly, pop, sfx, shake, wait } from "/static/fx.js";
import { CELLS, CENTER, RANGE, TERRAIN, icon, mark } from "./art.js";
import { REGIONS, TRIBES, face, need } from "./cards.js";
import { createDrag } from "./drag.js";

export const core = [
  "<b>여명</b>은 불씨를 산꼭대기로 나르고, <b>그믐</b>은 그 불씨를 뒤쫓아요.",
  "차례마다 <b>카드 한 장</b>을 가져와 쓰거나 팔아요. 카드 대신 명소를 차지해도 돼요.",
  "<b>길을 끝까지</b> 가거나, <b>여섯 종족</b>을 모으거나, <b>일곱 땅</b>을 모두 지키면 바로 이겨요.",
];

/* 튜토리얼 */
const CARD = { cost: "", price: 0, gives: "", via: "" };
const paper = (c, cls = "free") => el("div", `e-card ${c.kind} ${cls}`, face({ ...CARD, ...c }), need({ ...CARD, ...c }));
const row = (...kids) => el("div", "e-row", ...kids);

function road(stage) {
  const box = el("div", "e-track");
  box.innerHTML = RANGE;
  const fire = el("span", "e-run", icon("side0")), dark = el("span", "e-run", icon("side1")), end = el("i", "e-spot end", "★");
  end.style.left = "100%";
  box.append(el("div", "e-rail"), end, dark, fire);
  const words = el("p", "");
  stage.append(box, words);
  const steps = [[50, 0, "여명은 불씨, 그믐은 그림자예요"], [64, 14, "불씨가 가면 그림자도 딸려 가요"], [64, 36, "그림자가 가면 둘 사이가 좁아져요"], [78, 50, "먼저 끝까지 가는 쪽이 이겨요"]];
  let i = 0;
  const go = () => { const [a, b, t] = steps[i++ % steps.length]; fire.style.left = `${a}%`; dark.style.left = `${b}%`; words.textContent = t; };
  go();
  const timer = setInterval(go, 2000);
  return () => clearInterval(timer);
}

// 카드를 끌어 내 자리에 놓아 본다
function take(stage, done) {
  const cards = [{ kind: "army", units: 2, cost: "S" }, { kind: "path", step: 2, cost: "CW" }].map((c) => paper(c));
  const under = paper({ kind: "coin", coins: 4 }, ""), home = el("div", "e-home", "여기가 내 자리예요"), layer = el("div", "e-fx");
  cards.forEach((c, i) => { c.dataset.slot = i; c.classList.add("cover"); });
  let over = false;
  const finish = (act, c) => {
    if (over) return;
    over = true;
    home.replaceChildren(act === "play" ? c : el("span", "e-sum", icon("coin"), "+1"));
    if (act === "play") c.className = c.className.replace("cover", ""); else c.remove();
    under.classList.add("free");
    sfx(act === "play" ? "place" : "coin"); pop(home, 1.08); burst(home, { count: 12 });
    done(act === "play" ? "카드를 썼어요! 위에 덮인 카드가 없어져서 다음 카드가 열렸어요. 이제 상대가 그 카드를 가져갈 수 있어요." : "카드를 팔아 동전을 받았어요! 그 대신 다음 카드가 열려서 상대가 가져갈 수 있어요.");
  };
  stage.append(el("div", "", row(under), row(...cards)), home, layer);
  const drag = createDrag({ stage, layer, h: el, home: () => home, zones: () => (over ? null : [{ act: "play", ok: true, title: "쓰기" }, { act: "sell", ok: true, title: "팔기", more: el("span", "", icon("coin"), " +1") }]), drop: async (act, c) => { finish(act, c); return true; } });
  for (const c of cards) { c.tabIndex = 0; c.setAttribute("role", "button"); c.onkeydown = (e) => { if (e.key === "Enter") finish("play", c); }; }
  return () => drag.destroy();
}

// 부대를 놓아 상대 부대와 부딪혀 본다
function fight(stage, done) {
  const map = el("div", "e-map"), ok = [3, 4];
  map.innerHTML = `<svg viewBox="0 0 360 222">${CELLS.map((d, r) => `<path class="e-cell r${r}${ok.includes(r) ? " can" : ""}" data-r="${r}" d="${d}"/>`).join("")}${TERRAIN}</svg>`;
  const spots = REGIONS.map((name, r) => {
    const s = el("span", "");
    const z = el("div", "e-zone", el("b", "", name), s);
    z.style.left = `${CENTER[r][0] / 3.6}%`; z.style.top = `${CENTER[r][1] / 2.22}%`;
    map.append(z);
    return s;
  });
  const foe = el("i", "e-unit s1", 1);
  spots[3].append(foe);
  spots[1].append(el("i", "e-unit s0", 2)); spots[6].append(el("i", "e-unit s1", 2));
  let used = false;
  const pile = el("i", "e-unit e-supply s0", 2);
  map.querySelectorAll(".can").forEach((c) => {
    c.onclick = async () => {
      if (used) return;
      used = true;
      const r = +c.dataset.r, mine = el("i", "e-unit s0", 2);
      map.querySelectorAll(".can").forEach((x) => x.classList.remove("can"));
      sfx("whoosh");
      await fly(pile, pile, spots[r].getBoundingClientRect().width ? spots[r] : c, { scope: stage });
      pile.remove();
      spots[r].append(mine); sfx("slam", 0.6);
      if (r === 3) {
        await wait(250);
        burst(spots[r], { colors: ["#ffb04a", "#ff6a4d", "#fff"] }); shake(map, 0.6); sfx("slam", 1);
        foe.remove(); mine.textContent = 1;
      }
      done(r === 3 ? "한 명씩 함께 사라지고 내 부대 하나가 남았어요. 이제 바람들은 내 땅이에요!" : "빈 땅이라 둘 다 살아남았어요. 깃발을 꽂은 땅이 하나 늘었어요!");
    };
  });
  stage.append(map, row(pile, el("b", "", "빛나는 땅을 누르세요")));
}

export const tutorial = [
  { title: "불씨와 그림자", text: "세상의 불이 꺼지고 <b>마지막 불씨</b> 하나만 남았어요. 여명은 불씨를 샛별봉으로 나르고, 그믐은 바짝 뒤쫓아요. 편은 시작할 때 무작위로 정해져요.", show: road },
  { title: "차례마다 카드 한 장", text: "덮이지 않은 카드만 가져올 수 있어요. <b>카드를 꾹 눌러 아래 내 자리로 끌어다 놓으세요.</b>", task: true, show: take },
  {
    title: "재주로 값을 내요", text: "그림은 그 재주가 있어야 한다는 뜻이에요. 재주는 <b>써도 없어지지 않고</b>, 모자라면 하나에 동전 1개로 때워요. 같은 <b>표식</b>의 카드를 전에 썼다면 통째로 공짜예요.",
    show: (stage) => stage.append(
      row(paper({ kind: "army", units: 2, cost: "SSC" }), el("span", "e-sum", "내 재주", icon("S"), icon("C"))),
      el("span", "e-sum", "힘이 하나 모자라서", icon("coin"), "1개"),
      row(paper({ kind: "tribe", tribe: 3, cost: "W", gives: "d" }), el("b", "", `${mark("d")} 이어짐 ▶`), paper({ kind: "tribe", tribe: 3, cost: "CCW", via: "d" }), el("b", "", "공짜!"))),
  },
  { title: "땅을 지켜요", text: "빨간 깃발 카드는 부대를 보내요. 한 땅에서 상대를 만나면 <b>하나씩 함께 사라져요.</b> 부대 2개를 보내 보세요.", task: true, show: fight },
  {
    title: "종족을 모아요", text: "초록 카드는 종족을 한편으로 만들어요. <b>서로 다른 여섯</b>이면 바로 승리! 같은 종족 둘이나 서로 다른 셋을 모으면 힘이 되는 징표도 받아요.",
    show: (stage) => stage.append(el("div", "e-have", ...TRIBES.map((_, k) => el("span", k < 3 ? "" : "none", icon(`tribe${k}`)))), el("p", "", TRIBES.join(", ")), el("div", "e-item", icon("tribe2"), el("span", "", el("b", "", "작은이 징표"), el("small", "", "길 카드를 쓸 때마다 부대도 하나 놓아요")))),
  },
  {
    title: "명소와 망루", text: "카드를 가져오는 대신 명소를 차지할 수 있어요. 큰 효과를 얻고, 그 땅에 <b>싸워도 없어지지 않는 망루</b>가 서요. 망루가 늘수록 다음 명소는 비싸져요.",
    show: (stage) => stage.append(row(el("i", "e-fort s0", icon("fort")), el("b", "", "= 그 땅에 내 깃발")), el("div", "e-item", icon("fort"), el("span", "", el("b", "", "은빛 등대"), el("small", "", "동전 5개를 받고 부대를 1번 이동해요")))),
  },
  {
    title: "이기는 길은 셋", text: "이름 옆의 막대가 세 갈래 승리까지 얼마나 왔는지 보여 줘요. <b>빨갛게 뛰면 한 걸음 남은 거예요!</b> 3장까지 승부가 안 나면 땅이 많은 쪽이 이겨요.",
    show: (stage) => stage.append(el("div", "e-row s0", ...[["길", 8, 14], ["종족", 5, 6], ["땅", 3, 7]].map(([label, n, all]) => { const g = el("span", `e-goal${n === 5 ? " near" : ""}`, el("small", "", label), ` ${n}`, el("small", "", `/${all}`)); g.style.setProperty("--got", `${(n / all) * 100}%`); return g; })),
      el("div", "e-item", icon("ally"), el("span", "", el("b", "", "확장: 동료와 기운"), el("small", "", "대기방에서 켜면, 비밀 동료를 기운으로 불러 특별한 힘을 써요.")))),
  },
];

/* 처음 나오는 상황 설명 */
const my = ({ view: v, seat }) => seat !== null && v.turn === seat && !v.over;
const asked = (kind) => (c) => my(c) && c.view.ask?.kind === kind;
const logged = (c, t, more = () => true) => c.view.log.some((e) => e.t === t && more(e));
const choose = ({ view: v }) => !v.ask && !v.acted;
const me = ({ view: v, seat }) => v.people[seat], foe = ({ view: v, seat }) => v.people[1 - seat];
const playing = (c) => c.seat !== null && !c.view.over;
const card = (c, e) => c.view.cards[e.card];
const sheet = ".e-sheet h3";
const ask = (kind, text, at) => ({ id: kind, do: true, at, when: asked(kind), text });
const near = (who, key, when, text) => ({
  id: `near-${who}-${key}`, when: (c) => playing(c) && when(who === "my" ? me(c) : foe(c)), text,
  at: who === "my" ? `.e-dock [data-goal$="${key}"]` : `.e-person:not(.e-dock *) [data-goal$="${key}"]`,
});

// 위에서부터 살펴 처음으로 들어맞는 것을 보여 준다
export const tips = [
  // 끝난 뒤
  { id: "end-land", at: ".e-map", when: ({ view: v }) => v.over && v.how === "land", text: "일곱 땅 모두에 부대나 망루가 있으면 그 자리에서 이겨요." },
  { id: "end-path", at: ".e-track", when: ({ view: v }) => v.over && v.how === "path", text: "길의 끝에 먼저 닿아서 승부가 났어요. 길 카드를 내버려 두면 이렇게 끝날 수 있어요." },
  { id: "end-tribes", at: ".e-have", when: ({ view: v }) => v.over && v.how === "tribes", text: "서로 다른 여섯 종족을 모아 승부가 났어요. 다음에는 마지막 종족을 미리 가로채 보세요." },
  { id: "end-count", at: ".e-map", when: ({ view: v }) => v.over && v.how === "end", text: "세 장이 모두 끝나서 땅의 수로 승부를 가렸어요. 같으면 함께 이겨요." },

  // 지금 골라야 하는 것
  { id: "units", do: true, at: ".e-supply", when: asked("units"), text: "이 부대를 <b>끌어서 빛나는 땅에</b> 놓으세요. 땅을 눌러도 돼요. 상대가 있으면 하나씩 함께 사라져요." },
  { id: "move", do: true, at: ".e-map", when: asked("move"), text: "내 부대를 <b>끌어서 이웃 땅으로</b> 하나씩 옮기세요. 빈 땅으로 넓히거나 상대를 칠 수 있어요. 그만해도 괜찮아요." },
  ask("kill", "없애고 싶은 상대 부대가 있는 빛나는 땅을 누르세요. 상대의 마지막 부대를 없애면 그 땅을 잃게 만들 수 있어요.", ".e-map"),
  ask("killall", "땅 하나를 고르면 그곳의 상대 부대가 모두 사라져요. 망루는 남아요.", ".e-map"),
  ask("raze", "빛나는 땅의 상대 망루 하나를 무너뜨려요. 망루를 없앨 드문 기회예요.", ".e-map"),
  ask("block", "노란 점은 땅과 땅 사이의 길목이에요. 하나를 누르면 상대 부대가 그곳을 지나갈 수 없어요.", ".e-map"),
  ask("toss", "아무도 못 쓰게 치울 카드를 고르세요. 상대가 노리는 카드를 없애거나 아래 카드를 여는 데 써요.", ".e-deck"),
  ask("force", "상대가 다음 차례에 가져갈 카드를 내가 정해요. 쓸모없는 카드를 골라 주세요.", ".e-deck"),
  ask("token", "징표는 <b>끝까지 이어지는 힘</b>이거나 바로 한 번 쓰는 힘이에요. 설명을 읽고 하나를 고르세요.", sheet),
  ask("revive", "버려지거나 팔린 카드, 처음에 빠진 카드 가운데 하나를 골라 공짜로 써요.", sheet),
  ask("grey", "상대가 가진 재주 카드 하나를 버리게 해요. 그러면 상대의 카드 값이 비싸져요.", sheet),
  ask("steal", "상대의 재주 카드 하나를 내 것으로 가져와요.", sheet),
  ask("forget", "상대가 얻은 징표 하나를 없애요. 이어지던 힘도 사라져요.", sheet),
  ask("fate", "몇 장의 카드에서 뽑을지 고르세요. 그 장의 버린 카드 하나가 무작위로 나와 공짜로 쓰여요. 뒤쪽 장의 카드가 더 세요.", sheet),
  ask("mix", "여러 효과 가운데 지금 필요한 것을 골라요. 여러 번이면 같은 것을 또 골라도 돼요.", sheet),
  ask("anytribe", "종족 하나를 고르면 그 종족의 징표 둘을 보고 하나를 가져요.", sheet),
  ask("top", "고른 종족의 맨 위 징표를 바로 받아요. 무엇이 나올지는 아직 몰라요.", sheet),
  ask("lockstack", "고른 종족의 징표를 상대가 앞으로 가져갈 수 없어요. 상대가 둘째 카드를 노리는 종족이 좋아요.", sheet),
  ask("locksite", "고른 명소를 상대가 차지할 수 없게 돼요. 상대에게 가장 좋은 명소를 막으세요.", sheet),
  ask("freesite", "명소 하나를 값 없이 차지해요. 가장 비싼 것을 골라도 좋아요.", sheet),
  ask("copy", "앞에 나와 있는 상대 동료의 떠나보낼 때 효과를 내가 대신 써요.", sheet),
  { id: "forced", do: true, at: ".e-deck .free:has(.no)", when: (c) => my(c) && choose(c) && c.view.forced?.seat === c.seat, text: ({ view: v }) => `상대가 이번 카드를 정해 두었어요. 표시된 카드만 ${v.forced.sell ? "가져와 팔" : "가져올"} 수 있어요.` },
  { id: "allies", do: true, at: ".e-list", when: (c) => my(c) && c.find(".e-list") && !c.view.ask && c.view.callable.length && c.find(".e-item .primary"), text: "<b>부르기</b>는 기운 1, 앞에 나온 동료를 <b>보내기</b>는 기운 2예요. 부를 때와 보낼 때 효과가 달라요. 상대는 부르기 전까지 누구인지 몰라요." },
  { id: "card-sheet", do: true, at: sheet, when: (c) => my(c) && choose(c) && c.find(".e-sheet .e-cost") && c.find(".e-act .primary"), text: "카드나 명소의 효과와 값을 자세히 볼 수 있어요. 마음에 들면 아래 단추를 누르세요." },
  { id: "extra", do: true, at: ".e-bar", when: (c) => my(c) && c.view.acted && !c.view.ask && c.view.callable.length, text: "카드를 쓴 뒤에도 동료를 부를 수 있어요. 아껴 두려면 <b>차례 마치기</b>를 누르세요." },

  // 승부가 기우는 순간
  near("foe", "path", (p) => p.step >= 11, "조심하세요! 상대가 길의 끝에 거의 다 왔어요. 길 카드를 먼저 가져오거나 팔아 치우세요."),
  near("foe", "tribes", (p) => p.tribeCount >= 5, "조심하세요! 상대에게 종족 하나만 남았어요. 새 종족 카드가 열리면 꼭 가로채세요."),
  near("foe", "land", (p) => p.land >= 6, "조심하세요! 상대가 여섯 땅을 차지했어요. 부대가 적은 땅을 쳐서 빼앗으세요."),
  near("my", "path", (p) => p.step >= 11, "길의 끝이 코앞이에요! 길 카드 한두 장이면 이겨요."),
  near("my", "tribes", (p) => p.tribeCount >= 5, "종족 하나만 더 있으면 이겨요! 아직 없는 종족의 카드를 노리세요."),
  near("my", "land", (p) => p.land >= 6, "땅 하나만 더 차지하면 이겨요! 비어 있는 땅으로 부대를 보내세요."),

  // 처음 일어난 일
  { id: "stuck", at: ".e-track", when: (c) => logged(c, "step", (e) => e.stuck), text: "길에 놓인 기운 때문에 그만큼의 칸이 헛걸음이 됐어요. 기운은 치워졌으니 다음부터는 나아가요." },
  { id: "jam", at: ".e-jam", when: (c) => c.view.people.some((p) => p.jam), text: "이 숫자만큼 다음 걸음이 막혀 있어요." },
  { id: "blocked", at: ".e-gate", when: (c) => c.view.blocks.length && c.find(".e-gate") && !c.view.ask, text: "✕ 표시가 있는 길목으로는 막힌 쪽의 부대가 지나갈 수 없어요. 부대를 새로 놓는 것은 괜찮아요." },
  { id: "locked", at: ".e-dock .e-person", when: (c) => playing(c) && me(c).locked.length, text: ({ view: v, seat }) => `상대가 ${v.people[seat].locked.map((k) => TRIBES[k]).join(", ")} 징표를 막았어요. 그 종족 카드는 모을 수 있지만 징표는 못 받아요.` },
  { id: "barred", at: ".e-sites", when: (c) => playing(c) && me(c).barred.length, text: "상대가 막은 명소는 차지할 수 없어요. 눌러 보면 어느 명소인지 알 수 있어요." },
  { id: "exposed", at: ".e-person", when: (c) => logged(c, "say", (e) => e.title.includes("드러났")), text: "숨어 있던 동료가 효과 없이 앞으로 나왔어요. 기운 2로 떠나보내는 효과는 아직 쓸 수 있어요." },
  { id: "again", at: ".e-bar", when: (c) => logged(c, "again"), text: "<b>한 번 더</b>를 얻으면 차례가 넘어가지 않고 이어서 한 번 더 해요." },
  { id: "gift3", at: ".e-track", when: (c) => logged(c, "step", (e) => e.origin < 3 && e.to >= 3), text: "길의 세 번째 칸을 지나 동전 1개를 받았어요. 6칸은 부대, 9칸은 한 번 더, 12칸은 상대 망루 무너뜨리기예요." },
  { id: "step", at: ".e-track", when: (c) => logged(c, "step", (e) => e.to > e.origin), text: "불씨가 가면 그림자도 딸려 가고, 그림자가 가면 둘 사이가 좁아져요. 동그라미에 닿으면 선물을 받아요." },
  { id: "clash", at: ".e-map", when: (c) => c.view.log.some((e) => e.lost?.some(Boolean)), text: "같은 땅에서 만난 부대가 하나씩 함께 사라졌어요. 많은 쪽만 남아서 그 땅을 지켜요." },
  { id: "razed", at: ".e-map", when: (c) => logged(c, "raze"), text: "망루가 무너지면, 부대가 없는 한 그 땅도 잃어요." },
  { id: "killed", at: ".e-map", when: (c) => logged(c, "kill"), text: "싸우지 않고도 효과로 상대 부대를 없앨 수 있어요. 마지막 부대였다면 땅을 잃어요." },
  { id: "drained", at: ".e-stat", when: (c) => logged(c, "drain", (e) => e.count), text: "효과 때문에 동전을 잃었어요. 가진 것보다 더 잃지는 않아요." },
  { id: "fort", at: ".e-fort", when: (c) => logged(c, "fort"), text: "명소를 차지하면 그 땅에 망루가 서요. 부대와 싸우지 않아서 땅을 든든하게 지켜요." },
  { id: "site-cost", at: ".e-sites", when: (c) => playing(c) && logged(c, "fort") && me(c).forts.some(Boolean) && c.find(".e-sites"), text: "내 망루 하나마다 다음 명소 값이 동전 1개씩 올라요." },
  { id: "trio", at: ".e-dock .e-have", when: (c) => playing(c) && logged(c, "token", (e) => e.seat === c.seat), text: "징표를 얻은 종족에는 ★가 붙어요. 이름이 있는 칸을 누르면 징표의 힘을 다시 볼 수 있어요." },
  { id: "foe-token", at: ".e-person", when: (c) => playing(c) && logged(c, "token", (e) => e.seat !== c.seat), text: "상대가 징표를 얻었어요. 같은 종족 둘, 또는 서로 다른 셋을 모으면 받아요. 상대 칸을 누르면 어떤 힘인지 보여요." },
  { id: "power", at: "[data-power]", when: (c) => logged(c, "power"), text: "별이 놓인 카드를 뒤집어서 기운을 얻었어요. 동료를 부르거나 보낼 때 써요." },
  { id: "ally-seen", at: ".e-person", when: (c) => logged(c, "ally"), text: "불러낸 동료는 주인 앞에 머물러요. 나중에 기운 2로 떠나보내면 더 큰 효과가 나와요." },
  { id: "revived", at: ".e-person", when: (c) => logged(c, "revive"), text: "버려진 카드를 다시 꺼내 공짜로 썼어요. 내가 판 카드도 되살아날 수 있으니 조심하세요." },
  { id: "linked", at: ".e-person", when: (c) => logged(c, "play", (e) => e.linked), text: "귀퉁이의 표식이 이어진 카드라서 값을 내지 않았어요." },
  { id: "any", at: ".e-dock .two", when: (c) => playing(c) && me(c).choices.length, text: "여러 재주가 함께 그려진 칸은 값을 낼 때마다 그 가운데 하나로 써요. 어느 것이 좋은지는 저절로 정해져요." },
  { id: "pair", at: ".e-dock .e-have", when: (c) => playing(c) && logged(c, "play", (e) => e.seat === c.seat && card(c, e)?.kind === "tribe"), text: "종족이 한편이 됐어요! 같은 종족을 하나 더, 또는 서로 다른 셋을 모으면 징표를 받고, 여섯이면 바로 이겨요." },
  { id: "foe-tribe", at: ".e-have", when: (c) => playing(c) && logged(c, "play", (e) => e.seat !== c.seat && card(c, e)?.kind === "tribe"), text: "상대가 종족을 얻었어요. 여섯을 다 모으지 못하게 지켜보세요." },
  { id: "trick", at: ".e-board", when: (c) => logged(c, "play", (e) => card(c, e)?.kind === "trick"), text: "보라색 책략 카드는 쓰는 순간 여러 효과가 차례로 일어나고 끝나요." },
  { id: "skill", at: ".e-dock .e-have", when: (c) => playing(c) && logged(c, "play", (e) => e.seat === c.seat && card(c, e)?.kind === "skill"), text: "재주가 늘었어요. 이제 같은 그림의 값을 <b>차례마다 공짜로</b> 내요. 써도 없어지지 않아요." },
  { id: "sold", at: ".e-dock [data-coin]", when: (c) => playing(c) && logged(c, "sell", (e) => e.seat === c.seat), text: "카드를 팔아 동전을 받았어요. 2장과 3장에서는 더 많이 받아요. 상대가 원하는 카드를 팔아 버리는 것도 작전이에요." },
  { id: "foe-sold", at: ".e-person", when: (c) => playing(c) && logged(c, "sell", (e) => e.seat !== c.seat), text: "상대가 카드를 쓰지 않고 팔아서 동전을 받았어요." },
  { id: "chapter2", at: ".e-deck", when: ({ view: v }) => v.chapter === 1 && !v.over, text: "2장이에요. 카드가 세지고 값도 비싸져요. 1장에서 얻은 표식이 있으면 공짜인 카드를 찾아보세요." },
  { id: "chapter3", at: ".e-deck", when: ({ view: v }) => v.chapter === 2 && !v.over, text: "마지막 장이에요! 재주 카드는 더 나오지 않고, 마법사와 나무거인, 책략 카드가 나와요. 끝까지 승부가 안 나면 땅이 많은 쪽이 이겨요." },

  // 늘 맞는 것
  { id: "link-now", at: ".e-deck .free:has(.ok)", when: (c) => my(c) && choose(c) && c.view.slots.some((s) => s?.free && s.card && s.linked), text: "표식이 이어진 카드가 열렸어요. 값과 상관없이 <b>공짜</b>로 쓸 수 있어요!" },
  { id: "first-foe", do: true, at: ".e-person", when: (c) => playing(c) && !my(c) && c.view.chapter === 0 && !c.view.slots.some((s) => !s), text: "그믐이 먼저 해요. 상대가 무엇을 가져가는지 잘 보세요. 그 밑에 있던 카드가 열려요." },
  { id: "first", do: true, at: ".e-deck.mine", when: (c) => my(c) && choose(c) && c.find(".e-deck.mine") && !c.find(".e-sheet"), text: "빛나는 카드를 <b>꾹 눌러 아래로 끌어다 놓으세요.</b> 왼쪽은 쓰기, 오른쪽은 팔기예요. 살짝 누르면 자세히 보여요." },
  { id: "opened", at: ".e-deck", when: (c) => playing(c) && logged(c, "reveal"), text: "덮고 있던 카드가 없어지면 뒤집힌 카드가 열려요. 내가 가져가면 <b>상대에게</b> 무엇을 열어 주는지도 살펴보세요." },
  { id: "goals", at: ".e-dock .e-goals", when: (c) => my(c) && choose(c) && c.view.log.length > 2, text: "세 갈래 승리까지 얼마나 왔는지 보여 줘요. 길 14칸, 종족 여섯, 땅 일곱 가운데 하나만 채우면 바로 이겨요." },
  { id: "map", at: ".e-sites", when: (c) => my(c) && choose(c) && c.find(".e-sites"), text: "명소는 카드 대신 차지해요. 아래 숫자가 지금 내야 할 동전이에요. 눌러서 효과를 보세요." },
  { id: "short", at: ".e-deck .free:has(.no)", when: (c) => my(c) && choose(c) && c.view.slots.some((s) => s?.free && s.card && s.price > me(c).coins), text: "빨간 카드는 동전이 모자라서 쓸 수 없지만 팔 수는 있어요. 팔아서 동전을 모아 두세요." },
  { id: "call", at: ".e-bar", when: (c) => my(c) && choose(c) && c.view.callable.length, text: "<b>동료</b> 단추로 비밀 동료를 부를 수 있어요. 차례마다 한 번, 카드를 가져오기 전이나 뒤에 써요." },
  { id: "tabs", at: ".e-tabs", when: (c) => my(c) && choose(c) && c.view.log.length > 6 && c.find(".e-tabs"), text: "여기를 누르면 카드와 지도를 오갈 수 있어요. 명소는 지도 쪽에 있어요." },
];

// 할 일이 아닌 설명은 내가 고를 것이 없는 내 차례에만. 상대의 행동이나 고르는 중인 지도를 가리지 않는다
for (const t of tips) {
  const was = t.when;
  if (!t.do && !t.id.startsWith("end-")) t.when = (c) => (c.seat === null || (my(c) && !c.view.ask)) && was(c);
}

// 상대가 한 일을 한 줄로. 카드가 가운데에 크게 보인 뒤에 나온다
export function news(before, view, { who, name }) {
  const last = before.log.at(-1)?.n ?? -1, out = [];
  for (const e of view.log) {
    if (e.n <= last) continue;
    const c = view.cards[e.card], at = `[data-person="${e.seat}"]`;
    if (e.t === "play") out.push({ seat: e.seat, at, text: `${who(e.seat)} ${c.name} 카드를 썼어요` });
    if (e.t === "sell") out.push({ seat: e.seat, at, text: `${who(e.seat)} ${c.name} 카드를 팔았어요 (+${e.coins})` });
    if (e.t === "site") out.push({ seat: e.seat, at: ".e-map", text: `${who(e.seat)} ${e.name ?? "명소"}를 차지했어요`.replace(/(성|탑|전|새|대|로)를 /, (_, x) => `${x}${"성탑전".includes(x) ? "을" : "를"} `) });
    if (e.t === "ally") out.push({ seat: e.seat, at, text: `${who(e.seat)} 동료를 ${e.enter ? "불렀어요" : "떠나보냈어요"}` });
    if (e.t === "units") out.push({ seat: e.seat, at: ".e-map", text: `${who(e.seat)} ${REGIONS[e.region]}에 부대 ${e.count}개를 보냈어요` });
    if (e.t === "step" && e.to > e.origin) out.push({ seat: e.seat, at: ".e-track", text: `${who(e.seat)} 길에서 ${e.to - e.origin}칸 나아갔어요` });
    if (e.t === "again") out.push({ seat: e.seat, text: `${who(e.seat)} 한 번 더 해요` });
  }
  // 여러 가지가 한꺼번에 일어나면 마지막 셋만. 연출을 앞지르지 않게 늦춘다
  const lines = out.slice(-3).map((n, i) => ({ ...n, after: 1100 + i * 900 }));
  // 승부처: 누가 세 갈래 가운데 하나를 한 걸음만 남겼다. 모두에게 크게
  if (!view.over) view.people.forEach((p, s) => {
    const was = before.people[s];
    const sub = was.step < 11 && p.step >= 11 ? (p.side ? "그림자가 불씨 코앞까지 왔어요" : "샛별봉이 눈앞이에요")
      : was.tribeCount < 5 && p.tribeCount >= 5 ? "종족 하나만 더 모으면 이겨요"
        : was.land < 6 && p.land >= 6 ? "땅 하나만 더 지키면 이겨요" : "";
    if (sub) lines.push({ big: true, text: `${name(s)}님, 승리 직전!`, sub });
  });
  return lines;
}
