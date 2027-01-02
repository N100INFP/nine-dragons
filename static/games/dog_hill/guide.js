// 살랑 언덕의 튜토리얼과 설명. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el } from "/static/ui.js";
import { burst, fly, pop, sfx } from "/static/fx.js";
import { TREAT, HEART } from "./art.js";
import { art, card, press, price, TREATS } from "./card.js";

const DOGS = {
  jindo: { id: "jindo", name: "진돗개", group: "spitz", points: 1, short: "하트 +2, 안 잠", walks: true, cost: [1, 0, 2], look: ["up", "#e0b273", "#fff3da", "mask", ""] },
  collie: { id: "collie", name: "러프 콜리", group: "herd", points: 2, short: "하트 +2", walks: true, cost: [1, 2, 0], look: ["semi", "#c08447", "#fffaf0", "blaze", "fluff"] },
  maltese: { id: "maltese", name: "몰티즈", group: "lap", points: 2, short: "하트 +1", walks: true, cost: [0, 2, 0], look: ["flop", "#ffffff", "#f7f1e8", "plain", "silky"] },
  sapsal: { id: "sapsal", name: "삽살개", group: "spitz", points: 3, short: "끝에 뾰족귀 +1점", walks: false, cost: [0, 2, 1], look: ["flop", "#c9a469", "#dbbd88", "plain", "shaggy"] },
};
const dog = (id, o) => card(DOGS[id], o);
const still = (id, o) => { const d = dog(id, o); d.disabled = true; return d; };
const row = (...kids) => el("div", "tut", ...kids);
const hill = (...kids) => el("div", "tut hill", ...kids);
const count = (html, n) => el("span", "amt", art(html), el("b", "", n));

export const core = [
  "개를 <b>입양해 내 언덕에 줄 세우고</b>, 네 계절이 지난 뒤 점수가 가장 높으면 이겨요.",
  "내 차례에는 <b>간식, 입양, 산책, 낮잠</b> 중 하나만 해요.",
  "산책하면 개들이 <b>차례로 묘기</b>를 부려 하트와 간식을 줘요. 산책한 개는 잠들어요.",
  "계절이 끝나면 <b>깨어 있는 개</b>로 도그쇼를 겨뤄요.",
];

function tryPlate(stage, done) {
  const have = [0, 0, 0], stock = el("div", "stock tut", ...have.map((n, i) => count(TREAT[i], n)));
  let used = false;
  const plates = [[2, 0, 0], [1, 1, 2]].map((p) => {
    const b = press("plate", async () => {
      if (used) return;
      used = true;
      const jobs = [...b.children].map((n, j) => fly(n, n, stock.children[+n.dataset.k], { delay: j * 90, arc: 50, scope: stage }).then(() => {
        const to = stock.children[+n.dataset.k];
        to.lastChild.textContent = ++have[+n.dataset.k];
        pop(to);
        sfx("coin");
      }));
      for (const n of b.children) n.style.visibility = "hidden";
      await Promise.all(jobs);
      done("접시에 있던 간식이 모두 내 것이 됐어요. 남은 접시에는 간식이 하나씩 늘어나니, 기다리면 더 푸짐해져요.");
    }, ...p.flatMap((n, k) => Array.from({ length: n }, () => { const i = art(TREAT[k]); i.dataset.k = k; return i; })));
    return b;
  });
  stage.append(row(...plates), stock);
}

// 눌러도, 끌어도 데려올 수 있다
function tryAdopt(stage, done) {
  const spot = el("div", "spotlight", "내 언덕"), home = hill(spot);
  const pup = dog("maltese", { cls: " can", foot: el("span", "cost", ...price(DOGS.maltese.cost)) });
  let from = null, used = false;
  const settle = async () => {
    if (used) return;
    used = true;
    const begin = pup.getBoundingClientRect();
    pup.style.transform = "";
    const mine = still("maltese");
    spot.replaceWith(mine);
    pup.parentNode.style.display = "none";
    await fly(mine, begin, mine, { ms: 380, hide: mine, scope: stage });
    sfx("place");
    burst(mine, { colors: ["#ff7d87", "#ffd98a"] });
    done("새 친구가 왔어요! 왼쪽 위 숫자는 이 개의 점수, 발자국은 산책 묘기가 있다는 표시예요.");
  };
  pup.style.touchAction = "none";
  pup.onpointerdown = (e) => { if (!used) { from = [e.clientX, e.clientY]; pup.setPointerCapture(e.pointerId); sfx("pick"); } };
  pup.onpointermove = (e) => { if (from) pup.style.transform = `translate(${e.clientX - from[0]}px,${e.clientY - from[1]}px) rotate(-4deg)`; };
  pup.onpointerup = pup.onpointercancel = (e) => {
    if (!from) return;
    const moved = Math.hypot(e.clientX - from[0], e.clientY - from[1]), r = home.getBoundingClientRect();
    from = null;
    if (e.type === "pointerup" && (moved < 8 || e.clientY > r.top - 30)) settle(); else pup.style.transform = "";
  };
  pup.onclick = (e) => { if (!e.detail) settle(); };  // 자판으로 눌렀을 때
  stage.append(row(pup), home);
}

