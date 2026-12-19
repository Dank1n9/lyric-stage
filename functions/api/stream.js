// 音频流代理：通过 biliplayer 解析网易云链接，再把音频同源代理给 <audio>
// GET /api/stream?id=<网易云歌曲 id>
// 同源代理的好处：https 页面不会有混合内容（biliplayer 跳转的是 http 地址），
// 也避免了跨域问题，Web Audio 频谱分析可以正常工作。
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const BILI = 'https://biliplayer.91vrchat.com/player/';

async function resolveAudioUrl(id) {
  // 注意：biliplayer 只认原样、未编码的 url 参数
  const target = `${BILI}?url=https://music.163.com/song?id=${id}`;
  const r = await fetch(target, { redirect: 'manual', headers: { 'User-Agent': UA } });
  const loc = r.headers.get('location');
  if (r.status >= 300 && r.status < 400 && loc) {
    // 跳转目标给的是 http://m701.music.126.net/...，测试过同路径 https 可用，升级避免混合内容
    return loc.replace(/^http:\/\//i, 'https://');
  }
  if (r.status === 200 && /^audio\//i.test(r.headers.get('content-type') || '')) {
    return { direct: r };
  }
  return null;
}

async function handle(context) {
  const reqUrl = new URL(context.request.url);
  const id = String(reqUrl.searchParams.get('id') || '').replace(/\D/g, '');
  if (!id) return new Response('missing id', { status: 400 });

  let resolved;
  try { resolved = await resolveAudioUrl(id); } catch (e) { resolved = null; }
  if (!resolved) return new Response('resolve failed', { status: 404, headers: { 'Cache-Control': 'no-store' } });

  let up = resolved.direct;
  if (!up) {
    const headers = { 'User-Agent': UA, Referer: 'https://music.163.com/' };
    const range = context.request.headers.get('range');
    if (range) headers.Range = range;
    try {
      up = await fetch(resolved, { headers, redirect: 'follow' });
    } catch (e) {
      return new Response('upstream fetch failed', { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
  }
  if (!(up.status === 200 || up.status === 206)) {
    return new Response('upstream ' + up.status, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }

  const h = new Headers();
  for (const k of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'last-modified', 'etag']) {
    const v = up.headers.get(k);
    if (v) h.set(k, v);
  }
  if (!h.get('content-type')) h.set('content-type', 'audio/mpeg');
  h.set('Cache-Control', 'no-store');
  h.set('Access-Control-Allow-Origin', '*');

  if (context.request.method === 'HEAD') {
    return new Response(null, { status: up.status, headers: h });
  }
  return new Response(up.body, { status: up.status, headers: h });
}

export const onRequestGet = handle;
export const onRequestHead = handle;
