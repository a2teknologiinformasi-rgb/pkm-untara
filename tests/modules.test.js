/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Uji modul lengkap (kepanitiaan, keuangan, Hari-H, sertifikat, evaluasi, laporan, backup, notifikasi).
 * Jalankan: node tests/modules.test.js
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
Object.assign(env.state.props, { ADMIN_PHONE: '081100000001', ADMIN_NAME: 'Ketua Uji', PBKDF2_ITER: '2000',
  MPWA_BASE_URL: 'https://mpwa.uji', MPWA_SEND_PATH: '/send-message', MPWA_API_KEY: 'k', MPWA_SENDER: '6285600000000' });
const S = env.sandbox;
env.state.logs.length = 0;
const setupReport = S.setup();
const adminTemp = env.state.logs.find((l) => l.startsWith('Kata sandi awal')).split(': ').pop();
const call = (action, data, token, extra) => env.call(Object.assign({ action, data: data || {}, token, device: 'dev-' + (extra && extra.dev || 'x'), requestId: rid() }, extra || {}));

function login(phone, temp, pw) {
  const l = ok(call('auth.login', { phone, password: temp }, null, { dev: phone }), 'login ' + phone);
  ok(call('auth.changePassword', { oldPassword: temp, newPassword: pw }, l.token));
  return l.token;
}
const A = login('081100000001', adminTemp, 'KetuaKuat#2027');
const divs = ok(call('refs', {}, A)).divisions;
const div = (n) => divs.find((d) => d.nama === n).id;
function mk(nama, phone, role, divName) {
  const r = ok(call('users.create', { nama, nim: 'N' + String(phone).replace(/\D/g, '').slice(-8), phone, role_kode: role, division_id: divName ? div(divName) : '' }, A), 'buat ' + nama);
  const token = login(phone, r.tempPassword, 'Sandi#' + phone.slice(-4) + 'xyz');
  const me = ok(call('auth.me', {}, token));
  return { token, userId: me.id, nama };
}
const BEN = mk('Bendahara Uji', '081100000002', 'bendahara', 'Bendahara');
const KOR = mk('Koordinator Acara', '081100000003', 'koordinator', 'Acara');
const AGT = mk('Anggota Acara', '081100000004', 'anggota', 'Acara');
const REG = mk('Petugas Registrasi', '081100000005', 'anggota', 'Sekretariat');
const refs = ok(call('refs', {}, A));
const mem = (nama) => refs.members.find((m) => m.nama === nama).id;
// Koordinator Acara ditetapkan sebagai koordinator divisi Acara
ok(call('crud.save', { entity: 'divisi', record: { id: div('Acara'), coordinator_member_id: mem('Koordinator Acara') } }, A));

test('Setup memasang 2 trigger, 2 formulir evaluasi, sheet Contacts', () => {
  eq(env.state.triggers.map((t) => t.fn).sort(), ['jobBackupHarian', 'jobRingkasanHarian']);
  assert(/terpasang/.test(setupReport.trigger), setupReport.trigger);
  eq(setupReport.formulirEvaluasiDitambah, 2);
  assert(setupReport.sheetBaru.includes('Contacts'));
  S.setup();
  eq(env.state.triggers.length, 2, 'trigger tidak ganda setelah setup ulang');
});

// ------------------------------------------------------------------ tugas & hak akses per tingkat
let taskAgt, taskOther;
test('Tugas: Admin membuat; Anggota hanya melihat tugas miliknya dan hanya bisa mengubah status', () => {
  taskAgt = ok(call('crud.save', { entity: 'tugas', record: { judul: 'Siapkan sound system', pic_member_id: mem('Anggota Acara'), division_id: div('Acara'), tenggat: '2027-01-10' } }, A));
  taskOther = ok(call('crud.save', { entity: 'tugas', record: { judul: 'Surat izin sekolah', pic_member_id: mem('Petugas Registrasi'), division_id: div('Sekretariat') } }, A));
  const list = ok(call('crud.list', { entity: 'tugas' }, AGT.token));
  eq(list.map((t) => t.judul), ['Siapkan sound system'], 'hanya tugas sendiri');
  ok(call('crud.save', { entity: 'tugas', record: { id: taskAgt.id, status: 'Sedang dikerjakan', judul: 'DIUBAH' } }, AGT.token));
  const after = ok(call('crud.list', { entity: 'tugas' }, A)).find((t) => t.id === taskAgt.id);
  eq(after.status, 'Sedang dikerjakan'); eq(after.judul, 'Siapkan sound system', 'judul tidak boleh diubah anggota');
  eq(code(call('crud.save', { entity: 'tugas', record: { judul: 'Baru' } }, AGT.token)), 'FORBIDDEN', 'anggota tidak boleh membuat');
  eq(code(call('crud.delete', { entity: 'tugas', id: taskAgt.id }, AGT.token)), 'FORBIDDEN');
});

