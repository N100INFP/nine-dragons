// 살랑 언덕의 그림. 개 얼굴은 look = [귀, 털색, 둘째 색, 무늬, 특징]으로 그 자리에서 그린다.
const INK = "#3a2a26";
const EARS = {
  up: (c) => `<path d="M24 42 25 9q13 5 22 20ZM76 42 75 9q-13 5-22 20Z" fill="${c}"/><path d="M29 32l1-14q6 4 9 10ZM71 32l-1-14q-6 4-9 10Z" fill="#eab0a0" opacity=".75"/>`,
  bat: (c) => `<path d="M26 45Q6 24 17 7q16 2 27 22ZM74 45Q94 24 83 7 67 9 56 29Z" fill="${c}"/><path d="M27 35q-10-11-6-20 9 4 15 14ZM73 35q10-11 6-20-9 4-15 14Z" fill="#eab0a0" opacity=".8"/>`,
  semi: (c) => `<path d="M25 40 24 17l12-5 12 18ZM75 40l1-23-12-5-12 18Z" fill="${c}"/><path d="M24 17l12-5-3 14ZM76 17l-12-5 3 14Z" fill="#0003"/>`,
  button: (c) => `<path d="M26 37 24 22q12-8 22 6L31 41ZM74 37l2-15q-12-8-22 6l15 13Z" fill="${c}"/><path d="M24 22q12-8 22 6L31 41Zm52 0q-12-8-22 6l15 13Z" fill="#0002"/>`,
  fold: (c) => `<path d="M28 38 15 27q12-9 28 1ZM72 38l13-11q-12-9-28 1Z" fill="${c}"/>`,
  flop: () => "", long: () => "",
};
const HANG = {
  flop: (c) => `<path d="M31 25Q12 24 12 45q0 17 9 17 8-1 11-22ZM69 25q19-1 19 20 0 17-9 17-8-1-11-22Z" fill="${c}"/><path d="M31 25Q12 24 12 45q0 17 9 17 8-1 11-22ZM69 25q19-1 19 20 0 17-9 17-8-1-11-22Z" fill="#0002"/>`,
  long: (c) => `<path d="M31 27Q9 30 9 57q0 27 12 27 11-2 12-41ZM69 27q22 3 22 30 0 27-12 27-11-2-12-41Z" fill="${c}"/><path d="M31 27Q9 30 9 57q0 27 12 27 11-2 12-41ZM69 27q22 3 22 30 0 27-12 27-11-2-12-41Z" fill="#0002"/>`,
};
const ring = (n, r, size, cy = 54, k = 1) => Array.from({ length: n }, (_, i) => {
  const t = (i / n) * Math.PI * 2;
  return `<circle cx="${(50 + Math.cos(t) * r).toFixed(1)}" cy="${(cy + Math.sin(t) * r * k).toFixed(1)}" r="${size}"/>`;
}).join("");

