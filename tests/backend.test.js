/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Uji backend dengan simulasi layanan Google (tests/gas-mock.js).
 * Jalankan: node tests/backend.test.js
 */
const crypto = require('crypto');
const { loadBackend } = require('./gas-mock');

const results = [];
function test(name, fn) {
  try { fn(); results.push({ name, ok: true }); }
  catch (e) { results.push({ name, ok: false, err: e.message }); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assert gagal'); }
function eq(a, b, msg) { if (a !== b) throw new Error(`${msg || 'tidak sama'}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`); }
const ok = (r, msg) => { if (!r.ok) throw new Error(`${msg || 'respons gagal'}: ${JSON.stringify(r.error)}`); return r.data; };
const errCode = (r) => (r.ok ? 'OK' : r.error.code);

const ADMIN_PHONE = '081200000001';
const ADMIN_PW = 'RahasiaKetua#2026';
const env = loadBackend();
const S = env.sandbox;
const call = (action, data, token, extra) => env.call(Object.assign({ action, data: data || {}, token, device: 'uji-node' }, extra || {}));
const sheetRows = (name) => {
  const ss = S.SpreadsheetApp.openById(env.state.props.SPREADSHEET_ID);
  return ss.getSheetByName(name).data;
};
const freshDevice = () => 'dev-' + crypto.randomBytes(4).toString('hex');

let adminToken = null;
let anggota = null; // {id, phone, token, pw}

// ------------------------------------------------------------------ setup
test('setup() pertama tanpa ADMIN_PHONE: 42 sheet dibuat, admin belum dibuat', () => {
  const r = S.setup();
  eq(r.sheetBaru.length, 42, 'jumlah sheet baru');
  assert(/ADMIN_PHONE/.test(r.adminPertama), 'pesan admin belum diisi');
  assert(env.state.props.PEPPER && env.state.props.PEPPER.length > 40, 'pepper dibuat');
  const ss = S.SpreadsheetApp.openById(env.state.props.SPREADSHEET_ID);
  assert(!ss.getSheetByName('Sheet1'), 'Sheet1 bawaan dihapus');
});

test('setup() kedua: idempoten, tidak ada sheet/kolom/data ganda', () => {
  const before = { roles: sheetRows('Roles').length, settings: sheetRows('Settings').length, div: sheetRows('Divisions').length, ev: sheetRows('Events').length, usersHeader: JSON.stringify(sheetRows('Users')[0]) };
  const pepper = env.state.props.PEPPER;
  const r = S.setup();
  eq(r.sheetBaru.length, 0, 'sheet baru');
  eq(Object.keys(r.kolomDitambah).length, 0, 'kolom ditambah');
  eq(sheetRows('Roles').length, before.roles, 'baris Roles');
  eq(sheetRows('Settings').length, before.settings, 'baris Settings');
  eq(sheetRows('Divisions').length, before.div, 'baris Divisions');
  eq(sheetRows('Events').length, before.ev, 'baris Events');
  eq(JSON.stringify(sheetRows('Users')[0]), before.usersHeader, 'header Users');
  eq(env.state.props.PEPPER, pepper, 'pepper tidak diganti');
});

test('setup() melengkapi kolom yang hilang tanpa merusak data', () => {
  const data = sheetRows('Budget');
  const header = data[0];
  const idx = header.indexOf('catatan');
  header.splice(idx, 1); // simulasikan kolom hilang
  const r = S.setup();
  assert(r.kolomDitambah.Budget && r.kolomDitambah.Budget[0] === 'catatan', 'kolom catatan ditambah di akhir');
  eq(sheetRows('Budget')[0].filter((h) => h === 'catatan').length, 1, 'tidak ganda');
});

test('setup() dengan ADMIN_PHONE/NAME membuat 1 admin; dijalankan ulang tidak menggandakan', () => {
  env.state.props.ADMIN_PHONE = ADMIN_PHONE;
  env.state.props.ADMIN_NAME = 'Ketua Uji';
  env.state.logs.length = 0;
  const r = S.setup();
  eq(r.adminPertama, 'dibuat');
  const line = env.state.logs.find((l) => l.startsWith('Kata sandi awal'));
  assert(line, 'kata sandi awal tampil di log');
  env.adminTemp = line.split(': ').pop();
  const r2 = S.setup();
  eq(r2.adminPertama, 'sudah ada');
  eq(sheetRows('Users').length, 2, 'satu header + satu admin');
});

test('PBKDF2 Apps Script sama persis dengan PBKDF2 Node.js (crypto.pbkdf2Sync)', () => {
  const pepper = env.state.props.PEPPER;
  const salt = crypto.randomBytes(16).toString('base64');
  const ours = S.Crypto.hashPassword('Contoh-Sandi-9', salt, 3000).hash;
  const peppered = crypto.createHmac('sha256', pepper).update('Contoh-Sandi-9').digest();
  const ref = crypto.pbkdf2Sync(peppered, Buffer.from(salt, 'base64'), 3000, 32, 'sha256').toString('base64');
  eq(ours, ref, 'hash');
});

test('Kata sandi tidak tersimpan sebagai teks biasa', () => {
  const all = JSON.stringify(sheetRows('Users'));
  assert(!all.includes(env.adminTemp), 'kata sandi awal tidak ada di sheet');
});

// ------------------------------------------------------------------ login
test('Login: nomor tidak terdaftar dan sandi salah memberi pesan yang sama', () => {
  const a = call('auth.login', { phone: '089999999999', password: 'apapun123' }, null, { device: freshDevice() });
  const b = call('auth.login', { phone: ADMIN_PHONE, password: 'salah-sandi' }, null, { device: freshDevice() });
  eq(errCode(a), 'UNAUTHENTICATED'); eq(errCode(b), 'UNAUTHENTICATED');
  eq(a.error.message, b.error.message, 'pesan sama');
});

test('Login dengan sandi awal (format nomor +62 berbeda): wajib ganti sandi', () => {
  const r = ok(call('auth.login', { phone: '+62 812-0000-0001', password: env.adminTemp }), 'login admin');
  assert(r.token && r.token.length > 30, 'token');
  eq(r.user.must_change_pw, true);
  adminToken = r.token;
  eq(errCode(call('users.list', {}, adminToken)), 'MUST_CHANGE_PASSWORD', 'menu lain terkunci');
  ok(call('auth.me', {}, adminToken), 'auth.me tetap boleh');
});

test('Ganti sandi: aturan sandi lemah ditolak, sandi kuat diterima', () => {
  eq(errCode(call('auth.changePassword', { oldPassword: env.adminTemp, newPassword: 'pendek' }, adminToken)), 'BAD_REQUEST');
  eq(errCode(call('auth.changePassword', { oldPassword: env.adminTemp, newPassword: '81200000001' }, adminToken)), 'BAD_REQUEST', 'pakai nomor HP');
  eq(errCode(call('auth.changePassword', { oldPassword: 'salah', newPassword: ADMIN_PW }, adminToken)), 'BAD_REQUEST', 'sandi lama salah');
  ok(call('auth.changePassword', { oldPassword: env.adminTemp, newPassword: ADMIN_PW }, adminToken));
  ok(call('users.list', {}, adminToken), 'menu terbuka setelah ganti sandi');
});

test('Token sesi hanya disimpan sebagai hash', () => {
  const all = JSON.stringify(sheetRows('Sessions'));
  assert(!all.includes(adminToken), 'token mentah tidak tersimpan');
});

test('Penguncian: 5 kali salah -> terkunci, sandi benar pun ditolak; terbuka setelah 15 menit', () => {
  for (let i = 0; i < 5; i++) call('auth.login', { phone: ADMIN_PHONE, password: 'salah-' + i }, null, { device: freshDevice() });
  eq(errCode(call('auth.login', { phone: ADMIN_PHONE, password: ADMIN_PW }, null, { device: freshDevice() })), 'RATE_LIMITED');
  env.state.clockOffsetMs += 16 * 60000;
  ok(call('auth.login', { phone: ADMIN_PHONE, password: ADMIN_PW }, null, { device: freshDevice() }), 'login setelah kunci habis');
});

// ------------------------------------------------------------------ pengguna & hak akses
test('Admin membuat akun anggota; nomor ganda ditolak', () => {
  const divs = ok(call('divisions.list', {}, adminToken));
  eq(divs.length, 9, '9 divisi awal');
  const acara = divs.find((d) => d.nama === 'Acara');
  const r = ok(call('users.create', { nama: 'Anggota Uji', nim: '20240001', phone: '081200000002', division_id: acara.id, jabatan: 'Staf', role_kode: 'anggota' }, adminToken));
  eq(r.nomor_akun, 'PKM-002');
  assert(r.tempPassword && r.tempPassword.length === 10, 'sandi awal 10 karakter');
  anggota = { id: r.id, phone: '081200000002', temp: r.tempPassword };
  eq(errCode(call('users.create', { nama: 'Ganda', nim: '20240002', phone: '6281200000002', role_kode: 'anggota' }, adminToken)), 'CONFLICT');
  eq(errCode(call('users.create', { nama: '', phone: '081200000003' }, adminToken)), 'BAD_REQUEST', 'nama wajib');
  eq(errCode(call('users.create', { nama: 'X', phone: '12' }, adminToken)), 'BAD_REQUEST', 'nomor tidak valid');
});

test('Hak akses: anggota tidak bisa membuka menu Admin, tapi bisa uji whoami', () => {
  const l = ok(call('auth.login', { phone: anggota.phone, password: anggota.temp }));
  anggota.token = l.token;
  anggota.pw = 'SandiAnggota#77';
  ok(call('auth.changePassword', { oldPassword: anggota.temp, newPassword: anggota.pw }, anggota.token));
  eq(errCode(call('users.list', {}, anggota.token)), 'FORBIDDEN', 'users.list');
  eq(errCode(call('users.create', { nama: 'Y', phone: '081299999999' }, anggota.token)), 'FORBIDDEN', 'users.create');
  eq(errCode(call('poc.adminOnly', {}, anggota.token)), 'FORBIDDEN', 'poc.adminOnly');
  eq(errCode(call('settings.update', { values: { judul_kegiatan: 'x' } }, anggota.token)), 'FORBIDDEN', 'settings.update');
  eq(errCode(call('audit.list', {}, anggota.token)), 'FORBIDDEN', 'audit.list');
  const w = ok(call('poc.whoami', {}, anggota.token));
  eq(w.roles[0].kode, 'anggota');
  ok(call('poc.adminOnly', {}, adminToken), 'admin boleh');
});

test('Tanpa token / token palsu ditolak', () => {
  eq(errCode(call('users.list', {}, null)), 'UNAUTHENTICATED');
  eq(errCode(call('users.list', {}, 'token-palsu-yang-cukup-panjang-123')), 'UNAUTHENTICATED');
});

test('Admin reset sandi anggota: sesi lama dicabut, sandi awal baru berlaku', () => {
  const r = ok(call('users.resetPassword', { id: anggota.id }, adminToken));
  eq(errCode(call('auth.me', {}, anggota.token)), 'UNAUTHENTICATED', 'sesi lama dicabut');
  const l = ok(call('auth.login', { phone: anggota.phone, password: r.tempPassword }));
  eq(l.user.must_change_pw, true);
  ok(call('auth.changePassword', { oldPassword: r.tempPassword, newPassword: anggota.pw }, l.token));
  anggota.token = l.token;
});

test('Nonaktifkan akun: sesi dicabut, tidak bisa login; Admin tidak bisa menonaktifkan diri / admin terakhir', () => {
  ok(call('users.setStatus', { id: anggota.id, status: 'nonaktif' }, adminToken));
  eq(errCode(call('auth.me', {}, anggota.token)), 'UNAUTHENTICATED');
  eq(errCode(call('auth.login', { phone: anggota.phone, password: anggota.pw })), 'FORBIDDEN');
  const me = ok(call('auth.me', {}, adminToken));
  eq(errCode(call('users.setStatus', { id: me.id, status: 'nonaktif' }, adminToken)), 'CONFLICT');
  ok(call('users.setStatus', { id: anggota.id, status: 'aktif' }, adminToken));
  const l = ok(call('auth.login', { phone: anggota.phone, password: anggota.pw }));
  anggota.token = l.token;
});

test('Ubah peran admin terakhir menjadi anggota ditolak', () => {
  const me = ok(call('auth.me', {}, adminToken));
  eq(errCode(call('users.update', { id: me.id, role_kode: 'anggota' }, adminToken)), 'CONFLICT');
});

test('Ubah peran anggota menjadi sekretariat langsung berlaku', () => {
  ok(call('users.update', { id: anggota.id, role_kode: 'sekretariat', jabatan: 'Sekretaris' }, adminToken));
  ok(call('users.list', {}, anggota.token), 'sekretariat boleh lihat pengguna');
  eq(errCode(call('users.create', { nama: 'Z', phone: '081277777777' }, anggota.token)), 'FORBIDDEN', 'tapi tidak boleh membuat');
});

test('Formula injection dicegah di sel spreadsheet', () => {
  const r = ok(call('users.create', { nama: '=HYPERLINK("http://x","klik")', nim: '20240003', phone: '081200000009', role_kode: 'anggota' }, adminToken));
  const rows = sheetRows('Members');
  const raw = rows.find((row) => String(row[rows[0].indexOf('nama')]).includes('HYPERLINK'));
  assert(String(raw[rows[0].indexOf('nama')]).startsWith("'="), 'disimpan sebagai teks');
  const listed = ok(call('users.list', {}, adminToken)).find((u) => u.id === r.id);
  eq(listed.nama, '=HYPERLINK("http://x","klik")', 'ditampilkan apa adanya');
});

// ------------------------------------------------------------------ OTP / MPWA
test('Lupa sandi saat MPWA belum dikonfigurasi: pesan umum, tercatat BELUM TERHUBUNG, tidak mengklaim terkirim', () => {
  const r = ok(call('auth.requestOtp', { phone: anggota.phone }, null, { device: freshDevice() }));
  assert(/Jika nomor terdaftar/.test(r.message), 'pesan umum');
  const mq = sheetRows('MessageQueue');
  const last = mq[mq.length - 1];
  eq(last[mq[0].indexOf('status')], 'gagal');
  assert(/BELUM TERHUBUNG/.test(last[mq[0].indexOf('respons_provider')]), 'alasan tercatat');
  eq(env.state.fetchLog.length, 0, 'tidak ada request keluar');
});

test('Batas kirim ulang OTP 60 detik berlaku juga untuk nomor tidak terdaftar', () => {
  eq(errCode(call('auth.requestOtp', { phone: anggota.phone }, null, { device: freshDevice() })), 'RATE_LIMITED');
  ok(call('auth.requestOtp', { phone: '081311111111' }, null, { device: freshDevice() }));
  eq(errCode(call('auth.requestOtp', { phone: '081311111111' }, null, { device: freshDevice() })), 'RATE_LIMITED');
});

let capturedOtp = null;
test('Alur OTP lengkap dengan MPWA (respons sukses disimulasikan)', () => {
  Object.assign(env.state.props, {
    MPWA_BASE_URL: 'https://mpwa.contoh.test/', MPWA_SEND_PATH: 'send-message',
    MPWA_API_KEY: 'KUNCI-RAHASIA-123', MPWA_SENDER: '6285600000000'
  });
  env.state.fetchHandler = (url, opts) => {
    const body = JSON.parse(opts.payload);
    capturedOtp = (body.message.match(/(\d{6})/) || [])[1];
    return { code: 200, body: JSON.stringify({ status: true, msg: 'Message sent successfully!', echo: body.api_key }) };
  };
  env.state.clockOffsetMs += 61000;
  ok(call('auth.requestOtp', { phone: anggota.phone }, null, { device: freshDevice() }));
  const req = env.state.fetchLog[env.state.fetchLog.length - 1];
  eq(req.url, 'https://mpwa.contoh.test/send-message', 'URL');
  const body = JSON.parse(req.opts.payload);
  eq(body.number, '6281200000002'); eq(body.sender, '6285600000000'); eq(body.api_key, 'KUNCI-RAHASIA-123');
  assert(capturedOtp, 'OTP ada di pesan');
  const allSheets = JSON.stringify(['MessageQueue', 'OtpRequests', 'AuditLogs'].map(sheetRows));
  assert(!allSheets.includes(capturedOtp + '\\n') && !allSheets.includes('Kode OTP'), 'isi OTP tidak dicatat');
  assert(!allSheets.includes('KUNCI-RAHASIA-123'), 'API key tidak tercatat walau digemakan penyedia');
  const otpRows = sheetRows('OtpRequests');
  eq(otpRows[otpRows.length - 1][otpRows[0].indexOf('send_status')], 'terkirim');
});

test('OTP salah ditolak; OTP benar memberi tiket; tiket mereset sandi sekali saja', () => {
  const wrong = capturedOtp === '000000' ? '111111' : '000000';
  eq(errCode(call('auth.verifyOtp', { phone: anggota.phone, code: wrong }, null, { device: freshDevice() })), 'BAD_REQUEST');
  const v = ok(call('auth.verifyOtp', { phone: anggota.phone, code: capturedOtp }, null, { device: freshDevice() }));
  eq(errCode(call('auth.verifyOtp', { phone: anggota.phone, code: capturedOtp }, null, { device: freshDevice() })), 'BAD_REQUEST', 'OTP sekali pakai');
  ok(call('auth.resetPassword', { ticket: v.ticket, newPassword: 'SandiBaru#2027' }, null, { device: freshDevice() }));
  eq(errCode(call('auth.resetPassword', { ticket: v.ticket, newPassword: 'SandiLain#2027' }, null, { device: freshDevice() })), 'BAD_REQUEST', 'tiket sekali pakai');
  eq(errCode(call('auth.me', {}, anggota.token)), 'UNAUTHENTICATED', 'sesi lama dicabut');
  const l = ok(call('auth.login', { phone: anggota.phone, password: 'SandiBaru#2027' }));
  anggota.token = l.token; anggota.pw = 'SandiBaru#2027';
});

test('Batas 3 OTP per jam per nomor', () => {
  // Sudah 2 permintaan untuk nomor anggota dalam jam ini; yang ke-3 boleh, ke-4 ditolak.
  env.state.clockOffsetMs += 61000;
  ok(call('auth.requestOtp', { phone: anggota.phone }, null, { device: freshDevice() }), 'permintaan ke-3');
  env.state.clockOffsetMs += 61000;
  eq(errCode(call('auth.requestOtp', { phone: anggota.phone }, null, { device: freshDevice() })), 'RATE_LIMITED');
});

test('OTP kedaluwarsa setelah 5 menit dan dibatasi 5 kali salah', () => {
  env.state.clockOffsetMs += 61 * 60000;
  ok(call('auth.requestOtp', { phone: anggota.phone }, null, { device: freshDevice() }));
  const code = capturedOtp;
  for (let i = 0; i < 5; i++) call('auth.verifyOtp', { phone: anggota.phone, code: code === '999999' ? '888888' : '999999' }, null, { device: freshDevice() });
  eq(errCode(call('auth.verifyOtp', { phone: anggota.phone, code }, null, { device: freshDevice() })), 'BAD_REQUEST', 'terkunci setelah 5 salah');
  env.state.clockOffsetMs += 61000;
  ok(call('auth.requestOtp', { phone: anggota.phone }, null, { device: freshDevice() }));
  const code2 = capturedOtp;
  env.state.clockOffsetMs += 6 * 60000;
  eq(errCode(call('auth.verifyOtp', { phone: anggota.phone, code: code2 }, null, { device: freshDevice() })), 'BAD_REQUEST', 'kedaluwarsa');
});

test('MPWA menjawab gagal: tidak dianggap terkirim, uji MPWA melaporkan gagal', () => {
  env.state.fetchHandler = () => ({ code: 200, body: JSON.stringify({ status: false, msg: 'Device not connected' }) });
  const r = ok(call('poc.mpwaTest', {}, adminToken));
  eq(r.ok, false);
  assert(/Device not connected/.test(r.summary), r.summary);
  env.state.fetchHandler = () => ({ code: 500, body: 'Internal Server Error' });
  eq(ok(call('poc.mpwaTest', {}, adminToken)).ok, false, 'HTTP 500');
  env.state.fetchHandler = () => ({ throw: 'DNS error' });
  eq(ok(call('poc.mpwaTest', {}, adminToken)).ok, false, 'error jaringan');
  env.state.fetchHandler = () => ({ code: 200, body: JSON.stringify({ status: true, msg: 'ok' }) });
  eq(ok(call('poc.mpwaTest', {}, adminToken)).ok, true, 'sukses');
});

// ------------------------------------------------------------------ PoC
test('PoC: tulis-baca Sheets cocok', () => {
  const r = ok(call('poc.sheetRoundtrip', {}, adminToken, { requestId: crypto.randomUUID() }));
  eq(r.match, true);
});

test('PoC: unggah ke Drive (folder Uji Sistem), jenis & ukuran dibatasi', () => {
  const png = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a8f30000000049454e44ae426082', 'hex').toString('base64');
  const r = ok(call('poc.upload', { file: { name: 'uji.png', mimeType: 'image/png', base64: png } }, adminToken, { requestId: crypto.randomUUID() }));
  const f = env.state.files[r.id];
  const folders = JSON.parse(env.state.props.FOLDERS_JSON);
  eq(f.parentId, folders.uji, 'masuk folder uji');
  eq(errCode(call('poc.upload', { file: { name: 'x.exe', mimeType: 'application/x-msdownload', base64: png } }, adminToken)), 'BAD_REQUEST');
  const big = Buffer.alloc(11 * 1024 * 1024).toString('base64');
  eq(errCode(call('poc.upload', { file: { name: 'besar.pdf', mimeType: 'application/pdf', base64: big } }, adminToken)), 'BAD_REQUEST');
});

test('PoC: penomoran berurutan unik + requestId ganda tidak diproses dua kali', () => {
  const vals = [];
  for (let i = 0; i < 10; i++) vals.push(ok(call('poc.counter', {}, adminToken, { requestId: crypto.randomUUID() })).value);
  eq(new Set(vals).size, 10, 'unik');
  eq(vals[9] - vals[0], 9, 'berurutan');
  const rid = crypto.randomUUID();
  const a = call('poc.counter', {}, adminToken, { requestId: rid });
  const b = call('poc.counter', {}, adminToken, { requestId: rid });
  eq(a.data.value, b.data.value, 'nilai sama');
  eq(b.replayed, true, 'ditandai replay');
});

test('Saat kunci dipegang proses lain, aksi tulis menjawab RATE_LIMITED (bukan rusak)', () => {
  env.lock.tryLock();
  eq(errCode(call('poc.counter', {}, adminToken, { requestId: crypto.randomUUID() })), 'RATE_LIMITED');
  env.lock.releaseLock();
});

test('PoC: hashBench memberi rekomendasi iterasi', () => {
  const r = ok(call('poc.hashBench', {}, adminToken));
  assert(r.results.length >= 1 && r.recommended >= 1000, JSON.stringify(r));
});

// ------------------------------------------------------------------ pengaturan, audit, publik
test('Pengaturan: Admin mengubah judul, publik melihatnya; tanggal salah format ditolak', () => {
  ok(call('settings.update', { values: { judul_kegiatan: 'Judul Uji' } }, adminToken));
  eq(ok(call('settings.public', {})).judul_kegiatan, 'Judul Uji');
  eq(errCode(call('settings.update', { values: { tanggal_kegiatan: '17-12-2026' } }, adminToken)), 'BAD_REQUEST');
  eq(errCode(call('settings.update', { values: { kunci_asing: 'x' } }, adminToken)), 'BAD_REQUEST');
  const pub = ok(call('settings.public', {}));
  assert(!('daftar_kelas' in pub), 'pengaturan internal tidak publik');
  ok(call('settings.update', { values: { judul_kegiatan: '' } }, adminToken));
});

test('Audit log mencatat aksi penting tanpa kata sandi', () => {
  const logs = ok(call('audit.list', {}, adminToken));
  const aksi = new Set(logs.map((l) => l.aksi));
  ['login', 'login_gagal', 'pengguna_dibuat', 'reset_sandi_admin', 'pengguna_dinonaktifkan', 'ganti_kata_sandi', 'reset_sandi_otp', 'pengaturan_diubah'].forEach((a) => assert(aksi.has(a), 'audit ' + a));
  const raw = JSON.stringify(sheetRows('AuditLogs'));
  assert(!raw.includes(ADMIN_PW) && !raw.includes(anggota.pw), 'tidak ada sandi');
});

test('Batas permintaan publik per perangkat (30 per 10 menit)', () => {
  const dev = freshDevice();
  let last;
  for (let i = 0; i < 31; i++) last = call('auth.login', { phone: '089900000000', password: 'x' }, null, { device: dev });
  eq(errCode(last), 'RATE_LIMITED');
});

test('Aksi tidak dikenal dan JSON rusak ditangani rapi', () => {
  eq(errCode(call('tidak.ada', {}, adminToken)), 'NOT_FOUND');
  const raw = JSON.parse(S.doPost({ postData: { contents: '{rusak' } }).getContent());
  eq(raw.error.code, 'BAD_REQUEST');
  const ping = JSON.parse(S.doGet({}).getContent());
  eq(ping.ok, true);
});

test('Logout mencabut sesi saat ini', () => {
  const l = ok(call('auth.login', { phone: ADMIN_PHONE, password: ADMIN_PW }, null, { device: freshDevice() }));
  ok(call('auth.logout', {}, l.token));
  eq(errCode(call('auth.me', {}, l.token)), 'UNAUTHENTICATED');
  ok(call('auth.me', {}, adminToken), 'sesi lain tetap');
});

test('resetSandiAdmin() darurat dari editor', () => {
  env.state.logs.length = 0;
  S.resetSandiAdmin();
  const line = env.state.logs.find((l) => l.includes('Kata sandi awal baru'));
  assert(line, 'log');
  const temp = line.match(/: (\S+) \(/)[1];
  eq(errCode(call('auth.me', {}, adminToken)), 'UNAUTHENTICATED', 'sesi admin dicabut');
  const l = ok(call('auth.login', { phone: ADMIN_PHONE, password: temp }, null, { device: freshDevice() }));
  eq(l.user.must_change_pw, true);
});

// ------------------------------------------------------------------ hasil
const pass = results.filter((r) => r.ok).length;
for (const r of results) console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.ok ? '' : '\n       -> ' + r.err}`);
console.log(`\n${pass}/${results.length} uji lulus`);
const errors = env.state.logs.filter((l) => l.startsWith('ERROR'));
if (errors.length) console.log('Log error server:\n' + errors.join('\n'));
process.exitCode = pass === results.length ? 0 : 1;
