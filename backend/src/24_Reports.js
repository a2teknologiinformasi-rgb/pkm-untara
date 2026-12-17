/**
 * 24_Reports.js — Laporan dari database + ekspor PDF/DOCX/XLSX lewat Google Docs/Sheets.
 * Semua angka dari database. Bagian tanpa data ditulis "Data belum tersedia" (tidak ada angka karangan).
 */

var REPORT_TYPES = {
  kepanitiaan: { label: 'Laporan kepanitiaan', perm: ['struktur', ['K', 'L', 'D']] },
  peserta: { label: 'Laporan peserta', perm: ['peserta', ['K', 'L']] },
  konsumsi: { label: 'Laporan konsumsi', perm: ['konsumsi', ['K', 'L', 'D']] },
  keuangan: { label: 'Laporan keuangan', perm: ['keuangan', ['K', 'L']] },
  perlengkapan: { label: 'Laporan perlengkapan', perm: ['operasional', ['K', 'L', 'D']] },
  rundown: { label: 'Rundown acara', perm: ['rundown', ['K', 'L', 'D']] },
  evaluasi: { label: 'Laporan evaluasi', perm: ['evaluasi', ['K', 'L']] },
  akhir: { label: 'Laporan kegiatan akhir', perm: ['laporan', ['K', 'L']] }
};

var NO_DATA = 'Data belum tersedia.';

function rp(n) { return 'Rp' + Number(n || 0).toLocaleString('id-ID'); }
function wib(iso) {
  if (!iso) return '';
  var d = new Date(new Date(iso).getTime() + 7 * 3600000).toISOString();
  return d.substring(0, 10) + ' ' + d.substring(11, 16);
}
function section(heading, paragraphs, table) {
  var empty = table && !table.rows.length;
  return { heading: heading, paragraphs: (paragraphs || []).concat(empty ? [NO_DATA] : []), table: empty ? null : table };
}

