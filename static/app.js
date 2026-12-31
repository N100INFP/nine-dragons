const $ = (id) => document.getElementById(id);

// 브라우저 저장소가 막혀 있어도(시크릿 모드 등) 한 번은 놀 수 있게 한다.
const memory = {};
const store = {
  get(k) { try { return localStorage.getItem(k) ?? memory[k]; } catch { return memory[k]; } },
  set(k, v) { memory[k] = v; try { localStorage.setItem(k, v); } catch {} },
};
let token = store.get("token");
if (!token) {
  token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  store.set("token", token);
}

const socket = io();
let view = null;      // 지금 화면에 그린 상태
let next = null;      // 결과를 보여 주는 동안 미뤄 둔 최신 상태
let holding = 0;
let picked = null;
let inRoom = null;    // 들어가 있는 방 번호
let entering = false;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function button(text, cls, onclick) {
  const b = el("button", cls, text);
  b.type = "button";
  b.onclick = onclick;
  return b;
}
function tile(t) {
  if (!t) return el("i", "tile empty");
  const e = el("i", `tile ${t.color}${t.n ? "" : " back"}`, t.n ?? "龍");
  e.setAttribute("role", "img");
  e.setAttribute("aria-label", `${t.color === "white" ? "흰색" : "검은색"} ${t.n ?? "뒷면"}`);
  return e;
}

/* 입장 */
function showHome(message = "") {
  inRoom = view = next = picked = null;
  clearTimeout(holding); holding = 0;
  $("room").hidden = true;
  $("home").hidden = false;
  $("notice").textContent = message;
}
function enter(code) {
  const name = $("name").value.trim();
  if (!name) { $("name").reportValidity(); return; }
  store.set("name", name);
  entering = true;
  $("notice").textContent = socket.connected ? "" : "서버를 깨우는 중이에요. 1분쯤 걸릴 수 있어요.";
  if (socket.connected) socket.emit("enter", { name, token, code });
  else pendingCode = code;
}
let pendingCode = null;
$("enter").onsubmit = (e) => {
  e.preventDefault();
  const code = $("code").value.trim();
  if (!code) { $("notice").textContent = "방 번호를 적거나 새 방을 만들어 주세요."; $("code").focus(); return; }
  enter(code);
};
$("create").onclick = () => enter("");
document.querySelectorAll("[data-rules]").forEach((b) => (b.onclick = () => $("rules").showModal()));

socket.on("connect", () => {
  $("offline").hidden = true;
  if (inRoom) socket.emit("enter", { name: store.get("name"), token, code: inRoom });
  else if (pendingCode !== null) { const c = pendingCode; pendingCode = null; enter(c); }
});
socket.on("disconnect", () => { $("offline").hidden = false; if (view) render(); });
// 휴대폰 화면을 켜면 바로 다시 잇는다.
document.addEventListener("visibilitychange", () => { if (!document.hidden && !socket.connected) socket.connect(); });
socket.on("refused", (message) => {
  entering = false;
  history.replaceState(null, "", "/");
  showHome(inRoom ? "방이 닫혔어요. 새 방을 만들어 주세요." : message);
  $("code").value = "";
});

socket.on("state", (s) => {
  if (!inRoom && !entering) return;
  entering = false;
  if (inRoom !== s.code) {
    inRoom = s.code;
    history.replaceState(null, "", `/r/${s.code}`);
    $("home").hidden = true;
    $("room").hidden = false;
  }
  if (holding) { next = s; return; }
  const before = view?.game?.rounds.length ?? 0;
  const finishedRound = view?.game && s.game && s.game.rounds.length > before;
  view = s;
  if (!s.game || s.game.turn !== s.seat || !s.game.hand?.includes(picked)) picked = null;
  render();
  // 라운드 결과를 볼 틈을 준 뒤 다음 상태로 넘어간다.
  if (finishedRound) holding = setTimeout(() => {
    holding = 0;
    if (next) { const n = next; next = null; view = n; render(); }
  }, 1800);
});

/* 그리기 */
function render() {
  const { game, seats, seat, code } = view;
  const mine = seat ?? 0, theirs = 1 - mine;
  $("roomCode").textContent = `방 ${code}`;
  drawPlayer($("them"), theirs);
  drawPlayer($("me"), mine);
  drawDuel(mine, theirs);
  drawStatus(mine, theirs);
  drawHistory(mine, theirs);
  drawHand();
  $("watchers").textContent = view.watchers.length ? `관전: ${view.watchers.join(", ")}` : "";
}
const nameOf = (i) => view.seats[i]?.name ?? "빈자리";

function drawPlayer(box, i) {
  const p = view.seats[i], game = view.game;
  box.replaceChildren();
  box.classList.toggle("turn", !!game && game.turn === i);
  const who = el("div", "who");
  who.append(el("div", "name", p ? p.name + (view.seat === i ? " (나)" : "") : "빈자리"));
  const info = [];
  if (p && !p.online) info.push("연결 끊김");
  if (game && !game.over) info.push(`남은 타일: 흰색 ${game.left[i].white}, 검은색 ${game.left[i].black}`);
  if (p?.wins) info.push(`${p.wins}판 이김`);
  who.append(el("small", "", info.join(" · ")));
  box.append(who);
  if (p && !p.online && view.seat !== i) box.append(button("자리 비우기", "plain small", () => {
    if (confirm(`${p.name}님의 자리를 비울까요? 하던 판은 끝나요.`)) socket.emit("kick", i);
  }));
  if (game) box.append(el("div", "score", game.score[i]));
}

