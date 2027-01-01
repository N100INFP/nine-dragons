import { el, button } from "/static/ui.js";
import { fly, shake, pop, burst, sfx, buzz, calm } from "/static/fx.js";
import { ready, face, kindOf, monthOf, junkOf, nameOf } from "/static/games/_hwatu/cards.js";
import { withSubject, signed, shout, autoNext } from "/static/games/_hwatu/play.js";

export const width = 1000;
export const rules = `<ul>
  <li>차례가 되면 손에서 한 장을 내고, 더미에서 한 장을 뒤집어요. <b>같은 달</b>끼리 짝이 맞으면 가져와요.</li>
  <li><b>점수</b>: 광 3장 3점(비광이 끼면 2점), 4장 4점, 5장 15점. 고도리 5점. 홍단, 청단, 초단 3점씩. 열끗과 띠는 5장에 1점, 피는 10장에 1점이고 한 장 늘 때마다 1점씩 늘어요. 국화 술잔은 열끗과 쌍피 가운데 유리한 쪽으로 세요.</li>
  <li><b>셋이 하면 3점, 둘이 하면(맞고) 7점</b>부터 고나 스톱을 골라요. 고를 하면 점수가 더 나야 다시 고를 수 있어요.</li>
  <li><b>고</b>: 한 번에 1점씩 더하고, 3고부터는 2배, 4고는 4배로 커져요.</li>
  <li><b>쪽, 따닥, 싹쓸이, 폭탄, 뻑 먹기</b>를 하면 모두에게서 피를 한 장씩 받아요. 내가 싼 뻑을 내가 먹으면 두 장씩이에요. 마지막 패에서 난 쪽, 따닥, 싹쓸이는 피를 받지 않아요.</li>
  <li><b>흔들기, 폭탄</b>: 같은 달 세 장을 보여 주고 내거나 한꺼번에 내면 이겼을 때 2배예요. 폭탄 뒤에는 패를 내지 않고 뒤집기만 하는 차례를 두 번 쓸 수 있어요.</li>
  <li><b>뻑</b>: 낸 패, 바닥 패, 뒤집은 패가 모두 같은 달이면 묶여서 남아요. 첫 차례에 싸면 칩 3개씩 받고, 한 판에 세 번 싸면 바로 이겨 5개씩 받아요. 처음부터 같은 달 네 장을 쥐면(총통) 바로 이겨 5개씩 받아요.</li>
  <li><b>박은 2배</b>: 피로 점수가 났는데 상대 피가 5장 이하(맞고는 7장 이하)면 피박, 광으로 났는데 상대 광이 없으면 광박. 열끗 7장이면 멍따로 2배.</li>
  <li><b>고박</b>: 고를 부르고 다른 사람이 이기면 셋일 때는 남의 몫까지 혼자 내고, 둘일 때는 2배를 내요.</li>
  <li>아무도 못 나면 나가리로, 다음 판이 2배예요. 이긴 사람이 다음 판의 선이에요.</li>
  <li>넷이면 한 명은 쉬어요. 앞의 두 사람이 모두 치면 마지막 사람이 쉬면서 쥔 광 한 장에 한 사람당 칩 1개를 받아요.</li>
  <li>내 패를 한 번 누르면 고르고, 다시 누르면 내요. <b>꾹 눌렀다 떼면</b> 세게 내리쳐요. 칩은 이 게임 안에서만 쓰는 점수예요.</li>
</ul>`;

const TIME = { deal: 1600, play: 600, flip: 600, call: 600, gain: 400, steal: 300, ppeok: 800, shake: 1300, go: 1000, stop: 1000, bonus: 500, join: 200, rest: 900 };
const CELLS = [6, 8, 2, 12, 1, 3, 11, 13, 5, 9, 0, 4];  // 바닥 자리 번호 -> 5칸씩 세 줄에서의 위치. 가운데는 더미
const GROUPS = [["g", "광"], ["y", "열"], ["t", "띠"], ["p", "피"]];
const WHY = { chongtong: "총통! 같은 달 네 장", ppeok: "한 판에 세 번 쌌어요" };