export function face([ear, coat, second, pattern, extra], asleep = false) {
  const flat = extra === "flat", slim = extra === "slim", rx = slim ? 24 : flat ? 32 : 29;
  const head = `M50 21C${50 + rx * 0.8} 21 ${50 + rx} 36 ${50 + rx} 52C${50 + rx} 74 ${slim ? 61 : 66} 87 50 87S${50 - rx} 74 ${50 - rx} 52C${50 - rx} 36 ${50 - rx * 0.8} 21 50 21Z`;
  let out = "";
  if (extra === "puff") out += `<g fill="${coat}">${ring(14, 34, 10)}</g><g fill="#0000000d">${ring(14, 34, 10)}</g>`;
  if (extra === "fluff") out += `<path d="M50 96 38 92l-9 2-3-9-9-4 2-10-6-8 7-7 0-9h60l0 9 7 7-6 8 2 10-9 4-3 9-9-2Z" fill="${pattern === "blaze" || pattern === "tri" || pattern === "mask" ? second : coat}"/>`;
  out += EARS[ear](coat);
  if (extra === "tufts") out += `<path d="M17 8q-13 10-8 32l17 4ZM83 8q13 10 8 32l-17 4Z" fill="${coat}"/>`;
  out += `<path d="${head}" fill="${coat}"/>`;
  const on = {
    blaze: `<path d="M50 21q-7 14-7 27-16 4-14 22 5 17 21 17t21-17q2-18-14-22 0-13-7-27Z" fill="${second}"/>`,
    tri: `<path d="M50 21q-5 14-5 27-13 6-11 22 5 17 16 17t16-17q2-16-11-22 0-13-5-27Z" fill="${second}"/><path d="M27 60q6-4 9 2 0 12 4 20-10-6-13-22ZM73 60q-6-4-9 2 0 12-4 20 10-6 13-22Z" fill="#b8622d"/><circle cx="37" cy="39" r="4" fill="#b8622d"/><circle cx="63" cy="39" r="4" fill="#b8622d"/>`,
    mask: `<path d="M22 56q8-8 17-3 3-7 11-7t11 7q9-5 17 3-2 31-28 31T22 56Z" fill="${second}"/><circle cx="38" cy="39" r="4.5" fill="${second}"/><circle cx="62" cy="39" r="4.5" fill="${second}"/>`,
    muzzle: `<ellipse cx="50" cy="69" rx="17" ry="17" fill="${second}"/>`,
    dark: `<path d="M50 52q17 0 17 17T50 87 33 69t17-17Z" fill="${second}"/><ellipse cx="38" cy="50" rx="8" ry="7" fill="${second}" opacity=".5"/><ellipse cx="62" cy="50" rx="8" ry="7" fill="${second}" opacity=".5"/>`,
    tan: `<path d="M33 66q6-7 17-3 11-4 17 3-1 20-17 21-16-1-17-21Z" fill="${second}"/><circle cx="38" cy="39" r="4" fill="${second}"/><circle cx="62" cy="39" r="4" fill="${second}"/>`,
    half: `<path d="M50 21q22 0 28 20-3 18-9 28-6 18-19 18T31 69Q24 60 34 48q10-8 16-27Z" fill="${second}"/>`,
    patch: `<path d="M50 21q-23 0-28 28 2 26 16 35 5 3 12 3t12-3q8-5 12-16-8-8-14-19-2-16-10-28Z" fill="${second}"/>`,
    spots: `<path d="M50 24q-4 12-4 24-14 6-13 21 4 18 17 18t17-18q1-15-13-21 0-12-4-24Z" fill="${second}" opacity="${second === "#2b2829" ? 0 : 1}"/><g fill="${second === "#2b2829" ? second : coat}"><circle cx="42" cy="78" r="2"/><circle cx="58" cy="76" r="2.4"/><circle cx="34" cy="60" r="2.8"/><circle cx="67" cy="62" r="2.2"/><circle cx="56" cy="30" r="3"/><circle cx="40" cy="31" r="3.6"/><circle cx="70" cy="44" r="2.6"/></g>`,
    crown: `<path d="M50 19q22 0 28 22l1 20-9-17q-8-9-20-9t-20 9l-9 17 1-20q6-22 28-22Z" fill="${second}"/>`,
    beard: "", plain: "",
  };
  out += on[pattern];
  if (extra === "beard" || pattern === "beard") out += `<path d="M34 64q16-8 32 0l4 18-7 0-3 10-6-5-4 8-4-8-6 5-3-10-7 0Z" fill="${second}"/><path d="M30 42l15 2-3-7Zm40 0-15 2 3-7Z" fill="${second}"/>`;
  if (extra === "curl" || extra === "puff" && second === "#fdf7ee") out += `<g fill="${coat}"><circle cx="38" cy="25" r="8"/><circle cx="50" cy="20" r="9"/><circle cx="62" cy="25" r="8"/></g><path d="M34 26q4-6 8 0m4-6q4-6 8 0m4 6q4-6 8 0" fill="none" stroke="#0003" stroke-width="1.6"/>`;
  out += (HANG[ear] ?? (() => ""))(pattern === "crown" ? second : coat);
  if (extra === "silky") out += `<path d="M30 28q-14 26-8 56M70 28q14 26 8 56M36 25q-8 10-9 22M64 25q8 10 9 22" fill="none" stroke="#0002" stroke-width="2.2" stroke-linecap="round"/>`;
  if (extra === "cords") out += `<g stroke="${coat}" stroke-width="7" stroke-linecap="round">${[20, 28, 36, 64, 72, 80].map((x, i) => `<path d="M${x} ${34 - Math.abs(2.5 - i) * -2}V${82 - (i % 2) * 7}"/>`).join("")}</g><g stroke="#8886" stroke-width="1.4">${[24, 32, 68, 76].map((x) => `<path d="M${x} 38V78"/>`).join("")}</g>`;
  const eye = extra === "blue" ? "#5fb0de" : INK, y = flat ? 53 : 51;
  const dx = flat ? 15 : slim ? 11 : 12.5;
  out += asleep
    ? `<path d="M${50 - dx - 5} ${y}q5 5 10 0M${50 + dx - 5} ${y}q5 5 10 0" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`
    : [-1, 1].map((k) => `<circle cx="${50 + k * dx}" cy="${y}" r="5.6" fill="#fff8" /><circle cx="${50 + k * dx}" cy="${y}" r="4.4" fill="${eye}"/>${extra === "blue" ? `<circle cx="${50 + k * dx}" cy="${y}" r="2.2" fill="#1c1c22"/>` : ""}<circle cx="${50 + k * dx + 1.5}" cy="${y - 1.6}" r="1.4" fill="#fff"/>`).join("");
  if (extra === "droopy") out += `<path d="M${50 - dx - 5} 57q5 3 10 0M${50 + dx - 5} 57q5 3 10 0" fill="none" stroke="#0004" stroke-width="1.6"/>`;
  if (extra === "shaggy") out += `<path d="M27 34q8-14 23-14t23 14l-2 17-6-6-4 9-6-9-5 9-5-9-6 9-4-9-6 6Z" fill="${pattern === "half" ? second : coat}"/><path d="M39 32l-2 14M50 30v16M61 32l2 14" stroke="#0002" stroke-width="1.8"/>`;
  const ny = flat ? 61 : 66;
  if (!asleep) out += `<path d="M45 ${ny + 10}q5 3 10 0v7q-5 7-10 0Z" fill="#e8798a"/>`;
  out += `<path d="M50 ${ny}v7m-9 2q5 4 9-1 4 5 9 1" fill="none" stroke="${pattern === "dark" || pattern === "plain" && coat.startsWith("#2") ? "#0009" : INK}" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="50" cy="${ny - 1}" rx="6" ry="4.4" fill="#241a1a"/><ellipse cx="48.4" cy="${ny - 2.4}" rx="1.8" ry="1" fill="#fff9"/>`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true">${out}</svg>`;
}

