// 공통 화면: 게임 목록, 방, 대기방, 재접속. 게임 화면은 static/games/<id>/game.js가 그린다.
import { el, button } from "./ui.js";
import { setupRecords } from "./records.js";
import { wait, sfx, buzz, pop, confetti, calm, isMuted, setMuted } from "./fx.js";
import { setupTalk } from "./talk.js";
import { setupGuide } from "./guide.js";
import { setupFinish } from "./finish.js";
import { face } from "./avatar.js";
import { giftBox } from "./closet.js";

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
let lobbyDrawn = {};   // 대기방에서 마지막으로 그린 내용. 바뀐 곳만 다시 그린다
let concluding = false; // 마지막 연출이 끝나면 승패를 알린다
let turnDelay = 0;      // 게임이 api.turnIn으로 미룬 차례 표시(ms)
let mounted = null;    // {key, id, module, instance, css}

/* 첫 화면 */
function gameCard(g, onclick) {
  const icon = el("img");
  icon.src = `/static/games/${g.id}/icon.svg`;
  icon.alt = "";
  const facts = [
    g.based_on !== g.title && `${g.based_on} 방식`,
    g.min === g.max ? `${g.min}명` : `${g.min}~${g.max}명`,
    g.minutes && `약 ${g.minutes}분`,
    !g.bots && g.min > 1 && "NPC 없음",
  ];
  const b = button("", "gamecard", onclick);
  b.append(icon, el("span", "", el("b", "", g.title), el("em", "", facts.filter(Boolean).join(" · ")), el("small", "", g.summary)));
  return el("li", "", b);
}
// 종류, 인원, 시간으로 골라 보는 게임 목록. 첫 화면과 대기방이 같은 선택을 함께 쓴다.
const COUNTS = [["인원 상관없음"], ["2명이서", 2], ["3명이서", 3], ["4명이서", 4], ["5명이서", 5], ["6명 이상", 6]];
const TIMES = [["시간 상관없음"], ["20분 안에", 0, 20], ["30~40분", 21, 50], ["1시간 넘게", 51, Infinity]];
const filter = { category: "", count: 0, time: 0 };
function gamePicker(list, pick) {
  const box = el("div", "picker");
  const choose = (key, labels, name) => {
    const s = el("select");
    s.append(...labels.map(([label], i) => new Option(label, i, false, i === filter[key])));
    s.setAttribute("aria-label", name);
    s.onchange = () => { filter[key] = +s.value; draw(); };
    return s;
  };
  const chips = el("div", "chips"), found = el("div", "found");
  const categories = [...new Set(list.map((g) => g.category))];
  for (const c of ["", ...categories]) {
    const b = button(c || "전체", "chip", () => { filter.category = c; draw(); });
    b.dataset.category = c;
    chips.append(b);
  }
  box.append(chips, el("div", "filters", choose("count", COUNTS, "인원"), choose("time", TIMES, "한 판 시간")), found);
  function draw() {
    const shown = categories.includes(filter.category) ? filter.category : "";
    for (const b of chips.children) b.setAttribute("aria-pressed", b.dataset.category === shown);
    const count = COUNTS[filter.count][1], [, from, to] = TIMES[filter.time];
    const fits = list.filter((g) => (!shown || g.category === shown)
      && (!count || (g.min <= count && count <= g.max)) && (to === undefined || (from <= g.minutes && g.minutes <= to)));
    found.replaceChildren(...categories.map((c) => [c, fits.filter((g) => g.category === c)]).filter(([, games]) => games.length)
      .map(([c, games]) => el("section", "", el("h3", "", c), el("ul", "games", ...games.map((g) => gameCard(g, () => pick(g.id)))))));
    if (!fits.length) found.append(el("p", "soft", "조건에 맞는 게임이 없어요. 인원이나 시간을 바꿔 보세요."));
  }
  draw();
  return box;
}
$("games").append(el("p", "soft", "사람이 모자라면 NPC를 넣어 혼자서도 할 수 있어요."), gamePicker(catalog, (id) => enter({ game: id })));

