/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Uji game kuis (live gaya Kahoot, mandiri gaya Quizizz), papan peringkat, roda undian.
 * Jalankan: node tests/game.test.js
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
Object.assign(env.state.props, { ADMIN_PHONE: '081100000001', ADMIN_NAME: 'Ketua Uji', PBKDF2_ITER: '2000' });
env.state.logs.length = 0;
env.sandbox.setup();
const adminTemp = env.state.logs.find((l) => l.startsWith('Kata sandi awal')).split(': ').pop();
const call = (action, data, token, dev) => env.call({ action, data: data || {}, token, device: dev || 'dev-host', requestId: rid() });
const tick = (ms) => { env.state.clockOffsetMs += ms; };

const l = ok(call('auth.login', { phone: '081100000001', password: adminTemp }));
ok(call('auth.changePassword', { oldPassword: adminTemp, newPassword: 'KetuaKuat#2027' }, l.token));
const A = l.token;

// Peserta & soal
const reg = (nama, kelas) => ok(call('participants.register', { nama, kelas, jurusan: 'TKJ', meja: 'A', client_request_id: rid() }, A)).participant.nomor_peserta;
const N1 = reg('Ani Wijaya', 'XI');
const N2 = reg('Bayu Saputra', 'XI');
const N3 = reg('Citra Dewi', 'XII');
const soal = [
  ['Lambang negara Indonesia adalah…', 'Garuda Pancasila\nBenteng\nBanteng\nPadi', 1],
  ['Sila ke-3 Pancasila berbunyi…', 'Ketuhanan Yang Maha Esa\nPersatuan Indonesia\nKerakyatan\nKeadilan sosial', 2],
  ['UUD 1945 disahkan tanggal…', '17 Agustus 1945\n18 Agustus 1945\n1 Juni 1945\n28 Oktober 1928', 2]
];
soal.forEach(([q, o, k]) => ok(call('crud.save', { entity: 'soal', record: { bank: 'PKn Uji', jenis: 'Latihan', pertanyaan: q, opsi_json: o, kunci: k } }, A)));

let G = null; // sesi live
const P = {};  // pemain
const join = (pin, nomor, dev, extra) => call('game.join', Object.assign({ pin, nomor }, extra || {}), null, dev);
const st = (who) => ok(call('game.state', { sid: G.st.id, playerId: who.playerId, token: who.token }, null, who.dev));
const ans = (who, idx, pilihan) => call('game.answer', { sid: G.st.id, playerId: who.playerId, token: who.token, idx, pilihan }, null, who.dev);

test('Membuat game live: PIN 6 angka, soal dari bank, 3 sheet game tersedia', () => {
  G = ok(call('game.create', { bank: 'PKn Uji', mode: 'live', durasi: 20, maks: 10, acak: false, judul: 'Cerdas Cermat Uji', identitas: 'nomor' }, A));
  assert(/^\d{6}$/.test(G.st.pin), 'PIN');
  eq(G.st.total, 3, 'jumlah soal');
  eq(G.st.status, 'lobby');
  eq(ok(call('game.list', {}, A))[0].status, 'lobby', 'tercatat di GameSessions');
  eq(code(call('game.create', { bank: 'Tidak Ada' }, A)), 'BAD_REQUEST', 'bank kosong ditolak');
});

test('Gabung dengan nomor peserta: nama dari registrasi; nomor salah/ganda ditolak; gabung ulang di HP sama boleh', () => {
  const pin = G.st.pin;
  eq(code(join('000000', N1, 'hp1')), 'NOT_FOUND', 'PIN salah');
  eq(code(join(pin, 'Z-999', 'hp1')), 'NOT_FOUND', 'nomor tidak ada');
  P.a = Object.assign(ok(join(pin, N1.toLowerCase().replace('-', ''), 'hp1')), { dev: 'hp1' });
  eq(P.a.nama, 'Ani Wijaya', 'nama dari registrasi; format a001 dinormalkan');
  eq(code(join(pin, N1, 'hp-lain')), 'CONFLICT', 'nomor sama di HP lain ditolak');
  const again = ok(join(pin, N1, 'hp1'));
  eq(again.playerId, P.a.playerId, 'gabung ulang di HP sama');
  P.b = Object.assign(ok(join(pin, N2, 'hp2')), { dev: 'hp2' });
  P.c = Object.assign(ok(join(pin, N3, 'hp3')), { dev: 'hp3' });
  eq(st(P.a).status, 'lobby');
  eq(st(P.a).jumlahPemain, 3);
  eq(code(call('game.state', { sid: G.st.id, playerId: P.a.playerId, token: 'palsu' }, null, 'hp1')), 'UNAUTHENTICATED', 'token palsu');
});