var Reports = {
  allowed: function (ctx, jenis) {
    var t = REPORT_TYPES[jenis];
    if (!t) throw new AppError('BAD_REQUEST', 'Jenis laporan tidak dikenal.');
    if (!Perm.isAdmin(ctx) && !Perm.has(ctx.perms, t.perm[0], t.perm[1])) throw new AppError('FORBIDDEN', 'Anda tidak memiliki akses ke laporan ini.');
    return t;
  },

  types: function (ctx) {
    return Object.keys(REPORT_TYPES).filter(function (k) {
      var t = REPORT_TYPES[k];
      return Perm.isAdmin(ctx) || Perm.has(ctx.perms, t.perm[0], t.perm[1]);
    }).map(function (k) { return { jenis: k, label: REPORT_TYPES[k].label }; });
  },

  sKepanitiaan: function () {
    var refs = Crud.refs();
    var names = {};
    refs.members.forEach(function (m) { names[m.id] = m.nama; });
    var nimMap = {};
    Db.all('Members').forEach(function (m) { nimMap[m.id] = m.nim; });
    var tasks = Crud.activeRows({ sheet: 'Tasks' }).filter(function (t) { return t.status !== 'Dibatalkan'; });
    var today = Util.todayWib();
    var att = Tasks.attendanceRecap();
    return [
      section('Struktur kepanitiaan', [], { headers: ['Divisi', 'Koordinator', 'Jumlah anggota'], rows: refs.divisions.map(function (d) {
        return [d.nama, names[d.coordinator_member_id] || '-', String(refs.members.filter(function (m) { return m.division_id === d.id; }).length)];
      }) }),
      section('Daftar anggota panitia', [refs.members.length + ' anggota aktif.'], { headers: ['No', 'Nama', 'NIM', 'Divisi', 'Jabatan'], rows: refs.members.map(function (m, i) {
        return [String(i + 1), m.nama, nimMap[m.id] || '-', m.divisi || '-', m.jabatan || '-'];
      }) }),
      section('Tugas per divisi', [], { headers: ['Divisi', 'Total', 'Selesai', 'Terlambat'], rows: refs.divisions.map(function (d) {
        var mine = tasks.filter(function (t) { return t.division_id === d.id; });
        return [d.nama, String(mine.length), String(mine.filter(function (t) { return t.status === 'Selesai'; }).length),
          String(mine.filter(function (t) { return t.tenggat && t.tenggat < today && t.status !== 'Selesai'; }).length)];
      }).filter(function (r) { return r[1] !== '0'; }) }),
      section('Rekap absensi panitia', [att.agendaCount + ' agenda tercatat.'], { headers: ['Nama', 'Divisi', 'Hadir', 'Izin', 'Sakit', 'Tidak hadir'], rows: att.perMember.filter(function (m) { return m.tercatat; }).map(function (m) {
        return [m.nama, m.divisi || '-', String(m.hadir), String(m.izin), String(m.sakit), String(m.tidak_hadir)];
      }) })
    ];
  },

  sPeserta: function () {
    var st = Participants.stats();
    var rows = Participants.list().slice().reverse();
    return [
      section('Ringkasan kehadiran peserta', [st.hadir ? 'Peserta hadir: ' + st.hadir + ' orang.' + (st.kemungkinanGanda ? ' Ditandai kemungkinan ganda: ' + st.kemungkinanGanda + '.' : '') : NO_DATA], null),
      section('Rekap per kelas', [], { headers: ['Kelas', 'Jumlah'], rows: st.perKelas.map(function (x) { return [x.nama, String(x.jumlah)]; }) }),
      section('Rekap per jurusan', [], { headers: ['Jurusan', 'Jumlah'], rows: st.perJurusan.map(function (x) { return [x.nama, String(x.jumlah)]; }) }),
      section('Daftar peserta', [], { headers: ['No. peserta', 'Nama', 'Kelas', 'Jurusan', 'Waktu registrasi (WIB)'], rows: rows.map(function (p) {
        return [p.nomor_peserta, p.nama, p.kelas, p.jurusan, wib(p.registered_at)];
      }) })
    ];
  },

  sKonsumsi: function () {
    var o = Consumption.overview();
    return [
      section('Distribusi konsumsi', ['Peserta hadir: ' + o.hadir + '. Panitia aktif: ' + o.panitia + '.'], { headers: ['Item', 'Untuk', 'Stok', 'Dibagikan peserta', 'Dibagikan panitia', 'Belum dibagikan', 'Sisa stok', 'Harga satuan', 'Total biaya'],
        rows: o.items.map(function (i) { return [i.nama, i.sasaran, String(i.stok), String(i.dibagikanPeserta), String(i.dibagikanPanitia), String(i.belumDibagikan), String(i.sisaStok), rp(i.harga), rp(i.harga * i.stok)]; }) })
    ];
  },

  sKeuangan: function (ctx) {
    var f = Finance.summary(ctx);
    var members = {};
    Db.all('Members').forEach(function (m) { members[m.id] = m.nama; });
    var budgets = {};
    Crud.activeRows({ sheet: 'Budget' }).forEach(function (b) { budgets[b.id] = b.kategori; });
    var dues = Finance.decorateDues(Crud.activeRows({ sheet: 'Dues' }));
    var paid = Crud.activeRows({ sheet: 'Expenses' }).filter(function (e) { return e.status_pembayaran === 'Dibayar'; });
    return [
      section('Ringkasan keuangan', [
        'Pemasukan: ' + rp(f.pemasukan.total) + ' (iuran ' + rp(f.pemasukan.iuran) + ', lainnya ' + rp(f.pemasukan.lain) + ').',
        'Pengeluaran dibayar: ' + rp(f.pengeluaranDibayar) + '. Saldo resmi: ' + rp(f.saldoResmi) + '.',
        'Komitmen (disetujui belum dibayar): ' + rp(f.komitmen) + '. Tunggakan iuran: ' + rp(f.iuran.tunggakan) + '.'
      ], { headers: ['Akun kas', 'Saldo menurut sistem'], rows: f.akunKas.map(function (a) { return [a.akun, rp(a.saldo)]; }) }),
      section('Iuran anggota', [f.iuran.lunas + ' lunas, ' + f.iuran.sebagian + ' sebagian, ' + f.iuran.belum + ' belum bayar.'], { headers: ['Nama', 'Kewajiban', 'Dibayar', 'Sisa', 'Status'],
        rows: dues.map(function (d) { return [d._nama, rp(d.nominal_kewajiban), rp(d._dibayar), rp(d._sisa), d._status]; }) }),
      section('Pemasukan lain', [], { headers: ['Tanggal', 'Sumber', 'Nominal', 'Keterangan'], rows: Crud.activeRows({ sheet: 'Income' }).map(function (i) { return [i.tanggal, i.sumber, rp(i.nominal), i.keterangan || '']; }) }),
      section('Pengeluaran dibayar', [], { headers: ['Tanggal', 'Kategori', 'Penerima', 'Deskripsi', 'Nominal', 'Jumlah bukti'],
        rows: paid.map(function (e) { return [e.tanggal, budgets[e.budget_id] || '-', e.penerima, e.deskripsi, rp(e.nominal), String((e.bukti_file_ids || []).length)]; }) }),
      section('Anggaran vs realisasi', [], { headers: ['Kategori', 'Rencana', 'Realisasi', 'Selisih'], rows: f.anggaran.perKategori.map(function (k) { return [k.kategori, rp(k.rencana), rp(k.realisasi), rp(k.selisih)]; }) })
    ];
  },

  sPerlengkapan: function () {
    var names = {};
    Crud.refs().members.forEach(function (m) { names[m.id] = m.nama; });
    return [section('Inventaris perlengkapan', [], { headers: ['Barang', 'Jumlah', 'Sumber', 'Pemilik', 'Kondisi', 'Status', 'PIC', 'Dikembalikan'],
      rows: Crud.activeRows({ sheet: 'Inventory' }).map(function (i) { return [i.nama, String(i.jumlah || 0), i.sumber, i.pemilik || '-', i.kondisi, i.status_cek, names[i.pic_member_id] || '-', i.dikembalikan_at || '-']; }) })];
  },

  sRundown: function () {
    var names = {};
    Crud.refs().members.forEach(function (m) { names[m.id] = m.nama; });
    var rows = Crud.def('rundown').decorate(Crud.activeRows({ sheet: 'Rundown' }).sort(Crud.def('rundown').sort));
    return [section('Rundown acara (rencana vs aktual)', [], { headers: ['Rencana', 'Aktual', 'Agenda', 'PIC', 'Lokasi', 'Status'],
      rows: rows.map(function (r) { return [r.mulai_rencana + '–' + r.selesai_rencana, r.mulai_aktual ? r.mulai_aktual + '–' + (r.selesai_aktual || '') : '-', r.agenda, names[r.pic_member_id] || '-', r.lokasi || '-', r.status]; }) })];
  },

  sEvaluasi: function (ctx) {
    var forms = Crud.activeRows({ sheet: 'EvaluationForms' });
    var out = [];
    forms.forEach(function (f) {
      var r = Evaluation.results(ctx, { form_id: f.id });
      if (!r.responden) { out.push(section(f.judul, [NO_DATA], null)); return; }
      out.push(section(f.judul, ['Responden: ' + r.responden + '. Rata-rata skala: ' + r.rataRataKeseluruhan + ' dari 5. Puas (skor 4–5): ' + r.persenPuasKeseluruhan + '%.'],
        { headers: ['Aspek', 'Rata-rata'], rows: r.perAspek.map(function (a) { return [a.aspek, String(a.rataRata)]; }) }));
      r.pertanyaan.filter(function (q) { return q.jawaban && q.jawaban.length; }).forEach(function (q) {
        out.push(section(q.teks + ' (' + q.jawaban.length + ' jawaban)', [], { headers: ['No', 'Jawaban'], rows: q.jawaban.map(function (j, i) { return [String(i + 1), j]; }) }));
      });
    });
    return out.length ? out : [section('Evaluasi', [NO_DATA], null)];
  },

  sIdentitas: function () {
    var s = Settings.map();
    var v = function (x) { return x || 'Belum ditetapkan'; };
    return [section('Identitas kegiatan', [], { headers: ['Butir', 'Keterangan'], rows: [
      ['Judul kegiatan', v(s.judul_kegiatan)], ['Tema', v(s.tema_kegiatan)], ['Tujuan', v(s.tujuan_kegiatan)], ['Tanggal', v(s.tanggal_kegiatan)],
      ['Mitra', v(s.mitra)], ['Lokasi', v(s.lokasi_mitra)], ['Perguruan tinggi', v(s.perguruan_tinggi)], ['Program studi', v(s.program_studi)],
      ['Kelas', v(s.kelas)], ['Mata kuliah', v(s.mata_kuliah)], ['Dosen pengampu', v(s.dosen_pengampu)]] })];
  },

  sTimeline: function () {
    return [section('Timeline dan agenda', [], { headers: ['Waktu (WIB)', 'Jenis', 'Agenda', 'Lokasi'], rows: Crud.activeRows({ sheet: 'Agenda' }).sort(Crud.def('agenda').sort)
      .map(function (a) { return [wib(a.mulai), a.jenis, a.judul, a.lokasi || '-']; }) })];
  },

  sDokumen: function () {
    return [section('Surat dan perizinan', [], { headers: ['Tanggal', 'Kategori', 'Nomor', 'Nama', 'Status'], rows: Crud.activeRows({ sheet: 'Documents' })
      .map(function (d) { return [d.tanggal || '-', d.kategori, d.nomor_surat || '-', d.nama, d.status]; }) })];
  },

  sDokumentasi: function () {
    var m = Crud.activeRows({ sheet: 'Media' });
    var per = {};
    m.forEach(function (x) { per[x.kategori] = (per[x.kategori] || 0) + 1; });
    return [section('Dokumentasi', [m.length ? m.length + ' berkas dokumentasi tercatat.' : NO_DATA], { headers: ['Kategori', 'Jumlah'], rows: Object.keys(per).map(function (k) { return [k, String(per[k])]; }) })];
  },

  build: function (ctx, jenis) {
    var t = Reports.allowed(ctx, jenis);
    var s = Settings.map();
    var sections;
    switch (jenis) {
      case 'kepanitiaan': sections = Reports.sKepanitiaan(); break;
      case 'peserta': sections = Reports.sPeserta(); break;
      case 'konsumsi': sections = Reports.sKonsumsi(); break;
      case 'keuangan': sections = Reports.sKeuangan(ctx); break;
      case 'perlengkapan': sections = Reports.sPerlengkapan(); break;
      case 'rundown': sections = Reports.sRundown(); break;
      case 'evaluasi': sections = Reports.sEvaluasi(ctx); break;
      case 'akhir':
        sections = [].concat(Reports.sIdentitas(), Reports.sKepanitiaan(), Reports.sTimeline(), Reports.sRundown(), Reports.sDokumen(),
          Reports.sPeserta().slice(0, 3), Reports.sKonsumsi(), Reports.sPerlengkapan(),
          Perm.isAdmin(ctx) || Perm.has(ctx.perms, 'keuangan', ['K', 'L']) ? Reports.sKeuangan(ctx) : [section('Laporan keuangan', ['Bagian ini hanya dapat disusun oleh Ketua/Bendahara.'], null)],
          Reports.sEvaluasi(ctx), Reports.sDokumentasi());
        break;
    }
    return {
      jenis: jenis, title: t.label, subtitle: (s.judul_kegiatan || 'Kegiatan PKM 3A2') + ' · ' + (s.perguruan_tinggi || ''),
      generatedAt: Util.nowIso(), generatedBy: ctx.member ? ctx.member.nama : '', sections: sections,
      catatan: 'Disusun otomatis dari database Sistem Manajemen PKM 3A2. Angka wajib diperiksa sebelum laporan diserahkan.'
    };
  },

  preview: function (ctx, data) { return Reports.build(ctx, data.jenis); },

  /** Ekspor ke Google Docs (PDF/DOCX) atau Google Sheets (XLSX). Berkas Google-nya disimpan di folder Laporan. */
  exportFile: function (ctx, data) {
    var fmt = String(data.format || 'pdf');
    if (['pdf', 'docx', 'xlsx'].indexOf(fmt) === -1) throw new AppError('BAD_REQUEST', 'Format tidak didukung.');
    var rep = Reports.build(ctx, data.jenis);
    var stamp = Util.nowIso().substring(0, 16).replace(/[-:T]/g, '');
    var name = rep.title + ' ' + stamp;
    var folder = Drive.folder('laporan');
    var googleId, blob, mime;
    if (fmt === 'xlsx') {
      var ss = SpreadsheetApp.create(name);
      var first = ss.getSheets()[0];
      var used = {};
      rep.sections.forEach(function (sec, i) {
        var title = String(i + 1) + ' ' + sec.heading.replace(/[\[\]\*\?\/\\:]/g, ' ').substring(0, 90);
        if (used[title]) title += ' ' + i;
        used[title] = true;
        var sh = ss.insertSheet(title);
        var rows = [[sec.heading]];
        sec.paragraphs.forEach(function (p) { rows.push([p]); });
        if (sec.table) { rows.push(['']); rows.push(sec.table.headers); sec.table.rows.forEach(function (r) { rows.push(r); }); }
        var width = rows.reduce(function (m, r) { return Math.max(m, r.length); }, 1);
        var matrix = rows.map(function (r) { var x = r.map(function (c) { return Util.sanitizeCell(String(c)); }); while (x.length < width) x.push(''); return x; });
        sh.getRange(1, 1, matrix.length, width).setValues(matrix);
        sh.getRange(1, 1).setFontWeight('bold');
        if (sec.table) sh.getRange(sec.paragraphs.length + 3, 1, 1, sec.table.headers.length).setFontWeight('bold');
      });
      ss.deleteSheet(first);
      SpreadsheetApp.flush();
      googleId = ss.getId();
      DriveApp.getFileById(googleId).moveTo(folder);
      blob = UrlFetchApp.fetch('https://docs.google.com/spreadsheets/d/' + googleId + '/export?format=xlsx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getBlob();
      mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    } else {
      var doc = DocumentApp.create(name);
      var body = doc.getBody();
      body.getParagraphs()[0].setText(rep.title).setHeading(DocumentApp.ParagraphHeading.TITLE);
      body.appendParagraph(rep.subtitle);
      body.appendParagraph('Dibuat ' + wib(rep.generatedAt) + ' WIB' + (rep.generatedBy ? ' oleh ' + rep.generatedBy : '') + '. ' + rep.catatan).editAsText().setItalic(true);
      rep.sections.forEach(function (sec) {
        body.appendParagraph(sec.heading).setHeading(DocumentApp.ParagraphHeading.HEADING2);
        sec.paragraphs.forEach(function (p) { body.appendParagraph(p); });
        if (sec.table) {
          var t = body.appendTable([sec.table.headers].concat(sec.table.rows));
          var hr = t.getRow(0);
          for (var c = 0; c < hr.getNumCells(); c++) hr.getCell(c).editAsText().setBold(true);
        }
      });
      doc.saveAndClose();
      googleId = doc.getId();
      DriveApp.getFileById(googleId).moveTo(folder);
      if (fmt === 'pdf') { blob = DriveApp.getFileById(googleId).getAs('application/pdf'); mime = 'application/pdf'; }
      else {
        blob = UrlFetchApp.fetch('https://docs.google.com/document/d/' + googleId + '/export?format=docx', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getBlob();
        mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      }
    }
    var prev = Crud.activeRows({ sheet: 'Reports' }).filter(function (r) { return r.jenis === rep.jenis; });
    var versi = prev.reduce(function (m, r) { return Math.max(m, r.versi || 0); }, 0) + 1;
    var row = Db.insert('Reports', { jenis: rep.jenis, versi: versi, status: 'Draf', drive_file_ids: [googleId], catatan: fmt.toUpperCase() }, ctx.user.id);
    Audit.log(ctx, 'laporan_dibuat', 'Reports', row.id, rep.title + ' v' + versi + ' (' + fmt + ')');
    return { name: name + '.' + fmt, mimeType: mime, base64: Utilities.base64Encode(blob.getBytes()), reportId: row.id, versi: versi };
  },

  list: function (ctx) {
    var names = {};
    Db.all('Users').forEach(function (u) { names[u.id] = u.member_id; });
    var members = {};
    Db.all('Members').forEach(function (m) { members[m.id] = m.nama; });
    var allowedTypes = Reports.types(ctx).map(function (t) { return t.jenis; });
    return Crud.activeRows({ sheet: 'Reports' }).filter(function (r) { return allowedTypes.indexOf(r.jenis) !== -1; })
      .sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })
      .map(function (r) { return { id: r.id, jenis: r.jenis, label: (REPORT_TYPES[r.jenis] || {}).label || r.jenis, versi: r.versi, status: r.status, format: r.catatan,
        dibuat: r.created_at, oleh: members[names[r.created_by]] || '', diperiksa_oleh: r.diperiksa_oleh, disetujui_oleh: r.disetujui_oleh, file_id: (r.drive_file_ids || [])[0] || '' }; });
  },

  /** Alur persetujuan laporan: Draf -> Diperiksa (Sekretariat) -> Disetujui (Ketua) -> Final (terkunci). */
  setStatus: function (ctx, data) {
    var r = Db.byId('Reports', data.id);
    if (!r) throw new AppError('NOT_FOUND', 'Laporan tidak ditemukan.');
    var next = String(data.status || '');
    var flow = { Draf: ['Diperiksa'], Diperiksa: ['Disetujui', 'Draf'], Disetujui: ['Final', 'Draf'], Final: [] };
    if ((flow[r.status] || []).indexOf(next) === -1) throw new AppError('CONFLICT', 'Status ' + r.status + ' tidak bisa diubah menjadi ' + next + '.');
    if (next === 'Diperiksa' && !Perm.isAdmin(ctx) && !Perm.has(ctx.perms, 'laporan', ['K'])) throw new AppError('FORBIDDEN', 'Pemeriksaan oleh Sekretariat/Admin.');
    if ((next === 'Disetujui' || next === 'Final') && !Perm.isAdmin(ctx)) throw new AppError('FORBIDDEN', 'Persetujuan laporan oleh Ketua/Admin.');
    var patch = { status: next };
    if (next === 'Diperiksa') patch.diperiksa_oleh = ctx.member ? ctx.member.nama : '';
    if (next === 'Disetujui') patch.disetujui_oleh = ctx.member ? ctx.member.nama : '';
    Db.update('Reports', r.id, patch, ctx.user.id);
    Audit.log(ctx, 'laporan_' + next.toLowerCase(), 'Reports', r.id, (REPORT_TYPES[r.jenis] || {}).label + ' v' + r.versi);
    return { status: next };
  }
};
