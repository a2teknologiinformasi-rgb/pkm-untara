/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Server lokal untuk menguji frontend terhadap backend yang sama (dengan simulasi layanan Google).
 *   node tests/server.js            -> http://localhost:8787  (kata sandi awal admin tampil di terminal)
 * POST /api meneruskan ke doPost() backend. config.js diganti agar API_URL = /api.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadBackend } = require('./gas-mock');

const FRONT = path.join(__dirname, '..', 'frontend');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };

function start(port = 8787, opts = {}) {
  const env = loadBackend();
  Object.assign(env.state.props, { ADMIN_PHONE: opts.adminPhone || '081200000001', ADMIN_NAME: opts.adminName || 'Ketua (uji lokal)' });
  if (opts.mpwa !== false) {
    Object.assign(env.state.props, { MPWA_BASE_URL: 'https://mpwa.simulasi.test', MPWA_SEND_PATH: '/send-message', MPWA_API_KEY: 'kunci-simulasi', MPWA_SENDER: '6285600000000' });
  }
  env.state.props.PBKDF2_ITER = '10000';
  env.state.logs.length = 0;
  env.sandbox.setup();
  const line = env.state.logs.find((l) => l.startsWith('Kata sandi awal'));
  env.adminTemp = line ? line.split(': ').pop() : null;
  env.lastMessages = [];
  env.state.fetchHandler = (url, o) => {
    env.lastMessages.push(JSON.parse(o.payload));
    return { code: 200, body: JSON.stringify({ status: true, msg: 'Message sent successfully! (simulasi)' }) };
  };

  // down: true = semua koneksi diputus (simulasi sinyal hilang). apiDelayMs: tunda jawaban API (simulasi Apps Script lambat).
  const net = { down: false, apiDelayMs: 0 };
  const server = http.createServer((req, res) => {
    if (net.down) { req.socket.destroy(); return; }
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST' && url.pathname === '/api') {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        const out = env.sandbox.doPost({ postData: { contents: body } }).getContent();
        setTimeout(() => {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(out);
        }, net.apiDelayMs || 0);
      });
      return;
    }
    if (url.pathname === '/assets/js/config.js') {
      res.writeHead(200, { 'Content-Type': TYPES['.js'] });
      res.end("export const CONFIG = { API_URL: '/api', APP_NAME: 'PKM-UNTARA', REQUEST_TIMEOUT_MS: 30000 };");
      return;
    }
    let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    let file = path.join(FRONT, p);
    if (!file.startsWith(FRONT)) { res.writeHead(403); return res.end(); }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, env, net })));
}

if (require.main === module) {
  start().then(({ env }) => {
    console.log('Server lokal: http://localhost:8787   (dashboard: /app/)');
    console.log('Login admin: 081200000001 / kata sandi awal: ' + env.adminTemp);
  });
}

module.exports = { start };
