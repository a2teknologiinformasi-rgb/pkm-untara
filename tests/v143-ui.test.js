/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/** Uji browser v1.4.3 (Chrome, layanan Google disimulasikan): RAB, reset data uji, pre/post-test. */
const path = require('path');
const fs = require('fs');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const { start } = require('./server');
const SHOTS = path.join(__dirname, 'screenshots', 'v143');
fs.rmSync(SHOTS, { recursive: true, force: true }); fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
let pageRef = null;
const step = async (name, fn) => {
  try { await fn(); results.push({ name, ok: true }); }
  catch (e) { results.push({ name, ok: false, err: e.message.split('\n')[0] }); if (pageRef) await pageRef.screenshot({ path: path.join(SHOTS, 'GAGAL-' + results.length + '.png') }).catch(() => {}); }
};
const assert = (c, m) => { if (!c) throw new Error(m); };
(async () => {
  const { server, env } = await start(8791);
  const base = 'http://localhost:8791';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, acceptDownloads: true, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
  const page = await ctx.newPage(); pageRef = page; page.setDefaultTimeout(15000);
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  const go = async (hash) => { await page.goto(base + '/app/' + hash); await page.waitForSelector('#main .page-head, #main .dash-hero, #main .tabs, #main .alert', { timeout: 20000 }); };
  const shot = (n) => page.screenshot({ path: path.join(SHOTS, n + '.png') });
  const PW = 'KetuaBaru#2027';
  const date = new Date(Date.now() + 40 * 86400000 + 7 * 3600000).toISOString().slice(0, 10);

  await step('Masuk, ganti sandi, isi tanggal kegiatan', async () => {
    await page.goto(base + '/app/'); await page.waitForSelector('#phone');
    await page.fill('#phone', '081200000001'); await page.fill('#pw', env.adminTemp); await page.click('button[type=submit]');
    await page.waitForSelector('#old'); await page.fill('#old', env.adminTemp); await page.fill('#pw1', PW); await page.fill('#pw2', PW); await page.click('button[type=submit]');
    await page.waitForSelector('.stat-grid');
    await go('#/pengaturan');
    await page.fill('#s-judul_kegiatan', 'Judul Uji Lokal (bukan data resmi)');
    await page.fill('#s-tanggal_kegiatan', date);
    await page.click('#sf button[type=submit]'); await page.waitForSelector('.toast.ok');
  });


  await step('Keuangan > RAB: isi dari proposal, total Rp1.969.000, lampiran cetak', async () => {
    await go('#/keuangan');
    await page.click('[data-tab="rab"], button:has-text("RAB")');
    await page.waitForSelector('text=Isi dari proposal');
    await page.click('text=Isi dari proposal');
    await page.waitForSelector('dialog[open]');
    await page.click('dialog[open] button[type=submit], dialog[open] .btn:not(.secondary)');
    await page.waitForSelector('.toast.ok');
    await page.waitForSelector('text=Total RAB');
    const t = await page.textContent('#main');
    assert(/1\.969\.000/.test(t), 'total RAB: ' + t.slice(0, 300));
    await shot('rab');
    await page.click('#print-lamp');
    await page.waitForSelector('.print-overlay .paper table');
    const p = await page.textContent('.print-overlay .paper');
    assert(p.includes('Rencana Anggaran Biaya'), 'judul lampiran RAB');
    await page.click('.print-overlay button:has-text("Tutup")');
  });

  await step('Game: jenis Pre-test mengisi mode Mandiri, nomor peserta, 12 soal; isi soal dari proposal', async () => {
    await go('#/game');
    await page.waitForSelector('#seed-soal');
    await page.click('#seed-soal');
    await page.waitForSelector('dialog[open]');
    await page.click('dialog[open] button[type=submit], dialog[open] .btn:not(.secondary)');
    await page.waitForFunction(() => !document.querySelector('#seed-soal'), null, { timeout: 60000 });
    await page.selectOption('#g-p', 'pre');
    assert((await page.inputValue('#g-m')) === 'mandiri', 'mode mandiri');
    assert((await page.inputValue('#g-i')) === 'nomor', 'identitas nomor');
    assert((await page.inputValue('#g-n')) === '12', 'jumlah soal 12');
    assert((await page.inputValue('#g-b')) === 'Pre-test dan Post-test', 'bank terpilih');
    await shot('game-pre');
  });

  await step('Pengaturan: Reset data uji (salah frasa ditolak, frasa benar berhasil)', async () => {
    await go('#/pengaturan');
    await page.click('#reset-open');
    await page.waitForSelector('#rs');
    await shot('reset-dialog');
    await page.check('#rs input[value=peserta]');
    await page.fill('#rs-k', 'salah');
    await page.click('#rs button[type=submit]');
    await page.waitForSelector('.toast.err');
    await page.fill('#rs-k', 'hapus data uji');
    await page.click('#rs button[type=submit]');
    await page.waitForFunction(() => /Selesai:/.test(document.querySelector('#mt-out').textContent), null, { timeout: 30000 });
    await page.click('#cache-refresh');
    await page.waitForSelector('.toast.ok');
  });

  await step('Registrasi: tombol kosongkan daftar di perangkat', async () => {
    await go('#/registrasi');
    assert(await page.isVisible('#clear-dev'), 'tombol kosongkan');
  });

  await step('Bahan kegiatan: sesi tampil, cetak kartu dan layar penuh bekerja', async () => {
    await go('#/bahan');
    const n = await page.$$eval('.bk-sesi', (e) => e.length);
    assert(n >= 12, 'jumlah sesi: ' + n);
    await page.click('.bk-sesi:has-text("Simulasi komentar") summary');
    await shot('bahan');
    await page.click('.bk-sesi:has-text("Praktik cek fakta") summary');
    await page.click('[data-cetak="hoaks"]');
    await page.waitForSelector('.print-overlay .paper .bk-kartu');
    const k = await page.$$eval('.print-overlay .bk-kartu', (e) => e.length);
    assert(k === 8, 'kartu hoaks: ' + k);
    assert(!(await page.textContent('.print-overlay .paper')).includes('konteks gambar salah'), 'kartu peserta tanpa kunci');
    await shot('bahan-kartu');
    await page.click('.print-overlay button:has-text("Tutup")');
    await page.click('[data-cetak="kunci-tes"]');
    await page.waitForSelector('.print-overlay .paper table');
    assert((await page.$$eval('.print-overlay table tbody tr', (e) => e.length)) === 12, 'kunci 12 soal');
    await page.click('.print-overlay button:has-text("Tutup")');
    await page.click('.bk-sesi:has-text("Diskusi singkat") summary');
    await page.click('[data-layar="hkb"]');
    await page.waitForSelector('.bk-stage .bk-q');
    assert(await page.isHidden('.bk-stage .bk-a'), 'jawaban tersembunyi');
    await page.keyboard.press('j');
    assert(await page.isVisible('.bk-stage .bk-a'), 'jawaban tampil');
    await page.keyboard.press('ArrowRight');
    assert((await page.textContent('#bk-n')).trim() === '2 / 6', 'maju satu kartu');
    await shot('bahan-layar');
    await page.keyboard.press('Escape');
  });

  await step('Tidak ada error JavaScript atau pelanggaran CSP', async () => { assert(!errs.length, errs.join(' | ').slice(0, 400)); });

  await browser.close(); server.close();
  const failed = results.filter((r) => !r.ok);
  results.forEach((r) => console.log((r.ok ? 'LULUS  ' : 'GAGAL  ') + r.name + (r.err ? '\n        ' + r.err : '')));
  console.log(`\n${results.length - failed.length}/${results.length} uji browser v1.4.3 lulus`);
  process.exit(failed.length ? 1 : 0);
})();