function tryWalk(stage, done) {
  const ids = ["maltese", "collie", "jindo"], gain = [1, 2, 2], total = count(HEART, 0), timers = [];
  let used = false;
  const line = hill(...ids.map((id, i) => dog(id, { cls: i ? "" : " can", onclick: () => {
    if (used) return;
    used = true;
    let sum = 0;
    ids.forEach((name, k) => timers.push(setTimeout(() => {
      const d = line.children[k];
      d.animate([{ transform: "none" }, { transform: "translateY(-28px) rotate(8deg)" }, { transform: "none" }], { duration: 400 });
      total.lastChild.textContent = sum += gain[k];
      pop(total);
      sfx("pick");
      timers.push(setTimeout(() => d.replaceWith(still(name, { awake: name === "jindo" })), 420));
    }, k * 520)));
    timers.push(setTimeout(() => done("하트 5개를 얻었어요! 하트 하나가 1점이에요. 걸은 개는 잠들지만, 진돗개는 묘기 덕분에 깨어 있어요."), 2050));
  } })));
  stage.append(el("div", "stock tut", total), line);
  return () => timers.forEach(clearTimeout);
}

export const tutorial = [
  { title: "나만의 강아지 언덕", text: "공원에서 만난 개를 입양해 언덕에 줄 세워요. 네 계절 동안 가장 행복한 언덕을 만든 사람이 이겨요.", show: (s) => { s.append(hill(still("jindo"), still("collie"), still("sapsal"))); } },
  { title: "간식 모으기", text: "입양하려면 간식이 필요해요. 접시 하나를 통째로 가져올 수 있어요. <b>접시를 눌러 보세요.</b>", task: true, show: tryPlate },
  { title: "입양하기", text: "카드 아래의 간식을 내면 데려올 수 있어요. <b>개를 꾹 눌러 언덕으로 끌어다 놓아 보세요.</b>", task: true, show: tryAdopt },
  { title: "산책하기", text: "고른 개부터 오른쪽으로 걸으며 묘기를 부려요. 어디에 세웠는지가 중요해요. <b>맨 왼쪽 몰티즈를 눌러 보세요.</b>", task: true, show: tryWalk },
  { title: "잠들면 낮잠으로 깨워요", text: "잠든 개를 만나면 산책이 멈춰요. 낮잠을 고르면 <b>모두 깨어나고</b> 간식도 1개 받아요.", show: (s) => {
    const draw = (awake) => line.replaceChildren(still("maltese", { awake }), still("collie", { awake })), line = hill();
    let awake = false;
    draw(awake);
    s.append(line);
    const t = setInterval(() => draw(awake = !awake), 1400);
    return () => clearInterval(t);
  } },
  { title: "계절마다 도그쇼", text: "계절이 끝나면 <b>깨어 있는 개</b>의 달리기, 재주, 애교 같은 것을 겨뤄 하트를 받아요. 산책으로 다 재우면 불리하니 마지막 차례를 잘 고르세요.", show: (s) => {
    s.append(el("div", "bars", ...[["나", 90, "+4"], ["상대", 55, "+2"]].map(([n, w, p]) => {
      const fill = el("i", "fill");
      fill.style.width = `${w}%`;
      return el("div", "entry", el("span", "who", n), el("div", "track", fill), el("b", "", w / 5), el("span", "prize", art(HEART), p));
    })));
  } },
  { title: "비밀 소원", text: "저마다 남이 모르는 소원을 2장 가져요. 마지막에 개와 하트, 소원, 남은 간식(3개마다 1점)을 모두 더해요.", show: (s) => {
    s.append(hill(el("div", "wishes", el("p", "", el("b", "", "뾰족귀의 친구"), " 뾰족귀마다 2점 ", el("em", "", "지금 4점")), el("p", "", el("b", "", "작은 발자국"), " 작은 개마다 1점 ", el("em", "", "지금 3점")))));
  } },
];