test('Tugas: Koordinator hanya mengelola divisinya; tugas baru otomatis masuk divisinya', () => {
  const t = ok(call('crud.save', { entity: 'tugas', record: { judul: 'Latihan MC', division_id: div('Sekretariat') } }, KOR.token));
  eq(t.division_id, div('Acara'), 'divisi dipaksa ke divisi koordinator');
  eq(code(call('crud.save', { entity: 'tugas', record: { id: taskOther.id, judul: 'X' } }, KOR.token)), 'FORBIDDEN');
  const seen = ok(call('crud.list', { entity: 'tugas' }, KOR.token)).map((x) => x.judul);
  assert(seen.includes('Siapkan sound system') && !seen.includes('Surat izin sekolah'), 'lihat divisi sendiri saja: ' + seen);
});

test('Riwayat dan komentar tugas tercatat', () => {
  ok(call('tasks.comment', { id: taskAgt.id, isi: 'Sudah hubungi vendor' }, AGT.token));
  const d = ok(call('tasks.detail', { id: taskAgt.id }, A));
  const jenis = d.activity.map((a) => a.jenis);
  assert(jenis.includes('dibuat') && jenis.includes('status') && jenis.includes('komentar'), jenis.join(','));
  eq(code(call('tasks.detail', { id: taskOther.id }, AGT.token)), 'FORBIDDEN', 'tidak boleh lihat tugas orang lain');
});

test('Tugas template H-minus: tenggat dihitung dari tanggal acara', () => {
  ok(call('settings.update', { values: { tanggal_kegiatan: '2027-02-20' } }, A));
  const t = ok(call('crud.save', { entity: 'tugas', record: { judul: 'Pesan konsumsi', h_minus: 7 } }, A));
  eq(t.tenggat, '2027-02-13');
});

test('Agenda, notulen -> tindak lanjut, absensi panitia', () => {
  const ag = ok(call('crud.save', { entity: 'agenda', record: { judul: 'Rapat perdana', jenis: 'Rapat', mulai: '2027-01-05T19:00', notulen: 'TL: Buat proposal' } }, A));
  eq(ag.mulai, '2027-01-05T12:00:00.000Z', 'datetime-local dianggap WIB');
  eq(ok(call('tasks.followups', { agenda_id: ag.id, items: [{ judul: 'Buat proposal', pic_member_id: mem('Petugas Registrasi') }] }, A)).created, 1);
  ok(call('attendance.set', { agenda_id: ag.id, member_id: mem('Anggota Acara'), status: 'Hadir' }, AGT.token));
  eq(code(call('attendance.set', { agenda_id: ag.id, member_id: mem('Koordinator Acara'), status: 'Hadir' }, AGT.token)), 'FORBIDDEN', 'tidak boleh absenkan orang lain');
  ok(call('attendance.set', { agenda_id: ag.id, member_id: mem('Koordinator Acara'), status: 'Izin' }, A));
  const rec = ok(call('attendance.recap', {}, A));
  const a = rec.perMember.find((m) => m.nama === 'Anggota Acara');
  eq([a.hadir, rec.perMember.find((m) => m.nama === 'Koordinator Acara').izin], [1, 1]);
});

test('Rundown: bentrok terdeteksi, jam selesai sebelum mulai ditolak', () => {
  ok(call('crud.save', { entity: 'rundown', record: { agenda: 'Pembukaan', mulai_rencana: '08:00', selesai_rencana: '08:30' } }, A));
  ok(call('crud.save', { entity: 'rundown', record: { agenda: 'Sambutan', mulai_rencana: '08:20', selesai_rencana: '08:40' } }, A));
  ok(call('crud.save', { entity: 'rundown', record: { agenda: 'Materi 1', mulai_rencana: '09:00', selesai_rencana: '10:00' } }, A));
  eq(code(call('crud.save', { entity: 'rundown', record: { agenda: 'Salah', mulai_rencana: '10:00', selesai_rencana: '09:00' } }, A)), 'BAD_REQUEST');
  const rows = ok(call('crud.list', { entity: 'rundown' }, A));
  eq(rows.map((r) => r.agenda), ['Pembukaan', 'Sambutan', 'Materi 1'], 'urut otomatis');
  eq(rows[0]._bentrok, ['Sambutan']); eq(rows[2]._bentrok, []); eq(rows[2]._durasi, 60);
});

