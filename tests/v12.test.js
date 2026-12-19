/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Uji perubahan v1.2.0 (PKM-UNTARA): migrasi nama, batas global publik, tugas saya, peringatan kunci soal game.
 * Jalankan: node tests/v12.test.js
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
const S = env.sandbox;
Object.assign(env.state.props, { ADMIN_PHONE: '081100000001', ADMIN_NAME: 'Ketua Uji', PBKDF2_ITER: '2000' });
env.state.logs.length = 0;
S.setup();
const adminTemp = env.state.logs.find((l) => l.startsWith('Kata sandi awal')).split(': ').pop();
const call = (action, data, token, dev) => env.call({ action, data: data || {}, token, device: dev || 'dev-uji', requestId: rid() });
const l = ok(call('auth.login', { phone: '081100000001', password: adminTemp }));
ok(call('auth.changePassword', { oldPassword: adminTemp, newPassword: 'KetuaKuat#2027' }, l.token));
const A = l.token;

test('Identitas baru: nama sistem PKM-UNTARA, versi 1.4.2, kelas 3A2 tetap sebagai pelaksana', () => {
  const pub = ok(call('settings.public', {}));
  const s = pub.settings || pub;
  eq(s.nama_sistem, 'PKM-UNTARA');
  eq(s.kelas, '3A2', 'kelas tetap');
  assert(/3A2/.test(s.penyelenggara), 'penyelenggara tetap menyebut kelas 3A2');
  eq(ok(call('poc.ping', {})).version, '1.4.2');
  eq(ok(call('poc.ping', {})).developer, 'Fatur Rizky Fahriansyah', 'atribusi pengembang di API');
});

test('Migrasi dari v1.1: nilai bawaan lama diganti, isian Admin tidak disentuh', () => {
  S.Settings.set('nama_sistem', 'Sistem Manajemen PKM 3A2', 'uji');
  S.Settings.set('format_nomor_surat', '{urut}/{kategori}/PKM-3A2/UTR/{bulan_romawi}/{tahun}', 'uji');
  S.Settings.set('format_nomor_sertifikat', 'FORMAT KHUSUS ADMIN/{urut}', 'uji');
  const done = S.Settings.migrate();
  eq(done, ['nama_sistem', 'format_nomor_surat']);
  const m = S.Settings.map();
  eq(m.nama_sistem, 'PKM-UNTARA');
  eq(m.format_nomor_surat, '{urut}/{kategori}/PKM-UNTARA/3A2/{bulan_romawi}/{tahun}');
  eq(m.format_nomor_sertifikat, 'FORMAT KHUSUS ADMIN/{urut}', 'isian Admin dipertahankan');
  eq(S.Settings.migrate(), [], 'aman dijalankan ulang');
  S.Settings.set('format_nomor_sertifikat', '{urut}/SERT-{jenis}/PKM-UNTARA/3A2/{bulan_romawi}/{tahun}', 'uji');
});

test('Migrasi tidak mengganti format nomor bila sudah ada surat bernomor', () => {
  const d = ok(call('crud.save', { entity: 'dokumen', record: { nama: 'Surat izin uji', kategori: 'Surat permohonan izin', tanggal: '2027-01-10' } }, A));
  ok(call('documents.number', { id: d.id }, A));
  S.Settings.set('format_nomor_surat', '{urut}/{kategori}/PKM-3A2/UTR/{bulan_romawi}/{tahun}', 'uji');
  eq(S.Settings.migrate(), [], 'format lama dipertahankan agar penomoran tidak campur');
  S.Settings.set('format_nomor_surat', '{urut}/{kategori}/PKM-UNTARA/3A2/{bulan_romawi}/{tahun}', 'uji');
});

test('Batas global: mengganti ID perangkat tidak bisa melewati batas cek sertifikat', () => {
  let last = null;
  for (let i = 0; i < 401; i++) last = call('certificates.verify', { no: 'X/' + i, k: 'ABCDEFGH' }, null, 'dev-acak-' + i);
  eq(code(last), 'RATE_LIMITED', 'permintaan ke-401 ditolak');
  eq(code(call('game.state', { sid: 'x', playerId: 'y', token: 'z' }, null, 'dev-lain')) === 'RATE_LIMITED', false, 'polling game tidak ikut batas global');
});

test('Dashboard: kartu "Tugas saya" hanya berisi tugas milik pengguna, urut tenggat', () => {
  const me = ok(call('auth.me', {}, A));
  ok(call('crud.save', { entity: 'tugas', record: { judul: 'Tugas B', pic_member_id: me.member_id, tenggat: '2030-02-01', status: 'Belum dimulai' } }, A));
  ok(call('crud.save', { entity: 'tugas', record: { judul: 'Tugas A', pic_member_id: me.member_id, tenggat: '2030-01-01', status: 'Belum dimulai' } }, A));
  ok(call('crud.save', { entity: 'tugas', record: { judul: 'Tugas orang lain', tenggat: '2030-01-01', status: 'Belum dimulai' } }, A));
  const d = ok(call('dashboard.summary', {}, A));
  eq(d.tugasSaya.map((t) => t.judul), ['Tugas A', 'Tugas B']);
});

test('Game: peringatan bila soal berjenis Latihan (kunci terlihat publik); Pre-test tanpa peringatan', () => {
  ok(call('crud.save', { entity: 'soal', record: { bank: 'Bank Latihan', jenis: 'Latihan', pertanyaan: 'Ibu kota negara?', opsi_json: 'Jakarta\nBandung', kunci: 1 } }, A));
  ok(call('crud.save', { entity: 'soal', record: { bank: 'Bank Resmi', jenis: 'Pre-test', pertanyaan: 'Dasar negara?', opsi_json: 'Pancasila\nUUD', kunci: 1 } }, A));
  const g1 = ok(call('game.create', { bank: 'Bank Latihan', mode: 'live' }, A));
  assert(/Latihan/.test(g1.peringatan || ''), 'ada peringatan');
  const g2 = ok(call('game.create', { bank: 'Bank Resmi', mode: 'live' }, A));
  eq(g2.peringatan, undefined, 'tanpa peringatan');
  eq(ok(call('quiz.banks', {})).map((b) => b.bank), ['Bank Latihan'], 'bank Pre-test tidak tampil di latihan publik');
});

for (const r of results) console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.ok ? '' : '\n       -> ' + r.err}`);
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} uji v1.2 lulus`);
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
