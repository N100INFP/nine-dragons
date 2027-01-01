import { el, button } from "/static/ui.js";
import { sfx, pop, calm } from "/static/fx.js";
import { mountStones, sideOf } from "./stones.js";
import { legal, group, around } from "./rules.js";
import { guessDead } from "./ai.js";

export const width = 720;
export const rules = `<ul>
<li>흑부터 번갈아 한 개씩 놓아요. 빈 곳을 내 돌로 둘러싸면 내 집이 되고, 집이 더 많은 쪽이 이겨요.</li>
<li>상대 돌의 상하좌우 빈 길(활로)을 모두 막으면 따내요. 따낸 돌 하나는 한 집이에요. 활로가 없는 자리에는 둘 수 없지만, 거기 두어서 상대를 따내면 괜찮아요.</li>
<li><b>패</b>: 서로 한 개씩 되따내는 자리는 다른 곳에 한 번 둔 뒤에 따낼 수 있어요. 빨간 네모로 보여요.</li>
<li>더 둘 곳이 없으면 <b>쉬기</b>. 둘이 이어서 쉬면 계가를 해요. 죽은 돌을 눌러 표시하고, 둘 다 동의하면 집을 세요. 생각이 다르면 이어서 둘 수 있어요.</li>
<li>백은 나중에 두므로 덤 6집 반을 받아요. 접바둑은 흑이 돌을 먼저 깔고, 덤은 반 집이에요.</li>
<li>휴대폰: 놓을 자리를 누르고, 손가락을 끌어 맞춘 다음 <b>착수</b>를 눌러요. 컴퓨터: 자리를 바로 눌러요.</li>
<li>누르고 있으면 힘이 모여요. 게이지가 높을 때 떼면 돌을 힘껏 내리쳐요. 승부에는 영향이 없어요.</li></ul>`;

const num = (n) => (n % 1 ? `${Math.floor(n)}집 반` : `${n}집`);
export function mount(root, api) {
  let sheet = null;
  const cfg = {
    illegal: (v, i, color) => legal(v, i, color),
    info(v, seat) {
      const c = sideOf(v, seat), box = el("span", "", `${c ? "백" : "흑"} · 따낸 돌 `);
      box.append(el("b", "", v.caps[c]));
      return box;
    },
    // 내 수로 단수가 된 상대 돌
    proud(v, i, color) {
      const out = new Set();
      for (const n of around(v.size, i)) {
        if (v.board[n] !== `${1 - color}` || out.has(n)) continue;
        const g = group(v.board, v.size, n);
        if (g.edge.size === 1) g.stones.forEach((x) => out.add(x));
      }
      return [...out].slice(0, 12);
    },
    status(v, room, me) {
      if (v.over) {
        const who = room.players[room.winners[0]]?.name;
        if (v.reason === "resign") return `기권으로 ${who}님이 이겼어요.`;
        const [b, w] = v.score.total;
        return `${who}님이 ${num(Math.abs(b - w))} 차이로 이겼어요.`;
      }
      if (v.scoring) return me === null ? "죽은 돌을 확인하고 있어요." : v.agreed[me] ? "상대가 확인하고 있어요." : "죽은 돌을 눌러 표시해 주세요.";
      const passed = v.passes ? "상대가 쉬었어요. " : "";
      return v.turn === me ? `${passed}내 차례예요.` : `${room.players[v.turn].name}님이 생각하고 있어요.`;
    },
    tools(v, room) {
      const me = room.seat;
      if (v.scoring) {
        const agree = button(v.agreed[me] ? "동의했어요" : "이대로 계가", "primary", () => api.act({ type: "agree", dead: v.dead }));
        agree.disabled = v.agreed[me];
        return [agree, button("이어서 두기", "plain", () => api.act({ type: "resume" }))];
      }
      const pass = button("쉬기", "plain small", async () => {
        pass.disabled = true;
        const dead = v.passes ? await guessDead(v) : [];
        if (!(await api.act({ type: "pass", dead }))) pass.disabled = false;
      });
      pass.disabled = v.turn !== me;
      return [pass];
    },
    tap(v, i) {
      if (v.board[i] !== "." && !v.over && root.dataset.seated) api.act({ type: "dead", at: i });
    },
    paint(v, ui, { first, prev, ms }) {
      if (!first && !v.over && v.passes > prev.passes) { sfx("whoosh"); pop(ui.seats[prev.turn].bar, 1.05); }
      if (v.ko !== null) ui.marks.append(ui.place(el("i", "ko"), v.ko));
      const dead = new Set(v.dead);
      for (let i = 0; i < v.board.length; i++) ui.cell(i)?.classList.toggle("dead", dead.has(i));
      sheet?.remove();
      sheet = null;
      if (!v.scoring) return 0;
      // 집은 판 가운데서부터 번지듯 채워진다
      const fresh = !first && !calm() && !prev.scoring, final = !first && !calm() && v.over && !prev.over;
      let far = 0;
      [...v.score.land].forEach((c, i) => {
        if (c === ".") return;
        const m = ui.place(el("i", `land ${c === "0" ? "black" : "white"}`), i);
        if (fresh || final || (prev && prev.score?.land[i] !== c && !first)) {
          const d = Math.hypot((i % v.size) - v.size / 2, Math.floor(i / v.size) - v.size / 2) / v.size;
          const wait = fresh || final ? d * 900 : 0;
          far = Math.max(far, wait);
          m.classList.add("new");
          m.style.animationDelay = `${wait}ms`;
        }
        ui.marks.append(m);
      });
      if (!first && !fresh && !final && prev.dead.length !== v.dead.length) sfx("pick");
      if (!v.over) return fresh ? 900 : 0;
      return count(v, ui, final, ms + far + 250);
    },
  };
  // 집, 따낸 돌, 덤을 한 줄씩 세어 올린다
  function count(v, ui, animate, delay) {
    const { area, prisoners, total } = v.score, komi = v.komi === 0.5 ? "반 집" : num(v.komi);
    const row = (name, a, b) => el("tr", "", el("th", "", name), el("td", "", a), el("td", "", b));
    const rows = [row("집", area[0], area[1]), row("따낸 돌", prisoners[0], prisoners[1]), row("덤", "", komi), row("합계", num(total[0]), num(total[1]))];
    sheet = el("table", "count", el("thead", "", el("tr", "", el("th"), el("th", "", "흑"), el("th", "", "백"))), el("tbody", "", ...rows));
    root.append(sheet);
    if (!animate) return 0;
    const text = ui.status.textContent;
    ui.status.textContent = "집을 세고 있어요…";
    rows.forEach((r, k) => {
      r.style.visibility = "hidden";
      setTimeout(() => {
        if (!ui.alive()) return;
        r.style.visibility = "";
        sfx(k === 3 ? "slam" : "coin", 0.4);
        pop(r, k === 3 ? 1.12 : 1.05);
        if (k === 3) ui.status.textContent = text;
      }, delay + k * 380 + (k === 3 ? 250 : 0));
    });
    return delay + 3 * 380 + 250 + 500;
  }
  const table = mountStones(root, api, cfg);
  return { ...table, update(v, room) { root.dataset.seated = room.seat === null ? "" : "1"; return table.update(v, room); } };
}
