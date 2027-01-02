// 채팅과 감정표현. 방 안 어느 화면에서나(대기방, 모든 게임, 관전) 똑같이 쓴다. 게임은 신경 쓸 것이 없다.
import { el, button } from "./ui.js";
import { sfx } from "./fx.js";
import { face as avatar } from "./avatar.js";

const $ = (id) => document.getElementById(id);
// 이름은 talk.py의 EMOTES와 같다: [그림, 읽는 말, 움직임, 소리]
const EMOTES = {
  laugh: ["😂", "웃겨요", "bounce", "good"],
  great: ["👍", "잘했어요", "stamp", "good"],
  clap: ["👏", "박수", "shake", "good"],
  love: ["❤️", "사랑해요", "beat", "good"],
  cool: ["😎", "자신 있어요", "stamp", "pick"],
  tease: ["😜", "메롱", "sway", "pick"],
  shock: ["😱", "깜짝이야", "shake", "drum"],
  cry: ["😭", "슬퍼요", "sway", "bad"],
  angry: ["😡", "화나요", "shake", "slam"],
  think: ["🤔", "고민돼요", "sway", "pick"],
  sorry: ["🙏", "미안해요", "bounce", "pick"],
  sleepy: ["😴", "기다리다 졸려요", "beat", "pick"],
};
const HELLO = ["안녕하세요!", "준비됐어요?", "잠깐만요", "한 판 하죠!", "이 게임 처음이에요", "봐주세요~"];
const QUICK = ["빨리 해~", "잠깐만!", "잘했어!", "봐줘!", "아깝다!", "한 판 더?"];
const POPS = 4; // 한꺼번에 떠 있는 말풍선 수

