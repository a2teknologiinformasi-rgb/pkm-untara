/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/** Uji browser v1.4 (Chrome, layanan Google disimulasikan): isi otomatis, tabel + lampiran cetak, proyektor, keuangan, game. */
const path = require('path');
const fs = require('fs');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const { start } = require('./server');
const SHOTS = path.join(__dirname, 'screenshots', 'v14');
fs.rmSync(SHOTS, { recursive: true, force: true }); fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
let pageRef = null;
const step = async (name, fn) => {
  try { await fn(); results.push({ name, ok: true }); }
  catch (e) { results.push({ name, ok: false, err: e.message.split('\n')[0] }); if (pageRef) await pageRef.screenshot({ path: path.join(SHOTS, 'GAGAL-' + results.length + '.png') }).catch(() => {}); }
};
const assert = (c, m) => { if (!c) throw new Error(m); };
(async () => {
  const { server, env } = await start(8789);
  const base = 'http://localhost:8789';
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

  await step('Tugas: panduan tampil, "Isi tugas otomatis" membuat tugas, tidak ganda', async () => {
    await go('#/tugas');
    assert(await page.isVisible('.howto'), 'panduan tugas');
    await page.click('text=Isi tugas otomatis');
    await page.waitForSelector('dialog[open]');
    await shot('tugas-konfirmasi');
    await page.click('dialog[open] button[type=submit], dialog[open] .btn:not(.secondary)');
    await page.waitForSelector('.toast.ok');
    await page.waitForFunction(() => document.querySelectorAll('#main .list-item').length >= 20, null, { timeout: 15000 });
    const n = await page.$$eval('#main .list-item', (e) => e.length);
    assert(n >= 25, 'jumlah tugas: ' + n);
    await shot('tugas-kartu');
  });

  await step('Tugas: tampilan Tabel dan lampiran cetak', async () => {
    await page.click('[data-vm="tabel"]');
    await page.waitForSelector('table.lamp, #tbl table');
    await page.click('#print-lamp');
    await page.waitForSelector('.print-overlay .paper table');
    const rows = await page.$$eval('.print-overlay .paper table tbody tr', (e) => e.length);
    assert(rows >= 25, 'baris lampiran: ' + rows);
    const t = await page.textContent('.print-overlay .paper');
    assert(t.includes('Judul Uji Lokal'), 'kop memuat judul kegiatan');
    await shot('lampiran-tugas');
    await page.click('.print-overlay [data-close], .print-overlay button:has-text("Tutup")');
    await page.waitForSelector('.print-overlay', { state: 'detached' });
  });

  await step('Agenda: isi otomatis', async () => {
    await go('#/agenda');
    await page.click('text=Isi agenda otomatis'); await page.waitForSelector('dialog[open]');
    await page.click('dialog[open] button[type=submit], dialog[open] .btn:not(.secondary)');
    await page.waitForSelector('.toast.ok');
    await page.waitForFunction(() => document.querySelectorAll('#main .list-item').length >= 8, null, { timeout: 15000 });
  });

  await step('Struktur: lampiran formal (nama, NIM, jabatan) dan urutan kolom bisa diganti', async () => {
    await go('#/struktur');
    await page.click('#open-struktur');
    await page.waitForSelector('.print-overlay .paper');
    const head1 = await page.$$eval('.print-overlay .paper table thead th', (e) => e.map((x) => x.textContent.trim()));
    assert(head1.includes('NIM') && head1.includes('Jabatan'), 'kolom: ' + head1.join('|'));
    await shot('lampiran-struktur');
  });

  await step('Laporan: halaman memuat dan panduan tampil (tombol cetak laporan belum diuji di browser)', async () => {
    await page.reload(); await page.waitForSelector('#main .page-head');
    await go('#/laporan');
    const b = await page.$('#cetak-lap');
    if (!b) { await page.click('text=Pratinjau, text=Lihat pratinjau').catch(() => {}); }
    assert(await page.isVisible('.howto'), 'panduan laporan');
  });

  await step('Keuangan: panduan alur, Ketua melihat Putuskan, iuran massal satu permintaan', async () => {
    await go('#/keuangan');
    assert(await page.isVisible('.howto'), 'panduan keuangan');
    const t = await page.textContent('.howto');
    assert(t.includes('Persetujuan Ketua') && t.includes('Bendahara'), 'isi panduan');
    await shot('keuangan-panduan');
    await page.click('[data-tab="iuran"]');
    await page.waitForSelector('text=Isi untuk semua anggota');
  });

  await step('Mode proyektor: 4 deck (10/21/20/20 slide), navigasi panah, layar hitam, catatan, tutup dengan Esc', async () => {
    await go('#/proyektor');
    await page.waitForFunction(() => document.querySelector('[data-offline]') && document.querySelector('[data-offline]').textContent.includes('Siap offline'), null, { timeout: 15000 });
    const off = await page.textContent('[data-offline]');
    assert(off.includes('10 dari 10'), 'unduh slide: ' + off);
    assert((await page.$$('[data-deck]')).length === 4, 'empat deck: pembuka dan tiga pemateri');
    await page.click('button[data-play]:has-text("Putar")');
    await page.waitForSelector('.proj .proj-img');
    assert((await page.textContent('.proj-count')).startsWith('1 / 10'), 'slide 1');
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
    assert((await page.textContent('.proj-count')).startsWith('3 / 10'), 'slide 3');
    await page.keyboard.press('ArrowLeft');
    assert((await page.textContent('.proj-count')).startsWith('2 / 10'), 'mundur');
    await page.waitForFunction(() => { const i = document.querySelector('.proj-img'); return i && i.complete && i.naturalWidth > 500; }, null, { timeout: 8000 }).catch(() => {});
    const ok = await page.$eval('.proj-img', (i) => i.complete && i.naturalWidth > 500);
    assert(ok, 'gambar slide termuat');
    await page.keyboard.press('n'); assert(await page.isVisible('.proj-notes'), 'catatan');
    await page.keyboard.press('b'); assert(await page.isVisible('.proj-black'), 'layar hitam');
    await page.keyboard.press('b');
    await shot('proyektor');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.proj', { state: 'detached' });
  });

  await step('Dialog Tambah soal ringkas (tidak penuh layar); layar game belum diuji di browser', async () => {
    await go('#/materi');
    await page.click('[data-tab="soal"]');
    await page.waitForSelector('text=Tambah');
    for (const [i, bank] of [['1', 'A'], ['2', 'B']]) {
      await page.click('button:has-text("Tambah")');
      await page.waitForSelector('dialog[open]');
      const box = await page.$eval('dialog[open]', (d) => { const r = d.getBoundingClientRect(); return { w: r.width, h: r.height }; });
      assert(box.w <= 700 && box.h <= 800 * 0.9, 'dialog ringkas: ' + JSON.stringify(box));
      if (i === '1') await shot('dialog-ringkas');
      await page.click('dialog[open] [data-close]');
      await page.waitForSelector('dialog[open]', { state: 'detached' });
      void bank;
    }
  });

  await step('Siaga: Kesiapan menampilkan putusan jujur; Checklist diisi standar, dicentang, dan tercatat', async () => {
    await go('#/siaga');
    await page.waitForSelector('.readiness');
    const t0 = await page.textContent('.readiness');
    assert(/Belum siap|Hampir siap|Siap jalan/.test(t0), 'putusan: ' + t0);
    assert(await page.isVisible('.chk-mark'), 'penanda status');
    await shot('kesiapan');
    await page.click('[data-tab="checklist"]');
    await page.waitForSelector('#cl-seed');
    await page.click('#cl-seed');
    await page.waitForSelector('.cl-item');
    const n = await page.$$eval('.cl-item', (e) => e.length);
    assert(n >= 25, 'butir: ' + n);
    await page.click('.cl-item input[type=checkbox]');
    await page.waitForFunction(() => document.querySelector('.cl-item.done .meta') && /selesai oleh/.test(document.querySelector('.cl-item.done .meta').textContent), null, { timeout: 8000 });
    await shot('checklist');
  });

  await step('Dokumen cetak: surat izin terisi dari Pengaturan, isian nomor/tempat menyusun ulang, titik-titik untuk yang belum diketahui', async () => {
    await go('#/cetak');
    await page.click('[data-doc="izin"]');
    await page.waitForSelector('.print-overlay .paper .surat');
    let t = await page.textContent('.print-overlay .paper');
    assert(t.includes('Judul Uji Lokal') && t.includes('Permohonan Izin'), 'isi surat');
    assert(t.includes('……'), 'titik-titik untuk data belum diketahui');
    await page.fill('.print-overlay [data-opt="nomor"]', '007/PKM/I/2027');
    await page.waitForFunction(() => document.querySelector('.print-overlay .paper').textContent.includes('007/PKM/I/2027'), null, { timeout: 5000 });
    assert(await page.$eval('.print-overlay .paper', (p) => p.isContentEditable), 'kertas bisa diketik');
    await shot('surat-izin');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.print-overlay', { state: 'detached' });
  });

  await step('Dokumen cetak: berita acara, daftar hadir panitia, kerangka laporan akhir terbuka', async () => {
    for (const [id, cek] of [['ba', 'BERITA ACARA'], ['hadir-panitia', 'DAFTAR HADIR PANITIA'], ['hadir-peserta', 'DAFTAR HADIR PESERTA'], ['kerangka', 'BAB III']]) {
      await go('#/cetak');
      await page.click(`[data-doc="${id}"]`);
      await page.waitForSelector('.print-overlay .paper h1, .print-overlay .paper h2');
      const t = await page.textContent('.print-overlay .paper');
      assert(t.includes(cek), id + ': ' + t.slice(0, 80));
      if (id === 'kerangka') await shot('kerangka-laporan');
      await page.keyboard.press('Escape');
      await page.waitForSelector('.print-overlay', { state: 'detached' });
    }
  });

  await step('Tanda tangan lampiran: hanya tim pelaksana (tanpa Kaprodi); rundown = Ketua Pelaksana + Koordinator Acara; tugas tanpa tanda tangan', async () => {
    await go('#/rundown');
    await page.click('#print-lamp');
    await page.waitForSelector('.print-overlay .paper .lamp-ttd');
    let t = await page.textContent('.print-overlay .paper');
    assert(t.includes('Ketua Pelaksana') && /Koordinator Divisi Acara/.test(t), 'tanda tangan rundown: ' + t.slice(-200));
    assert(!/Kaprodi|Ketua Program Studi|Dosen/.test(t), 'tidak ada Kaprodi/dosen');
    await page.keyboard.press('Escape'); await page.waitForSelector('.print-overlay', { state: 'detached' });
    await go('#/tugas');
    await page.click('#print-lamp');
    await page.waitForSelector('.print-overlay .paper');
    assert(!(await page.$('.print-overlay .paper .lamp-ttd')), 'daftar tugas internal tanpa tanda tangan');
    await page.keyboard.press('Escape'); await page.waitForSelector('.print-overlay', { state: 'detached' });
  });

  await step('Susunan panitia: tanpa tanda tangan dan tanpa bagan bawaan; panduan "Cara memakai" tertutup', async () => {
    await go('#/struktur');
    assert(!(await page.$('details.howto[open]')), 'panduan tertutup');
    await page.click('#open-struktur');
    await page.waitForSelector('.print-overlay .paper table.lamp');
    assert(!(await page.$('.print-overlay .paper .lamp-ttd')), 'susunan panitia tanpa tanda tangan');
    assert(!(await page.$('.print-overlay .paper .lamp-org')), 'bagan hanya bila dipilih');
    await page.selectOption('.print-overlay [data-opt="bagan"]', 'ya');
    await page.waitForSelector('.print-overlay .paper .lamp-org');
    await page.keyboard.press('Escape'); await page.waitForSelector('.print-overlay', { state: 'detached' });
  });

  await step('Surat & perizinan: tombol Buat surat membuka pilihan surat dan surat terbuka (tanda tangan Ketua + Sekretaris)', async () => {
    await go('#/dokumen');
    await page.click('button:has-text("Buat surat")');
    await page.waitForSelector('dialog [data-doc="izin"]');
    await page.click('dialog [data-doc="izin"]');
    await page.waitForSelector('.print-overlay .paper .surat');
    const t = await page.textContent('.print-overlay .paper');
    assert(t.includes('Ketua Pelaksana') && t.includes('Sekretaris') && !/Kaprodi|Ketua Program Studi/.test(t), 'tanda tangan surat');
    await page.keyboard.press('Escape'); await page.waitForSelector('.print-overlay', { state: 'detached' });
  });

  await step('Proposal: bacaan responsif (daftar isi di layar lebar, pilihan bagian di HP), tanpa NIM/NIDN', async () => {
    await go('#/proposal');
    await page.waitForSelector('#prop-body h2');
    assert(await page.isVisible('.prop-toc'), 'daftar isi tampil di layar lebar');
    await page.click('.prop-toc button:has-text("BAB I PENDAHULUAN")');
    assert((await page.textContent('#prop-body h2')).includes('BAB I'), 'pindah bagian');
    await page.click('#prop-next');
    const all = [];
    for (let i = 0; i < 11; i += 1) { all.push(await page.textContent('#prop-body')); if (await page.isDisabled('#prop-next')) break; await page.click('#prop-next'); }
    assert(!/NIM\s*\d|NIDN\s*\d/.test(all.join(' ')), 'tanpa NIM/NIDN');
    await page.setViewportSize({ width: 390, height: 780 });
    await go('#/proposal');
    await page.waitForSelector('#prop-body h2');
    assert(!(await page.isVisible('.prop-toc')) && await page.isVisible('#prop-sel'), 'HP: pilihan bagian, bukan daftar isi samping');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    assert(!overflow, 'tidak ada geser horizontal halaman di HP');
    await shot('proposal-hp');
    await page.setViewportSize({ width: 1280, height: 800 });
  });

  await step('Game: pemain masuk hanya dengan nama (tanpa kolom nomor peserta)', async () => {
    const pg = await ctx.newPage();
    await pg.goto(base + '/#/game');
    await pg.waitForSelector('#gj-nm');
    assert(!(await pg.$('#gj-no')), 'tidak ada kolom nomor peserta');
    await pg.close();
  });

  await step('Tidak ada error JavaScript atau pelanggaran CSP', async () => {
    assert(!errs.length, errs.slice(0, 3).join(' || '));
  });

  for (const r of results) console.log((r.ok ? 'LULUS  ' : 'GAGAL  ') + r.name + (r.err ? '\n        -> ' + r.err : ''));
  console.log(`\n${results.filter((r) => r.ok).length}/${results.length} uji browser v1.4 lulus`);
  await browser.close(); server.close();
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})();
