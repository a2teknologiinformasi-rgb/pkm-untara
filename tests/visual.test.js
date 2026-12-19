/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Pemeriksaan tampilan v1.2 (PKM-UNTARA): tanpa geser horizontal di 4 lebar layar, tanpa error JS/CSP,
 * mode gerak-dikurangi, sidebar ciut tersimpan, mode Hari-H di dashboard. Menyimpan tangkapan layar ke tests/visual/.
 *   node tests/visual.test.js
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const { start } = require('./server');

const OUT = path.join(__dirname, 'visual');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const results = [];
const step = async (name, fn) => {
  try { await fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, err: e.message.split('\n')[0] }); }
};
const assert = (c, m) => { if (!c) throw new Error(m); };
const APP_PAGES = ['beranda', 'tugas', 'agenda', 'struktur', 'pengguna', 'dokumen', 'kontak', 'keuangan', 'rundown', 'inventaris', 'konsumsi', 'registrasi', 'peserta',
  'materi', 'game', 'dokumentasi', 'evaluasi', 'sertifikat', 'laporan', 'pengaturan', 'audit', 'uji', 'akun', 'tentang'];
const PUB_PAGES = ['beranda', 'tim', 'informasi', 'materi', 'game', 'kuis', 'galeri', 'evaluasi', 'sertifikat', 'laporan', 'kontak', 'tentang'];
const PW = 'KetuaVisual#2027';

