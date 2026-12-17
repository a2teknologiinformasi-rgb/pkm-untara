/**
 * 22_Evaluation.js — Evaluasi, kuis latihan, dan konten situs publik.
 *
 * Pertanyaan evaluasi: [{id, tipe: skala|pilihan|singkat|panjang, teks, aspek, opsi[], wajib}]
 */

var EVAL_ASPEK = ['Kualitas kegiatan', 'Materi', 'Pemateri', 'Panitia', 'Fasilitas', 'Pemahaman', 'Kritik', 'Saran', 'Lainnya'];

/** Template pertanyaan standar (Dokumen Induk bagian 11). Bisa diubah Admin. */
var DEFAULT_EVAL_PESERTA = [
  { id: 'q1', tipe: 'skala', aspek: 'Kualitas kegiatan', teks: 'Secara keseluruhan, seberapa puas Anda dengan kegiatan ini?', wajib: true },
  { id: 'q2', tipe: 'skala', aspek: 'Materi', teks: 'Materi yang disampaikan bermanfaat bagi saya.', wajib: true },
  { id: 'q3', tipe: 'skala', aspek: 'Pemateri', teks: 'Penyampaian narasumber jelas dan mudah dipahami.', wajib: true },
  { id: 'q4', tipe: 'skala', aspek: 'Pemahaman', teks: 'Saya lebih memahami topik setelah mengikuti kegiatan.', wajib: true },
  { id: 'q5', tipe: 'skala', aspek: 'Panitia', teks: 'Panitia membantu dan tertib.', wajib: true },
  { id: 'q6', tipe: 'skala', aspek: 'Fasilitas', teks: 'Tempat, suara, dan perlengkapan memadai.', wajib: true },
  { id: 'q7', tipe: 'panjang', aspek: 'Kritik', teks: 'Kritik untuk kegiatan ini', wajib: false },
  { id: 'q8', tipe: 'panjang', aspek: 'Saran', teks: 'Saran untuk kegiatan berikutnya', wajib: false }
];
var DEFAULT_EVAL_PANITIA = [
  { id: 'p1', tipe: 'skala', aspek: 'Panitia', teks: 'Koordinasi antardivisi berjalan baik.', wajib: true },
  { id: 'p2', tipe: 'skala', aspek: 'Panitia', teks: 'Beban kerja saya sesuai dan jelas.', wajib: true },
  { id: 'p3', tipe: 'skala', aspek: 'Kualitas kegiatan', teks: 'Persiapan kegiatan cukup matang.', wajib: true },
  { id: 'p4', tipe: 'panjang', aspek: 'Kritik', teks: 'Kendala yang saya alami', wajib: false },
  { id: 'p5', tipe: 'panjang', aspek: 'Saran', teks: 'Usulan perbaikan untuk PKM berikutnya', wajib: false }
];