const svg = (inner, box = "0 0 24 24") => `<svg viewBox="${box}" aria-hidden="true">${inner}</svg>`;
// 간식은 색뿐 아니라 모양으로도 구별된다.
export const TREAT = [
  svg('<path d="M7.6 13.6 13.6 7.6a3 3 0 1 1 4.7-2.6 3 3 0 1 1-2.4 4.9l-6 6a3 3 0 1 1-4.8 2.5 3 3 0 1 1 2.5-4.8Z" fill="#fff6df" stroke="#a58a5c" stroke-width="1.3"/>'),
  svg('<path d="M3 15C3 8 11 4 18 4c4 0 4 4 2 8-3 6-8 8-12 8-3 0-5-2-5-5Z" fill="#c1557c" stroke="#7d2d4e" stroke-width="1.3"/><path d="M9 11l2 1m3-4 2 1m-6 7 2-1" stroke="#f3a9c0" stroke-width="1.4" stroke-linecap="round"/>'),
  svg('<path d="M4 8q4-5 8-2t8-1v11q-4 4-8 1t-8 2Z" fill="#b14a34" stroke="#6b2418" stroke-width="1.3"/><path d="M7 9q3-2 5 0t5 0M7 14q3-2 5 0t5 0" fill="none" stroke="#f0a184" stroke-width="1.4"/>'),
];
export const HEART = svg('<path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13Z" fill="#ff7d87"/>');
export const COUPON = svg('<rect x="2" y="5" width="20" height="14" rx="2" fill="#fff3cf" stroke="#b98d35" stroke-width="1.3"/><path d="m3 6 9 7 9-7" fill="none" stroke="#b98d35" stroke-width="1.3"/>');
const wood = "#b57b45";
export const TOY = {
  seesaw: '<path d="M50 48 36 82h28Z" fill="#d85e4a"/><path d="M8 66 92 32" stroke="#e7ae49" stroke-width="9" stroke-linecap="round"/>',
  tunnel: '<path d="M12 80V52a38 32 0 0 1 76 0v28Z" fill="#4e8fbd"/><path d="M30 80V56a20 19 0 0 1 40 0v24Z" fill="#1e3442"/><path d="M20 38l10 8m50-8-10 8M50 20v14" stroke="#9ed0ef" stroke-width="5"/>',
  bowl: '<path d="M14 48h72l-10 32H24Z" fill="#4e8fbd"/><ellipse cx="50" cy="48" rx="36" ry="10" fill="#bfe8f7"/><path d="M50 14q12 14 0 22-12-8 0-22Z" fill="#80c8ea"/>',
  sandbox: `<path d="M12 60h76v22H12Z" fill="${wood}"/><path d="M18 60q14-26 34-12 18-14 30 12Z" fill="#ecce8b"/><path d="M62 24v26m-6-28h12v10H56Z" stroke="#d85e4a" stroke-width="5" fill="#d85e4a"/>`,
  hurdle: '<path d="M22 24v58M78 24v58" stroke="#f4eedf" stroke-width="8" stroke-linecap="round"/><path d="M22 38h56M22 56h56" stroke="#d85e4a" stroke-width="8"/>',
  slide: '<path d="M26 20v62M44 20v62M26 34h18M26 50h18M26 66h18" stroke="#e7ae49" stroke-width="6"/><path d="M44 24q14 0 20 28t26 26" fill="none" stroke="#d85e4a" stroke-width="12" stroke-linecap="round"/>',
  mailbox: `<path d="M50 56v30" stroke="${wood}" stroke-width="9"/><path d="M20 56V38a16 16 0 0 1 16-16h28a16 16 0 0 1 16 16v18Z" fill="#d85e4a"/><path d="M32 40h22" stroke="#fff" stroke-width="5"/><path d="M80 34V14h12" stroke="#e7ae49" stroke-width="5" fill="none"/>`,
  ballpit: `<path d="M10 54h80l-8 28H18Z" fill="#4e8fbd"/><g stroke="#0002">${[["#f0b84a", 24, 48], ["#d85e4a", 42, 44], ["#8fce74", 60, 48], ["#f39ab0", 76, 46], ["#f4eedf", 51, 31], ["#f0b84a", 68, 32]].map(([c, x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="${c}"/>`).join("")}</g>`,
  bonetree: `<path d="M50 86V46" stroke="${wood}" stroke-width="10"/><circle cx="50" cy="36" r="28" fill="#6fae5b"/><g stroke="#fff6df" stroke-width="6" stroke-linecap="round"><path d="M34 34l10-6M56 24l10 6M46 48l12-2"/></g>`,
  bench: `<path d="M12 40h76M12 56h76" stroke="${wood}" stroke-width="10" stroke-linecap="round"/><path d="M24 58v26M76 58v26" stroke="#5a4335" stroke-width="7"/><ellipse cx="50" cy="28" rx="16" ry="6" fill="#f4eedf"/><circle cx="50" cy="22" r="7" fill="#b14a34"/>`,
};
export const toy = (id) => svg(TOY[id], "0 0 100 100");
export const WEATHER = {
  sunny: '<circle cx="12" cy="12" r="5" fill="#ffd257"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2" stroke="#ffd257" stroke-width="2" stroke-linecap="round"/>',
  rain: '<path d="M6 13a4 4 0 0 1 1-8 6 6 0 0 1 11 2 3 3 0 0 1 0 6Z" fill="#cfdde4"/><path d="M8 16l-1 4m5-4-1 4m5-4-1 4" stroke="#7fc4ec" stroke-width="2" stroke-linecap="round"/>',
  wind: '<path d="M2 9h12a3 3 0 1 0-3-3M2 14h16a3 3 0 1 1-3 3M2 19h7" fill="none" stroke="#cfe9df" stroke-width="2" stroke-linecap="round"/>',
  snow: '<path d="M12 2v20M3.500 7l17 10M20.500 7l-17 10" stroke="#e8f7ff" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="3" fill="#e8f7ff"/>',
  bloom: '<g fill="#ffb3c7"><circle cx="12" cy="6" r="4"/><circle cx="18" cy="11" r="4"/><circle cx="15.500" cy="18" r="4"/><circle cx="8.500" cy="18" r="4"/><circle cx="6" cy="11" r="4"/></g><circle cx="12" cy="12.500" r="3" fill="#ffe08a"/>',
  rainbow: '<g fill="none" stroke-width="2.600"><path d="M2 19a10 10 0 0 1 20 0" stroke="#ff8b7d"/><path d="M5 19a7 7 0 0 1 14 0" stroke="#ffd257"/><path d="M8 19a4 4 0 0 1 8 0" stroke="#7fd0a0"/></g>',
};
export const weather = (id) => svg(WEATHER[id]);
export const PAW = svg('<g fill="currentColor"><ellipse cx="12" cy="16" rx="5.500" ry="4.500"/><circle cx="5" cy="11" r="2.400"/><circle cx="9.500" cy="6.500" r="2.500"/><circle cx="14.500" cy="6.500" r="2.500"/><circle cx="19" cy="11" r="2.400"/></g>');
