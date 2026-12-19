/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Uji v1.4.1: checklist hari-H, pemeriksaan kesiapan, game cukup dengan nama, izin Editor Publikasi.
 * Ini simulasi di Node.js; kecepatan nyata di Google hanya bisa dibuktikan lewat halaman Uji Sistem.
 * Jalankan: node tests/v141.test.js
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


const code2 = code;
const mk = (nama, nim, phone, role) => {
  const u = ok(call('users.create', { nama, nim, phone, role_kode: role }, A));
  const t = ok(call('auth.login', { phone, password: u.tempPassword }, null, 'hp-' + phone)).token;
  ok(call('auth.changePassword', { oldPassword: u.tempPassword, newPassword: 'SandiKuat#2027' }, t));
  return t;
};
const ang = mk('Anggota Satu', '20240101', '081100000011', 'anggota');

test('Game: cukup nama (bawaan), nama kembar diberi angka, gabung ulang di HP yang sama tetap pemain yang sama', () => {
  ['PKn Uji'].forEach(() => {
    for (let i = 0; i < 4; i++) ok(call('crud.save', { entity: 'soal', record: { bank: 'PKn Uji', jenis: 'Pre-test', pertanyaan: 'Soal ' + i, opsi_json: 'a\nb\nc\nd', kunci: 1 } }, A));
  });
  const g = ok(call('game.create', { bank: 'PKn Uji', mode: 'live', durasi: 20, maks: 4 }, A));
  eq(g.st.identitas, 'bebas');
  const j1 = ok(call('game.join', { pin: g.st.pin, nama: 'Budi' }, null, 'hpA'));
  const j2 = ok(call('game.join', { pin: g.st.pin, nama: 'Budi' }, null, 'hpB'));
  assert(j1.playerId !== j2.playerId, 'dua HP beda = dua pemain');
  assert(j2.nama !== j1.nama, 'nama kembar dibedakan: ' + j2.nama);
  const again = ok(call('game.join', { pin: g.st.pin, nama: 'Budi', token: j1.token }, null, 'hpA'));
  eq(again.playerId, j1.playerId);
  eq(code(call('game.join', { pin: g.st.pin, nama: 'x' }, null, 'hpC')), 'BAD_REQUEST');
});

test('Editor Publikasi bisa menerbitkan materi (dulu hanya Ketua/Admin)', () => {
  const ed = mk('Editor Pub', '20240102', '081100000012', 'editor_publikasi');
  const r = ok(call('crud.save', { entity: 'materi', record: { judul: 'Materi Uji', kategori: 'Santun', isi: 'Isi', status_publikasi: 'Publik' } }, ed), 'editor menerbitkan');
  eq(r.status_publikasi || (r.record && r.record.status_publikasi), 'Publik');
  eq(code(call('crud.save', { entity: 'materi', record: { judul: 'Materi Uji 2', kategori: 'Santun', isi: 'Isi', status_publikasi: 'Publik' } }, ang)), 'FORBIDDEN');
});

test('Migrasi: izin Editor Publikasi lama (materi: L) dinaikkan, izin yang sudah diubah tidak ditimpa', () => {
  const Db = env.sandbox.Db; const Perm = env.sandbox.Perm;
  Db.reset();
  const r = Perm.roleByKode('editor_publikasi');
  Db.update('Roles', r.id, { permissions_json: { publikasi: 'K', materi: 'L' } }, 't');
  Perm.migrateRoles();
  Db.reset();
  eq(Perm.roleByKode('editor_publikasi').permissions_json.materi, 'K');
  Db.update('Roles', r.id, { permissions_json: { publikasi: 'K', materi: 'L', tugas: 'L' } }, 't');
  Perm.migrateRoles();
  Db.reset();
  eq(Perm.roleByKode('editor_publikasi').permissions_json.materi, 'L', 'izin kustom tidak disentuh');
});

test('Checklist: isi standar sekali (tidak ganda), semua panitia bisa mencentang, tercatat siapa; hanya pengelola yang tambah/hapus', () => {
  const r = ok(call('checklist.seed', {}, A));
  assert(r.dibuat >= 25, 'butir standar: ' + r.dibuat);
  eq(ok(call('checklist.seed', {}, A)).dibuat, 0);
  const lst = ok(call('checklist.list', {}, ang));
  eq(lst.bisaKelola, false);
  assert(lst.items.length === r.dibuat && lst.fase.length === 4);
  const it = lst.items[0];
  const t = ok(call('checklist.toggle', { id: it.id, selesai: true }, ang));
  eq(t.oleh, 'Anggota Satu');
  eq(ok(call('checklist.list', {}, A)).items.find((x) => x.id === it.id).selesai, true);
  eq(ok(call('checklist.toggle', { id: it.id, selesai: false }, ang)).oleh, '');
  eq(code(call('checklist.seed', {}, ang)), 'FORBIDDEN');
  eq(code(call('checklist.add', { item: 'Butir tambahan' }, ang)), 'FORBIDDEN');
  eq(code(call('checklist.remove', { id: it.id }, ang)), 'FORBIDDEN');
  const n = ok(call('checklist.add', { item: 'Butir tambahan uji', fase: 'Saat acara' }, A));
  assert(n.id);
  eq(code(call('checklist.add', { item: 'a' }, A)), 'BAD_REQUEST');
  ok(call('checklist.remove', { id: n.id }, A));
  eq(ok(call('checklist.list', {}, A)).items.length, r.dibuat);
  eq(code(call('checklist.toggle', { id: 'tidak-ada', selesai: true }, A)), 'NOT_FOUND');
});

test('Kesiapan: jujur (data kosong = merah), data uji terdeteksi, lalu membaik setelah diisi; tidak membuka rahasia', () => {
  const r0 = ok(call('readiness.check', {}, A));
  eq(r0.putusan, 'belum');
  assert(r0.butir.some((b) => b.label === 'Judul kegiatan' && b.status === 'fail'));
  assert(r0.hitung.fail > 0 && r0.hitung.fail + r0.hitung.warn + r0.hitung.ok === r0.butir.length);
  const txt = JSON.stringify(r0);
  assert(!/password|api_?key|token_hash|salt/i.test(txt), 'tidak ada rahasia di hasil');
  // game uji terdeteksi
  ok(call('game.create', { bank: 'PKn Uji', mode: 'live', durasi: 20, maks: 2, judul: 'UJI COBA - cerdas' }, A));
  const r1 = ok(call('readiness.check', {}, A));
  assert(r1.butir.some((b) => b.label === 'Game uji coba' && b.status === 'fail'), 'game uji terdeteksi');
  // anggota biasa pun boleh melihat (hanya hitungan)
  eq(ok(call('readiness.check', {}, ang)).butir.length, r1.butir.length);
});

test('Kesiapan: tanggal kegiatan dan hari-H dihitung', () => {
  const tgl = new Date(Date.now() + 7 * 3600000 + 5 * 86400000).toISOString().slice(0, 10);
  ok(call('settings.update', { values: { tanggal_kegiatan: tgl, judul_kegiatan: 'Judul Uji' } }, A));
  const r = ok(call('readiness.check', {}, A));
  eq(r.hMinus, 5);
  assert(r.butir.some((b) => b.label === 'Judul kegiatan' && b.status === 'ok'));
});

const failed = results.filter((r) => !r.ok);
results.forEach((r) => console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.ok ? '' : '\n        → ' + r.err}`));
console.log(`\n${results.length - failed.length}/${results.length} uji v1.4.1 lulus`);
process.exit(failed.length ? 1 : 0);
