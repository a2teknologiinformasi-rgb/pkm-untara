/**
 * 23_Dashboard.js — Ringkasan dashboard, kesiapan kegiatan, dan notifikasi.
 * Semua angka dihitung dari database; tidak ada angka statis.
 */

var Dashboard = {
  todayYmd: function () { return Util.todayWib(); },

  ymdOf: function (iso) {
    return new Date(new Date(iso).getTime() + 7 * 3600000).toISOString().substring(0, 10);
  },

  /** Skor kesiapan 0–100 per komponen (Dokumen Induk: dashboard kesiapan H-14/H-7/H-1). */
  readiness: function () {
    var s = Settings.map();
    var tasks = Crud.activeRows({ sheet: 'Tasks' }).filter(function (t) { return t.status !== 'Dibatalkan'; });
    var done = tasks.filter(function (t) { return t.status === 'Selesai'; }).length;
    var izin = Crud.activeRows({ sheet: 'Documents' }).filter(function (d) { return d.kategori === 'Surat permohonan izin'; });
    var izinOk = izin.filter(function (d) { return ['Disetujui', 'Diterima', 'Selesai'].indexOf(d.status) !== -1; }).length;
    var dues = Finance.decorateDues(Crud.activeRows({ sheet: 'Dues' }));
    var wajib = Finance.sumBy(dues, 'nominal_kewajiban');
    var masuk = dues.reduce(function (x, d) { return x + Math.min(d._dibayar, d.nominal_kewajiban || 0); }, 0);
    var rundown = Crud.activeRows({ sheet: 'Rundown' }).filter(function (r) { return r.status !== 'Dibatalkan'; });
    var inv = Crud.activeRows({ sheet: 'Inventory' });
    var invOk = inv.filter(function (i) { return ['Siap', 'Dipinjam', 'Dikembalikan'].indexOf(i.status_cek) !== -1; }).length;
    var konsumsi = Crud.activeRows({ sheet: 'ConsumptionItems' });
    var materi = Crud.activeRows({ sheet: 'Materials' });
    var materiOk = materi.filter(function (m) { return m.status_publikasi !== 'Draf'; }).length;
    var pct = function (a, b) { return b ? Math.round(a * 100 / b) : 0; };
    var items = [
      { kunci: 'tanggal', label: 'Tanggal kegiatan ditetapkan', skor: s.tanggal_kegiatan ? 100 : 0, detail: s.tanggal_kegiatan || 'Belum ditetapkan' },
      { kunci: 'tugas', label: 'Tugas selesai', skor: pct(done, tasks.length), detail: tasks.length ? done + ' dari ' + tasks.length + ' tugas' : 'Belum ada tugas' },
      { kunci: 'izin', label: 'Perizinan disetujui', skor: izin.length ? pct(izinOk, izin.length) : 0, detail: izin.length ? izinOk + ' dari ' + izin.length + ' surat izin' : 'Belum ada surat izin' },
      { kunci: 'iuran', label: 'Iuran terkumpul', skor: pct(masuk, wajib), detail: wajib ? 'Rp' + masuk.toLocaleString('id-ID') + ' dari Rp' + wajib.toLocaleString('id-ID') : 'Kewajiban iuran belum diisi' },
      { kunci: 'rundown', label: 'Rundown punya PIC', skor: rundown.length ? pct(rundown.filter(function (r) { return r.pic_member_id; }).length, rundown.length) : 0, detail: rundown.length ? rundown.length + ' agenda acara' : 'Rundown belum disusun' },
      { kunci: 'perlengkapan', label: 'Perlengkapan siap', skor: pct(invOk, inv.length), detail: inv.length ? invOk + ' dari ' + inv.length + ' barang' : 'Inventaris belum diisi' },
      { kunci: 'konsumsi', label: 'Konsumsi direncanakan', skor: konsumsi.length ? 100 : 0, detail: konsumsi.length ? konsumsi.length + ' item' : 'Belum ada item konsumsi' },
      { kunci: 'materi', label: 'Materi siap', skor: pct(materiOk, materi.length), detail: materi.length ? materiOk + ' dari ' + materi.length + ' materi' : 'Belum ada materi' }
    ];
    var total = Math.round(items.reduce(function (x, i) { return x + i.skor; }, 0) / items.length);
    var hari = s.tanggal_kegiatan ? Util.ymdDiff(Util.todayWib(), s.tanggal_kegiatan) : null;
    var checkpoint = hari === null ? null : (hari > 14 ? 'Menuju H-14' : hari > 7 ? 'Menuju H-7' : hari > 1 ? 'Menuju H-1' : hari >= 0 ? 'Hari-H sudah dekat' : 'Kegiatan sudah lewat');
    return { skor: total, hariMenuju: hari, checkpoint: checkpoint, komponen: items };
  },

  summary: function (ctx) {
    var s = Settings.map();
    var out = { kegiatan: { judul: s.judul_kegiatan || '', tema: s.tema_kegiatan || '', tanggal: s.tanggal_kegiatan || '', mitra: s.mitra || '', lokasi: s.lokasi_mitra || '' } };
    var refs = Crud.refs();
    out.panitia = { aktif: refs.members.length, divisi: refs.divisions.length };

    // Tugas: sesuai hak lihat pengguna.
    var canTasks = Perm.isSuper(ctx) || (ctx.perms.tugas || []).length;
    if (canTasks) {
      var tasks = Crud.list(ctx, 'tugas').filter(function (t) { return t.status !== 'Dibatalkan'; });
      var today = Util.todayWib();
      var soon = Util.ymdAddDays(today, 3);
      var byStatus = {};
      TASK_STATUS.forEach(function (st) { byStatus[st] = 0; });
      tasks.forEach(function (t) { byStatus[t.status] = (byStatus[t.status] || 0) + 1; });
      var names = {};
      refs.members.forEach(function (m) { names[m.id] = m.nama; });
      var pick = function (t) { return { id: t.id, judul: t.judul, tenggat: t.tenggat, status: t.status, pic: names[t.pic_member_id] || '' }; };
      out.tugas = {
        total: tasks.length, selesai: byStatus.Selesai,
        progres: tasks.length ? Math.round(byStatus.Selesai * 100 / tasks.length) : 0,
        perStatus: byStatus,
        terlambat: tasks.filter(function (t) { return t._terlambat; }).map(pick).slice(0, 8),
        mendekatiTenggat: tasks.filter(function (t) { return t.tenggat && t.tenggat >= today && t.tenggat <= soon && t.status !== 'Selesai'; }).map(pick).slice(0, 8),
        perDivisi: refs.divisions.map(function (d) {
          var mine = tasks.filter(function (t) { return t.division_id === d.id; });
          return { divisi: d.nama, total: mine.length, selesai: mine.filter(function (t) { return t.status === 'Selesai'; }).length };
        }).filter(function (x) { return x.total; })
      };
    }
    // Tugas milik pengguna sendiri (PIC), untuk kartu "Tugas saya" di dashboard.
    var me = ctx.member ? ctx.member.id : '';
    var todayMe = Util.todayWib();
    out.tugasSaya = !me ? [] : Crud.activeRows({ sheet: 'Tasks' })
      .filter(function (t) { return t.pic_member_id === me && t.status !== 'Selesai' && t.status !== 'Dibatalkan'; })
      .sort(function (a, b) { return (a.tenggat || '9999') < (b.tenggat || '9999') ? -1 : 1; })
      .slice(0, 6)
      .map(function (t) { return { id: t.id, judul: t.judul, tenggat: t.tenggat || '', status: t.status, prioritas: t.prioritas || '', terlambat: !!(t.tenggat && t.tenggat < todayMe) }; });
    var nowIso = Util.nowIso();
    out.agenda = Crud.activeRows({ sheet: 'Agenda' }).filter(function (a) { return a.mulai >= nowIso || (a.selesai && a.selesai >= nowIso); })
      .sort(function (a, b) { return a.mulai < b.mulai ? -1 : 1; }).slice(0, 4)
      .map(function (a) { return { id: a.id, judul: a.judul, jenis: a.jenis, mulai: a.mulai, lokasi: a.lokasi }; });

    if (Perm.has(ctx.perms, 'keuangan', ['K', 'L'])) {
      var f = Finance.summary(ctx);
      out.keuangan = { saldo: f.saldoResmi, pemasukan: f.pemasukan.total, pengeluaran: f.pengeluaranDibayar, komitmen: f.komitmen,
        tunggakan: f.iuran.tunggakan, lunas: f.iuran.lunas, wajib: f.iuran.wajib, menunggu: f.menungguPersetujuan.jumlah };
    }
    out.iuranSaya = Finance.myDues(ctx);
    var izin = Crud.activeRows({ sheet: 'Documents' }).filter(function (d) { return d.kategori === 'Surat permohonan izin'; });
    out.perizinan = izin.map(function (d) { return { nama: d.nama, status: d.status, tanggal: d.tanggal }; });
    out.kesiapan = Dashboard.readiness();
    if (Perm.has(ctx.perms, 'peserta', ['K', 'L'])) out.pesertaHadir = Participants.active().length;
    if (Perm.has(ctx.perms, 'audit', ['K', 'L'])) {
      out.aktivitas = Audit.list(8).map(function (a) { return { aksi: a.aksi, nama: a.nama_user, waktu: a.waktu, ringkasan: a.ringkasan }; });
    }
    return out;
  },

  /** Notifikasi yang dihitung dari data (tanpa disimpan). id stabil agar bisa ditandai "sudah dibaca". */
  notificationsFor: function (ctx) {
    var list = [];
    var today = Util.todayWib();
    var tomorrow = Util.ymdAddDays(today, 1);
    var memberId = ctx.member ? ctx.member.id : '';
    Crud.activeRows({ sheet: 'Tasks' }).forEach(function (t) {
      if (t.pic_member_id !== memberId || t.status === 'Selesai' || t.status === 'Dibatalkan' || !t.tenggat) return;
      if (t.tenggat < today) list.push({ id: 'tl-' + t.id + '-' + today, level: 'err', judul: 'Tugas terlambat', isi: t.judul + ' (tenggat ' + t.tenggat + ')', link: 'tugas' });
      else if (t.tenggat === today || t.tenggat === tomorrow) list.push({ id: 'td-' + t.id + '-' + t.tenggat, level: 'warn', judul: t.tenggat === today ? 'Tenggat hari ini' : 'Tenggat besok', isi: t.judul, link: 'tugas' });
    });
    // Eskalasi: koordinator melihat tugas divisinya yang terlambat >= 1 hari; Ketua melihat >= 3 hari.
    var divs = Crud.refs().divisions;
    var myDiv = divs.filter(function (d) { return d.coordinator_member_id === memberId; }).map(function (d) { return d.id; });
    var isKetua = Perm.isKetua(ctx);
    var escCoord = 0, escAdmin = 0;
    Crud.activeRows({ sheet: 'Tasks' }).forEach(function (t) {
      if (!t.tenggat || t.status === 'Selesai' || t.status === 'Dibatalkan') return;
      var late = Util.ymdDiff(t.tenggat, today);
      if (late >= 1 && myDiv.indexOf(t.division_id) !== -1 && t.pic_member_id !== memberId) escCoord++;
      if (late >= 3) escAdmin++;
    });
    if (escCoord) list.push({ id: 'esc-k-' + today + '-' + escCoord, level: 'warn', judul: 'Eskalasi divisi', isi: escCoord + ' tugas di divisi Anda terlambat.', link: 'tugas' });
    if (isKetua && escAdmin) list.push({ id: 'esc-a-' + today + '-' + escAdmin, level: 'err', judul: 'Eskalasi ke Ketua', isi: escAdmin + ' tugas terlambat 3 hari atau lebih.', link: 'tugas' });

    Crud.activeRows({ sheet: 'Agenda' }).forEach(function (a) {
      var d = Dashboard.ymdOf(a.mulai);
      if (d === today || d === tomorrow) {
        var jam = new Date(new Date(a.mulai).getTime() + 7 * 3600000).toISOString().substring(11, 16);
        list.push({ id: 'ag-' + a.id + '-' + d, level: 'info', judul: (a.jenis || 'Agenda') + (d === today ? ' hari ini' : ' besok'), isi: a.judul + ', ' + jam + ' WIB' + (a.lokasi ? ' di ' + a.lokasi : ''), link: 'agenda' });
      }
    });
    var exp = Crud.activeRows({ sheet: 'Expenses' });
    if (isKetua) {
      var waitDecision = exp.filter(function (e) { return ['Diajukan', 'Diverifikasi'].indexOf(e.status_pengajuan) !== -1; }).length;
      if (waitDecision) list.push({ id: 'exp-dec-' + waitDecision + '-' + today, level: 'warn', judul: 'Menunggu persetujuan', isi: waitDecision + ' pengajuan pengeluaran perlu keputusan Anda.', link: 'keuangan' });
    }
    if (Perm.has(ctx.perms, 'keuangan', ['K']) && !isKetua) {
      var waitVerify = exp.filter(function (e) { return e.status_pengajuan === 'Diajukan'; }).length;
      if (waitVerify) list.push({ id: 'exp-ver-' + waitVerify + '-' + today, level: 'warn', judul: 'Perlu verifikasi', isi: waitVerify + ' pengajuan pengeluaran menunggu verifikasi.', link: 'keuangan' });
    }
    if (Perm.has(ctx.perms, 'keuangan', ['K'])) {
      var toPay = exp.filter(function (e) { return e.status_pengajuan === 'Disetujui' && e.status_pembayaran === 'Belum dibayar'; }).length;
      if (toPay) list.push({ id: 'exp-pay-' + toPay + '-' + today, level: 'info', judul: 'Siap dibayar', isi: toPay + ' pengeluaran disetujui belum dibayar.', link: 'keuangan' });
    }
    exp.filter(function (e) { return Crud.isOwn(ctx, Crud.def('pengeluaran'), e) && ['Ditolak', 'Perlu revisi'].indexOf(e.status_pengajuan) !== -1; })
      .forEach(function (e) { list.push({ id: 'exp-own-' + e.id + '-' + e.status_pengajuan, level: 'warn', judul: 'Pengajuan ' + e.status_pengajuan.toLowerCase(), isi: e.penerima + ' Rp' + Number(e.nominal).toLocaleString('id-ID'), link: 'keuangan' }); });
    if (Perm.has(ctx.perms, 'publikasi', ['K'])) {
      var pend = Crud.activeRows({ sheet: 'Materials' }).filter(function (m) { return m.status_publikasi === 'Diajukan'; }).length +
        Crud.activeRows({ sheet: 'Media' }).filter(function (m) { return m.status_publikasi === 'Diajukan'; }).length;
      if (pend) list.push({ id: 'pub-' + pend + '-' + today, level: 'info', judul: 'Konten menunggu persetujuan', isi: pend + ' materi/dokumentasi diajukan untuk situs publik.', link: 'materi' });
    }
    var mine = Finance.myDues(ctx);
    if (mine && mine.status !== 'Lunas' && mine.jatuh_tempo && Util.ymdDiff(today, mine.jatuh_tempo) <= 3) {
      list.push({ id: 'iuran-' + mine.jatuh_tempo + '-' + mine.sisa, level: Util.ymdDiff(today, mine.jatuh_tempo) < 0 ? 'err' : 'warn', judul: 'Iuran', isi: 'Sisa iuran Anda Rp' + Number(mine.sisa).toLocaleString('id-ID') + ', jatuh tempo ' + mine.jatuh_tempo + '.', link: 'beranda' });
    }
    return list;
  },

  notifications: function (ctx) {
    var items = Dashboard.notificationsFor(ctx);
    return { items: items, count: items.length, generatedAt: Util.nowIso() };
  }
};
