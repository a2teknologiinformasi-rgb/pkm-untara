/**
 * 29_Template.js — v1.4: data lampiran formal (struktur) dan isian awal (tugas, agenda) yang dibuat sekali klik.
 *
 * Prinsip:
 *  - Isian awal hanya memuat pekerjaan umum persiapan kegiatan dan angka yang sudah ada di RAB/proposal.
 *    TIDAK ada nama orang: kolom PIC dikosongkan agar Ketua/Koordinator yang menetapkan.
 *  - Aman dijalankan berulang: judul yang sudah ada dilewati (tidak ada data ganda).
 *  - Jadwal hanya usulan dan bisa diubah; tenggat dihitung dari tanggal kegiatan dan tidak pernah lebih awal dari hari ini.
 */

var TEMPLATE_TASKS = [
  // [pola nama divisi, judul, deskripsi, H-minus, prioritas]
  ['ketua', 'Menetapkan PIC setiap tugas dan memastikan semua divisi punya penanggung jawab', 'Buka menu Tugas, buka tiap tugas, pilih PIC. Tugas tanpa PIC tidak akan diingatkan ke siapa pun.', 17, 'Tinggi'],
  ['ketua', 'Menyetujui pengeluaran yang diajukan (menu Keuangan > Pengeluaran)', 'Pengeluaran baru berkurang dari saldo resmi setelah disetujui Ketua dan dibayar Bendahara.', 7, 'Tinggi'],
  ['ketua', 'Memimpin rapat koordinasi final dan memutuskan kesiapan kegiatan (layak jalan)', 'Gunakan kartu kesiapan di Beranda sebagai bahan rapat.', 3, 'Tinggi'],
  ['sekretariat', 'Menyusun undangan dan notulen rapat panitia', 'Notulen ditulis di menu Agenda. Baris berawalan "TL:" bisa dijadikan tugas tindak lanjut.', 14, 'Sedang'],
  ['sekretariat', 'Melengkapi data seluruh panitia (nama, NIM, jabatan, divisi) di menu Pengguna', 'Data ini dipakai pada lampiran struktur, sertifikat panitia, dan laporan akhir.', 10, 'Tinggi'],
  ['sekretariat', 'Menyiapkan daftar hadir panitia untuk hari pelaksanaan', 'Absensi panitia bisa dicatat di menu Agenda pada agenda Pelaksanaan.', 2, 'Sedang'],
  ['sekretariat', 'Menyusun draf laporan akhir kegiatan', 'Gunakan menu Laporan & arsip. Angka diambil otomatis dari sistem.', -5, 'Sedang'],
  ['bendahara', 'Menagih dan mencatat iuran panitia (29 orang x Rp50.000)', 'Catat setiap pembayaran di menu Keuangan > Iuran. Target swadaya Rp1.450.000 sesuai proposal.', 14, 'Tinggi'],
  ['bendahara', 'Mencatat setiap belanja sesuai RAB beserta bukti (nota/foto)', 'Ajukan pengeluaran di menu Keuangan, lampirkan bukti, lalu tunggu persetujuan Ketua.', 5, 'Tinggi'],
  ['bendahara', 'Menyusun laporan keuangan akhir dan mencocokkan saldo', 'Pakai menu Keuangan > Rekonsiliasi lalu cetak lampiran keuangan.', -5, 'Sedang'],
  ['acara', 'Mematangkan rundown dan naskah MC', 'Isi naskah/catatan MC di menu Rundown. Urutan dan durasi dicek otomatis.', 7, 'Tinggi'],
  ['acara', 'Menyiapkan meja registrasi dan uji coba registrasi peserta', 'Pastikan petugas registrasi bisa membuka menu Registrasi dan nomor peserta tercetak/terlihat.', 2, 'Tinggi'],
  ['acara', 'Gladi bersih seluruh rangkaian acara (termasuk game dan proyektor)', 'Jalankan Mode proyektor, uji PIN game dari beberapa HP.', 2, 'Tinggi'],
  ['materi', 'Memfinalkan tiga materi dan slide presentasi', 'Tinjau tiap materi di menu Materi & kuis, lalu ubah statusnya ke Publik bila sudah siap.', 10, 'Tinggi'],
  ['materi', 'Meninjau bank soal (pre-test, post-test, game) dan kunci jawabannya', 'Pastikan setiap soal punya kunci dan pembahasan yang benar.', 8, 'Tinggi'],
  ['materi', 'Latihan penyampaian materi oleh tiga pemateri', 'Latihan bersama dengan layar proyektor agar durasi sesuai rundown.', 5, 'Sedang'],
  ['materi', 'Uji coba game dari minimal 10 HP sebelum hari pelaksanaan', 'Hapus game uji coba setelah selesai agar tidak tercampur dengan data kegiatan.', 3, 'Tinggi'],
  ['perizinan', 'Mengirim surat izin/permohonan pelaksanaan ke pihak sekolah mitra', 'Catat nomor surat dan status di menu Surat & perizinan.', 17, 'Tinggi'],
  ['perizinan', 'Mengonfirmasi jumlah siswa, ruang, dan jadwal dengan sekolah', 'Hasil konfirmasi dicatat di menu Kontak mitra.', 10, 'Tinggi'],
  ['perizinan', 'Mengonfirmasi kehadiran dosen pengampu dan tamu undangan', 'Jumlah tamu menentukan jumlah snack panitia/guru/tamu.', 7, 'Sedang'],
  ['operasional', 'Membeli perlengkapan sesuai RAB (pulpen, lakban) dan mencatatnya di menu Perlengkapan', 'Ubah status perlengkapan menjadi "Sudah dicek" setelah barang diterima.', 7, 'Sedang'],
  ['operasional', 'Memesan spanduk kegiatan', 'Cek teks spanduk (judul kegiatan) sebelum cetak.', 10, 'Tinggi'],
  ['operasional', 'Menyiapkan hadiah pemenang game (10 hadiah)', 'Sesuai RAB: 10 hadiah.', 5, 'Sedang'],
  ['operasional', 'Menyiapkan plakat/kenang-kenangan untuk sekolah', 'Bentuk ditentukan Ketua; anggaran sesuai RAB.', 7, 'Sedang'],
  ['operasional', 'Menata aula dan mengecek proyektor, layar, suara, dan stop kontak', 'Dilakukan satu hari sebelum acara atau pagi hari pelaksanaan.', 1, 'Tinggi'],
  ['dokumentasi', 'Menyiapkan poster/pengumuman kegiatan', 'Gunakan judul resmi kegiatan. Bahan publikasi diunggah di menu Dokumentasi.', 12, 'Sedang'],
  ['dokumentasi', 'Mendokumentasikan kegiatan (foto dan video) pada hari pelaksanaan', 'Pembagian posisi fotografer/videografer ditetapkan koordinator divisi.', 0, 'Tinggi'],
  ['dokumentasi', 'Mengunggah dan memilah dokumentasi ke menu Dokumentasi', 'Dokumentasi yang dipublikasikan perlu persetujuan Ketua atau Editor Publikasi.', -2, 'Sedang'],
  ['konsumsi', 'Memesan snack: 100 untuk peserta dan 50 untuk panitia, guru, dan tamu', 'Sesuai RAB masing-masing Rp5.000. Catat penyedia di menu Konsumsi.', 7, 'Tinggi'],
  ['konsumsi', 'Menyiapkan alur pembagian snack di hari pelaksanaan', 'Pembagian dicatat lewat menu Konsumsi agar tidak ganda.', 1, 'Sedang']
];

