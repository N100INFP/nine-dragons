// 판이 끝난 뒤의 마무리 창: 일등과 순위. 모든 게임이 함께 쓴다. 점수는 게임의 ranking()에서 온다.
import { el, button } from "./ui.js";
import { sfx } from "./fx.js";
import { face, figure } from "./avatar.js";

const CROWN = '<svg viewBox="0 0 64 44" width="76" height="52" aria-hidden="true"><path d="M6 38 2 10l16 11L32 2l14 19 16-11-4 28z" fill="#f0b84a" stroke="#fff3c9" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="27" r="4" fill="#e2694f"/><circle cx="17" cy="29" r="3" fill="#fff3c9"/><circle cx="47" cy="29" r="3" fill="#fff3c9"/></svg>';
const CHEERS = [["clap", "👏", "박수"], ["great", "👍", "잘했어요"], ["laugh", "😂", "웃겨요"], ["cry", "😭", "슬퍼요"], ["love", "❤️", "사랑해요"]];

// 점수 없이 승패만 있는 게임은 등수 대신 승과 패로 적는다
const ranked = (standings) => standings.some((r) => r.note);
const placeText = (r, s) => ranked(s.standings) ? `${r.place}등` : !s.winners.length ? "무" : s.winners.includes(r.seat) ? "승" : "패";

/** 이긴 사람, 비김, 한 사람만 진 게임을 가려 제목을 정한다. */
export function outcome({ seat, players, standings, winners }) {
  const name = (i) => players[i].name, n = players.length;
  const losers = players.map((_, i) => i).filter((i) => !winners.includes(i));
  const first = standings.filter((r) => r.place === 1).map((r) => r.seat);
  if (n === 1) return { crown: winners, title: winners.length ? "목표 달성!" : "수고했어요!", sub: standings[0].note };
  if (!winners.length) return { crown: [], title: "비겼어요", sub: "승부를 가리지 못했어요." };
  // 등수 없이 한 사람만 지는 게임
  if (n > 2 && losers.length === 1 && first.length === n - 1) {
    return { crown: [], title: `${name(losers[0])}님이 졌어요`, sub: losers[0] === seat ? "다음 판에서 갚아 주세요!" : "나머지는 모두 이겼어요." };
  }
  const mine = standings.find((r) => r.seat === seat);
  return {
    crown: first, title: first.map(name).join(", "), label: first.length === 1 ? "1등" : ranked(standings) ? "공동 1등" : "승리",
    sub: first.includes(seat) ? "축하해요! 내가 이겼어요." : mine?.place ? `나는 ${mine.place}등이에요.` : "",
  };
}

/** gift()는 이 판으로 받은 선물상자를 알리는 칸 또는 null. */
export function setupFinish({ send, buttons, info, gift }) {
  let box = null, timer = 0;
  function hide() {
    clearTimeout(timer);
    box?.remove();
    box = null;
  }
  function draw(s) {
    if (!box) return;
    const { crown, title, label, sub } = outcome(s), { players, standings, seat } = s;
    const top = el("div", "first");
    if (crown.length) {
      const stand = el("div", `podium n${Math.min(crown.length, 4)}`, ...crown.slice(0, 6).map((i) => figure(players[i].avatar, "", "win")));
      top.innerHTML = CROWN;
      top.append(stand);
    }
    if (label) top.append(el("small", "", label));
    top.append(el("h2", "", title), el("p", "", sub));
    const list = el("ol", "", ...standings.map((r) => {
      const p = players[r.seat];
      return el("li", `${r.place === 1 && s.winners.length ? "top" : ""}${r.seat === seat ? " me" : ""}`,
        el("b", "", placeText(r, s)),
        // 표정은 모두에게 공개된 승패로만 바뀐다
        face(p, "", !s.winners.length ? "calm" : s.winners.includes(r.seat) ? "win" : "lose"),
        el("span", "", p.name, r.seat === seat && " (나)", p.bot && " NPC"),
        el("em", "", r.note));
    }));
    const cheers = el("div", "cheers", ...CHEERS.map(([id, face, words]) => {
      const b = button(face, "", () => send("talk", { emote: id }));
      b.setAttribute("aria-label", words);
      return b;
    }));
    box.replaceChildren(...[el("p", "over", `${info(s.game_id).title} 끝`), top, players.length > 1 && list, gift(), players.length > 1 && cheers,
      el("div", "actions", ...buttons(), button("판 다시 보기", "plain", hide))].filter(Boolean));
  }
  function show(s, delay = 0) {
    hide();
    timer = setTimeout(() => {
      box = el("section", "finish");
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-label", "게임 결과");
      document.body.append(box);
      draw(s());
      if (delay) sfx("good");
    }, delay);
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") hide(); });
  return { show, draw, hide };
}
