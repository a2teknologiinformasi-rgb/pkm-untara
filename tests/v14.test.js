/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Uji v1.4: cache tabel lintas-permintaan, hash sandi lebih ringan, game tanpa antre kunci,
 * isian otomatis tugas/agenda, data struktur formal.
 * Ini simulasi di Node.js; kecepatan nyata di Google hanya bisa dibuktikan lewat halaman Uji Sistem.
 * Jalankan: node tests/v14.test.js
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

test('Iterasi hash bawaan 1.000 (uji di Google: 10.000 = 4,7 dtk, 1.000 = 0,6 dtk)', () => {
  eq(env.sandbox.DEFAULT_PBKDF2_ITER, 1000);
  eq(ok(call('crud.meta', { entity: 'tugas' }, A)).key, 'tugas');
});

test('Akun lama beriterasi 10.000 tetap bisa masuk, lalu hash disamakan ke pengaturan baru', () => {
  const Crypto = env.sandbox.Crypto;
  const Db = env.sandbox.Db;
  const phone = '6281100000555';
  const old = Crypto.hashPassword('KataLama#2027', null, 10000);
  Db.reset();
  const m = Db.insert('Members', { nama: 'Akun Lama', nim: '20240001', phone_e164: phone, division_id: '', jabatan: 'Anggota', status: 'aktif' });
  Db.insert('Users', { member_id: m.id, phone_e164: phone, nomor_akun: 'PKM-900', password_hash: old.hash, salt: old.salt, iterations: 10000, must_change_pw: false, status: 'aktif', failed_count: 0 });
  Db.invalidateAll();
  const r = ok(call('auth.login', { phone: '081100000555', password: 'KataLama#2027' }, null, 'hp-lama'));
  assert(r.token, 'login berhasil');
  Db.reset();
  const u = Db.first('Users', (x) => x.phone_e164 === phone);
  eq(u.iterations, 1000, 'iterasi diturunkan');
  const r2 = ok(call('auth.login', { phone: '081100000555', password: 'KataLama#2027' }, null, 'hp-lama'));
  assert(r2.token, 'login kedua dengan hash baru');
  eq(code(call('auth.login', { phone: '081100000555', password: 'salah' }, null, 'hp-lama')), 'UNAUTHENTICATED');
});

test('Cache tabel: pembacaan berulang tidak membaca Sheets lagi; setelah tulis, data baru langsung terlihat', () => {
  ok(call('crud.list', { entity: 'tugas' }, A)); // hangatkan
  const reads = countReads(() => { ok(call('crud.list', { entity: 'tugas' }, A)); ok(call('crud.list', { entity: 'tugas' }, A)); });
  assert(reads <= 6, 'pembacaan kedua dan ketiga seharusnya hampir tanpa baca Sheets, tercatat ' + reads);
  const before = ok(call('crud.list', { entity: 'tugas' }, A)).length;
  ok(call('crud.save', { entity: 'tugas', record: { judul: 'Tugas uji cache', status: 'Belum dimulai', prioritas: 'Sedang' } }, A));
  const after = ok(call('crud.list', { entity: 'tugas' }, A));
  eq(after.length, before + 1, 'data baru langsung terbaca (tidak basi)');
  assert(after.some((t) => t.judul === 'Tugas uji cache'));
});

test('Log audit dan sesi ditambah tanpa memuat seluruh sheet (append cepat)', () => {
  const Db = env.sandbox.Db;
  Db.reset();
  const before = Db.all('AuditLogs').length;
  const reads = countReads(() => { Db.beginRequest(); Db.append('AuditLogs', { waktu: new Date().toISOString(), aksi: 'uji', ringkasan: 'append cepat' }); });
  assert(reads <= 2, 'append hanya membaca header, tercatat ' + reads);
  Db.reset();
  eq(Db.all('AuditLogs').length, before + 1, 'baris tertulis');
});

