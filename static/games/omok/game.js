import { el } from "/static/ui.js";
import { sfx, pop, buzz, burst, shake, calm } from "/static/fx.js";
import { mountStones, sideOf } from "/static/games/baduk/stones.js";
import { doubleThree, read, threat } from "./rules.js";

export const width = 720;
export const rules = `<ul>
<li>흑부터 번갈아 한 개씩 놓아요. 가로, 세로, 대각선 중 어디로든 다섯 개를 먼저 이으면 이겨요. 여섯 개 이상 이어도 이겨요.</li>
<li><b>쌍삼 금지</b>(대기실에서 끌 수 있어요): 열린 3을 한 번에 두 개 만드는 자리에는 흑도 백도 둘 수 없어요. 다섯이 되는 자리라면 괜찮아요.</li>
<li>휴대폰: 놓을 자리를 누르고, 손가락을 끌어 맞춘 다음 <b>착수</b>를 눌러요. 컴퓨터: 자리를 바로 눌러요.</li>
<li>누르고 있으면 힘이 모여요. 게이지가 높을 때 떼면 돌을 힘껏 내리쳐요. 승부에는 영향이 없어요.</li>
<li>무르기는 상대가 허락해야 해요.</li></ul>`;

export const cfg = {
  illegal: (v, i, color) => (v.samsam && doubleThree(read(v.board), i, color + 1) ? "쌍삼이라 둘 수 없어요." : ""),
  info: (v, seat) => (sideOf(v, seat) ? "백" : "흑"),
  status(v, room, me) {
    if (v.over) {
      if (v.reason === "full") return "판이 가득 찼어요. 비겼어요!";
      const who = room.players[room.winners[0]]?.name;
      return v.reason === "resign" ? `기권으로 ${who}님이 이겼어요.` : `다섯 개! ${who}님이 이겼어요.`;
    }
    return v.turn === me ? "내 차례예요. 놓을 자리를 골라요." : `${room.players[v.turn].name}님이 생각하고 있어요.`;
  },
  proud: (v, i) => threat(read(v.board), i)?.stones ?? [],
  // 이긴 다섯 개가 차례로 빛난다
  paint(v, ui, { first, ms }) {
    if (!v.line) return 0;
    const text = ui.status.textContent, quick = first || calm();
    if (!quick) ui.status.textContent = "";
    v.line.forEach((i, k) => setTimeout(() => {
      if (!ui.alive()) return;
      const s = ui.cell(i);
      s.classList.add("five");
      if (quick) { if (!k) strike(v, ui); return; }
      s.animate([{ transform: "translate(-50%,-50%) scale(1)" }, { transform: "translate(-50%,-50%) scale(1.4)" }, { transform: "translate(-50%,-50%) scale(1)" }], 320);
      sfx("tick", 0.2 + k * 0.2);
      buzz(15);
      if (k < v.line.length - 1) return;
      setTimeout(() => {
        if (!ui.alive()) return;
        strike(v, ui);
        ui.status.textContent = text;
        pop(ui.status);
        setTimeout(() => { if (ui.alive()) { sfx("slam", 1); shake(ui.board, 0.9); burst(s, { count: 22, spread: 120 }); } }, 280);
      }, 200);
    }, quick ? 0 : ms + 250 + k * 170));
    return quick ? 0 : ms + 250 + v.line.length * 170 + 1000;
  },
};
// 다섯을 꿰는 붉은 줄
function strike(v, ui) {
  const box = document.createElementNS("http://www.w3.org/2000/svg", "svg"), at = (i) => [(i % v.size) + 0.5, Math.floor(i / v.size) + 0.5];
  const [x1, y1] = at(v.line[0]), [x2, y2] = at(v.line.at(-1));
  box.setAttribute("class", "strike");
  box.setAttribute("viewBox", `0 0 ${v.size} ${v.size}`);
  box.innerHTML = `<line pathLength="1" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  ui.marks.append(box);
}
export const mount = (root, api) => mountStones(root, api, cfg);