test('Hanya panitia berwenang yang memandu game', () => {
  const u = ok(call('users.create', { nama: 'Anggota Biasa', nim: '20240101', phone: '081100000077', role_kode: 'anggota' }, A));
  const t = ok(call('auth.login', { phone: '081100000077', password: u.tempPassword }, null, 'hp-ang')).token;
  ok(call('auth.changePassword', { oldPassword: u.tempPassword, newPassword: 'AnggotaKuat#1' }, t));
  eq(code(call('game.create', { bank: 'PKn Uji' }, t)), 'FORBIDDEN');
  eq(code(call('game.host', { sid: G.st.id }, t)), 'FORBIDDEN');
  eq(code(call('game.wheelNames', {}, t)), 'FORBIDDEN');
});

test('Soal live: kunci tidak dikirim ke HP; jawaban cepat dapat poin lebih besar; bonus beruntun', () => {
  G = ok(call('game.start', { sid: G.st.id }, A));
  eq(G.st.status, 'soal'); eq(G.st.idx, 0);
  const s = st(P.a);
  assert(s.soal && !('kunci' in s) && s.soal.opsi.length === 4, 'soal tanpa kunci');
  tick(2000); ok(ans(P.a, 0, 1));          // benar, cepat
  tick(8000); ok(ans(P.b, 0, 1));          // benar, lambat
  ok(ans(P.c, 0, 3));                      // salah
  eq(ok(ans(P.a, 0, 2)).sudah, true, 'jawaban kedua diabaikan');
  eq(ok(call('game.host', { sid: G.st.id }, A)).jumlahJawab, 3, 'host melihat jumlah jawaban');
  G = ok(call('game.reveal', { sid: G.st.id }, A));
  eq(G.hasil.distribusi, [2, 0, 1, 0], 'distribusi');
  const sa = st(P.a), sb = st(P.b), sc = st(P.c);
  eq(sa.kunci, 1);
  assert(sa.terakhir.benar && sa.terakhir.poin > sb.terakhir.poin, `cepat > lambat (${sa.terakhir.poin} vs ${sb.terakhir.poin})`);
  eq(sa.terakhir.poin, 950, 'rumus: 1000*(1-0.1/2)');
  eq(sc.terakhir.poin, 0);
  eq([sa.peringkat, sb.peringkat, sc.peringkat], [1, 2, 3], 'peringkat');
  eq(sa.top[0].nama, 'Ani Wijaya');
  // soal 2: Ani benar lagi -> bonus beruntun 50
  G = ok(call('game.next', { sid: G.st.id }, A));
  tick(4000); ok(ans(P.a, 1, 2));
  G = ok(call('game.reveal', { sid: G.st.id }, A));
  eq(st(P.a).terakhir.poin, 900 + 50, 'bonus beruntun');
  eq(st(P.a).beruntun, 2);
});

test('Jawaban setelah waktu habis atau untuk soal lain ditolak', () => {
  G = ok(call('game.next', { sid: G.st.id }, A));
  eq(code(ans(P.a, 1, 2)), 'CONFLICT', 'soal lama');
  tick(25000);
  eq(code(ans(P.b, 2, 2)), 'CONFLICT', 'waktu habis');
});

test('Polling game tidak terkena batas 30 permintaan publik', () => {
  for (let i = 0; i < 120; i++) st(P.c);
});