let shown = null;  // 타일을 고를 때마다 등장 효과가 되풀이되지 않게 한다
function drawDuel(mine, theirs) {
  const { game } = view, box = $("duel");
  box.replaceChildren();
  if (!game) return;
  const last = game.rounds.at(-1);
  for (const i of [mine, theirs]) {
    const f = el("figure");
    if (game.pending) {
      f.append(tile(game.lead === i ? game.pending : null));
      if (game.lead === i && shown !== game.rounds.length) f.className = "fresh";
    } else if (last) {
      f.append(tile(last.tiles[i]));
      if (last.winner !== null) f.className = last.winner === i ? "won" : "lost";
    } else f.append(tile(null));
    f.append(el("figcaption", "", nameOf(i)));
    box.append(f);
  }
  shown = game.pending ? game.rounds.length : null;
}

function drawStatus(mine, theirs) {
  const { game, seat, seats } = view, act = $("actions");
  const watching = seat === null;
  let msg;
  act.replaceChildren();
  if (!game) {
    if (watching && seats.includes(null)) {
      msg = "빈자리가 있어요.";
      act.append(button("자리에 앉기", "primary", () => socket.emit("sit")));
    } else {
      msg = "함께할 사람을 기다리고 있어요.";
      if (!watching) act.append(button("초대하기", "primary", invite));
    }
  } else if (game.over) {
    msg = game.winner === null ? "비겼어요!" : watching ? `${nameOf(game.winner)} 승리!` : game.winner === seat ? "이겼어요!" : "아쉽게 졌어요.";
    if (!watching) {
      if (seats[seat].ready) msg += " 상대를 기다리는 중…";
      else {
        act.append(button("한 판 더", "primary", () => socket.emit("again")));
        if (view.watchers.length) act.append(button("관전자에게 자리 양보", "plain", () => socket.emit("stand")));
      }
    }
  } else {
    const last = game.rounds.at(-1);
    const result = last && !game.pending
      ? (last.winner === null ? "비겼어요. " : watching ? `${nameOf(last.winner)} 승. ` : last.winner === seat ? "이겼어요! " : "졌어요. ") : "";
    msg = result + (game.turn === seat ? "내 차례예요." : `${nameOf(game.turn)}님 차례예요.`);
    if (game.turn === seat) {
      const b = button(picked ? `${picked} 내기` : "타일을 골라 주세요", "primary", () => {
        if (!picked) return;
        b.disabled = true;
        socket.emit("play", picked);
      });
      b.id = "submit";
      b.disabled = !picked || !socket.connected;
      act.append(b);
    }
  }
  $("status").textContent = msg;
}

function drawHistory(mine, theirs) {
  const { game } = view, list = $("history");
  list.replaceChildren();
  list.hidden = !game;
  if (!game) return;
  for (let r = 0; r < 9; r++) {
    const round = game.rounds[r], li = el("li");
    for (const i of [theirs, mine]) {
      const t = tile(round?.tiles[i]);
      if (round && round.winner === i) t.classList.add("won");
      li.append(t);
      if (i === theirs) li.append(el("span", "", round ? (round.winner === null ? "비김" : r + 1) : r + 1));
    }
    list.append(li);
  }
}

function drawHand() {
  const { game, seat } = view, box = $("hand");
  box.replaceChildren();
  box.hidden = !game || seat === null || game.over;
  if (box.hidden) return;
  for (const row of [[1, 3, 5, 7, 9], [2, 4, 6, 8]]) {
    const line = el("div");
    for (const n of row) {
      const has = game.hand.includes(n);
      const b = button(n, `tile ${n % 2 ? "white" : "black"}${has ? "" : " used"}${picked === n ? " picked" : ""}`, () => {
        picked = picked === n ? null : n;
        render();
        $("hand").querySelector(".picked")?.focus();
      });
      b.disabled = !has || game.turn !== seat;
      b.setAttribute("aria-pressed", picked === n);
      line.append(b);
    }
    box.append(line);
  }
}

/* 방 단추 */
async function invite() {
  const url = `${location.origin}/r/${inRoom}`;
  if (navigator.share) {
    try { await navigator.share({ title: "아홉 용 한 판 하자!", url }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); flash("링크를 복사했어요"); }
  catch { prompt("이 주소를 보내 주세요", url); }
}
function flash(text) {
  $("invite").textContent = text;
  setTimeout(() => ($("invite").textContent = "초대하기"), 2000);
}
$("invite").onclick = invite;
$("leave").onclick = () => {
  const playing = view?.game && !view.game.over && view.seat !== null;
  if (playing && !confirm("하던 판을 그만두고 나갈까요?")) return;
  socket.emit("leave");
  history.replaceState(null, "", "/");
  showHome();
};

/* 시작 */
$("name").value = store.get("name") ?? "";
const linked = location.pathname.match(/^\/r\/(\d{4})$/)?.[1];
if (linked) $("code").value = linked;
showHome();
if (linked && $("name").value) enter(linked);  // 새로고침하거나 다시 열면 바로 이어진다
