/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Uji browser ujung-ke-ujung v1.0 dengan Chrome ukuran iPhone (390x844, DPR 3, sentuh) + laptop.
 * Menguji frontend + logika backend yang sama (layanan Google disimulasikan). Bukan Safari iOS asli:
 * tampilan di iPhone sungguhan tetap dikonfirmasi lewat halaman Uji Sistem setelah deploy.
 *   node tests/e2e.test.js
 */
const path = require('path');
const fs = require('fs');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const { start } = require('./server');

const SHOTS = path.join(__dirname, 'screenshots');
fs.rmSync(SHOTS, { recursive: true, force: true });
fs.mkdirSync(SHOTS, { recursive: true });
const results = [];
let stopAll = false;
const step = async (name, fn) => {
  if (stopAll) { results.push({ name, ok: false, err: 'dilewati (langkah sebelumnya gagal)' }); return; }
  const t = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t }); }
  catch (e) {
    results.push({ name, ok: false, err: e.message.split('\n')[0] });
    if (net) { net.down = false; } if (ctxRef) await ctxRef.setOffline(false).catch(() => {});
    if (pageRef) await pageRef.screenshot({ path: path.join(SHOTS, 'GAGAL-' + results.length + '.png') }).catch(() => {});
    if (process.env.STOP) stopAll = true;
  }
};
let net = null, ctxRef = null, pageRef = null;
const assert = (c, m) => { if (!c) throw new Error(m); };
// 1x1 PNG untuk bukti pembayaran
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