test('Dokumen: penomoran otomatis berurutan, tidak ganda; publikasi hanya bila disetujui', () => {
  const d1 = ok(call('crud.save', { entity: 'dokumen', record: { kategori: 'Surat permohonan izin', nama: 'Izin ke SMK', tanggal: '2027-01-08' } }, A));
  const d2 = ok(call('crud.save', { entity: 'dokumen', record: { kategori: 'Surat undangan', nama: 'Undangan dosen', tanggal: '2027-02-01' } }, A));
  eq(ok(call('documents.number', { id: d1.id }, A)).nomor_surat, '001/IZN/PKM-UNTARA/3A2/I/2027');
  eq(ok(call('documents.number', { id: d2.id }, A)).nomor_surat, '002/UND/PKM-UNTARA/3A2/II/2027');
  eq(code(call('documents.number', { id: d1.id }, A)), 'CONFLICT');
  eq(code(call('crud.save', { entity: 'dokumen', record: { id: d1.id, publik: true } }, A)), 'BAD_REQUEST', 'konsep tidak boleh publik');
  ok(call('crud.save', { entity: 'dokumen', record: { id: d1.id, status: 'Disetujui' } }, A));
});

// ------------------------------------------------------------------ keuangan
let expA;
test('Iuran bertahap: status Lunas/Sebagian/Belum Bayar dan tunggakan benar', () => {
  const dA = ok(call('crud.save', { entity: 'iuran', record: { member_id: mem('Anggota Acara'), nominal_kewajiban: 50000 } }, BEN.token));
  const dB = ok(call('crud.save', { entity: 'iuran', record: { member_id: mem('Koordinator Acara'), nominal_kewajiban: 50000 } }, BEN.token));
  ok(call('crud.save', { entity: 'iuran', record: { member_id: mem('Petugas Registrasi'), nominal_kewajiban: 50000 } }, BEN.token));
  eq(code(call('crud.save', { entity: 'iuran', record: { member_id: mem('Anggota Acara'), nominal_kewajiban: 1 } }, BEN.token)), 'CONFLICT', 'ganda');
  ok(call('crud.save', { entity: 'bayar_iuran', record: { dues_id: dA.id, tanggal: '2027-01-02', nominal: 30000 } }, BEN.token));
  ok(call('crud.save', { entity: 'bayar_iuran', record: { dues_id: dA.id, tanggal: '2027-01-09', nominal: 20000, akun_kas: 'Rekening Bendahara' } }, BEN.token));
  ok(call('crud.save', { entity: 'bayar_iuran', record: { dues_id: dB.id, tanggal: '2027-01-03', nominal: 20000 } }, BEN.token));
  const list = ok(call('crud.list', { entity: 'iuran' }, BEN.token));
  const st = Object.fromEntries(list.map((d) => [d._nama, d._status]));
  eq(st, { 'Anggota Acara': 'Lunas', 'Koordinator Acara': 'Sebagian', 'Petugas Registrasi': 'Belum Bayar' });
  eq(ok(call('crud.list', { entity: 'iuran' }, AGT.token)).length, 1, 'anggota hanya melihat iurannya');
  eq(code(call('crud.save', { entity: 'bayar_iuran', record: { dues_id: dA.id, tanggal: '2027-01-02', nominal: 1 } }, AGT.token)), 'FORBIDDEN');
  eq(ok(call('finance.myDues', {}, AGT.token)).status, 'Lunas');
});

