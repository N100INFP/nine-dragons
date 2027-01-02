import { el, button } from "/static/ui.js";
import { fly, shake, pop, burst, wave, flip, sfx, buzz, calm } from "/static/fx.js";
import { face as avatar } from "/static/avatar.js";
import { ready, face, nameOf } from "/static/games/_hwatu/cards.js";
import { draggable } from "/static/games/_cards/drag.js";
import { withSubject, signed, shout, autoNext } from "/static/games/_hwatu/play.js";

export const width = 860;
export const rules = `<ul>
  <li>1월부터 10월까지 두 장씩, 화투 20장으로 해요. 한 장을 받고 걸고, 두 장째를 받고 다시 건 뒤에 족보를 겨뤄요.</li>
  <li><b>족보(센 순서)</b>: 38광땡 › 18광땡, 13광땡 › 장땡(10월 두 장) › 9땡 … 1땡 › 알리(1·2월) › 독사(1·4월) › 구삥(1·9월) › 장삥(1·10월) › 장사(4·10월) › 세륙(4·6월) › 갑오(끝자리 9) › 8끗 … 1끗 › 망통(0).</li>
  <li><b>땡잡이</b>(3월 광, 7월 멧돼지)는 1땡부터 9땡을 잡아요. 잡을 땡이 없으면 망통이에요.</li>
  <li><b>암행어사</b>(4월 새, 7월 멧돼지)는 13광땡과 18광땡을 잡아요. 없으면 1끗이에요.</li>
  <li><b>구사</b>(4월, 9월)는 가장 센 패가 알리 이하면 다시 쳐요. <b>멍텅구리 구사</b>(4월 새, 9월 술잔)는 9땡 이하면 다시 쳐요. 아니면 3끗이에요.</li>
  <li>비기면 판돈을 그대로 두고, 비긴 사람끼리 다시 쳐요.</li>
  <li><b>거는 말</b>: 체크(걸지 않고 넘김), 삥(기본 칩만), 따당(앞 사람의 두 배로), 쿼터(판돈의 4분의 1을 더), 하프(판돈의 절반을 더), 콜(따라감), 다이(포기), 올인(가진 칩 모두). 한 번의 베팅에서 한 사람이 두 번까지 올릴 수 있어요.</li>
  <li>칩이 모자라면 가진 만큼만 내고 끝까지 겨뤄요. 이겨도 내가 낸 만큼씩만 가져와요.</li>
  <li>내 패는 위로 밀어서 조금씩 쪼아 보거나, 톡 눌러서 바로 볼 수 있어요.</li>
  <li>아래 단추를 눌러도 되고, <b>내 칩을 판돈 쪽으로 밀면 콜</b>(아무도 안 걸었으면 삥), <b>판돈을 톡톡 두드리면 체크</b>, <b>본 패를 판돈 쪽으로 던지면 다이</b>예요.</li>
  <li>정한 판이 끝났을 때 칩이 가장 많은 사람이 이겨요. 한 명 남을 때까지 하면 10판마다 기본 판돈이 두 배가 돼요. 칩은 이 게임 안에서만 쓰는 점수예요.</li>
</ul>`;

const SAY = { check: "체크", call: "콜", die: "다이", bbing: "삥", double: "따당", quarter: "쿼터", half: "하프", allin: "올인" };
const WHY = { hunter: "땡잡이가 땡을 잡았어요!", agent: "암행어사 출두!", nine: "구사! 다시 쳐요", fool: "멍텅구리 구사! 다시 쳐요", tie: "비겼어요! 다시 쳐요" };
const time = (s) => (s.k === "show" ? 1800 + 600 * Object.keys(s.hands).length : { deal: 1000, second: 800, say: 500 }[s.k] ?? 300);

// 칩 무더기. 많을수록 높이 쌓인다.
export function coins(n) {
  const box = el("span", "coins"), many = n ? Math.min(12, Math.ceil(Math.log2(n + 1) * 1.5)) : 0;
  for (let i = 0; i < many; i++) {
    const c = el("i", `c${i % 3}`);
    c.style.transform = `translate(${[0, 20, -20, 10][i % 4]}px, ${-Math.floor(i / 4) * 5 + (i % 4 === 3 ? 8 : 0)}px)`;
    box.append(c);
  }
  return box;
}

/**
 * 위로 밀어 쪼는 패. 톡 누르면 바로 열린다. 소리는 어떤 패든 같다.
 * 연 뒤에는 fold.drop으로 던져 포기할 수 있다.
 */
