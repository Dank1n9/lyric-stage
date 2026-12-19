// 获取网易云歌曲信息 + 官方歌词
// GET /api/song?id=<网易云歌曲 id>
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=1800' };

function fmtT(t) {
  const m = Math.floor(t / 60), s = (t - m * 60).toFixed(2).padStart(5, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

// 网易云逐字歌词 (yrc 文本格式):
//   [lineStartMs,lineDurMs](wordStartMs,wordDurMs,?)word (wordStartMs,wordDurMs,?)word...
// 转成引擎可识别的增强 LRC: [mm:ss.xx]<mm:ss.xx>word <mm:ss.xx>word
function yrcToLrc(y) {
  return y.split('\n').map((L) => {
    const m = L.match(/^\[(\d+),(\d+)\](.*)$/);
    if (!m) return '';
    const ws = [...m[3].matchAll(/\((\d+),(\d+),\d+\)([^(]*)/g)];
    if (!ws.length) return '';
    const words = [];
    let cur = '', ct = null;
    for (const w of ws) {
      const t = +w[1] / 1000, txt = w[3];
      for (const piece of txt.split(/(\s+)/)) {
        if (!piece) continue;
        if (/^\s+$/.test(piece)) {
          if (cur) { words.push(`<${fmtT(ct)}>${cur}`); cur = ''; ct = null; }
          continue;
        }
        if (ct == null) ct = t;
        cur += piece;
      }
    }
    if (cur) words.push(`<${fmtT(ct)}>${cur}`);
    if (!words.length) return '';
    const lineStart = +m[1] / 1000;
    return `[${fmtT(lineStart)}]${words.join(' ')}`;
  }).filter(Boolean).join('\n');
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: JSON_HEADERS });
}

export async function onRequestGet(context) {
  const reqUrl = new URL(context.request.url);
  const id = String(reqUrl.searchParams.get('id') || '').replace(/\D/g, '');
  if (!id) return json({ ok: false, error: 'missing id' }, 400);

  const headers = { Referer: 'https://music.163.com/', 'User-Agent': UA, Cookie: 'appver=2.0.2' };
  const detailUrl = `https://music.163.com/api/v3/song/detail?c=${encodeURIComponent(JSON.stringify([{ id: Number(id) }]))}`;
  const lyricUrl = `https://music.163.com/api/song/lyric?id=${id}&lv=1&kv=1&tv=-1&yv=1`;

  const [detailRes, lyricRes] = await Promise.allSettled([
    fetch(detailUrl, { headers }),
    fetch(lyricUrl, { headers }),
  ]);

  let song = null;
  if (detailRes.status === 'fulfilled' && detailRes.value.ok) {
    try {
      const d = await detailRes.value.json();
      const s = d.songs && d.songs[0];
      if (s) {
        const cover = (s.al && s.al.picUrl) || '';
        song = {
          id,
          title: s.name || '',
          artist: (s.ar || []).map((a) => a.name).filter(Boolean).join(' / '),
          album: (s.al && s.al.name) || '',
          cover: cover ? cover.replace(/^http:\/\//, 'https://') + '?param=640y640' : '',
          duration: (s.dt || 0) / 1000,
        };
      }
    } catch (e) { /* ignore */ }
  }

  let lrc = '', word = false, tlyric = '', uncollected = false;
  if (lyricRes.status === 'fulfilled' && lyricRes.value.ok) {
    try {
      const l = await lyricRes.value.json();
      uncollected = !!l.nolyric;
      const y = l.yrc && l.yrc.lyric;
      if (y && /^\[\d+,\d+\]/m.test(y)) {
        const conv = yrcToLrc(y);
        if (conv && /\[\d+:\d+/.test(conv)) { lrc = conv; word = true; }
      }
      if (!lrc) {
        const lr = l.lrc && l.lrc.lyric;
        if (lr && /\[\d+:\d+/.test(lr)) lrc = lr;
      }
      tlyric = (l.tlyric && l.tlyric.lyric) || '';
    } catch (e) { /* ignore */ }
  }

  if (!song && !lrc) return json({ ok: false, error: 'not found' }, 404);
  if (!song) song = { id, title: '网易云歌曲 ' + id, artist: '', album: '', cover: '', duration: 0 };

  return json({ ok: true, ...song, lrc, word, uncollected });
}