test('Pengeluaran: Draf -> Diajukan -> Diverifikasi -> Disetujui -> Dibayar (wajib bukti)', () => {
  ok(call('crud.save', { entity: 'pemasukan', record: { tanggal: '2027-01-05', sumber: 'Donasi alumni', nominal: 100000 } }, BEN.token));
  const b = ok(call('crud.save', { entity: 'anggaran', record: { kategori: 'Konsumsi', nominal_rencana: 500000 } }, BEN.token));
  expA = ok(call('crud.save', { entity: 'pengeluaran', record: { tanggal: '2027-01-10', budget_id: b.id, nominal: 45000, penerima: 'Toko Snack', deskripsi: 'Snack rapat' } }, AGT.token));
  eq([expA.status_pengajuan, expA.status_pembayaran], ['Draf', 'Belum dibayar']);
  ok(call('crud.save', { entity: 'pengeluaran', record: { tanggal: '2027-01-11', nominal: 999999, penerima: 'Belum diajukan', deskripsi: 'Tidak dihitung' } }, AGT.token));
  ok(call('finance.submit', { id: expA.id }, AGT.token));
  eq(code(call('finance.decide', { id: expA.id, keputusan: 'Disetujui' }, AGT.token)), 'FORBIDDEN', 'anggota tidak boleh menyetujui');
  eq(code(call('finance.decide', { id: expA.id, keputusan: 'Disetujui' }, BEN.token)), 'FORBIDDEN', 'bendahara tidak menyetujui');
  ok(call('finance.verify', { id: expA.id }, BEN.token));
  eq(code(call('finance.pay', { id: expA.id }, BEN.token)), 'CONFLICT', 'belum disetujui');
  ok(call('finance.decide', { id: expA.id, keputusan: 'Disetujui' }, A));
  let s = ok(call('finance.summary', {}, BEN.token));
  eq([s.saldoResmi, s.komitmen], [70000 + 100000, 45000], 'disetujui belum dibayar tidak mengurangi saldo');
  eq(code(call('finance.pay', { id: expA.id }, BEN.token)), 'BAD_REQUEST', 'wajib bukti');
  ok(call('finance.pay', { id: expA.id, bukti_file_id: 'nota-123' }, BEN.token));
  s = ok(call('finance.summary', {}, BEN.token));
  eq([s.pemasukan.total, s.pengeluaranDibayar, s.saldoResmi, s.komitmen, s.iuran.tunggakan], [170000, 45000, 125000, 0, 80000]);
  eq(s.anggaran.perKategori[0].realisasi, 45000);
  eq(s.akunKas.find((a) => a.akun === 'Rekening Bendahara').saldo, 20000);
  eq(code(call('crud.save', { entity: 'pengeluaran', record: { id: expA.id, nominal: 1 } }, A)), 'CONFLICT', 'yang dibayar terkunci');
  eq(ok(call('finance.history', { id: expA.id }, AGT.token)).map((h) => h.keputusan), ['Diajukan', 'Diverifikasi', 'Disetujui', 'Dibayar']);
});

test('Keuangan: anggota hanya melihat pengajuannya, tidak melihat ringkasan; rekonsiliasi menghitung selisih', () => {
  eq(ok(call('crud.list', { entity: 'pengeluaran' }, KOR.token)).length, 0);
  eq(code(call('finance.summary', {}, AGT.token)), 'FORBIDDEN');
  const r = ok(call('finance.reconcile', { akun_kas: 'Tunai', saldo_fisik: 100000 }, BEN.token));
  eq([r.sistem, r.selisih], [105000, -5000]);
});

// ------------------------------------------------------------------ Hari-H
let p1, p2;
test('Registrasi: hanya petugas berizin; peran Hari-H berbatas waktu', () => {
  eq(code(call('participants.register', { nama: 'X', kelas: 'X', jurusan: 'X', client_request_id: rid() }, REG.token)), 'FORBIDDEN');
  const later = new Date(Date.now() + 86400000).toISOString().slice(0, 16);
  ok(call('duty.assign', { member_id: mem('Petugas Registrasi'), role_kode: 'petugas_registrasi', berlaku_sampai: later }, A));
  const duties = ok(call('duty.list', {}, A));
  eq(duties.length, 1); eq(duties[0].aktif, true);
});

test('Registrasi: simpan = HADIR, nomor per meja unik, kirim ulang tidak ganda, deteksi ganda', () => {
  const c1 = rid();
  p1 = ok(call('participants.register', { nama: 'Budi Santoso', kelas: 'XI', jurusan: 'TKJ', meja: 'A', client_request_id: c1 }, REG.token));
  p2 = ok(call('participants.register', { nama: 'Siti Aminah', kelas: 'XI', jurusan: 'TKJ', meja: 'A', client_request_id: rid() }, REG.token));
  const p3 = ok(call('participants.register', { nama: 'Andi', kelas: 'X', jurusan: 'AKL', meja: 'B', client_request_id: rid() }, REG.token));
  eq([p1.participant.nomor_peserta, p2.participant.nomor_peserta, p3.participant.nomor_peserta], ['A-001', 'A-002', 'B-001']);
  const again = ok(call('participants.register', { nama: 'Budi Santoso', kelas: 'XI', jurusan: 'TKJ', meja: 'A', client_request_id: c1 }, REG.token));
  eq([again.replayed, again.participant.nomor_peserta], [true, 'A-001']);
  const dup = ok(call('participants.register', { nama: 'budi  santoso', kelas: 'xi', jurusan: 'tkj', meja: 'C', client_request_id: rid() }, REG.token));
  eq([dup.duplicate, dup.duplicateOf], [true, 'A-001']);
  eq(ok(call('participants.list', {}, REG.token)).length, 4);
  eq(code(call('participants.register', { nama: '', kelas: 'X', jurusan: 'Y', client_request_id: rid() }, REG.token)), 'BAD_REQUEST');
});