/* 상황 설명 */
const mode = (c) => c.root.querySelector(".board").dataset.mode;
const shut = (c) => !c.find(".sheet") && !c.find(".scene");
const home = (c) => c.view.homes[c.seat];
const free = (c) => c.seat !== null && shut(c) && mode(c) === "free";
const quiet = (c) => c.seat !== null && shut(c) && !c.view.over && (mode(c) === "free" || mode(c) === "");
const dogs = (c) => home(c).yard.map((d) => ({ ...c.view.cards[d.id], awake: d.awake }));
const mineHas = (test) => (c) => quiet(c) && dogs(c).some(test);
const op = (name) => (d) => d.op === name;
const lately = (test) => (c) => quiet(c) && c.view.log.some((e) => test(e, c));
const weather = (id, text) => ({ id: `w-${id}`, at: ".sky", when: (c) => quiet(c) && c.view.weather?.id === id, text: `오늘의 날씨 <b>${text}` });
const inYard = (sel) => `.hill .yard ${sel}`;

export const tips = [
  { id: "over", at: ".result", when: (c) => c.view.over && shut(c), text: "한 해가 끝났어요. 숨겨 둔 소원까지 모두 더한 점수예요." },
  { id: "gauge", do: true, at: ".gauge", when: (c) => c.find(".gauge"), text: "바늘이 초록 칸에 왔을 때 눌러 보세요. 개들이 더 신나게 뛰어요. 점수에는 영향이 없어요." },
  { id: "nap-pick", do: true, at: ".three", when: (c) => c.find(".three"), text: "꿈에서 받을 간식을 하나 누르면 모두 깨어나요." },
  { id: "detail", at: ".sheet .trick", when: (c) => c.seat !== null && c.find(".sheet .stats"), text: "굵은 글이 이 개의 묘기예요. 달리기, 재주, 애교는 도그쇼에서 겨룰 때 써요." },
  { id: "swap", at: ".sheet .line", when: (c) => c.view.homes[c.seat] && c.find(".sheet .line") && Object.entries(c.view.prices).some(([id, p]) => p && c.find(".sheet h3")?.textContent === c.view.cards[id].name && p.pay.some((n, i) => n > c.view.cards[id].cost[i])), text: "모자란 간식은 다른 간식 2개로 대신 내요. 내가 낼 간식에 미리 계산되어 있어요." },
  { id: "place", do: true, at: ".gap", when: (c) => mode(c) === "place" && shut(c), text: "<b>+</b>를 눌러 자리를 정해요. 산책은 왼쪽에서 오른쪽으로 이어지니, 산책하는 개끼리 붙여 두면 좋아요." },
  { id: "plate-go", do: true, at: ".dock .primary", when: (c) => mode(c) === "plate" && shut(c), text: "이 단추를 누르면 접시의 간식을 모두 가져와요. 다른 접시를 눌러 바꿀 수도 있어요." },
  { id: "walk-start", do: true, at: inYard(".can"), when: (c) => mode(c) === "start" && shut(c), text: "테두리가 빛나는 개 중에서 맨 앞에 설 개를 골라요. 그 개부터 오른쪽으로 걸어요." },
  { id: "walk-go", do: true, at: ".dock .acts", when: (c) => mode(c) === "walk" && shut(c), text: "숫자가 걷는 순서예요. −와 +로 몇 마리와 걸을지 정하고 휘파람을 누르세요. 도그쇼를 위해 일부는 남겨도 돼요." },

  { id: "show-won", at: ".sky", when: (c) => quiet(c) && c.view.season > 0 && c.view.day === 0, text: ({ view }) => `새 계절이에요. 모두 깨어났고, 산책 줄이 길어져 이제 <b>${view.leash}마리</b>까지 걸어요. 도그쇼 종목도 바뀌었어요.` },
  { id: "final", at: ".sky", when: (c) => quiet(c) && c.view.season === 3 && c.view.day === c.view.days - 1, text: "한 해의 마지막 차례예요. 이제 간식을 모으기보다 하트와 점수가 바로 생기는 일을 고르세요." },
  { id: "show-soon", at: ".sky", when: (c) => free(c) && c.view.day === c.view.days - 1, text: ({ view }) => `이번 차례가 끝나면 <b>${view.shows[view.season].name}</b>예요. ${view.shows[view.season].text}로 겨뤄요. 여기를 누르면 자세히 보여요.` },
  { id: "long", at: ".dock", when: lately((e, c) => e.type === "walk" && e.seat === c.seat && e.steps.some((s) => s.bonus)), text: "신나는 산책! 4마리 이상 걸으면 하트 3개, 7마리 이상이면 5개를 더 받아요." },
  { id: "shared", at: ".dock .stock", when: lately((e, c) => e.type === "walk" && e.seat !== c.seat && e.steps.some((s) => s.share)), text: "다른 언덕의 개가 간식을 나눠 줘서 나도 1개 받았어요." },
  { id: "asleep", at: inYard(".asleep"), when: (c) => quiet(c) && dogs(c).some((d) => !d.awake), text: "산책한 개는 잠들어요. 낮잠을 고르거나 계절이 바뀌면 깨어나요. 잠든 개는 도그쇼에 나가지 못해요." },
  { id: "coupon", at: ".dock .stock", when: (c) => quiet(c) && home(c).coupon > 0, text: "초대장이 생겼어요. 다음에 입양할 때 간식 1개를 저절로 깎아 줘요." },

  weather("sunny", "화창한 햇살</b>! 이번 계절에는 산책 줄이 한 마리 더 길어요."),
  weather("rain", "보슬비</b>. 이번 계절에는 낮잠을 자면 하트 2개를 더 받아요."),
  weather("wind", "산들바람</b>. 이번 계절에는 남은 접시에 간식이 2개씩 늘어요."),
  weather("snow", "함박눈</b>! 이번 계절에는 산책하는 뾰족귀와 일꾼마다 하트를 1개씩 더 줘요."),
  weather("bloom", "꽃바람</b>. 이번 계절에는 산책하는 무릎과 양치기마다 하트를 1개씩 더 줘요."),
  weather("rainbow", "무지개</b>! 이번 계절에는 입양할 때 간식 1개를 깎아 줘요."),
  { id: "join", at: ".dock", when: lately((e, c) => e.type === "join" && e.seat === c.seat), text: "내 개가 남의 행동에 덩달아 움직였어요! 깨어 있을 때, 내 차례 사이에 한 번만 움직여요." },
  { id: "join-own", at: inYard(".dog"), when: mineHas((d) => d.op?.startsWith("join")), text: "덩달아 묘기를 가진 개는 산책하지 않아요. 깨어 있으면 남의 차례에 저절로 움직여요." },
  { id: "toy-own", at: inYard(".toy"), when: mineHas((d) => d.toy), text: "놀이기구는 산책이 지나갈 때마다 움직이고 줄 길이를 쓰지 않아요. 잠들지도 않아요." },
  { id: "nap-dog", at: inYard(".dog"), when: mineHas((d) => d.op?.startsWith("nap")), text: "낮잠 묘기를 가진 개가 있어요. 낮잠을 잘 때마다 선물을 주고, 산책은 그냥 지나쳐요." },
  { id: "end-dog", at: inYard(".dog"), when: mineHas((d) => d.op?.startsWith("end")), text: "'끝에'라고 적힌 묘기는 게임이 끝날 때 점수를 줘요. 산책은 이 개를 지나쳐요." },
  { id: "new-dog", at: inYard(".dog"), when: mineHas((d) => d.op?.startsWith("new")), text: "'올 때'라고 적힌 묘기는 입양한 순간 한 번 움직였어요. 산책은 이 개를 지나쳐요." },
  { id: "wake-dog", at: inYard(".dog"), when: mineHas(op("wake")), text: "친구 깨우기 묘기는 잠든 개 가운데 맨 왼쪽을 깨워요. 산책한 뒤에도 한 마리를 더 남길 수 있어요." },
  { id: "alert-dog", at: inYard(".dog"), when: mineHas(op("alert")), text: "'안 잠' 묘기를 가진 개는 산책해도 깨어 있어요. 도그쇼에서 든든해요." },
  { id: "near-dog", at: inYard(".dog"), when: mineHas((d) => ["beside", "pals", "lead", "tail"].includes(d.op)), text: "이 개의 묘기는 자리나 함께 걷는 친구에 따라 달라져요. 누르면 자세한 글이 보여요." },

  { id: "first-plate", do: true, at: ".plates", when: (c) => free(c) && !Object.values(c.view.prices).some(Boolean), text: "아직 데려올 수 있는 개가 없어요. <b>접시를 누르거나 아래로 끌어</b> 간식부터 모아요." },
  { id: "first-adopt", do: true, at: ".market .can", when: (c) => free(c) && !home(c).yard.length && c.find(".market .can"), text: "테두리가 빛나는 개는 지금 데려올 수 있어요. <b>꾹 눌러 끌어오거나</b> 눌러서 자세히 보세요." },
  { id: "first-walk", at: ".dock .primary", when: (c) => free(c) && Object.keys(c.view.walks).length >= 2, text: "산책할 개가 둘 이상 모였어요. 산책을 누르면 묘기가 차례로 이어져요." },
  { id: "first-nap", at: ".dock .acts .plain", when: (c) => free(c) && home(c).yard.length > 1 && !Object.keys(c.view.walks).length, text: "산책할 수 있는 개가 없어요. 낮잠을 자면 모두 깨어나 다시 걸을 수 있어요." },
  { id: "shop", at: ".left .toy", when: (c) => free(c) && c.view.toyshop.length > 0 && home(c).yard.length > 0, text: "놀이터 확장이에요. 간식을 내고 산책길에 놀이기구를 3개까지 세울 수 있어요." },
  { id: "wishes", at: ".wishes", when: (c) => quiet(c) && home(c).yard.length > 0, text: "나만 아는 비밀 소원이에요. 여기에 맞는 개를 모으면 끝날 때 점수를 받아요." },
  { id: "plates-grow", at: ".plates", when: (c) => free(c) && c.view.plates.some((p) => p[0] + p[1] + p[2] >= 4), text: "아무도 가져가지 않은 접시는 점점 푸짐해져요. 간식은 한 접시에 5개까지 쌓여요." },
  { id: "leaving", at: ".leaving", when: (c) => free(c) && c.view.day > 0, text: "모두 한 번씩 차례를 마치면 맨 왼쪽 개가 공원을 떠나요. 마음에 들면 서두르세요." },
  { id: "others", at: ".other", when: (c) => quiet(c) && c.view.homes.some((h, i) => i !== c.seat && h.yard.length > 1), text: "다른 사람의 언덕이에요. 누르면 어떤 개가 있는지 볼 수 있어요. 흐린 얼굴은 잠든 개예요." },
  { id: "waiting", do: true, at: ".other.turn", when: (c) => c.seat !== null && shut(c) && !c.view.over && c.view.turn !== c.seat && !home(c).yard.length && !c.view.log.length, text: "지금은 다른 사람 차례예요. 무엇을 하는지는 화면 맨 위에 알려 드려요." },
];

