import { el, button } from "/static/ui.js";
import { fly, shake, pop, flip, burst, sfx, buzz, calm } from "/static/fx.js";
import { face, back, label } from "/static/games/_cards/cards.js";

export const width = 1000;
export const rules = `<p>가진 칩을 걸고 겨루는 게임이에요. <b>진짜 돈은 쓰지 않아요.</b> 모두 2,000칩으로 시작해 정한 판이 끝났을 때 칩이 가장 많은 사람이 이겨요.</p>
<ul>
  <li><b>텍사스 홀덤</b>: 내 카드 2장과 가운데 5장, 모두 7장 가운데 가장 좋은 5장으로 겨뤄요. 가운데 카드는 3장, 1장, 1장씩 깔리고 그때마다 칩을 걸어요.</li>
  <li>딜러(D) 다음 두 사람이 스몰, 빅 블라인드를 먼저 내요. 둘이면 딜러가 스몰이에요. 똑같은 족보면 나눠 가져요.</li>
  <li><b>세븐 포커</b>: 4장을 받아 1장은 버리고 1장은 보여 줘요. 그다음 3장은 펴서, 마지막 1장은 엎어서 받아요. 보이는 카드가 가장 좋은 사람(보스)부터 걸어요.</li>
  <li>세븐 포커의 <b>삥</b>은 기본 칩만큼, <b>따당</b>은 앞사람의 두 배, <b>쿼터와 하프</b>는 콜하고 판돈의 1/4과 절반을 더 거는 거예요. 한 바퀴에 네 번까지 올릴 수 있어요.</li>
  <li><b>체크</b>는 그냥 넘기기, <b>콜</b>은 앞사람만큼 내기, <b>다이</b>는 이번 판 포기예요. 모두 죽으면 패를 보여 주지 않고 이겨요.</li>
  <li>칩을 다 걸면 <b>올인</b>이에요. 낸 만큼만 따고, 나머지는 사이드 팟으로 따로 겨뤄요.</li>
  <li>5판마다 기본 판돈이 올라요. 칩이 떨어지면 구경해요.</li>
  <li>엎어 둔 내 카드는 누르면 펴지고, 위로 천천히 밀면 쪼아 볼 수 있어요.</li>
</ul>
<p><b>족보, 센 순서</b></p>
<ul>
  <li>로열 스트레이트 플러시: 같은 무늬 10 J Q K A</li><li>스트레이트 플러시: 같은 무늬로 이어진 5장</li>
  <li>포카드: 같은 숫자 4장</li><li>풀하우스: 트리플 + 페어</li><li>플러시: 같은 무늬 5장</li>
  <li>스트레이트: 이어진 5장. 세븐 포커에서는 마운틴(10~A) 다음이 백스트레이트(A 2 3 4 5)예요</li>
  <li>트리플: 같은 숫자 3장</li><li>투페어, 원페어</li><li>하이 카드: 가장 높은 숫자</li>
  <li>세븐 포커에서 끝까지 같으면 무늬로 가려요: 스페이드, 다이아몬드, 하트, 클로버</li>
</ul>`;

const WAIT = 8000;  // 결과를 보고 다음 판으로 저절로 넘어가는 시간
const MARK = { S: "♠", H: "♥", D: "♦", C: "♣" };
const COINS = [[500, "#5b3a8c"], [100, "#23262e"], [50, "#2b6a4b"], [20, "#254a86"], [10, "#b8303f"]];
const wide = matchMedia("(min-width: 900px)");
const num = (n) => n.toLocaleString("ko-KR");
function withSubject(name) {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  return name + (code >= 0 && code < 11172 && code % 28 ? "이" : "가");
}

// 금액을 칩 몇 개로 보여 준다
function chips(amount) {
  const list = [];
  for (const [worth, color] of COINS) while (amount >= worth && list.length < 9) { amount -= worth; list.push(color); }
  const box = el("span", "chips");
  for (let i = 0; i < list.length; i += 5) {
    const tower = el("span", "tower");
    list.slice(i, i + 5).forEach((color) => { const c = el("i"); c.style.setProperty("--chip", color); tower.append(c); });
    box.append(tower);
  }
  box.setAttribute("aria-hidden", "true");
  return box;
}

