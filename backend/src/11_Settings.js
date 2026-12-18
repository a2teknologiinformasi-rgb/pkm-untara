/**
 * 11_Settings.js — Pengaturan sistem dan identitas kegiatan.
 * Identitas, judul, tema, tanggal TIDAK dikunci di kode: semuanya diubah lewat menu Pengaturan.
 */

/**
 * Kunci pengaturan, apakah tampil di situs publik, dan grupnya.
 * grup 'kegiatan' (identitas & data kegiatan) diubah oleh pemilik izin kegiatan K (Ketua);
 * grup 'sistem' (nama sistem, alamat, WhatsApp) diubah oleh pemilik izin pengaturan K (Admin).
 */
var SETTING_KEYS = {
  nama_sistem: { label: 'Nama sistem', publik: true, grup: 'sistem' },
  perguruan_tinggi: { label: 'Perguruan tinggi', publik: true, grup: 'kegiatan' },
  program_studi: { label: 'Program studi', publik: true, grup: 'kegiatan' },
  kelas: { label: 'Kelas', publik: true, grup: 'kegiatan' },
  mata_kuliah: { label: 'Mata kuliah', publik: true, grup: 'kegiatan' },
  dosen_pengampu: { label: 'Dosen pengampu', publik: true, grup: 'kegiatan' },
  judul_kegiatan: { label: 'Judul kegiatan PKM', publik: true, grup: 'kegiatan' },
  tema_kegiatan: { label: 'Tema kegiatan', publik: true, grup: 'kegiatan' },
  tujuan_kegiatan: { label: 'Tujuan kegiatan', publik: true, grup: 'kegiatan' },
  tanggal_kegiatan: { label: 'Tanggal pelaksanaan (YYYY-MM-DD)', publik: true, grup: 'kegiatan' },
  mitra: { label: 'Mitra kegiatan', publik: true, grup: 'kegiatan' },
  lokasi_mitra: { label: 'Lokasi mitra', publik: true, grup: 'kegiatan' },
  kontak_publik: { label: 'Kontak publik (opsional)', publik: true, grup: 'kegiatan' },
  daftar_kelas: { label: 'Daftar kelas peserta (pisahkan dengan koma)', publik: false, grup: 'kegiatan' },
  daftar_jurusan: { label: 'Daftar jurusan peserta (pisahkan dengan koma)', publik: false, grup: 'kegiatan' },
  format_nomor_surat: { label: 'Format nomor surat ({urut} {kategori} {bulan_romawi} {tahun})', publik: false, grup: 'kegiatan' },
  format_nomor_sertifikat: { label: 'Format nomor sertifikat ({urut} {jenis} {bulan_romawi} {tahun})', publik: false, grup: 'kegiatan' },
  meja_registrasi: { label: 'Kode meja registrasi (pisahkan dengan koma)', publik: false, grup: 'kegiatan' },
  penyelenggara: { label: 'Penyelenggara (tercetak di sertifikat)', publik: true, grup: 'kegiatan' },
  penanda_tangan_1_nama: { label: 'Penanda tangan sertifikat 1 — nama', publik: false, grup: 'kegiatan' },
  penanda_tangan_1_jabatan: { label: 'Penanda tangan sertifikat 1 — jabatan', publik: false, grup: 'kegiatan' },
  penanda_tangan_2_nama: { label: 'Penanda tangan sertifikat 2 — nama (opsional)', publik: false, grup: 'kegiatan' },
  penanda_tangan_2_jabatan: { label: 'Penanda tangan sertifikat 2 — jabatan', publik: false, grup: 'kegiatan' },
  sertifikat_logo_file_id: { label: 'Logo kegiatan di sertifikat (ID berkas; kosong = logo PKM-UNTARA)', publik: false, grup: 'kegiatan' },
  sertifikat_logo2_file_id: { label: 'Logo universitas di sertifikat (ID berkas; kosong = logo bawaan Universitas Tangerang Raya)', publik: false, grup: 'kegiatan' },
  sertifikat_ttd1_file_id: { label: 'Gambar tanda tangan 1 (ID berkas)', publik: false, grup: 'kegiatan' },
  sertifikat_ttd2_file_id: { label: 'Gambar tanda tangan 2 (ID berkas)', publik: false, grup: 'kegiatan' },
  sertifikat_panitia_min_hadir: { label: 'Sertifikat panitia: minimal kehadiran rapat (%)', publik: false, grup: 'kegiatan' },
  url_situs: { label: 'Alamat situs publik (untuk QR sertifikat), contoh https://akun.github.io/pkm-untara/', publik: false, grup: 'sistem' },
  url_aplikasi: { label: 'Alamat dashboard panitia (untuk pesan WhatsApp)', publik: false, grup: 'sistem' },
  wa_ringkasan_harian: { label: 'Kirim ringkasan harian lewat WhatsApp pukul 07.00 (ya/tidak)', publik: false, grup: 'sistem' }
};

/**
 * Nilai awal yang berasal dari spesifikasi resmi pengguna (bukan data karangan).
 * Judul, tema, tujuan, dan tanggal sengaja dikosongkan: belum ditetapkan.
 */
