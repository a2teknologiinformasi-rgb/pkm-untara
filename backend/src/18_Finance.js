/**
 * 18_Finance.js — Perhitungan dan alur keuangan.
 *
 *   Saldo resmi  = iuran diterima + pemasukan lain − pengeluaran berstatus Dibayar
 *   Komitmen     = pengeluaran Disetujui yang belum dibayar (tidak mengurangi saldo resmi)
 *   Pengeluaran yang belum disetujui tidak memengaruhi angka apa pun.
 */

var Finance = {
  sumBy: function (rows, field) {
    return rows.reduce(function (s, r) { return s + (Number(r[field]) || 0); }, 0);
  },

  /** Hitung status iuran per baris Dues. */
  decorateDues: function (rows) {
    var payments = Crud.activeRows({ sheet: 'DuesPayments' });
    var members = {};
    Db.all('Members').forEach(function (m) { members[m.id] = m.nama; });
    return rows.map(function (d) {
      var paid = Finance.sumBy(payments.filter(function (p) { return p.dues_id === d.id; }), 'nominal');
      var due = Number(d.nominal_kewajiban) || 0;
      d._nama = members[d.member_id] || '';
      d._dibayar = paid;
      d._sisa = Math.max(due - paid, 0);
      d._lebih = Math.max(paid - due, 0);
      d._status = paid <= 0 ? 'Belum Bayar' : (paid < due ? 'Sebagian' : 'Lunas');
      return d;
    });
  },

  summary: function (ctx) {
    if (!Perm.has(ctx.perms, 'keuangan', ['K', 'L'])) throw new AppError('FORBIDDEN', 'Ringkasan keuangan hanya untuk Ketua, Wakil, dan Bendahara.');
    var dues = Finance.decorateDues(Crud.activeRows({ sheet: 'Dues' }));
    var payments = Crud.activeRows({ sheet: 'DuesPayments' });
    var income = Crud.activeRows({ sheet: 'Income' });
    var expenses = Crud.activeRows({ sheet: 'Expenses' });
    var budget = Crud.activeRows({ sheet: 'Budget' });
    var paidExp = expenses.filter(function (e) { return e.status_pembayaran === 'Dibayar'; });
    var committed = expenses.filter(function (e) { return e.status_pengajuan === 'Disetujui' && e.status_pembayaran === 'Belum dibayar'; });
    var pending = expenses.filter(function (e) { return ['Diajukan', 'Diverifikasi'].indexOf(e.status_pengajuan) !== -1; });

    var iuranMasuk = Finance.sumBy(payments, 'nominal');
    var lainMasuk = Finance.sumBy(income, 'nominal');
    var keluar = Finance.sumBy(paidExp, 'nominal');
    var komitmen = Finance.sumBy(committed, 'nominal');

    var accounts = {};
    AKUN_KAS.forEach(function (a) { accounts[a] = 0; });
    payments.forEach(function (p) { accounts[p.akun_kas || 'Tunai'] = (accounts[p.akun_kas || 'Tunai'] || 0) + (p.nominal || 0); });
    income.forEach(function (p) { accounts[p.akun_kas || 'Tunai'] = (accounts[p.akun_kas || 'Tunai'] || 0) + (p.nominal || 0); });
    paidExp.forEach(function (p) { accounts[p.akun_kas || 'Tunai'] = (accounts[p.akun_kas || 'Tunai'] || 0) - (p.nominal || 0); });

    var perKategori = budget.map(function (b) {
      var real = Finance.sumBy(paidExp.filter(function (e) { return e.budget_id === b.id; }), 'nominal');
      return { id: b.id, kategori: b.kategori, rencana: b.nominal_rencana || 0, realisasi: real, selisih: (b.nominal_rencana || 0) - real };
    });
    var tanpaKategori = Finance.sumBy(paidExp.filter(function (e) { return !e.budget_id; }), 'nominal');
    if (tanpaKategori) perKategori.push({ id: '', kategori: 'Tanpa kategori', rencana: 0, realisasi: tanpaKategori, selisih: -tanpaKategori });

    var count = { Lunas: 0, Sebagian: 0, 'Belum Bayar': 0 };
    dues.forEach(function (d) { count[d._status]++; });

    // Arus kas per minggu (tanggal transaksi).
    var weeks = {};
    var addWeek = function (ymd, inc, out) {
      if (!ymd) return;
      var p = ymd.split('-');
      var dt = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
      var day = (dt.getUTCDay() + 6) % 7; // Senin = 0
      var monday = Util.ymdAddDays(ymd, -day);
      weeks[monday] = weeks[monday] || { minggu: monday, masuk: 0, keluar: 0 };
      weeks[monday].masuk += inc; weeks[monday].keluar += out;
    };
    payments.forEach(function (p) { addWeek(p.tanggal, p.nominal || 0, 0); });
    income.forEach(function (p) { addWeek(p.tanggal, p.nominal || 0, 0); });
    paidExp.forEach(function (p) { addWeek(p.tanggal, 0, p.nominal || 0); });

    return {
      pemasukan: { iuran: iuranMasuk, lain: lainMasuk, total: iuranMasuk + lainMasuk },
      pengeluaranDibayar: keluar,
      saldoResmi: iuranMasuk + lainMasuk - keluar,
      komitmen: komitmen,
      saldoSetelahKomitmen: iuranMasuk + lainMasuk - keluar - komitmen,
      menungguPersetujuan: { jumlah: pending.length, nominal: Finance.sumBy(pending, 'nominal') },
      iuran: {
        wajib: dues.length,
        totalKewajiban: Finance.sumBy(dues, 'nominal_kewajiban'),
        diterima: iuranMasuk,
        tunggakan: dues.reduce(function (s, d) { return s + d._sisa; }, 0),
        lunas: count.Lunas, sebagian: count.Sebagian, belum: count['Belum Bayar']
      },
      anggaran: { totalRencana: Finance.sumBy(budget, 'nominal_rencana'), perKategori: perKategori },
      akunKas: Object.keys(accounts).map(function (k) { return { akun: k, saldo: accounts[k] }; }),
      arusMingguan: Object.keys(weeks).sort().map(function (k) { return weeks[k]; })
    };
  },

  expenseFor: function (ctx, id) {
    var e = Db.byId('Expenses', id);
    if (!e) throw new AppError('NOT_FOUND', 'Pengeluaran tidak ditemukan.');
    return e;
  },

  approvalLog: function (ctx, e, keputusan, catatan) {
    Db.insert('ExpenseApprovals', { expense_id: e.id, keputusan: keputusan, oleh: ctx.member ? ctx.member.nama : '', catatan: Util.cleanText(catatan, 500) }, ctx.user.id);
    Audit.log(ctx, 'pengeluaran_' + keputusan.toLowerCase().replace(/\s+/g, '_'), 'Expenses', e.id, 'Rp' + e.nominal + ' ' + e.penerima);
  },

  /** Pengaju mengirim pengeluaran Draf/Perlu revisi untuk diproses. */
  submit: function (ctx, data) {
    var e = Finance.expenseFor(ctx, data.id);
    var isOwner = Crud.isOwn(ctx, Crud.def('pengeluaran'), e);
    if (!isOwner && !Perm.has(ctx.perms, 'keuangan', ['K'])) throw new AppError('FORBIDDEN', 'Hanya pengaju yang bisa mengirim pengajuan ini.');
    if (['Draf', 'Perlu revisi'].indexOf(e.status_pengajuan) === -1) throw new AppError('CONFLICT', 'Pengajuan sudah dikirim.');
    Db.update('Expenses', e.id, { status_pengajuan: 'Diajukan' }, ctx.user.id);
    Finance.approvalLog(ctx, e, 'Diajukan', data.catatan);
    return { status: 'Diajukan' };
  },

  /** Bendahara memverifikasi (keuangan K). */
  verify: function (ctx, data) {
    Perm.require(ctx, 'keuangan', ['K']);
    var e = Finance.expenseFor(ctx, data.id);
    if (e.status_pengajuan !== 'Diajukan') throw new AppError('CONFLICT', 'Hanya pengajuan berstatus Diajukan yang bisa diverifikasi.');
    Db.update('Expenses', e.id, { status_pengajuan: 'Diverifikasi' }, ctx.user.id);
    Finance.approvalLog(ctx, e, 'Diverifikasi', data.catatan);
    return { status: 'Diverifikasi' };
  },

  /** Ketua (izin keputusan) memutuskan: Disetujui, Ditolak, atau Perlu revisi. Admin sistem tidak otomatis berwenang. */
  decide: function (ctx, data) {
    if (!Perm.isKetua(ctx)) throw new AppError('FORBIDDEN', 'Persetujuan pengeluaran hanya oleh Ketua.');
    var e = Finance.expenseFor(ctx, data.id);
    var k = String(data.keputusan || '');
    if (['Disetujui', 'Ditolak', 'Perlu revisi'].indexOf(k) === -1) throw new AppError('BAD_REQUEST', 'Keputusan tidak valid.');
    if (['Diajukan', 'Diverifikasi'].indexOf(e.status_pengajuan) === -1) throw new AppError('CONFLICT', 'Pengajuan belum dikirim atau sudah diputuskan.');
    if (k !== 'Disetujui' && !Util.cleanText(data.catatan)) throw new AppError('BAD_REQUEST', 'Tulis alasan penolakan/revisi.');
    Db.update('Expenses', e.id, { status_pengajuan: k }, ctx.user.id);
    Finance.approvalLog(ctx, e, k, data.catatan);
    return { status: k };
  },

  /** Bendahara mencatat pembayaran. Wajib disetujui dan wajib ada bukti. */
  pay: function (ctx, data) {
    Perm.require(ctx, 'keuangan', ['K']);
    var e = Finance.expenseFor(ctx, data.id);
    if (e.status_pengajuan !== 'Disetujui') throw new AppError('CONFLICT', 'Pengeluaran harus disetujui Ketua sebelum dibayar.');
    if (e.status_pembayaran === 'Dibayar') throw new AppError('CONFLICT', 'Pengeluaran sudah dibayar.');
    var bukti = (e.bukti_file_ids || []).slice();
    if (data.bukti_file_id) bukti.push(Util.cleanText(data.bukti_file_id, 100));
    if (!bukti.length) throw new AppError('BAD_REQUEST', 'Unggah nota/kuitansi/bukti transfer sebelum menandai Dibayar.');
    var akun = data.akun_kas && AKUN_KAS.indexOf(data.akun_kas) !== -1 ? data.akun_kas : (e.akun_kas || 'Tunai');
    Db.update('Expenses', e.id, { status_pembayaran: 'Dibayar', dibayar_at: Util.nowIso(), bukti_file_ids: bukti, akun_kas: akun }, ctx.user.id);
    Finance.approvalLog(ctx, e, 'Dibayar', data.catatan);
    return { status: 'Dibayar' };
  },

  history: function (ctx, data) {
    var e = Finance.expenseFor(ctx, data.id);
    var d = Crud.def('pengeluaran');
    if (!Crud.canRead(ctx, d, e, Crud.levels(ctx, d))) throw new AppError('FORBIDDEN', 'Tidak ada akses.');
    return Db.where('ExpenseApprovals', function (a) { return a.expense_id === e.id; })
      .sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; })
      .map(function (a) { return { keputusan: a.keputusan, oleh: a.oleh, catatan: a.catatan, waktu: a.created_at }; });
  },

  /** Bandingkan saldo sistem dengan hitungan fisik/rekening. Hasil dicatat di audit log. */
  reconcile: function (ctx, data) {
    Perm.require(ctx, 'keuangan', ['K']);
    var akun = String(data.akun_kas || '');
    if (AKUN_KAS.indexOf(akun) === -1) throw new AppError('BAD_REQUEST', 'Akun kas tidak dikenal.');
    var fisik = Number(data.saldo_fisik);
    if (isNaN(fisik)) throw new AppError('BAD_REQUEST', 'Saldo fisik harus angka.');
    var sys = Finance.summary(ctx).akunKas.filter(function (a) { return a.akun === akun; })[0].saldo;
    var selisih = fisik - sys;
    Audit.log(ctx, 'rekonsiliasi_kas', 'Expenses', '', akun + ': sistem Rp' + sys + ', fisik Rp' + fisik + ', selisih Rp' + selisih + (data.catatan ? '. ' + Util.cleanText(data.catatan, 200) : ''));
    return { akun: akun, sistem: sys, fisik: fisik, selisih: selisih };
  },

  /** Iuran milik pengguna yang sedang login (semua anggota boleh melihat iurannya sendiri). */
  myDues: function (ctx) {
    if (!ctx.member) return null;
    var d = Crud.activeRows({ sheet: 'Dues' }).filter(function (x) { return x.member_id === ctx.member.id; })[0];
    if (!d) return null;
    var dd = Finance.decorateDues([d])[0];
    return { kewajiban: dd.nominal_kewajiban, dibayar: dd._dibayar, sisa: dd._sisa, status: dd._status, jatuh_tempo: dd.jatuh_tempo };
  }
};
