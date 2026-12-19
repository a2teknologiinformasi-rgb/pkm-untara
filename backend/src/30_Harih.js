/**
 * 30_Harih.js — v1.4.1: checklist hari-H per divisi dan pemeriksaan kesiapan (mode gladi H-1).
 *
 * Prinsip:
 *  - Checklist hanya memuat pekerjaan umum persiapan/pelaksanaan; tidak ada nama orang karangan.
 *  - Pemeriksaan kesiapan hanya MEMBACA data (tidak mengubah apa pun) dan hanya menghitung; tidak menampilkan rahasia.
 *  - Setiap pemeriksaan jujur: "perlu perhatian" bila data belum ada, bukan dianggap lolos.
 */

var CHECKLIST_FASE = ['H-1 (gladi)', 'Pagi hari-H', 'Saat acara', 'Setelah acara'];

var CHECKLIST_TEMPLATE = [
  // [fase, pola divisi, item]
  ['H-1 (gladi)', 'ketua', 'Rapat final: semua divisi melapor dan Ketua memutuskan kegiatan layak jalan'],
  ['H-1 (gladi)', 'ketua', 'Membuka menu Kesiapan dan menindaklanjuti semua butir merah'],
  ['H-1 (gladi)', 'acara', 'Gladi bersih urutan acara sesuai rundown dengan stopwatch'],
  ['H-1 (gladi)', 'acara', 'Menentukan operator layar, MC, dan pemegang pengeras suara'],
  ['H-1 (gladi)', 'materi', 'Menjalankan Mode proyektor dari laptop yang akan dipakai, termasuk kabel dan adaptor'],
  ['H-1 (gladi)', 'materi', 'Menjalankan game uji dengan beberapa HP lalu menghapus game dan peserta uji'],
  ['H-1 (gladi)', 'materi', 'Memastikan soal pre-test dan post-test siap dan kunci jawaban benar'],
  ['H-1 (gladi)', 'operasional', 'Memeriksa semua perlengkapan (spanduk, pulpen, lakban, plakat, hadiah) lengkap dan berstatus Siap'],
  ['H-1 (gladi)', 'konsumsi', 'Memastikan jumlah snack peserta dan snack panitia/guru/tamu sesuai pesanan'],
  ['H-1 (gladi)', 'bendahara', 'Mencocokkan kas, iuran, dan pengeluaran yang masih menunggu persetujuan'],
  ['H-1 (gladi)', 'dokumentasi', 'Mengisi daya kamera/HP dan menyiapkan penyimpanan foto'],
  ['H-1 (gladi)', 'sekretariat', 'Mencetak daftar hadir, rundown, dan berita acara dari menu Dokumen'],
  ['H-1 (gladi)', 'perizinan', 'Mengonfirmasi ulang kehadiran guru pendamping dan kesiapan aula ke sekolah'],
  ['Pagi hari-H', 'ketua', 'Briefing seluruh panitia dan pembagian posisi'],
  ['Pagi hari-H', 'acara', 'Memasang spanduk, menata kursi, dan menguji suara serta proyektor'],
  ['Pagi hari-H', 'acara', 'Menyiapkan meja registrasi dan membuka menu Registrasi di HP petugas'],
  ['Pagi hari-H', 'materi', 'Membuka Mode proyektor dan memastikan slide pertama tampil'],
  ['Pagi hari-H', 'konsumsi', 'Menata snack dan memastikan daftar penerima konsumsi siap'],
  ['Pagi hari-H', 'dokumentasi', 'Mengambil foto kondisi ruangan sebelum peserta datang'],
  ['Pagi hari-H', 'sekretariat', 'Mencatat kehadiran panitia (menu Agenda, agenda Pelaksanaan)'],
  ['Saat acara', 'acara', 'Menjalankan rundown dan mencatat waktu mulai/selesai aktual'],
  ['Saat acara', 'acara', 'Registrasi peserta (nama, kelas, jurusan) dan memastikan tidak ada nomor ganda'],
  ['Saat acara', 'materi', 'Membagikan pre-test, menyampaikan tiga materi, lalu post-test'],
  ['Saat acara', 'materi', 'Menjalankan game kuis dan mengumumkan juara'],
  ['Saat acara', 'konsumsi', 'Membagikan snack dan mencatat penerima'],
  ['Saat acara', 'dokumentasi', 'Memotret kegiatan, tanda tangan daftar hadir, dan penyerahan plakat'],
  ['Saat acara', 'sekretariat', 'Menyiapkan berita acara untuk ditandatangani pihak sekolah'],
  ['Setelah acara', 'acara', 'Membereskan ruangan dan memeriksa tidak ada barang tertinggal'],
  ['Setelah acara', 'operasional', 'Mengembalikan perlengkapan pinjaman dan memperbarui status perlengkapan'],
  ['Setelah acara', 'bendahara', 'Melunasi pengeluaran, mengunggah semua nota, dan mencatat saldo akhir'],
  ['Setelah acara', 'sekretariat', 'Membuka formulir evaluasi, menerbitkan sertifikat, dan mulai menyusun laporan akhir'],
  ['Setelah acara', 'dokumentasi', 'Memilih foto terbaik dan mengunggah dokumentasi (periksa izin publikasi)']
];