test('Registrasi: sinkronisasi antrean offline (batch) idempoten, waktu kedatangan dari perangkat', () => {
  const c = rid();
  const t = new Date(Date.now() - 30 * 60000).toISOString();
  const items = [{ nama: 'Dewi', kelas: 'XII', jurusan: 'TKJ', meja: 'B', client_request_id: c, registered_at: t }, { nama: 'Eko', kelas: 'XII', jurusan: 'AKL', meja: 'B', client_request_id: rid() }, { nama: '', kelas: 'X', jurusan: 'Y', client_request_id: rid() }];
  const r = ok(call('participants.batch', { items }, REG.token));
  eq(r.results.map((x) => x.ok), [true, true, false]);
  eq(r.results[0].participant.registered_at, t);
  const r2 = ok(call('participants.batch', { items: [items[0]] }, REG.token));
  eq(r2.results[0].replayed, true);
  const st = ok(call('participants.stats', {}, REG.token));
  eq(st.hadir, 6); eq(st.kemungkinanGanda, 1);
  eq(st.perJurusan.find((j) => j.nama === 'TKJ').jumlah, 3);
});

test('Koreksi dan pembatalan peserta tercatat', () => {
  const r = ok(call('participants.update', { id: p2.participant.id, nama: 'Siti Aminah Putri', catatan_koreksi: 'Ejaan' }, REG.token));
  eq(r.nama, 'Siti Aminah Putri');
  const all = ok(call('participants.list', {}, REG.token));
  const dupRow = all.find((x) => x.flag_ganda);
  ok(call('participants.cancel', { id: dupRow.id, alasan: 'Data ganda' }, REG.token));
  eq(ok(call('participants.list', {}, REG.token)).length, 5);
});

test('Konsumsi: cegah ganda, hanya peserta terdaftar, stok habis ditolak, batal oleh petugas', () => {
  const item = ok(call('crud.save', { entity: 'konsumsi_item', record: { nama: 'Snack', sasaran: 'Peserta', stok: 2, harga: 5000 } }, A));
  const g1 = ok(call('consumption.give', { item_id: item.id, penerima_id: p1.participant.id, client_request_id: rid() }, A));
  eq(g1.ok, true);
  const g2 = ok(call('consumption.give', { item_id: item.id, penerima_id: p1.participant.id, client_request_id: rid() }, A));
  eq(g2.duplicate, true); assert(/Sudah menerima Snack pukul/.test(g2.message), g2.message);
  eq(code(call('consumption.give', { item_id: item.id, penerima_id: 'bukan-peserta', client_request_id: rid() }, A)), 'NOT_FOUND');
  ok(call('consumption.give', { item_id: item.id, penerima_id: p2.participant.id, client_request_id: rid() }, A));
  const all = ok(call('participants.list', {}, A));
  eq(code(call('consumption.give', { item_id: item.id, penerima_id: all.find((x) => x.nama === 'Andi').id, client_request_id: rid() }, A)), 'CONFLICT', 'stok habis');
  ok(call('consumption.undo', { id: g1.id }, A));
  const o = ok(call('consumption.overview', {}, A)).items[0];
  eq([o.dibagikan, o.sisaStok, o.belumDibagikan], [1, 1, 4]);
  eq(code(call('participants.cancel', { id: p2.participant.id, alasan: 'x' }, A)), 'CONFLICT', 'tidak bisa batal bila sudah terima konsumsi');
});

