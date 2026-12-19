// 获取网易云歌单信息（通过 biliplayer 解析）
// GET /api/playlist?id=<网易云歌单 id>
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=600' };

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: JSON_HEADERS });
}

export async function onRequestGet(context) {
  const reqUrl = new URL(context.request.url);
  const id = String(reqUrl.searchParams.get('id') || '').replace(/\D/g, '');
  if (!id) return json({ ok: false, error: 'missing id' }, 400);

  // biliplayer 只认原样（未编码）的 url 参数，所以这里直接拼原链接
  const target = `https://biliplayer.91vrchat.com/player/?url=https://music.163.com/playlist?id=${id}`;
  let data;
  try {
    const r = await fetch(target, { headers: { 'User-Agent': UA } });
    if (!r.ok) return json({ ok: false, error: 'biliplayer ' + r.status }, 502);
    data = await r.json();
  } catch (e) {
    return json({ ok: false, error: 'parse failed' }, 502);
  }

  const list = (data.list || []).map((x) => {
    const m = String(x.url || '').match(/[?&]id=(\d+)/);
    return m ? { id: m[1], title: x.title || '' } : null;
  }).filter(Boolean);

  return json({
    ok: true,
    id,
    name: (data.playlist && data.playlist.name) || '',
    cover: (data.playlist && data.playlist.cover) || '',
    total: (data.playlist && data.playlist.songCount) || list.length,
    list,
  });
}