function showHome(message = "", linked = false) {
  account.refresh();
  inRoom = state = latest = request = null;
  clearTimeout(holdTimer); holdTimer = 0;
  concluding = false;
  talk.reset();
  guide.close();
  finish.hide();
  lobbyDrawn = {};
  unmount();
  $("room").hidden = true;
  $("home").hidden = false;
  invited = linked;
  drawHome();
  $("notice").textContent = message;
}
// 로그인해야 방 번호 칸과 게임 목록이 나온다. 서버도 로그인하지 않은 기기는 방에 들이지 않는다.
let invited = false;   // 초대 링크로 열었다
let pending = null;    // 로그인하면 바로 할 입장 요청
function drawHome() {
  const { me, off } = account;
  const open = !!me || off;
  $("enter").hidden = !open;
  $("nameLabel").hidden = !off;
  $("pick").hidden = !open || invited;
  $("toList").hidden = !open || !invited;
  $("nickLine").hidden = !me;
  $("nickNow").textContent = me?.nick ?? "";
}
function enter(target) {
  if (account.off) {  // 로그인 없이 도는 개발 서버
    const name = $("name").value.trim();
    if (!name) { $("notice").textContent = "먼저 이름을 적어 주세요."; $("name").focus(); return; }
    store.set("name", name);
  }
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

const account = setupRecords({
  box: $("records"), token, infoOf, toast,
  reason: () => (pending ? "로그인하면 초대받은 방으로 바로 들어가요." : ""),
  changed() {
    drawHome();
    if (!pending || inRoom || !(account.me || (account.off && $("name").value))) return;
    const target = pending;
    pending = null;
    enter(target);
  },
});
$("nickChange").onclick = () => account.changeNick();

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
// 로그인되어 있지 않다. 로그인하면 하려던 입장을 이어서 한다.
socket.on("login", () => {
  pending = inRoom ? { code: inRoom } : request;
  showHome("", !!pending?.code);
});
// 로그인을 확인할 저장소가 잠시 닿지 않는다. 방에 있던 사람을 내보내지 않고 다시 해 본다.
socket.on("busy", (message) => {
  toast(message);
  setTimeout(() => { if (socket.connected && (inRoom || request)) sendEnter(); }, 3000);
});
socket.on("notice", (message) => toast(message));
socket.on("state", (s) => {
  if (!inRoom && !request) return;
  request = null;
  if (inRoom !== s.code) {
    inRoom = s.code;
    setPath(`/r/${s.code}`);
    $("home").hidden = true;
    $("room").hidden = false;
    scrollTo(0, 0);  // 목록 아래쪽의 게임을 골라도 대기방은 처음부터 보이게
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
  try { $("toast").hidePopover(); $("toast").showPopover(); } catch {}  // 열린 창 위에도 보이게 맨 위층에 올린다
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 3000);
}

const guide = setupGuide({ store, toast });
const finish = setupFinish({ send, buttons: endButtons, info: infoOf, gift: giftRow });
const talk = setupTalk(socket, (data) => send("talk", data));

/* 선물상자, 선물, 거래 */
let prize = null;  // 방금 끝난 판으로 받은 상자 {serial, boxes, welcome}
socket.on("boxes", ({ boxes, welcome }) => {
  account.refresh();
  if (!state || state.phase !== "over") { toast(`선물상자 ${boxes + welcome}개를 받았어요.`); return; }
  prize = { serial: state.serial, boxes, welcome, fresh: true };
  finish.draw(state);
});
function giftRow() {
  if (!prize || prize.serial !== state.serial) return null;
  const row = el("div", `prize${prize.fresh ? " drop" : ""}`, giftBox(),
    el("div", "", el("b", "", `선물상자 ${prize.boxes + prize.welcome}개를 받았어요`), prize.welcome > 0 && el("small", "", `사람과 처음 끝낸 판이라 ${prize.welcome}개를 더 드려요.`),
      el("div", "", button("지금 열기", "primary small", () => { prize = null; finish.draw(state); account.closet.openBoxes(); }), button("나중에 열기", "plain small", () => { prize = null; finish.draw(state); }))));
  prize.fresh = false;  // 다시 그릴 때는 또 떨어뜨리지 않는다
  return row;
}
socket.on("gift", async ({ name, got }) => {
  account.refresh();
  toast(`${name}님이 선물을 보냈어요: ${await account.closet.words(got)}`);
  sfx("good");
});
socket.on("offers", async (news) => {
  await account.closet.refresh();
  const words = { new: "거래를 제안했어요", done: "거래를 받아들였어요!", off: "거래를 그만두었어요", failed: "거래를 받았지만 물건이 모자라 이루어지지 않았어요" }[news?.state];
  if (words) { toast(`${news.name}님이 ${words}.`.replace("!.", "!")); sfx(news.state === "off" ? "tap" : "good"); }
});
account.neighbors = () => (state?.phase === "lobby" ? [...state.players].filter((p, i) => !p.bot && p.online && i !== state.seat) : []);
account.onCloset = () => { if (state?.phase === "lobby") drawLobby(state); };

/* 상태를 순서대로 그리기 */
function pump() {
  if (!latest || holdTimer || loading) return;
  const s = latest, key = `${s.code}/${s.serial}`;
  if (s.phase !== "playing") stopThinking();
  if (s.phase === "lobby") unmount();
  else if (mounted?.key !== key) { load(s.game_id, key); return; }
  const before = state?.code === s.code ? state : null;
  latest = null;
  state = s;
  concluding = before?.phase === "playing" && s.phase === "over";
  guide.setRoom(s);
  if (s.phase !== "over") finish.hide();
  else if (before?.phase === "over" && before.serial === s.serial) finish.draw(s);
  else if (!concluding) finish.show(() => state);
  const fresh = before && s.phase === "playing" && before.serial !== s.serial;
  if (fresh) splash(infoOf(s.game_id).title);
  drawRoom(before);
  if (!mounted) return;
  const room = { seat: s.seat, players: s.players, phase: s.phase, winners: s.winners, options: s.options };
  turnDelay = 0;
  const hold = mounted.instance.update(s.game, room);
  guide.update(s.game, room, Math.max(hold || 0, turnDelay), fresh);
  think(hold);
  if (hold > 0) holdTimer = setTimeout(() => { holdTimer = 0; conclude(); pump(); }, hold);
  else conclude();
}
// 판이 끝나는 순간. 게임이 update로 돌려준 시간만큼 마지막 연출을 보여 준 뒤에 온다.
function conclude() {
  if (!concluding) return;
  concluding = false;
  drawAfter();
  const { seat, winners } = state;
  guide.finish(state);
  finish.show(() => state, 1700);  // 가운데의 "승리!"가 지나간 뒤
  if (!winners.length) sfx("tap");
  else if (seat === null || winners.includes(seat)) { confetti(); sfx("win"); buzz([40, 60, 40, 60, 120]); }
  else sfx("lose");
}
function splash(title) {
  sfx("start");
  buzz(40);
  if (calm()) return;
  const box = el("div", "splash", el("b", "", title), el("span", "", "시작!"));
  box.setAttribute("aria-hidden", "true");
  document.body.append(box);
  setTimeout(() => box.remove(), 1200);
}
async function load(id, key) {
  loading = true;
  try {
    const [module, tips] = await Promise.all([
      import(`/static/games/${id}/game.js`), infoOf(id).guide && import(`/static/games/${id}/guide.js`),
    ]);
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
      turnIn: (ms) => { turnDelay = ms; },
      learning: () => guide.learning(id),
    };
    mounted = { key, id, module, css, instance: module.mount(root, api) };
    if (tips) guide.attach(id, tips, root);
  } catch (e) {
    console.error(e);
    toast("게임 화면을 불러오지 못했어요. 새로고침해 주세요.");
    return;
  } finally { loading = false; }
  pump();
}
function unmount() {
  stopThinking();
  guide.detach();
  mounted?.instance.destroy?.();
  mounted?.css.remove();
  mounted = null;
  $("game").replaceChildren();
  $("room").style.removeProperty("--room-width");
}

/* 브라우저에서 생각하는 NPC. 서버가 한 사람의 화면을 골라 부탁한다. */
let worker = null, thinking = "";  // thinking: 지금 맡은 국면
function stopThinking() {
  if (thinking) worker?.terminate();
  if (thinking) worker = null;
  thinking = "";
}
function think(hold) {
  const task = state.think, name = task ? JSON.stringify(task.key) : "";
  if (name === thinking) return;
  stopThinking();
  if (!task) return;
  thinking = name;
  const rest = wait(Math.max(task.delay * 1000, hold || 0));
  worker ??= new Worker("/static/bot-worker.js", { type: "module" });
  const failed = (e) => { console.error(e); if (thinking === name) toast("NPC가 움직이지 못했어요. 나가기를 눌러 대기방으로 갈 수 있어요."); };
  worker.onerror = failed;
  worker.onmessage = async ({ data }) => {
    if (data.error) { failed(data.error); return; }
    if (!data.action) return;
    await rest;
    if (thinking !== name) return;
    const error = await socket.timeout(6000).emitWithAck("bot_act", data.key, data.seat, data.action).catch(() => "");
    if (error) failed(error);
  };
  worker.postMessage({ id: state.game_id, key: task.key, seats: task.seats });
}

/* 방 */
function drawRoom(before) {
  const { phase, seat, players, watchers, code } = state;
  $("roomCode").textContent = `방 ${code}`;
  $("watchers").textContent = watchers.length ? `관전: ${watchers.join(", ")}` : "";
  $("lobby").hidden = phase !== "lobby";
  $("game").hidden = phase === "lobby";
  $("room").classList.toggle("inlobby", phase === "lobby");
  talk.place(phase === "lobby");
  if (phase === "lobby") drawLobby(before);
  else lobbyDrawn = {};
  drawAbsent();
  drawAfter();
}
// 끝난 뒤의 단추. 마무리 창과 게임판 아래가 함께 쓴다.
function endButtons() {
  const { seat, players, host } = state, waiting = players.filter((p) => !p.ready).map((p) => p.name);
  return [
    seat !== null && (players[seat].ready ? el("p", "", `${waiting.join(", ")}님을 기다리는 중…`) : button("한 판 더", "primary", () => send("again"))),
    host?.me ? button("모두 대기방으로", "plain", () => send("lobby")) : claimHost() ?? el("p", "", "대기방으로는 방장이 옮길 수 있어요."),
  ].filter(Boolean);
}
function drawAfter() {
  $("after").replaceChildren();
  if (state.phase === "over" && !concluding) $("after").append(button("결과 보기", "plain", () => finish.show(() => state)), ...endButtons());
}
// 방장의 연결이 끊겼을 때만 나온다
function claimHost() {
  const { host } = state;
  if (host?.online) return null;
  return button("내가 방장 하기", "plain", () => send("host"));
}
function drawAbsent() {
  const box = $("absent");
  box.replaceChildren();
  if (state.phase === "lobby") return;
  const { bots } = infoOf(state.game_id);
  state.players.forEach((p, i) => {
    if (p.bot && state.seat === null && state.phase === "playing") {
      box.append(el("div", "absent soft", el("span", "", `${p.name}(NPC) 대신 들어갈 수 있어요.`), button("대신 하기", "plain small", () => send("takeover", i))));
    }
    if (p.online || i === state.seat) return;
    const row = el("div", "absent", el("span", "", `${p.name}님 연결이 끊겼어요.`));
    if (state.seat === null) row.append(button("대신 하기", "plain small", () => send("takeover", i)));
    if (bots) row.append(button("NPC에게 맡기기", "plain small", () => send("bot_takeover", i, botLevel())));
    if (state.host?.me) row.append(button("빼고 다시 하기", "plain small", () => {
      if (confirm(`${p.name}님을 빼고 대기방으로 갈까요? 하던 판은 끝나요.`)) send("vacate", i);
    }));
    if (p.host) row.append(claimHost());
    box.append(row);
  });
}
const LEVELS = ["1단계 새싹", "2단계 초보", "3단계 보통", "4단계 고수", "5단계 달인"];
const botLevel = () => Math.min(5, Math.max(1, +(store.get("level") ?? 3) || 3));
function drawLobby(before) {
  const { game_id, players, seat, range, options, host, guide: guideOn } = state;
  // 바뀐 부분만 다시 그린다. 그래야 누가 준비를 눌러도 방장이 고르던 설정이 닫히지 않는다.
  const part = (name, deps, draw) => {
    const key = JSON.stringify(deps);
    if (lobbyDrawn[name] === key) return;
    lobbyDrawn[name] = key;
    draw();
  };
  part("top", [game_id, players, seat, range, host, !!account.me, account.boxes, account.offers.length], () => { drawSeats(before); talk.restore(); });
  part("more", [game_id, options, host?.me, guideOn], drawOptions);
  part("bar", [game_id, players, seat, range, host, state.can_start], () => drawBar(before));
}
function drawSeats(before) {
  const { game_id, players, seat, range: [low, high], host } = state;
  const g = infoOf(game_id), box = $("lobbyTop"), list = el("ul", "seats");
  for (const [i, p] of players.entries()) {
    const mine = i === seat && !!account.me;
    const head = mine ? button("", "face0 edit", () => account.changeAvatar()) : el("i", "face0");
    if (mine) head.setAttribute("aria-label", "내 아바타 꾸미기");
    head.append(face(p));
    const facts = p.bot ? [el("small", "", "NPC")] : [
      p.host ? el("small", "host", "방장") : el("small", p.ready && p.online ? "set" : "", !p.online ? "연결 끊김" : p.ready ? "준비 완료" : "준비 전"),
      p.rank && el("small", "", ` · ${p.rank}`), p.wins > 0 && el("small", "", ` · ${p.wins}판 이김`)];
    const row = el("li", `${p.bot ? "bot" : p.ready && p.online ? "ready" : ""}${p.online ? "" : " off"}`, head,
      el("div", "who", el("b", "", p.name + (i === seat ? " (나)" : "")), el("div", "", ...facts)));
    row.dataset.pid = p.pid;
    if (p.bot && host?.me) {
      const pick = el("select");
      LEVELS.forEach((label, k) => pick.append(new Option(label, k + 1, false, k + 1 === p.bot)));
      pick.setAttribute("aria-label", `${p.name}의 지능`);
      pick.onchange = () => { store.set("level", pick.value); send("bot_level", i, +pick.value); };
      row.append(pick, button("빼기", "plain small", () => send("bot_remove", i)));
    } else if (p.bot) row.append(el("small", "", LEVELS[p.bot - 1]));
    else if (i === seat) { if (account.me) row.append(button(account.boxes ? `🎁 ${account.boxes}` : "옷장", "plain small", () => account.closet.start(account.boxes ? "box" : "wear")), button("닉네임", "plain small", () => account.changeNick())); }
    else if (host?.me || account.me) {
      if (p.online && account.me) row.append(button("선물·거래", "plain small", () => account.closet.dealWith(p)));
      if (host?.me) row.append(p.online
        ? button("방장 넘기기", "plain small", () => { if (confirm(`${p.name}님에게 방장을 넘길까요?`)) send("host", p.pid); })
        : button("빼기", "plain small", () => send("vacate", i)));
    }
    list.append(row);
  }
  // 빈자리는 한 줄로 모아, 작은 화면에서도 채팅이 바로 보이게 한다
  if (players.length < high) {
    const need = low - players.length;
    list.append(el("li", "vacant", el("span", "", need > 0 ? `${need}명을 기다리는 중` : `빈자리 ${high - players.length}개`)));
  }
  const asked = account.offers.filter((o) => !o.mine);
  if (asked.length) list.append(el("li", "asked", el("span", "", `${asked.map((o) => o.name).join(", ")}님이 거래를 제안했어요`), button("보기", "primary small", () => account.closet.start("deal"))));
  const actions = el("div", "actions");
  if (host?.me && g.bots && players.length < high) actions.append(button("NPC 추가", "plain", () => send("bot_add", botLevel())));
  actions.append(button("초대하기", "plain", invite));
  if (seat !== null) actions.append(button("관전하기", "plain", () => send("stand")));
  box.replaceChildren(el("h2", "", g.title), el("p", "soft", g.summary), list, actions);
  // 새로 들어온 사람의 자리를 튀게 한다
  const had = before?.phase === "lobby" ? before.players.length : players.length;
  if (players.length > had) { sfx("good"); buzz(20); }
  for (let i = had; i < players.length; i++) pop(list.children[i], 1.06);
}
function drawOptions() {
  const { game_id, options, host } = state, g = infoOf(game_id), box = $("lobbyMore");
  const open = box.querySelector("details")?.open;
  box.replaceChildren();
  if (!host?.me && g.options.length) box.append(el("p", "ask", "설정은 방장이 정해요. 바뀌면 준비가 풀리니 확인하고 다시 눌러 주세요."));
  for (const o of g.options) {
    const now = options[o.id];
    if (!host?.me) {
      const shown = o.type === "bool" ? (now ? "켜짐" : "꺼짐") : o.choices.find((c) => c.value === now)?.label ?? "";
      const rest = o.type === "bool" ? "" : o.choices.filter((c) => c.value !== now).map((c) => c.label).join(", ");
      box.append(el("div", "option", el("span", "", o.label), el("div", "value", el("b", "", shown), rest && el("small", "", `다른 선택: ${rest}`))));
      continue;
    }
    const row = el("label", "option", el("span", "", o.label));
    const input = el(o.type === "bool" ? "input" : "select");
    if (o.type === "bool") { input.type = "checkbox"; input.checked = now; }
    else o.choices.forEach((c) => input.append(new Option(c.label, "", false, c.value === now)));
    input.onchange = async () => {
      const value = o.type === "bool" ? input.checked : o.choices[input.selectedIndex].value;
      if (!(await send("option", o.id, value))) drawOptions();
    };
    row.append(input);
    box.append(row);
  }
  const learn = guide.lobbyRow(g, !!host?.me, async (on) => { if (!(await send("guide", on))) drawOptions(); });
  if (learn) box.append(learn);
  if (!host?.me) return;
  const more = el("details", "", el("summary", "", "다른 게임으로 바꾸기"), gamePicker(catalog.filter((x) => x.id !== game_id), (id) => send("choose", id)));
  more.open = !!open;
  box.append(more);
}
// 화면 아래에 늘 보이는 준비와 시작
function drawBar(before) {
  const { players, seat, range: [low, high], host, can_start } = state, box = $("lobbyBar");
  const late = players.filter((p) => !p.bot && !p.host && !(p.ready && p.online)).map((p) => p.name);
  const short = players.length < low ? `${low - players.length}명 더 있어야 시작할 수 있어요.` : "";
  const wait = short || (late.length ? `${late.join(", ")}님의 준비를 기다리고 있어요.` : "");
  const me = seat === null ? null : players[seat];
  box.replaceChildren();
  if (host?.me) {
    const go = button("시작하기", `primary${can_start ? " glow" : ""}`, () => send("start"));
    go.disabled = !can_start;
    box.append(el("p", "", wait || "모두 준비됐어요!"), go);
    if (can_start && before?.phase === "lobby" && !before.can_start) { sfx("good"); buzz(30); }
  } else if (host && !host.online) box.append(el("p", "", `방장 ${host.name}님의 연결이 끊겼어요.`), claimHost());
  else if (me) box.append(el("p", "", !me.ready ? "설정을 확인하고 준비를 눌러 주세요." : wait || `방장 ${host?.name}님이 곧 시작해요.`));
  if (me && !host?.me) box.append(button(me.ready ? "준비 취소" : "준비하기", me.ready ? "plain" : "primary glow", () => send("ready", !me.ready)));
  if (!me && players.length < high) box.append(button("자리에 앉기", host?.me ? "plain" : "primary", () => send("sit")));
  else if (!me && !host?.me) box.append(el("p", "", "자리가 다 차서 관전하고 있어요."));
}

async function showRules() {
  const id = (latest ?? state).game_id;
  try {
    const { rules } = await import(`/static/games/${id}/game.js`);
    $("rulesBody").innerHTML = rules;  // 저장소 안의 고정된 글만 들어온다
    guide.rulesButton(infoOf(id));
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
  try { await navigator.clipboard.writeText(url); toast("링크를 복사했어요. 같이 할 사람에게 붙여 넣어 보내 주세요."); }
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
  $("stopGame").hidden = !state.host?.me;
  $("exitMenu").showModal();
};
$("exitMenu").onclose = () => {
  if ($("exitMenu").returnValue === "leave") leave();
  if ($("exitMenu").returnValue === "lobby") send("lobby");
};

const drawSound = () => {
  $("sound").classList.toggle("off", isMuted());
  $("sound").setAttribute("aria-pressed", !isMuted());
};
$("sound").onclick = () => { setMuted(!isMuted()); drawSound(); sfx("good"); };
drawSound();
// 공통 화면의 단추 소리. 게임 안의 소리는 게임이 낸다.
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b && b.id !== "sound" && !b.closest("#game, .stage")) sfx("tap");
});

/* 시작 */
$("name").value = store.get("name") ?? "";
const linked = location.pathname.match(/^\/r\/(\d{4})$/)?.[1];
if (linked) $("code").value = linked;
if (linked) pending = { code: linked };  // 로그인된 기기면 새로고침하거나 다시 열어도 바로 이어진다
showHome("", !!linked);
