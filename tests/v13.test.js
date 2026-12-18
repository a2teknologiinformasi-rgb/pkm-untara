/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Uji v1.3: pemisahan ROLE SISTEM (Admin, Ketua, ...) dan JABATAN KEPANITIAAN.
 * Jalankan: node tests/v13.test.js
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

// ------------------------------------------------------------------ instalasi baru
const env = loadBackend();
const S = env.sandbox;
Object.assign(env.state.props, { ADMIN_PHONE: '081100000001', ADMIN_NAME: 'Pengelola Uji', PBKDF2_ITER: '2000' });
env.state.logs.length = 0;
S.setup();
const temp0 = env.state.logs.find((l) => l.startsWith('Kata sandi awal')).split(': ').pop();
const call = (action, data, token, dev) => env.call({ action, data: data || {}, token, device: dev || 'dev-uji', requestId: rid() });
const login = (phone, temp, pw) => {
  const l = ok(call('auth.login', { phone, password: temp }));
  ok(call('auth.changePassword', { oldPassword: temp, newPassword: pw }, l.token));
  return ok(call('auth.login', { phone, password: pw })).token;
};
const MAIN = login('081100000001', temp0, 'UtamaKuat#2027');
const mk = (nama, phone, role_kodes, jabatan) => {
  const r = ok(call('users.create', { nama, nim: 'N' + String(phone).replace(/\D/g, '').slice(-8), phone, role_kodes, jabatan }, MAIN), 'buat ' + nama);
  return { id: r.id, token: login(phone, r.tempPassword, 'SandiKuat#' + phone.slice(-4)) };
};

test('Akun pertama dari setup: role sistem Admin + Ketua (terpisah), jabatan Ketua, nama dari data akun', () => {
  const me = ok(call('auth.me', {}, MAIN));
  eq(me.nama, 'Pengelola Uji', 'nama dari ADMIN_NAME, bukan nilai statis');
  eq(me.roles.map((r) => r.kode), ['admin', 'ketua'], 'role utama Admin, tambahan Ketua');
  eq(me.roles[0].nama, 'Admin', 'role tidak lagi "Ketua/Admin"');
  eq(me.jabatan, 'Ketua');
  assert(!me.perms['*'], 'tidak ada akses super "*"');
  assert(ok(call('roles.list', {}, MAIN)).every((r) => r.nama !== 'Ketua/Admin'), 'tidak ada role gabungan');
});

const ADM = mk('Admin Teknis', '081100000002', ['admin'], 'Anggota');
const KET = mk('Ketua Saja', '081100000003', ['ketua'], 'Ketua');
const JKT = mk('Berjabatan Ketua', '081100000004', ['anggota'], 'Ketua');
const AGT = mk('Anggota Biasa', '081100000005', ['anggota'], 'Anggota');
const BEN = mk('Bendahara Uji', '081100000006', ['bendahara'], 'Bendahara');

test('1. Admin (tanpa role Ketua): kelola akun & pengaturan sistem; TIDAK memutuskan keuangan/laporan/identitas kegiatan', () => {
  ok(call('users.list', {}, ADM.token));
  ok(call('users.create', { nama: 'Dibuat Admin', nim: '20240201', phone: '081100000010', role_kodes: ['anggota'] }, ADM.token));
  ok(call('settings.update', { values: { url_situs: 'https://contoh.github.io/pkm-untara/' } }, ADM.token));
  ok(call('audit.list', {}, ADM.token));
  eq(code(call('settings.update', { values: { judul_kegiatan: 'Judul dari Admin' } }, ADM.token)), 'FORBIDDEN', 'identitas kegiatan = Ketua');
  eq(code(call('crud.save', { entity: 'tugas', record: { judul: 'Tugas dari Admin' } }, ADM.token)), 'FORBIDDEN', 'Admin hanya melihat data kegiatan');
  eq(code(call('crud.list', { entity: 'pengeluaran' }, ADM.token)), 'FORBIDDEN', 'Admin tidak membuka keuangan');
  const me = ok(call('auth.me', {}, ADM.token));
  assert(!me.perms.keputusan, 'tanpa kewenangan keputusan');
});

