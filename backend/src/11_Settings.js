/**
 * 11_Settings.js — Pengaturan sistem dan identitas kegiatan.
 * Identitas, judul, tema, tanggal TIDAK dikunci di kode: semuanya diubah lewat menu Pengaturan.
 */

/** Kunci yang boleh diubah Admin dan apakah boleh tampil di situs publik. */
var SETTING_KEYS = {
  nama_sistem: { label: 'Nama sistem', publik: true },
  perguruan_tinggi: { label: 'Perguruan tinggi', publik: true },
  program_studi: { label: 'Program studi', publik: true },
  kelas: { label: 'Kelas', publik: true },
  mata_kuliah: { label: 'Mata kuliah', publik: true },
  dosen_pengampu: { label: 'Dosen pengampu', publik: true },
  judul_kegiatan: { label: 'Judul kegiatan PKM', publik: true },
  tema_kegiatan: { label: 'Tema kegiatan', publik: true },
  tujuan_kegiatan: { label: 'Tujuan kegiatan', publik: true },
  tanggal_kegiatan: { label: 'Tanggal pelaksanaan (YYYY-MM-DD)', publik: true },
  mitra: { label: 'Mitra kegiatan', publik: true },
  lokasi_mitra: { label: 'Lokasi mitra', publik: true },
  kontak_publik: { label: 'Kontak publik (opsional)', publik: true },
  daftar_kelas: { label: 'Daftar kelas peserta (pisahkan dengan koma)', publik: false },
  daftar_jurusan: { label: 'Daftar jurusan peserta (pisahkan dengan koma)', publik: false },
  format_nomor_surat: { label: 'Format nomor surat ({urut} {kategori} {bulan_romawi} {tahun})', publik: false },
  format_nomor_sertifikat: { label: 'Format nomor sertifikat ({urut} {jenis} {bulan_romawi} {tahun})', publik: false },
  meja_registrasi: { label: 'Kode meja registrasi (pisahkan dengan koma)', publik: false },
  penyelenggara: { label: 'Penyelenggara (tercetak di sertifikat)', publik: true },
  penanda_tangan_1_nama: { label: 'Penanda tangan sertifikat 1 — nama', publik: false },
  penanda_tangan_1_jabatan: { label: 'Penanda tangan sertifikat 1 — jabatan', publik: false },
  penanda_tangan_2_nama: { label: 'Penanda tangan sertifikat 2 — nama (opsional)', publik: false },
  penanda_tangan_2_jabatan: { label: 'Penanda tangan sertifikat 2 — jabatan', publik: false },
  sertifikat_logo_file_id: { label: 'Logo sertifikat (ID berkas, unggah dari halaman Sertifikat)', publik: false },
  sertifikat_ttd1_file_id: { label: 'Gambar tanda tangan 1 (ID berkas)', publik: false },
  sertifikat_ttd2_file_id: { label: 'Gambar tanda tangan 2 (ID berkas)', publik: false },
  sertifikat_panitia_min_hadir: { label: 'Sertifikat panitia: minimal kehadiran rapat (%)', publik: false },
  url_situs: { label: 'Alamat situs publik (untuk QR sertifikat), contoh https://akun.github.io/pkm3a2/', publik: false },
  url_aplikasi: { label: 'Alamat dashboard panitia (untuk pesan WhatsApp)', publik: false },
  wa_ringkasan_harian: { label: 'Kirim ringkasan harian lewat WhatsApp pukul 07.00 (ya/tidak)', publik: false }
};

/**
 * Nilai awal yang berasal dari spesifikasi resmi pengguna (bukan data karangan).
 * Judul, tema, tujuan, dan tanggal sengaja dikosongkan: belum ditetapkan.
 */
