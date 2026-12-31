// 공통 화면: 게임 목록, 방, 대기실, 재접속. 게임 화면은 static/games/<id>/game.js가 그린다.
import { el, button } from "./ui.js";

const $ = (id) => document.getElementById(id);
const catalog = JSON.parse($("catalog").textContent);
const infoOf = (id) => catalog.find((g) => g.id === id);

// 한 브라우저에서 여러 사람으로 시험할 때는 주소에 ?p=2, ?p=3을 붙인다.
const who = new URLSearchParams(location.search).get("p") ?? "";
// 브라우저 저장소가 막혀 있어도(시크릿 모드 등) 한 번은 놀 수 있게 한다.
const memory = {};
const store = {
  get(k) { k += who; try { return localStorage.getItem(k) ?? memory[k]; } catch { return memory[k]; } },
  set(k, v) { k += who; memory[k] = v; try { localStorage.setItem(k, v); } catch {} },
};
let token = store.get("token");
if (!token) {
  token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  store.set("token", token);
}
const setPath = (path) => history.replaceState(null, "", path + location.search);

const socket = io();
let inRoom = null;     // 들어가 있는 방 번호
let request = null;    // 답을 기다리는 입장 요청 {code} 또는 {game}
let state = null;      // 지금 그린 상태
let latest = null;     // 아직 그리지 않은 최신 상태
let holdTimer = 0;     // 게임이 결과를 보여 주려고 다음 상태를 미루는 중
let loading = false;
let mounted = null;    // {key, id, module, instance, css}

/* 첫 화면 */
function gameCard(g, onclick) {
  const icon = el("img");
  icon.src = `/static/games/${g.id}/icon.svg`;
  icon.alt = "";
  const count = g.ready ? (g.min === g.max ? `${g.min}명` : `${g.min}~${g.max}명`) : "준비 중";
  const b = button("", "gamecard", onclick);
  b.append(icon, el("span", "", el("b", "", g.title), el("em", "", `${g.based_on} 방식 · ${count}`), el("small", "", g.summary)));
  b.disabled = !g.ready;
  return el("li", "", b);
}
$("games").append(...catalog.map((g) => gameCard(g, () => enter({ game: g.id }))));

function showHome(message = "", linked = false) {
  inRoom = state = latest = request = null;
  clearTimeout(holdTimer); holdTimer = 0;
  unmount();
  $("room").hidden = true;
  $("home").hidden = false;
  $("pick").hidden = linked;
  $("toList").hidden = !linked;
  $("notice").textContent = message;
}
function enter(target) {
  const name = $("name").value.trim();
  if (!name) { $("notice").textContent = "먼저 이름을 적어 주세요."; $("name").focus(); return; }
  store.set("name", name);
  request = target;
  if (socket.connected) sendEnter();
  else $("notice").textContent = "서버를 깨우는 중이에요. 1분쯤 걸릴 수 있어요.";
}
const sendEnter = () => socket.emit("enter", { name: store.get("name"), token, ...(inRoom ? { code: inRoom } : request) });
$("enter").onsubmit = (e) => {
  e.preventDefault();
  const code = $("code").value.trim();
  if (!/^\d{4}$/.test(code)) { $("notice").textContent = "방 번호 4자리를 적어 주세요."; $("code").focus(); return; }
  enter({ code });
};
$("toList").onclick = () => { setPath("/"); $("code").value = ""; showHome(); };

/* 연결 */
socket.on("connect", () => { $("offline").hidden = true; if (inRoom || request) sendEnter(); });
socket.on("disconnect", () => { $("offline").hidden = false; });
// 휴대폰 화면을 켜면 바로 다시 잇는다.
document.addEventListener("visibilitychange", () => { if (!document.hidden && !socket.connected) socket.connect(); });
socket.on("refused", (message) => {
  const closed = inRoom !== null;
  setPath("/");
  $("code").value = "";
  showHome(closed ? "방이 닫혔어요. 새로 시작해 주세요." : message);
});
socket.on("state", (s) => {
  if (!inRoom && !request) return;
  request = null;
  if (inRoom !== s.code) {
    inRoom = s.code;
    setPath(`/r/${s.code}`);
    $("home").hidden = true;
    $("room").hidden = false;
  }
  latest = s;
  pump();
});