test('2. Ketua (tanpa role Admin): kelola kegiatan & keputusan; TIDAK mengelola akun/pengaturan sistem', () => {
  ok(call('settings.update', { values: { judul_kegiatan: 'Judul dari Ketua' } }, KET.token));
  eq(code(call('settings.update', { values: { url_situs: 'https://x.github.io/' } }, KET.token)), 'FORBIDDEN', 'pengaturan sistem = Admin');
  eq(code(call('users.create', { nama: 'X', phone: '081100000011', role_kodes: ['anggota'] }, KET.token)), 'FORBIDDEN', 'akun = Admin');
  eq(code(call('users.update', { id: AGT.id, role_kodes: ['admin'] }, KET.token)), 'FORBIDDEN', 'Ketua tidak bisa memberi role Admin');
  ok(call('users.list', {}, KET.token), 'Ketua boleh melihat daftar panitia');
  ok(call('crud.save', { entity: 'tugas', record: { judul: 'Tugas dari Ketua' } }, KET.token));
  // keputusan pengeluaran
  const e = ok(call('crud.save', { entity: 'pengeluaran', record: { tanggal: '2027-01-10', nominal: 10000, penerima: 'Toko', deskripsi: 'Uji' } }, AGT.token));
  ok(call('finance.submit', { id: e.id }, AGT.token));
  eq(code(call('finance.decide', { id: e.id, keputusan: 'Disetujui' }, ADM.token)), 'FORBIDDEN', 'Admin tidak menyetujui');
  ok(call('finance.decide', { id: e.id, keputusan: 'Disetujui' }, KET.token), 'Ketua menyetujui');
});

test('3. Admin yang juga menjabat Ketua: kedua kewenangan ada, tersimpan sebagai data berbeda', () => {
  const me = ok(call('auth.me', {}, MAIN));
  assert(me.perms.pengguna.includes('K') && me.perms.keputusan.includes('K'), 'Admin + Ketua');
  ok(call('settings.update', { values: { judul_kegiatan: 'Judul Utama', url_situs: 'https://u.github.io/' } }, MAIN));
  const u = ok(call('users.list', {}, MAIN)).find((x) => x.nama === 'Pengelola Uji');
  eq(u.jabatan, 'Ketua', 'jabatan di Members');
  eq(u.roles.map((r) => r.kode), ['admin', 'ketua'], 'role di RoleAssignments');
});

test('4. Pengguna biasa tidak bisa membuka fitur Admin', () => {
  for (const a of ['users.list', 'users.create', 'roles.list', 'audit.list', 'settings.update', 'duty.assign']) {
    eq(code(call(a, { values: { url_situs: 'https://x/' } }, AGT.token)), 'FORBIDDEN', a);
  }
});

test('5. Jabatan Ketua TANPA role Admin/Ketua tidak mendapat akses Admin maupun keputusan', () => {
  const me = ok(call('auth.me', {}, JKT.token));
  eq(me.jabatan, 'Ketua');
  eq(me.roles.map((r) => r.kode), ['anggota']);
  eq(code(call('users.list', {}, JKT.token)), 'FORBIDDEN');
  eq(code(call('settings.update', { values: { judul_kegiatan: 'x' } }, JKT.token)), 'FORBIDDEN');
  const e = ok(call('crud.save', { entity: 'pengeluaran', record: { tanggal: '2027-01-10', nominal: 5000, penerima: 'T', deskripsi: 'U' } }, AGT.token));
  ok(call('finance.submit', { id: e.id }, AGT.token));
  eq(code(call('finance.decide', { id: e.id, keputusan: 'Disetujui' }, JKT.token)), 'FORBIDDEN');
});

test('6. Nama dan identitas di auth.me sesuai akun yang login (tanpa nilai statis)', () => {
  eq(ok(call('auth.me', {}, KET.token)).nama, 'Ketua Saja');
  eq(ok(call('auth.me', {}, ADM.token)).roles[0].kode, 'admin');
  eq(ok(call('auth.me', {}, BEN.token)).roles[0].kode, 'bendahara');
});