var Harih = {
  ensure: function () {
    Db.ensureSheet('Checklist');
  },

  list: function (ctx) {
    Harih.ensure();
    var divs = {};
    Db.all('Divisions').forEach(function (d) { divs[d.id] = d.nama; });
    var rows = Db.all('Checklist').map(function (r) {
      return { id: r.id, fase: r.fase, divisi: divs[r.division_id] || 'Umum', division_id: r.division_id || '', item: r.item, urutan: r.urutan || 0,
        selesai: r.selesai === true || r.selesai === 'true', oleh: r.selesai_oleh || '', waktu: r.selesai_at || '', catatan: r.catatan || '' };
    }).sort(function (a, b) { return (CHECKLIST_FASE.indexOf(a.fase) - CHECKLIST_FASE.indexOf(b.fase)) || (a.urutan - b.urutan); });
    return { fase: CHECKLIST_FASE, items: rows, bisaKelola: Harih.canManage(ctx), divisi: Object.keys(divs).map(function (id) { return { id: id, nama: divs[id] }; }) };
  },

  canManage: function (ctx) {
    return Perm.isSuper(ctx) || Perm.has(ctx.perms, 'tugas', ['K']) || Perm.has(ctx.perms, 'operasional', ['K']);
  },

  requireManage: function (ctx) {
    if (!Harih.canManage(ctx)) throw new AppError('FORBIDDEN', 'Hanya Ketua, Wakil, atau pengelola operasional yang boleh mengubah daftar checklist.');
  },

  seed: function (ctx) {
    Harih.requireManage(ctx);
    Harih.ensure();
    var divisions = Db.all('Divisions');
    var have = {};
    Db.all('Checklist').forEach(function (r) { have[r.fase + '|' + r.item] = true; });
    var n = 0;
    var rows = [];
    CHECKLIST_TEMPLATE.forEach(function (t, i) {
      if (have[t[0] + '|' + t[2]]) return;
      rows.push({ fase: t[0], division_id: Template.divisionFor(divisions, t[1]), item: t[2], urutan: i + 1, selesai: false, selesai_oleh: '', selesai_at: '', catatan: '' });
      n++;
    });
    Db.insertMany('Checklist', rows, ctx.user.id);
    Audit.log(ctx, 'checklist_isi', 'Checklist', '', n + ' butir ditambahkan');
    return { dibuat: n };
  },

  add: function (ctx, d) {
    Harih.requireManage(ctx);
    Harih.ensure();
    var item = Util.cleanText(d.item, 200);
    if (item.length < 3) throw new AppError('BAD_REQUEST', 'Tulis butir checklist (minimal 3 huruf).');
    var fase = CHECKLIST_FASE.indexOf(d.fase) === -1 ? CHECKLIST_FASE[0] : d.fase;
    var max = 0;
    Db.all('Checklist').forEach(function (r) { if ((r.urutan || 0) > max) max = r.urutan; });
    var row = Db.insert('Checklist', { fase: fase, division_id: String(d.division_id || ''), item: item, urutan: max + 1, selesai: false, selesai_oleh: '', selesai_at: '', catatan: '' }, ctx.user.id);
    return { id: row.id };
  },

  remove: function (ctx, d) {
    Harih.requireManage(ctx);
    Harih.ensure();
    var row = Db.byId('Checklist', String(d.id || ''));
    if (!row) throw new AppError('NOT_FOUND', 'Butir checklist tidak ditemukan.');
    Db.softDelete('Checklist', row.id, ctx.user.id);
    return { ok: true };
  },

  /** Setiap panitia boleh mencentang (semua orang di lapangan perlu bisa menandai), dan dicatat siapa dan kapan. */
  toggle: function (ctx, d) {
    Harih.ensure();
    var row = Db.byId('Checklist', String(d.id || ''));
    if (!row) throw new AppError('NOT_FOUND', 'Butir checklist tidak ditemukan.');
    var on = d.selesai === true || d.selesai === 'true';
    var patch = { selesai: on, selesai_oleh: on ? ((ctx.member && ctx.member.nama) || 'Panitia') : '', selesai_at: on ? Util.nowIso() : '' };
    if (typeof d.catatan === 'string') patch.catatan = Util.cleanText(d.catatan, 200);
    Db.update('Checklist', row.id, patch, ctx.user.id);
    return { ok: true, selesai: on, oleh: patch.selesai_oleh, waktu: patch.selesai_at };
  },

  /**
   * Pemeriksaan kesiapan. Tiap butir: status 'ok' | 'warn' | 'fail', dengan keterangan dan menu tujuan.
   * Hanya membaca dan menghitung.
   */
  readiness: function (ctx) {
    var out = [];
    var add = function (grup, label, status, detail, link) { out.push({ grup: grup, label: label, status: status, detail: detail, link: link || '' }); };
    var set = Settings.map();
    var today = Template.todayWib();
    var tgl = /^\d{4}-\d{2}-\d{2}$/.test(String(set.tanggal_kegiatan || '')) ? set.tanggal_kegiatan : '';
    var hMin = tgl ? Math.round((new Date(tgl + 'T00:00:00Z') - new Date(today + 'T00:00:00Z')) / 86400000) : null;

    // Identitas kegiatan
    ['judul_kegiatan', 'tanggal_kegiatan', 'mitra', 'dosen_pengampu', 'penyelenggara'].forEach(function (k) {
      var label = { judul_kegiatan: 'Judul kegiatan', tanggal_kegiatan: 'Tanggal kegiatan', mitra: 'Sekolah mitra', dosen_pengampu: 'Dosen pengampu', penyelenggara: 'Penyelenggara' }[k];
      add('Identitas kegiatan', label, set[k] ? 'ok' : 'fail', set[k] ? 'Terisi.' : 'Belum diisi. Dipakai di kop surat, sertifikat, dan laporan.', '#/pengaturan');
    });
    add('Identitas kegiatan', 'Penanda tangan', set.penanda_tangan_1_nama ? 'ok' : 'fail', set.penanda_tangan_1_nama ? 'Penanda tangan 1 terisi.' : 'Penanda tangan 1 kosong.', '#/pengaturan');

    // Panitia
    var members = Db.all('Members').filter(function (m) { return m.status !== 'nonaktif' && m.status !== 'Nonaktif'; });
    var noNim = members.filter(function (m) { return !m.nim; }).length;
    var noJab = members.filter(function (m) { return !m.jabatan; }).length;
    var noDiv = members.filter(function (m) { return !m.division_id; }).length;
    add('Panitia', 'Jumlah panitia aktif', members.length ? 'ok' : 'fail', members.length + ' orang.', '#/pengguna');
    add('Panitia', 'NIM lengkap', noNim ? 'warn' : 'ok', noNim ? noNim + ' orang belum memiliki NIM (dipakai di lampiran struktur).' : 'Semua terisi.', '#/pengguna');
    add('Panitia', 'Jabatan dan divisi', noJab || noDiv ? 'warn' : 'ok', noJab || noDiv ? noJab + ' tanpa jabatan, ' + noDiv + ' tanpa divisi.' : 'Semua terisi.', '#/pengguna');

    // Tugas
    var tugas = Db.all('Tasks').filter(function (t) { return t.status !== 'Dibatalkan'; });
    var tanpaPic = tugas.filter(function (t) { return !t.pic_member_id && !(t.anggota_ids && t.anggota_ids.length) && t.status !== 'Selesai'; }).length;
    var telat = tugas.filter(function (t) { return t.tenggat && t.tenggat < today && t.status !== 'Selesai'; }).length;
    var selesai = tugas.filter(function (t) { return t.status === 'Selesai'; }).length;
    add('Tugas', 'Daftar tugas', tugas.length ? 'ok' : 'warn', tugas.length ? selesai + ' dari ' + tugas.length + ' selesai.' : 'Belum ada tugas. Gunakan "Isi tugas otomatis".', '#/tugas');
    add('Tugas', 'Tugas tanpa penanggung jawab', tanpaPic ? 'warn' : 'ok', tanpaPic ? tanpaPic + ' tugas belum punya PIC.' : 'Semua punya PIC.', '#/tugas');
    add('Tugas', 'Tugas terlambat', telat ? (telat > 5 ? 'fail' : 'warn') : 'ok', telat ? telat + ' tugas lewat tenggat.' : 'Tidak ada.', '#/tugas');

    // Acara dan materi
    var rundown = Db.all('Rundown');
    var rdTanpaPj = rundown.filter(function (r) { return !r.pic_member_id; }).length;
    add('Acara', 'Rundown', rundown.length ? 'ok' : 'fail', rundown.length ? rundown.length + ' baris.' : 'Belum ada rundown.', '#/rundown');
    var materi = Db.all('Materials');
    add('Materi', 'Materi edukasi', materi.length >= 3 ? 'ok' : 'warn', materi.length + ' materi (rencana: 3).', '#/materi');
    var siapTayang = materi.filter(function (m) { return m.status_publikasi === 'Publik'; }).length;
    add('Materi', 'Status materi', materi.length && !siapTayang ? 'warn' : 'ok', materi.length ? siapTayang + ' dari ' + materi.length + ' berstatus Publik (hanya perlu bila ingin tampil di situs).' : '-', '#/materi');
    var soal = Db.all('Questions');
    var tanpaKunci = soal.filter(function (q) { return !q.kunci; }).length;
    add('Materi', 'Bank soal', soal.length >= 10 ? 'ok' : 'fail', soal.length + ' soal.' + (tanpaKunci ? ' ' + tanpaKunci + ' soal tanpa kunci.' : ''), '#/materi');
    if (tanpaKunci) out[out.length - 1].status = 'fail';
    var forms = Db.all('EvaluationForms');
    var buka = forms.filter(function (f) { return f.status === 'Dibuka'; }).length;
    add('Materi', 'Formulir evaluasi', forms.length ? 'ok' : 'warn', forms.length ? forms.length + ' formulir, ' + buka + ' dibuka.' : 'Belum ada formulir evaluasi.', '#/evaluasi');

    // Operasional
    var inv = Db.all('Inventory');
    var invBelum = inv.filter(function (i) { return i.status_cek !== 'Siap' && i.status_cek !== 'Dipinjam'; }).length;
    add('Operasional', 'Perlengkapan', inv.length ? (invBelum ? 'warn' : 'ok') : 'warn', inv.length ? (inv.length - invBelum) + ' dari ' + inv.length + ' berstatus Siap.' : 'Belum ada daftar perlengkapan.', '#/perlengkapan');
    var kons = Db.all('ConsumptionItems');
    add('Operasional', 'Konsumsi', kons.length ? 'ok' : 'warn', kons.length ? kons.length + ' item konsumsi.' : 'Belum ada item konsumsi.', '#/konsumsi');

    // Keuangan
    var exp = Db.all('Expenses');
    var menunggu = exp.filter(function (e) { return e.status_pengajuan === 'Diajukan' || e.status_pengajuan === 'Diverifikasi'; }).length;
    var belumBayar = exp.filter(function (e) { return e.status_pengajuan === 'Disetujui' && e.status_pembayaran !== 'Dibayar'; }).length;
    add('Keuangan', 'Pengeluaran menunggu keputusan', menunggu ? 'warn' : 'ok', menunggu ? menunggu + ' pengajuan menunggu verifikasi/persetujuan.' : 'Tidak ada.', '#/keuangan');
    add('Keuangan', 'Pengeluaran disetujui belum dibayar', belumBayar ? 'warn' : 'ok', belumBayar ? belumBayar + ' pengeluaran belum dibayar/diberi nota.' : 'Tidak ada.', '#/keuangan');
    var dues = Db.all('Dues');
    add('Keuangan', 'Iuran panitia', dues.length ? 'ok' : 'warn', dues.length ? dues.length + ' kewajiban iuran tercatat.' : 'Belum ada data iuran (gunakan "Isi untuk semua anggota").', '#/keuangan');

    // Data uji yang tidak boleh tercampur
    var uji = /uji coba|\buji\b|\btest\b/i;
    var gameUji = Db.all('GameSessions').filter(function (g) { return uji.test(g.judul || ''); }).length;
    var pesertaUji = Db.all('Participants').filter(function (p) { return p.status !== 'batal' && uji.test(p.nama || ''); }).length;
    add('Data uji', 'Game uji coba', gameUji ? 'fail' : 'ok', gameUji ? gameUji + ' game bertanda uji masih ada. Hapus sebelum hari-H.' : 'Tidak ada.', '#/game');
    add('Data uji', 'Peserta uji coba', pesertaUji ? 'fail' : 'ok', pesertaUji ? pesertaUji + ' peserta bertanda uji masih tercatat.' : 'Tidak ada.', '#/peserta');

    // Sistem
    var role = function (kode) { var r = Perm.roleByKode(kode); return r ? r.id : ''; };
    var penting = {};
    Db.all('RoleAssignments').forEach(function (a) { if (a.role_id === role('admin') || a.role_id === role('ketua') || a.role_id === role('wakil')) penting[a.member_id] = true; });
    var jumlahPenting = Object.keys(penting).length;
    add('Sistem', 'Akun cadangan', jumlahPenting >= 2 ? 'ok' : 'warn', jumlahPenting >= 2 ? jumlahPenting + ' akun berwenang (Admin/Ketua/Wakil).' : 'Hanya ' + jumlahPenting + ' akun berwenang. Siapkan satu cadangan bila akun utama bermasalah.', '#/pengguna');
    add('Sistem', 'Kecepatan masuk (hash sandi)', Crypto.iterations() > 5000 ? 'warn' : 'ok', Crypto.iterations() > 5000 ? 'Iterasi ' + Crypto.iterations() + ' membuat login lambat. Ubah Properti Skrip PBKDF2_ITER menjadi 1000.' : 'Iterasi ' + Crypto.iterations() + '.', '#/uji');
    var props = PropertiesService.getScriptProperties();
    var wa = !!(props.getProperty('MPWA_BASE_URL') && props.getProperty('MPWA_API_KEY'));
    add('Sistem', 'Pengiriman OTP WhatsApp', wa ? 'ok' : 'warn', wa ? 'Pengaturan MPWA terisi (belum menjamin pesan terkirim: uji di halaman Uji Sistem).' : 'Pengaturan MPWA belum diisi; lupa kata sandi lewat OTP belum bisa dipakai.', '#/uji');

    // Checklist
    var cl = [];
    try { Harih.ensure(); cl = Db.all('Checklist'); } catch (e) { cl = []; }
    var clDone = cl.filter(function (r) { return r.selesai === true || r.selesai === 'true'; }).length;
    add('Checklist', 'Checklist hari-H', cl.length ? (clDone === cl.length ? 'ok' : 'warn') : 'warn', cl.length ? clDone + ' dari ' + cl.length + ' butir selesai.' : 'Belum ada checklist. Tekan "Isi checklist standar".', '#/harih');
    if (rdTanpaPj && rundown.length) add('Acara', 'Penanggung jawab rundown', 'warn', rdTanpaPj + ' baris rundown tanpa penanggung jawab.', '#/rundown');

    var cnt = { ok: 0, warn: 0, fail: 0 };
    out.forEach(function (c) { cnt[c.status]++; });
    var verdict = cnt.fail ? 'belum' : (cnt.warn ? 'hampir' : 'siap');
    return { hMinus: hMin, tanggal: tgl, hitung: cnt, putusan: verdict, butir: out };
  }
};

(function registerHarihActions() {
  var A = {
    'checklist.list':   { fn: function (c) { return Harih.list(c); } },
    'checklist.toggle': { write: true, fn: function (c, d) { return Harih.toggle(c, d); } },
    'checklist.seed':   { write: true, fn: function (c) { return Harih.seed(c); } },
    'checklist.add':    { write: true, fn: function (c, d) { return Harih.add(c, d); } },
    'checklist.remove': { write: true, fn: function (c, d) { return Harih.remove(c, d); } },
    'readiness.check':  { fn: function (c) { return Harih.readiness(c); } }
  };
  Object.keys(A).forEach(function (k) { ACTIONS[k] = A[k]; });
})();