// 서버에 보내고, 거절되면 이유를 보여 준다. 답을 기다리는 동안 똑같은 요청은 한 번만 간다(두 번 누르기 방지).
const sending = new Set();
async function send(event, ...args) {
  const key = JSON.stringify([event, ...args]);
  if (sending.has(key)) return false;
  sending.add(key);
  try {
    const error = await socket.timeout(6000).emitWithAck(event, ...args);
    if (error) toast(error);
    return !error;
  } catch {
    toast("서버에 닿지 않았어요. 다시 해 주세요.");
    return false;
  } finally { sending.delete(key); }
}
let toastTimer = 0;
function toast(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3000);
}

/* 상태를 순서대로 그리기 */
function pump() {
  if (!latest || holdTimer || loading) return;
  const s = latest, key = `${s.code}/${s.serial}`;
  if (s.phase === "lobby") unmount();
  else if (mounted?.key !== key) { load(s.game_id, key); return; }
  latest = null;
  state = s;
  drawRoom();
  if (!mounted) return;
  const hold = mounted.instance.update(s.game, {
    seat: s.seat, players: s.players, phase: s.phase, winners: s.winners, options: s.options,
  });
  if (hold > 0) holdTimer = setTimeout(() => { holdTimer = 0; pump(); }, hold);
}
async function load(id, key) {
  loading = true;
  try {
    const module = await import(`/static/games/${id}/game.js`);
    unmount();
    const css = el("link");
    css.rel = "stylesheet";
    css.href = `/static/games/${id}/style.css`;
    await new Promise((done) => { css.onload = css.onerror = done; document.head.append(css); });
    const root = el("div", `game-${id}`);
    $("game").replaceChildren(root);
    $("room").style.setProperty("--room-width", `${module.width ?? 560}px`);
    const api = {
      act: (action) => send("act", action),
      toast,
      showRules,
    };
    mounted = { key, id, module, css, instance: module.mount(root, api) };
  } catch (e) {
    console.error(e);
    toast("게임 화면을 불러오지 못했어요. 새로고침해 주세요.");
    return;
  } finally { loading = false; }
  pump();
}
function unmount() {
  mounted?.instance.destroy?.();
  mounted?.css.remove();
  mounted = null;
  $("game").replaceChildren();
  $("room").style.removeProperty("--room-width");
}