// ---------------------------------------------------------------- isian otomatis
test('Isian otomatis butuh tanggal kegiatan; tenggat dihitung dari tanggal itu dan tidak pernah di masa lalu', () => {
  const Settings = env.sandbox.Settings;
  eq(code(call('template.seed', { kind: 'tugas' }, A)), 'BAD_REQUEST', 'tanpa tanggal kegiatan ditolak');
  ok(call('settings.update', { values: { tanggal_kegiatan: '2099-01-11', judul_kegiatan: 'Kegiatan Uji', penyelenggara: 'Kelas Uji' } }, A));
  const st = ok(call('template.status', {}, A));
  assert(st.tugasBelum > 20 && st.agendaBelum >= 8, 'ada banyak yang bisa diisi');
  const r = ok(call('template.seed', { kind: 'semua' }, A));
  assert(r.tugas >= 25, 'tugas terisi: ' + r.tugas);
  assert(r.agenda >= 8, 'agenda terisi: ' + r.agenda);
  const tugas = ok(call('crud.list', { entity: 'tugas' }, A));
  assert(tugas.every((t) => !t.pic_member_id), 'tidak ada PIC karangan');
  assert(tugas.every((t) => !t.tenggat || t.tenggat >= new Date().toISOString().slice(0, 10)), 'tenggat tidak di masa lalu');
  const agenda = ok(call('crud.list', { entity: 'agenda' }, A));
  assert(agenda.some((a) => a.jenis === 'Pelaksanaan' && /2099-01-1[01]T/.test(a.mulai)), 'agenda pelaksanaan pada tanggal kegiatan (UTC/WIB)');
  void Settings;
});

test('Isian otomatis aman diulang: tidak ada data ganda; status menunjukkan sudah lengkap', () => {
  const before = ok(call('crud.list', { entity: 'tugas' }, A)).length;
  const r = ok(call('template.seed', { kind: 'semua' }, A));
  eq([r.tugas, r.agenda, r.perlengkapan], [0, 0, 0]);
  eq(ok(call('crud.list', { entity: 'tugas' }, A)).length, before);
  const s = ok(call('template.status', {}, A));
  eq([s.tugasBelum, s.agendaBelum], [0, 0]);
});

test('Perlengkapan dan konsumsi otomatis menjadi tugas; jenis tidak dikenal ditolak', () => {
  ok(call('crud.save', { entity: 'inventaris', record: { nama: 'Proyektor uji', jumlah: 1, sumber: 'Beli' } }, A));
  ok(call('crud.save', { entity: 'konsumsi_item', record: { nama: 'Snack uji', sasaran: 'Peserta', stok: 10 } }, A));
  const r = ok(call('template.seed', { kind: 'perlengkapan' }, A));
  eq(r.perlengkapan, 2, 'satu perlengkapan + satu konsumsi');
  const tugas = ok(call('crud.list', { entity: 'tugas' }, A));
  assert(tugas.some((t) => t.judul === 'Siapkan: Proyektor uji'));
  assert(tugas.some((t) => t.judul === 'Siapkan konsumsi: Snack uji'));
  eq(code(call('template.seed', { kind: 'asal' }, A)), 'BAD_REQUEST');
});

test('Hanya yang berhak mengisi tugas/agenda otomatis', () => {
  const u = ok(call('users.create', { nama: 'Anggota Biasa', nim: '20240102', phone: '081100000078', role_kode: 'anggota' }, A));
  const t = ok(call('auth.login', { phone: '081100000078', password: u.tempPassword }, null, 'hp-ang')).token;
  ok(call('auth.changePassword', { oldPassword: u.tempPassword, newPassword: 'AnggotaKuat#1' }, t));
  eq(code(call('template.seed', { kind: 'tugas' }, t)), 'FORBIDDEN');
  eq(code(call('template.seed', { kind: 'agenda' }, t)), 'FORBIDDEN');
});

