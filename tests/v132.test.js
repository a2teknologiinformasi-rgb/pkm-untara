/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Uji v1.3.2 (PKM-UNTARA): desain sertifikat (dua logo, penanda tangan Ketua Pelaksana + Kaprodi) dan migrasinya.
 * Jalankan: node tests/v132.test.js
 */
const crypto = require('crypto');
const { loadBackend } = require('./gas-mock');

const results = [];
const test = (name, fn) => { try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, err: e.message }); } };
const assert = (c, m) => { if (!c) throw new Error(m || 'assert gagal'); };
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m || 'tidak sama'}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`); };
const ok = (r, m) => { if (!r.ok) throw new Error(`${m || 'gagal'}: ${JSON.stringify(r.error)}`); return r.data; };
const rid = () => crypto.randomUUID();

const env = loadBackend();
const S = env.sandbox;
Object.assign(env.state.props, { ADMIN_PHONE: '081100000001', ADMIN_NAME: 'Ketua Uji', PBKDF2_ITER: '2000' });
env.state.logs.length = 0;
S.setup();
const adminTemp = env.state.logs.find((l) => l.startsWith('Kata sandi awal')).split(': ').pop();
const call = (action, data, token) => env.call({ action, data: data || {}, token, device: 'dev-uji', requestId: rid() });
const l = ok(call('auth.login', { phone: '081100000001', password: adminTemp }));
ok(call('auth.changePassword', { oldPassword: adminTemp, newPassword: 'KetuaKuat#2027' }, l.token));
const T = l.token;

test('Desain sertifikat: bawaan Ketua Pelaksana + Kaprodi Teknologi Informasi, identitas kelas ikut', () => {
  const d = ok(call('certificates.design', {}, T));
  eq(d.ttd1_jabatan, 'Ketua Pelaksana');
  eq(d.ttd2_jabatan, 'Kaprodi Teknologi Informasi');
  eq(d.kelas, '3A2'); eq(d.program_studi, 'Teknologi Informasi'); eq(d.perguruan_tinggi, 'Universitas Tangerang Raya');
  assert('logo2_file_id' in d, 'logo universitas tersedia di desain');
  eq(d.ttd1_nama, '', 'nama Ketua Pelaksana tidak diisi otomatis');
});

test('Penanda tangan dan logo universitas bisa diubah oleh Ketua (izin kegiatan)', () => {
  ok(call('settings.update', { values: { penanda_tangan_1_nama: 'Nama Uji', penanda_tangan_2_jabatan: 'Kepala Program Studi', sertifikat_logo2_file_id: 'abc123' } }, T));
  const d = ok(call('certificates.design', {}, T));
  eq(d.ttd1_nama, 'Nama Uji'); eq(d.ttd2_jabatan, 'Kepala Program Studi'); eq(d.logo2_file_id, 'abc123');
});

test('Migrasi v1.3.2 hanya mengisi yang kosong, isian yang sudah diubah tidak ditimpa', () => {
  S.Settings.set('penanda_tangan_2_jabatan', '', 'uji');
  S.Settings.set('penanda_tangan_2_nama', 'Nama Kaprodi Pilihan', 'uji');
  const done = S.Settings.migrate();
  assert(done.indexOf('penanda_tangan_2_jabatan') >= 0, 'jabatan kosong diisi');
  assert(done.indexOf('penanda_tangan_2_nama') < 0, 'nama yang sudah diisi tidak ditimpa');
  const d = ok(call('certificates.design', {}, T));
  eq(d.ttd2_jabatan, 'Kaprodi Teknologi Informasi'); eq(d.ttd2_nama, 'Nama Kaprodi Pilihan');
  eq(S.Settings.migrate().length, 0, 'migrasi kedua tidak mengubah apa pun');
});

const code = (r) => (r.ok ? 'OK' : r.error.code);

test('NIM wajib untuk akun baru: kosong/format salah ditolak, ganda ditolak, valid diterima', () => {
  const base = { nama: 'Panitia NIM', phone: '081133300001', role_kodes: ['anggota'] };
  eq(code(call('users.create', base, T)), 'BAD_REQUEST', 'NIM kosong');
  eq(code(call('users.create', { ...base, nim: '12 34' }, T)), 'BAD_REQUEST', 'spasi/terlalu pendek');
  eq(code(call('users.create', { ...base, nim: '=cmd|x' }, T)), 'BAD_REQUEST', 'karakter berbahaya');
  const r = ok(call('users.create', { ...base, nim: '2024.0001' }, T));
  eq(r.nim, '2024.0001');
  eq(code(call('users.create', { nama: 'Lain', phone: '081133300002', role_kodes: ['anggota'], nim: '2024.0001' }, T)), 'CONFLICT', 'NIM ganda');
  eq(code(call('users.create', { nama: 'Lain', phone: '081133300002', role_kodes: ['anggota'], nim: '2024.0001'.toLowerCase() }, T)), 'CONFLICT');
});

test('Ubah akun: NIM tidak boleh dikosongkan atau ganda; boleh diganti ke yang valid', () => {
  const users = ok(call('users.list', {}, T));
  const a = users.find((u) => u.nim === '2024.0001');
  const b = ok(call('users.create', { nama: 'Panitia Dua', phone: '081133300003', role_kodes: ['anggota'], nim: '2024.0002' }, T));
  eq(code(call('users.update', { id: a.id, nim: '' }, T)), 'BAD_REQUEST', 'tidak boleh dikosongkan');
  eq(code(call('users.update', { id: a.id, nim: '2024.0002' }, T)), 'CONFLICT', 'ganda dengan anggota lain');
  ok(call('users.update', { id: a.id, nim: '2024.0001' }, T)); // NIM sendiri boleh disimpan ulang
  ok(call('users.update', { id: a.id, nama: 'Panitia NIM Revisi' }, T)); // ubah hal lain tanpa menyentuh NIM
  assert(b.id, 'akun kedua dibuat');
});

test('Sertifikat panitia: daftar memuat NIM, peringatan untuk yang belum punya NIM, peserta tanpa NIM', () => {
  const pv = ok(call('certificates.preview', { jenis: 'panitia' }, T));
  assert(pv.tanpaNim.indexOf('Ketua Uji') >= 0, 'akun utama tanpa NIM terdaftar di peringatan');
  assert(pv.tanpaNim.indexOf('Panitia NIM Revisi') < 0, 'yang sudah punya NIM tidak masuk peringatan');
  ok(call('certificates.issue', { jenis: 'panitia' }, T));
  const list = ok(call('certificates.list', { jenis: 'panitia' }, T));
  const row = list.find((c) => c.nama === 'Panitia NIM Revisi');
  assert(row, 'sertifikat panitia terbit'); eq(row.nim, '2024.0001');
  const pes = ok(call('certificates.list', { jenis: 'peserta' }, T));
  assert(pes.every((c) => !c.nim), 'peserta tidak membawa NIM');
});

test('Verifikasi publik tidak membocorkan NIM', () => {
  const list = ok(call('certificates.list', { jenis: 'panitia' }, T));
  const c = list.find((x) => x.nama === 'Panitia NIM Revisi');
  const v = ok(call('certificates.verify', { no: c.nomor, k: c.kode }));
  assert(v.valid === true, 'sah');
  assert(!('nim' in v) && JSON.stringify(v).indexOf('2024.0001') < 0, 'tidak ada NIM di jawaban publik');
});

const fail = results.filter((r) => !r.ok);
results.forEach((r) => console.log(`${r.ok ? '✔' : '✘'} ${r.name}${r.ok ? '' : '\n    ' + r.err}`));
console.log(`\n${results.length - fail.length}/${results.length} uji v1.3.2 lulus`);
process.exit(fail.length ? 1 : 0);