/* 남의 행동 알림 */
const josa = (w) => `${w}${(w.charCodeAt(w.length - 1) - 0xac00) % 28 ? "을" : "를"}`;
const got = (hearts, treats) => [hearts > 0 && `하트 ${hearts}`, ...treats.map((n, i) => n > 0 && `${TREATS[i]} ${n}`)].filter(Boolean).join(", ");
export function news(before, view, { who }) {
  const last = before.log.at(-1)?.n ?? -1, out = [];
  let after = 0;
  for (const e of view.log.filter((x) => x.n > last)) {
    const at = `[data-seat="${e.seat}"]`;
    if (e.type === "gather") out.push({ seat: e.seat, at, after, text: `${who(e.seat)} ${got(0, e.treats)} 가져갔어요` });
    if (e.type === "adopt" || e.type === "build") out.push({ seat: e.seat, at, after, text: `${who(e.seat)} ${josa(view.cards[e.card].name)} ${e.type === "adopt" ? "입양했어요" : "세웠어요"}` });
    if (e.type === "nap") out.push({ seat: e.seat, at, after: after += 1300, text: `${who(e.seat)} 낮잠으로 모두 깨웠어요` });
    if (e.type === "walk") {
      const sum = [0, 1, 2].map((i) => e.steps.reduce((n, s) => n + s.treats[i], 0)), hearts = e.steps.reduce((n, s) => n + s.hearts + (s.bonus ?? 0), 0);
      after += 900 + Math.min(420 * e.steps.length, 3200);  // 산책 장면이 끝난 뒤
      out.push({ seat: e.seat, at, after, text: `${who(e.seat)} 산책했어요${got(hearts, sum) && ` (${got(hearts, sum)})`}` });
    }
    if (e.type === "join") out.push({ seat: e.seat, at, after: after + 300, text: `${who(e.seat)} 덩달아 ${got(e.steps[0].hearts, e.steps[0].treats)} 받았어요` });
  }
  if (view.season === 3 && view.day === view.days - 1 && before.day !== view.day && !view.over) out.push({ big: true, text: "마지막 하루!", sub: "모두 한 번씩만 더 하면 한 해가 끝나요" });
  return out;
}
