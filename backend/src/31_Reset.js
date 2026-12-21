/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * 31_Reset.js — Reset data uji coba sebelum hari-H.
 *
 * Menghapus PERMANEN data percobaan (peserta, sertifikat, hasil game, jawaban evaluasi) dan mengembalikan
 * nomor peserta serta nomor sertifikat ke 1. Tidak menyentuh akun, panitia, tugas, keuangan, bank soal, materi,
 * pengaturan, dan penomoran surat.
 *
 * Pengaman: (1) hanya Admin sistem; (2) wajib mengetik kalimat konfirmasi; (3) backup otomatis lebih dulu;
 * (4) ditolak pada hari pelaksanaan dan sesudahnya; (5) tercatat di log audit.
 */
var RESET_PHRASE = 'HAPUS DATA UJI';

var RESET_GROUPS = {
  peserta:    { label: 'Peserta, registrasi, dan konsumsi', sheets: ['ConsumptionDistributions', 'Participants'], counters: ['peserta'] },
  sertifikat: { label: 'Sertifikat (peserta dan panitia)', sheets: ['Certificates'], counters: ['sertifikat'] },
  game:       { label: 'Game dan hasil tes (sesi, pemain, jawaban)', sheets: ['GameAnswers', 'GamePlayers', 'GameSessions'], counters: [] },
  evaluasi:   { label: 'Jawaban evaluasi', sheets: ['EvaluationResponses'], counters: [] }
};

var Reset = {
  /** Jumlah baris yang akan terhapus per kelompok, plus status penguncian. */
  info: function () {
    var s = Settings.map();
    var tgl = s.tanggal_kegiatan || '';
    var today = Util.todayWib();
    var terkunci = !!tgl && today >= tgl;
    var groups = Object.keys(RESET_GROUPS).map(function (k) {
      var g = RESET_GROUPS[k];
      var n = 0;
      g.sheets.forEach(function (sh) { n += Db.all(sh, { includeDeleted: true }).length; });
      var counters = Db.all('Counters').filter(function (c) { return g.counters.indexOf(c.jenis) !== -1 && (c.nomor_terakhir || 0) > 0; })
        .map(function (c) { return { jenis: c.jenis, kategori: c.kategori, nomor_terakhir: c.nomor_terakhir }; });
      return { kode: k, label: g.label, baris: n, counters: counters };
    });
    return { groups: groups, tanggal_kegiatan: tgl, terkunci: terkunci, phrase: RESET_PHRASE,
      alasan_kunci: terkunci ? 'Reset ditolak karena hari pelaksanaan (' + tgl + ') sudah tiba atau lewat.' : '' };
  },

  run: function (ctx, data) {
    var info = Reset.info();
    if (info.terkunci) throw new AppError('FORBIDDEN', info.alasan_kunci);
    if (String(data.konfirmasi || '').trim().toUpperCase() !== RESET_PHRASE) {
      throw new AppError('BAD_REQUEST', 'Ketik persis: ' + RESET_PHRASE);
    }
    var pilih = Array.isArray(data.kelompok) ? data.kelompok.filter(function (k) { return RESET_GROUPS[k]; }) : [];
    if (!pilih.length) throw new AppError('BAD_REQUEST', 'Pilih minimal satu kelompok data.');
    // Sertifikat menunjuk peserta; bila peserta dihapus, sertifikat ikut dihapus agar tidak yatim.
    if (pilih.indexOf('peserta') !== -1 && pilih.indexOf('sertifikat') === -1) pilih.push('sertifikat');

    var backup = null;
    if (data.lewati_backup !== true) backup = Jobs.backup();

    var hasil = [];
    pilih.forEach(function (k) {
      var g = RESET_GROUPS[k];
      var n = 0;
      g.sheets.forEach(function (sh) { n += Db.purge(sh); });
      var diatur = 0;
      Db.all('Counters').forEach(function (c) {
        if (g.counters.indexOf(c.jenis) !== -1 && (c.nomor_terakhir || 0) > 0) {
          Db.update('Counters', c.id, { nomor_terakhir: 0, updated_at: Util.nowIso() }, ctx.user.id);
          diatur++;
        }
      });
      hasil.push({ kode: k, label: g.label, dihapus: n, penghitung_diatur_ulang: diatur });
    });
    Db.invalidateAll();
    Audit.log(ctx, 'reset_data_uji', 'Sistem', '', pilih.join(',') + ' | backup: ' + (backup ? backup.name : 'dilewati'));
    return { hasil: hasil, backup: backup ? backup.name : '' };
  },

  /** Muat ulang data dari Sheets setelah diedit manual (cache bisa menahan data lama hingga 10 menit). */
  refresh: function (ctx) {
    Db.invalidateAll();
    Audit.log(ctx, 'muat_ulang_cache', 'Sistem', '', 'cache dibersihkan');
    return { ok: true };
  }
};

(function () {
  ACTIONS['reset.info'] = { perm: ['pengaturan', ['K']], fn: function () { return Reset.info(); } };
  ACTIONS['reset.run'] = { write: true, perm: ['pengaturan', ['K']], fn: function (c, d) { return Reset.run(c, d); } };
  ACTIONS['cache.refresh'] = { write: true, perm: ['pengaturan', ['K']], fn: function (c) { return Reset.refresh(c); } };
})();