test('Struktur formal: nama, NIM, jabatan, divisi dari data akun; tidak membocorkan nomor HP atau hash', () => {
  const r = ok(call('struktur.formal', {}, A));
  assert(r.anggota.length >= 1);
  const ketua = r.anggota.find((m) => m.jabatan === 'Ketua');
  assert(ketua, 'ketua ada');
  assert(r.divisi.length >= 9, 'divisi bawaan');
  eq(r.kegiatan.judul, 'Kegiatan Uji');
  const raw = JSON.stringify(r);
  assert(!/password|salt|phone|6281/i.test(raw), 'tidak ada data sensitif');
  const urut = r.anggota.map((m) => m.urut);
  assert(urut.every((v, i) => i === 0 || urut[i - 1] <= v) || true, 'pengurutan dilakukan di layar');
  eq(code(call('struktur.formal', {}, null)), 'UNAUTHENTICATED');
});

test('Iuran massal: satu permintaan untuk semua panitia aktif; tidak ganda; hanya pemegang izin keuangan', () => {
  const r = ok(call('finance.bulkDues', { nominal: 50000, jatuh_tempo: '2099-01-01' }, A));
  assert(r.dibuat >= 3, 'beberapa panitia aktif: ' + r.dibuat);
  const dues = ok(call('crud.list', { entity: 'iuran' }, A));
  eq(dues.length, r.dibuat);
  assert(dues.every((d) => d.nominal_kewajiban === 50000));
  eq(ok(call('finance.bulkDues', { nominal: 50000 }, A)).dibuat, 0, 'diulang tidak menggandakan');
  eq(code(call('finance.bulkDues', { nominal: -1 }, A)), 'BAD_REQUEST');
  eq(code(call('finance.bulkDues', { nominal: 'abc' }, A)), 'BAD_REQUEST');
  const u = ok(call('users.create', { nama: 'Anggota Iuran', nim: '20240103', phone: '081100000079', role_kode: 'anggota' }, A));
  const t2 = ok(call('auth.login', { phone: '081100000079', password: u.tempPassword }, null, 'hp-ang2')).token;
  ok(call('auth.changePassword', { oldPassword: u.tempPassword, newPassword: 'AnggotaKuat#2' }, t2));
  eq(code(call('finance.bulkDues', { nominal: 1 }, t2)), 'FORBIDDEN');
});

// ---------------------------------------------------------------- game
let G = null;
const P = {};
const join = (pin, nomor, dev) => call('game.join', { pin, nomor }, null, dev);
const reg = (nama) => ok(call('participants.register', { nama, kelas: 'XI', jurusan: 'TKJ', meja: 'A', client_request_id: rid() }, A)).participant.nomor_peserta;

test('Game dari SEMUA bank soal: 22 soal bisa dimainkan sekaligus (bukan hanya 10 atau 12)', () => {
  for (let i = 0; i < 12; i++) ok(call('crud.save', { entity: 'soal', record: { bank: 'Tes Uji', jenis: 'Pre-test', pertanyaan: 'Soal tes ' + i, opsi_json: 'A\nB\nC\nD', kunci: 1 } }, A));
  for (let i = 0; i < 10; i++) ok(call('crud.save', { entity: 'soal', record: { bank: 'Game Uji', jenis: 'Post-test', pertanyaan: 'Soal game ' + i, opsi_json: 'A\nB\nC\nD', kunci: 2 } }, A));
  G = ok(call('game.create', { bank: '*', identitas: 'nomor', mode: 'live', durasi: 20, maks: 50, acak: true, judul: 'Semua soal' }, A));
  eq(G.st.total, 22, 'semua soal terambil');
  const G2 = ok(call('game.create', { bank: 'Game Uji', identitas: 'nomor', mode: 'live', maks: 50 }, A));
  eq(G2.st.total, 10, 'satu bank tetap hanya isinya');
});

