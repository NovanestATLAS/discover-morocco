#!/usr/bin/env node
// Minimal static server that mirrors production paths: the site is served under the
// base path from site.config.json (e.g. /discover-morocco/), directories serve index.html,
// and unknown paths return 404.html with status 404, like GitHub Pages.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { baseUrl } = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));
const BASE = new URL(baseUrl).pathname; // e.g. /discover-morocco/
const PORT = Number(process.env.PORT || 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };
const PRIVATE = /^(node_modules|scripts|tests|partials|docs|\.git|\.github)(\/|$)/;

function send(res, status, file) {
  res.writeHead(status, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(file).pipe(res);
}

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); } catch { pathname = '/'; }
  if (pathname === '/' && BASE !== '/') { res.writeHead(302, { Location: BASE }); return res.end(); }
  if (pathname + '/' === BASE) { res.writeHead(301, { Location: BASE }); return res.end(); }
  const rel = pathname.startsWith(BASE) ? pathname.slice(BASE.length) : null;
  const notFound = () => send(res, 404, path.join(ROOT, '404.html'));
  if (rel === null || PRIVATE.test(rel)) return notFound();
  let file = path.resolve(ROOT, rel);
  if (!file.startsWith(ROOT)) return notFound();
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    if (!pathname.endsWith('/')) { res.writeHead(301, { Location: pathname + '/' }); return res.end(); }
    file = path.join(file, 'index.html');
  }
  if (!fs.existsSync(file)) return notFound();
  send(res, 200, file);
}).listen(PORT, '127.0.0.1', () => console.log(`Serving ${ROOT} at http://127.0.0.1:${PORT}${BASE}`));