(async () => {
  const started = await start(8788);
  const { server, env } = started; net = started.net;
  const base = 'http://localhost:8788';
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const iphone = {
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, acceptDownloads: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    locale: 'id-ID', timezoneId: 'Asia/Jakarta'
  };
  const ctx = await browser.newContext(iphone);
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  ctxRef = ctx; pageRef = page;
  const consoleErrors = [];
  const watch = (p) => {
    p.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    p.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));
  };
  watch(page);
  const shot = (n, full = false) => page.screenshot({ path: path.join(SHOTS, n + '.png'), fullPage: full });
  const go = async (hash) => { await page.goto(base + '/app/' + hash); await page.waitForSelector('#main .page-head, #main .dash-hero, #main .tabs, #main .alert', { timeout: 20000 }); };
  const ok = () => page.waitForSelector('.toast.ok');
  const dialog = 'dialog[open]';
  const ADMIN_PW = 'KetuaBaru#2027';
  const member = {};
  const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 31 * 3600000).toISOString().slice(0, 10);

  await step('Situs publik tampil (data belum diisi ditandai jelas)', async () => {
    await page.goto(base + '/');
    await page.waitForSelector('.hero h1');
    assert((await page.textContent('.hero h1')).includes('belum ditetapkan'), 'judul kosong ditandai');
    assert((await page.textContent('#p-main')).includes('Saryani'), 'dosen tampil');
    await shot('01-publik-beranda');
  });

  await step('Masuk: sandi salah ditolak; sandi awal -> wajib ganti -> beranda', async () => {
    await page.goto(base + '/app/');
    await page.waitForSelector('#phone');
    await shot('02-masuk');
    await page.fill('#phone', '081200000001');
    await page.fill('#pw', 'salah-sekali');
    await page.click('button[type=submit]');
    await page.waitForSelector('.alert.err');
    await page.fill('#pw', env.adminTemp);
    await page.click('button[type=submit]');
    await page.waitForSelector('#old');
    await page.fill('#old', env.adminTemp);
    await page.fill('#pw1', ADMIN_PW);
    await page.fill('#pw2', ADMIN_PW);
    await page.click('button[type=submit]');
    await page.waitForSelector('text=Halo, Ketua (uji lokal)');
    await page.waitForSelector('.stat-grid');
    await shot('03-beranda-admin');
  });

  await step('Menu dikelompokkan, lonceng notifikasi ada, navigasi bawah tampil', async () => {
    assert(await page.isVisible('#bell'), 'lonceng');
    assert(await page.isVisible('.bottom-nav'), 'navigasi bawah');
    await page.click('#open-menu');
    await page.waitForSelector('.drawer');
    const groups = await page.$$eval('.drawer .nav-group', (e) => e.map((x) => x.textContent));
    assert(['Kepanitiaan', 'Administrasi', 'Operasional', 'Hari-H', 'Edukasi', 'Hasil', 'Sistem'].every((g) => groups.includes(g)), 'grup menu: ' + groups.join(','));
    await shot('04-menu');
    await page.click('#drawer-close');
    await page.click('#bell');
    await page.waitForSelector(dialog);
    await shot('05-notifikasi');
    await page.click(`${dialog} .dialog-actions [data-close]`);
  });

  await step('Pengaturan kegiatan diisi dan tampil di situs publik', async () => {
    await go('#/pengaturan');
    const set = { judul_kegiatan: 'Judul Uji Lokal (bukan data resmi)', tema_kegiatan: 'Tema uji', tanggal_kegiatan: tomorrow,
      daftar_kelas: 'X, XI, XII', daftar_jurusan: 'TKJ, AKL', meja_registrasi: 'A, B', penanda_tangan_1_nama: 'Ketua Uji', penanda_tangan_1_jabatan: 'Ketua Pelaksana' };
    for (const [k, v] of Object.entries(set)) await page.fill('#s-' + k, v);
    await page.click('#sf button[type=submit]');
    await ok();
    await page.goto(base + '/#/beranda');
    await page.waitForFunction(() => document.querySelector('.hero h1') && document.querySelector('.hero h1').textContent.includes('Judul Uji Lokal'));
  });

  await step('Admin menambah anggota (sandi awal sekali tampil) dan nomor ganda ditolak', async () => {
    await go('#/pengguna');
    await page.click('#add');
    await page.fill('#u-nama', 'Siti Anggota');
    await page.fill('#u-phone', '0812 0000 0055');
    await page.fill('#u-nim', '20240055');
    await page.selectOption('#u-div', { label: 'Acara' });
    await page.check('input[name="u-role"][value="anggota"]');
    await page.click('#uf button[type=submit]');
    await page.waitForSelector('.secret-box');
    member.temp = (await page.textContent('.secret-box')).trim();
    member.phone = '081200000055';
    await shot('06-sandi-awal');
    await page.click(`${dialog} [data-close]`);
    await page.waitForSelector('text=Siti Anggota');
    await page.click('#add');
    await page.fill('#u-nama', 'Duplikat');
    await page.fill('#u-phone', '6281200000055');
    await page.fill('#u-nim', '20240056');
    await page.click('#uf button[type=submit]');
    await page.waitForSelector('#dmsg .alert');
    assert((await page.textContent('#dmsg')).includes('sudah dipakai'), 'pesan ganda');
    await page.click(`${dialog} [data-close]`);
  });

  await step('Tugas Hari-H: Siti diberi peran Petugas Registrasi sementara', async () => {
    await page.click('.tab[data-tab="duty"]');
    await page.waitForSelector('#df');
    await page.selectOption('#d-m', { label: 'Siti Anggota · Acara' });
    await page.selectOption('#d-r', 'petugas_registrasi');
    await page.fill('#d-a', today + 'T00:00');
    await page.fill('#d-b', tomorrow + 'T23:00');
    await page.click('#df button[type=submit]');
    await ok();
    await page.waitForSelector('.list-item:has-text("Siti Anggota") .badge.ok');
    await shot('07-tugas-harih');
    await page.click('.tab[data-tab="akun"]');
  });

  await step('Tugas: buat tugas untuk Siti, tampil dengan status', async () => {
    await go('#/tugas');
    await page.click('#add');
    await page.fill('#f-judul', 'Siapkan daftar hadir kertas cadangan');
    await page.selectOption('#f-pic_member_id', { label: 'Siti Anggota · Acara' });
    await page.fill('#f-tenggat', today);
    await page.click('#cf button[type=submit]');
    await ok();
    await page.waitForSelector('text=Siapkan daftar hadir kertas cadangan');
    await shot('08-tugas');
  });

  await step('Keuangan: pemasukan, pengajuan -> verifikasi -> setuju -> bayar dengan bukti; saldo hanya turun setelah dibayar', async () => {
    await go('#/keuangan');
    await page.click('.tab[data-tab="pemasukan"]');
    await page.waitForSelector('#add');
    await page.click('#add');
    await page.fill('#f-tanggal', today);
    await page.fill('#f-sumber', 'Kas awal (uji)');
    await page.fill('#f-nominal', '500000');
    await page.click('#cf button[type=submit]');
    await ok();
    await page.click('.tab[data-tab="pengeluaran"]');
    await page.waitForSelector('#add');
    await page.click('#add');
    await page.fill('#f-tanggal', today);
    await page.fill('#f-nominal', '150000');
    await page.fill('#f-penerima', 'Toko Uji');
    await page.fill('#f-deskripsi', 'Banner kegiatan (uji)');
    await page.click('#cf button[type=submit]');
    await page.waitForSelector('text=Toko Uji');
    const act = async (label) => { await page.click(`#list .list-item:has-text("Toko Uji") button:has-text("${label}")`); };
    await act('Kirim pengajuan'); await page.waitForSelector('#list button:has-text("Verifikasi")');
    await act('Verifikasi'); await page.waitForSelector('#list .badge:has-text("Diverifikasi")');
    await act('Putuskan'); await page.waitForSelector('#dc');
    await page.click('#dc button[type=submit]');
    await page.waitForSelector('#list button:has-text("Catat dibayar")');
    await page.click('.tab[data-tab="ringkasan"]');
    await page.waitForSelector('.stat-grid');
    assert((await page.textContent('.stat-grid .stat')).includes('500.000'), 'saldo belum berkurang sebelum dibayar');
    await page.click('.tab[data-tab="pengeluaran"]');
    await act('Catat dibayar'); await page.waitForSelector('#py');
    await page.setInputFiles('#py-f', { name: 'nota.png', mimeType: 'image/png', buffer: PNG });
    await page.click('#py button[type=submit]');
    await ok();
    await page.click('.tab[data-tab="ringkasan"]');
    await page.waitForSelector('.stat-grid');
    assert((await page.textContent('.stat-grid .stat')).includes('350.000'), 'saldo 350.000 setelah dibayar');
    await shot('09-keuangan-ringkasan', true);
  });

  await step('Registrasi Hari-H online: nama+kelas+jurusan -> HADIR + nomor otomatis', async () => {
    await go('#/registrasi');
    await page.waitForSelector('#rf');
    await page.fill('#nama', 'Budi Santoso');
    await page.selectOption('#kelas', 'XI');
    await page.selectOption('#jurusan', 'TKJ');
    await page.click('#rf button[type=submit]');
    await page.waitForSelector('.reg-number');
    member.nomor1 = (await page.textContent('.reg-number')).trim();
    assert(/^A-\d{3}$/.test(member.nomor1), 'nomor meja A: ' + member.nomor1);
    assert((await page.inputValue('#nama')) === '', 'form kosong lagi');
    await shot('10-registrasi-online');
  });

  await step('Registrasi OFFLINE: tersimpan di HP, aplikasi tetap terbuka saat dimuat ulang, terkirim saat online', async () => {
    await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 15000 });
    net.down = true;
    await ctx.setOffline(true);
    for (const n of ['Citra Lestari', 'Dedi Kurniawan']) {
      await page.fill('#nama', n);
      await page.click('#rf button[type=submit]');
      await page.waitForSelector(`#hasil .alert.warn:has-text("${n.split(' ')[0]}")`);
    }
    assert((await page.textContent('#qn')).trim() === '2', 'antrean 2');
    await page.reload();
    await page.waitForSelector('#rf', { timeout: 20000 });
    assert((await page.textContent('#qn')).trim() === '2', 'antrean tetap 2 setelah muat ulang offline');
    assert(await page.isVisible('.banner.offline'), 'banner offline');
    await shot('11-registrasi-offline');
    net.down = false;
    await ctx.setOffline(false);
    await page.waitForFunction(() => document.getElementById('qn').textContent.trim() === '0', null, { timeout: 30000 });
  });

  await step('Rekap peserta: 3 hadir, nomor unik', async () => {
    await go('#/peserta');
    await page.waitForSelector('.stat .num');
    assert((await page.textContent('.stat .num')).trim() === '3', 'hadir 3: ' + (await page.textContent('.stat .num')));
    const nums = await page.$$eval('#list .badge.info', (e) => e.map((x) => x.textContent));
    assert(new Set(nums).size === 3, 'nomor unik: ' + nums.join(','));
    await shot('12-peserta');
  });

  await step('Konsumsi: item dibuat, peserta menerima sekali (tidak bisa dobel)', async () => {
    await go('#/konsumsi');
    await page.click('.tab[data-tab="item"]');
    await page.waitForSelector('#add');
    await page.click('#add');
    await page.fill('#f-nama', 'Snack box');
    await page.fill('#f-stok', '200');
    await page.click('#cf button[type=submit]');
    await ok();
    await page.click('.tab[data-tab="bagi"]');
    await page.waitForSelector('#kq');
    await page.fill('#kq', 'Budi');
    await page.click('[data-give]');
    await page.waitForSelector('.list-item .badge.ok:has-text("Diterima")');
    assert(!(await page.$('.list-item:has-text("Budi") [data-give]')), 'tombol terima hilang setelah diterima');
    await shot('13-konsumsi');
  });

  await step('Sertifikat: terbitkan, unduh PDF gabungan (berkas PDF valid)', async () => {
    await go('#/sertifikat');
    await page.waitForSelector('#issue');
    await page.click('#issue');
    await page.click(`${dialog} [data-ok]`);
    await page.waitForSelector('#list .list-item');
    const meta = await page.textContent('#list .list-item .meta.mono');
    const m = meta.match(/^(.+?) · kode (\w+)/);
    assert(m, 'nomor & kode: ' + meta);
    member.cert = { no: m[1].trim(), k: m[2] };
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.click('#dl-all')]);
    const file = path.join(SHOTS, 'sertifikat-uji.pdf');
    await dl.saveAs(file);
    const head = fs.readFileSync(file).subarray(0, 5).toString();
    assert(head === '%PDF-', 'berkas PDF');
    member.pdfSize = fs.statSync(file).size;
    await shot('14-sertifikat');
  });

  await step('Sertifikat: dialog Logo & tanda tangan (Ketua Pelaksana + Kaprodi) bisa diubah dan tersimpan', async () => {
    await go('#/sertifikat');
    await page.waitForSelector('#design');
    await page.click('#design');
    await page.waitForSelector('#dz-j1');
    assert((await page.inputValue('#dz-j1')) === 'Ketua Pelaksana', 'jabatan 1 bawaan Ketua Pelaksana');
    assert((await page.inputValue('#dz-j2')) === 'Kaprodi Teknologi Informasi', 'jabatan 2 bawaan Kaprodi Teknologi Informasi');
    assert((await page.textContent('dialog[open]')).includes('Logo universitas'), 'ada unggahan logo universitas');
    await page.fill('#dz-n1', 'Nama Ketua Uji');
    await page.fill('#dz-j2', 'Kepala Program Studi');
    await page.click('dialog[open] button[type=submit]');
    await page.waitForSelector('.toast');
    await page.click('dialog[open] [data-close]');
    await page.waitForSelector('#design');
    await page.click('#design');
    await page.waitForSelector('#dz-n1');
    assert((await page.inputValue('#dz-n1')) === 'Nama Ketua Uji', 'nama tersimpan');
    assert((await page.inputValue('#dz-j2')) === 'Kepala Program Studi', 'jabatan tersimpan');
    await page.fill('#dz-j2', 'Kaprodi Teknologi Informasi');
    await page.click('dialog[open] button[type=submit]');
    await page.waitForTimeout(300);
    await page.click('dialog[open] [data-close]');
  });

  await step('Verifikasi sertifikat publik dari tautan QR: SAH; kode salah: tidak valid', async () => {
    await page.goto(`${base}/#/sertifikat?no=${encodeURIComponent(member.cert.no)}&k=${member.cert.k}`);
    await page.waitForSelector('.cert-ok');
    assert((await page.textContent('.cert-ok')).includes('SAH'), 'SAH');
    await shot('15-verifikasi-sah');
    await page.fill('#vk', 'ZZZZZZZZ');
    await page.click('#vf button[type=submit]');
    await page.waitForSelector('#vr .alert.err, #vr .cert-bad');
  });

  await step('Evaluasi: admin membuka formulir, peserta mengisi di situs publik, hasil masuk', async () => {
    await go('#/evaluasi');
    await page.waitForSelector('#list .list-item');
    await page.click('#list .list-item:has-text("Peserta") button:has-text("Buka"), #list .list-item:first-child button:has-text("Buka")');
    await page.waitForSelector('#list .badge:has-text("Dibuka")');
    await page.goto(base + '/#/evaluasi');
    await page.waitForSelector('#evf');
    const groups = await page.$$eval('#evf input[type=radio][required]', (e) => [...new Set(e.map((x) => x.name))]);
    for (const g of groups) {
      const v = await page.$eval(`#evf input[name="${g}"]`, (x) => x.value);
      await page.click(`#evf label:has(> input[name="${g}"][value="${v.replace(/"/g, '\\"')}"])`);
    }
    for (const t of await page.$$('#evf textarea[required], #evf input[required]:not([type=radio])')) await t.fill('Jawaban uji');
    await shot('16-evaluasi-publik', true);
    await page.click('#evf button[type=submit]');
    await page.waitForSelector('#ev .alert.ok');
    await page.reload();
    await page.waitForSelector('#ev .alert.ok');
  });

  await step('Laporan: pratinjau peserta dari database, ekspor PDF terunduh', async () => {
    await go('#/laporan');
    await page.waitForSelector('#jenis');
    await page.selectOption('#jenis', 'peserta');
    await page.click('#pv');
    await page.waitForSelector('[data-fmt="pdf"]');
    assert((await page.textContent('#out')).includes('Budi Santoso'), 'data peserta dari database');
    const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.click('[data-fmt="pdf"]')]);
    assert(/\.pdf$/.test(dl.suggestedFilename()), 'nama berkas pdf: ' + dl.suggestedFilename());
    await shot('17-laporan', true);
  });

  await step('Bank soal: admin menambah 3 soal', async () => {
    await go('#/materi');
    await page.click('.tab[data-tab="soal"]');
    await page.waitForSelector('#add');
    const soal = [['Lambang negara Indonesia adalah', 'Garuda Pancasila\nBanteng\nPadi\nBintang', '1'],
      ['Sila ketiga Pancasila', 'Ketuhanan\nPersatuan Indonesia\nKerakyatan\nKeadilan', '2'],
      ['Hari Kemerdekaan Indonesia', '1 Juni\n17 Agustus\n28 Oktober\n10 November', '2']];
    for (const [q, o, k] of soal) {
      await page.click('#add');
      await page.fill('#f-bank', 'PKn');
      await page.fill('#f-pertanyaan', q);
      await page.fill('#f-opsi_json', o);
      await page.fill('#f-kunci', k);
      await page.click('#cf button[type=submit]');
      await page.waitForSelector(`#list .list-item:has-text("${q}")`);
    }
  });

  await step('Game live (gaya Kahoot): host di laptop, 2 pemain iPhone, skor & podium', async () => {
    const hostCtx = await browser.newContext({ viewport: { width: 1366, height: 768 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const host = await hostCtx.newPage();
    host.setDefaultTimeout(15000);
    watch(host);
    await host.goto(base + '/app/');
    await host.fill('#phone', '081200000001'); await host.fill('#pw', ADMIN_PW); await host.click('button[type=submit]');
    await host.waitForSelector('text=Halo, Ketua');
    await host.goto(base + '/app/#/game');
    await host.waitForSelector('#gf');
    await host.fill('#g-j', 'Cerdas Cermat Uji');
    await host.selectOption('#g-d', '20');
    await host.uncheck('#g-a');
    await host.click('#gf button[type=submit]');
    await host.waitForSelector('.g-bigpin');
    const pin = (await host.textContent('.g-bigpin')).trim();
    assert(/^\d{6}$/.test(pin), 'PIN ' + pin);
    const players = [];
    for (const [nama, n] of [['Budi Santoso', 'p1'], ['Citra Dewi', 'p2']]) {
      const c = await browser.newContext(iphone);
      const p = await c.newPage(); p.setDefaultTimeout(15000); watch(p);
      await p.goto(`${base}/#/game?pin=${pin}`);
      await p.waitForSelector('#gj-nm');
      await p.fill('#gj-nm', nama);
      await p.click('#gj button[type=submit]');
      await p.waitForSelector('text=Kamu sudah masuk');
      players.push({ c, p, n });
    }
    await players[0].p.screenshot({ path: path.join(SHOTS, '25-game-hp-lobby.png') });
    await host.waitForSelector('.g-count-big:has-text("2 pemain")');
    await host.screenshot({ path: path.join(SHOTS, '26-game-host-lobby.png') });
    await host.click('[data-start]');
    for (let q = 0; q < 3; q++) {
      for (const pl of players) await pl.p.waitForSelector('[data-pick]', { timeout: 20000 });
      if (q === 0) { await players[0].p.screenshot({ path: path.join(SHOTS, '27-game-hp-soal.png') }); await host.screenshot({ path: path.join(SHOTS, '28-game-host-soal.png') }); }
      const right = ['1', '2', '2'][q];
      await players[0].p.click(`[data-pick="${right}"]`);
      await players[1].p.click(`[data-pick="${right === '1' ? '3' : '1'}"]`);
      await host.waitForSelector('[data-next]', { timeout: 20000 }); // jawaban otomatis ditampilkan karena semua sudah menjawab
      await players[0].p.waitForSelector('.g-result.ok', { timeout: 20000 });
      await players[1].p.waitForSelector('.g-result.bad', { timeout: 20000 });
      if (q === 0) { await host.screenshot({ path: path.join(SHOTS, '29-game-host-hasil.png') }); await players[0].p.screenshot({ path: path.join(SHOTS, '30-game-hp-benar.png'), fullPage: true }); }
      await host.click('[data-next]');
    }
    await host.waitForSelector('.g-podium');
    assert((await host.textContent('.pd.p1')).includes('Budi Santoso'), 'juara 1 Budi');
    await host.screenshot({ path: path.join(SHOTS, '31-game-host-podium.png') });
    await players[0].p.waitForSelector('text=Peringkat 1', { timeout: 20000 });
    await players[0].p.screenshot({ path: path.join(SHOTS, '32-game-hp-akhir.png'), fullPage: true });
    await host.click('.game-screen [data-x]');
    await host.waitForSelector('#gl [data-res]');
    await host.click('#gl [data-res]');
    await host.waitForSelector('dialog[open] table.data');
    assert((await host.textContent('dialog[open] table.data')).includes('Budi Santoso'), 'hasil tersimpan');
    await host.click('dialog[open] [data-close]');
    // Roda undian
    await host.click('.tab[data-tab="roda"]');
    await host.waitForSelector('#spin');
    await host.click('#spin');
    await host.waitForSelector('.wr-label', { timeout: 12000 });
    await host.screenshot({ path: path.join(SHOTS, '33-roda-undian.png') });
    for (const pl of players) await pl.c.close();
    await hostCtx.close();
  });

  await step('Permainan latihan publik: Kuis, Pasangkan, Susun kata, Benar/Salah kilat', async () => {
    await page.goto(base + '/#/kuis');
    await page.waitForSelector('#kb');
    await page.click('[data-mode="pasang"]');
    await page.waitForSelector('.mg-match');
    // pasangkan dengan benar menggunakan kunci yang diketahui
    const pairs = { 'Lambang negara Indonesia adalah': 'Garuda Pancasila', 'Sila ketiga Pancasila': 'Persatuan Indonesia', 'Hari Kemerdekaan Indonesia': '17 Agustus' };
    for (const [q, a] of Object.entries(pairs)) {
      await page.click(`.mg-item.q:has-text("${q}")`);
      await page.click(`.mg-item.a:has-text("${a}")`);
    }
    await page.waitForSelector('text=Semua pasangan benar');
    await page.click('[data-mode="susun"]');
    await page.waitForSelector('.mg-tiles');
    await shot('34-susun-kata');
    await page.click('[data-mode="bs"]');
    await page.waitForSelector('.mg-tf');
    await page.click('[data-tf="1"]');
    await page.click('[data-mode="kuis"]');
    await page.waitForSelector('.quiz-opt');
  });

  await step('Uji Sistem: semua uji dijalankan (simulasi)', async () => {
    await go('#/uji');
    await page.click('#run-all');
    await page.waitForFunction(() => document.querySelectorAll('.test-item.pass, .test-item.fail, .test-item.warn').length === document.querySelectorAll('.test-item').length, null, { timeout: 60000 });
    env.uji = await page.$$eval('.test-item', (els) => els.map((e) => `${e.id}:${e.classList.contains('pass') ? 'L' : e.classList.contains('fail') ? 'G' : 'C'}`));
    const fails = env.uji.filter((s) => s.endsWith(':G'));
    assert(!fails.length, 'uji gagal: ' + fails.join(','));
  });

  await step('Tidak ada geser horizontal di iPhone pada semua halaman', async () => {
    const pages = ['beranda', 'tugas', 'agenda', 'struktur', 'pengguna', 'dokumen', 'kontak', 'keuangan', 'rundown', 'inventaris', 'konsumsi', 'registrasi', 'peserta', 'materi', 'game', 'dokumentasi', 'evaluasi', 'sertifikat', 'laporan', 'pengaturan', 'audit', 'uji', 'akun'];
    const bad = [];
    for (const p of pages) {
      await go('#/' + p);
      await page.waitForTimeout(150);
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) bad.push(p);
      if (['struktur', 'rundown', 'materi', 'akun'].includes(p)) await shot('18-' + p);
    }
    for (const p of ['beranda', 'tim', 'informasi', 'materi', 'game', 'kuis', 'galeri', 'evaluasi', 'sertifikat', 'laporan', 'kontak']) {
      await page.goto(base + '/#/' + p);
      await page.waitForSelector('.pub-section h2');
      if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) bad.push('publik/' + p);
    }
    assert(!bad.length, 'overflow: ' + bad.join(','));
  });

  await step('Anggota (Siti): ganti sandi awal, melihat menu Registrasi dari tugas Hari-H, tidak bisa membuka Pengguna', async () => {
    await go('#/akun');
    await page.click('#lo');
    await page.waitForSelector('#phone');
    await page.fill('#phone', member.phone);
    await page.fill('#pw', member.temp);
    await page.click('button[type=submit]');
    await page.waitForSelector('#old');
    await page.fill('#old', member.temp);
    await page.fill('#pw1', 'SitiPunyaSandi#9');
    await page.fill('#pw2', 'SitiPunyaSandi#9');
    await page.click('button[type=submit]');
    await page.waitForSelector('text=Halo, Siti Anggota');
    await shot('19-beranda-anggota');
    await page.click('#open-menu');
    const menu = await page.textContent('.drawer');
    assert(menu.includes('Registrasi peserta'), 'menu registrasi dari tugas Hari-H');
    assert(!menu.includes('Pengguna') && !menu.includes('Audit'), 'menu admin tersembunyi');
    await page.click('#drawer-close');
    await page.goto(base + '/app/#/pengguna');
    await page.waitForSelector('text=Halo, Siti Anggota');
    assert(page.url().endsWith('#/beranda'), 'URL langsung ditolak');
    await go('#/tugas');
    await page.waitForSelector('text=Siapkan daftar hadir kertas cadangan');
  });

  await step('Lupa kata sandi lewat OTP WhatsApp (MPWA disimulasikan)', async () => {
    await go('#/akun');
    await page.click('#lo');
    await page.waitForSelector('#phone');
    await page.click('text=Lupa kata sandi?');
    await page.waitForSelector('h1:has-text("Lupa kata sandi")');
    await page.fill('#phone', member.phone);
    env.lastMessages.length = 0;
    await page.click('#f button[type=submit]');
    await page.waitForSelector('#code');
    const msg = env.lastMessages.find((m) => m.number === '6281200000055');
    assert(msg, 'OTP dikirim ke nomor anggota');
    await page.fill('#code', msg.message.match(/(\d{6})/)[1]);
    await page.click('#f button[type=submit]');
    await page.waitForSelector('#pw1');
    await page.fill('#pw1', 'SandiSetelahOtp#1');
    await page.fill('#pw2', 'SandiSetelahOtp#1');
    await page.click('#f button[type=submit]');
    await page.waitForSelector('#phone');
    await page.fill('#phone', member.phone);
    await page.fill('#pw', 'SandiSetelahOtp#1');
    await page.click('button[type=submit]');
    await page.waitForSelector('text=Halo, Siti Anggota');
  });

  await step('Laptop 1366x800: sidebar berkelompok, navigasi bawah tersembunyi', async () => {
    const desk = await browser.newContext({ viewport: { width: 1366, height: 800 }, locale: 'id-ID', timezoneId: 'Asia/Jakarta' });
    const p2 = await desk.newPage();
    watch(p2);
    await p2.goto(base + '/app/');
    await p2.fill('#phone', '081200000001');
    await p2.fill('#pw', ADMIN_PW);
    await p2.click('button[type=submit]');
    await p2.waitForSelector('text=Halo, Ketua');
    assert(await p2.isVisible('.sidebar'), 'sidebar');
    assert(!(await p2.isVisible('.bottom-nav')), 'bottom nav tersembunyi');
    await p2.screenshot({ path: path.join(SHOTS, '20-beranda-laptop.png') });
    for (const [h, n] of [['#/keuangan', '21-keuangan-laptop'], ['#/peserta', '22-peserta-laptop'], ['#/laporan', '23-laporan-laptop']]) {
      await p2.goto(base + '/app/' + h);
      await p2.waitForSelector('#main .page-head, #main .tabs');
      await p2.waitForTimeout(400);
      await p2.screenshot({ path: path.join(SHOTS, n + '.png') });
    }
    await p2.goto(base + '/');
    await p2.waitForSelector('.hero h1');
    await p2.screenshot({ path: path.join(SHOTS, '24-publik-laptop.png') });
    await desk.close();
  });

  await step('Tidak ada error JavaScript atau pelanggaran CSP di konsol', async () => {
    const relevant = consoleErrors.filter((e) => !/favicon|ERR_INTERNET_DISCONNECTED|ERR_CONNECTION|Failed to fetch|net::ERR|status of 4\d\d|drive\.google\.com/.test(e));
    assert(relevant.length === 0, relevant.slice(0, 4).join(' | '));
  });

  await browser.close();
  server.close();
  for (const r of results) console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.ok ? '' : '\n       -> ' + r.err}`);
  console.log(`\nUji Sistem (simulasi): ${(env.uji || []).join(' ')}`);
  console.log(`PDF sertifikat gabungan: ${member.pdfSize || '-'} byte`);
  console.log(`${results.filter((r) => r.ok).length}/${results.length} uji browser lulus`);
  process.exitCode = results.every((r) => r.ok) ? 0 : 1;
})();