var Evaluation = {
  validateQuestions: function (q) {
    if (!Array.isArray(q) || !q.length || q.length > 40) throw new AppError('BAD_REQUEST', 'Formulir harus berisi 1–40 pertanyaan.');
    var ids = {};
    q.forEach(function (x, i) {
      if (!x || !x.id || ids[x.id]) throw new AppError('BAD_REQUEST', 'ID pertanyaan ke-' + (i + 1) + ' kosong atau ganda.');
      ids[x.id] = true;
      if (['skala', 'pilihan', 'singkat', 'panjang'].indexOf(x.tipe) === -1) throw new AppError('BAD_REQUEST', 'Tipe pertanyaan ke-' + (i + 1) + ' tidak valid.');
      if (!x.teks) throw new AppError('BAD_REQUEST', 'Teks pertanyaan ke-' + (i + 1) + ' kosong.');
      if (x.tipe === 'pilihan' && (!Array.isArray(x.opsi) || x.opsi.length < 2)) throw new AppError('BAD_REQUEST', 'Pertanyaan pilihan ke-' + (i + 1) + ' butuh minimal 2 opsi.');
    });
    return q;
  },

  seedForms: function () {
    if (Db.all('EvaluationForms').length) return 0;
    Db.insertMany('EvaluationForms', [
      { judul: 'Evaluasi Kegiatan PKM (Peserta)', target: 'Peserta', pertanyaan_json: DEFAULT_EVAL_PESERTA, anonim: true, status: 'Draf' },
      { judul: 'Evaluasi Internal Panitia', target: 'Panitia', pertanyaan_json: DEFAULT_EVAL_PANITIA, anonim: true, status: 'Draf' }
    ], 'setup');
    return 2;
  },

  isOpen: function (f) {
    if (!f || f.status !== 'Dibuka') return false;
    var now = Date.now();
    if (f.buka && new Date(f.buka).getTime() > now) return false;
    if (f.tutup && new Date(f.tutup).getTime() < now) return false;
    return true;
  },

  publicForm: function () {
    var f = Crud.activeRows({ sheet: 'EvaluationForms' }).filter(function (x) { return x.target === 'Peserta' && Evaluation.isOpen(x); })[0];
    if (!f) return { open: false };
    return { open: true, id: f.id, judul: f.judul, anonim: !!f.anonim, pertanyaan: f.pertanyaan_json || [] };
  },

  panitiaForm: function (ctx) {
    var f = Crud.activeRows({ sheet: 'EvaluationForms' }).filter(function (x) { return x.target === 'Panitia' && Evaluation.isOpen(x); })[0];
    if (!f) return { open: false };
    var dh = Util.sha256Hex('user:' + ctx.user.id);
    var done = Db.first('EvaluationResponses', function (r) { return r.form_id === f.id && r.device_hash === dh; });
    return { open: true, id: f.id, judul: f.judul, anonim: !!f.anonim, pertanyaan: f.pertanyaan_json || [], sudahMengisi: !!done };
  },

  cleanAnswers: function (f, jawaban) {
    var out = {};
    jawaban = jawaban || {};
    (f.pertanyaan_json || []).forEach(function (q) {
      var v = jawaban[q.id];
      var empty = v === undefined || v === null || v === '';
      if (empty) { if (q.wajib) throw new AppError('BAD_REQUEST', 'Mohon isi: ' + q.teks); return; }
      if (q.tipe === 'skala') {
        var n = parseInt(v, 10);
        if (!(n >= 1 && n <= 5)) throw new AppError('BAD_REQUEST', 'Nilai skala harus 1–5.');
        out[q.id] = n;
      } else if (q.tipe === 'pilihan') {
        if ((q.opsi || []).indexOf(String(v)) === -1) throw new AppError('BAD_REQUEST', 'Pilihan tidak valid: ' + q.teks);
        out[q.id] = String(v);
      } else {
        out[q.id] = Util.cleanText(v, q.tipe === 'panjang' ? 2000 : 200);
      }
    });
    return out;
  },

  store: function (f, jawaban, sumber, nama, deviceHash, actorId) {
    return Db.insert('EvaluationResponses', {
      form_id: f.id, jawaban_json: Evaluation.cleanAnswers(f, jawaban), sumber: sumber,
      nama_opsional: f.anonim ? Util.cleanText(nama, 80) : Util.requireText(nama, 'Nama', 80), device_hash: deviceHash
    }, actorId || 'publik');
  },

  /** Pengisian publik dari HP peserta: satu kali per perangkat per formulir. */
  submitPublic: function (data) {
    var f = Db.byId('EvaluationForms', data.form_id);
    if (!f || f.target !== 'Peserta' || !Evaluation.isOpen(f)) throw new AppError('BAD_REQUEST', 'Formulir evaluasi sedang tidak dibuka.');
    var dh = Util.sha256Hex('dev:' + String(data.device || ''));
    if (Db.first('EvaluationResponses', function (r) { return r.form_id === f.id && r.device_hash === dh; })) {
      throw new AppError('CONFLICT', 'Perangkat ini sudah mengisi evaluasi. Terima kasih!');
    }
    Evaluation.store(f, data.jawaban, 'online', data.nama, dh, 'publik');
    return { saved: true, message: 'Terima kasih, evaluasi Anda tersimpan.' };
  },

  /** Input oleh panitia: formulir kertas atau HP panitia mode kios (tanpa batas perangkat). */
  submitInternal: function (ctx, data) {
    var f = Db.byId('EvaluationForms', data.form_id);
    if (!f) throw new AppError('NOT_FOUND', 'Formulir tidak ditemukan.');
    var sumber = data.sumber === 'kios' ? 'kios' : 'kertas';
    Evaluation.store(f, data.jawaban, sumber, data.nama, Util.sha256Hex('int:' + Util.uuid()), ctx.user.id);
    return { saved: true };
  },

  submitPanitia: function (ctx, data) {
    var f = Db.byId('EvaluationForms', data.form_id);
    if (!f || f.target !== 'Panitia' || !Evaluation.isOpen(f)) throw new AppError('BAD_REQUEST', 'Evaluasi panitia sedang tidak dibuka.');
    var dh = Util.sha256Hex('user:' + ctx.user.id);
    if (Db.first('EvaluationResponses', function (r) { return r.form_id === f.id && r.device_hash === dh; })) {
      throw new AppError('CONFLICT', 'Anda sudah mengisi evaluasi panitia.');
    }
    Evaluation.store(f, data.jawaban, 'online', f.anonim ? '' : (ctx.member ? ctx.member.nama : ''), dh, f.anonim ? 'anonim' : ctx.user.id);
    return { saved: true };
  },

  results: function (ctx, data) {
    var f = Db.byId('EvaluationForms', data.form_id);
    if (!f) throw new AppError('NOT_FOUND', 'Formulir tidak ditemukan.');
    var resp = Db.where('EvaluationResponses', function (r) { return r.form_id === f.id; });
    var sumber = {};
    resp.forEach(function (r) { sumber[r.sumber] = (sumber[r.sumber] || 0) + 1; });
    var aspek = {};
    var questions = (f.pertanyaan_json || []).map(function (q) {
      var vals = resp.map(function (r) { return (r.jawaban_json || {})[q.id]; }).filter(function (v) { return v !== undefined && v !== null && v !== ''; });
      var out = { id: q.id, tipe: q.tipe, teks: q.teks, aspek: q.aspek || '', dijawab: vals.length };
      if (q.tipe === 'skala') {
        var dist = [0, 0, 0, 0, 0];
        vals.forEach(function (v) { dist[v - 1]++; });
        var sum = vals.reduce(function (s, v) { return s + v; }, 0);
        out.rataRata = vals.length ? Math.round(sum / vals.length * 100) / 100 : null;
        out.distribusi = dist;
        out.persenPuas = vals.length ? Math.round((dist[3] + dist[4]) * 100 / vals.length) : null;
        if (vals.length) { aspek[out.aspek] = aspek[out.aspek] || []; aspek[out.aspek].push(out.rataRata); }
      } else if (q.tipe === 'pilihan') {
        out.hitung = (q.opsi || []).map(function (o) { return { opsi: o, jumlah: vals.filter(function (v) { return v === o; }).length }; });
      } else {
        out.jawaban = vals.slice(0, 500);
      }
      return out;
    });
    var scale = questions.filter(function (q) { return q.tipe === 'skala' && q.rataRata !== null; });
    var all = [];
    resp.forEach(function (r) { (f.pertanyaan_json || []).forEach(function (q) { if (q.tipe === 'skala' && r.jawaban_json && r.jawaban_json[q.id]) all.push(r.jawaban_json[q.id]); }); });
    return {
      form: { id: f.id, judul: f.judul, target: f.target, status: f.status },
      responden: resp.length,
      sumber: sumber,
      rataRataKeseluruhan: all.length ? Math.round(all.reduce(function (s, v) { return s + v; }, 0) / all.length * 100) / 100 : null,
      persenPuasKeseluruhan: all.length ? Math.round(all.filter(function (v) { return v >= 4; }).length * 100 / all.length) : null,
      perAspek: Object.keys(aspek).map(function (k) {
        var arr = aspek[k];
        return { aspek: k, rataRata: Math.round(arr.reduce(function (s, v) { return s + v; }, 0) / arr.length * 100) / 100 };
      }),
      pertanyaan: questions,
      skalaDijawab: scale.length
    };
  }
};

