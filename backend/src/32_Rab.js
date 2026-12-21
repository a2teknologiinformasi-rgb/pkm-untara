/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * 32_Rab.js — Rincian Anggaran Biaya (RAB) per barang.
 *
 * Isi awal diambil dari Tabel 16 proposal (harga estimasi yang wajib diverifikasi dengan nota). Bendahara dapat
 * mengubah, menambah, dan mencetak RAB. "Sinkronkan" menjumlahkan RAB per kategori ke sheet Budget, yang dipakai
 * pembanding rencana dan realisasi. Pengeluaran yang belum disetujui Ketua tidak mengurangi saldo resmi.
 */
var RAB_PROPOSAL = [
  ['A. Konsumsi', 'Snack peserta', 'Snack dan minuman, satu kali, untuk peserta', 100, 'porsi', 5000],
  ['A. Konsumsi', 'Snack panitia, guru, dan tamu', 'Snack dan minuman, satu kali, untuk 29 panitia, guru, dan tamu', 50, 'porsi', 5000],
  ['B. Perlengkapan kegiatan', 'Pulpen', '3 buah per kelompok x 10 kelompok', 30, 'buah', 3000],
  ['B. Perlengkapan kegiatan', 'Lakban', 'Untuk memasang poster hasil karya siswa', 1, 'buah', 15000],
  ['B. Perlengkapan kegiatan', 'Spanduk kegiatan', 'Ukuran sekitar 3 x 1 meter', 1, 'buah', 100000],
  ['C. Cetak bahan kegiatan', 'Cetak berwarna', 'Kartu kasus, kartu Hoaks atau Fakta, kartu H/K/B (A4)', 30, 'lembar', 2000],
  ['C. Cetak bahan kegiatan', 'Cetak hitam putih', 'Lembar kerja, kertas poster, kartu ikrar, nomor kelompok, soal cadangan (A4)', 150, 'lembar', 500],
  ['D. Teknis dan pendukung', 'Paket data cadangan', 'Hotspot bila internet sekolah bermasalah', 1, 'paket', 100000],
  ['D. Teknis dan pendukung', 'Perlengkapan teknis cadangan', 'Baterai mikrofon, kabel, adaptor', 1, 'paket', 50000],
  ['D. Teknis dan pendukung', 'Kotak P3K dan isinya', 'Obat ringan dan perlengkapan dasar', 1, 'paket', 100000],
  ['D. Teknis dan pendukung', 'Hadiah game cerdas cermat', 'Hadiah sederhana untuk pemenang game', 10, 'buah', 20000],
  ['D. Teknis dan pendukung', 'Plakat kenang-kenangan', 'Cendera mata untuk SMKS Gyokai Kompeten Indonesia', 1, 'buah', 100000],
  ['D. Teknis dan pendukung', 'Transportasi koordinasi', 'Kunjungan ke sekolah untuk wawancara, izin, dan uji coba', 1, 'paket', 150000],
  ['E. Dana tak terduga', 'Dana tak terduga', '10 persen dari jumlah A sampai D pada proposal', 1, 'paket', 179000]
];

var Rab = {
  items: function () { return Db.all('BudgetItems'); },

  /** Jumlah per kategori dan total. */
  summary: function () {
    var per = {}; var total = 0;
    Rab.items().forEach(function (r) {
      var j = (Number(r.volume) || 0) * (Number(r.harga_satuan) || 0);
      per[r.kategori] = (per[r.kategori] || 0) + j; total += j;
    });
    return { perKategori: per, total: total };
  },

  /** Isi RAB dari proposal. Hanya bila RAB masih kosong, supaya data yang sudah dikerjakan Bendahara tidak tertimpa. */
  importProposal: function (ctx) {
    if (Rab.items().length) throw new AppError('CONFLICT', 'RAB sudah berisi. Hapus barisnya dulu bila ingin mengisi ulang dari proposal.');
    RAB_PROPOSAL.forEach(function (x) {
      Db.insert('BudgetItems', { kategori: x[0], nama: x[1], spesifikasi: x[2], volume: x[3], satuan: x[4], harga_satuan: x[5], catatan: 'Estimasi proposal Tabel 16; verifikasi dengan nota.' }, ctx.user.id);
    });
    Audit.log(ctx, 'rab_isi_proposal', 'BudgetItems', '', RAB_PROPOSAL.length + ' butir');
    return Rab.sync(ctx);
  },

  /** Samakan nominal rencana per kategori di sheet Budget dengan jumlah RAB. Kategori Budget yang belum ada dibuat. */
  sync: function (ctx) {
    var sm = Rab.summary();
    var made = 0; var updated = 0;
    Object.keys(sm.perKategori).forEach(function (k) {
      var b = Db.first('Budget', function (r) { return r.kategori === k; });
      if (!b) { Db.insert('Budget', { kategori: k, nominal_rencana: sm.perKategori[k], catatan: 'Dari RAB' }, ctx.user.id); made++; }
      else if (Number(b.nominal_rencana) !== sm.perKategori[k]) { Db.update('Budget', b.id, { nominal_rencana: sm.perKategori[k] }, ctx.user.id); updated++; }
    });
    Audit.log(ctx, 'rab_sinkron', 'Budget', '', 'dibuat ' + made + ', diubah ' + updated + ', total ' + sm.total);
    return { dibuat: made, diubah: updated, total: sm.total, perKategori: sm.perKategori };
  }
};

(function () {
  ACTIONS['rab.import'] = { write: true, perm: ['keuangan', ['K']], fn: function (c) { return Rab.importProposal(c); } };
  ACTIONS['rab.sync'] = { write: true, perm: ['keuangan', ['K']], fn: function (c) { return Rab.sync(c); } };
})();