(async () => {
  const { server, env, net } = await start(8790);
  const base = 'http://localhost:8790';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const errors = [];
  const watch = (p, tag) => {
    p.on('console', (m) => { if (m.type() === 'error' && !/accounts\.google|favicon/.test(m.text())) errors.push(tag + ': ' + m.text()); });
    p.on('pageerror', (e) => errors.push(tag + ' pageerror: ' + e.message));
  };
  // Hari-H = hari ini (WIB) agar mode Hari-H tampil
  const todayWib = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  env.sandbox.Settings.set('tanggal_kegiatan', todayWib, 'uji');
  env.sandbox.Settings.set('judul_kegiatan', 'Judul Uji Visual (bukan data resmi)', 'uji');

  const login = async (p, first) => {
    await p.goto(base + '/app/');
    await p.waitForSelector('#phone');
    await p.fill('#phone', '081200000001');
    await p.fill('#pw', first ? env.adminTemp : PW);
    await p.click('button[type=submit]');
    if (first) {
      await p.waitForSelector('#old');
      await p.fill('#old', env.adminTemp); await p.fill('#pw1', PW); await p.fill('#pw2', PW);
      await p.click('button[type=submit]');
    }
    await p.waitForSelector('.dash-hero');
  };
  const sizes = [
    ['hp-kecil-320', { width: 320, height: 640 }, 2, true],
    ['iphone-390', { width: 390, height: 844 }, 3, true],
    ['tablet-768', { width: 768, height: 1024 }, 2, true],
    ['laptop-1366', { width: 1366, height: 800 }, 1, false]
  ];
  let first = true;
  for (const [tag, viewport, dpr, mobile] of sizes) {
    await step(`${tag}: semua halaman tanpa geser horizontal`, async () => {
      const ctx = await browser.newContext({ viewport, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
      const p = await ctx.newPage(); watch(p, tag);
      await p.goto(base + '/'); await p.waitForSelector('.hero h1');
      await p.waitForTimeout(700);
      await p.screenshot({ path: path.join(OUT, `${tag}-publik.png`), fullPage: true });
      await p.goto(base + '/app/'); await p.waitForSelector('#phone'); await p.waitForTimeout(500);
      await p.screenshot({ path: path.join(OUT, `${tag}-masuk.png`) });
      await login(p, first); first = false;
      await p.waitForTimeout(1200);
      await p.screenshot({ path: path.join(OUT, `${tag}-beranda.png`), fullPage: true });
      const bad = [];
      for (const pg of APP_PAGES) {
        await p.goto(base + '/app/#/' + pg);
        await p.waitForSelector('#main:not([aria-busy])', { timeout: 20000 });
        await p.waitForTimeout(120);
        if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) bad.push(pg);
      }
      for (const pg of PUB_PAGES) {
        await p.goto(base + '/#/' + pg);
        await p.waitForSelector('.pub-section h2');
        if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) bad.push('publik/' + pg);
      }
      await ctx.close();
      assert(!bad.length, 'overflow: ' + bad.join(','));
    });
  }

  await step('Mode Hari-H tampil di dashboard bila tanggal kegiatan = hari ini', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); watch(p, 'harih');
    await login(p, false);
    assert(await p.isVisible('.harih-banner'), 'banner Hari-H');
    assert((await p.textContent('.chip-h')).includes('Hari-H'), 'chip Hari-H');
    await ctx.close();
  });

  await step('Sidebar laptop: ciutkan, tersimpan setelah muat ulang, lalu lebarkan', async () => {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 800 } });
    const p = await ctx.newPage(); watch(p, 'sidebar');
    await login(p, false);
    await p.click('#side-toggle');
    await p.waitForTimeout(450);
    await p.screenshot({ path: path.join(OUT, 'laptop-sidebar-ciut.png') });
    const w = await p.$eval('.sidebar', (e) => e.getBoundingClientRect().width);
    assert(w < 100, 'lebar ciut ' + w);
    await p.reload(); await p.waitForSelector('.dash-hero');
    assert(await p.$eval('#shell', (e) => e.classList.contains('collapsed')), 'tersimpan');
    await p.click('#side-toggle'); await p.waitForTimeout(450);
    assert((await p.$eval('.sidebar', (e) => e.getBoundingClientRect().width)) > 200, 'lebar normal');
    // pindah halaman tidak membangun ulang sidebar (elemen sama)
    await p.evaluate(() => { document.querySelector('.sidebar').dataset.mark = '1'; });
    await p.click('.sidebar a[data-nav="keuangan"]');
    await p.waitForSelector('#main .page-head');
    assert(await p.$eval('.sidebar', (e) => e.dataset.mark === '1'), 'sidebar tidak dibangun ulang');
    assert(await p.$eval('.sidebar a[data-nav="keuangan"]', (e) => e.classList.contains('active')), 'menu aktif');
    assert((await p.textContent('#page-title')).includes('Keuangan'), 'judul halaman di topbar');
    await ctx.close();
  });

  await step('Gerak dikurangi (prefers-reduced-motion): halaman & laci menu tetap berfungsi', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
    const p = await ctx.newPage(); watch(p, 'reduce');
    await login(p, false);
    const txt = await p.textContent('.stat .num');
    assert(txt && txt.trim().length, 'angka statistik tampil langsung');
    await p.click('#open-menu'); await p.waitForSelector('.drawer.open');
    await p.click('#drawer-close'); await p.waitForSelector('.drawer', { state: 'detached' });
    await p.click('#bell'); await p.waitForSelector('dialog[open]');
    await p.screenshot({ path: path.join(OUT, 'iphone-notifikasi.png') });
    await ctx.close();
  });

  await step('Atribusi pengembang: footer di situs publik, cek sertifikat, halaman masuk, dashboard; halaman Tentang sistem', async () => {
    const DEV = 'Fatur Rizky Fahriansyah';
    const year = String(Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Jakarta', year: 'numeric' }).format(new Date())));
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); watch(p, 'atribusi');
    const has = async (sel, where) => {
      const t = await p.textContent(sel);
      assert(t.includes('Developed & Designed by') && t.includes(DEV), where + ': nama pengembang');
      assert(t.includes(`Copyright © ${year}. All Rights Reserved.`), where + ': © tahun berjalan ' + year);
      assert(t.includes('v1.4.0'), where + ': versi');
      assert(!/Tentang sistem|Masuk panitia|Cek sertifikat|Sistem Manajemen Pengabdian/.test(t), where + ': footer tanpa menu/judul berulang');
    };
    await p.goto(base + '/#/beranda'); await p.waitForSelector('.hero h1'); await has('.pub-footer', 'situs publik');
    await p.goto(base + '/#/sertifikat'); await p.waitForSelector('#vf'); await has('.pub-footer', 'cek sertifikat');
    await p.goto(base + '/#/tentang'); await p.waitForSelector('.about-hero');
    const pubAbout = await p.textContent('#p-main');
    assert(pubAbout.includes('Developer') && pubAbout.includes(DEV) && pubAbout.includes('System Designer & Developer') && pubAbout.includes('PKM-UNTARA Management System') && pubAbout.includes('1.4.0'), 'Tentang sistem (publik)');
    await p.screenshot({ path: path.join(OUT, 'iphone-tentang-publik.png'), fullPage: true });
    await p.goto(base + '/app/'); await p.waitForSelector('#phone'); await has('.auth-footer', 'halaman masuk');
    await p.screenshot({ path: path.join(OUT, 'iphone-masuk-footer.png'), fullPage: true });
    await login(p, false); await has('#app-footer', 'dashboard');
    await p.goto(base + '/app/#/keuangan'); await p.waitForSelector('#main .page-head'); await has('#app-footer', 'halaman internal');
    await p.goto(base + '/app/#/tentang'); await p.waitForSelector('.about-hero');
    const t = await p.textContent('#main');
    assert(t.includes(DEV) && t.includes('Riwayat pembaruan') && t.includes('Teknologi yang digunakan') && t.includes('Tahun pengembangan'), 'Tentang sistem (dashboard)');
    await p.screenshot({ path: path.join(OUT, 'iphone-tentang-dashboard.png'), fullPage: true });
    await ctx.close();
  });

  await step('Role & jabatan: login tanpa pendaftaran publik, logo di tengah; sapaan & identitas dari akun yang login', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
    const p = await ctx.newPage(); watch(p, 'role');
    await p.goto(base + '/app/'); await p.waitForSelector('#phone'); await p.waitForTimeout(600);
    const card = await p.textContent('.auth-card');
    assert(card.includes('Belum memiliki akun? Hubungi Administrator PKM-UNTARA untuk mendapatkan akses.'), 'teks akses');
    assert(!/Ketua\/Admin|Ketua atau Admin|Daftar akun|Buat akun/i.test(card), 'tanpa role gabungan/pendaftaran');
    const logo = await p.$eval('.auth-logo-c', (e) => { const r = e.getBoundingClientRect(); const c = e.closest('.auth-card').getBoundingClientRect(); return { w: r.width, center: Math.abs((r.left + r.width / 2) - (c.left + c.width / 2)) }; });
    assert(logo.w >= 52 && logo.w <= 72 && logo.center < 2, 'logo kecil & di tengah: ' + JSON.stringify(logo));
    await p.screenshot({ path: path.join(OUT, 'iphone-masuk-v13.png') });
    await login(p, false);
    const me = await p.evaluate(() => JSON.parse(localStorage.getItem('pkm.user')));
    assert((await p.textContent('.dash-hero h1')).trim() === 'Halo, ' + me.nama, 'sapaan dari akun');
    assert((await p.textContent('.dash-hero .hero-sub')).trim() === 'Admin Sistem | Ketua PKM-UNTARA', 'identitas: ' + await p.textContent('.dash-hero .hero-sub'));
    await p.goto(base + '/app/#/akun'); await p.waitForSelector('#main .page-head');
    const akun = await p.textContent('#main .card');
    assert(akun.includes('Role sistem') && akun.includes('Admin Sistem') && akun.includes('Ketua PKM-UNTARA') && !/Ketua\/Admin/.test(akun), 'profil: ' + akun.slice(0, 200));
    await p.screenshot({ path: path.join(OUT, 'iphone-akun-v13.png'), fullPage: true });
    await p.goto(base + '/app/#/pengguna'); await p.waitForSelector('#list .list-item');
    await p.click('[data-edit]'); await p.waitForSelector('.role-set');
    await p.screenshot({ path: path.join(OUT, 'iphone-ubah-akun-v13.png') });
    await ctx.close();
  });

  // ---------------------------------------------------------------- v1.3.1: tata letak ringkas & cepat tampil
  const LAYOUT = [['android-360', 360, 780, true], ['iphone-375', 375, 812, true], ['iphone-390', 390, 844, true], ['android-412', 412, 915, true],
    ['iphone-430', 430, 932, true], ['tablet-768', 768, 1024, true], ['laptop-1366', 1366, 800, false], ['desktop-1920', 1920, 1080, false]];
  // Sama seperti situs yang terpasang: nama sistem panjang dari Pengaturan (penyebab header bertabrakan di v1.3.0).
  env.sandbox.Settings.set('nama_sistem', 'Sistem Manajemen PKM UNTARA', 'uji');
  env.sandbox.PublicSite.invalidate();
  for (const [tag, w, h, mobile] of LAYOUT) {
    await step(`Tata letak ${tag}: header tidak bertabrakan, navigasi/hero/footer ringkas, login & dashboard proporsional`, async () => {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile && w < 700, hasTouch: mobile, deviceScaleFactor: 2 });
      const p = await ctx.newPage(); watch(p, tag);
      await p.goto(base + '/#/beranda'); await p.waitForSelector('.hero h1'); await p.waitForTimeout(450);
      const m = await p.evaluate(() => {
        const r = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
        return { brand: r('.pub-header .brand-text'), btn: r('.btn-masuk'), header: r('.pub-header'), nav: r('.pub-nav'), hero: r('.hero'), footer: r('.pub-footer'),
          btnText: document.querySelector('.btn-masuk').textContent.trim(), footText: document.querySelector('.pub-footer').innerText,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1, nameClip: (() => { const e = document.querySelector('#p-nama'); return e.scrollWidth > e.clientWidth + 1 ? 'terpotong-ellipsis' : 'utuh'; })() };
      });
      assert(m.btnText === 'Masuk', 'tombol: ' + m.btnText);
      assert(m.brand.right <= m.btn.left - 4, `nama sistem menabrak tombol (${Math.round(m.brand.right)} > ${Math.round(m.btn.left)})`);
      assert(m.header.height <= 60, 'tinggi header ' + m.header.height);
      if (w < 900) assert(m.nav.height <= 44, 'tinggi navigasi ' + m.nav.height);
      if (w < 760) assert(m.hero.height <= h * 0.62, `hero ${Math.round(m.hero.height)}px > 62% layar`);
      assert(m.footer.height <= 130, 'tinggi footer ' + m.footer.height);
      assert(m.footText.split('\n').filter((x) => x.trim()).length === 3, 'footer 3 baris: ' + JSON.stringify(m.footText));
      assert(!m.overflow, 'geser horizontal di beranda publik');
      await p.screenshot({ path: path.join(OUT, `v131-${tag}-publik.png`) });
      // Halaman masuk (konteks baru tanpa sesi)
      const c2 = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile && w < 700, hasTouch: mobile, deviceScaleFactor: 2 });
      const q = await c2.newPage(); watch(q, tag + '-masuk');
      await q.goto(base + '/app/'); await q.waitForSelector('#phone'); await q.waitForTimeout(500);
      const lg = await q.evaluate(() => {
        const c = document.querySelector('.auth-card').getBoundingClientRect(); const l = document.querySelector('.auth-logo-c').getBoundingClientRect();
        return { cardH: c.height, cardW: c.width, logo: l.width, foot: document.querySelector('.auth-footer').innerText, overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
      });
      assert(lg.logo <= 64, 'logo login ' + lg.logo);
      assert(lg.cardH <= Math.min(h - 60, 620), `kartu login terlalu tinggi ${Math.round(lg.cardH)}`);
      assert(lg.cardW <= 380 && lg.cardW >= Math.min(320, w - 40), 'lebar kartu ' + lg.cardW);
      assert(lg.foot.split('\n').filter((x) => x.trim()).length === 3 && !/Sistem Manajemen|PKM-UNTARA\n/.test(lg.foot), 'footer login: ' + JSON.stringify(lg.foot));
      assert(!lg.overflow, 'geser horizontal di halaman masuk');
      await q.screenshot({ path: path.join(OUT, `v131-${tag}-masuk.png`) });
      await c2.close();
      // Dashboard
      await login(p, false); await p.waitForSelector('.dash-hero h1'); await p.waitForTimeout(500);
      const d = await p.evaluate(() => {
        const tb = document.querySelector('.topbar').getBoundingClientRect(); const h1 = document.querySelector('.dash-hero h1').getBoundingClientRect();
        const bn = document.querySelector('.bottom-nav'); const bnr = bn.getBoundingClientRect();
        const hit = document.elementFromPoint(h1.left + 10, h1.top + h1.height / 2);
        const main = document.querySelector('#main'); const footer = document.querySelector('#app-footer');
        return { tbH: tb.height, covered: !(hit && hit.closest('.dash-hero')), bnH: getComputedStyle(bn).display === 'none' ? 0 : bnr.height,
          footClear: getComputedStyle(bn).display === 'none' || parseFloat(getComputedStyle(footer).paddingBottom) >= bnr.height, overflow: document.documentElement.scrollWidth > window.innerWidth + 1 };
      });
      assert(d.tbH <= 56, 'tinggi topbar ' + d.tbH);
      assert(!d.covered, 'sapaan tertutup header');
      assert(d.bnH <= 58, 'tinggi navigasi bawah ' + d.bnH);
      assert(d.footClear, 'konten/footer tertutup navigasi bawah');
      assert(!d.overflow, 'geser horizontal di dashboard');
      await p.screenshot({ path: path.join(OUT, `v131-${tag}-dashboard.png`) });
      await ctx.close();
    });
  }

  await step('Cepat tampil: kerangka publik & dashboard muncul sebelum jawaban server (server ditunda 4 detik)', async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage(); watch(p, 'cepat');
    await login(p, false);                         // simpan data akun di perangkat
    net.apiDelayMs = 4000;
    const t0 = Date.now();
    await p.goto(base + '/#/beranda');
    await p.waitForSelector('.pub-nav a', { timeout: 1500 });
    assert((await p.$$('.pub-nav a')).length === 12, 'navigasi lengkap langsung tampil');
    assert(await p.isVisible('.btn-masuk') && await p.isVisible('.pub-footer'), 'header & footer langsung tampil');
    // kunjungan pertama di konteks ini: konten tersimpan sudah ada dari login? (belum) -> skeleton kecil + kartu Jelajahi statis
    assert(await p.isVisible('.explore-card') || await p.isVisible('.hero h1'), 'isi utama terlihat sebelum server menjawab');
    assert(Date.now() - t0 < 2500, 'kerangka publik ' + (Date.now() - t0) + ' ms');
    await p.waitForSelector('.hero h1', { timeout: 10000 });     // konten server menyusul
    const t1 = Date.now();
    await p.goto(base + '/#/tim');                                 // kunjungan berikutnya: dari konten tersimpan
    await p.waitForSelector('.pub-section h2', { timeout: 1500 });
    assert(!(await p.$('.pub-section .skeleton')), 'halaman berdata langsung dari konten tersimpan');
    const t2 = Date.now();
    await p.goto(base + '/app/#/beranda');
    await p.waitForSelector('.dash-hero h1', { timeout: 2000 });   // dari data akun di perangkat, sebelum auth.me
    assert((await p.textContent('.dash-hero h1')).startsWith('Halo, '), 'sapaan langsung tampil');
    assert(await p.isVisible('.bottom-nav') && await p.isVisible('.topbar'), 'kerangka dashboard langsung tampil');
    assert(Date.now() - t2 < 3000, 'kerangka dashboard ' + (Date.now() - t2) + ' ms');
    net.apiDelayMs = 0;
    await p.waitForSelector('#main:not([aria-busy])', { timeout: 15000 });
    console.log(`      waktu kerangka (server ditunda 4 dtk): publik <${2500} ms, tim dari cache ${t2 - t1} ms`);
    await ctx.close();
  });

  await step('Tidak ada error JavaScript atau pelanggaran CSP', async () => {
    assert(!errors.length, errors.slice(0, 5).join(' | '));
  });

  for (const r of results) console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.ok ? '' : '\n       -> ' + r.err}`);
  console.log(`\n${results.filter((r) => r.ok).length}/${results.length} pemeriksaan tampilan lulus (tangkapan layar: tests/visual/)`);
  await browser.close(); server.close();
  process.exitCode = results.every((r) => r.ok) ? 0 : 1;
})();