test('Banyak role per orang + Admin lebih dari satu; pengaman Admin terakhir & cabut Admin sendiri', () => {
  ok(call('users.update', { id: BEN.id, role_kodes: ['bendahara', 'sekretariat'] }, MAIN));
  eq(ok(call('auth.me', {}, BEN.token)).roles.map((r) => r.kode).sort(), ['bendahara', 'sekretariat']);
  const mainId = ok(call('users.list', {}, MAIN)).find((x) => x.nama === 'Pengelola Uji').id;
  eq(code(call('users.update', { id: mainId, role_kodes: ['ketua'] }, MAIN)), 'CONFLICT', 'tidak bisa mencabut Admin dari akun sendiri');
  ok(call('users.update', { id: mainId, role_kodes: ['ketua'] }, ADM.token), 'Admin lain boleh (masih ada Admin)');
  eq(code(call('users.update', { id: ADM.id, role_kodes: ['anggota'] }, ADM.token)), 'CONFLICT');
  eq(code(call('users.setStatus', { id: ADM.id, status: 'nonaktif' }, MAIN)), 'FORBIDDEN', 'tanpa role Admin, akun utama tak bisa kelola akun');
  ok(call('users.update', { id: mainId, role_kodes: ['admin', 'ketua'] }, ADM.token), 'dikembalikan');
  eq(code(call('users.update', { id: ADM.id, role_kodes: ['anggota'] }, ADM.token)), 'CONFLICT', 'tetap tidak bisa cabut diri sendiri');
  ok(call('users.update', { id: ADM.id, role_kodes: ['anggota'] }, MAIN), 'Admin utama mencabut Admin teknis');
  eq(code(call('users.update', { id: mainId, role_kodes: ['ketua'] }, MAIN)), 'CONFLICT', 'Admin terakhir');
  ok(call('users.update', { id: ADM.id, role_kodes: ['admin'] }, MAIN));
});

test('Audit log mencatat perubahan role sistem dan jabatan (sebelum → sesudah)', () => {
  ok(call('users.update', { id: AGT.id, jabatan: 'Koordinator Divisi', role_kodes: ['koordinator'] }, MAIN));
  const logs = ok(call('audit.list', {}, MAIN));
  const l = logs.find((x) => x.aksi === 'pengguna_diubah' && /Koordinator Divisi/.test(x.ringkasan));
  assert(l && /jabatan: Anggota → Koordinator Divisi/.test(l.ringkasan) && /role sistem: Anggota → Koordinator Divisi/.test(l.ringkasan), 'isi audit: ' + (l && l.ringkasan));
  ok(call('members.setJabatan', { member_id: ok(call('auth.me', {}, JKT.token)).member_id, jabatan: 'Wakil Ketua' }, KET.token), 'Ketua mengatur jabatan');
  eq(code(call('members.setJabatan', { member_id: 'x', jabatan: 'Ketua' }, ADM.token)), 'FORBIDDEN', 'jabatan = urusan struktur (Ketua/Sekretariat)');
  assert(ok(call('audit.list', {}, MAIN)).some((x) => x.aksi === 'jabatan_diubah' && /Ketua → Wakil Ketua/.test(x.ringkasan)), 'audit jabatan');
});

test('Struktur publik menampilkan pengurus inti dari jabatan (bukan role)', () => {
  S.PublicSite.invalidate();
  const c = ok(call('public.content', {}));
  const inti = c.inti.map((m) => m.jabatan + ':' + m.nama);
  assert(inti.includes('Ketua:Pengelola Uji') && inti.includes('Ketua:Ketua Saja') && inti.includes('Wakil Ketua:Berjabatan Ketua'), inti.join(','));
  assert(!JSON.stringify(c.inti).includes('phone'), 'tanpa nomor telepon');
});