// ------------------------------------------------------------------ sertifikat
let certs;
test('Sertifikat: terbit untuk peserta hadir, nomor unik, verifikasi publik, pencabutan', () => {
  const pv = ok(call('certificates.preview', { jenis: 'peserta' }, A));
  eq([pv.memenuhi, pv.belumTerbit], [5, 5]);
  eq(ok(call('certificates.issue', { jenis: 'peserta' }, A)).diterbitkan, 5);
  eq(ok(call('certificates.issue', { jenis: 'peserta' }, A)).diterbitkan, 0, 'tidak ganda');
  certs = ok(call('certificates.list', { jenis: 'peserta' }, A));
  eq(new Set(certs.map((c) => c.nomor)).size, 5);
  eq(certs[0].nomor, '001/SERT-PESERTA/PKM-UNTARA/3A2/II/2027');
  const v = ok(call('certificates.verify', { no: certs[0].nomor, k: certs[0].kode.toLowerCase() }, null));
  eq([v.valid, v.nama], [true, certs[0].nama]);
  eq(ok(call('certificates.verify', { no: certs[0].nomor, k: 'SALAH123' }, null)).valid, false);
  ok(call('certificates.revoke', { id: certs[0].id, alasan: 'Salah nama' }, A));
  const v2 = ok(call('certificates.verify', { no: certs[0].nomor, k: certs[0].kode }, null));
  eq([v2.valid, v2.status], [false, 'Dicabut']);
  eq(ok(call('certificates.issue', { jenis: 'peserta' }, A)).diterbitkan, 1, 'terbit ulang untuk yang dicabut');
  eq(code(call('certificates.issue', { jenis: 'peserta' }, AGT.token)), 'FORBIDDEN');
  eq(ok(call('certificates.issue', { jenis: 'panitia' }, A)).diterbitkan, 5, 'semua panitia aktif');
});

// ------------------------------------------------------------------ evaluasi & publik
test('Evaluasi publik: tertutup -> dibuka -> isi sekali per perangkat; input kertas; rekap', () => {
  eq(ok(call('evaluation.public', {})).open, false);
  const forms = ok(call('crud.list', { entity: 'form_evaluasi' }, A));
  const fp = forms.find((f) => f.target === 'Peserta');
  ok(call('crud.save', { entity: 'form_evaluasi', record: { id: fp.id, status: 'Dibuka' } }, A));
  const pub = ok(call('evaluation.public', {}));
  eq(pub.open, true);
  const ans = { q1: 5, q2: 4, q3: 4, q4: 5, q5: 5, q6: 3, q7: 'Suara kurang jelas', q8: '' };
  eq(code(call('evaluation.submit', { form_id: fp.id, jawaban: { q1: 5 } }, null, { dev: 'hp1' })), 'BAD_REQUEST', 'wajib diisi');
  ok(call('evaluation.submit', { form_id: fp.id, jawaban: ans }, null, { dev: 'hp1' }));
  eq(code(call('evaluation.submit', { form_id: fp.id, jawaban: ans }, null, { dev: 'hp1' })), 'CONFLICT', 'satu kali per perangkat');
  ok(call('evaluation.submitInternal', { form_id: fp.id, sumber: 'kertas', jawaban: { q1: 3, q2: 3, q3: 3, q4: 3, q5: 3, q6: 3 } }, REG.token));
  const r = ok(call('evaluation.results', { form_id: fp.id }, A));
  eq(r.responden, 2); eq(r.sumber, { online: 1, kertas: 1 });
  eq(r.pertanyaan[0].rataRata, 4); eq(r.pertanyaan[0].persenPuas, 50);
  eq(r.pertanyaan.find((q) => q.id === 'q7').jawaban, ['Suara kurang jelas']);
});