/** [jenis, judul, deskripsi, H-minus, jam mulai, jam selesai, lokasi] — usulan jadwal, bisa diubah panitia. */
var TEMPLATE_AGENDA = [
  ['Rapat', 'Rapat koordinasi persiapan panitia', 'Pembagian PIC tugas, cek RAB, dan jadwal. Notulen ditulis di sini.', 14, '19:30', '21:00', ''],
  ['Milestone', 'Batas pengumpulan iuran panitia', 'Target 29 orang x Rp50.000.', 10, '12:00', '12:30', ''],
  ['Persiapan', 'Batas pemesanan spanduk, snack, dan hadiah', 'Pastikan semua pesanan sudah dikonfirmasi vendor.', 7, '12:00', '12:30', ''],
  ['Rapat', 'Rapat koordinasi final dan keputusan layak jalan', 'Tinjau kartu kesiapan di Beranda.', 3, '19:30', '21:00', ''],
  ['Persiapan', 'Gladi bersih (rundown, materi, game, proyektor)', 'Uji PIN game dari beberapa HP dan Mode proyektor.', 2, '15:00', '17:00', ''],
  ['Persiapan', 'Penataan aula dan pengecekan perlengkapan', 'Cek proyektor, suara, kursi, meja registrasi.', 1, '14:00', '17:00', 'Aula SMKS Gyokai Kompeten Indonesia'],
  ['Pelaksanaan', 'Hari pelaksanaan kegiatan', 'Ikuti menu Rundown. Registrasi, materi, game, dan evaluasi berjalan di hari ini.', 0, '07:00', '15:20', 'Aula SMKS Gyokai Kompeten Indonesia'],
  ['Evaluasi', 'Rapat evaluasi internal panitia', 'Isi Evaluasi Internal Panitia sebelum rapat.', -3, '19:30', '21:00', ''],
  ['Milestone', 'Penyerahan laporan akhir dan dokumentasi', 'Cetak lampiran dari menu Laporan & arsip.', -7, '12:00', '12:30', '']
];