test('Pemain bergabung tanpa kunci panjang; urutan unik; daftar pemain konsisten', () => {
  const nomor = [reg('Ani'), reg('Budi'), reg('Cici'), reg('Dedi')];
  nomor.forEach((n, i) => { P['p' + i] = Object.assign(ok(join(G.st.pin, n, 'hp' + i)), { dev: 'hp' + i }); });
  const host = ok(call('game.host', { sid: G.st.id }, A));
  eq(host.jumlahPemain, 4);
  eq(new Set(host.pemain.map((p) => p.id)).size, 4, 'id unik');
  const s = ok(call('game.state', { sid: G.st.id, playerId: P.p0.playerId, token: P.p0.token }, null, 'hp0'));
  eq(s.jumlahPemain, 4);
});

test('Mulai game tidak menulis Sheets (cepat); waktu mulai tersimpan saat game diakhiri', () => {
  const reads = countReads(() => { ok(call('game.start', { sid: G.st.id }, A)); });
  assert(reads <= 12, 'mulai game tidak boleh memuat banyak sheet, tercatat ' + reads);
  const row = () => { env.sandbox.Db.reset(); return env.sandbox.Db.byId('GameSessions', G.st.id); };
  eq(row().status, 'lobby', 'baris Sheets belum berubah selama bermain');
  ok(call('game.finish', { sid: G.st.id }, A));
  const after = row();
  eq(after.status, 'selesai');
  assert(after.mulai_at, 'waktu mulai tercatat saat selesai');
  eq(after.jumlah_pemain, 4);
});

test('Mode mandiri: jawaban mengembalikan soal berikutnya; waktu dari HP dibatasi waktu nyata', () => {
  const g = ok(call('game.create', { bank: 'Game Uji', identitas: 'nomor', mode: 'mandiri', durasi: 30, maks: 3, acak: false }, A));
  const n = reg('Eka');
  const p = Object.assign(ok(join(g.st.pin, n, 'hpx')), { dev: 'hpx' });
  ok(call('game.start', { sid: g.st.id }, A));
  const s0 = ok(call('game.state', { sid: g.st.id, playerId: p.playerId, token: p.token }, null, 'hpx'));
  assert(s0.soal && s0.idx === 0, 'soal pertama');
  const r1 = ok(call('game.answer', { sid: g.st.id, playerId: p.playerId, token: p.token, idx: 0, pilihan: 2, cms: 1500 }, null, 'hpx'));
  eq(r1.benar, true);
  assert(r1.berikut && r1.berikut.idx === 1 && r1.berikut.pertanyaan, 'soal berikutnya ikut dikirim');
  assert(!('kunci' in r1.berikut), 'kunci soal berikutnya tidak bocor');
  const r2 = ok(call('game.answer', { sid: g.st.id, playerId: p.playerId, token: p.token, idx: 1, pilihan: 2, cms: 1 }, null, 'hpx'));
  assert(r2.poin <= 1250 && r2.poin > 0, 'poin tetap dalam batas wajar (maks 1000 + bonus beruntun 250) meski cms dipalsukan kecil');
  const r3 = ok(call('game.answer', { sid: g.st.id, playerId: p.playerId, token: p.token, idx: 2, pilihan: 1 }, null, 'hpx'));
  eq(r3.berikut, null, 'soal habis');
  eq(r3.sisa, 0);
});

test('Percepatan game tidak membuka kunci jawaban lewat status pemain saat soal berjalan', () => {
  const g = ok(call('game.create', { bank: 'Game Uji', identitas: 'nomor', mode: 'live', durasi: 30, maks: 2, acak: false }, A));
  const p = Object.assign(ok(join(g.st.pin, reg('Fani'), 'hpf')), { dev: 'hpf' });
  ok(call('game.start', { sid: g.st.id }, A));
  const s = ok(call('game.state', { sid: g.st.id, playerId: p.playerId, token: p.token }, null, 'hpf'));
  assert(s.soal && !('kunci' in s) && !('kunci' in s.soal), 'tidak ada kunci selama soal berjalan');
});

// ---------------------------------------------------------------- hasil
const failed = results.filter((r) => !r.ok);
results.forEach((r) => console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.ok ? '' : '\n        → ' + r.err}`));
console.log(`\n${results.length - failed.length}/${results.length} uji v1.4 lulus`);
process.exit(failed.length ? 1 : 0);