test('Publikasi konten: hanya Admin/Editor; foto peserta wajib izin; situs publik menampilkannya', () => {
  const m = ok(call('crud.save', { entity: 'materi', record: { judul: 'Etika Digital', status_publikasi: 'Draf' } }, AGT.token));
  eq(code(call('crud.save', { entity: 'materi', record: { id: m.id, status_publikasi: 'Publik' } }, AGT.token)), 'FORBIDDEN');
  const up = ok(call('files.upload', { folder: 'materi', file: { name: 'm.pdf', mimeType: 'application/pdf', base64: Buffer.from('%PDF-1.4').toString('base64') } }, AGT.token));
  ok(call('crud.save', { entity: 'materi', record: { id: m.id, drive_file_id: up.id } }, AGT.token));
  const pubM = ok(call('crud.save', { entity: 'materi', record: { id: m.id, status_publikasi: 'Publik' } }, A));
  assert(pubM.public_file_id && pubM.public_file_id !== up.id, 'salinan publik');
  eq(env.state.files[pubM.public_file_id].sharing, 'ANYONE_WITH_LINK:VIEW');
  eq(env.state.files[up.id].sharing, null, 'berkas asli tetap privat');
  const foto = ok(call('files.upload', { folder: 'dokumentasi', file: { name: 'f.jpg', mimeType: 'image/jpeg', base64: Buffer.from('jpg').toString('base64') } }, AGT.token));
  const md = ok(call('crud.save', { entity: 'dokumentasi', record: { drive_file_id: foto.id, kategori: 'Pembukaan', ada_peserta: true } }, AGT.token));
  eq(code(call('crud.save', { entity: 'dokumentasi', record: { id: md.id, status_publikasi: 'Publik' } }, A)), 'BAD_REQUEST', 'butuh izin');
  ok(call('crud.save', { entity: 'dokumentasi', record: { id: md.id, izin_publikasi: true, status_publikasi: 'Publik' } }, A));
  const pc = ok(call('public.content', {}));
  eq(pc.materi.map((x) => x.judul), ['Etika Digital']); eq(pc.galeri.length, 1);
  assert(pc.struktur.some((d) => d.nama === 'Acara' && d.koordinator === 'Koordinator Acara'), 'struktur publik');
  assert(!JSON.stringify(pc).includes('0811000'), 'tidak ada nomor telepon di konten publik');
  eq(pc.evaluasiDibuka, true);
});

test('Kuis latihan publik dari bank soal; validasi pilihan', () => {
  eq(code(call('crud.save', { entity: 'soal', record: { bank: 'Latihan', pertanyaan: 'P?', opsi_json: 'A', kunci: 1 } }, A)), 'BAD_REQUEST');
  eq(code(call('crud.save', { entity: 'soal', record: { bank: 'Latihan', pertanyaan: 'P?', opsi_json: 'A\nB', kunci: 3 } }, A)), 'BAD_REQUEST');
  ok(call('crud.save', { entity: 'soal', record: { bank: 'Literasi Digital', pertanyaan: 'Kata sandi yang kuat adalah…', opsi_json: '123456\nNamaSaya\nGabungan huruf, angka, simbol', kunci: 3 } }, A));
  eq(ok(call('quiz.banks', {})), [{ bank: 'Literasi Digital', jumlah: 1 }]);
  const q = ok(call('quiz.practice', { bank: 'Literasi Digital' }));
  eq([q[0].opsi.length, q[0].kunci], [3, 3]);
});

// ------------------------------------------------------------------ dashboard, notifikasi
test('Dashboard: angka dari database sesuai; anggota tidak melihat keuangan', () => {
  const d = ok(call('dashboard.summary', {}, A));
  eq(d.keuangan.saldo, 125000); eq(d.pesertaHadir, 5);
  assert(d.tugas.total >= 4 && typeof d.tugas.progres === 'number');
  eq(d.kesiapan.komponen.find((k) => k.kunci === 'tanggal').skor, 100);
  eq(d.kesiapan.komponen.find((k) => k.kunci === 'iuran').skor, 47, '70rb/150rb');
  eq(d.perizinan[0].status, 'Disetujui');
  assert(d.aktivitas.length > 0);
  const da = ok(call('dashboard.summary', {}, AGT.token));
  assert(!('keuangan' in da) && !('aktivitas' in da), 'disembunyikan');
  eq(da.iuranSaya.status, 'Lunas');
});

test('Notifikasi: tugas terlambat untuk PIC, eskalasi ke koordinator, persetujuan untuk Ketua', () => {
  ok(call('crud.save', { entity: 'tugas', record: { id: taskAgt.id, tenggat: '2020-01-01' } }, A));
  const n = ok(call('notifications.list', {}, AGT.token));
  assert(n.items.some((i) => i.judul === 'Tugas terlambat'), JSON.stringify(n.items));
  const nk = ok(call('notifications.list', {}, KOR.token));
  assert(nk.items.some((i) => i.judul === 'Eskalasi divisi'), JSON.stringify(nk.items));
  const e2 = ok(call('crud.save', { entity: 'pengeluaran', record: { tanggal: '2027-01-12', nominal: 10000, penerima: 'Fotokopi', deskripsi: 'Cetak' } }, KOR.token));
  ok(call('finance.submit', { id: e2.id }, KOR.token));
  assert(ok(call('notifications.list', {}, A)).items.some((i) => i.judul === 'Menunggu persetujuan'));
  assert(ok(call('notifications.list', {}, BEN.token)).items.some((i) => i.judul === 'Perlu verifikasi'));
});