export function setupTalk(socket, send) {
  const open = $("talkOpen"), panel = $("talk"), log = $("talkLog"), pops = $("talkPops");
  const narrow = matchMedia("(max-width: 899px)");
  let seen = 0;    // 읽은 마지막 글
  let newest = 0;  // 남이 보낸 마지막 글 (감정표현은 크게 떠오르므로 안 읽음으로 치지 않는다)
  let entered = false;
  let lobby = false;             // 대기방에서는 채팅이 화면에 늘 펼쳐져 있다
  const spoken = new Map();      // pid -> {m, timer}: 대기방 자리에 떠 있는 말풍선

  function mark() {
    if (!panel.hidden || lobby) seen = newest;
    open.classList.toggle("unread", newest > seen);
  }
  function toggle(show) {
    panel.hidden = !show;
    $("talkShade").hidden = !show || !narrow.matches;
    open.setAttribute("aria-expanded", show);
    if (show) { pops.replaceChildren(); log.scrollTop = log.scrollHeight; }
    mark();
  }
  function add(m) {
    const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    const body = m.emote ? el("span", "face", EMOTES[m.emote]?.[0] ?? "🙂") : el("span", "", m.text);
    log.append(el("li", m.mine ? "mine" : "", !m.mine && el("b", "", m.avatar && avatar(m), m.name), body));
    while (log.children.length > 60) log.firstChild.remove();
    if (atEnd || m.mine) log.scrollTop = log.scrollHeight;
  }
  /* 대기방: 말한 사람의 자리에 풍선을 띄운다. 자리를 다시 그리면 app.js가 다시 붙인다. */
  const rowOf = (pid) => $("lobbyTop").querySelector(`[data-pid="${pid}"]`);
  function attach(pid, fresh) {
    const row = rowOf(pid), { m } = spoken.get(pid);
    if (!row) return false;
    const [face, , move] = EMOTES[m.emote] ?? ["🙂", "", "bounce"];
    row.querySelector(".say")?.remove();
    row.append(el("div", `say${m.emote ? " emote" : ""}${fresh ? " new" : ""}`,
      m.emote ? el("span", `face ${fresh ? move : ""}`, face) : el("p", "", m.text)));
    return true;
  }
  function sayAt(m) {
    if (!lobby || !m.pid || !rowOf(m.pid)) return false;
    clearTimeout(spoken.get(m.pid)?.timer);
    const timer = setTimeout(() => { spoken.delete(m.pid); rowOf(m.pid)?.querySelector(".say")?.remove(); }, m.emote ? 4500 : 7000 + m.text.length * 60);
    spoken.set(m.pid, { m, timer });
    return attach(m.pid, true);
  }
  function popUp(m) {
    const [face, , move] = EMOTES[m.emote] ?? ["🙂", "", "bounce"];
    const bubble = el("div", m.emote ? "pop emote" : "pop", el("b", "", m.avatar && avatar(m), m.mine ? "나" : m.name),
      m.emote ? el("span", `face ${move}`, face) : el("span", "", m.text));
    pops.append(bubble);
    while (pops.children.length > POPS) pops.firstChild.remove();
    setTimeout(() => bubble.remove(), m.emote ? 2800 : 3500 + m.text.length * 50);
  }

  for (const [id, [face, label]] of Object.entries(EMOTES)) {
    const b = button(face, "", () => { send({ emote: id }); if (narrow.matches) toggle(false); });
    b.setAttribute("aria-label", label);
    b.title = label;
    $("talkEmotes").append(b);
  }
  const drawQuick = () => $("talkQuick").replaceChildren(...(lobby ? HELLO : QUICK).map((t) =>
    button(t, "plain small", () => { send({ text: t }); if (narrow.matches) toggle(false); })));
  drawQuick();
  $("talkForm").onsubmit = async (e) => {
    e.preventDefault();
    const input = $("talkText"), text = input.value.trim();
    if (!text) return;
    input.value = "";
    // 못 보냈으면 적은 말을 돌려준다
    if (!(await send({ text })) && !input.value) input.value = text;
  };
  // 보내기를 눌러도 자판이 내려가지 않게 한다
  $("talkForm").querySelector("button").onmousedown = (e) => e.preventDefault();
  $("talkText").onfocus = () => requestAnimationFrame(() => (log.scrollTop = log.scrollHeight));
  open.onclick = () => toggle(panel.hidden);
  $("talkShade").onclick = () => toggle(false);
  narrow.onchange = () => toggle(!panel.hidden);
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { toggle(false); open.focus(); }
  });
  // 긴 게임판을 내려 보느라 윗줄이 안 보이면 단추가 화면 오른쪽 위로 따라온다
  new IntersectionObserver(([entry]) => open.classList.toggle("floating", !entry.isIntersecting && !$("room").hidden))
    .observe($("roomCode"));

  socket.on("talks", (list) => {
    log.replaceChildren();
    list.forEach(add);
    newest = list.findLast((m) => m.text && !m.mine)?.id ?? 0;
    if (!entered) seen = newest;  // 처음 들어온 방의 지난 말은 읽은 것으로 친다
    entered = true;
    mark();
  });
  socket.on("talk", (m) => {
    if (m.text && !m.mine) newest = m.id;
    add(m);
    if (!sayAt(m) && (m.emote || panel.hidden)) popUp(m);
    sfx(m.emote ? EMOTES[m.emote]?.[3] ?? "pick" : "pick", 0.4);
    mark();
  });

  return {
    /** 대기방에 들어가거나 나올 때 대화와 입력칸을 그 자리로 옮긴다. */
    place(inLobby) {
      if (lobby === inLobby) return;
      toggle(false);
      lobby = inLobby;
      drawQuick();
      const parts = [log, $("talkEmotes"), $("talkQuick"), $("talkForm")];
      if (lobby) $("lobbyTalk").append(...parts);
      else panel.append(parts[1], parts[0], parts[2], parts[3]);
      log.scrollTop = log.scrollHeight;
      mark();
    },
    /** 대기방의 자리를 다시 그린 뒤에 부른다. */
    restore() { for (const pid of spoken.keys()) attach(pid, false); },
    reset() {
      for (const { timer } of spoken.values()) clearTimeout(timer);
      spoken.clear();
      toggle(false);
      seen = newest = 0;
      entered = false;
      log.replaceChildren();
      pops.replaceChildren();
      $("talkText").value = "";
      mark();
    },
  };
}
