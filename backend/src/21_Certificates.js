/**
 * 21_Certificates.js — Sertifikat elektronik.
 *
 * - Diterbitkan massal untuk peserta yang benar-benar hadir (kriteria bawaan: tercatat HADIR).
 * - Nomor unik berurutan (Counters, di bawah lock) sesuai format di Pengaturan.
 * - Kode verifikasi 8 karakter = HMAC(pepper, nomor): tidak perlu disimpan, tidak bisa ditebak,
 *   dan bisa dihitung ulang kapan saja untuk mencetak ulang PDF.
 * - PDF dibuat di browser (pdf-lib), sehingga tidak memakan kuota Apps Script.
 */

var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

var Certificates = {
  code: function (nomor) {
    return Crypto.hmacHex('sertifikat:' + nomor).substring(0, 8).toUpperCase();
  },

  formatNumber: function (urut, jenis) {
    var s = Settings.map();
    var fmt = s.format_nomor_sertifikat || '{urut}/SERT-{jenis}/PKM-UNTARA/3A2/{bulan_romawi}/{tahun}';
    var ymd = s.tanggal_kegiatan || Util.todayWib();
    var month = parseInt(ymd.substring(5, 7), 10);
    return fmt.replace('{urut}', Util.pad(urut, 3)).replace('{bulan_romawi}', ROMAN[month - 1])
      .replace('{tahun}', ymd.substring(0, 4)).replace('{jenis}', jenis === 'panitia' ? 'PANITIA' : 'PESERTA');
  },

  eligible: function (jenis) {
    if (jenis === 'panitia') {
      var min = Number(Settings.map().sertifikat_panitia_min_hadir || 0);
      var recap = Tasks.attendanceRecap();
      return recap.perMember.filter(function (m) {
        if (!min) return true;
        if (!recap.agendaCount) return false;
        return Math.round(m.hadir * 100 / recap.agendaCount) >= min;
      }).map(function (m) { return { id: m.member_id, nama: m.nama }; });
    }
    return Participants.active().filter(function (p) { return p.status === 'Hadir'; }).map(function (p) {
      return { id: p.id, nama: p.nama, kelas: p.kelas, jurusan: p.jurusan, nomor_peserta: p.nomor_peserta };
    });
  },

  activeCerts: function (jenis) {
    return Crud.activeRows({ sheet: 'Certificates' }).filter(function (c) { return c.jenis === jenis && c.status === 'Terbit'; });
  },

  preview: function (ctx, data) {
    var jenis = data.jenis === 'panitia' ? 'panitia' : 'peserta';
    var eligible = Certificates.eligible(jenis);
    var issued = {};
    Certificates.activeCerts(jenis).forEach(function (c) { issued[c.penerima_id] = c; });
    var tanpaNim = [];
    if (jenis === 'panitia') {
      var nimOf = {}; Db.all('Members').forEach(function (m) { nimOf[m.id] = m.nim; });
      tanpaNim = eligible.filter(function (e) { return !nimOf[e.id]; }).map(function (e) { return e.nama; });
    }
    var mismatch = eligible.filter(function (e) { return issued[e.id] && issued[e.id].nama_tercetak !== e.nama; });
    return {
      jenis: jenis,
      memenuhi: eligible.length,
      sudahTerbit: eligible.filter(function (e) { return issued[e.id]; }).length,
      belumTerbit: eligible.filter(function (e) { return !issued[e.id]; }).length,
      tanpaNim: tanpaNim,
      namaBerubah: mismatch.map(function (e) { return { id: issued[e.id].id, nomor: issued[e.id].nomor, lama: issued[e.id].nama_tercetak, baru: e.nama }; })
    };
  },

  issue: function (ctx, data) {
    var jenis = data.jenis === 'panitia' ? 'panitia' : 'peserta';
    var issued = {};
    Certificates.activeCerts(jenis).forEach(function (c) { issued[c.penerima_id] = true; });
    var todo = Certificates.eligible(jenis).filter(function (e) { return !issued[e.id]; });
    var year = (Settings.map().tanggal_kegiatan || Util.todayWib()).substring(0, 4);
    var now = Util.nowIso();
    var rows = todo.map(function (e) {
      var urut = Db.nextCounter('sertifikat', jenis, year);
      var nomor = Certificates.formatNumber(urut, jenis);
      return { nomor: nomor, jenis: jenis, penerima_id: e.id, nama_tercetak: e.nama, kode_hash: Util.sha256Hex(Certificates.code(nomor)),
        drive_file_id: '', status: 'Terbit', diterbitkan_at: now, dicabut_at: '', alasan_cabut: '' };
    });
    Db.insertMany('Certificates', rows, ctx.user.id);
    Audit.log(ctx, 'sertifikat_terbit', 'Certificates', '', rows.length + ' sertifikat ' + jenis);
    return { diterbitkan: rows.length };
  },

  list: function (ctx, data) {
    var jenis = data.jenis === 'panitia' ? 'panitia' : 'peserta';
    var extra = {};
    if (jenis === 'peserta') Participants.active().forEach(function (p) { extra[p.id] = { kelas: p.kelas, jurusan: p.jurusan, nomor_peserta: p.nomor_peserta }; });
    else {
      var nimMap = {}; Db.all('Members').forEach(function (mm) { nimMap[mm.id] = mm.nim || ''; });
      Crud.refs().members.forEach(function (m) { extra[m.id] = { divisi: m.divisi, jabatan: m.jabatan, nim: nimMap[m.id] || '' }; });
    }
    return Crud.activeRows({ sheet: 'Certificates' }).filter(function (c) { return c.jenis === jenis; })
      .sort(function (a, b) { return a.nomor < b.nomor ? -1 : 1; })
      .map(function (c) {
        var x = extra[c.penerima_id] || {};
        return { id: c.id, nomor: c.nomor, nama: c.nama_tercetak, kode: Certificates.code(c.nomor), status: c.status,
          diterbitkan_at: c.diterbitkan_at, alasan_cabut: c.alasan_cabut, kelas: x.kelas || '', jurusan: x.jurusan || '',
          nomor_peserta: x.nomor_peserta || '', divisi: x.divisi || '', jabatan: x.jabatan || '', nim: x.nim || '' };
      });
  },

  revoke: function (ctx, data) {
    var c = Db.byId('Certificates', data.id);
    if (!c) throw new AppError('NOT_FOUND', 'Sertifikat tidak ditemukan.');
    if (c.status !== 'Terbit') throw new AppError('CONFLICT', 'Sertifikat sudah dicabut.');
    var alasan = Util.requireText(data.alasan, 'Alasan pencabutan', 200);
    Db.update('Certificates', c.id, { status: 'Dicabut', dicabut_at: Util.nowIso(), alasan_cabut: alasan }, ctx.user.id);
    Audit.log(ctx, 'sertifikat_dicabut', 'Certificates', c.id, c.nomor + ': ' + alasan);
    return { revoked: true };
  },

  /** Data desain untuk pembuatan PDF di browser. */
  design: function () {
    var s = Settings.map();
    return {
      judul: s.judul_kegiatan || '', tema: s.tema_kegiatan || '', tanggal: s.tanggal_kegiatan || '',
      penyelenggara: s.penyelenggara || '', mitra: s.mitra || '', lokasi: s.lokasi_mitra || '',
      ttd1_nama: s.penanda_tangan_1_nama || '', ttd1_jabatan: s.penanda_tangan_1_jabatan || '',
      ttd2_nama: s.penanda_tangan_2_nama || '', ttd2_jabatan: s.penanda_tangan_2_jabatan || '',
      perguruan_tinggi: s.perguruan_tinggi || '', program_studi: s.program_studi || '', kelas: s.kelas || '',
      logo_file_id: s.sertifikat_logo_file_id || '', logo2_file_id: s.sertifikat_logo2_file_id || '', ttd1_file_id: s.sertifikat_ttd1_file_id || '', ttd2_file_id: s.sertifikat_ttd2_file_id || '',
      url_situs: s.url_situs || ''
    };
  },

  /** Verifikasi publik. Tidak ada daftar atau pencarian nama. */
  verify: function (data) {
    var no = Util.cleanText(data.no, 80);
    var k = Util.cleanText(data.k, 20).toUpperCase();
    if (!no || !k) throw new AppError('BAD_REQUEST', 'Isi nomor sertifikat dan kode verifikasi.');
    var c = Db.first('Certificates', function (x) { return x.nomor === no; });
    if (!c || !Util.safeEqual(Certificates.code(no), k)) return { valid: false, message: 'Sertifikat tidak ditemukan atau kode verifikasi salah.' };
    var s = Settings.map();
    return {
      valid: c.status === 'Terbit', status: c.status, nomor: c.nomor, nama: c.nama_tercetak,
      jenis: c.jenis === 'panitia' ? 'Panitia' : 'Peserta', judul: s.judul_kegiatan || '', tanggal: s.tanggal_kegiatan || '',
      penyelenggara: s.penyelenggara || '', diterbitkan: c.diterbitkan_at,
      message: c.status === 'Terbit' ? 'Sertifikat sah.' : 'Sertifikat ini sudah DICABUT dan tidak berlaku.'
    };
  }
};