var Template = {
  addDays: function (ymd, n) {
    var d = new Date(ymd + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().substring(0, 10);
  },

  todayWib: function () {
    return new Date(Date.now() + 7 * 3600000).toISOString().substring(0, 10);
  },

  eventDate: function () {
    var ymd = String(Settings.map().tanggal_kegiatan || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) throw new AppError('BAD_REQUEST', 'Isi dulu tanggal kegiatan di Pengaturan, karena tenggat dihitung dari tanggal itu.');
    return ymd;
  },

  divisionFor: function (divisions, key) {
    var rx = { ketua: /ketua/i, sekretariat: /sekretar/i, bendahara: /bendahara|keuangan/i, acara: /acara/i, materi: /materi|edukasi/i,
      perizinan: /izin|humas/i, operasional: /operasional|perlengkapan/i, dokumentasi: /dokumentasi|publikasi/i, konsumsi: /konsumsi|logistik/i }[key];
    var m = divisions.filter(function (d) { return rx && rx.test(d.nama); })[0];
    return m ? m.id : '';
  },

  /** Tugas dan agenda yang sudah/belum terisi, untuk tombol "Isi otomatis" di layar. */
  status: function () {
    var taskTitles = {};
    Db.all('Tasks').forEach(function (t) { taskTitles[t.judul] = true; });
    var agTitles = {};
    Db.all('Agenda').forEach(function (a) { agTitles[a.judul] = true; });
    var belumT = TEMPLATE_TASKS.filter(function (t) { return !taskTitles[t[1]]; }).length;
    var belumA = TEMPLATE_AGENDA.filter(function (a) { return !agTitles[a[1]]; }).length;
    var inv = Db.all('Inventory').filter(function (i) { return !taskTitles['Siapkan: ' + i.nama]; }).length;
    var kons = Db.all('ConsumptionItems').filter(function (i) { return !taskTitles['Siapkan konsumsi: ' + i.nama]; }).length;
    return { tugasBelum: belumT, tugasTotal: TEMPLATE_TASKS.length, agendaBelum: belumA, agendaTotal: TEMPLATE_AGENDA.length,
      perlengkapanBelum: inv + kons };
  },

  seed: function (ctx, d) {
    var kind = String(d.kind || '');
    var out = { tugas: 0, agenda: 0, perlengkapan: 0 };
    var today = Template.todayWib();
    var tanggal = Template.eventDate();
    var divisions = Db.all('Divisions');
    var existingTasks = {};
    Db.all('Tasks').forEach(function (t) { existingTasks[t.judul] = true; });

    if (kind === 'tugas' || kind === 'semua') {
      Perm.require(ctx, 'tugas', ['K']);
      var rows = TEMPLATE_TASKS.filter(function (t) { return !existingTasks[t[1]]; }).map(function (t) {
        var due = Template.addDays(tanggal, -t[3]);
        if (due < today) due = today;
        return { division_id: Template.divisionFor(divisions, t[0]), judul: t[1], deskripsi: t[2], pic_member_id: '', anggota_ids: [],
          prioritas: t[4], mulai: '', tenggat: due, status: 'Belum dimulai', source_agenda_id: '', h_minus: Math.max(0, t[3]) };
      });
      Db.insertMany('Tasks', rows, ctx.user.id);
      rows.forEach(function (r) { existingTasks[r.judul] = true; });
      out.tugas = rows.length;
    }

    if (kind === 'perlengkapan' || kind === 'semua') {
      Perm.require(ctx, 'tugas', ['K']);
      var opDiv = Template.divisionFor(divisions, 'operasional');
      var konDiv = Template.divisionFor(divisions, 'konsumsi');
      var rowsP = [];
      Db.all('Inventory').forEach(function (i) {
        var judul = 'Siapkan: ' + i.nama;
        if (existingTasks[judul]) return;
        var due = Template.addDays(tanggal, -3);
        rowsP.push({ division_id: opDiv, judul: judul, deskripsi: 'Jumlah ' + (i.jumlah || 1) + '. Sumber: ' + (i.sumber || '-') + '. Setelah barang siap, ubah status di menu Perlengkapan menjadi "Sudah dicek".',
          pic_member_id: i.pic_member_id || '', anggota_ids: [], prioritas: 'Sedang', mulai: '', tenggat: due < today ? today : due, status: 'Belum dimulai', source_agenda_id: '', h_minus: 3 });
      });
      Db.all('ConsumptionItems').forEach(function (i) {
        var judul = 'Siapkan konsumsi: ' + i.nama;
        if (existingTasks[judul]) return;
        var due = Template.addDays(tanggal, -3);
        rowsP.push({ division_id: konDiv, judul: judul, deskripsi: 'Jumlah ' + (i.stok || '') + '. Catat penyedia dan pembagian di menu Konsumsi.',
          pic_member_id: '', anggota_ids: [], prioritas: 'Sedang', mulai: '', tenggat: due < today ? today : due, status: 'Belum dimulai', source_agenda_id: '', h_minus: 3 });
      });
      Db.insertMany('Tasks', rowsP, ctx.user.id);
      out.perlengkapan = rowsP.length;
    }

    if (kind === 'agenda' || kind === 'semua') {
      Perm.require(ctx, 'agenda', ['K']);
      var have = {};
      Db.all('Agenda').forEach(function (a) { have[a.judul] = true; });
      var rowsA = TEMPLATE_AGENDA.filter(function (a) { return !have[a[1]]; }).map(function (a) {
        var day = Template.addDays(tanggal, -a[3]);
        if (day < today) day = today;
        return { jenis: a[0], judul: a[1], deskripsi: a[2] + ' (Usulan jadwal dari sistem: ubah sesuai kesepakatan panitia.)',
          mulai: new Date(day + 'T' + a[4] + ':00+07:00').toISOString(), selesai: new Date(day + 'T' + a[5] + ':00+07:00').toISOString(),
          lokasi: a[6], notulen: '', notulis_member_id: '', publik: false };
      });
      Db.insertMany('Agenda', rowsA, ctx.user.id);
      out.agenda = rowsA.length;
    }

    if (!out.tugas && !out.agenda && !out.perlengkapan && ['tugas', 'agenda', 'perlengkapan', 'semua'].indexOf(kind) === -1) {
      throw new AppError('BAD_REQUEST', 'Jenis isian tidak dikenal.');
    }
    Audit.log(ctx, 'template_isian', '', '', 'Isian otomatis (' + kind + '): ' + out.tugas + ' tugas, ' + out.perlengkapan + ' tugas perlengkapan/konsumsi, ' + out.agenda + ' agenda');
    return out;
  },

  /**
   * Kewajiban iuran untuk semua panitia aktif yang belum punya, dalam SATU penulisan (dulu satu permintaan per anggota:
   * 29 anggota = lebih dari satu menit). Anggota yang sudah punya dilewati.
   */
  bulkDues: function (ctx, d) {
    Perm.require(ctx, 'keuangan', ['K']);
    var nominal = Math.round(Number(d.nominal));
    if (!isFinite(nominal) || nominal < 0) throw new AppError('BAD_REQUEST', 'Nominal iuran harus berupa angka 0 atau lebih.');
    var jt = String(d.jatuh_tempo || '');
    if (jt && !/^\d{4}-\d{2}-\d{2}$/.test(jt)) throw new AppError('BAD_REQUEST', 'Jatuh tempo harus berformat tanggal YYYY-MM-DD.');
    var have = {};
    Db.all('Dues').forEach(function (x) { have[x.member_id] = true; });
    var active = {};
    Db.all('Users').forEach(function (u) { if (u.status === 'aktif') active[u.member_id] = true; });
    var rows = Db.all('Members').filter(function (m) { return active[m.id] && !have[m.id]; })
      .map(function (m) { return { member_id: m.id, nominal_kewajiban: nominal, jatuh_tempo: jt, catatan: '' }; });
    Db.insertMany('Dues', rows, ctx.user.id);
    Audit.log(ctx, 'iuran_massal', 'Dues', '', rows.length + ' anggota, Rp' + nominal);
    return { dibuat: rows.length };
  },

  /** Identitas kegiatan dan penanda tangan untuk kop dan tanda tangan lampiran cetak (semua pengguna yang login). */
  info: function () {
    var set = Settings.map();
    var ttd = [[set.penanda_tangan_1_nama, set.penanda_tangan_1_jabatan], [set.penanda_tangan_2_nama, set.penanda_tangan_2_jabatan]]
      .filter(function (x) { return x[0]; }).map(function (x) { return { nama: x[0], jabatan: x[1] || '' }; });
    // Tim pelaksana untuk tanda tangan lampiran: hanya nama dan jabatan panitia aktif (tanpa NIM). Tidak ada nama karangan.
    var active = {};
    Db.all('Users').forEach(function (u) { if (u.status === 'aktif') active[u.member_id] = true; });
    var mem = Db.all('Members').filter(function (m) { return active[m.id]; });
    var byId = {};
    mem.forEach(function (m) { byId[m.id] = m; });
    function byJabatan(j) {
      var f = mem.filter(function (m) { return String(m.jabatan || '').trim().toLowerCase() === j; })[0];
      return f ? f.nama : '';
    }
    var tim = {
      ketua: byJabatan('ketua') || (ttd[0] ? ttd[0].nama : ''),
      sekretaris: byJabatan('sekretaris'), bendahara: byJabatan('bendahara'),
      divisi: Db.all('Divisions').sort(function (a, b) { return (a.urutan || 0) - (b.urutan || 0); }).map(function (d) {
        var k = byId[d.coordinator_member_id];
        if (!k) k = mem.filter(function (m) { return m.division_id === d.id && /koordinator/i.test(String(m.jabatan || '')); })[0];
        return { nama: d.nama, koordinator: k ? k.nama : '' };
      })
    };
    return {
      kegiatan: { judul: set.judul_kegiatan || '', tema: set.tema_kegiatan || '', tanggal: set.tanggal_kegiatan || '', mitra: set.mitra || '', lokasi_mitra: set.lokasi_mitra || '',
        perguruan_tinggi: set.perguruan_tinggi || '', program_studi: set.program_studi || '', kelas: set.kelas || '', mata_kuliah: set.mata_kuliah || '',
        dosen_pengampu: set.dosen_pengampu || '', penyelenggara: set.penyelenggara || '' },
      ttd: ttd, tim: tim
    };
  },

  /**
   * Data lampiran formal susunan panitia: nama, NIM, jabatan, divisi. Hanya panitia aktif dan hanya dari data akun
   * yang sudah diisi di menu Pengguna (tidak ada nama atau NIM karangan).
   */
  struktur: function () {
    var divs = Db.all('Divisions').sort(function (a, b) { return (a.urutan || 0) - (b.urutan || 0); });
    var divName = {}, divUrut = {}, koorOf = {};
    divs.forEach(function (d, i) { divName[d.id] = d.nama; divUrut[d.id] = i + 1; if (d.coordinator_member_id) koorOf[d.coordinator_member_id] = d.id; });
    var active = {};
    Db.all('Users').forEach(function (u) { if (u.status === 'aktif') active[u.member_id] = true; });
    var rank = { 'ketua': 1, 'wakil ketua': 2, 'sekretaris': 3, 'bendahara': 4, 'koordinator divisi': 5, 'koordinator': 5 };
    var anggota = Db.all('Members').filter(function (m) { return active[m.id]; }).map(function (m) {
      var j = String(m.jabatan || '').trim();
      return { id: m.id, nama: m.nama, nim: m.nim || '', jabatan: j || 'Anggota', division_id: m.division_id || '', divisi: divName[m.division_id] || '',
        urut: rank[j.toLowerCase()] || (koorOf[m.id] ? 5 : 9), div_urut: divUrut[m.division_id] || 99, koor: !!koorOf[m.id] || /koordinator/i.test(j) };
    });
    var set = Settings.map();
    return {
      kegiatan: { judul: set.judul_kegiatan || '', tema: set.tema_kegiatan || '', tanggal: set.tanggal_kegiatan || '', mitra: set.mitra || '', lokasi_mitra: set.lokasi_mitra || '',
        perguruan_tinggi: set.perguruan_tinggi || '', program_studi: set.program_studi || '', kelas: set.kelas || '', mata_kuliah: set.mata_kuliah || '',
        dosen_pengampu: set.dosen_pengampu || '', penyelenggara: set.penyelenggara || '' },
      divisi: divs.map(function (d) { return { id: d.id, nama: d.nama, koordinator_member_id: d.coordinator_member_id || '' }; }),
      anggota: anggota
    };
  }
};

(function registerTemplateActions() {
  var A = {
    'template.status':  { perm: ['tugas', ['K', 'D', 'L', 'S', 'A']], fn: function () { return Template.status(); } },
    'template.seed':    { write: true, fn: function (c, d) { return Template.seed(c, d); } },
    'finance.bulkDues': { write: true, fn: function (c, d) { return Template.bulkDues(c, d); } },
    'lampiran.info':    { fn: function () { return Template.info(); } },
    'struktur.formal':  { perm: ['struktur', ['K', 'D', 'L', 'S', 'A']], fn: function () { return Template.struktur(); } }
  };
  Object.keys(A).forEach(function (k) { ACTIONS[k] = A[k]; });
})();
