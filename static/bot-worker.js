// 브라우저에서 생각하는 게임의 NPC. 화면이 멈추지 않도록 따로 돌린다.
// static/games/<id>/ai.js의 choose(view, seat, level)이 act에 보낼 행동이나 null을 돌려준다.
self.onmessage = async ({ data: { id, key, seats } }) => {
  try {
    const { choose } = await import(`/static/games/${id}/ai.js`);
    for (const { seat, level, view } of seats) {
      const action = await choose(view, seat, level);
      if (action) { postMessage({ key, seat, action }); return; }
    }
    postMessage({ key });
  } catch (e) { postMessage({ key, error: String(e?.stack ?? e) }); }
};
