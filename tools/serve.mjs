// Preview server for site/. Run: node tools/serve.mjs [port]   Unlike most small servers it answers byte ranges, which video needs for jumping
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../site'), port = +process.argv[2] || 4173;
const types = { html: 'text/html; charset=utf-8', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', webp: 'image/webp', avif: 'image/avif', woff2: 'font/woff2', mp4: 'video/mp4', json: 'application/json', png: 'image/png', jpg: 'image/jpeg' };
http.createServer((q, r) => {
  let f; try { f = path.normalize(path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname))); } catch { r.writeHead(400).end(); return; }
  if (f !== root && !f.startsWith(root + path.sep)) { r.writeHead(403).end(); return; }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!fs.existsSync(f)) { r.writeHead(404, { 'Content-Type': 'text/plain' }).end('Not found'); return; }
  const size = fs.statSync(f).size, m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range || ''), from = m ? +m[1] : 0, to = m && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (m && from >= size) { r.writeHead(416, { 'Content-Range': `bytes */${size}` }).end(); return; }
  r.writeHead(m ? 206 : 200, { 'Content-Type': types[path.extname(f).slice(1)] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache', 'Content-Length': to - from + 1, ...(m && { 'Content-Range': `bytes ${from}-${to}/${size}` }) });
  if (q.method === 'HEAD') r.end(); else fs.createReadStream(f, { start: from, end: to }).on('error', () => r.destroy()).pipe(r);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
