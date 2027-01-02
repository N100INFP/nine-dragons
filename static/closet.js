// 꾸미기 창: 생김새, 옷장, 선물상자, 선물과 거래. 뽑기와 가진 옷은 모두 서버(wardrobe.py)가 정하고 여기서는 보여 주기만 한다.
import { el, button } from "./ui.js";
import { figure, face, avatarUrl, parse } from "./avatar.js";
import { looks } from "./avatar-picker.js";
import { DYES } from "./clothes.js";
import { sfx, buzz, pop, calm, wait } from "./fx.js";

const DYEABLE = ["common", "fine"];
const LIGHT = { common: "#f4eedf", fine: "#8fd6a4", rare: "#7fb8f2", epic: "#c79bf0", legend: "#ffd45e" };
const SHADES = Object.entries(DYES).flatMap(([id, [family, ...shades]]) => shades.map(([name, color], i) => ({ id: id + (i + 1), name: `${family} ${name}`, color })));
export const BOX = `<svg viewBox="0 0 160 150" aria-hidden="true"><ellipse cx="80" cy="140" rx="58" ry="8" fill="#0003"/><g class="base"><path d="M26 66h108v62q0 10-10 10H36q-10 0-10-10z" fill="#ef8f78"/><path d="M26 66h108v12H26z" fill="#d67460"/><path d="M68 66h24v72H68z" fill="#fff0c9"/></g><g class="lid"><path d="M18 44q0-8 8-8h108q8 0 8 8v18q0 6-6 6H24q-6 0-6-6z" fill="#f5a58f"/><path d="M68 36h24v32H68z" fill="#fff6dd"/><path d="M80 36C52 40 34 26 44 12c12-12 32 4 36 24 4-20 24-36 36-24 10 14-8 28-36 24z" fill="#f6c445"/><path d="M76 34C62 34 50 26 54 20c6-4 18 6 22 14zM84 34c14 0 26-8 22-14-6-4-18 6-22 14z" fill="#d99a2b"/><ellipse cx="80" cy="35" rx="9" ry="8" fill="#ffdf85"/></g></svg>`;

/** 상자를 그린 단추나 그림. */
export function giftBox(tag = "div", cls = "") {
  const box = el(tag, `giftbox ${cls}`);
  if (tag === "button") box.type = "button";
  box.innerHTML = BOX;
  return box;
}
const thumb = (code) => { const i = el("img", "thumb"); i.alt = ""; i.src = avatarUrl(code, true, "still"); return i; };
const pressed = (b, on) => (b.setAttribute("aria-pressed", on), b);

