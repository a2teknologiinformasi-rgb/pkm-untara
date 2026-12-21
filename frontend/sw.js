/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Service worker PKM-UNTARA.
 * Strategi: network-first untuk berkas aplikasi (selalu versi terbaru saat online),
 * jatuh ke cache saat offline. Permintaan API (Apps Script) TIDAK pernah di-cache.
 * Naikkan VERSION setiap rilis agar cache lama dibersihkan.
 */
const VERSION = 'pkm-untara-v1.4.4';
const CORE = [
  './', './index.html', './app/', './app/index.html', './manifest.webmanifest',
  './assets/css/app.css',
  './assets/js/config.js', './assets/js/api.js', './assets/js/ui.js', './assets/js/brand.js', './assets/js/app.js', './assets/js/pwa.js',
  './assets/js/offline.js', './assets/js/crud.js', './assets/js/print.js', './assets/js/guide.js', './assets/js/views/proyektor.js', './assets/js/views/siaga.js', './assets/js/views/cetak.js', './assets/js/views/panduan.js', './assets/js/views/proposal.js', './assets/js/views/soal-proposal.js', './assets/js/views/bahan.js', './assets/proposal/proposal.json', './assets/materi/decks.json', './assets/js/poc.js', './assets/js/public.js',
  './assets/js/game-ui.js', './assets/js/game-player.js', './assets/js/minigames.js', './assets/js/views/game.js',
  './assets/js/views/beranda.js', './assets/js/views/kepanitiaan.js', './assets/js/views/keuangan.js',
  './assets/js/views/harih.js', './assets/js/views/edukasi.js', './assets/js/views/hasil.js', './assets/js/views/sistem.js',
  './assets/vendor/qrcode.js', './assets/vendor/pdf-lib.esm.min.js',
  './assets/img/icon-192.png', './assets/img/icon-512.png', './assets/img/apple-touch-icon.png',
  './assets/img/icon-maskable-512.png', './assets/img/logo-mark.png', './assets/img/logo-pkm-untara.png', './assets/img/logo-universitas.png'
];

self.addEventListener('install', (event) => {
  // Satu per satu: satu berkas gagal tidak menggagalkan seluruh cache.
  event.waitUntil(caches.open(VERSION).then((c) => Promise.allSettled(CORE.map((u) => c.add(new Request(u, { cache: 'reload' }))))));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API Google & gambar Drive: langsung ke jaringan
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    // Gambar (slide materi, ikon, logo) berubah jarang: ambil dari cache lebih dulu agar layar proyektor dan halaman cepat dan tahan sinyal buruk.
    if (/\.(jpe?g|png|webp|svg|ico)$/i.test(url.pathname)) {
      const hit = await cache.match(req);
      if (hit) return hit;
    }
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch(req, { signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (e) {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') {
        const shell = await cache.match(url.pathname.includes('/app/') ? './app/index.html' : './index.html');
        if (shell) return shell;
      }
      return new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
    }
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data && event.notification.data.url ? event.notification.data.url : './app/';
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if ('focus' in c) { c.navigate(target); return c.focus(); } }
    return self.clients.openWindow(target);
  })());
});