export function mount(root, api) {
  ready();
  const foes = el("section", "foes"), floor = el("section", "floor"), me = el("section", "me"), bar = el("section", "bar"), hand = el("section", "hand");
  floor.setAttribute("aria-label", "바닥");
  hand.setAttribute("aria-label", "내 패");
  bar.setAttribute("aria-live", "polite");
  root.append(foes, floor, me, bar, hand);

  let game = null, room = null;
  let show = null;      // 지금 화면에 그려진 바닥과 먹은 패. 연출 동안 한 걸음씩 game을 따라간다
  let pick = null;      // 고른 손패
  let busy = false, playing = false, scene = 0, next = null, pressed = 0;

  const subject = (i) => (i === room.seat ? "내가" : withSubject(room.players[i].name));
  const mine = () => room.seat !== null && game.turn === room.seat && !playing;
  const piles = (m) => show.table.filter((c) => monthOf(c) === m);
  const boxOf = (i) => root.querySelector(`[data-seat="${i}"]`);

  async function send(action) {
    if (busy) return false;
    busy = true;
    const ok = await api.act(action);
    if (!ok) { busy = false; drawHand(); drawBar(); }
    return ok;
  }

  /* 그리기 */
  function strip(seat) {
    const cards = show.took[seat];
    return el("div", "took", ...GROUPS.map(([k, label]) => {
      const list = cards.filter((c) => kindOf(c) === k).sort((a, b) => a - b), n = k === "p" ? list.reduce((s, c) => s + junkOf(c), 0) : list.length;
      const box = el("div", "group", el("small", "", label, n ? el("b", "", n) : null), el("div", "minis", ...list.map((c) => el("span", "", face(c)))));
      if (list.length) { box.classList.add("some"); box.style.flexGrow = list.length; }
      return box;
    }));
  }
  function seatBox(i) {
    const p = room.players[i], rest = game.resting.includes(i), tags = [];
    if (game.dealer === i) tags.push(el("i", "", "선"));
    if (game.goes[i]) tags.push(el("i", "hot", `${game.goes[i]}고`));
    for (const m of game.shakes[i]) tags.push(el("i", "hot", `${m}월 흔듦`));
    if (game.bombs[i]) tags.push(el("i", "hot", "폭탄"));
    if (game.ppeoks[i]) tags.push(el("i", "", `뻑 ${game.ppeoks[i]}`));
    const chips = el("span", "chips", `칩 ${signed(game.chips[i])}`);
    const box = el("div", `seat ${game.turn === i ? "turn" : ""} ${rest ? "rest" : ""}`,
      el("div", "who", el("b", "name", i === room.seat ? `${p.name} (나)` : p.name), p.bot ? el("small", "", `${p.bot}단계`) : null, ...tags,
        el("span", "gap"), rest ? el("small", "", "쉬는 중") : i === room.seat ? null : el("small", "", `패 ${game.left[i]}`), rest ? null : el("b", "score", `${game.scores[i]}점`), chips),
      rest ? null : strip(i));
    if (i === room.seat && game.parts[i].length) box.append(el("small", "parts", game.parts[i].map(([n, x]) => `${n} ${x}점`).join(" · ")));
    box.dataset.seat = i;
    return box;
  }
  function drawSeats() {
    const n = room.players.length, first = room.seat ?? 0;
    const order = Array.from({ length: n }, (_, k) => (first + k) % n).filter((i) => i !== room.seat);
    foes.replaceChildren(...order.map(seatBox));
    me.replaceChildren(room.seat === null ? "" : seatBox(room.seat));
  }

  function drawFloor() {
    const result = game.phase === "result" && !playing;
    floor.classList.toggle("done", result);
    if (result) { floor.replaceChildren(resultPanel()); return; }
    const cells = Array.from({ length: 15 }, () => el("div", "cell"));
    cells[7].classList.add("deck");
    const lifted = show.drawn;
    cells[7].append(show.stock || lifted !== null ? face(null) : "", el("small", "", `${show.stock}장`));
    if (lifted !== null) cells[7].append(face(lifted, "drawn"));
    const want = mine() && game.phase === "play" && pick !== null ? monthOf(pick) : 0;
    for (const [m, spot] of Object.entries(show.spots)) {
      const cell = cells[CELLS[spot]], cards = piles(+m), stack = game.stacks[m] !== undefined && cards.length === 3;
      const tied = stack ? game.extras[m] ?? [] : [];
      cell.classList.add(`n${Math.min(4, cards.length + tied.length)}`);
      if (stack) cell.classList.add("stack");
      if (want === +m) cell.classList.add("match");
      const open = mine() && (game.phase === "choose" ? game.choices.includes.bind(game.choices) : want === +m && unlike(cards) ? () => true : () => false);
      for (const c of [...cards, ...tied]) {
        let node = face(c);
        if (open && open(c)) {
          const b = button("", "choice", () => choose(c));
          b.setAttribute("aria-label", `${nameOf(c)} 먹기`);
          b.append(node);
          node = b;
        }
        cell.append(node);
      }
    }
    floor.replaceChildren(...cells);
  }
  const unlike = (cards) => cards.length === 2 && !(kindOf(cards[0]) === "p" && kindOf(cards[1]) === "p" && junkOf(cards[0]) === junkOf(cards[1]));
  function choose(c) {
    if (game.phase === "choose") send({ type: "take", card: c });
    else throwCard(pick, 1, { take: c });
  }

  const same = (c) => game.hand.filter((x) => monthOf(x) === monthOf(c) && x < 48);
  const canBomb = (c) => c < 48 && same(c).length === 3 && piles(monthOf(c)).length === 1;
  const canShake = (c) => c < 48 && same(c).length === 3 && !game.shakes[room.seat].includes(monthOf(c));

  function throwCard(card, force, more = {}) {
    if (!mine() || busy) return;
    if (unlike(piles(monthOf(card))) && card < 48 && more.take === undefined) { api.toast("바닥에서 먹을 패를 골라 주세요."); return; }
    send({ type: "play", card, force, ...more });
  }

  function drawHand() {
    if (room.seat === null || !game.hand.length || (game.phase === "result" && !playing)) { hand.replaceChildren(); return; }
    const active = mine() && game.phase === "play" && !busy;
    hand.classList.toggle("wide", game.hand.length > 7);
    hand.replaceChildren(...game.hand.map((c) => {
      const b = button("", `mine ${pick === c ? "picked" : ""} ${active && c < 48 && piles(monthOf(c)).length ? "fits" : ""}`, () => {
        const held = pressed ? performance.now() - pressed : 0;
        pressed = 0;
        b.classList.remove("charge");
        if (!active) { if (!playing && !game.over) api.toast(game.phase === "play" ? "아직 내 차례가 아니에요." : "지금은 패를 낼 수 없어요."); return; }
        if (pick === c) { throwCard(c, held > 350 ? 2 : 1); return; }
        pick = c;
        sfx("pick");
        drawFloor(); drawHand(); drawBar();
        hand.querySelector(`[data-own="${c}"]`)?.focus({ preventScroll: true });
      });
      b.append(face(c));
      b.dataset.own = c;
      b.setAttribute("aria-label", nameOf(c));
      b.setAttribute("aria-pressed", pick === c);
      b.onpointerdown = () => { if (active && pick === c) { pressed = performance.now(); b.classList.add("charge"); } };
      b.onpointerleave = b.onpointercancel = () => { pressed = 0; b.classList.remove("charge"); };
      b.oncontextmenu = (e) => e.preventDefault();
      return b;
    }));
  }

  function drawBar() {
    bar.className = "bar";
    const { phase, turn } = game, my = mine();
    if (playing) { bar.replaceChildren(el("p", "", " ")); return; }
    if (phase === "result") { bar.replaceChildren(); return; }
    if (phase === "go" && my) {
      const get = game.offer.pays.reduce((s, p) => s + p.chips, 0), count = game.goes[room.seat] + 1;
      bar.classList.add("decide");
      bar.replaceChildren(el("p", "", `${game.scores[room.seat]}점이 났어요. 지금 스톱하면 칩 ${get}개를 받아요.`),
        el("div", "row", button(`${count}고!`, "primary go", () => send({ type: "go", go: true })), button("스톱", "primary stop", () => send({ type: "go", go: false }))));
      return;
    }
    if (phase === "join" && my) {
      bar.replaceChildren(el("p", "", "이번 판, 칠까요?"), el("div", "row", button("칠게요", "primary", () => send({ type: "join", in: true })), button("쉴게요", "plain", () => send({ type: "join", in: false }))));
      return;
    }
    if (!my) {
      const what = { go: "고를 할지 고민하고 있어요.", join: "칠지 쉴지 고르고 있어요.", choose: "먹을 패를 고르고 있어요." }[phase] ?? "패를 고르고 있어요.";
      bar.replaceChildren(el("p", "soft", `${subject(turn)} ${what}`));
      return;
    }
    if (phase === "choose") { bar.replaceChildren(el("p", "", `${nameOf(game.drawn)}와 짝지을 패를 바닥에서 골라 주세요.`)); return; }
    const row = el("div", "row");
    let text = "내 차례예요. 낼 패를 골라 주세요.";
    if (pick !== null) {
      const there = pick < 48 ? piles(monthOf(pick)) : [];
      text = pick >= 48 ? "한 번 더 누르면 가져오고 새 패를 받아요." : unlike(there) ? "바닥에서 먹을 패를 눌러 주세요." : "한 번 더 누르면 내요. 꾹 눌렀다 떼면 세게!";
      const take = unlike(there) ? null : undefined;
      if (canBomb(pick)) row.append(button("폭탄! 세 장 한꺼번에", "primary stop", () => send({ type: "play", card: pick, bomb: true })));
      if (canShake(pick) && take === undefined) row.append(button("흔들고 내기 (2배)", "primary", () => throwCard(pick, 2, { shake: true })));
    }
    if (game.blanks[room.seat]) row.append(button(`뒤집기만 하기 (${game.blanks[room.seat]}번)`, "plain", () => send({ type: "blank" })));
    bar.replaceChildren(el("p", "", text), row.children.length ? row : "");
  }

  function resultPanel() {
    const r = game.result, box = el("div", "result");
    if (r.winner === null) box.append(el("h2", "", "나가리"), el("p", "", game.over ? "아무도 나지 못했어요." : `아무도 나지 못했어요. 다음 판은 ${game.carry}배예요.`));
    else {
      box.append(el("h2", "", `${subject(r.winner)} 이겼어요`));
      const lines = r.reason === "stop" ? r.parts.map(([n, x]) => [n, `${x}점`]) : [[WHY[r.reason], `칩 ${r.base}개씩`]];
      if (r.goes) lines.push([`${r.goes}고`, `+${r.goes}점`]);
      for (const [n, x] of r.times) lines.push([n, `×${x}`]);
      box.append(el("ul", "sheet", ...lines.map(([a, b]) => el("li", "", el("span", "", a), el("b", "", b)))));
      if (r.cards?.length) box.append(el("div", "row cards", ...r.cards.map((c) => face(c))));
      box.append(el("ul", "sheet pays", ...r.pays.map((p) => el("li", "", el("span", "", room.players[p.seat].name, ...p.baks.map((b) => el("i", "hot", b)),
        p.by !== p.seat ? el("small", "", ` ${withSubject(room.players[p.by].name)} 대신 냄(고박)`) : null), el("b", "", `칩 ${p.chips}개`)))));
    }
    const rank = room.players.map((p, i) => [p.name, game.chips[i]]).sort((a, b) => b[1] - a[1]);
    box.append(el("p", "total", el("span", "soft", game.over ? "마지막 칩  " : `${game.round}/${game.rounds}판  `), rank.map(([n, c]) => `${n} ${signed(c)}`).join("  ")));
    next?.stop();
    next = null;
    if (!game.over && room.seat !== null) {
      if (game.ready.includes(room.seat)) {
        const rest = room.players.filter((p, i) => !game.ready.includes(i)).map((p) => p.name);
        box.append(el("p", "soft", `${rest.join(", ")}님을 기다리고 있어요.`));
      } else {
        next = autoNext(25, () => send({ type: "next" }));
        box.append(next.node);
      }
    }
    return box;
  }

  function drawAll() {
    drawSeats(); drawFloor(); drawHand(); drawBar();
  }

  /* 연출: 서버가 보낸 log를 한 걸음씩 따라가며 show를 고친다 */
  const wait = (ms) => {
    const now = scene;
    return new Promise((go) => setTimeout(() => { if (now === scene) go(); }, ms));
  };
  const rect = (node) => node?.getBoundingClientRect();
  const onFloor = (c) => floor.querySelector(`[data-card="${c}"]`);
  const inStrip = (seat, c) => boxOf(seat)?.querySelector(`.took [data-card="${c}"]`);
  const send2 = (c, from, to, more) => to && from && fly(face(c), from, to, { hide: to, scope: root, ...more });
  function lay(c, final) {
    const m = monthOf(c);
    if (show.spots[m] === undefined) {
      const used = new Set(Object.values(show.spots));
      let free = 0;
      while (used.has(free)) free++;
      show.spots[m] = final[m] !== undefined && !used.has(final[m]) ? final[m] : free;
    }
    show.table.push(c);
  }
  function lift(c) {
    show.table = show.table.filter((x) => x !== c);
    if (!piles(monthOf(c)).length) delete show.spots[monthOf(c)];
  }

  async function step(s, before) {
    const t = TIME[s.k] ?? 400, me = s.seat === room.seat;
    if (s.k === "play") {
      const from = s.cards.map((c) => rect(me ? hand.querySelector(`[data-own="${c}"]`) : boxOf(s.seat)?.querySelector(".who")));
      for (const c of s.cards) lay(c, game.spots);
      if (me) hand.querySelectorAll(".mine").forEach((b) => { if (s.cards.includes(+b.dataset.own)) b.style.visibility = "hidden"; });
      drawFloor();
      sfx(s.force ? "whoosh" : "card");
      const ms = [460, 360, 260][s.force];
      s.cards.forEach((c, i) => send2(c, from[i], onFloor(c), { ms, arc: [20, 50, 90][s.force], spin: [0, 0, 360][s.force] }));
      await wait(ms);
      sfx(s.force === 2 ? "slam" : "place", .9);
      if (s.force === 2) { buzz(40); shake(floor, s.cards.length > 1 ? 1 : .5); burst(onFloor(s.cards[0]) ?? floor, { colors: ["#f0b429", "#d2322d"], count: 10 }); }
      await wait(t - ms);
    } else if (s.k === "flip") {
      const deck = rect(floor.querySelector(".deck .hw"));
      show.stock--;
      show.drawn = s.card;
      drawFloor();
      const top = floor.querySelector(".drawn");
      if (!calm()) top?.animate([{ transform: "perspective(500px) rotateY(90deg) scale(1.1)" }, { transform: "perspective(500px) rotateY(0) scale(1.25)" }], { duration: 180 });
      sfx("flip");
      await wait(300);
      const stays = before.choosing === s.card;
      if (!stays) {
        show.drawn = null;
        if (s.card < 48) lay(s.card, game.spots);
        else show.loose.push(s.card);
        drawFloor();
        if (s.card < 48) { send2(s.card, deck, onFloor(s.card), { ms: 220, arc: 20 }); await wait(220); sfx("place", .5); }
      }
      await wait(60);
    } else if (s.k === "gain") {
      const from = new Map(s.cards.map((c) => [c, rect(onFloor(c)) ?? rect(floor.querySelector(".deck"))]));
      for (const c of s.cards) lift(c);
      if (s.cards.includes(show.drawn)) show.drawn = null;
      show.took[s.seat].push(...s.cards.filter((c) => !show.took[s.seat].includes(c)));
      drawSeats(); drawFloor();
      sfx("card");
      s.cards.forEach((c, i) => send2(c, from.get(c), inStrip(s.seat, c), { ms: 320, delay: i * 25, arc: 30 }));
      await wait(t);
    } else if (s.k === "steal") {
      const from = rect(inStrip(s.from, s.card));
      show.took[s.from] = show.took[s.from].filter((c) => c !== s.card);
      show.took[s.seat].push(s.card);
      drawSeats();
      sfx("whoosh");
      send2(s.card, from, inStrip(s.seat, s.card), { ms: 280, arc: 50, lift: 2 });
      await wait(t);
    } else if (s.k === "bonus") {
      const from = rect(me ? hand.querySelector(`[data-own="${s.card}"]`) : boxOf(s.seat)?.querySelector(".who"));
      show.took[s.seat].push(s.card);
      drawSeats();
      sfx("good");
      send2(s.card, from, inStrip(s.seat, s.card), { ms: 400 });
      await wait(t);
    } else if (s.k === "call") {
      shout(root, `${s.word}!`, "", s.chips ? `칩 ${s.chips}개씩` : "");
      sfx(s.word === "폭탄" ? "slam" : "good", 1);
      if (s.word === "폭탄") shake(root, .7);
      await wait(t);
    } else if (s.k === "ppeok") {
      shout(root, "뻑!", "bad");
      sfx("bad");
      shake(floor, .4);
      await wait(t);
    } else if (s.k === "shake") {
      const box = el("div", "shout", el("b", "", "흔들기!"), el("div", "row", ...s.cards.map((c) => face(c))));
      root.append(box);
      setTimeout(() => box.remove(), t - 100);
      sfx("drum", .8);
      shake(box.lastChild, 1);
      await wait(t);
    } else if (s.k === "go" || s.k === "stop") {
      shout(root, s.k === "go" ? `${s.count}고!` : "스톱!", s.k === "go" ? "" : "bad", subject(s.seat));
      sfx("slam", 1);
      buzz([40, 40, 80]);
      shake(root, s.k === "go" ? .3 + s.count * .15 : .4);
      await wait(t);
    } else if (s.k === "rest") {
      shout(root, "쉬어요", "calm", `${room.players[s.seat].name}${s.gwang.length ? ` · 광 ${s.gwang.length}장 팔기` : ""}`);
      await wait(t);
    } else if (s.k === "join") await wait(t);
  }

  function dealIn() {
    sfx("card");
    if (calm()) return;
    const from = floor.querySelector(".deck .hw");
    if (!from) return;
    const a = rect(from);
    [...floor.querySelectorAll(".cell:not(.deck) .hw"), ...hand.querySelectorAll(".hw")].forEach((node, i) => {
      const b = rect(node);
      node.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) rotate(200deg)`, opacity: 0 }, { opacity: 1, offset: .2 }, { transform: "none" }],
        { duration: 380, delay: 60 + i * 55, easing: "cubic-bezier(.2,.8,.3,1)", fill: "backwards" });
      if (i % 3 === 0) setTimeout(() => sfx("card"), 60 + i * 55);
    });
  }

  const snapshot = (v) => ({ table: [...v.table], spots: { ...v.spots }, took: v.took.map((t) => [...t]), stock: v.stock, drawn: v.drawn, loose: [] });

  return {
    update(view, nextRoom) {
      const old = game, fresh = old && view.no !== old.no;
      const newDeal = fresh && (view.round !== old.round || view.log[0]?.k === "deal");
      const steps = fresh && view.no === old.no + 1 && !newDeal ? view.log : [];
      scene++;
      room = nextRoom;
      busy = false;
      pressed = 0;
      next?.stop();
      next = null;
      root.querySelectorAll(".shout").forEach((x) => x.remove());
      if (!old || fresh) pick = null;
      const finish = () => {
        playing = false;
        show = snapshot(view);
        drawAll();
        if (newDeal) dealIn();
        else if (fresh && view.phase !== "result" && view.turn === room.seat && old.turn !== view.turn) { sfx("turn"); buzz(20); }
        if (fresh && view.phase === "go" && view.turn === room.seat) { sfx("drum", .6); pop(bar, 1.06); }
        if (fresh && !newDeal) view.chips.forEach((c, i) => { if (c !== old.chips[i]) { const n = boxOf(i)?.querySelector(".chips"); if (n) pop(n); } });
        if (fresh && view.phase === "result" && old.phase !== "result") sfx(view.result.winner === null ? "bad" : "coin");
      };
      if (!steps.length) { game = view; finish(); return newDeal ? TIME.deal : 0; }
      // 점수와 차례는 연출이 끝난 뒤에 바뀌도록, 그동안은 지난 상태 위에서 그린다.
      show = snapshot(old);
      game = { ...old, spots: view.spots };
      playing = true;
      drawFloor(); drawBar();
      const before = { choosing: view.drawn };
      (async () => {
        for (const s of steps) await step(s, before);
        game = view;
        finish();
      })();
      return steps.reduce((sum, s) => sum + (TIME[s.k] ?? 400), 0) + 60;
    },
    destroy() { scene++; next?.stop(); },
  };
}