var Quiz = {
  banks: function () {
    var m = {};
    Crud.activeRows({ sheet: 'Questions' }).filter(function (q) { return q.jenis === 'Latihan'; }).forEach(function (q) { m[q.bank] = (m[q.bank] || 0) + 1; });
    return Object.keys(m).sort().map(function (k) { return { bank: k, jumlah: m[k] }; });
  },

  /** Soal latihan untuk mode mandiri (kunci dikirim karena dinilai di perangkat; bukan ujian resmi). */
  practice: function (data) {
    var bank = Util.cleanText(data.bank, 80);
    return Crud.activeRows({ sheet: 'Questions' })
      .filter(function (q) { return q.jenis === 'Latihan' && (!bank || q.bank === bank); })
      .slice(0, 50)
      .map(function (q) { return { id: q.id, bank: q.bank, pertanyaan: q.pertanyaan, opsi: q.opsi_json || [], kunci: Number(q.kunci), pembahasan: q.pembahasan, poin: q.poin || 10, durasi: q.durasi || 30 }; });
  }
};

var PublicSite = {
  content: function () {
    var cache = CacheService.getScriptCache();
    var hit = cache.get('public_content');
    if (hit) return JSON.parse(hit);
    var members = Crud.refs().members;
    var divisions = Crud.refs().divisions.map(function (d) {
      var coord = members.filter(function (m) { return m.id === d.coordinator_member_id; })[0];
      return {
        nama: d.nama, koordinator: coord ? coord.nama : '',
        anggota: members.filter(function (m) { return m.division_id === d.id; }).map(function (m) { return { nama: m.nama, jabatan: m.jabatan }; })
      };
    }).filter(function (d) { return d.anggota.length || d.koordinator; });
    // Pengurus inti dari JABATAN kepanitiaan (bukan role sistem). Hanya nama + jabatan.
    var inti = [];
    ['Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara'].forEach(function (j) {
      members.filter(function (m) { return String(m.jabatan || '').trim().toLowerCase() === j.toLowerCase(); })
        .forEach(function (m) { inti.push({ nama: m.nama, jabatan: m.jabatan }); });
    });
    var data = {
      settings: Settings.getPublic(),
      inti: inti,
      struktur: divisions,
      agenda: Crud.activeRows({ sheet: 'Agenda' }).filter(function (a) { return a.publik; })
        .sort(function (a, b) { return a.mulai < b.mulai ? -1 : 1; })
        .map(function (a) { return { judul: a.judul, jenis: a.jenis, mulai: a.mulai, selesai: a.selesai, lokasi: a.lokasi, deskripsi: a.deskripsi }; }),
      rundown: Crud.activeRows({ sheet: 'Rundown' }).filter(function (r) { return r.publik && r.status !== 'Dibatalkan'; })
        .sort(function (a, b) { return minutesOf(a.mulai_rencana) - minutesOf(b.mulai_rencana); })
        .map(function (r) { return { mulai: r.mulai_rencana, selesai: r.selesai_rencana, agenda: r.agenda, lokasi: r.lokasi }; }),
      materi: Crud.activeRows({ sheet: 'Materials' }).filter(function (m) { return m.status_publikasi === 'Publik'; })
        .sort(function (a, b) { return (a.urutan || 0) - (b.urutan || 0); })
        .map(function (m) { return { judul: m.judul, kategori: m.kategori, tujuan: m.tujuan, isi: m.isi, youtube_url: m.youtube_url, file_id: m.public_file_id, referensi: m.referensi }; }),
      galeri: Crud.activeRows({ sheet: 'Media' }).filter(function (m) { return m.status_publikasi === 'Publik' && (m.public_file_id || m.youtube_url); })
        .map(function (m) { return { album: m.album, kategori: m.kategori, keterangan: m.keterangan, tanggal: m.tanggal, file_id: m.public_file_id, youtube_url: m.youtube_url }; }),
      laporan: Crud.activeRows({ sheet: 'Documents' }).filter(function (d) { return d.publik && d.public_file_id; })
        .map(function (d) { return { nama: d.nama, kategori: d.kategori, tanggal: d.tanggal, file_id: d.public_file_id }; }),
      kuis: Quiz.banks(),
      evaluasiDibuka: Evaluation.publicForm().open
    };
    cache.put('public_content', JSON.stringify(data), 60);
    return data;
  },

  invalidate: function () {
    CacheService.getScriptCache().remove('public_content');
    CacheService.getScriptCache().remove('public_settings');
  }
};