var SETTING_DEFAULTS = {
  nama_sistem: 'PKM-UNTARA',
  perguruan_tinggi: 'Universitas Tangerang Raya',
  program_studi: 'Teknologi Informasi',
  kelas: '3A2',
  mata_kuliah: 'Pendidikan Kewarganegaraan',
  dosen_pengampu: 'Saryani, S.Kom., M.TI.',
  mitra: 'SMKS Gyokai Kompeten Indonesia',
  lokasi_mitra: 'Jeungjing, Cisoka, Kabupaten Tangerang, Banten',
  judul_kegiatan: '', tema_kegiatan: '', tujuan_kegiatan: '', tanggal_kegiatan: '', kontak_publik: '',
  daftar_kelas: '', daftar_jurusan: '',
  format_nomor_surat: '{urut}/{kategori}/PKM-UNTARA/3A2/{bulan_romawi}/{tahun}',
  format_nomor_sertifikat: '{urut}/SERT-{jenis}/PKM-UNTARA/3A2/{bulan_romawi}/{tahun}',
  meja_registrasi: 'A,B,C',
  penyelenggara: 'Mahasiswa Kelas 3A2 Program Studi Teknologi Informasi, Universitas Tangerang Raya',
  penanda_tangan_1_nama: '', penanda_tangan_1_jabatan: 'Ketua Pelaksana',
  penanda_tangan_2_nama: 'Saryani, S.Kom., M.TI.', penanda_tangan_2_jabatan: 'Kaprodi Teknologi Informasi',
  sertifikat_logo_file_id: '', sertifikat_logo2_file_id: '', sertifikat_ttd1_file_id: '', sertifikat_ttd2_file_id: '',
  sertifikat_panitia_min_hadir: '0', url_situs: '', url_aplikasi: '', wa_ringkasan_harian: 'tidak'
};

/** Nilai bawaan versi 1.0–1.1 (hanya untuk migrasi). */
var SETTING_DEFAULTS_V1 = {
  nama_sistem: 'Sistem Manajemen PKM 3A2',
  format_nomor_surat: '{urut}/{kategori}/PKM-3A2/UTR/{bulan_romawi}/{tahun}',
  format_nomor_sertifikat: '{urut}/SERT-{jenis}/PKM-3A2/UTR/{bulan_romawi}/{tahun}'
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
    var migrated = Settings.migrate();
    return add.map(function (a) { return a.key; }).concat(migrated.map(function (k) { return k + ' (diperbarui)'; }));
  },

  /**
   * v1.2.0: ganti nama sistem PKM 3A2 -> PKM-UNTARA.
   * Hanya menimpa nilai yang MASIH sama persis dengan bawaan lama (tidak menyentuh isian Admin).
   * Format nomor hanya diganti bila belum ada surat bernomor / sertifikat terbit, agar penomoran tidak campur.
   */
  migrate: function () {
    var cur = Settings.map();
    var done = [];
    var old = SETTING_DEFAULTS_V1;
    if (cur.nama_sistem === old.nama_sistem) { Settings.set('nama_sistem', SETTING_DEFAULTS.nama_sistem, 'migrasi-1.2.0'); done.push('nama_sistem'); }
    var adaSurat = Db.all('Documents').some(function (d) { return d.nomor_surat; });
    if (!adaSurat && cur.format_nomor_surat === old.format_nomor_surat) {
      Settings.set('format_nomor_surat', SETTING_DEFAULTS.format_nomor_surat, 'migrasi-1.2.0'); done.push('format_nomor_surat');
    }
    var adaSert = Db.all('Certificates').length > 0;
    if (!adaSert && cur.format_nomor_sertifikat === old.format_nomor_sertifikat) {
      Settings.set('format_nomor_sertifikat', SETTING_DEFAULTS.format_nomor_sertifikat, 'migrasi-1.2.0'); done.push('format_nomor_sertifikat');
    }
    // v1.3.2: penanda tangan kedua = Kaprodi Teknologi Informasi (sama dengan dosen pengampu). Hanya mengisi yang MASIH KOSONG.
    if (!cur.penanda_tangan_2_jabatan) { Settings.set('penanda_tangan_2_jabatan', SETTING_DEFAULTS.penanda_tangan_2_jabatan, 'migrasi-1.3.2'); done.push('penanda_tangan_2_jabatan'); }
    if (!cur.penanda_tangan_2_nama) { Settings.set('penanda_tangan_2_nama', SETTING_DEFAULTS.penanda_tangan_2_nama, 'migrasi-1.3.2'); done.push('penanda_tangan_2_nama'); }
    if (done.length) Audit.log(null, 'migrasi_pengaturan', 'Settings', '', done.join(', '));
    return done;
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

  /** Bolehkah ctx mengubah kunci ini? */
  canEdit: function (ctx, key) {
    var def = SETTING_KEYS[key];
    if (!def) return false;
    return def.grup === 'sistem' ? Perm.has(ctx.perms, 'pengaturan', ['K']) : Perm.has(ctx.perms, 'kegiatan', ['K']);
  },

  listForAdmin: function (ctx) {
    var all = Settings.map();
    return {
      fields: Object.keys(SETTING_KEYS).map(function (k) {
        return { key: k, label: SETTING_KEYS[k].label, publik: SETTING_KEYS[k].publik, grup: SETTING_KEYS[k].grup, value: all[k] || '',
          bisaUbah: ctx ? Settings.canEdit(ctx, k) : false };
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
      if (!Settings.canEdit(ctx, k)) throw new AppError('FORBIDDEN', SETTING_KEYS[k].grup === 'sistem' ? 'Pengaturan sistem hanya diubah Admin.' : 'Identitas kegiatan hanya diubah Ketua (izin kegiatan).');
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
