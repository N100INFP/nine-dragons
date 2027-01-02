// 아바타 그림의 붓. halo()가 글을 고쳐 흰 테두리를 만들므로, 아바타와 옷은 모두 이 붓으로만 그린다.
export const E = (x, y, rx, ry, fill, more = "") => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
export const P = (d, fill, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
/** 선 */
export const L = (d, width, color, more = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" ${more}/>`;
/** 왼쪽에 그린 것을 오른쪽에도 비춘다. */
export const both = (s) => s && `${s}<g transform="matrix(-1 0 0 1 200 0)">${s}</g>`;
export const mix = (a, b, t) => "#" + [1, 3, 5].map((i) =>
  Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
/** 같은 그림을 흰색으로 조금 크게 그려 스티커 같은 테두리를 만든다. 흐림 필터보다 훨씬 가볍다. */
export const halo = (s, width = 9) => s.replace(/<(ellipse|path)([^>]*?)\/>/g, (_, tag, rest) => {
  if (/class="[^"]*glow/.test(rest)) return "";
  const own = /stroke-width="([\d.]+)"/.exec(rest), line = /fill="none"/.test(rest);
  return `<${tag}${rest.replace(/ (fill|stroke|stroke-width|opacity)="[^"]*"/g, "")} fill="${line ? "none" : "#fff"}" stroke="#fff" stroke-width="${(own ? +own[1] : 0) + width}"/>`;
});