/* 방 */
function drawRoom() {
  const { phase, seat, players, watchers, code } = state;
  $("roomCode").textContent = `방 ${code}`;
  $("watchers").textContent = watchers.length ? `관전: ${watchers.join(", ")}` : "";
  $("lobby").hidden = phase !== "lobby";
  $("game").hidden = phase === "lobby";
  if (phase === "lobby") drawLobby();
  drawAbsent();

  const after = $("after");
  after.replaceChildren();
  if (phase === "over" && seat !== null) {
    if (players[seat].ready) {
      const waiting = players.filter((p) => !p.ready).map((p) => p.name);
      after.append(el("p", "", `${waiting.join(", ")}님을 기다리는 중…`));
    } else after.append(button("한 판 더", "primary", () => send("again")));
    after.append(button("대기실로", "plain", () => send("lobby")));
  }
}
function drawAbsent() {
  const box = $("absent");
  box.replaceChildren();
  if (state.phase === "lobby") return;
  state.players.forEach((p, i) => {
    if (p.online || i === state.seat) return;
    const row = el("div", "absent", el("span", "", `${p.name}님 연결이 끊겼어요.`));
    if (state.seat === null) row.append(button("대신 하기", "plain small", () => send("takeover", i)));
    else row.append(button("빼고 다시 하기", "plain small", () => {
      if (confirm(`${p.name}님을 빼고 대기실로 갈까요? 하던 판은 끝나요.`)) send("vacate", i);
    }));
    box.append(row);
  });
}
function drawLobby() {
  const { game_id, players, seat, range: [low, high], options } = state;
  const g = infoOf(game_id), box = $("lobby");
  const wasOpen = box.querySelector("details")?.open;
  box.replaceChildren(el("h2", "", g.title), el("p", "soft", g.summary));

  const list = el("ul", "seats");
  for (let i = 0; i < high; i++) {
    const p = players[i];
    const row = el("li", p ? "" : "vacant", el("span", "", p ? p.name + (i === seat ? " (나)" : "") : i < low ? "기다리는 중" : "빈자리"));
    if (p?.wins) row.append(el("small", "", `${p.wins}판 이김`));
    if (p && !p.online) row.append(button("연결 끊김 · 빼기", "plain small", () => send("vacate", i)));
    list.append(row);
  }
  box.append(list);

  for (const o of g.options) {
    const row = el("label", "option", el("span", "", o.label));
    const input = el(o.type === "bool" ? "input" : "select");
    if (o.type === "bool") { input.type = "checkbox"; input.checked = options[o.id]; }
    else {
      o.choices.forEach((c) => input.append(new Option(c.label, "", false, c.value === options[o.id])));
    }
    input.disabled = seat === null;
    input.onchange = async () => {
      const value = o.type === "bool" ? input.checked : o.choices[input.selectedIndex].value;
      if (!(await send("option", o.id, value))) drawLobby();
    };
    row.append(input);
    box.append(row);
  }

  const enough = players.length >= low, actions = el("div", "actions");
  if (seat === null) {
    if (players.length < high) actions.append(button("자리에 앉기", "primary", () => send("sit")));
  } else {
    if (enough) actions.append(button("시작하기", "primary", () => send("start")));
    else box.append(el("p", "", `${low - players.length}명 더 들어오면 시작할 수 있어요.`));
  }
  actions.append(button("초대하기", enough ? "plain" : "primary", invite));
  if (seat !== null) actions.append(button("관전하기", "plain", () => send("stand")));
  box.append(actions);

  const others = catalog.filter((x) => x.ready && x.id !== game_id);
  if (others.length) {
    const more = el("details", "", el("summary", "", "다른 게임으로 바꾸기"),
      el("ul", "games", ...others.map((x) => gameCard(x, () => send("choose", x.id)))));
    more.open = !!wasOpen;
    box.append(more);
  }
}

async function showRules() {
  const id = (latest ?? state).game_id;
  try {
    const { rules } = await import(`/static/games/${id}/game.js`);
    $("rulesBody").innerHTML = rules;  // 저장소 안의 고정된 글만 들어온다
    if (!$("rules").open) $("rules").showModal();
  } catch { toast("놀이 방법을 불러오지 못했어요."); }
}
$("showRules").onclick = showRules;

async function invite() {
  const url = `${location.origin}/r/${inRoom}`;
  if (navigator.share) {
    try { await navigator.share({ title: "보드게임 한 판 하자!", url }); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); toast("링크를 복사했어요. 가족에게 붙여 넣어 보내 주세요."); }
  catch { prompt("이 주소를 보내 주세요", url); }
}
$("invite").onclick = invite;

function leave() {
  socket.emit("leave");
  setPath("/");
  $("code").value = "";
  showHome();
}
$("exit").onclick = () => {
  if (state?.phase !== "playing" || state.seat === null) { leave(); return; }
  $("exitMenu").returnValue = "";
  $("exitMenu").showModal();
};
$("exitMenu").onclose = () => {
  if ($("exitMenu").returnValue === "leave") leave();
  if ($("exitMenu").returnValue === "lobby") send("lobby");
};

/* 시작 */
$("name").value = store.get("name") ?? "";
const linked = location.pathname.match(/^\/r\/(\d{4})$/)?.[1];
if (linked) $("code").value = linked;
showHome("", !!linked);
if (linked && $("name").value) enter({ code: linked });  // 새로고침하거나 다시 열면 바로 이어진다
