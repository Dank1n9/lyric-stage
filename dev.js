// 本地预览服务器（Bun）：静态文件 + 与 Cloudflare Pages Functions 相同的 /api/* 处理逻辑
import { join, extname, normalize } from 'node:path';
import { onRequestGet as songApi } from './functions/api/song.js';
import { onRequestGet as playlistApi } from './functions/api/playlist.js';
import { onRequestGet as streamGet, onRequestHead as streamHead } from './functions/api/stream.js';

const ROOT = join(import.meta.dir, 'public');
const PORT = Number(process.env.PORT || 8788);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.mp3': 'audio/mpeg',
};

const server = Bun.serve({
  port: PORT,
  idleTimeout: 120,
  async fetch(request) {
    const url = new URL(request.url);
    const { pathname } = url;

    try {
      if (pathname === '/api/song') return await songApi({ request });
      if (pathname === '/api/playlist') return await playlistApi({ request });
      if (pathname === '/api/stream') {
        return await (request.method === 'HEAD' ? streamHead : streamGet)({ request });
      }
    } catch (e) {
      return new Response(JSON.stringify({ ok: false, error: String(e && e.message || e) }), {
        status: 502, headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    if (pathname.startsWith('/api/')) return new Response('not found', { status: 404 });

    // 静态文件
    let rel = normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, '');
    if (!rel || rel.endsWith('/')) rel += 'index.html';
    if (rel.includes('..')) return new Response('bad path', { status: 400 });
    const file = Bun.file(join(ROOT, rel));
    if (await file.exists()) {
      const ext = extname(rel).toLowerCase();
      return new Response(file, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } });
    }
    // SPA 回退
    const idx = Bun.file(join(ROOT, 'index.html'));
    if (await idx.exists()) return new Response(idx, { headers: { 'Content-Type': MIME['.html'] } });
    return new Response('not found', { status: 404 });
  },
});
console.log(`lyric-stage dev server: http://localhost:${server.port}/`);
