// 아이디와 전적 화면. 첫 화면의 작은 칸과, 누르면 열리는 창. 서버 쪽은 records.py.
import { el, button } from "./ui.js";

const RESULT = { win: "승", lose: "패", draw: "무", solo: "혼자" };
const RULE = "판을 끝까지 하면 2점이에요. 이기면 이긴 상대 한 명마다 사람은 5점, NPC는 단계만큼(1~5점) 더 받아요. 점수는 줄지 않아요.";
const rate = ({ games, wins }) => (games ? `${Math.round((wins / games) * 100)}%` : "-");
const score = (t) => (t.games ? `${t.games}판 ${t.wins}승` : "없음");

/** 첫 화면의 칸을 만들고, 다시 불러오는 함수를 돌려준다. */
export function setupRecords({ box, token, infoOf, loggedIn }) {
  const dialog = el("dialog", "records");
  document.body.append(dialog);
  dialog.onclick = (e) => { if (e.target === dialog) dialog.close(); };  // 창 밖을 누르면 닫힌다
  let asked = 0;

  async function call(path, body = {}) {
    try {
      const reply = await fetch(`/records/${path}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, ...body }),
      });
      return await reply.json();
    } catch { return { error: "서버에 닿지 않았어요. 다시 해 주세요." }; }
  }

  async function refresh() {
    const turn = ++asked, reply = await call("me");
    if (turn === asked && !reply.error) draw(reply);
  }
  function draw({ off, me }) {
    asked++;  // 늦게 온 옛 답이 덮어쓰지 않게 한다
    box.hidden = !!off;
    if (off) return;
    const card = button("", "recordcard", () => (me ? showPlayer(me, true) : showLogin()));
    if (me) {
      card.append(el("b", "rank", me.rank), el("span", "", el("b", "", me.name), el("small", "", `승률 ${rate(me)} · ${score(me)}`)), el("em", "", "전적 보기"));
    } else {
      card.append(el("span", "", el("b", "", "내 전적 쌓기"), el("small", "", "아이디를 만들면 승률과 계급을 볼 수 있어요.")), el("em", "", "시작"));
    }
    box.replaceChildren(card);
  }

  function open(...children) {
    dialog.replaceChildren(...children);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  const close = () => button("닫기", "primary", () => dialog.close());

  function field(label, attributes) {
    const input = el("input");
    Object.assign(input, attributes);
    return [el("label", "", label, input), input];
  }
  /** 글칸과 단추들. 단추마다 [글, 모양, 할 일]이고, 할 일은 오류 글이나 아무것도 돌려주지 않는다. */
  function form(labels, buttons) {
    const error = el("p", "error");
    error.setAttribute("role", "alert");
    const run = async (work) => {
      const all = [...f.querySelectorAll("button")];
      all.forEach((b) => (b.disabled = true));
      error.textContent = "";
      error.textContent = (await work()) ?? "";
      all.forEach((b) => (b.disabled = false));
    };
    const f = el("form", "", ...labels, error);
    buttons.forEach(([text, cls, work], i) => {
      const b = button(text, cls, i ? () => run(work) : null);
      if (!i) b.type = "submit";
      f.append(b);
    });
    f.onsubmit = (e) => { e.preventDefault(); run(buttons[0][2]); };
    return f;
  }

  function showLogin() {
    const [idLabel, id] = field("아이디", { maxLength: 10, autocomplete: "username", placeholder: "예: 엄마" });
    const [passLabel, pass] = field("비밀번호 (4자 이상)", { type: "password", maxLength: 64, autocomplete: "current-password" });
    const go = (path) => async () => {
      const reply = await call(path, { name: id.value, password: pass.value });
      if (!reply.me) return reply.error ?? "지금은 할 수 없어요.";
      draw(reply);
      loggedIn(reply.me.name);
      showPlayer(reply.me, true);
    };
    open(
      el("h2", "", "아이디"),
      el("p", "", "처음이면 아이디와 비밀번호를 정하고 ‘아이디 만들기’를, 이미 있으면 ‘로그인’을 눌러 주세요. 이 기기에서는 다음부터 저절로 로그인돼요."),
      form([idLabel, passLabel], [["로그인", "primary", go("login")], ["아이디 만들기", "plain", go("join")], ["닫기", "link", () => dialog.close()]]),
    );
  }

  function table(head, rows) {
    return el("table", "", el("thead", "", el("tr", "", ...head.map((h) => el("th", "", h)))),
      el("tbody", "", ...rows.map((r) => el("tr", "", ...r.map((c) => el("td", "", c))))));
  }

  function showPlayer(p, mine) {
    const title = (id) => infoOf(id)?.title ?? id;
    const parts = [
      el("h2", "", p.name),
      el("div", "standing", el("b", "rank", p.rank), el("span", "", `${p.points}점`, el("small", "", p.next ? `${p.next.name}까지 ${p.next.need}점` : "가장 높은 계급이에요"))),
      table(["", "판", "승", "승률"], [["전체", p], ["사람과 한 판", p.people], ["NPC와만 한 판", p.bots]].map(([name, t]) => [name, t.games, t.wins, rate(t)])),
    ];
    const extra = [p.draws && `비긴 판 ${p.draws}`, p.solo && `혼자 한 판 ${p.solo} (승률에서 뺌)`].filter(Boolean);
    if (extra.length) parts.push(el("p", "note", extra.join(" · ")));
    if (p.by_game.length) {
      parts.push(el("h3", "", "게임별"), table(["게임", "판", "승", "승률"], p.by_game.map((t) => [title(t.game), t.games + t.solo, t.wins, rate(t)])));
      parts.push(el("h3", "", "최근 기록"), el("ul", "recent", ...p.recent.map((r) => el("li", "",
        el("b", r.result, RESULT[r.result]),
        el("span", "", title(r.game), el("small", "", [new Date(r.ended * 1000).toLocaleDateString("ko-KR", { month: "long", day: "numeric" }), r.others.join(", ")].filter(Boolean).join(" · "))),
        el("em", "", `+${r.points}점`)))));
    } else parts.push(el("p", "note", "아직 끝낸 판이 없어요. 로그인한 뒤에 끝까지 한 판부터 쌓여요."));
    parts.push(el("p", "note", RULE));
    const actions = el("div", "buttons", button("가족 순위", "plain", showBoard));
    if (mine) {
      actions.append(button("비밀번호 바꾸기", "plain", showPassword), button("로그아웃", "plain", async () => {
        const reply = await call("logout");
        if (reply.error) return;
        draw(reply);
        dialog.close();
      }));
    }
    parts.push(actions, close());
    open(...parts);
  }

  async function showBoard() {
    const reply = await call("board");
    if (!reply.board) { failed(reply); return; }
    open(el("h2", "", "가족 순위"), el("ol", "board", ...reply.board.map((p, i) => {
      const row = button("", "", async () => {
        const answer = await call("of", { name: p.name });
        if (answer.player) showPlayer(answer.player, false);
        else failed(answer);
      });
      row.append(el("i", "", i + 1), el("b", "rank", p.rank), el("span", "", p.name, el("small", "", `승률 ${rate(p)} · ${score(p)}`)), el("em", "", `${p.points}점`));
      return el("li", "", row);
    })), el("p", "note", "이름을 누르면 자세한 전적이 나와요."), close());
  }
  function failed(reply) { open(el("h2", "", "전적"), el("p", "", reply.error ?? "지금은 볼 수 없어요."), close()); }

  function showPassword() {
    const [label, pass] = field("새 비밀번호 (4자 이상)", { type: "password", maxLength: 64, autocomplete: "new-password" });
    open(el("h2", "", "비밀번호 바꾸기"), form([label], [
      ["바꾸기", "primary", async () => {
        const reply = await call("password", { password: pass.value });
        if (!reply.done) return reply.error;
        open(el("h2", "", "바꿨어요"), el("p", "", "다른 기기에서 로그인할 때 새 비밀번호를 쓰세요."), close());
      }],
      ["닫기", "link", () => dialog.close()],
    ]));
  }

  return refresh;
}
