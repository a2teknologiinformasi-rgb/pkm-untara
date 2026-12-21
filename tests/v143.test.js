/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Uji v1.4.3: perbandingan pre-test dan post-test per peserta (game.compare).
 * Ini simulasi di Node.js; kecepatan nyata di Google hanya bisa dibuktikan lewat halaman Uji Sistem.
 * Jalankan: node tests/v143.test.js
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


const l = ok(call('auth.login', { phone: '081100000001', password: adminTemp }));
ok(call('auth.changePassword', { oldPassword: adminTemp, newPassword: 'KetuaKuat#2027' }, l.token));
const A = l.token;
const reg = (nama, kelas) => ok(call('participants.register', { nama, kelas, jurusan: 'TKJ', meja: 'A', client_request_id: rid() }, A)).participant;
const P = [reg('Ani Uji', 'XI'), reg('Bayu Uji', 'XI'), reg('Citra Uji', 'XII'), reg('Dina Uji', 'XII')];
for (let i = 0; i < 4; i++) ok(call('crud.save', { entity: 'soal', record: { bank: 'Tes Uji', jenis: 'Pre-test', pertanyaan: 'Soal ' + (i + 1), opsi_json: ['a', 'b'], kunci: 1 } }, A));
const mk = (judul) => ok(call('game.create', { bank: 'Tes Uji', mode: 'mandiri', durasi: 20, maks: 4, judul, identitas: 'nomor' }, A)).st.id;
const pre = mk('Pre-test'); const post = mk('Post-test');
const Db = env.sandbox.Db;
const add = (sid, p, benar, ref) => Db.insert('GamePlayers', { session_id: sid, player_ref: ref, nama: p.nama, kelas: p.kelas, nomor_peserta: p.nomor_peserta, participant_id: p.id, skor: benar * 10, benar, peringkat: 1 });
add(pre, P[0], 1, 'a'); add(pre, P[1], 2, 'b'); add(pre, P[2], 3, 'c'); add(pre, P[3], 2, 'd');
add(post, P[0], 3, 'e'); add(post, P[1], 2, 'f'); add(post, P[2], 2, 'g');
Db.reset();

test('Perbandingan: hanya peserta yang ikut keduanya; nilai persen dan selisih benar', () => {
  const r = ok(call('game.compare', { pre, post }, A));
  eq(r.ringkas.pasangan, 3, 'pasangan');
  eq(r.ringkas.hanya_pre, 1, 'Dina hanya pre-test');
  eq(r.ringkas.naik, 1); eq(r.ringkas.sama, 1); eq(r.ringkas.turun, 1);
  const ani = r.baris.find((x) => x.nama === 'Ani Uji');
  eq([ani.pre_nilai, ani.post_nilai, ani.selisih], [25, 75, 50], 'Ani 1/4 ke 3/4');
  eq(r.ringkas.rata_pre, 50, 'rata pre (25,50,75)');
  eq(r.ringkas.rata_post, 58.3, 'rata post (75,50,50)');
});
test('Perbandingan: game sama ditolak, id tidak ada ditolak, normal tanpa login ditolak', () => {
  eq(code(call('game.compare', { pre, post: pre }, A)), 'BAD_REQUEST');
  eq(code(call('game.compare', { pre, post: 'tidak-ada' }, A)), 'NOT_FOUND');
  eq(code(call('game.compare', { pre, post })), 'UNAUTHENTICATED');
});

const failed = results.filter((r) => !r.ok);
results.forEach((r) => console.log((r.ok ? 'LULUS  ' : 'GAGAL  ') + r.name + (r.err ? '\n        ' + r.err : '')));
console.log(`\n${results.length - failed.length}/${results.length} uji v1.4.3 lulus`);
process.exit(failed.length ? 1 : 0);
