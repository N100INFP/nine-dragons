// 튜토리얼, 처음 나오는 상황 설명, 차례 표시, 남의 행동 알림. 모든 게임이 함께 쓴다.
// 게임마다 채울 것은 static/games/<id>/guide.js 하나다. 약속은 docs/ADDING_A_GAME.md의 "안내".
import { el, button } from "./ui.js";
import { sfx, buzz } from "./fx.js";
import { face } from "./avatar.js";

const $ = (id) => document.getElementById(id);
const START = 1250;  // 공통 시작 화면이 걷히는 시간(ms)

export function setupGuide({ store, toast }) {
  let game = null;   // 지금 붙어 있는 게임 {id, guide, root, view, room, ready, turn, last}
  let core = null;   // 시작할 때의 짧은 규칙 카드
  let tip = null;    // 지금 보이는 설명 {tip, at: 나온 시각, box}

  /* 방장이 켜고 끄면 방의 모두에게 적용된다. 그만 듣는 것과 이미 본 설명은 각자 기기에 적어 둔다. */
  let roomOn = 1;    // 0이면 꺼짐. 방장이 껐다 켤 때마다 커진다
  const stopped = (id) => store.get(`guide:${id}`) === "off";
  const on = (id) => !!roomOn && !stopped(id);
  const seen = (id) => { try { return new Set(JSON.parse(store.get(`seen:${id}`) ?? "[]")); } catch { return new Set(); } };
  const see = (id, what) => store.set(`seen:${id}`, JSON.stringify([...seen(id).add(what)]));
  function turnOn(id, yes) {
    store.set(`guide:${id}`, yes ? "on" : "off");
    if (yes) store.set(`seen:${id}`, "[]");  // 다시 켜면 처음부터 다시 듣는다
  }
  function setRoom({ code, game_id, guide }) {
    roomOn = guide;
    const mark = `${code}/${guide}`;
    if (guide > 1 && store.get(`heard:${game_id}`) !== mark) {  // 방장이 껐다 켰으니 모두 처음부터
      store.set(`heard:${game_id}`, mark);
      turnOn(game_id, true);
    }
  }
  function stop() {
    if (!game) return;
    turnOn(game.id, false);
    dropTip();
    toast("설명을 그만할게요. '방법'에서 다시 들을 수 있어요.");
  }

  /* 대기방 */
  function lobbyRow(info, isHost, set) {
    if (!info.guide) return null;
    const words = el("span", "", "첫 턴 설명 듣기", el("small", "", "모두에게 처음 나오는 상황마다 알려 줘요. 게임 중에 각자 그만 들을 수 있어요."));
    let row;
    if (isHost) {
      const check = el("input");
      check.type = "checkbox";
      check.checked = !!roomOn;
      check.onchange = () => set(check.checked);
      row = el("label", "option", words, check);
    } else row = el("div", "option", words, el("b", "value", roomOn ? "켜짐" : "꺼짐"));
    const again = !!roomOn && stopped(info.id) && button("나도 다시 듣기", "plain", () => { turnOn(info.id, true); again.remove(); });
    return el("div", "learn", row, again,
      button("튜토리얼 보기", "plain", () => openTutorial(info)));
  }

  /* 튜토리얼. 게임의 CSS를 입힌 무대에 쪽마다 장면을 그린다. */
  let closeTutorial = null;
  async function openTutorial(info) {
    closeTutorial?.();
    const css = el("link");
    css.rel = "stylesheet";
    css.href = `/static/games/${info.id}/style.css`;
    const box = el("section", "tutorial");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", `${info.title} 튜토리얼`);
    let clean = null;
    closeTutorial = () => { clean?.(); css.remove(); box.remove(); $("room").inert = false; closeTutorial = null; };
    const mine = closeTutorial;
    const loaded = new Promise((done) => { css.onload = css.onerror = done; });
    document.head.append(css);
    document.body.append(box);
    $("room").inert = true;
    const [{ tutorial }] = await Promise.all([import(`/static/games/${info.id}/guide.js`), loaded]);
    if (closeTutorial !== mine) return;
    let page = 0;
    const draw = () => {
      clean?.();
      const p = tutorial[page], final = page === tutorial.length - 1;
      const stage = el("div", `stage game-${info.id}`), text = el("p", "");
      text.innerHTML = p.text;  // 저장소 안의 고정된 글만 들어온다
      const next = button("", "primary", () => { if (final) closeTutorial(); else { page++; draw(); } });
      // 해 보는 쪽은 해내기 전까지 단추가 "건너뛰기"다
      const label = (done) => { next.textContent = final ? "다 봤어요" : done ? "다음" : "건너뛰기"; next.classList.toggle("glow", !!p.task && done); };
      label(!p.task);
      const back = button("이전", "plain", () => { page--; draw(); });
      back.disabled = page === 0;
      box.replaceChildren(
        el("header", "", el("strong", "", info.title), el("small", "", `${page + 1} / ${tutorial.length}`), button("닫기", "plain small", () => closeTutorial())),
        stage, el("h2", "", p.title), text, el("div", "actions", back, next));
      clean = p.show?.(stage, (words) => { if (words) text.textContent = words; label(true); sfx("good"); }) ?? null;
      next.focus({ preventScroll: true });
    };
    draw();
  }
  function started() {  // 튜토리얼을 보는 사이에 판이 시작됐다
    const bar = document.querySelector(".tutorial > header");
    if (bar) bar.after(el("p", "began", "게임이 시작됐어요. 닫으면 바로 할 수 있어요."));
  }

  /* 판에 붙이기 */
  function attach(id, guide, root) {
    detach();
    game = { id, guide, root, view: null, room: null, ready: 0, turn: undefined, last: "", timer: setInterval(look, 250) };
  }
  function detach() {
    if (game) clearInterval(game.timer);
    for (const t of timers) clearTimeout(t);
    timers.clear();
    core?.remove();
    core = null;
    dropTip();
    $("feed").replaceChildren();
    lines.length = signs.length = 0;
    showing = false;
    document.querySelectorAll(".turnSign, .ringed").forEach((x) => x.remove());
    $("room").classList.remove("myturn");
    game = null;
  }
  const timers = new Set();
  const later = (ms, f) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); };

  /** 새 상태를 그린 뒤에 부른다. hold는 연출이 끝나는 시간(ms), fresh는 막 시작한 판인지. */
  function update(view, room, hold, fresh) {
    if (!game) return;
    const before = game.view, { guide } = game;
    const wait = Math.max(hold, fresh ? START : 0);
    Object.assign(game, { view, room, ready: performance.now() + wait });
    if (fresh) { started(); if (on(game.id) && !seen(game.id).has("core") && guide.core?.length) later(START, showCore); }
    const names = { name: (i) => room.players[i].name, who: (i) => `${room.players[i].name}님이` };
    if (before) {
      for (const n of [guide.news?.(before, view, { room, seat: room.seat, ...names }) ?? []].flat()) {
        if (!n) continue;
        if (n.big) { later(n.after ?? wait, () => sign({ title: n.text, sub: n.sub, cls: "big" })); continue; }
        if (n.seat === room.seat) continue;
        later(n.after ?? 0, () => { game.last = n.text; say(n); });
      }
    }
    const turn = room.phase !== "playing" ? null : (guide.turn ? guide.turn(view, room) : view.turn) ?? null;
    if (turn !== game.turn) {
      const mark = game.turn = turn;
      $("room").classList.remove("myturn");
      if (turn !== null) later(wait, () => { if (game.turn === mark) showTurn(turn); });
    }
  }

  /* 차례 표시 */
  function showTurn(seat) {
    const { room } = game, mine = seat === room.seat, name = `${room.players[seat].name}님 차례`;
    if (mine) { $("room").classList.add("myturn"); sfx("turn"); buzz(25); }
    if (core) return;
    sign({ title: mine ? "내 차례!" : name, sub: mine && game.last, cls: mine ? "mine" : "", turn: seat, who: room.players[seat] });
    game.last = "";
  }
  // 가운데에 지나가는 큰 글. 겹치면 차례로 나오고, 그사이 지나간 차례는 건너뛴다.
  const signs = [];
  function sign(s) {
    signs.push(s);
    if (!document.querySelector(".turnSign")) nextSign();
  }
  function nextSign() {
    document.querySelector(".turnSign")?.remove();
    const s = signs.shift();
    if (!s) return;
    if (s.turn !== undefined && s.turn !== game.turn) { nextSign(); return; }
    const box = el("div", `turnSign ${s.cls}`, s.who && face(s.who, "", "turn"), el("b", "", s.title), s.sub && el("small", "", s.sub));
    box.setAttribute("role", "status");
    document.body.append(box);
    if (s.cls === "big") { sfx("drum", 0.3); buzz(40); }
    later(s.cls === "big" ? 1400 : s.cls ? 1300 : 900, nextSign);
  }
  /** 판이 끝났다. 누가 이겼는지는 모두에게 크게 알린다. */
  function finish({ seat, players, winners }) {
    if (!game) return;
    const names = (list) => list.map((i) => `${players[i].name}님`).join(", "), n = players.length;
    const losers = players.map((_, i) => i).filter((i) => !winners.includes(i));
    sign({
      cls: "big end",
      title: !winners.length ? "비겼어요!" : winners.includes(seat) ? "승리!"
        : n > 2 && losers.length === 1 ? (losers[0] === seat ? "내가 졌어요" : `${names(losers)} 패배`) : `${names(winners)} 승리!`,
    });
  }

  /* 남의 행동 알림: 화면 맨 위에 한 줄씩, 일어난 자리는 테두리로 짚는다 */
  const lines = [];
  let showing = false;
  function say(line) {
    lines.push(line);
    if (lines.length > 3) lines.shift();
    if (!showing) nextLine();
  }
  function nextLine() {
    const line = lines.shift();
    showing = !!line;
    $("feed").replaceChildren();
    if (!line) return;
    $("feed").append(el("p", "", line.text));
    if (line.at) ring(line.at, 1500);
    later(lines.length ? 1000 : 2400, nextLine);
  }
  const find = (at) => (at instanceof Element ? at : at ? [...game.root.querySelectorAll(at)].find((x) => x.getClientRects().length) : null);
  function place(mark, node) {
    const r = node.getBoundingClientRect();
    mark.style.cssText = `left:${r.left - 5}px;top:${r.top - 5}px;width:${r.width + 10}px;height:${r.height + 10}px`;
  }
  function ring(at, ms) {
    const node = find(at);
    if (!node) return;
    const mark = el("i", "ringed");
    place(mark, node);
    document.body.append(mark);
    setTimeout(() => mark.remove(), ms);
  }

  /* 시작할 때의 짧은 핵심 규칙 */
  function showCore() {
    const { id, guide } = game;
    const list = el("ol");
    for (const text of guide.core) { const li = el("li"); li.innerHTML = text; list.append(li); }
    core = el("section", "core", el("h2", "", "이것만 알면 돼요"), list, button("시작할게요", "primary", closeCore),
      button("설명 없이 할게요", "plain", () => { closeCore(); stop(); }));
    function closeCore() {
      see(id, "core");
      core.remove();
      core = null;
      if (game.turn === game.room.seat && game.turn !== null) showTurn(game.turn);
    }
    core.setAttribute("role", "dialog");
    core.setAttribute("aria-label", "짧은 규칙 설명");
    document.body.append(core);
  }

  /* 처음 나오는 상황 설명. 한 번에 하나씩, 짚을 곳 가까이에 띄운다. */
  function look() {
    if (!game?.view || core || closeTutorial || !on(game.id)) { if (tip) dropTip(); return; }
    const { id, guide, view, room, root } = game, now = performance.now();
    const c = { view, room, seat: room.seat, root, find };
    const yes = (t) => { try { return !!t.when(c); } catch { return false; } };  // 아직 없는 값을 본 조건은 거짓으로 친다
    if (tip) {
      const age = now - tip.since, still = yes(tip.tip);
      // 할 일(do)은 하고 나면 바로, 나머지는 읽을 틈을 준 뒤에 걷는다
      // 계속 참인 상황이어도 할 일이 기다리면 5초 뒤에 비켜 준다
      const pressing = () => { const done = seen(id); return guide.tips.some((t) => t.do && t !== tip.tip && !done.has(t.id) && yes(t)); };
      if (tip.tip.do ? !still : age > 14000 || (age > 5000 && (!still || pressing()))) { see(id, tip.tip.id); dropTip(); }
      else { placeTip(); return; }
    }
    if (now < game.ready || document.querySelector(".turnSign, dialog[open]") || !$("talk").hidden) return;
    const done = seen(id), found = (guide.tips ?? []).find((t) => !done.has(t.id) && yes(t));
    if (!found) return;
    const words = el("p");
    words.innerHTML = typeof found.text === "function" ? found.text(c) : found.text;
    const box = el("aside", "tip", words, el("div", "", button("알겠어요", "small", () => { see(id, found.id); dropTip(); }), button("그만 듣기", "quit", stop)));
    box.setAttribute("role", "status");
    const mark = el("i", "ringed steady");
    tip = { tip: found, since: now, box, mark };
    document.body.append(mark, box);
    sfx("pick");
    placeTip();
  }
  function placeTip() {
    const { box, mark, tip: t } = tip;
    let node = find(t.at);
    const seenAt = node?.getBoundingClientRect();
    if (seenAt && (seenAt.bottom < 20 || seenAt.top > innerHeight - 20)) node = null;  // 쓸어 내려 화면 밖에 있으면 아래쪽에 글만 띄운다
    mark.hidden = !node;
    const h = box.offsetHeight, gap = 14, high = innerHeight;
    let top = high - h - 20, x = innerWidth / 2;
    box.classList.remove("up", "down");
    if (node) {
      place(mark, node);
      const r = node.getBoundingClientRect();
      x = r.left + r.width / 2;
      if (r.top - h - gap > 56) { top = r.top - h - gap; box.classList.add("down"); }
      else if (r.bottom + gap > 8 && r.bottom + h + gap < high) { top = r.bottom + gap; box.classList.add("up"); }
      else top = r.top + r.height / 2 > high / 2 ? 60 : high - h - 20;
    }
    const w = box.offsetWidth, left = Math.min(innerWidth - w - 10, Math.max(10, x - w / 2));
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    box.style.setProperty("--tail", `${Math.min(w - 22, Math.max(22, x - left))}px`);
  }
  function dropTip() { tip?.box.remove(); tip?.mark.remove(); tip = null; }

  // 놀이 방법 창에서도 튜토리얼로 갈 수 있다
  function rulesButton(info) {
    const b = $("toTutorial");
    b.hidden = !info.guide;
    b.onclick = () => { $("rules").close(); openTutorial(info); };
    const t = $("toggleGuide");
    t.hidden = !info.guide || !roomOn || !game;
    t.textContent = stopped(info.id) ? "설명 다시 듣기" : "설명 그만 듣기";
    t.onclick = () => { $("rules").close(); if (stopped(info.id)) turnOn(info.id, true); else stop(); };
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeTutorial?.(); });

  return {
    setRoom, lobbyRow, attach, detach, update, finish, rulesButton,
    close: () => closeTutorial?.(),
    /** 이 게임의 설명을 처음 듣는 중인지. 제한 시간을 늘려 줄 때 쓴다. */
    learning: (id) => on(id) && !seen(id).has("core"),
  };
}