var SETTING_DEFAULTS = {
  nama_sistem: 'Sistem Manajemen PKM 3A2',
  perguruan_tinggi: 'Universitas Tangerang Raya',
  program_studi: 'Teknologi Informasi',
  kelas: '3A2',
  mata_kuliah: 'Pendidikan Kewarganegaraan',
  dosen_pengampu: 'Saryani, S.Kom., M.TI.',
  mitra: 'SMKS Gyokai Kompeten Indonesia',
  lokasi_mitra: 'Jeungjing, Cisoka, Kabupaten Tangerang, Banten',
  judul_kegiatan: '', tema_kegiatan: '', tujuan_kegiatan: '', tanggal_kegiatan: '', kontak_publik: '',
  daftar_kelas: '', daftar_jurusan: '',
  format_nomor_surat: '{urut}/{kategori}/PKM-3A2/UTR/{bulan_romawi}/{tahun}',
  format_nomor_sertifikat: '{urut}/SERT-{jenis}/PKM-3A2/UTR/{bulan_romawi}/{tahun}',
  meja_registrasi: 'A,B,C',
  penyelenggara: 'Mahasiswa Kelas 3A2 Program Studi Teknologi Informasi, Universitas Tangerang Raya',
  penanda_tangan_1_nama: '', penanda_tangan_1_jabatan: 'Ketua Pelaksana',
  penanda_tangan_2_nama: '', penanda_tangan_2_jabatan: '',
  sertifikat_logo_file_id: '', sertifikat_ttd1_file_id: '', sertifikat_ttd2_file_id: '',
  sertifikat_panitia_min_hadir: '0', url_situs: '', url_aplikasi: '', wa_ringkasan_harian: 'tidak'
};

var Settings = {
  map: function () {
    var out = {};
    Db.all('Settings').forEach(function (s) { out[s.key] = s.value; });
    return out;
  },

  /** Tambahkan kunci yang belum ada. Tidak menimpa nilai yang sudah diubah Admin. */
  seed: function () {
    var existing = Settings.map();
    var add = [];
    Object.keys(SETTING_DEFAULTS).forEach(function (k) {
      if (!(k in existing)) add.push({ key: k, value: SETTING_DEFAULTS[k], scope: 'global', updated_at: Util.nowIso(), updated_by: 'setup' });
    });
    Db.insertMany('Settings', add, 'setup');
    return add.map(function (a) { return a.key; });
  },

  set: function (key, value, actorId) {
    var row = Db.first('Settings', function (s) { return s.key === key; });
    if (row) return Db.update('Settings', row.id, { value: value, updated_at: Util.nowIso(), updated_by: actorId || '' });
    return Db.insert('Settings', { key: key, value: value, scope: 'global', updated_at: Util.nowIso(), updated_by: actorId || '' });
  },

  getPublic: function () {
    var all = Settings.map();
    var out = {};
    Object.keys(SETTING_KEYS).forEach(function (k) { if (SETTING_KEYS[k].publik) out[k] = all[k] || ''; });
    return out;
  },

  listForAdmin: function () {
    var all = Settings.map();
    return {
      fields: Object.keys(SETTING_KEYS).map(function (k) {
        return { key: k, label: SETTING_KEYS[k].label, publik: SETTING_KEYS[k].publik, value: all[k] || '' };
      }),
      mpwa: Mpwa.status(),
      pbkdf2Iterations: Crypto.iterations(),
      version: APP.VERSION
    };
  },

  update: function (ctx, data) {
    var values = data && data.values ? data.values : {};
    var changed = [];
    Object.keys(values).forEach(function (k) {
      if (!SETTING_KEYS[k]) throw new AppError('BAD_REQUEST', 'Pengaturan tidak dikenal: ' + k);
      var v = Util.cleanText(values[k], 1000);
      if (k === 'wa_ringkasan_harian' && v && ['ya', 'tidak'].indexOf(v) === -1) throw new AppError('BAD_REQUEST', 'Isi ya atau tidak.');
      if ((k === 'url_situs' || k === 'url_aplikasi') && v && !/^https:\/\//.test(v)) throw new AppError('BAD_REQUEST', 'Alamat harus diawali https://');
      if (k === 'tanggal_kegiatan' && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) {
        throw new AppError('BAD_REQUEST', 'Tanggal pelaksanaan harus berformat YYYY-MM-DD.');
      }
      Settings.set(k, v, ctx.user.id);
      changed.push(k);
    });
    if (changed.length) Audit.log(ctx, 'pengaturan_diubah', 'Settings', '', changed.join(', '));
    PublicSite.invalidate();
    return { changed: changed };
  }
};