// ------------------------------------------------------------------ laporan, berkas, job
test('Laporan: pratinjau dari database, ekspor PDF/DOCX/XLSX, versi bertambah, alur persetujuan', () => {
  const p = ok(call('reports.preview', { jenis: 'keuangan' }, A));
  assert(p.sections[0].paragraphs.join(' ').includes('Saldo resmi: Rp125.000'), p.sections[0].paragraphs.join(' '));
  eq(code(call('reports.preview', { jenis: 'keuangan' }, AGT.token)), 'FORBIDDEN');
  const x1 = ok(call('reports.export', { jenis: 'peserta', format: 'pdf' }, A));
  assert(Buffer.from(x1.base64, 'base64').toString().startsWith('%PDF'), 'pdf');
  const x2 = ok(call('reports.export', { jenis: 'peserta', format: 'xlsx' }, A));
  ok(call('reports.export', { jenis: 'akhir', format: 'docx' }, A));
  eq([x1.versi, x2.versi], [1, 2]);
  const akhir = ok(call('reports.preview', { jenis: 'akhir' }, A));
  assert(JSON.stringify(akhir).includes('Data belum tersedia'), 'bagian kosong ditandai');
  const list = ok(call('reports.list', {}, A));
  const r = list.find((x) => x.jenis === 'akhir');
  eq(code(call('reports.setStatus', { id: r.id, status: 'Final' }, A)), 'CONFLICT');
  ok(call('reports.setStatus', { id: r.id, status: 'Diperiksa' }, A));
  ok(call('reports.setStatus', { id: r.id, status: 'Disetujui' }, A));
  ok(call('reports.setStatus', { id: r.id, status: 'Final' }, A));
  eq(code(call('reports.setStatus', { id: r.id, status: 'Draf' }, A)), 'CONFLICT', 'final terkunci');
});

test('Berkas: unggah & ambil; berkas di luar folder sistem ditolak; folder keuangan dibatasi', () => {
  const up = ok(call('files.upload', { folder: 'dokumentasi', file: { name: 'a.png', mimeType: 'image/png', base64: Buffer.from('png').toString('base64') } }, AGT.token));
  const g = ok(call('files.get', { id: up.id }, KOR.token));
  eq(Buffer.from(g.base64, 'base64').toString(), 'png');
  const outside = S.DriveApp.createFolder('Lain').createFile(S.Utilities.newBlob('x', 'text/plain', 'x.txt'));
  eq(code(call('files.get', { id: outside.getId() }, A)), 'FORBIDDEN');
  eq(code(call('files.upload', { folder: 'tidakada', file: {} }, A)), 'BAD_REQUEST');
});

test('Backup harian menyimpan 14 salinan terbaru', () => {
  for (let i = 0; i < 16; i++) { env.state.clockOffsetMs += 1000; S.jobBackupHarian(); }
  const folders = JSON.parse(env.state.props.FOLDERS_JSON);
  const kept = Object.values(env.state.files).filter((f) => f.parentId === folders.backup && !f.trashed);
  eq(kept.length, 14);
});

test('Ringkasan harian WhatsApp: mati secara bawaan; bila aktif, satu pesan per orang yang punya notifikasi', () => {
  env.state.fetchLog.length = 0;
  S.jobRingkasanHarian();
  eq(env.state.fetchLog.length, 0, 'mati bawaan');
  ok(call('settings.update', { values: { wa_ringkasan_harian: 'ya' } }, A));
  const realNow = Date.now(); const wibHour = new Date(realNow + env.state.clockOffsetMs + 7 * 3600000).getUTCHours();
  env.state.clockOffsetMs += ((7 - wibHour + 24) % 24) * 3600000; // jadikan pukul 07.xx WIB
  S.jobRingkasanHarian();
  const nums = env.state.fetchLog.map((f) => JSON.parse(f.opts.payload).number);
  assert(nums.includes('6281100000004'), 'anggota dengan tugas terlambat: ' + nums);
  eq(new Set(nums).size, nums.length, 'satu pesan per orang');
});

const pass = results.filter((r) => r.ok).length;
for (const r of results) console.log(`${r.ok ? 'LULUS' : 'GAGAL'}  ${r.name}${r.ok ? '' : '\n       -> ' + r.err}`);
console.log(`\n${pass}/${results.length} uji modul lulus`);
const errors = env.state.logs.filter((l) => l.startsWith('ERROR'));
if (errors.length) console.log('Log error server:\n' + errors.slice(0, 5).join('\n'));
process.exitCode = pass === results.length ? 0 : 1;