test('aturAkunUtama(): nama dari ADMIN_NAME, role Admin + Ketua, jabatan Ketua; sandi & sesi tetap', () => {
  env.state.props.ADMIN_NAME = 'Nama Pengelola Baru';
  S.aturAkunUtama();
  const me = ok(call('auth.me', {}, MAIN), 'sesi lama tetap berlaku');
  eq(me.nama, 'Nama Pengelola Baru');
  eq(me.roles.map((r) => r.kode), ['admin', 'ketua']);
  ok(call('auth.login', { phone: '081100000001', password: 'UtamaKuat#2027' }), 'sandi tidak berubah');
});

// ------------------------------------------------------------------ migrasi dari v1.2 (role lama "Ketua/Admin", '*': K)
test('Migrasi v1.2 → v1.3: akun, sandi, sesi dipertahankan; Admin berjabatan Ketua mendapat role Ketua; Admin lain ditinjau', () => {
  const env2 = loadBackend();
  const S2 = env2.sandbox;
  Object.assign(env2.state.props, { ADMIN_PHONE: '081200000001', ADMIN_NAME: 'Ketua Lama', PBKDF2_ITER: '2000' });
  env2.state.logs.length = 0;
  S2.setup();
  const t = env2.state.logs.find((l) => l.startsWith('Kata sandi awal')).split(': ').pop();
  const c2 = (action, data, token) => env2.call({ action, data: data || {}, token, device: 'd2', requestId: rid() });
  // Kembalikan ke kondisi v1.2: role admin = "Ketua/Admin" dengan '*', tanpa role ketua.
  const roles = S2.Db.all('Roles');
  const admin = roles.find((r) => r.kode === 'admin');
  const ketua = roles.find((r) => r.kode === 'ketua');
  S2.Db.update('Roles', admin.id, { nama: 'Ketua/Admin', permissions_json: { '*': 'K' } });
  S2.Db.where('RoleAssignments', (a) => a.role_id === ketua.id).forEach((a) => S2.Db.softDelete('RoleAssignments', a.id, 'uji'));
  S2.Db.softDelete('Roles', ketua.id, 'uji');
  S2.Db.reset && S2.Db.reset();
  const l1 = ok(c2('auth.login', { phone: '081200000001', password: t }));
  ok(c2('auth.changePassword', { oldPassword: t, newPassword: 'LamaKuat#2027' }, l1.token));
  const tok = ok(c2('auth.login', { phone: '081200000001', password: 'LamaKuat#2027' })).token;
  eq(ok(c2('auth.me', {}, tok)).roles[0].nama, 'Ketua/Admin', 'kondisi lama tersimulasi');
  const r2 = ok(c2('users.create', { nama: 'Admin Kedua', nim: '20240202', phone: '081200000002', role_kode: 'admin', jabatan: 'Sekretaris' }, tok));
  // Jalankan setup lagi (migrasi)
  env2.state.logs.length = 0;
  S2.setup();
  const me = ok(c2('auth.me', {}, tok), 'sesi tetap berlaku setelah migrasi');
  eq(me.roles.map((r) => r.kode), ['admin', 'ketua']);
  eq(me.roles[0].nama, 'Admin');
  assert(!me.perms['*'] && me.perms.keputusan, 'izin baru');
  ok(c2('auth.login', { phone: '081200000001', password: 'LamaKuat#2027' }), 'kata sandi tetap');
  const kedua = ok(c2('users.list', {}, tok)).find((u) => u.nama === 'Admin Kedua');
  eq(kedua.roles.map((r) => r.kode), ['admin'], 'Admin lain tidak otomatis menjadi Ketua');
  const log = ok(c2('audit.list', {}, tok)).find((x) => x.aksi === 'migrasi_role_1_3');
  assert(log && /Ketua Lama/.test(log.ringkasan) && /Admin Kedua/.test(log.ringkasan), 'audit migrasi: ' + (log && log.ringkasan));
  assert(r2.id, 'akun lama tetap');
  S2.setup();
  eq(ok(c2('auth.me', {}, tok)).roles.map((r) => r.kode), ['admin', 'ketua'], 'aman diulang');
});

for (const r of results) console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.ok ? '' : '\n       -> ' + r.err}`);
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} uji v1.3 (role & jabatan) lulus`);
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