test('Akhiri game: hasil tersimpan ke Sheets, juara tercatat, PIN tidak bisa dipakai lagi', () => {
  eq(code(call('game.next', { sid: G.st.id }, A)), 'CONFLICT', 'tidak bisa lompat sebelum jawaban ditampilkan');
  G = ok(call('game.finish', { sid: G.st.id }, A));
  eq(G.st.status, 'selesai');
  const s = st(P.a);
  eq(s.status, 'selesai'); eq(s.peringkat, 1);
  const r = ok(call('game.results', { sid: G.st.id }, A));
  eq(r.pemain.length, 3);
  eq(r.pemain[0].nama, 'Ani Wijaya');
  eq(r.pemain[0].skor, 950 + 950, 'skor tersimpan');
  eq(r.perSoal[0].dijawab, 3); eq(r.perSoal[0].benar, 2);
  const list = ok(call('game.list', {}, A));
  eq(list[0].juara[0].nama, 'Ani Wijaya');
  eq(code(join(G.st.pin, N2, 'hp9')), 'CONFLICT', 'game selesai: tidak bisa gabung');
  ok(call('game.finish', { sid: G.st.id }, A)); // idempoten
  eq(ok(call('game.results', { sid: G.st.id }, A)).pemain.length, 3, 'tidak ganda');
});

test('Mode mandiri (gaya Quizizz): soal per pemain, nilai langsung, peringkat dari papan host', () => {
  const M = ok(call('game.create', { bank: 'PKn Uji', mode: 'mandiri', durasi: 30, acak: false, identitas: 'bebas' }, A));
  const pa = Object.assign(ok(call('game.join', { pin: M.st.pin, nama: 'Raka' }, null, 'm1')), { dev: 'm1' });
  const pb = Object.assign(ok(call('game.join', { pin: M.st.pin, nama: 'raka' }, null, 'm2')), { dev: 'm2' });
  assert(pb.nama !== pa.nama, 'nama sama dibedakan: ' + pb.nama);
  eq(code(call('game.join', { pin: M.st.pin, nama: 'x' }, null, 'm3')), 'BAD_REQUEST', 'nama terlalu pendek');
  ok(call('game.start', { sid: M.st.id }, A));
  const S = (p) => ok(call('game.state', { sid: M.st.id, playerId: p.playerId, token: p.token }, null, p.dev));
  const ANS = (p, idx, pil) => ok(call('game.answer', { sid: M.st.id, playerId: p.playerId, token: p.token, idx, pilihan: pil }, null, p.dev));
  let s = S(pa); eq(s.idx, 0); assert(s.soal && !('kunci' in s));
  tick(3000);
  let r = ANS(pa, 0, 1); assert(r.benar && r.poin === 950, 'benar langsung dinilai ' + r.poin); eq(r.kunci, 1);
  eq(code(call('game.answer', { sid: M.st.id, playerId: pa.playerId, token: pa.token, idx: 0, pilihan: 1 }, null, 'm1')), 'CONFLICT', 'tidak bisa menjawab ulang');
  s = S(pa); eq(s.idx, 1);
  tick(40000);
  r = ANS(pa, 1, 2); assert(r.telat && !r.benar, 'lewat waktu = 0 poin');
  S(pa); r = ANS(pa, 2, 2); eq(r.sisa, 0);
  S(pb); ANS(pb, 0, 2);
  const h = ok(call('game.host', { sid: M.st.id }, A));
  eq(h.papan[0].nama, 'Raka'); eq(h.papan[0].dijawab, 3);
  eq(h.selesaiSemua, false);
  eq(S(pa).peringkat, 1);
  ok(call('game.finish', { sid: M.st.id }, A));
  const res = ok(call('game.results', { sid: M.st.id }, A));
  eq(res.pemain.length, 2); eq(res.perSoal.length, 3);
});

test('Roda undian: nama peserta hadir (tanpa yang dibatalkan)', () => {
  const names = ok(call('game.wheelNames', {}, A));
  eq(names.length, 3);
  assert(names.every((n) => n.nama && n.nomor), 'nama & nomor');
});

for (const r of results) console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.ok ? '' : '\n       -> ' + r.err}`);
console.log(`\n${results.filter((r) => r.ok).length}/${results.length} uji game lulus`);
process.exitCode = results.every((r) => r.ok) ? 0 : 1;