export function peel(c, { open, reveal, fold }) {
  const b = button("", "peel", null), cover = face(null, "cover");
  b.append(face(c), cover);
  const label = () => b.setAttribute("aria-label", open ? nameOf(c) : "뒤집힌 내 패. 누르면 봐요");
  label();
  if (open) cover.remove();
  let from = null, far = 0;
  const show = async () => {
    if (open) return;
    open = true;
    sfx("flip");
    label();
    reveal();
    const end = calm() ? null : cover.animate([{ transform: cover.style.transform || "none" }, { transform: "translateY(-130%) rotate(-14deg)", opacity: 0 }], { duration: 220, easing: "ease-in" });
    await end?.finished.catch(() => {});
    cover.remove();
  };
  b.onpointerdown = (e) => { if (open) return; from = { x: e.clientX, y: e.clientY }; far = 0; b.setPointerCapture?.(e.pointerId); };
  b.onpointermove = (e) => {
    if (!from || open) return;
    const h = b.offsetHeight, last = Math.floor(far / h * 8), within = (v) => Math.max(-h, Math.min(h, v));
    const dx = within(e.clientX - from.x), dy = within(e.clientY - from.y);
    far = Math.min(h, Math.hypot(dx, dy));
    cover.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx * .06}deg)`;
    if (Math.floor(far / h * 8) !== last) sfx("tick", far / h);
  };
  b.onpointerup = () => {
    if (!from) return;
    from = null;
    if (far < 6 || far > b.offsetHeight * .62) show();  // 조금만 밀었다 놓으면 다시 덮인다
    else { cover.animate([{ transform: cover.style.transform }, { transform: "none" }], { duration: 160 }); cover.style.transform = ""; sfx("card"); }
  };
  b.onpointercancel = () => { from = null; cover.style.transform = ""; };
  b.onclick = (e) => { if (e.detail === 0) show(); };  // 키보드
  b.oncontextmenu = (e) => e.preventDefault();
  if (fold) draggable(b, { can: fold.can, move: (dx, dy) => fold.move(dy), drop: ({ dy }) => { if (dy > -60) return false; fold.drop(); return true; } });
  return b;
}

export function mount(root, api) {
  ready();
  const foes = el("section", "foes"), middle = el("section", "middle"), me = el("section", "me"), bar = el("section", "bar");
  middle.setAttribute("aria-live", "polite");
  root.append(foes, middle, me, bar);
  let game = null, room = null, busy = false, playing = false, scene = 0, next = null;
  let open = [false, false];   // 내 패를 쪼아 봤는지. 나만 아는 것이라 서버에 보내지 않는다
  let shown = {};              // 지금 까 보인 패들: 자리 -> {cards, name}

  const subject = (i) => (i === room.seat ? "내가" : withSubject(room.players[i].name));
  const boxOf = (i) => root.querySelector(`[data-seat="${i}"]`);
  const rect = (n) => n?.getBoundingClientRect();
  async function send(action) {
    if (busy) return false;
    busy = true;
    const ok = await api.act(action);
    if (!ok) { busy = false; drawBar(); }
    return ok;
  }
  const canBet = (say) => !busy && !playing && game.menu?.[say] !== undefined;
  async function bet(say) {
    aim("");
    if (!canBet(say)) return false;
    return send({ type: "bet", say });
  }
  // 물건을 판돈 위로 가져왔을 때, 놓으면 무엇이 되는지 보여 준다
  function aim(word) {
    middle.classList.toggle("aim", !!word);
    middle.dataset.aim = word;
  }
  const push = () => (canBet("call") ? "call" : "bbing");
  let tapped = 0;
  middle.onclick = (e) => {  // 톡톡 두드리면 체크
    if (!canBet("check")) return;
    sfx("place", .2);
    pop(middle.querySelector(".pot b") ?? middle, 1.06);
    if (e.timeStamp - tapped < 600) { tapped = 0; bet("check"); } else tapped = e.timeStamp;
  };
  function tray(i) {
    const t = coins(game.chips[i]);
    t.classList.add("tray");
    draggable(t, {
      can: () => canBet(push()),
      move: (dx, dy) => aim(dy < -60 ? `${SAY[push()]} ${game.menu[push()]}` : ""),
      drop: ({ dy }) => { if (dy > -60) return false; bet(push()); return true; },
    });
    return t;
  }

  function seatBox(i) {
    const p = room.players[i], dead = game.folded.includes(i), out = !game.playing.includes(i), s = shown[i], won = s?.won;
    const cls = ["seat", game.turn === i && !playing && "turn", dead && "dead", out && "out", won && "won"].filter(Boolean).join(" ");
    const cards = el("div", "cards", ...Array.from({ length: game.cards[i] }, (_, k) => face(s ? s.cards[k] : null)));
    const said = dead ? "die" : game.said[i];
    const box = el("div", cls,
      el("div", "who", el("b", "name", avatar(p), p.name), p.bot ? el("small", "", `${p.bot}단계`) : null, game.dealer === i ? el("small", "sun", "선") : null),
      cards,
      el("div", "note", s ? el("b", "", s.name) : out ? el("small", "", game.chips[i] ? "" : "칩을 다 썼어요") : said ? el("b", `say ${said}`, SAY[said], game.bet[i] && said !== "die" && said !== "check" ? ` ${game.bet[i]}` : "") : el("small", "", game.turn === i && !playing ? "생각 중…" : " ")),
      el("div", "chips", `칩 ${game.chips[i]}`, game.bet[i] ? el("small", "", ` 건 칩 ${game.bet[i]}`) : null));
    box.dataset.seat = i;
    return box;
  }
  function drawFoes() {
    const n = room.players.length, first = room.seat ?? 0;
    const order = Array.from({ length: n }, (_, k) => (first + k) % n).filter((i) => i !== room.seat);
    foes.className = `foes n${order.length}`;
    foes.replaceChildren(...order.map(seatBox));
  }

  function drawMiddle() {
    const r = game.phase === "result" && !playing ? game.result : null;
    const title = el("small", "soft", `${game.round}${game.rounds ? `/${game.rounds}` : ""}판${game.again ? ` · 재경기 ${game.again}` : ""}${game.unit > 1 ? ` · 기본 ${game.unit}칩` : ""}`);
    if (r) {
      const s = r.shown[r.winner], rows = game.playing.map((i) => el("li", "", el("span", "", room.players[i].name), el("b", r.change[i] > 0 ? "plus" : "", signed(r.change[i]))));
      middle.replaceChildren(title, el("h2", "", s ? `${subject(r.winner)} ${s.name}${hasEnd(s.name) ? "으로" : "로"} 이겼어요` : `${subject(r.winner)} 이겼어요. 모두 죽었어요.`),
        el("ul", "change", ...rows));
      return;
    }
    middle.replaceChildren(title, el("div", "pot", coins(game.pot), el("b", "", `판돈 ${game.pot}`)));
  }
  function hasEnd(word) {
    const code = word.charCodeAt(word.length - 1) - 0xac00;
    return code >= 0 && code < 11172 && code % 28 !== 0 && code % 28 !== 8;
  }

  const seen = (c, k) => peel(c, { open: open[k], reveal: () => { open[k] = true; drawName(); }, fold: {
    can: () => open[k] && !busy && !playing && game.menu?.die !== undefined,
    move: (dy) => aim(dy < -60 ? "다이" : ""),
    drop: () => bet("die"),
  } });
  function drawName() {
    const node = me.querySelector(".hint");
    if (!node) return;
    const all = game.hand.every((_, k) => open[k]);
    node.textContent = !game.hand.length ? "" : all && game.name ? game.name : all ? "한 장 더 받아요" : "밀어서 쪼거나, 눌러서 보세요";
    node.classList.toggle("known", !!(all && game.name));
    // 좋은 패의 반짝임은 내 화면에만, 소리 없이
    me.classList.toggle("great", !!(all && /땡$/.test(game.name ?? "")));
  }
  function drawMe() {
    if (room.seat === null) { me.replaceChildren(); return; }
    const i = room.seat, dead = game.folded.includes(i), out = !game.playing.includes(i);
    if (shown[i] || game.phase === "result") open = [true, true];
    me.className = `me ${game.turn === i && !playing ? "turn" : ""} ${dead ? "dead" : ""} ${shown[i]?.won ? "won" : ""}`;
    me.dataset.seat = i;
    me.replaceChildren(
      el("div", "side", el("b", "name", avatar(room.players[i]), room.players[i].name), el("b", "chips", `칩 ${game.chips[i]}`), tray(i), game.bet[i] ? el("small", "", `건 칩 ${game.bet[i]}`) : null, game.dealer === i ? el("small", "sun", "선") : null),
      el("div", "cards", ...game.hand.map(seen)),
      el("div", "side right", el("b", "hint", ""), dead ? el("small", "", "다이") : out ? el("small", "", "구경하는 중") : game.said[i] ? el("small", "", SAY[game.said[i]]) : null));
    drawName();
  }

  function drawBar() {
    bar.replaceChildren();
    next?.stop();
    next = null;
    if (playing || room.seat === null || game.over) return;
    if (game.phase === "result") {
      if (!game.chips[room.seat]) bar.append(el("p", "soft", "칩을 다 써서 남은 판은 구경해요."));
      else if (game.ready.includes(room.seat)) bar.append(el("p", "soft", "다른 사람을 기다리고 있어요."));
      else { next = autoNext(10, () => send({ type: "next" })); bar.append(next.node); }
      return;
    }
    if (game.turn !== room.seat) { bar.append(el("p", "soft", game.turn === null ? "" : `${subject(game.turn)} 생각하고 있어요.`)); return; }
    const grid = el("div", "menu");
    for (const say of ["die", "check", "call", "bbing", "double", "quarter", "half", "allin"]) {
      const cost = game.menu[say];
      if (cost === undefined) continue;
      const b = button("", `say ${say}`, () => {
        if (say === "allin" && !b.classList.contains("sure")) {  // 잘못 눌러 다 잃지 않게 한 번 더 묻는다
          b.classList.add("sure");
          b.querySelector("small").textContent = "한 번 더!";
          sfx("pick");
          return;
        }
        bet(say);
      });
      b.append(el("b", "", SAY[say]), el("small", "", cost ? `칩 ${cost}` : say === "die" ? "포기" : "넘기기"));
      b.disabled = busy;
      grid.append(b);
    }
    bar.append(grid);
  }
  function drawAll() { drawFoes(); drawMiddle(); drawMe(); drawBar(); }

  /* 연출 */
  const wait = (ms) => {
    const now = scene;
    return new Promise((go) => setTimeout(() => { if (now === scene) go(); }, ms));
  };
  const spot = (i) => boxOf(i)?.querySelector(".chips");
  function toss(from, to, n, gap = 40) {
    for (let i = 0; i < n; i++) fly(el("i", `coin c${i % 3}`), from, to, { ms: 380, delay: i * gap, arc: 50 + Math.random() * 40, spin: 360, scope: root, wrap: "coins" });
  }
  const pot = () => { const r = rect(middle.querySelector(".pot b") ?? middle); return { left: r.left + r.width / 2 - 12, top: r.top - 20, width: 24, height: 14 }; };
  const small = (node) => { const r = rect(node); return r && { left: r.left + r.width / 2 - 12, top: r.top, width: 24, height: 14 }; };

  async function step(s, view) {
    const t = time(s);
    if (s.k === "say") {
      const loud = ["half", "allin", "double"].includes(s.say);
      game.said = game.said.map((x, i) => (i === s.seat ? s.say : x));
      game.turn = null;
      if (s.say === "die") game.folded = [...game.folded, s.seat];
      drawFoes(); drawMiddle(); drawMe();
      if (s.say === "allin") { shout(root, "올인!", "", subject(s.seat)); sfx("slam", 1); shake(root, .8); buzz([40, 40, 80]); wave(boxOf(s.seat), { color: "#ff7a2e", size: 1.5, ms: 800 }); }
      else if (s.say === "die") sfx("card");
      else if (s.chips) sfx("coin");
      else sfx("tap");
      const word = boxOf(s.seat)?.querySelector(".say");
      if (word) pop(word, loud ? 1.6 : 1.3);
      if (s.chips) {
        toss(small(spot(s.seat)), pot(), Math.min(9, 1 + Math.ceil(Math.log2(s.chips + 1))));
        await wait(330);
        sfx(s.say === "allin" ? "slam" : "place", loud ? .6 : .2);
        if (loud) wave(middle.querySelector(".pot b"), { size: s.say === "allin" ? 3 : 2 });
        game.pot += s.chips;
        game.chips = game.chips.map((c, i) => (i === s.seat ? c - s.chips : c));
        game.bet = game.bet.map((c, i) => (i === s.seat ? c + s.chips : c));
        drawMiddle(); drawFoes(); drawMe();
        const total = middle.querySelector(".pot b");
        if (total) pop(total, loud ? 1.45 : 1.15);
        await wait(t - 330);
      } else await wait(t);
    } else if (s.k === "show") {
      const order = Object.keys(s.hands).map(Number), again = new Set(s.again), winners = new Set(s.wins.map((w) => w[1]));
      // 마지막에 가장 센 패가 나오게 한다
      order.sort((a, b) => winners.has(a) - winners.has(b) || s.hands[a].rank - s.hands[b].rank);
      sfx("drum", .6);
      await wait(500);
      for (const i of order) {
        shown[i] = s.hands[i];
        if (i === room.seat) { open = [true, true]; game.hand = s.hands[i].cards; game.name = s.hands[i].name; drawMe(); pop(me.querySelector(".hint"), 1.4); }
        else {
          const box = boxOf(i), cards = [...(box?.querySelectorAll(".hw") ?? [])];
          cards.forEach((node, k) => flip(node, () => { const n = face(s.hands[i].cards[k]); node.replaceWith(n); return n; }, 360));
          setTimeout(() => { const note = boxOf(i)?.querySelector(".note"); if (note && shown[i]) { note.replaceChildren(el("b", "", s.hands[i].name)); pop(note, 1.3); } }, 300);
        }
        sfx("flip");
        await wait(600);
      }
      if (s.reason) { shout(root, { hunter: "땡잡이!", agent: "암행어사!", nine: "재경기!", fool: "재경기!", tie: "재경기!" }[s.reason], "", WHY[s.reason]); sfx("slam", 1); shake(root, .4); }
      for (const i of winners) shown[i] = { ...shown[i], won: true };
      drawFoes(); drawMe();
      for (const [n, i] of s.wins) {
        toss(pot(), small(spot(i)), Math.min(12, 2 + Math.ceil(Math.log2(n + 1) * 1.4)));
        if (!again.size && boxOf(i)) { wave(boxOf(i), { size: 1.3, ms: 800 }); burst(boxOf(i), { count: /땡$/.test(shown[i].name) ? 30 : 14, spread: 130 }); }
      }
      if (s.wins.length) sfx("coin");
      await wait(1300);
    } else if (s.k === "second") {
      game.cards = game.cards.map((n, i) => (s.seats.includes(i) ? 2 : n));
      if (s.seats.includes(room.seat) && view.hand?.length === 2 && view.phase !== "bet1" && view.no) game.hand = view.hand;
      game.bet = game.bet.map(() => 0);
      drawFoes(); drawMe();
      dealCards(s.seats, 1);
      await wait(t);
    }
  }
  function dealCards(seats, from) {
    const a = pot();
    seats.forEach((i, n) => {
      const nodes = boxOf(i)?.querySelectorAll(i === room.seat ? ".peel" : ".cards .hw") ?? [];
      [...nodes].slice(from).forEach((node) => {
        setTimeout(() => sfx("card"), n * 90);
        if (calm()) return;
        const b = rect(node);
        node.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) rotate(260deg) scale(.5)`, opacity: 0 }, { opacity: 1, offset: .2 }, { transform: "none" }], { duration: 380, delay: n * 90, easing: "cubic-bezier(.2,.8,.3,1)", fill: "backwards" });
      });
    });
  }

  return {
    update(view, nextRoom) {
      const old = game, fresh = old && view.no !== old.no, follow = fresh && view.no === old.no + 1;
      const again = fresh && view.log.some((s) => s.k === "show") && view.phase === "bet1";
      // no는 행동과 패 돌리기마다 하나씩 는다. 재경기는 둘이 한꺼번에 는다.
      const steps = follow || (again && view.no === old.no + 2) ? view.log.filter((s) => s.k !== "deal") : [];
      const dealt = fresh && view.log.some((s) => s.k === "deal");
      scene++;
      room = nextRoom;
      busy = false;
      next?.stop();
      next = null;
      aim("");
      root.querySelectorAll(".shout").forEach((x) => x.remove());
      if (!old) { open = [false, false]; shown = {}; }
      const finish = () => {
        playing = false;
        if (dealt) { open = [false, false]; shown = {}; }
        game = { ...view };
        if (view.phase === "result") {
          shown = Object.fromEntries(Object.entries(view.result.shown).map(([i, s]) => [i, { ...s, won: +i === view.result.winner }]));
        }
        drawAll();
        if (dealt) { dealCards(view.alive, 0); if (view.log.at(-1).ante) { view.alive.forEach((i) => toss(small(spot(i)), pot(), 1)); sfx("coin"); } }
        if (fresh && view.phase === "result" && old.phase !== "result" && !Object.keys(view.result.shown).length) { toss(pot(), small(spot(view.result.winner)), 8); sfx("coin"); }
      };
      if (!steps.length) { finish(); return dealt ? 900 : 0; }
      playing = true;
      game = { ...old };
      drawBar();
      (async () => {
        for (const s of steps) await step(s, view);
        finish();
      })();
      return steps.reduce((sum, s) => sum + time(s), 0) + (dealt ? 900 : 0) + 60;
    },
    destroy() { scene++; next?.stop(); },
  };
}
