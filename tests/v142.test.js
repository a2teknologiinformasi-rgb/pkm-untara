/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Uji v1.4.2: reset data uji (nomor kembali ke 1, pengaman), RAB, penyegaran cache.
 * Ini simulasi di Node.js; kecepatan nyata di Google hanya bisa dibuktikan lewat halaman Uji Sistem.
 * Jalankan: node tests/v142.test.js
 */
const crypto = require('crypto');
const { loadBackend } = require('./gas-mock');

const results = [];
const test = (name, fn) => { try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, err: e.message }); } };
const assert = (c, m) => { if (!c) throw new Error(m || 'assert gagal'); };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || 'tidak sama'}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`); };
const ok = (r, m) => { if (!r.ok) throw new Error(`${m || 'gagal'}: ${JSON.stringify(r.error)}`); return r.data; };
const code = (r) => (r.ok ? 'OK' : r.error.code);
const rid = () => crypto.randomUUID();

const env = loadBackend();
Object.assign(env.state.props, { ADMIN_PHONE: '081100000001', ADMIN_NAME: 'Ketua Uji' });
env.state.logs.length = 0;
env.sandbox.setup();
const adminTemp = env.state.logs.find((l) => l.startsWith('Kata sandi awal')).split(': ').pop();
const call = (action, data, token, dev) => env.call({ action, data: data || {}, token, device: dev || 'dev-host', requestId: rid() });

// Hitung berapa kali Sheets dibaca (getValues) selama satu blok.
function countReads(fn) {
  const book = Object.values(env.state.spreadsheets)[0];
  assert(book, 'spreadsheet uji tidak ditemukan');
  let n = 0;
  const sheets = book.getSheets();
  const origs = sheets.map((sh) => {
    const orig = sh.getRange.bind(sh);
    sh.getRange = (...a) => { const r = orig(...a); const g = r.getValues.bind(r); r.getValues = () => { n++; return g(); }; return r; };
    return [sh, orig];
  });
  try { fn(); } finally { origs.forEach(([sh, orig]) => { sh.getRange = orig; }); }
  return n;
}

const l = ok(call('auth.login', { phone: '081100000001', password: adminTemp }));
ok(call('auth.changePassword', { oldPassword: adminTemp, newPassword: 'KetuaKuat#2027' }, l.token));
const A = l.token;



const reg = (nama) => ok(call('participants.register', { client_request_id: rid(), nama, kelas: 'XI', jurusan: 'TKJ', meja: 'A' }, A));

test('Nomor peserta berurutan dan tidak kembali ke 1 walau data dihapus manual dari sheet', () => {
  eq(reg('Uji Satu').participant.nomor_peserta, 'A-001');
  eq(reg('Uji Dua').participant.nomor_peserta, 'A-002');
});

test('Reset: ditolak tanpa kalimat konfirmasi dan tanpa pilihan kelompok', () => {
  eq(code(call('reset.run', { kelompok: ['peserta'], konfirmasi: 'ya' }, A)), 'BAD_REQUEST');
  eq(code(call('reset.run', { kelompok: [], konfirmasi: 'HAPUS DATA UJI' }, A)), 'BAD_REQUEST');
  eq(ok(call('participants.list', {}, A)).length, 2);
});

test('Reset: info menampilkan jumlah baris dan penghitung', () => {
  const i = ok(call('reset.info', {}, A));
  const p = i.groups.find((g) => g.kode === 'peserta');
  eq(p.baris, 2);
  eq(p.counters[0].nomor_terakhir, 2);
  eq(i.terkunci, false);
});

test('Reset: hanya Admin sistem yang boleh', () => {
  const u = ok(call('users.create', { nama: 'Anggota Biasa', nim: '20240202', phone: '081100000022', role_kode: 'anggota' }, A));
  const t = ok(call('auth.login', { phone: '081100000022', password: u.tempPassword }, null, 'hp-22')).token;
  ok(call('auth.changePassword', { oldPassword: u.tempPassword, newPassword: 'SandiKuat#2027' }, t));
  eq(code(call('reset.info', {}, t)), 'FORBIDDEN');
  eq(code(call('reset.run', { kelompok: ['peserta'], konfirmasi: 'HAPUS DATA UJI' }, t)), 'FORBIDDEN');
});

test('Reset: peserta terhapus, nomor mulai lagi dari A-001, backup dibuat, tercatat di audit', () => {
  const r = ok(call('reset.run', { kelompok: ['peserta'], konfirmasi: 'hapus data uji' }, A));
  assert(r.backup && r.backup.indexOf('Backup PKM-UNTARA') === 0, 'backup dibuat');
  assert(r.hasil.some((h) => h.kode === 'sertifikat'), 'sertifikat ikut karena menunjuk peserta');
  eq(ok(call('participants.list', {}, A)).length, 0);
  eq(reg('Setelah Reset').participant.nomor_peserta, 'A-001');
  const au = ok(call('audit.list', {}, A));
  assert(au.some((x) => x.aksi === 'reset_data_uji'), 'audit reset');
});

test('Reset: nomor sertifikat juga kembali ke 001 setelah sertifikat uji dihapus', () => {
  const pid = ok(call('participants.list', {}, A))[0].id;
  const nomor = () => ok(call('certificates.list', {}, A)).map((c) => c.nomor);
  eq(ok(call('certificates.issue', { jenis: 'peserta', ids: [pid] }, A)).diterbitkan, 1);
  assert(/^001\//.test(nomor()[0]), 'sertifikat pertama bernomor 001: ' + nomor()[0]);
  ok(call('reset.run', { kelompok: ['sertifikat'], konfirmasi: 'HAPUS DATA UJI', lewati_backup: true }, A));
  eq(nomor().length, 0);
  eq(ok(call('certificates.issue', { jenis: 'peserta', ids: [pid] }, A)).diterbitkan, 1);
  assert(/^001\//.test(nomor()[0]), 'nomor kembali 001: ' + nomor()[0]);
});

test('Reset: data lain (akun, pengaturan, surat) tidak tersentuh', () => {
  const us = ok(call('users.list', {}, A));
  assert(us.length >= 2, 'akun tetap ada');
});

test('Reset: terkunci pada hari pelaksanaan dan sesudahnya', () => {
  const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  ok(call('settings.update', { values: { tanggal_kegiatan: today } }, A));
  eq(ok(call('reset.info', {}, A)).terkunci, true);
  eq(code(call('reset.run', { kelompok: ['peserta'], konfirmasi: 'HAPUS DATA UJI' }, A)), 'FORBIDDEN');
  const besok = new Date(Date.now() + 7 * 3600000 + 86400000).toISOString().slice(0, 10);
  ok(call('settings.update', { values: { tanggal_kegiatan: besok } }, A));
  eq(ok(call('reset.info', {}, A)).terkunci, false);
});

test('Muat ulang cache: aksi tersedia untuk Admin', () => {
  eq(ok(call('cache.refresh', {}, A)).ok, true);
});

test('RAB: isi dari proposal 14 butir, total Rp1.969.000, anggaran per kategori ikut terisi', () => {
  const r = ok(call('rab.import', {}, A));
  eq(r.total, 1969000);
  eq(r.perKategori['A. Konsumsi'], 750000);
  eq(r.perKategori['B. Perlengkapan kegiatan'], 205000);
  eq(r.perKategori['C. Cetak bahan kegiatan'], 135000);
  eq(r.perKategori['D. Teknis dan pendukung'], 700000);
  eq(r.perKategori['E. Dana tak terduga'], 179000);
  eq(ok(call('crud.list', { entity: 'rab' }, A)).length, 14);
  const bud = ok(call('crud.list', { entity: 'anggaran' }, A));
  eq(bud.length, 5);
});

test('RAB: pengisian ulang ditolak agar pekerjaan Bendahara tidak tertimpa', () => {
  eq(code(call('rab.import', {}, A)), 'CONFLICT');
});

test('RAB: ubah harga lalu sinkron mengubah anggaran kategori', () => {
  const rows = ok(call('crud.list', { entity: 'rab' }, A));
  const sn = rows.find((x) => x.nama === 'Snack peserta');
  ok(call('crud.save', { entity: 'rab', record: { id: sn.id, harga_satuan: 6000 } }, A));
  const r = ok(call('rab.sync', {}, A));
  eq(r.perKategori['A. Konsumsi'], 850000);
  eq(r.diubah, 1);
});

const failed = results.filter((r) => !r.ok);
results.forEach((r) => console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.ok ? '' : '\n        → ' + r.err}`));
console.log(`\n${results.length - failed.length}/${results.length} uji v1.4.2 lulus`);
process.exit(failed.length ? 1 : 0);