export function setupCloset({ account, call, open, close, toast, drawn }) {
  let book = null;   // {items, rarities, slots}
  let data = null;   // {boxes, yarn, clothes, outfit, offers, rare_in, legend_in}
  let partner = null; // 대기방에서 고른 상대 {pid, name}
  const kind = (id) => book.rarities[book.items[id].rarity][0];
  const ask = async (path, body) => {
    const reply = await call(path, body);
    if (reply.closet) { data = reply.closet; account.boxes = data.boxes; }
    if (reply.me) drawn(reply);
    account.offers = data?.offers ?? [];
    account.onCloset?.();
    return reply;
  };
  async function ready() {
    book ??= await call("catalog").then((r) => (r.items ? r : null));
    const reply = await ask("closet");
    if (book && reply.closet) return true;
    open(el("h2", "", "꾸미기"), el("p", "", reply.error ?? "지금은 열 수 없어요."), button("닫기", "primary", close));
    return false;
  }
  const base = () => account.me.avatar.split(".").slice(0, 5).join(".");
  const dress = (outfit) => [base(), ...Object.entries(outfit).map(([slot, [item, dye]]) => `${slot}=${item}${dye ? `:${dye}` : ""}`)].join(".");

  /* 창의 틀: 무대와 윗단추 */
  const stage = el("div", "dresser");
  function show(code, state = "calm", moved = false) {
    const doll = figure(code, "", state);
    stage.replaceChildren(doll, el("b", "", account.me.nick));
    if (moved) pop(doll, 1.06);
  }
  const TABS = [["looks", "생김새"], ["wear", "옷장"], ["box", "선물상자"], ["deal", "선물·거래"]];
  const views = { looks: drawLooks, wear: drawWear, box: drawBox, deal: drawDeal };
  const page = (tab, ...parts) => open(
    el("div", "tabs", ...TABS.map(([id, name]) => pressed(button(name + (id === "box" && data.boxes ? ` ${data.boxes}` : id === "deal" && data.offers.length ? ` ${data.offers.length}` : ""), "tab", () => views[id]()), id === tab))), ...parts);
  async function start(tab = "looks") { if (account.me && await ready()) views[tab](); }

  function drawLooks() {
    page("looks", stage, ...looks(account.me, {
      show, close,
      async save(avatar) {
        const reply = await call("avatar", { avatar });
        if (!reply.me) return reply.error ?? "지금은 할 수 없어요.";
        drawn(reply);
        close();
        toast("새 모습으로 바꿨어요.");
      },
    }));
  }

  /* 옷장 */
  function drawWear(slot = "hat") {
    const trying = structuredClone(data.outfit);  // 입어 보는 중인 옷차림
    const grid = el("div", "rack"), dyes = el("div", "dyes"), words = el("p", "picked"), error = el("p", "error"), tabs = el("div", "pills six");
    error.setAttribute("role", "alert");
    const mine = () => Object.fromEntries(Object.entries(trying).filter(([, [id]]) => data.clothes[id]));
    const done = button("이 옷차림으로", "primary", async () => {
      done.disabled = true;
      const reply = await ask("wear", { outfit: JSON.stringify(mine()) });
      done.disabled = false;
      if (reply.error) { error.textContent = reply.error; return; }
      sfx("good");
      close();
      toast("새 옷으로 갈아입었어요.");
    });
    function put(id) {
      if (trying[slot]?.[0] === id) delete trying[slot];
      else {
        trying[slot] = [id, null];
        if (slot === "suit") { delete trying.top; delete trying.bottom; }
        if (slot === "top" || slot === "bottom") delete trying.suit;
      }
      draw(true);
    }
    function draw(moved) {
      show(dress(trying), "calm", moved);
      tabs.replaceChildren(...Object.entries(book.slots).map(([id, name]) => pressed(button(name, "pill", () => { slot = id; draw(false); }), id === slot)));
      const list = Object.entries(book.items).filter(([, i]) => i.slot === slot);
      list.sort((a, b) => !!data.clothes[b[0]] - !!data.clothes[a[0]]);
      grid.replaceChildren(...list.map(([id, item]) => {
        const n = data.clothes[id] ?? 0;
        const b = button("", `cloth ${item.rarity}${n ? "" : " none"}`, () => put(id));
        b.append(thumb(dress({ [slot]: [id, null] })), el("small", "", item.name), el("i", "", n ? (n > 1 ? `${kind(id)} ×${n}` : kind(id)) : `${kind(id)} · 아직 없음`));
        return pressed(b, trying[slot]?.[0] === id);
      }));
      const [id, dye] = trying[slot] ?? [], item = book.items[id];
      const price = item && book.rarities[item.rarity][3];
      words.textContent = item ? `${item.name} · ${kind(id)}` : slot === "top" || slot === "bottom" ? "흰 난닝구와 반바지" : "비워 두었어요";
      dyes.replaceChildren();
      if (item && !data.clothes[id]) {
        const b = button(`실타래 ${price}개로 바꾸기`, "primary", async () => {
          b.disabled = true;
          const reply = await ask("exchange", { item: id });
          if (reply.error) { error.textContent = reply.error; b.disabled = false; return; }
          sfx("good");
          draw(true);
        });
        b.disabled = data.yarn < price;
        dyes.append(el("p", "note", `입어 보는 중이에요. 내 실타래는 ${data.yarn}개예요.`), b);
      } else if (item && DYEABLE.includes(item.rarity)) {
        const paint = (d) => () => { trying[slot] = [id, d]; draw(true); };
        dyes.append(pressed(button("원래 색", "pill", paint(null)), !dye), ...SHADES.map((s) => {
          const b = button("", "shade", paint(s.id));
          b.style.setProperty("--c", s.color);
          b.setAttribute("aria-label", s.name);
          return pressed(b, dye === s.id);
        }));
      }
      error.textContent = "";
    }
    draw(false);
    page("wear", stage, words, dyes, tabs, grid, error, el("p", "note", `실타래 ${data.yarn}개. 같은 옷은 두 벌까지 갖고, 더 나오면 실타래가 돼요.`),
      el("div", "buttons dressed", button("닫기", "plain", close), done));
  }

  /* 선물상자 */
  function odds() {
    const d = el("details", "odds", el("summary", "", "나오는 확률과 받는 법"));
    const rows = Object.values(book.rarities).map(([name, percent, yarn, price]) => el("tr", "", ...[name, `${percent}%`, `${yarn}개`, `${price}개`].map((c) => el("td", "", c))));
    d.append(el("table", "", el("thead", "", el("tr", "", ...["등급", "확률", "겹치면", "바꾸기"].map((c) => el("th", "", c)))), el("tbody", "", ...rows)),
      el("p", "note", "희귀 이상은 8상자 안에, 전설은 50상자 안에 반드시 나와요. 겹치면은 이미 두 벌이 있을 때 받는 실타래, 바꾸기는 원하는 옷으로 바꿀 때 드는 실타래예요."),
      el("p", "note", "판을 끝까지 하면 20분 이하 게임은 1개, 50분 이하는 2개, 더 긴 게임은 3개를 받아요. 지면 하나 적지만 1개는 꼭 받아요. 2분 안에 끝난 판, 혼자 한 판, 2단계 이하 NPC가 낀 NPC와의 판에는 없어요."));
    return d;
  }
  function drawBox() {
    const has = data.boxes > 0, box = giftBox("button", has ? "ready" : "empty");
    box.setAttribute("aria-label", "상자 열기");
    box.disabled = !has;
    box.onclick = () => openBox();
    page("box", el("div", "boxstage", box, el("b", "", has ? "상자를 눌러 열어 보세요" : "지금은 상자가 없어요")),
      el("p", "count", `가진 상자 ${data.boxes}개 · 실타래 ${data.yarn}개`),
      el("p", "note", `희귀 이상은 ${data.rare_in}상자 안에, 전설은 ${data.legend_in}상자 안에 꼭 나와요.`), odds(), button("닫기", "plain", close));
  }
  /** 빛덩어리들이 상자에서 튀어 올라 흩어진다. */
  function orbs(place, color, n, ms) {
    for (let i = 0; i < n; i++) {
      const o = el("i", "orb"), side = (Math.random() - 0.5) * 300, up = 120 + Math.random() * 130, size = 8 + Math.random() * 18;
      o.style.cssText = `width:${size}px;height:${size}px;--c:${i % 4 ? color : "#fffbe8"}`;
      place.append(o);
      o.animate([{ transform: "translate(-50%,0) scale(.3)", opacity: 0 }, { transform: `translate(calc(-50% + ${side * 0.6}px),${-up}px) scale(1.15)`, opacity: 1, offset: 0.45, easing: "ease-in" },
        { transform: `translate(calc(-50% + ${side}px),${-up * 0.35}px) scale(.2)`, opacity: 0 }], { duration: ms * (0.7 + Math.random() * 0.5), delay: Math.random() * ms * 0.25, easing: "cubic-bezier(.1,.7,.3,1)", fill: "both" }).finished.then(() => o.remove(), () => {});
    }
  }
  async function openBox() {
    const box = giftBox("div", "ready"), place = el("div", "boxstage opening", box);
    open(place);
    const began = performance.now(), reply = await ask("open");
    if (reply.error) { toast(reply.error); if (data) drawBox(); else close(); return; }
    const { item, yarn, new: fresh } = reply.got, { rarity } = book.items[item], color = LIGHT[rarity];
    const big = { common: 0, fine: 0, rare: 1, epic: 2, legend: 3 }[rarity];
    place.style.setProperty("--c", color);
    if (!calm()) {
      let skip;
      const tapped = new Promise((done) => (skip = done));
      place.onclick = skip;
      const rest = (ms) => Promise.race([wait(ms), tapped]);
      // 등급이 높을수록 오래 들썩이고 빛이 크게 튄다. 일반은 1초, 전설은 3초쯤
      box.classList.add("shaking");
      sfx("tap");
      await rest(Math.max(0, [250, 600, 900, 1500][big] - (performance.now() - began)));
      box.classList.remove("shaking");
      box.classList.add("opened");
      place.classList.add(`lit${big}`);
      sfx(big ? "win" : "good");
      buzz(big ? [30, 40, 80] : 30);
      orbs(place, color, [14, 24, 34, 54][big], [650, 900, 1100, 1500][big]);
      await rest([600, 850, 1000, 1400][big]);
    }
    result(item, yarn, fresh, rarity);
  }
  function result(item, yarn, fresh, rarity) {
    const { slot, name } = book.items[item], outfit = { ...data.outfit, [slot]: [item, null] };
    if (slot === "suit") { delete outfit.top; delete outfit.bottom; }
    if (slot === "top" || slot === "bottom") delete outfit.suit;
    const doll = figure(dress(outfit), "", "win"), place = el("div", `boxstage got ${rarity}`, doll);
    place.style.setProperty("--c", LIGHT[rarity]);
    const next = data.boxes ? button(`다음 상자 열기 (${data.boxes})`, "plain", openBox) : button("닫기", "plain", close);
    const put = button("입기", "primary", async () => {
      put.disabled = true;
      const answer = await ask("wear", { outfit: JSON.stringify(outfit) });
      if (answer.error) { toast(answer.error); put.disabled = false; return; }
            sfx("good");
      put.textContent = "입었어요 ✓";
      keep.remove();
    });
    const keep = button("넣어 두기", "plain", () => drawBox());
    open(place, el("p", `tier ${rarity}`, kind(item)), el("h2", "gotname", name),
      el("p", "count", yarn ? `이미 두 벌이 있어서 실타래 ${yarn}개를 받았어요.` : fresh ? "처음 얻은 옷이에요!" : "두 번째 벌이에요. 선물하거나 거래할 수 있어요."),
      el("div", "buttons", keep, put), next);
    pop(doll, 1.12);
  }

  /* 선물과 거래 */
  const bundleText = ({ items, boxes }) => [...Object.entries(items).map(([id, n]) => `${book.items[id].name}${n > 1 ? ` ×${n}` : ""}`), boxes && `선물상자 ${boxes}개`].filter(Boolean).join(", ");
  function goods({ items, boxes }) {
    return el("div", "goods", ...Object.entries(items).map(([id, n]) => el("span", `cloth ${book.items[id].rarity}`, thumb(dress({ [book.items[id].slot]: [id, null] })), el("small", "", book.items[id].name), el("i", "", n > 1 ? `${kind(id)} ×${n}` : kind(id)))),
      boxes > 0 && el("span", "cloth", giftBox(), el("small", "", "선물상자"), el("i", "", `${boxes}개`)));
  }
  const answer = (o, yes) => async () => {
    const reply = await ask("answer", { id: o.id, yes: yes ? "yes" : "no" });
    if (reply.error) { toast(reply.error); await ask("closet"); } else { toast(reply.done ? "거래했어요!" : o.mine ? "거래를 거두었어요." : "거래를 거절했어요."); if (reply.done) sfx("good"); }
    drawDeal();
  };
  function drawDeal() {
    const parts = data.offers.map((o) => el("section", "offer", el("h3", "", o.mine ? `${o.name}님의 답을 기다려요` : `${o.name}님의 거래 제안`),
      el("p", "", o.mine ? "내가 줄 것" : "내가 받을 것"), goods(o.give), el("p", "", o.mine ? "내가 받을 것" : "내가 줄 것"), goods(o.want),
      el("div", "buttons", o.mine ? button("거두기", "plain", answer(o, false)) : button("거절", "plain", answer(o, false)), !o.mine && button("받아들이기", "primary", answer(o, true)))));
    const people = account.neighbors?.() ?? [];
    page("deal", ...parts, el("h3", "", "누구에게?"), people.length ? el("div", "people", ...people.map((p) => {
      const b = button("", "animal", () => pick(p));
      b.append(face(p), el("small", "", p.name));
      return b;
    })) : el("p", "note", "같은 대기방에 있는 사람에게 옷과 상자를 선물하거나, 서로 바꿀 수 있어요."), button("닫기", "plain", close));
  }
  async function pick(p, trade = false) {
    partner = p;
    const reply = trade ? await call("shelf", { pid: p.pid }) : { shelf: null };
    if (reply.error) { toast(reply.error); return; }
    const give = { items: {}, boxes: 0 }, want = { items: {}, boxes: 0 };
    const error = el("p", "error"), sum = el("p", "count");
    error.setAttribute("role", "alert");
    const shelf = (from, chosen) => {
      const box = el("div", "goods");
      const draw = () => {
        // 누를 때마다 하나씩 늘고, 가진 만큼 고른 뒤에는 0으로 돌아간다
        const cell = (rarity, picture, name, has, n, set) => {
          const b = button("", `cloth ${rarity}`, () => { set((n + 1) % (has + 1)); draw(); });
          b.append(picture, el("small", "", name), el("i", "", n ? `${n} / ${has} 고름` : `${has}개 있음`));
          return pressed(b, n > 0);
        };
        box.replaceChildren(...Object.entries(from.clothes).map(([id, has]) => cell(book.items[id].rarity, thumb(dress({ [book.items[id].slot]: [id, null] })), book.items[id].name, has, chosen.items[id] ?? 0,
          (n) => { if (n) chosen.items[id] = n; else delete chosen.items[id]; })),
          ...(from.boxes ? [cell("", giftBox(), "선물상자", from.boxes, chosen.boxes, (n) => (chosen.boxes = n))] : []));
        if (!box.children.length) box.append(el("p", "note", "아직 줄 수 있는 것이 없어요."));
        sum.textContent = trade ? `${bundleText(give) || "…"} ↔ ${bundleText(want) || "…"}` : bundleText(give) ? `${p.name}님에게 ${bundleText(give)}` : "";
      };
      draw();
      return box;
    };
    const go = button(trade ? "거래 제안하기" : "선물하기", "primary", async () => {
      go.disabled = true;
      error.textContent = "";
      const answer = await ask(trade ? "offer" : "gift", { pid: p.pid, give: JSON.stringify(give), want: JSON.stringify(want) });
      go.disabled = false;
      if (answer.error) { error.textContent = answer.error; return; }
      sfx("good");
      toast(trade ? `${answer.to}님에게 거래를 제안했어요.` : `${answer.to}님에게 선물했어요.`);
      close();
    });
    page("deal", el("div", "partner", face(p), el("b", "", `${p.name}님에게`)),
      el("div", "pills", pressed(button("선물하기", "pill", () => pick(p, false)), !trade), pressed(button("거래하기", "pill", () => pick(p, true)), trade)),
      el("h3", "", "내가 줄 것"), shelf(data, give), ...(trade ? [el("h3", "", "내가 받을 것"), shelf(reply.shelf, want)] : []), sum, error,
      el("div", "buttons dressed", button("뒤로", "plain", () => drawDeal()), go));
  }
  return {
    start, refresh: () => ask("closet"),
    openBoxes: async () => { if (account.me && await ready()) { if (data.boxes) openBox(); else drawBox(); } },
    dealWith: async (p) => { if (account.me && await ready()) pick(p); },
    /** 선물을 받았을 때 보여 줄 글 */
    async words(got) { book ??= await call("catalog").then((r) => (r.items ? r : null)); return book ? bundleText(got) : "선물"; },
  };
}