// 작은 화면에서도 읽히는 남의 카드
function small(card) {
  if (wide.matches) return el("span", "c", card ? face(card) : back());
  if (!card) return el("span", "c mini hid", back());
  const m = el("span", `c mini ${"HD".includes(card[0]) ? "red" : ""}`, el("b", "", card.slice(1)), el("i", "", MARK[card[0]] + "\uFE0E"));
  m.setAttribute("role", "img");
  m.setAttribute("aria-label", label(card));
  return m;
}

export function mount(root, api) {
  const info = el("p", "info"), rivals = el("div", "rivals"), middle = el("div", "middle"), mine = el("div", "mine");
  const felt = el("section", "felt", rivals, middle, mine), panel = el("section", "panel");
  const news = el("p", "news");
  news.setAttribute("aria-live", "polite");
  root.append(info, felt, news, panel);

  let game = null, room = null;
  let now = null;        // 지금 그려진 모습 (연출 중에는 game보다 늦다)
  let hand = 0, old = []; // 그려진 모습이 몇 번째 판인지, 지난 판의 내 카드
  let open = new Set();  // 내가 들춰 본 카드의 순번
  let choice = {};       // 세븐 포커에서 고르는 중인 {drop, open}
  let bet = 0, raising = false;  // 홀덤에서 걸려는 칩, 얼마를 걸지 고르는 중인지
  let busy = false, scene = 0, timer = 0;

  const me = () => room.seat;
  const nameOf = (i) => (i === me() ? "나" : room.players[i].name);
  const subject = (i) => (i === me() ? "내가" : withSubject(room.players[i].name));
  const seatBox = (i) => root.querySelector(`[data-seat="${i}"]`);
  const spot = (i) => seatBox(i)?.querySelector(".bet");
  const wait = (ms) => { const s = scene; return new Promise((go) => setTimeout(() => { if (s === scene) go(); }, ms)); };

  async function send(action) {
    if (busy) return;
    busy = true;
    panel.querySelectorAll("button, input").forEach((b) => (b.disabled = true));
    if (!(await api.act(action))) { busy = false; drawPanel(); }
  }

  /* 그리기 */
  const myCards = () => (hand === game.handNo ? game.mine : old);
  function winning(card) {
    const wins = game.wins;
    if (now !== game || game.phase !== "result" || !wins.length || !wins.at(-1).cards.length) return "";
    return card && wins.at(-1).cards.includes(card) ? " hot" : " dim";
  }
  function tags(i) {
    return [
      now.button === i && game.kind === "holdem" ? el("span", "dealer", "D") : null,
      now.boss === i && now.inn[i] && game.phase !== "result" ? el("span", "dealer boss", "보스") : null,
    ];
  }
  function betOf(i) {
    const b = el("div", "bet");
    if (now.bets[i]) b.append(chips(now.bets[i]), el("b", "", num(now.bets[i])));
    return b;
  }
  const saidOf = (i) => el("span", `said ${{ "다이": "die", "올인": "all" }[now.said[i]] ?? ""}`, now.said[i] ?? "");

  function drawRivals() {
    const n = room.players.length, from = me() ?? -1;
    const order = Array.from({ length: me() === null ? n : n - 1 }, (_, k) => (from + 1 + k) % n);
    rivals.className = `rivals n${order.length} ${game.kind}`;
    rivals.replaceChildren(...order.map((i) => {
      const p = room.players[i], out = now.gone.includes(i) && !now.hands[i].length;
      const cls = ["pod", now === game && game.turn === i && "turn", !now.inn[i] && "folded", out && "out"].filter(Boolean).join(" ");
      const cards = el("div", "strip", ...(now.inn[i] || game.shown.includes(i) ? now.hands[i] : []).map((c) => {
        const e = small(c);
        e.className += winning(c);
        return e;
      }));
      const box = el("div", cls, el("div", "who", ...tags(i), el("b", "", p.name)), cards,
        el("div", "foot", el("div", "money", el("b", "", out ? "구경 중" : num(now.stacks[i])), saidOf(i)), betOf(i)));
      box.dataset.seat = i;
      return box;
    }));
  }

  function drawMiddle() {
    const pot = el("div", "pot", now.pot ? chips(now.pot) : null, el("span", "", "판돈 ", el("b", "", num(now.pot))));
    middle.replaceChildren(pot);
    if (game.kind !== "holdem") return;
    middle.append(el("div", "board", ...Array.from({ length: 5 }, (_, k) => {
      const c = now.board[k];
      return el("span", `c slot${c ? winning(c) : ""}`, c ? face(c) : null);
    })));
  }

  // 엎어 둔 내 카드. 누르면 모두 펴지고, 위로 밀면 그 카드만 쪼아 본다.
  function covered(k, card) {
    const cover = el("span", "cover", back()), b = button("", "c closed", null);
    b.append(face(card), cover);
    b.setAttribute("aria-label", "엎어 둔 내 카드. 누르면 펴져요");
    let from = null, moved = 0;
    const slide = (y) => (cover.style.transform = y ? `translateY(${-y}px) rotate(${-y / 14}deg)` : "");
    b.onpointerdown = (e) => { from = e.clientY; moved = 0; b.setPointerCapture(e.pointerId); cover.style.transition = "none"; };
    b.onpointermove = (e) => {
      if (from === null) return;
      const next = Math.max(0, from - e.clientY);
      if (Math.floor(next / 12) !== Math.floor(moved / 12)) sfx("tick", Math.min(1, next / 110));
      slide(moved = next);
    };
    b.onpointerup = () => {
      if (from === null) return;
      from = null;
      cover.style.transition = "";
      if (moved < 6) return;  // 그냥 누른 것은 click에서
      if (moved > b.offsetHeight * 0.5) lift([k]);
      else slide(0);
    };
    b.onpointercancel = () => { from = null; cover.style.transition = ""; slide(0); };
    b.onclick = () => { if (moved < 6) lift(myCards().map((_, j) => j)); };
    b.oncontextmenu = (e) => e.preventDefault();
    return b;
  }
  function lift(list) {
    list.forEach((k) => open.add(k));
    sfx("flip");
    drawMine();
    list.forEach((k) => mine.querySelector(`[data-card="${k}"]`)?.classList.add("fresh"));
  }
  const canHide = (k) => (game.kind === "holdem" ? true : k === 6);
  const showing = (k) => !canHide(k) || open.has(k) || !!now.hands[me()][k];  // 모두에게 보여 준 카드

  function drawMine() {
    const i = me();
    if (i === null) { mine.replaceChildren(); mine.hidden = true; return; }
    const count = now.hands[i].length, cards = myCards().slice(0, count), out = now.gone.includes(i) && !count;
    const choosing = now === game && game.phase === "choice" && !game.picked.includes(i) && !out && count;
    const row = el("div", `hand ${game.kind} ${choosing ? "choosing" : ""}`);
    cards.forEach((c, k) => {
      let e;
      if (choosing) {
        const word = choice.drop === k ? "버리기" : choice.open === k ? "보여 주기" : "";
        e = button("", `c ${choice.drop === k ? "drop" : choice.open === k ? "show" : ""}`, () => choose(k));
        e.append(face(c), word ? el("em", "", word) : "");
        e.setAttribute("aria-label", `${label(c)} ${word}`);
      } else if (!showing(k)) e = covered(k, c);
      else {
        e = canHide(k) && now.inn[i] && game.phase !== "result" ? button("", "c", () => { open = new Set([...open].filter((x) => !canHide(x))); sfx("card"); drawMine(); }) : el("span", "c");
        e.append(face(c));
        if (e.tagName === "BUTTON") e.setAttribute("aria-label", `${label(c)}. 누르면 엎어요`);
        if (game.kind === "seven" && k >= 2 && k < 6) e.classList.add("public");
      }
      e.className += winning(c);
      e.dataset.card = k;
      row.append(e);
    });
    const ready = now === game && game.mineName && cards.every((_, k) => showing(k));
    const cls = ["mine", now === game && game.turn === i && "turn", !now.inn[i] && "folded"].filter(Boolean).join(" ");
    mine.className = cls;
    mine.hidden = false;
    mine.dataset.seat = i;
    mine.replaceChildren(betOf(i), row, el("div", "money",
      ...tags(i), el("span", "", "내 칩 ", el("b", "", num(now.stacks[i]))),
      ready ? el("span", "best", game.mineName) : null, saidOf(i)));
  }

  function draw() { drawRivals(); drawMiddle(); drawMine(); }

  function drawInfo() {
    const s = game.small, length = game.length ? `${game.handNo}/${game.length}판` : `${game.handNo}번째 판`;
    info.replaceChildren(el("b", "", game.kind === "holdem" ? "텍사스 홀덤" : "세븐 포커"), el("span", "", length),
      el("span", "", game.kind === "holdem" ? `블라인드 ${s}/${s * 2}` : `기본 ${s}칩`));
  }

  function drawNews() {
    const { phase, turn, wins } = game;
    let text = "";
    if (game.over) text = "";
    else if (phase === "result") {
      const w = wins.at(-1), who = w.gains.map(([i]) => nameOf(i)).join(", ");
      text = `${who}: ${num(w.amount)}칩을 땄어요${w.name ? `, ${w.name}` : ". 모두 죽었어요"}`;
    } else if (phase === "choice") {
      const left = room.players.map((_, i) => i).filter((i) => game.inn[i] && !game.picked.includes(i));
      text = left.includes(me()) ? "버릴 카드를 누르고, 보여 줄 카드를 누르세요." : `${left.map(nameOf).join(", ")} 고르는 중`;
    } else if (turn === me()) text = game.moves.call ? `내 차례예요. ${num(game.moves.call)}칩을 더 내면 콜이에요.` : "내 차례예요.";
    else if (turn !== null) text = `${subject(turn)} 생각하고 있어요.`;
    news.textContent = text;
  }

  /* 조작 */
  function choose(k) {
    if (choice.drop === k) delete choice.drop;
    else if (choice.open === k) delete choice.open;
    else if (choice.drop === undefined) choice.drop = k;
    else choice.open = k;
    sfx("pick");
    drawMine();
    drawPanel();
    mine.querySelector(`[data-card="${k}"]`)?.focus({ preventScroll: true });
  }

  function drawPanel() {
    panel.replaceChildren();
    if (game.over) { drawPlaces(); return; }
    const i = me();
    if (i === null) return;
    if (game.gone.includes(i) && game.phase !== "choice") {
      const people = room.players.some((p, j) => !game.gone.includes(j) && p.bot === null);
      panel.append(el("p", "soft", "칩이 다 떨어졌어요. 남은 판을 구경하세요."));
      if (!people && !game.stopping) panel.append(button("여기서 끝내고 결과 보기", "plain", () => send({ type: "stop" })));
      return;
    }
    if (game.phase === "choice" && !game.picked.includes(i)) {
      const go = button("이렇게 할게요", "primary go", () => send({ type: "pick", ...choice }));
      go.disabled = choice.drop === undefined || choice.open === undefined;
      panel.append(go);
    } else if (game.phase === "result") drawNext(i);
    else if (game.turn === i) (game.kind === "holdem" ? drawBets : drawCalls)();
  }

  function drawNext(i) {
    if (game.ready.includes(i)) { panel.append(el("p", "soft", "다른 사람을 기다리고 있어요.")); return; }
    const row = el("div", "moves"), go = button("다음 판", "primary go timed", () => send({ type: "ready" }));
    if (game.mine.length && !game.shown.includes(i)) row.append(button("내 패 보여 주기", "plain", () => send({ type: "show" })));
    row.append(go);
    panel.append(row);
    go.style.setProperty("--wait", `${WAIT}ms`);
    clearTimeout(timer);
    timer = setTimeout(() => send({ type: "ready" }), WAIT);
  }

  const common = (m, ...more) => [
    m.check ? null : button("다이", "plain die", () => send({ type: "fold" })),
    button(m.check ? "체크" : `콜 ${num(m.call)}${m.call >= game.stacks[me()] ? " 올인" : ""}`, "primary calm", () => send({ type: m.check ? "check" : "call" })),
    ...more,
  ].filter(Boolean);

  // 세븐 포커: 부르는 이름으로 건다
  function drawCalls() {
    const m = game.moves, top = game.stacks[me()] + game.bets[me()];
    panel.append(el("div", "moves", ...common(m)));
    if (m.named.length) {
      panel.append(el("div", "moves", ...m.named.map(({ name, to }) => {
        const all = to === top;
        const b = button("", `primary ${all ? "allin" : ""}`, () => send({ type: "raise", to, power: all ? 2 : name === "하프" ? 1 : 0 }));
        b.append(el("span", "", all ? "올인" : name), el("small", "", `${num(to - game.bets[me()])}칩`));
        return b;
      })));
    }
  }

  // 홀덤: 막대로 칩을 쌓고, 흔들리는 세기 막대에 맞춰 던진다
  function drawBets() {
    const m = game.moves, all = m.max;
    if (!raising || m.min === null) {
      panel.append(el("div", "moves", ...common(m, m.min === null ? null
        : button(m.min === all ? "올인" : m.check && !Math.max(...game.bets) ? "벳" : "레이즈", "primary", () => { raising = true; sfx("coin"); drawPanel(); panel.scrollIntoView({ block: "end", behavior: calm() ? "auto" : "smooth" }); }))));
      return;
    }
    const high = Math.max(...game.bets), afterCall = game.total + m.call;
    const fit = (x) => Math.max(m.min, Math.min(all, Math.round(x / 10) * 10));
    bet = fit(bet || m.min);
    const pile = el("span", "pile"), input = el("input"), slot = el("div", "throw");
    input.type = "range"; input.min = m.min; input.max = all; input.step = 10; input.value = bet;
    input.setAttribute("aria-label", "걸 칩");
    const set = (x, sound = true) => {
      bet = fit(x);
      input.value = bet;
      input.style.setProperty("--at", `${all === m.min ? 100 : ((bet - m.min) / (all - m.min)) * 100}%`);
      pile.replaceChildren(chips(bet - game.bets[me()]));
      if (sound) sfx("tick", all === m.min ? 1 : (bet - m.min) / (all - m.min));
      const kind = bet === all ? "all" : "some";
      if (slot.dataset.kind !== kind) { slot.dataset.kind = kind; slot.replaceChildren(kind === "all" ? pusher() : thrower()); }
      const text = slot.querySelector(".what");
      if (kind === "some") text.textContent = `${high ? "레이즈" : "벳"} ${num(bet)}`;
    };
    input.oninput = () => set(+input.value);
    const quick = [["최소", m.min], ["½ 판돈", high + afterCall / 2], ["판돈만큼", high + afterCall], ["올인", all]];
    panel.append(el("div", "quick", ...quick.map(([t, x]) => button(t, "plain small", () => set(x)))),
      el("div", "slider", pile, input),
      el("div", "moves raise", button("취소", "plain", () => { raising = false; sfx("tap"); drawPanel(); }), slot));
    if (m.min === all) panel.querySelector(".quick").remove();
    set(bet, false);
  }
  function thrower() {
    const gauge = el("span", "gauge", el("i")), b = button("", "primary go", () => {
      const bar = gauge.getBoundingClientRect(), pin = gauge.firstChild.getBoundingClientRect();
      const t = (pin.left + pin.width / 2 - bar.left) / bar.width;
      send({ type: "raise", to: bet, power: Math.max(0, Math.min(2, Math.floor(t * 3))) });
    });
    b.append(el("span", "what"), gauge);
    return b;
  }
  // 올인은 잘못 누르지 않게 칩을 끝까지 밀어 넣는다
  function pusher() {
    const knob = button("", "knob", null), track = el("div", "push", el("span", "", "밀어서 올인 →"), knob);
    knob.append(chips(1000));
    knob.setAttribute("aria-label", "올인. 오른쪽으로 끝까지 밀거나 엔터를 누르세요");
    const go = () => send({ type: "raise", to: bet, power: 2 });
    let from = null, far = 0;
    const room = () => track.clientWidth - knob.offsetWidth - 8;
    const move = (x) => { knob.style.transform = x ? `translateX(${x}px)` : ""; track.style.setProperty("--push", `${(x / room()) * 100}%`); };
    knob.onpointerdown = (e) => { from = e.clientX; far = 0; knob.setPointerCapture(e.pointerId); knob.style.transition = "none"; };
    knob.onpointermove = (e) => {
      if (from === null || busy) return;
      const next = Math.max(0, Math.min(room(), e.clientX - from));
      if (Math.floor(next / 16) !== Math.floor(far / 16)) sfx("tick", next / room());
      move(far = next);
    };
    knob.onpointerup = knob.onpointercancel = () => {
      if (from === null) return;
      from = null;
      knob.style.transition = "";
      if (far > room() * 0.9) go();
      else move(0);
    };
    knob.onkeydown = (e) => { if (e.key === "Enter") go(); };
    return track;
  }

  function drawPlaces() {
    const list = el("ol", "places", ...game.places.map((i, k) => el("li", room.winners.includes(i) ? "first" : "",
      el("span", "", `${room.winners.includes(i) ? 1 : k + 1}등`), el("b", "", room.players[i].name), chips(game.stacks[i]), el("em", "", `${num(game.stacks[i])}칩`))));
    panel.append(list);
  }

  /* 연출: 서버가 적어 준 일을 차례로 보여 준다 */
  const centre = () => { const r = middle.getBoundingClientRect(); return { left: r.left + r.width / 2 - 20, top: r.top, width: 40, height: 56 }; };
  const go = (node, from, to, options) => fly(node, from, to, { scope: root, ...options });
  const strip = (i) => [...(seatBox(i)?.querySelectorAll(i === me() ? ".hand .c" : ".strip .c") ?? [])];

  function deal(cards, each, drop = 90) {
    cards.forEach((c, k) => go(el("span", "c", back()), centre(), c, { ms: 300, delay: k * each, arc: 20, spin: 180, hide: c }));
    cards.forEach((_, k) => setTimeout(() => sfx("card"), k * each + 180));
  }

  const PLAY = {
    hand(e) {
      const live = room.players.map((_, i) => i).filter((i) => e.now.inn[i]), all = [];
      for (let k = 0; k < (game.kind === "seven" ? 4 : 2); k++) for (const i of live) if (strip(i)[k]) all.push(strip(i)[k]);
      deal(all, Math.min(90, 900 / all.length));
      (e.blinds ?? live).forEach((i) => { sfx("coin"); if (spot(i)) pop(spot(i)); });
    },
    async act(e) {
      const i = e.seat, box = seatBox(i);
      pop(box.querySelector(".said"), 1.35);
      if (e.what === "check") { sfx("tap"); setTimeout(() => sfx("tap"), 130); return; }
      if (e.what === "fold") {
        sfx("whoosh");
        const from = box.querySelector(i === me() ? ".hand" : ".strip").getBoundingClientRect();
        go(el("span", "c", back()), { left: from.left + from.width / 2 - 20, top: from.top, width: 40, height: 56 }, centre(), { ms: 380, arc: 30, spin: 260 });
        return;
      }
      const power = e.power ?? (e.what === "allin" ? 2 : 0), to = spot(i).querySelector(".chips") ?? spot(i);
      const pile = chips(e.paid), from = box.querySelector(".money b");
      if (e.what === "allin") { sfx("drum", 0.35); flash(`${nameOf(i)} 올인!`, "all"); }
      const r = from.getBoundingClientRect();
      await go(pile, { left: r.left, top: r.top, width: 34, height: 30 }, to, { ms: [420, 340, 280][power], arc: [16, 50, 90][power], spin: [0, 40, 200][power], hide: to });
      sfx("coin");
      sfx(power === 2 ? "slam" : "place", [0.1, 0.5, 1][power]);
      if (power === 2) { shake(felt, 0.6); buzz(40); burst(to, { colors: ["#f0b84a", "#b8303f", "#254a86"], count: 12 }); }
    },
    collect(e, before) {
      const pot = middle.querySelector(".pot");
      before.forEach(([rect, amount]) => go(chips(amount), rect, pot, { ms: 360, arc: 12 }));
      sfx("coin");
      setTimeout(() => pop(pot, 1.15), 350);
    },
    async board(e, _, had) {
      const slots = [...middle.querySelectorAll(".slot")].slice(had, now.board.length);
      const slow = e.ms > 1000;
      const faces = slots.map((s) => s.firstChild);
      slots.forEach((s, k) => { s.replaceChildren(back()); go(el("span", "c", back()), { ...centre(), top: -80 }, s, { ms: 240, delay: k * 70, arc: 0, hide: s }); });
      sfx("card");
      await wait(calm() ? 0 : 320);
      if (slow) {  // 올인한 뒤에는 뜸을 들인다
        sfx("drum", (e.ms - 800) / 1400);
        slots.forEach((s) => s.classList.add("tense"));
        await wait(e.ms - 800);
      }
      slots.forEach((s, k) => setTimeout(() => {
        s.classList.remove("tense");
        flip(s, () => { s.replaceChildren(faces[k]); }, 240);
        sfx("flip");
      }, k * 90));
      if (slow) { shake(middle, 0.25); buzz(20); }
    },
    card() {
      const all = room.players.map((_, i) => i).filter((i) => now.inn[i]).map((i) => strip(i).at(-1)).filter(Boolean);
      deal(all, Math.min(100, 500 / all.length));
      setTimeout(() => now.boss !== null && seatBox(now.boss)?.querySelector(".boss") && pop(seatBox(now.boss).querySelector(".boss"), 1.5), 750);
    },
    open() {
      sfx("flip");
      room.players.forEach((_, i) => { const c = strip(i).at(-1); if (c && now.inn[i]) flip(c, () => {}, 400); });
    },
    pick() { sfx("card"); },
    show(e) {
      const each = e.seats.length > 1 && e.ms > 1100 ? e.ms / e.seats.length : 0;
      e.seats.forEach((i, k) => setTimeout(() => {
        if (!seatBox(i)) return;
        strip(i).forEach((c) => flip(c, () => {}, 320));
        sfx("flip");
      }, k * each));
      if (e.alone) pop(seatBox(e.seats[0]), 1.06);
    },
    win(e) {
      const { gains, name, pot, pots } = e.win, w = gains.map(([i]) => nameOf(i)).join(", ");
      const from = middle.querySelector(".pot");
      for (const [i, gain] of gains) {
        const to = seatBox(i)?.querySelector(".money b");
        if (!to) continue;
        for (let k = 0; k < 4; k++) go(chips(Math.max(10, gain / 4)), from, to, { ms: 480, delay: k * 90, arc: 40 });
        setTimeout(() => { pop(to, 1.5); sfx("coin"); if (pot === 0) burst(to, { count: 16 }); }, 560);
      }
      sfx("good");
      const title = pots > 1 ? (pot ? `사이드 팟 ${num(e.win.amount)}` : `메인 팟 ${num(e.win.amount)}`) : `${num(e.win.amount)}칩`;
      flash(name ? `${w}: ${name}` : `${w}!`, "won", title);
      if (gains.some(([i]) => i === me())) buzz([30, 40, 60]);
    },
  };
  function flash(text, cls, note = "") {
    root.querySelector(".flash")?.remove();
    const f = el("div", `flash ${cls}`, el("b", "", text), note ? el("span", "", note) : null);
    middle.append(f);
    setTimeout(() => f.remove(), cls === "all" ? 950 : 1900);
  }

  async function play(events) {
    for (const e of events) {
      const piles = e.type === "collect" && now ? now.bets.map((b, i) => b && spot(i)?.querySelector(".chips") && [spot(i).querySelector(".chips").getBoundingClientRect(), b]).filter(Boolean) : [];
      const had = e.hand === hand ? now.board.length : 0;
      if (e.hand !== hand) { hand = e.hand; open = new Set(); choice = {}; bet = 0; }
      now = e.now;
      draw();
      PLAY[e.type]?.(e, piles, had);
      await wait(e.ms);
    }
  }

  return {
    update(view, nextRoom) {
      const before = game;
      // 꺼 둔 사이 많이 지나갔으면 마지막 모습만 그린다
      const fresh = before ? view.events.filter((e) => e.no > before.serial) : [];
      const played = before && view.serial - before.serial === fresh.length ? fresh : [];
      if (before && before.handNo !== view.handNo) old = before.mine;
      if (before?.serial !== view.serial) { bet = 0; raising = false; }
      game = view;
      room = nextRoom;
      busy = false;
      scene++;
      clearTimeout(timer);
      drawInfo();
      const settle = () => {
        if (hand !== view.handNo) { hand = view.handNo; open = new Set(); choice = {}; }
        now = view;
        draw();
        drawNews();
        drawPanel();
        const turn = (g) => g && (g.turn === me() || (g.phase === "choice" && g.inn[me()] && !g.picked.includes(me())));
        if (before && me() !== null && turn(view) && (!turn(before) || played.length)) { sfx("turn"); buzz(20); }
      };
      if (!played.length) { settle(); return 0; }
      panel.replaceChildren();
      news.textContent = "";
      play(played).then(settle);
      return played.reduce((sum, e) => sum + e.ms, 0) + 30;
    },
    destroy() { scene++; clearTimeout(timer); },
  };
}
