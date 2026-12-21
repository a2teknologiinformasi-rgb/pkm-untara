/**
 * PKM-UNTARA Management System — backend Apps Script, versi 1.4.4
 * Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Developed & Designed by Fatur Rizky Fahriansyah (System Designer, Developer & Project Creator).
 * No permission is granted to reproduce, redistribute, commercially exploit, or claim authorship of this project
 * without prior written permission from the copyright holder, except as otherwise permitted by applicable law.
 *
 * FILE HASIL BUILD dari backend/src (33 modul). Jangan diedit langsung;
 * ubah file di backend/src lalu jalankan: node scripts/build-gs.js
 */

// ===================================================================== 00_Config.js
/*!
 * PKM-UNTARA Management System
 * Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * No permission is granted to reproduce, redistribute, commercially exploit, or claim authorship of this project
 * without prior written permission from the copyright holder, except as otherwise permitted by applicable law.
 */
/**
 * 00_Config.js — Konstanta aplikasi.
 * Nilai rahasia (API key MPWA, pepper) TIDAK ditulis di sini,
 * melainkan di Script Properties (Project Settings > Script properties).
 */

var APP = {
  NAME: 'PKM-UNTARA',
  LONG_NAME: 'PKM-UNTARA — Pengabdian Kepada Masyarakat, Universitas Tangerang Raya',
  VERSION: '1.4.4',
  DEVELOPER: 'Fatur Rizky Fahriansyah',
  COPYRIGHT: 'Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.',
  TZ: 'Asia/Jakarta'
};

/** Nama kunci di Script Properties. */
var PROP = {
  SPREADSHEET_ID: 'SPREADSHEET_ID',
  ROOT_FOLDER_ID: 'ROOT_FOLDER_ID',
  FOLDERS_JSON: 'FOLDERS_JSON',
  PEPPER: 'PEPPER',
  PBKDF2_ITER: 'PBKDF2_ITER',
  ADMIN_PHONE: 'ADMIN_PHONE',
  ADMIN_NAME: 'ADMIN_NAME',
  MPWA_BASE_URL: 'MPWA_BASE_URL',
  MPWA_SEND_PATH: 'MPWA_SEND_PATH',
  MPWA_API_KEY: 'MPWA_API_KEY',
  MPWA_SENDER: 'MPWA_SENDER',
  MPWA_BODY_FORMAT: 'MPWA_BODY_FORMAT',
  MPWA_PARAM_MAP: 'MPWA_PARAM_MAP'
};

/** Batas keamanan dan operasional (lihat Dokumen Induk bagian 6 dan 14). */
var LIMITS = {
  LOGIN_MAX_FAIL: 5,
  LOCK_MINUTES: 15,
  SESSION_DAYS: 30,
  TEMP_PW_HOURS: 72,
  PW_MIN_LEN: 8,
  OTP_TTL_MIN: 5,
  OTP_MAX_ATTEMPTS: 5,
  OTP_RESEND_SEC: 60,
  OTP_MAX_PER_HOUR: 3,
  RESET_TICKET_MIN: 10,
  UPLOAD_MAX_BYTES: 10 * 1024 * 1024,
  PUBLIC_RATE_PER_10MIN: 30,
  LOCK_WAIT_MS: 15000,
  SESSION_CACHE_SEC: 600,
  IDEMPOTENCY_CACHE_SEC: 600
};

/**
 * Iterasi PBKDF2 bawaan. Apps Script lambat menghitung HMAC: uji di Google sungguhan (v1.3.2) menunjukkan
 * 1.000 iterasi = 0,6 dtk dan 10.000 iterasi = 4,7 dtk per login. Sandi tetap dilindungi PEPPER rahasia di
 * Script Properties, salt unik, dan penguncian akun setelah salah berulang. Bisa diubah lewat Script Property PBKDF2_ITER.
 */
var DEFAULT_PBKDF2_ITER = 1000;
/** Jumlah iterasi akun lama yang tidak mencatat iterasinya (sebelum v1.4). */
var LEGACY_PBKDF2_ITER = 10000;

/** Jenis berkas yang boleh diunggah. */
var ALLOWED_UPLOAD_MIME = [
  'image/jpeg', 'image/png', 'image/webp', 'image/heic',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  'application/msword'
];

/** Struktur folder Drive yang dibuat otomatis. */
var DRIVE_FOLDERS = {
  surat: 'Surat',
  keuangan: 'Keuangan',
  materi: 'Materi',
  dokumentasi: 'Dokumentasi',
  sertifikat: 'Sertifikat',
  laporan: 'Laporan',
  publik: 'Publik',
  backup: 'Backup',
  uji: 'Uji Sistem'
};

// Folder & spreadsheet dicari lewat ID di Script Properties; nama hanya dipakai saat pertama dibuat.
var ROOT_FOLDER_NAME = 'PKM-UNTARA - Sistem';
var SPREADSHEET_NAME = 'PKM-UNTARA - Database';

// ===================================================================== 01_Util.js
/**
 * 01_Util.js — Fungsi bantu umum.
 */

/**
 * Kesalahan yang aman ditampilkan ke pengguna.
 * @param {string} code  BAD_REQUEST | UNAUTHENTICATED | FORBIDDEN | NOT_FOUND | CONFLICT |
 *                       RATE_LIMITED | NOT_CONFIGURED | MUST_CHANGE_PASSWORD | INTERNAL
 * @param {string} message pesan berbahasa Indonesia untuk pengguna
 */
function AppError(code, message) {
  this.name = 'AppError';
  this.code = code;
  this.message = message;
}
AppError.prototype = Object.create(Error.prototype);
AppError.prototype.constructor = AppError;

var Util = {
  uuid: function () {
    return Utilities.getUuid();
  },

  nowIso: function () {
    return new Date().toISOString();
  },

  addMinutes: function (date, minutes) {
    return new Date(date.getTime() + minutes * 60000);
  },

  /** Bandingkan ISO string waktu dengan sekarang. true jika sudah lewat. */
  isPast: function (iso) {
    if (!iso) return false;
    return new Date(iso).getTime() <= Date.now();
  },

  /**
   * Normalisasi nomor telepon Indonesia ke format 62xxxxxxxxx.
   * Menerima 08xx, 8xx, 628xx, +628xx, dengan spasi/tanda hubung.
   */
  normalizePhone: function (input) {
    var digits = String(input == null ? '' : input).replace(/\D/g, '');
    if (digits.indexOf('0') === 0) digits = '62' + digits.substring(1);
    else if (digits.indexOf('8') === 0) digits = '62' + digits;
    if (!/^62\d{8,13}$/.test(digits)) {
      throw new AppError('BAD_REQUEST', 'Nomor telepon tidak valid. Contoh: 081234567890.');
    }
    return digits;
  },

  /** Cegah formula injection saat nilai teks ditulis ke Sheets atau diekspor. */
  sanitizeCell: function (value) {
    if (typeof value !== 'string') return value;
    if (/^[=+\-@\t\r]/.test(value)) return "'" + value;
    return value;
  },

  /** Bersihkan teks input: potong spasi, batasi panjang. */
  cleanText: function (value, maxLen) {
    if (value == null) return '';
    var s = String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
    var limit = maxLen || 500;
    if (s.length > limit) s = s.substring(0, limit);
    return s;
  },

  requireText: function (value, label, maxLen) {
    var s = Util.cleanText(value, maxLen);
    if (!s) throw new AppError('BAD_REQUEST', label + ' wajib diisi.');
    return s;
  },

  /** Byte acak dari UUID v4 (SecureRandom di sisi Google) yang di-hash SHA-256. */
  randomBytes: function () {
    var seed = Utilities.getUuid() + Utilities.getUuid() + Date.now();
    return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, seed, Utilities.Charset.UTF_8);
  },

  /** Token acak 256-bit, aman untuk URL. */
  randomToken: function () {
    return Utilities.base64EncodeWebSafe(Util.randomBytes()).replace(/=+$/, '');
  },

  /** Ambil karakter acak dari alphabet tanpa bias (rejection sampling). */
  randomFromAlphabet: function (alphabet, length) {
    var out = '';
    var n = alphabet.length;
    var limit = 256 - (256 % n);
    while (out.length < length) {
      var bytes = Util.randomBytes();
      for (var i = 0; i < bytes.length && out.length < length; i++) {
        var b = bytes[i] & 0xff;
        if (b < limit) out += alphabet.charAt(b % n);
      }
    }
    return out;
  },

  /** Kata sandi awal 10 karakter tanpa huruf yang mirip (0/O, 1/l/I). */
  randomPassword: function () {
    return Util.randomFromAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', 10);
  },

  randomOtp: function () {
    return Util.randomFromAlphabet('0123456789', 6);
  },

  bytesToHex: function (bytes) {
    var hex = '';
    for (var i = 0; i < bytes.length; i++) {
      var b = bytes[i] & 0xff;
      hex += (b < 16 ? '0' : '') + b.toString(16);
    }
    return hex;
  },

  sha256Hex: function (text) {
    return Util.bytesToHex(
      Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8)
    );
  },

  /** Perbandingan string dengan waktu konstan. */
  safeEqual: function (a, b) {
    a = String(a || '');
    b = String(b || '');
    if (a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  },

  /** Tanggal hari ini di WIB, format YYYY-MM-DD. */
  todayWib: function () {
    return new Date(Date.now() + 7 * 3600000).toISOString().substring(0, 10);
  },

  /** Tambah/kurangi hari pada tanggal YYYY-MM-DD (tanpa pengaruh zona waktu). */
  ymdAddDays: function (ymd, days) {
    var p = String(ymd).split('-');
    var d = new Date(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10) + days));
    return d.toISOString().substring(0, 10);
  },

  /** Selisih hari (b - a) untuk dua tanggal YYYY-MM-DD. */
  ymdDiff: function (a, b) {
    var pa = String(a).split('-'), pb = String(b).split('-');
    return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
  },

  /** Jam sekarang di WIB, format HH:MM. */
  nowHmWib: function () {
    return new Date(Date.now() + 7 * 3600000).toISOString().substring(11, 16);
  },

  pad: function (num, size) {
    var s = String(num);
    while (s.length < size) s = '0' + s;
    return s;
  },

  /** Hilangkan field rahasia sebelum dikirim ke frontend. */
  omit: function (obj, keys) {
    var out = {};
    Object.keys(obj).forEach(function (k) {
      if (keys.indexOf(k) === -1) out[k] = obj[k];
    });
    return out;
  },

  /** Tampilkan nomor telepon tersamar: 6281****7890. */
  maskPhone: function (phone) {
    var p = String(phone || '');
    if (p.length < 8) return p;
    return p.substring(0, 4) + '****' + p.substring(p.length - 4);
  },

  props: function () {
    return PropertiesService.getScriptProperties();
  },

  getProp: function (key, fallback) {
    var v = Util.props().getProperty(key);
    return v == null || v === '' ? (fallback === undefined ? null : fallback) : v;
  }
};

// ===================================================================== 02_Schema.js
/**
 * 02_Schema.js — Struktur sheet database (Dokumen Induk bagian 12).
 *
 * Format kolom: 'nama' (teks) atau 'nama:tipe'. Tipe: string | number | bool | json.
 * Waktu disimpan sebagai teks ISO 8601 UTC (contoh 2026-12-17T03:00:00.000Z)
 * dan ditampilkan dalam WIB di frontend.
 *
 * common: true  -> otomatis ditambah id, created_at, created_by, updated_at, updated_by, deleted_at
 * scoped: true  -> otomatis ditambah kegiatan_id (data milik satu kegiatan PKM)
 *
 * SUMBER TUNGGAL: DATABASE_SCHEMA.md dibuat dari file ini (scripts/gen-schema-doc.js).
 */

var SCHEMA_DEF = {
  // ---------- Sistem ----------
  Settings: { group: 'Sistem', desc: 'Pengaturan kunci-nilai: identitas sistem, format nomor, daftar kelas/jurusan',
    common: false, scoped: false,
    cols: ['id', 'key', 'value', 'scope', 'updated_at', 'updated_by'] },
  Events: { group: 'Sistem', desc: 'Kegiatan PKM. Sistem dapat dipakai ulang untuk kegiatan berikutnya',
    common: true, scoped: false,
    cols: ['judul', 'tema', 'tujuan', 'tanggal', 'lokasi', 'mitra', 'alamat_mitra', 'target_peserta:number', 'status'] },

  // ---------- Akun ----------
  Users: { group: 'Akun', desc: 'Akun login panitia (hash kata sandi, status, penguncian)',
    common: true, scoped: false,
    cols: ['member_id', 'phone_e164', 'nomor_akun', 'password_hash', 'salt', 'iterations:number',
      'must_change_pw:bool', 'temp_pw_expires_at', 'status', 'failed_count:number', 'locked_until',
      'last_login_at', 'password_changed_at'] },
  Sessions: { group: 'Akun', desc: 'Sesi login. Hanya hash token yang disimpan',
    common: false, scoped: false,
    cols: ['id', 'user_id', 'token_hash', 'device_label', 'created_at', 'last_seen_at', 'expires_at', 'revoked_at'] },
  OtpRequests: { group: 'Akun', desc: 'Permintaan OTP lupa kata sandi. OTP disimpan sebagai hash',
    common: false, scoped: false,
    cols: ['id', 'phone_e164', 'user_id', 'purpose', 'otp_hash', 'created_at', 'expires_at', 'attempts:number',
      'used_at', 'send_status', 'provider_response', 'ticket_hash', 'ticket_expires_at', 'ticket_used_at'] },
  Roles: { group: 'Akun', desc: 'Peran dan izin per modul (permissions_json)',
    common: true, scoped: false,
    cols: ['kode', 'nama', 'deskripsi', 'permissions_json:json', 'sistem:bool', 'sementara:bool'] },
  RoleAssignments: { group: 'Akun', desc: 'Penugasan peran ke anggota, termasuk peran Hari-H yang berbatas waktu',
    common: true, scoped: true,
    cols: ['member_id', 'role_id', 'division_id', 'berlaku_dari', 'berlaku_sampai'] },

  // ---------- Panitia ----------
  Members: { group: 'Panitia', desc: 'Anggota panitia',
    common: true, scoped: true,
    cols: ['nama', 'nim', 'phone_e164', 'division_id', 'jabatan', 'status'] },
  Divisions: { group: 'Panitia', desc: 'Divisi kepanitiaan',
    common: true, scoped: true,
    cols: ['nama', 'coordinator_member_id', 'urutan:number', 'catatan'] },

  // ---------- Kerja ----------
  Tasks: { group: 'Kerja', desc: 'Tugas dengan PIC, tenggat, status',
    common: true, scoped: true,
    cols: ['division_id', 'judul', 'deskripsi', 'pic_member_id', 'anggota_ids:json', 'prioritas', 'mulai',
      'tenggat', 'status', 'source_agenda_id', 'h_minus:number'] },
  TaskActivity: { group: 'Kerja', desc: 'Komentar, perubahan status, lampiran tugas (riwayat)',
    common: true, scoped: false,
    cols: ['task_id', 'jenis', 'isi', 'file_id'] },
  Agenda: { group: 'Kerja', desc: 'Rapat dan milestone timeline, termasuk notulen',
    common: true, scoped: true,
    cols: ['jenis', 'judul', 'deskripsi', 'mulai', 'selesai', 'lokasi', 'notulen', 'notulis_member_id', 'publik:bool'] },
  CommitteeAttendance: { group: 'Kerja', desc: 'Absensi panitia per agenda',
    common: true, scoped: true,
    cols: ['agenda_id', 'member_id', 'status', 'check_in', 'check_out', 'catatan'] },
  Rundown: { group: 'Kerja', desc: 'Susunan acara: rencana vs aktual',
    common: true, scoped: true,
    cols: ['urutan:number', 'mulai_rencana', 'selesai_rencana', 'mulai_aktual', 'selesai_aktual', 'agenda',
      'deskripsi', 'pic_member_id', 'division_id', 'lokasi', 'perlengkapan', 'catatan_mc', 'status', 'publik:bool'] },

  // ---------- Dokumen ----------
  Documents: { group: 'Dokumen', desc: 'Surat dan dokumen berkategori',
    common: true, scoped: true,
    cols: ['kategori', 'nama', 'nomor_surat', 'tanggal', 'pengirim', 'penerima', 'deskripsi', 'pic_member_id',
      'status', 'drive_file_id', 'versi:number', 'publik:bool', 'public_file_id'] },
  DocumentRevisions: { group: 'Dokumen', desc: 'Riwayat revisi dokumen',
    common: true, scoped: false,
    cols: ['document_id', 'versi:number', 'drive_file_id', 'catatan'] },
  Counters: { group: 'Dokumen', desc: 'Penomoran otomatis (akun, surat, sertifikat). Diubah hanya di bawah LockService',
    common: false, scoped: false,
    cols: ['id', 'kegiatan_id', 'jenis', 'kategori', 'tahun', 'nomor_terakhir:number', 'updated_at'] },

  // ---------- Peserta ----------
  Participants: { group: 'Peserta', desc: 'Peserta yang diregistrasi langsung pada Hari-H (simpan = HADIR)',
    common: true, scoped: true,
    cols: ['nomor_peserta', 'nama', 'nama_normal', 'kelas', 'jurusan', 'registered_at', 'registered_by', 'meja',
      'client_request_id', 'izin_foto', 'status', 'flag_ganda:bool', 'catatan_koreksi'] },

  // ---------- Operasional ----------
  Contacts: { group: 'Operasional', desc: 'Kontak sekolah mitra, kampus, vendor, narasumber (perizinan & humas)',
    common: true, scoped: true,
    cols: ['nama', 'instansi', 'jabatan', 'telepon', 'email', 'kategori', 'catatan'] },
  ConsumptionItems: { group: 'Operasional', desc: 'Item konsumsi: stok, sasaran, vendor',
    common: true, scoped: true,
    cols: ['nama', 'sasaran', 'stok:number', 'harga:number', 'vendor', 'expense_id'] },
  ConsumptionDistributions: { group: 'Operasional', desc: 'Catatan penerimaan konsumsi; unik per (item_id, penerima_id)',
    common: true, scoped: true,
    cols: ['item_id', 'penerima_jenis', 'penerima_id', 'diterima_at', 'petugas_id', 'client_request_id', 'konflik:bool'] },
  Inventory: { group: 'Operasional', desc: 'Inventaris perlengkapan milik dan pinjaman',
    common: true, scoped: true,
    cols: ['nama', 'jumlah:number', 'sumber', 'pemilik', 'kondisi', 'pic_member_id', 'status_cek', 'dipinjam_at',
      'dikembalikan_at', 'catatan'] },

  // ---------- Keuangan ----------
  Budget: { group: 'Keuangan', desc: 'Anggaran per kategori',
    common: true, scoped: true,
    cols: ['kategori', 'nominal_rencana:number', 'catatan'] },
  BudgetItems: { group: 'Keuangan', desc: 'Rincian RAB per barang atau jasa (volume x harga satuan), dikelompokkan per kategori anggaran',
    common: true, scoped: true,
    cols: ['kategori', 'nama', 'spesifikasi', 'volume:number', 'satuan', 'harga_satuan:number', 'catatan'] },
  Dues: { group: 'Keuangan', desc: 'Kewajiban iuran per anggota',
    common: true, scoped: true,
    cols: ['member_id', 'nominal_kewajiban:number', 'jatuh_tempo', 'catatan'] },
  DuesPayments: { group: 'Keuangan', desc: 'Pembayaran iuran (mendukung bertahap)',
    common: true, scoped: true,
    cols: ['dues_id', 'tanggal', 'nominal:number', 'metode', 'akun_kas', 'bukti_file_id', 'catatan'] },
  Income: { group: 'Keuangan', desc: 'Pemasukan selain iuran',
    common: true, scoped: true,
    cols: ['tanggal', 'sumber', 'nominal:number', 'keterangan', 'akun_kas', 'bukti_file_id'] },
  Expenses: { group: 'Keuangan', desc: 'Pengeluaran: status pengajuan dan status pembayaran terpisah',
    common: true, scoped: true,
    cols: ['tanggal', 'budget_id', 'nominal:number', 'penerima', 'division_id', 'pic_member_id', 'deskripsi',
      'status_pengajuan', 'status_pembayaran', 'akun_kas', 'bukti_file_ids:json', 'reimburse_member_id', 'dibayar_at'] },
  ExpenseApprovals: { group: 'Keuangan', desc: 'Riwayat keputusan persetujuan pengeluaran',
    common: true, scoped: false,
    cols: ['expense_id', 'keputusan', 'oleh', 'catatan'] },

  // ---------- Edukasi & Media ----------
  Checklist: { group: 'Operasional', desc: 'Checklist hari-H per divisi (H-1, pagi, saat acara, setelah acara)',
    common: true, scoped: true,
    cols: ['fase', 'division_id', 'item', 'urutan:number', 'selesai:bool', 'selesai_oleh', 'selesai_at', 'catatan'] },
  Materials: { group: 'Edukasi', desc: 'Materi edukasi',
    common: true, scoped: true,
    cols: ['judul', 'kategori', 'urutan:number', 'isi', 'drive_file_id', 'youtube_url', 'tujuan', 'referensi',
      'status_publikasi', 'public_file_id'] },
  Questions: { group: 'Edukasi', desc: 'Bank soal (latihan, pre-test, post-test)',
    common: true, scoped: true,
    cols: ['bank', 'pertanyaan', 'opsi_json:json', 'kunci', 'pembahasan', 'poin:number', 'durasi:number', 'jenis'] },
  GameSessions: { group: 'Edukasi', desc: 'Sesi game kuis (live/mandiri): PIN, bank soal, status, juara',
    common: true, scoped: true,
    cols: ['pin', 'judul', 'bank', 'mode', 'identitas', 'status', 'jumlah_soal:number', 'durasi:number', 'host_member_id',
      'mulai_at', 'selesai_at', 'jumlah_pemain:number', 'juara_json:json'] },
  GamePlayers: { group: 'Edukasi', desc: 'Pemain dan skor akhir per sesi game (disimpan saat game diakhiri)',
    common: true, scoped: true,
    cols: ['session_id', 'player_ref', 'nama', 'kelas', 'nomor_peserta', 'participant_id', 'skor:number', 'benar:number', 'peringkat:number'] },
  GameAnswers: { group: 'Edukasi', desc: 'Jawaban pemain per soal (pilihan, benar, poin, waktu jawab)',
    common: true, scoped: true,
    cols: ['session_id', 'player_ref', 'soal_id', 'urutan:number', 'jawaban:number', 'benar:bool', 'poin:number', 'ms:number'] },
  Media: { group: 'Media', desc: 'Foto/video dokumentasi dengan status izin publikasi',
    common: true, scoped: true,
    cols: ['album', 'kategori', 'drive_file_id', 'youtube_url', 'keterangan', 'tanggal', 'agenda_id',
      'ada_peserta:bool', 'izin_publikasi:bool', 'status_publikasi', 'public_file_id'] },

  // ---------- Evaluasi ----------
  EvaluationForms: { group: 'Evaluasi', desc: 'Formulir evaluasi peserta dan panitia',
    common: true, scoped: true,
    cols: ['judul', 'target', 'pertanyaan_json:json', 'anonim:bool', 'buka', 'tutup', 'status'] },
  EvaluationResponses: { group: 'Evaluasi', desc: 'Jawaban evaluasi (online, kertas, kios)',
    common: true, scoped: true,
    cols: ['form_id', 'jawaban_json:json', 'sumber', 'nama_opsional', 'device_hash'] },

  // ---------- Hasil ----------
  Certificates: { group: 'Hasil', desc: 'Sertifikat: nomor unik, hash kode verifikasi, status',
    common: true, scoped: true,
    cols: ['nomor', 'jenis', 'penerima_id', 'nama_tercetak', 'kode_hash', 'drive_file_id', 'status',
      'diterbitkan_at', 'dicabut_at', 'alasan_cabut'] },
  Reports: { group: 'Hasil', desc: 'Laporan dengan alur persetujuan dan versi',
    common: true, scoped: true,
    cols: ['jenis', 'versi:number', 'status', 'diperiksa_oleh', 'disetujui_oleh', 'drive_file_ids:json', 'catatan'] },

  // ---------- Sistem (log) ----------
  MessageQueue: { group: 'Sistem', desc: 'Log/antrean pesan WhatsApp. Isi OTP tidak pernah disimpan',
    common: false, scoped: false,
    cols: ['id', 'user_id', 'phone_e164', 'kanal', 'tujuan', 'isi_ringkas', 'status', 'percobaan:number',
      'http_code:number', 'respons_provider', 'created_at', 'terkirim_at'] },
  AuditLogs: { group: 'Sistem', desc: 'Jejak aktivitas penting',
    common: false, scoped: false,
    cols: ['id', 'waktu', 'user_id', 'nama_user', 'aksi', 'tabel', 'record_id', 'ringkasan', 'request_id'] }
};

/** Sheet khusus uji sistem (PoC). Boleh dihapus setelah PoC selesai. */
var POC_SHEET_DEF = {
  _PocLog: { group: 'Uji', desc: 'Catatan uji baca/tulis PoC', common: false, scoped: false,
    cols: ['id', 'created_at', 'created_by', 'catatan', 'angka:number'] }
};

var COMMON_HEAD = ['id'];
var COMMON_TAIL = ['created_at', 'created_by', 'updated_at', 'updated_by', 'deleted_at'];

/**
 * Bangun skema final: daftar kolom (nama, tipe) per sheet.
 * @return {Object<string,{group:string,desc:string,columns:Array<{name:string,type:string}>}>}
 */
function buildSchema() {
  var out = {};
  var defs = [SCHEMA_DEF, POC_SHEET_DEF];
  defs.forEach(function (def) {
    Object.keys(def).forEach(function (sheetName) {
      var d = def[sheetName];
      var names = [];
      if (d.common) {
        names = names.concat(COMMON_HEAD);
        if (d.scoped) names.push('kegiatan_id');
        names = names.concat(d.cols);
        names = names.concat(COMMON_TAIL);
      } else {
        names = d.cols.slice();
        if (d.scoped && names.indexOf('kegiatan_id') === -1) names.splice(1, 0, 'kegiatan_id');
      }
      var columns = names.map(function (spec) {
        var parts = spec.split(':');
        return { name: parts[0], type: parts[1] || 'string' };
      });
      out[sheetName] = { group: d.group, desc: d.desc, common: !!d.common, scoped: !!d.scoped, columns: columns };
    });
  });
  return out;
}

var _schemaCache = null;
function getSchema() {
  if (!_schemaCache) _schemaCache = buildSchema();
  return _schemaCache;
}

// ===================================================================== 03_Db.js
/**
 * 03_Db.js — Lapisan akses Google Sheets.
 *
 * Prinsip:
 *  - Identitas baris = kolom `id` (UUID), bukan nomor baris.
 *  - Baca sekali per sheet per eksekusi (cache memori), tulis dengan setValues (batch).
 *  - Semua sel diformat teks ('@') agar tanggal/nomor HP tidak diubah otomatis oleh Sheets;
 *    konversi tipe dilakukan di sini berdasarkan skema.
 *  - Penulisan dilakukan di dalam LockService (diatur oleh Router untuk aksi tulis).
 */

var Db = (function () {
  var _ss = null;
  var _tableCache = {}; // sheetName -> {headers, rows(objects), rowIndexById}
  var _fresh = false;   // true di dalam lock: baca langsung dari Sheets (tidak memakai cache lintas-permintaan)
  var _hdrCache = {};   // sheetName -> header (untuk append cepat)

  // ---- Cache lintas-permintaan (L2) ------------------------------------------------------------
  // Membaca satu sheet dari Sheets butuh 0,3–1 dtk. Tabel kecil/sedang disimpan di CacheService
  // dengan nomor versi per tabel; setiap tulis menaikkan versi sehingga cache lama tidak pernah dipakai.
  // Aksi tulis (di dalam lock) selalu membaca langsung dari Sheets agar tidak ada data basi.
  var L2_TTL = 600;
  var L2_CHUNK = 85000;
  var L2_MAX_CHUNKS = 6;
  var L2_SKIP = { AuditLogs: 1, Sessions: 1, GameAnswers: 1, GamePlayers: 1, _PocLog: 1 };

  function l2() { try { return CacheService.getScriptCache(); } catch (e) { return null; } }
  function l2Ver(c, name, create) {
    var v = c.get('tv:' + name);
    if (!v && create) { v = String(Date.now()) + Math.floor(Math.random() * 1000); c.put('tv:' + name, v, 21600); }
    return v;
  }
  function l2Bump(name) {
    var c = l2();
    if (!c) return;
    try { c.put('tv:' + name, String(Date.now()) + Math.floor(Math.random() * 1000), 21600); } catch (e) { /* abaikan */ }
  }
  function l2Read(c, name, ver) {
    try {
      var meta = c.get('tb:' + name + ':' + ver + ':n');
      if (!meta) return null;
      var n = parseInt(meta, 10), keys = [];
      for (var i = 0; i < n; i++) keys.push('tb:' + name + ':' + ver + ':' + i);
      var got = c.getAll(keys), raw = '';
      for (var j = 0; j < n; j++) { var part = got[keys[j]]; if (part === undefined || part === null) return null; raw += part; }
      return JSON.parse(raw);
    } catch (e) { return null; }
  }
  function l2Write(c, name, ver, headers, rows) {
    try {
      var compact = { h: headers, r: rows.map(function (o) { var a = [o.__row]; for (var i = 0; i < headers.length; i++) a.push(o[headers[i]]); return a; }) };
      var raw = JSON.stringify(compact);
      var n = Math.ceil(raw.length / L2_CHUNK);
      if (n > L2_MAX_CHUNKS) return; // terlalu besar: tetap baca dari Sheets
      var put = {};
      for (var i = 0; i < n; i++) put['tb:' + name + ':' + ver + ':' + i] = raw.substring(i * L2_CHUNK, (i + 1) * L2_CHUNK);
      put['tb:' + name + ':' + ver + ':n'] = String(n);
      c.putAll(put, L2_TTL);
    } catch (e) { /* cache opsional */ }
  }

  function ss() {
    if (_ss) return _ss;
    var id = Util.getProp(PROP.SPREADSHEET_ID);
    if (!id) throw new AppError('NOT_CONFIGURED', 'Database belum disiapkan. Jalankan fungsi setup() di editor Apps Script.');
    _ss = SpreadsheetApp.openById(id);
    return _ss;
  }

  function sheet(name) {
    var sh = ss().getSheetByName(name);
    if (!sh) throw new AppError('NOT_CONFIGURED', 'Sheet "' + name + '" belum ada. Jalankan setup() ulang.');
    return sh;
  }

  function schemaOf(name) {
    var s = getSchema()[name];
    if (!s) throw new AppError('INTERNAL', 'Skema tidak dikenal: ' + name);
    return s;
  }

  function typeMap(name) {
    var map = {};
    schemaOf(name).columns.forEach(function (c) { map[c.name] = c.type; });
    return map;
  }

  function decode(value, type) {
    if (value === '' || value === null || value === undefined) {
      if (type === 'bool') return false;
      if (type === 'number') return null;
      if (type === 'json') return null;
      return '';
    }
    var s = String(value);
    if (s.charAt(0) === "'") s = s.substring(1);
    switch (type) {
      case 'number': var n = Number(s); return isNaN(n) ? null : n;
      case 'bool': return s === 'TRUE' || s === 'true' || s === '1';
      case 'json': try { return JSON.parse(s); } catch (e) { return null; }
      default: return s;
    }
  }

  function encode(value, type) {
    if (value === null || value === undefined) return '';
    switch (type) {
      case 'number': return value === '' ? '' : String(Number(value));
      case 'bool': return value ? 'TRUE' : 'FALSE';
      case 'json': return JSON.stringify(value);
      default: return Util.sanitizeCell(String(value));
    }
  }

  /** Muat seluruh isi sheet sekali per eksekusi. */
  function load(name) {
    if (_tableCache[name]) return _tableCache[name];
    var l2c = null, ver = null;
    if (!L2_SKIP[name] && schemaOf(name)) {
      l2c = l2();
      if (l2c) {
        ver = l2Ver(l2c, name, true);
        if (!_fresh) {
          var hit = l2Read(l2c, name, ver);
          if (hit) {
            var rowsHit = [], idxHit = {};
            for (var q = 0; q < hit.r.length; q++) {
              var o = {};
              for (var k = 0; k < hit.h.length; k++) o[hit.h[k]] = hit.r[q][k + 1];
              o.__row = hit.r[q][0];
              rowsHit.push(o);
              if (o.id) idxHit[o.id] = rowsHit.length - 1;
            }
            _tableCache[name] = { headers: hit.h, rows: rowsHit, rowIndexById: idxHit };
            return _tableCache[name];
          }
        }
      }
    }
    var sh = sheet(name);
    var lastRow = sh.getLastRow();
    var lastCol = sh.getLastColumn();
    var headers = lastCol > 0 ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
    var types = typeMap(name);
    var rows = [];
    var rowIndexById = {};
    if (lastRow > 1 && lastCol > 0) {
      var values = sh.getRange(2, 1, lastRow - 1, lastCol).getValues();
      for (var r = 0; r < values.length; r++) {
        var obj = {};
        for (var c = 0; c < headers.length; c++) {
          obj[headers[c]] = decode(values[r][c], types[headers[c]] || 'string');
        }
        obj.__row = r + 2;
        rows.push(obj);
        if (obj.id) rowIndexById[obj.id] = rows.length - 1;
      }
    }
    _tableCache[name] = { headers: headers, rows: rows, rowIndexById: rowIndexById };
    if (l2c && ver && !_fresh) l2Write(l2c, name, ver, headers, rows);
    return _tableCache[name];
  }

  function clean(obj) {
    var out = {};
    Object.keys(obj).forEach(function (k) { if (k !== '__row') out[k] = obj[k]; });
    return out;
  }

  function toRow(name, headers, obj) {
    var types = typeMap(name);
    return headers.map(function (h) { return encode(obj[h], types[h] || 'string'); });
  }

  return {
    /** Lupakan cache (dipakai setelah setup atau di uji). */
    reset: function () { _ss = null; _tableCache = {}; _hdrCache = {}; _fresh = true; },

    /** Awal setiap permintaan: kosongkan cache memori; baca boleh memakai cache lintas-permintaan. */
    beginRequest: function () { _ss = null; _tableCache = {}; _hdrCache = {}; _fresh = false; },

    /** Buang semua cache tabel (setelah setup/migrasi, atau bila Sheets diedit manual). */
    invalidateAll: function () {
      _tableCache = {}; _hdrCache = {};
      Object.keys(getSchema()).forEach(function (n) { l2Bump(n); });
    },

    spreadsheet: ss,
    sheet: sheet,

    /** Semua baris aktif (deleted_at kosong) kecuali includeDeleted. */
    all: function (name, opts) {
      var t = load(name);
      var includeDeleted = opts && opts.includeDeleted;
      return t.rows.filter(function (r) { return includeDeleted || !r.deleted_at; }).map(clean);
    },

    where: function (name, predicate, opts) {
      return this.all(name, opts).filter(predicate);
    },

    first: function (name, predicate, opts) {
      var rows = this.where(name, predicate, opts);
      return rows.length ? rows[0] : null;
    },

    byId: function (name, id, opts) {
      if (!id) return null;
      var t = load(name);
      var idx = t.rowIndexById[id];
      if (idx === undefined) return null;
      var r = t.rows[idx];
      if (r.deleted_at && !(opts && opts.includeDeleted)) return null;
      return clean(r);
    },

    /**
     * Sisipkan satu atau banyak baris sekaligus (satu panggilan setValues).
     * Mengisi id, created_at, created_by bila kolom tersedia.
     */
    insertMany: function (name, objs, actorId) {
      if (!objs.length) return [];
      var t = load(name);
      var sh = sheet(name);
      var now = Util.nowIso();
      var hasCol = function (c) { return t.headers.indexOf(c) !== -1; };
      var prepared = objs.map(function (o) {
        var row = {};
        Object.keys(o).forEach(function (k) { row[k] = o[k]; });
        if (!row.id) row.id = Util.uuid();
        if (hasCol('created_at') && !row.created_at) row.created_at = now;
        if (hasCol('created_by') && !row.created_by) row.created_by = actorId || '';
        if (hasCol('kegiatan_id') && !row.kegiatan_id && name !== 'Counters') row.kegiatan_id = Db.activeEventId();
        return row;
      });
      var start = sh.getLastRow() + 1;
      var matrix = prepared.map(function (o) { return toRow(name, t.headers, o); });
      sh.getRange(start, 1, matrix.length, t.headers.length).setValues(matrix);
      l2Bump(name);
      prepared.forEach(function (o, i) {
        var stored = {};
        t.headers.forEach(function (h) { stored[h] = decode(matrix[i][t.headers.indexOf(h)], typeMap(name)[h] || 'string'); });
        stored.__row = start + i;
        t.rows.push(stored);
        t.rowIndexById[stored.id] = t.rows.length - 1;
      });
      return prepared.map(function (o) { return Db.byId(name, o.id, { includeDeleted: true }); });
    },

    insert: function (name, obj, actorId) {
      return this.insertMany(name, [obj], actorId)[0];
    },

    /**
     * Tambah satu baris TANPA memuat seluruh isi sheet (untuk log yang terus tumbuh: audit, sesi).
     * Mengembalikan baris yang ditulis. Bila tabel sudah termuat di eksekusi ini, cache memori ikut diperbarui.
     */
    append: function (name, obj, actorId) {
      var sh = sheet(name);
      var headers = _hdrCache[name];
      if (!headers) {
        var lc = sh.getLastColumn();
        headers = lc > 0 ? sh.getRange(1, 1, 1, lc).getValues()[0].map(String) : [];
        _hdrCache[name] = headers;
      }
      var row = {};
      Object.keys(obj).forEach(function (k) { row[k] = obj[k]; });
      var has = function (c) { return headers.indexOf(c) !== -1; };
      if (!row.id) row.id = Util.uuid();
      if (has('created_at') && !row.created_at) row.created_at = Util.nowIso();
      if (has('created_by') && !row.created_by) row.created_by = actorId || '';
      if (has('kegiatan_id') && !row.kegiatan_id) row.kegiatan_id = Db.activeEventId();
      var start = sh.getLastRow() + 1;
      var types = typeMap(name);
      var cells = headers.map(function (h) { return encode(row[h], types[h] || 'string'); });
      sh.getRange(start, 1, 1, headers.length).setValues([cells]);
      l2Bump(name);
      var stored = { __row: start };
      headers.forEach(function (h, i) { stored[h] = decode(cells[i], types[h] || 'string'); });
      if (_tableCache[name]) {
        _tableCache[name].rows.push(stored);
        _tableCache[name].rowIndexById[stored.id] = _tableCache[name].rows.length - 1;
      }
      return clean(stored);
    },

    /** Ubah baris berdasarkan id. Menulis satu baris penuh (satu setValues). */
    update: function (name, id, patch, actorId) {
      var t = load(name);
      var idx = t.rowIndexById[id];
      if (idx === undefined) throw new AppError('NOT_FOUND', 'Data tidak ditemukan.');
      var current = t.rows[idx];
      var merged = {};
      Object.keys(current).forEach(function (k) { merged[k] = current[k]; });
      Object.keys(patch).forEach(function (k) { if (k !== 'id' && k !== '__row') merged[k] = patch[k]; });
      if (t.headers.indexOf('updated_at') !== -1) merged.updated_at = Util.nowIso();
      if (t.headers.indexOf('updated_by') !== -1 && actorId) merged.updated_by = actorId;
      var row = toRow(name, t.headers, merged);
      sheet(name).getRange(current.__row, 1, 1, t.headers.length).setValues([row]);
      l2Bump(name);
      var stored = { __row: current.__row };
      t.headers.forEach(function (h, i) { stored[h] = decode(row[i], typeMap(name)[h] || 'string'); });
      t.rows[idx] = stored;
      return clean(stored);
    },

    /** Kosongkan seluruh isi sheet (kecuali baris judul). Hanya untuk reset data uji; hasilnya tidak bisa dibatalkan. */
    purge: function (name) {
      var t = load(name);
      var n = t.rows.length;
      var sh = sheet(name);
      var last = sh.getLastRow();
      if (last > 1) sh.getRange(2, 1, last - 1, Math.max(t.headers.length, 1)).clearContent();
      _tableCache[name] = { headers: t.headers, rows: [], rowIndexById: {} };
      l2Bump(name);
      return n;
    },

    softDelete: function (name, id, actorId) {
      return this.update(name, id, { deleted_at: Util.nowIso() }, actorId);
    },

    /**
     * Nomor berurutan tanpa ganda. WAJIB dipanggil di dalam lock (aksi tulis).
     * @return {number} nomor berikutnya
     */
    nextCounter: function (jenis, kategori, tahun) {
      var key = function (r) { return r.jenis === jenis && r.kategori === (kategori || '') && String(r.tahun) === String(tahun || ''); };
      var row = this.first('Counters', key);
      if (!row) {
        this.insert('Counters', { jenis: jenis, kategori: kategori || '', tahun: tahun || '', nomor_terakhir: 1, updated_at: Util.nowIso(), kegiatan_id: '' });
        return 1;
      }
      var next = (row.nomor_terakhir || 0) + 1;
      this.update('Counters', row.id, { nomor_terakhir: next, updated_at: Util.nowIso() });
      return next;
    },

    /** ID kegiatan aktif (Settings.active_event_id). */
    activeEventId: function () {
      var s = this.first('Settings', function (r) { return r.key === 'active_event_id'; });
      return s ? s.value : '';
    },

    /**
     * Buat/lengkapi semua sheet sesuai skema. Aman dijalankan berulang:
     *  - sheet yang belum ada dibuat;
     *  - header kosong diisi;
     *  - kolom yang kurang ditambahkan di akhir;
     *  - tidak ada kolom/data yang dihapus atau digandakan.
     */
    /** Pastikan satu sheet ada (dibuat lewat initSchema bila belum): dipakai fitur baru agar tidak wajib menjalankan setup ulang. */
    ensureSheet: function (name) {
      if (ss().getSheetByName(name)) return false;
      this.initSchema();
      return true;
    },

    initSchema: function () {
      var book = ss();
      var schema = getSchema();
      var report = { created: [], columnsAdded: {}, unchanged: [], extraColumns: {} };
      Object.keys(schema).forEach(function (name) {
        var cols = schema[name].columns.map(function (c) { return c.name; });
        var sh = book.getSheetByName(name);
        if (!sh) {
          sh = book.insertSheet(name);
          report.created.push(name);
        }
        var lastCol = sh.getLastColumn();
        var existing = lastCol > 0 ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String).filter(function (h) { return h !== ''; }) : [];
        if (existing.length === 0) {
          sh.getRange(1, 1, 1, cols.length).setValues([cols]);
        } else {
          var missing = cols.filter(function (c) { return existing.indexOf(c) === -1; });
          var extra = existing.filter(function (c) { return cols.indexOf(c) === -1; });
          if (missing.length) {
            sh.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
            report.columnsAdded[name] = missing;
          } else if (report.created.indexOf(name) === -1) {
            report.unchanged.push(name);
          }
          if (extra.length) report.extraColumns[name] = extra;
        }
        var totalCols = Math.max(cols.length, sh.getLastColumn());
        sh.getRange(1, 1, sh.getMaxRows(), totalCols).setNumberFormat('@');
        sh.getRange(1, 1, 1, totalCols).setFontWeight('bold');
        sh.setFrozenRows(1);
      });
      // Hapus sheet bawaan kosong ("Sheet1"/"Lembar1") jika ada.
      book.getSheets().forEach(function (sh) {
        var n = sh.getName();
        if ((n === 'Sheet1' || n === 'Lembar1' || n === 'Lembar 1') && sh.getLastRow() === 0 && book.getSheets().length > 1) {
          book.deleteSheet(sh);
        }
      });
      _tableCache = {};
      Object.keys(schema).forEach(function (n) { l2Bump(n); });
      return report;
    }
  };
})();

/** Jalankan fungsi di dalam script lock agar penulisan tidak bentrok. */
function withLock(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(LIMITS.LOCK_WAIT_MS)) {
    throw new AppError('RATE_LIMITED', 'Server sedang sibuk. Coba lagi beberapa detik lagi.');
  }
  try {
    Db.reset(); // baca ulang data terbaru setelah mendapat kunci
    return fn();
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}

// ===================================================================== 04_Crypto.js
/**
 * 04_Crypto.js — Hash kata sandi.
 *
 * Skema: PBKDF2-HMAC-SHA256( HMAC-SHA256(password, PEPPER), salt, iterasi, 32 byte ).
 *  - Salt unik 16 byte per akun.
 *  - PEPPER rahasia di Script Properties: bocornya spreadsheet saja tidak cukup untuk menebak sandi.
 *  - Apps Script tidak menyediakan bcrypt/Argon2, jadi PBKDF2 dibangun dari HMAC bawaan.
 *  - Jumlah iterasi disimpan per akun, sehingga bisa dinaikkan kemudian (rehash saat login).
 */

var Crypto = {
  pepper: function () {
    var p = Util.getProp(PROP.PEPPER);
    if (!p) throw new AppError('NOT_CONFIGURED', 'PEPPER belum dibuat. Jalankan setup().');
    return p;
  },

  iterations: function () {
    var v = parseInt(Util.getProp(PROP.PBKDF2_ITER, String(DEFAULT_PBKDF2_ITER)), 10);
    return isNaN(v) || v < 1000 ? DEFAULT_PBKDF2_ITER : v;
  },

  newSalt: function () {
    var bytes = Util.randomBytes().slice(0, 16);
    return Utilities.base64Encode(bytes);
  },

  /** HMAC-SHA256 dengan input byte[] (bertanda, seperti Apps Script). */
  hmacBytes: function (valueBytes, keyBytes) {
    return Utilities.computeHmacSha256Signature(valueBytes, keyBytes);
  },

  /**
   * PBKDF2-HMAC-SHA256, satu blok (32 byte).
   * @param {number[]} passwordBytes
   * @param {number[]} saltBytes
   * @param {number} iterations
   * @return {number[]} 32 byte
   */
  pbkdf2: function (passwordBytes, saltBytes, iterations) {
    var block = saltBytes.concat([0, 0, 0, 1]); // INT(1) big-endian
    var u = Crypto.hmacBytes(block, passwordBytes);
    var result = u.slice();
    for (var i = 1; i < iterations; i++) {
      u = Crypto.hmacBytes(u, passwordBytes);
      for (var j = 0; j < result.length; j++) result[j] = result[j] ^ u[j];
    }
    return result;
  },

  /** @return {{hash:string, salt:string, iterations:number}} */
  hashPassword: function (password, saltB64, iterations) {
    var salt = saltB64 || Crypto.newSalt();
    var iter = iterations || Crypto.iterations();
    var peppered = Utilities.computeHmacSha256Signature(String(password), Crypto.pepper(), Utilities.Charset.UTF_8);
    var saltBytes = Utilities.base64Decode(salt);
    var dk = Crypto.pbkdf2(peppered, saltBytes, iter);
    return { hash: Utilities.base64Encode(dk), salt: salt, iterations: iter };
  },

  verifyPassword: function (password, user) {
    if (!user || !user.password_hash || !user.salt) return false;
    var h = Crypto.hashPassword(password, user.salt, user.iterations || LEGACY_PBKDF2_ITER);
    return Util.safeEqual(h.hash, user.password_hash);
  },

  /** Hash untuk OTP/tiket/token (bukan kata sandi): HMAC dengan pepper. */
  hmacHex: function (text) {
    return Util.bytesToHex(
      Utilities.computeHmacSha256Signature(String(text), Crypto.pepper(), Utilities.Charset.UTF_8)
    );
  },

  /** Validasi aturan kata sandi baru. */
  validateNewPassword: function (pw, phone) {
    var s = String(pw || '');
    if (s.length < LIMITS.PW_MIN_LEN) throw new AppError('BAD_REQUEST', 'Kata sandi minimal ' + LIMITS.PW_MIN_LEN + ' karakter.');
    if (s.length > 128) throw new AppError('BAD_REQUEST', 'Kata sandi terlalu panjang.');
    if (/^(.)\1+$/.test(s)) throw new AppError('BAD_REQUEST', 'Kata sandi tidak boleh satu karakter berulang.');
    var digits = s.replace(/\D/g, '');
    if (phone && digits.length >= 8 && (phone.indexOf(digits) !== -1 || ('0' + phone.substring(2)).indexOf(digits) !== -1)) {
      throw new AppError('BAD_REQUEST', 'Kata sandi tidak boleh memakai nomor telepon.');
    }
    var weak = ['12345678', 'password', 'katasandi', 'qwertyui', 'pkm3a2pkm', 'pkmuntara', 'admin123'];
    if (weak.indexOf(s.toLowerCase()) !== -1) throw new AppError('BAD_REQUEST', 'Kata sandi terlalu mudah ditebak.');
    return s;
  }
};

// ===================================================================== 05_Audit.js
/**
 * 05_Audit.js — Audit log aktivitas penting.
 * Jangan pernah memasukkan kata sandi, OTP, token, atau API key ke ringkasan.
 */

var Audit = {
  /**
   * @param {Object|null} ctx konteks pengguna (boleh null untuk aksi publik)
   * @param {string} aksi contoh: 'login', 'login_gagal', 'pengguna_dibuat'
   * @param {string} tabel
   * @param {string} recordId
   * @param {string} ringkasan
   */
  log: function (ctx, aksi, tabel, recordId, ringkasan) {
    try {
      Db.append('AuditLogs', {
        waktu: Util.nowIso(),
        user_id: ctx && ctx.user ? ctx.user.id : '',
        nama_user: ctx && ctx.member ? ctx.member.nama : '',
        aksi: aksi,
        tabel: tabel || '',
        record_id: recordId || '',
        ringkasan: Util.cleanText(ringkasan, 500),
        request_id: ctx && ctx.requestId ? ctx.requestId : ''
      });
    } catch (e) {
      console.error('Audit gagal: ' + e.message);
    }
  },

  list: function (limit) {
    var rows = Db.all('AuditLogs');
    rows.sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; });
    return rows.slice(0, limit || 100);
  }
};

// ===================================================================== 06_Permissions.js
/**
 * 06_Permissions.js — Peran, izin, dan pemeriksaan hak akses.
 *
 * Kode tingkat izin (Dokumen Induk bagian 6):
 *   K = kelola semua, D = kelola milik divisi sendiri, S = hanya milik sendiri,
 *   A = mengajukan, L = lihat. Tidak tercantum = tidak ada akses.
 * Izin tersimpan di Roles.permissions_json sebagai {modul: tingkat}, jadi Admin
 * bisa menyesuaikannya tanpa mengubah kode.
 */

var MODULES = ['pengaturan', 'pengguna', 'struktur', 'tugas', 'agenda', 'rundown', 'dokumen', 'keuangan',
  'peserta', 'konsumsi', 'operasional', 'materi', 'evaluasi', 'sertifikat', 'laporan', 'publikasi', 'audit', 'uji',
  'kegiatan', 'keputusan'];

/*
 * v1.3: ROLE SISTEM (hak akses aplikasi) dipisah dari JABATAN KEPANITIAAN (Members.jabatan).
 *  - Admin  = pengelola teknis: akun pengguna, pengaturan sistem, audit, uji. TIDAK menyetujui keuangan/laporan.
 *  - Ketua  = pemimpin kegiatan: identitas kegiatan ('kegiatan') dan keputusan ('keputusan': setujui pengeluaran,
 *             setujui/finalkan laporan, menerima eskalasi). TIDAK mengelola akun atau pengaturan sistem.
 *  - Jabatan "Ketua" di struktur panitia tidak memberi role apa pun; role diberikan Admin secara terpisah.
 * Satu orang boleh punya beberapa role (mis. Admin + Ketua). '*' (super) tetap didukung untuk role kustom lama.
 */
var ADMIN_PERMS = { pengaturan: 'K', pengguna: 'K', audit: 'K', uji: 'K', kegiatan: 'L', struktur: 'L', tugas: 'L', agenda: 'L',
  rundown: 'L', dokumen: 'L', operasional: 'L', peserta: 'L', konsumsi: 'L', materi: 'L', evaluasi: 'L', sertifikat: 'L', laporan: 'L', publikasi: 'L' };
var KETUA_PERMS = { kegiatan: 'K', keputusan: 'K', struktur: 'K', tugas: 'K', agenda: 'K', rundown: 'K', dokumen: 'K', keuangan: 'K',
  peserta: 'K', konsumsi: 'K', operasional: 'K', materi: 'K', evaluasi: 'K', sertifikat: 'K', laporan: 'K', publikasi: 'K',
  pengguna: 'L', pengaturan: 'L', audit: 'L', uji: 'L' };

/** Urutan prioritas role untuk menentukan "role utama" yang ditampilkan. */
var ROLE_PRIORITY = ['admin', 'ketua', 'wakil', 'sekretariat', 'bendahara', 'koordinator', 'anggota', 'editor_publikasi',
  'petugas_registrasi', 'petugas_konsumsi', 'operator_acara'];

/** Pilihan jabatan kepanitiaan standar (boleh diisi lain). */
var JABATAN_STANDAR = ['Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara', 'Koordinator Divisi', 'Anggota'];

var DEFAULT_ROLES = [
  { kode: 'admin', nama: 'Admin', deskripsi: 'Pengelola sistem: akun pengguna, pengaturan sistem, audit, dan uji. Tidak memutuskan keuangan/laporan.', sistem: true, sementara: false,
    perms: ADMIN_PERMS },
  { kode: 'ketua', nama: 'Ketua', deskripsi: 'Pemimpin kegiatan: kelola semua modul kegiatan, identitas kegiatan, dan keputusan (setujui pengeluaran & laporan). Tidak mengelola akun/pengaturan sistem.', sistem: true, sementara: false,
    perms: KETUA_PERMS },
  { kode: 'wakil', nama: 'Wakil Ketua', deskripsi: 'Memantau semua modul, kelola tugas/agenda/rundown', sistem: true, sementara: false,
    perms: { pengaturan: 'L', pengguna: 'L', kegiatan: 'L', struktur: 'L', tugas: 'K', agenda: 'K', rundown: 'K', dokumen: 'L', keuangan: 'L',
      operasional: 'K', peserta: 'L', konsumsi: 'L', materi: 'L', evaluasi: 'L', sertifikat: 'L', laporan: 'L', uji: 'L' } },
  { kode: 'sekretariat', nama: 'Sekretariat', deskripsi: 'Struktur, agenda, dokumen, peserta, evaluasi, sertifikat, laporan', sistem: true, sementara: false,
    perms: { pengaturan: 'L', pengguna: 'L', struktur: 'K', tugas: 'D', agenda: 'K', rundown: 'L', dokumen: 'K', keuangan: 'A',
      operasional: 'L', peserta: 'K', konsumsi: 'L', materi: 'L', evaluasi: 'K', sertifikat: 'K', laporan: 'K', uji: 'L' } },
  { kode: 'bendahara', nama: 'Bendahara', deskripsi: 'Kelola keuangan dan iuran', sistem: true, sementara: false,
    perms: { struktur: 'L', tugas: 'D', agenda: 'L', rundown: 'L', dokumen: 'L', keuangan: 'K', konsumsi: 'L', materi: 'L',
      operasional: 'L', laporan: 'D', uji: 'L' } },
  { kode: 'koordinator', nama: 'Koordinator Divisi', deskripsi: 'Kelola data milik divisinya', sistem: true, sementara: false,
    perms: { struktur: 'L', tugas: 'D', agenda: 'L', rundown: 'D', dokumen: 'D', keuangan: 'A', peserta: 'L', konsumsi: 'D',
      operasional: 'D', materi: 'D', evaluasi: 'L', laporan: 'L', uji: 'L' } },
  { kode: 'anggota', nama: 'Anggota', deskripsi: 'Tugas milik sendiri dan informasi umum', sistem: true, sementara: false,
    perms: { struktur: 'L', tugas: 'S', agenda: 'S', rundown: 'L', dokumen: 'L', keuangan: 'A', operasional: 'L', materi: 'S', uji: 'L' } },
  { kode: 'petugas_registrasi', nama: 'Petugas Registrasi (Hari-H)', deskripsi: 'Registrasi peserta pada tanggal acara', sistem: true, sementara: true,
    perms: { peserta: 'K' } },
  { kode: 'petugas_konsumsi', nama: 'Petugas Konsumsi (Hari-H)', deskripsi: 'Distribusi konsumsi pada tanggal acara', sistem: true, sementara: true,
    perms: { konsumsi: 'K', peserta: 'L' } },
  { kode: 'operator_acara', nama: 'Operator Acara/MC (Hari-H)', deskripsi: 'Menjalankan rundown pada tanggal acara', sistem: true, sementara: true,
    perms: { rundown: 'K', materi: 'L', agenda: 'L' } },
  { kode: 'editor_publikasi', nama: 'Editor Publikasi', deskripsi: 'Menyetujui konten publik', sistem: true, sementara: false,
    perms: { publikasi: 'K', materi: 'K' } }
];

var Perm = {
  /** Tambahkan peran bawaan yang belum ada (berdasarkan kode). Tidak menimpa peran yang sudah diubah Admin. */
  seedRoles: function (actorId) {
    var existing = Db.all('Roles').map(function (r) { return r.kode; });
    var toAdd = DEFAULT_ROLES.filter(function (r) { return existing.indexOf(r.kode) === -1; }).map(function (r) {
      return { kode: r.kode, nama: r.nama, deskripsi: r.deskripsi, permissions_json: r.perms, sistem: r.sistem, sementara: r.sementara };
    });
    Db.insertMany('Roles', toAdd, actorId || 'setup');
    return toAdd.map(function (r) { return r.kode; });
  },

  roleByKode: function (kode) {
    return Db.first('Roles', function (r) { return r.kode === kode; });
  },

  /** Peran aktif seorang anggota (memperhitungkan masa berlaku). */
  activeAssignments: function (memberId) {
    var now = Date.now();
    return Db.where('RoleAssignments', function (a) {
      if (a.member_id !== memberId) return false;
      if (a.berlaku_dari && new Date(a.berlaku_dari).getTime() > now) return false;
      if (a.berlaku_sampai && new Date(a.berlaku_sampai).getTime() < now) return false;
      return true;
    });
  },

  /**
   * Gabungkan izin semua peran aktif.
   * @return {{roles:Array, perms:Object<string,string[]>}}
   */
  resolve: function (memberId) {
    var perms = {};
    var roles = [];
    Perm.activeAssignments(memberId).forEach(function (a) {
      var role = Db.byId('Roles', a.role_id);
      if (!role) return;
      roles.push({ kode: role.kode, nama: role.nama, division_id: a.division_id || '' });
      var p = role.permissions_json || {};
      Object.keys(p).forEach(function (m) {
        perms[m] = perms[m] || [];
        if (perms[m].indexOf(p[m]) === -1) perms[m].push(p[m]);
      });
    });
    return { roles: Perm.sortRoles(roles), perms: perms };
  },

  /** true jika izin mencakup salah satu tingkat yang diminta pada modul. */
  has: function (perms, modul, levels) {
    if (perms['*'] && perms['*'].indexOf('K') !== -1) return true;
    var have = perms[modul] || [];
    for (var i = 0; i < levels.length; i++) if (have.indexOf(levels[i]) !== -1) return true;
    return false;
  },

  require: function (ctx, modul, levels) {
    if (!ctx || !Perm.has(ctx.perms, modul, levels)) {
      throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin untuk tindakan ini.');
    }
  },

  /** Role kustom lama dengan '*': K (akses penuh). Role bawaan v1.3 tidak memakainya. */
  isSuper: function (ctx) {
    return !!(ctx && ctx.perms['*'] && ctx.perms['*'].indexOf('K') !== -1);
  },

  /** Admin sistem = boleh mengelola akun pengguna. */
  isAdmin: function (ctx) {
    return !!ctx && Perm.has(ctx.perms, 'pengguna', ['K']);
  },

  /** Kewenangan keputusan Ketua (setujui pengeluaran, setujui/finalkan laporan, eskalasi). */
  isKetua: function (ctx) {
    return !!ctx && Perm.has(ctx.perms, 'keputusan', ['K']);
  },

  /** Urutkan role sesuai prioritas; elemen pertama = role utama. */
  sortRoles: function (roles) {
    var rank = function (k) { var i = ROLE_PRIORITY.indexOf(k); return i === -1 ? 99 : i; };
    return roles.slice().sort(function (a, b) { return rank(a.kode) - rank(b.kode); });
  },

  /**
   * Migrasi v1.3 (dijalankan setup, aman diulang):
   *  1. Role 'admin' bawaan lama ("Ketua/Admin", '*': K) diganti menjadi Admin sistem (izin terbatas).
   *     Bila Admin sudah mengubah izinnya sendiri, izin tidak disentuh (hanya namanya bila masih "Ketua/Admin").
   *  2. Role 'ketua' ditambahkan (lewat seedRoles).
   *  3. Pemegang role admin yang JABATAN-nya Ketua (akun pertama dari setup) diberi role 'ketua'
   *     agar kewenangan keputusannya tetap ada. Admin lain TIDAK otomatis menjadi Ketua; dicatat untuk ditinjau.
   *  4. Role bawaan lain mendapat izin modul baru 'kegiatan' bila belum ada (tidak menimpa izin lain).
   * Akun, kata sandi, sesi, dan data tidak diubah; cache izin dibersihkan agar izin baru langsung berlaku.
   */
  migrateRoles: function () {
    var out = { diubah: [], ketuaDitambahkan: [], perluDitinjau: [] };
    var admin = Perm.roleByKode('admin');
    if (admin) {
      var patch = {};
      var p = admin.permissions_json || {};
      var keys = Object.keys(p);
      if (keys.length === 1 && p['*'] === 'K') patch.permissions_json = ADMIN_PERMS;
      if (admin.nama === 'Ketua/Admin') { patch.nama = 'Admin'; patch.deskripsi = DEFAULT_ROLES[0].deskripsi; }
      if (Object.keys(patch).length) { Db.update('Roles', admin.id, patch, 'migrasi-1.3'); out.diubah.push('admin'); }
    }
    Perm.seedRoles('migrasi-1.3');
    var ketua = Perm.roleByKode('ketua');
    var wakil = Perm.roleByKode('wakil');
    if (wakil && wakil.permissions_json && !wakil.permissions_json.kegiatan) {
      var wp = JSON.parse(JSON.stringify(wakil.permissions_json)); wp.kegiatan = 'L';
      Db.update('Roles', wakil.id, { permissions_json: wp }, 'migrasi-1.3'); out.diubah.push('wakil');
    }
    if (admin && ketua) {
      Db.where('RoleAssignments', function (a) { return a.role_id === admin.id; }).forEach(function (a) {
        var m = Db.byId('Members', a.member_id);
        if (!m) return;
        var punyaKetua = Db.first('RoleAssignments', function (x) { return x.member_id === m.id && x.role_id === ketua.id; });
        if (punyaKetua) return;
        if (String(m.jabatan || '').trim().toLowerCase() === 'ketua') {
          Db.insert('RoleAssignments', { member_id: m.id, role_id: ketua.id, division_id: '' }, 'migrasi-1.3');
          out.ketuaDitambahkan.push(m.nama);
        } else {
          out.perluDitinjau.push(m.nama);
        }
      });
    }
    // v1.4.1: Editor Publikasi harus bisa MENGUBAH status materi/dokumentasi menjadi Publik (dulu hanya melihat, sehingga
    // hanya Ketua/Admin yang bisa). Hanya diubah bila izinnya masih persis bawaan lama; izin yang sudah disesuaikan tidak disentuh.
    var edp = Perm.roleByKode('editor_publikasi');
    if (edp && edp.permissions_json && edp.permissions_json.materi === 'L' && edp.permissions_json.publikasi === 'K' && Object.keys(edp.permissions_json).length === 2) {
      Db.update('Roles', edp.id, { permissions_json: { publikasi: 'K', materi: 'K' } }, 'migrasi-1.4.1'); out.diubah.push('editor_publikasi');
    }
    Db.all('Members').forEach(function (m) { Auth.invalidatePerms(m.id); });
    if (out.diubah.length || out.ketuaDitambahkan.length || out.perluDitinjau.length) {
      Audit.log(null, 'migrasi_role_1_3', 'Roles', '', 'Role diubah: ' + (out.diubah.join(', ') || '-') +
        '; role Ketua ditambahkan untuk: ' + (out.ketuaDitambahkan.join(', ') || '-') +
        '; Admin tanpa jabatan Ketua (tinjau, tidak diberi role Ketua): ' + (out.perluDitinjau.join(', ') || '-'));
    }
    return out;
  }
};

// ===================================================================== 07_Auth.js
/**
 * 07_Auth.js — Login, sesi, ganti kata sandi, lupa kata sandi (OTP WhatsApp).
 */

var GENERIC_LOGIN_ERROR = 'Nomor telepon atau kata sandi salah.';
var OTP_GENERIC_MESSAGE = 'Jika nomor terdaftar dan aktif, kode OTP akan dikirim lewat WhatsApp dalam 1 menit. ' +
  'Jika kode tidak datang, hubungi Admin untuk reset kata sandi manual.';

var Auth = {
  cache: function () { return CacheService.getScriptCache(); },

  publicUser: function (user, member, resolved) {
    return {
      id: user.id,
      member_id: user.member_id,
      nomor_akun: user.nomor_akun,
      phone: user.phone_e164,
      status: user.status,
      must_change_pw: !!user.must_change_pw,
      nama: member ? member.nama : '',
      jabatan: member ? member.jabatan : '',
      division_id: member ? member.division_id : '',
      roles: resolved ? resolved.roles : [],
      perms: resolved ? resolved.perms : {}
    };
  },

  permsFor: function (memberId) {
    var key = 'perm:' + memberId;
    var cached = Auth.cache().get(key);
    if (cached) return JSON.parse(cached);
    var resolved = Perm.resolve(memberId);
    Auth.cache().put(key, JSON.stringify(resolved), 300);
    return resolved;
  },

  invalidatePerms: function (memberId) {
    Auth.cache().remove('perm:' + memberId);
  },

  /** Bangun konteks pengguna dari token sesi. */
  context: function (token, requestId) {
    if (!token || typeof token !== 'string' || token.length < 20) {
      throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid. Silakan masuk kembali.');
    }
    var tokenHash = Util.sha256Hex(token);
    var sessKey = 'sess:' + tokenHash;
    var cached = Auth.cache().get(sessKey);
    var sess = cached ? JSON.parse(cached) : null;
    if (!sess) {
      var row = Db.first('Sessions', function (s) { return s.token_hash === tokenHash; });
      if (!row || row.revoked_at || Util.isPast(row.expires_at)) {
        throw new AppError('UNAUTHENTICATED', 'Sesi berakhir. Silakan masuk kembali.');
      }
      sess = { id: row.id, user_id: row.user_id, expires_at: row.expires_at };
      Auth.cache().put(sessKey, JSON.stringify(sess), LIMITS.SESSION_CACHE_SEC);
    }
    if (Util.isPast(sess.expires_at)) throw new AppError('UNAUTHENTICATED', 'Sesi berakhir. Silakan masuk kembali.');
    var user = Db.byId('Users', sess.user_id);
    if (!user || user.status !== 'aktif') {
      Auth.cache().remove(sessKey);
      throw new AppError('UNAUTHENTICATED', 'Akun tidak aktif. Hubungi Admin.');
    }
    var member = Db.byId('Members', user.member_id);
    var resolved = Auth.permsFor(user.member_id);
    return {
      user: user, member: member, perms: resolved.perms, roles: resolved.roles,
      sessionId: sess.id, tokenHash: tokenHash, requestId: requestId || ''
    };
  },

  createSession: function (user, deviceLabel) {
    var token = Util.randomToken();
    var now = new Date();
    Db.append('Sessions', {
      user_id: user.id,
      token_hash: Util.sha256Hex(token),
      device_label: Util.cleanText(deviceLabel, 120),
      created_at: now.toISOString(),
      last_seen_at: now.toISOString(),
      expires_at: Util.addMinutes(now, LIMITS.SESSION_DAYS * 24 * 60).toISOString(),
      revoked_at: ''
    });
    return token;
  },

  /** Cabut sesi pengguna. exceptSessionId = sesi yang tetap dipertahankan. */
  revokeSessions: function (userId, exceptSessionId) {
    var now = Util.nowIso();
    var count = 0;
    Db.where('Sessions', function (s) { return s.user_id === userId && !s.revoked_at && s.id !== exceptSessionId; })
      .forEach(function (s) {
        Db.update('Sessions', s.id, { revoked_at: now });
        Auth.cache().remove('sess:' + s.token_hash);
        count++;
      });
    return count;
  },

  findUserByPhone: function (phone) {
    return Db.first('Users', function (u) { return u.phone_e164 === phone; });
  },

  // ------------------------------------------------------------------ aksi

  login: function (data) {
    var phone = Util.normalizePhone(data.phone);
    var password = String(data.password || '');
    if (!password) throw new AppError('BAD_REQUEST', 'Kata sandi wajib diisi.');
    var user = Auth.findUserByPhone(phone);
    if (!user) {
      // Tetap hitung hash agar waktu respons mirip dengan nomor terdaftar.
      Crypto.hashPassword(password, 'AAAAAAAAAAAAAAAAAAAAAA==', Crypto.iterations());
      throw new AppError('UNAUTHENTICATED', GENERIC_LOGIN_ERROR);
    }
    if (user.locked_until && !Util.isPast(user.locked_until)) {
      throw new AppError('RATE_LIMITED', 'Terlalu banyak percobaan salah. Akun terkunci sementara, coba lagi dalam ' + LIMITS.LOCK_MINUTES + ' menit.');
    }
    var ok = Crypto.verifyPassword(password, user);
    if (!ok) {
      var fails = (user.failed_count || 0) + 1;
      var patch = { failed_count: fails };
      if (fails >= LIMITS.LOGIN_MAX_FAIL) {
        patch.failed_count = 0;
        patch.locked_until = Util.addMinutes(new Date(), LIMITS.LOCK_MINUTES).toISOString();
      }
      Db.update('Users', user.id, patch);
      Audit.log({ user: user }, 'login_gagal', 'Users', user.id, 'Percobaan ke-' + fails + (patch.locked_until ? ', akun dikunci sementara' : ''));
      throw new AppError('UNAUTHENTICATED', GENERIC_LOGIN_ERROR);
    }
    if (user.status !== 'aktif') {
      throw new AppError('FORBIDDEN', 'Akun dinonaktifkan. Hubungi Admin.');
    }
    if (user.must_change_pw && user.temp_pw_expires_at && Util.isPast(user.temp_pw_expires_at)) {
      throw new AppError('FORBIDDEN', 'Kata sandi awal sudah kedaluwarsa. Minta Admin membuat kata sandi awal baru.');
    }
    var patchOk = { failed_count: 0, locked_until: '', last_login_at: Util.nowIso() };
    // Samakan iterasi hash dengan pengaturan (naik atau turun). Turun = login berikutnya jauh lebih cepat.
    if (!user.must_change_pw && (user.iterations || 0) !== Crypto.iterations()) {
      var h = Crypto.hashPassword(password);
      patchOk.password_hash = h.hash; patchOk.salt = h.salt; patchOk.iterations = h.iterations;
    }
    user = Db.update('Users', user.id, patchOk);
    var label = Util.cleanText(data.deviceLabel || data.device, 80);
    var token = Auth.createSession(user, label);
    var member = Db.byId('Members', user.member_id);
    var resolved = Perm.resolve(user.member_id);
    Audit.log({ user: user, member: member }, 'login', 'Users', user.id, 'Masuk dari ' + label);
    return { token: token, user: Auth.publicUser(user, member, resolved) };
  },

  me: function (ctx) {
    return Auth.publicUser(ctx.user, ctx.member, { roles: ctx.roles, perms: ctx.perms });
  },

  logout: function (ctx) {
    Db.update('Sessions', ctx.sessionId, { revoked_at: Util.nowIso() });
    Auth.cache().remove('sess:' + ctx.tokenHash);
    return { loggedOut: true };
  },

  logoutAll: function (ctx) {
    var n = Auth.revokeSessions(ctx.user.id, null);
    Audit.log(ctx, 'keluar_semua_perangkat', 'Sessions', ctx.user.id, n + ' sesi dicabut');
    return { revoked: n };
  },

  changePassword: function (ctx, data) {
    var oldPw = String(data.oldPassword || '');
    if (!Crypto.verifyPassword(oldPw, ctx.user)) throw new AppError('BAD_REQUEST', 'Kata sandi lama salah.');
    var newPw = Crypto.validateNewPassword(data.newPassword, ctx.user.phone_e164);
    if (newPw === oldPw) throw new AppError('BAD_REQUEST', 'Kata sandi baru harus berbeda dari yang lama.');
    var h = Crypto.hashPassword(newPw);
    Db.update('Users', ctx.user.id, {
      password_hash: h.hash, salt: h.salt, iterations: h.iterations,
      must_change_pw: false, temp_pw_expires_at: '', password_changed_at: Util.nowIso()
    }, ctx.user.id);
    var revoked = Auth.revokeSessions(ctx.user.id, ctx.sessionId);
    Audit.log(ctx, 'ganti_kata_sandi', 'Users', ctx.user.id, revoked + ' sesi lain dicabut');
    return { changed: true, otherSessionsRevoked: revoked };
  },

  listSessions: function (ctx) {
    return Db.where('Sessions', function (s) { return s.user_id === ctx.user.id && !s.revoked_at && !Util.isPast(s.expires_at); })
      .map(function (s) {
        return { id: s.id, device_label: s.device_label, created_at: s.created_at, current: s.id === ctx.sessionId };
      });
  },

  // ---------------------------------------------------------- lupa sandi

  requestOtp: function (data) {
    var phone = Util.normalizePhone(data.phone);
    var result = { message: OTP_GENERIC_MESSAGE };

    // Batas permintaan berlaku untuk semua nomor (terdaftar atau tidak),
    // agar pesan batas tidak membocorkan nomor mana yang terdaftar.
    var cache = Auth.cache();
    if (cache.get('otpwait:' + phone)) {
      throw new AppError('RATE_LIMITED', 'Tunggu ' + LIMITS.OTP_RESEND_SEC + ' detik sebelum meminta kode baru.');
    }
    var hourCount = parseInt(cache.get('otphour:' + phone) || '0', 10);
    if (hourCount >= LIMITS.OTP_MAX_PER_HOUR) {
      throw new AppError('RATE_LIMITED', 'Batas permintaan kode tercapai. Coba lagi dalam 1 jam atau hubungi Admin.');
    }
    cache.put('otpwait:' + phone, '1', LIMITS.OTP_RESEND_SEC);
    cache.put('otphour:' + phone, String(hourCount + 1), 3600);

    var user = Auth.findUserByPhone(phone);
    if (!user || user.status !== 'aktif') return result;

    var recent = Db.where('OtpRequests', function (r) {
      return r.phone_e164 === phone && r.purpose === 'reset' && !r.used_at;
    });
    // Nonaktifkan OTP lama yang belum dipakai.
    recent.forEach(function (r) { if (!r.used_at) Db.update('OtpRequests', r.id, { used_at: 'diganti' }); });

    var otp = Util.randomOtp();
    var id = Util.uuid();
    var req = Db.insert('OtpRequests', {
      id: id, phone_e164: phone, user_id: user.id, purpose: 'reset',
      otp_hash: Crypto.hmacHex(id + ':' + otp),
      expires_at: Util.addMinutes(new Date(), LIMITS.OTP_TTL_MIN).toISOString(),
      attempts: 0, used_at: '', send_status: 'mengirim'
    });
    var text = 'Kode OTP ' + APP.NAME + ': ' + otp + '\n' +
      'Berlaku ' + LIMITS.OTP_TTL_MIN + ' menit. Jangan berikan kode ini kepada siapa pun, termasuk panitia.';
    var send = Mpwa.send(phone, text, 'otp_reset', { secret: true, userId: user.id });
    Db.update('OtpRequests', req.id, {
      send_status: send.ok ? 'terkirim' : 'gagal',
      provider_response: Util.cleanText(send.summary, 300)
    });
    Audit.log({ user: user }, send.ok ? 'otp_dikirim' : 'otp_gagal_kirim', 'OtpRequests', req.id, send.summary);
    return result;
  },

  verifyOtp: function (data) {
    var phone = Util.normalizePhone(data.phone);
    var code = String(data.code || '').replace(/\D/g, '');
    if (code.length !== 6) throw new AppError('BAD_REQUEST', 'Kode OTP terdiri dari 6 angka.');
    var candidates = Db.where('OtpRequests', function (r) {
      return r.phone_e164 === phone && r.purpose === 'reset' && !r.used_at;
    }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
    var req = candidates[0];
    var invalid = new AppError('BAD_REQUEST', 'Kode OTP salah atau sudah kedaluwarsa.');
    if (!req || Util.isPast(req.expires_at)) throw invalid;
    if ((req.attempts || 0) >= LIMITS.OTP_MAX_ATTEMPTS) {
      throw new AppError('RATE_LIMITED', 'Terlalu banyak percobaan. Minta kode OTP baru.');
    }
    if (!Util.safeEqual(Crypto.hmacHex(req.id + ':' + code), req.otp_hash)) {
      var attempts = (req.attempts || 0) + 1;
      Db.update('OtpRequests', req.id, { attempts: attempts, used_at: attempts >= LIMITS.OTP_MAX_ATTEMPTS ? 'terlalu_banyak_percobaan' : '' });
      throw invalid;
    }
    var ticket = Util.randomToken();
    Db.update('OtpRequests', req.id, {
      used_at: Util.nowIso(),
      ticket_hash: Util.sha256Hex(ticket),
      ticket_expires_at: Util.addMinutes(new Date(), LIMITS.RESET_TICKET_MIN).toISOString()
    });
    return { ticket: ticket, expiresInMinutes: LIMITS.RESET_TICKET_MIN };
  },

  resetPassword: function (data) {
    var ticket = String(data.ticket || '');
    if (ticket.length < 20) throw new AppError('BAD_REQUEST', 'Tiket reset tidak valid.');
    var th = Util.sha256Hex(ticket);
    var req = Db.first('OtpRequests', function (r) { return r.ticket_hash === th; });
    if (!req || req.ticket_used_at || Util.isPast(req.ticket_expires_at)) {
      throw new AppError('BAD_REQUEST', 'Tiket reset sudah kedaluwarsa. Ulangi dari awal.');
    }
    var user = Db.byId('Users', req.user_id);
    if (!user || user.status !== 'aktif') throw new AppError('FORBIDDEN', 'Akun tidak aktif. Hubungi Admin.');
    var newPw = Crypto.validateNewPassword(data.newPassword, user.phone_e164);
    var h = Crypto.hashPassword(newPw);
    Db.update('Users', user.id, {
      password_hash: h.hash, salt: h.salt, iterations: h.iterations, must_change_pw: false,
      temp_pw_expires_at: '', failed_count: 0, locked_until: '', password_changed_at: Util.nowIso()
    });
    Db.update('OtpRequests', req.id, { ticket_used_at: Util.nowIso() });
    var revoked = Auth.revokeSessions(user.id, null);
    Audit.log({ user: user }, 'reset_sandi_otp', 'Users', user.id, revoked + ' sesi dicabut');
    return { reset: true };
  }
};

// ===================================================================== 08_Mpwa.js
/**
 * 08_Mpwa.js — Integrasi WhatsApp Gateway MPWA.
 *
 * STATUS: BELUM TERHUBUNG sampai Script Properties diisi dan uji kirim berhasil.
 *
 * Endpoint dan nama parameter TIDAK ditanam di kode, karena dokumentasi API MPWA
 * berada di dalam dashboard (perlu login). Isi dari menu "API Docs" di dashboard MPWA:
 *   MPWA_BASE_URL     contoh: https://mpwa.troyarya.my.id
 *   MPWA_SEND_PATH    path endpoint kirim pesan teks, persis seperti di API Docs
 *   MPWA_API_KEY      API key dari dashboard (rahasia)
 *   MPWA_SENDER       nomor pengirim yang terhubung, format 62xxxx
 *   MPWA_BODY_FORMAT  json (bawaan) atau form, sesuai API Docs
 *   MPWA_PARAM_MAP    opsional, JSON nama parameter bila berbeda dari bawaan:
 *                     {"api_key":"api_key","sender":"sender","number":"number","message":"message"}
 *
 * Pesan hanya dianggap TERKIRIM bila HTTP 2xx DAN respons JSON menyatakan sukses
 * (status true/"success" atau success true). Selain itu dianggap GAGAL.
 */

var Mpwa = {
  config: function () {
    var base = (Util.getProp(PROP.MPWA_BASE_URL, '') || '').replace(/\/+$/, '');
    var path = Util.getProp(PROP.MPWA_SEND_PATH, '') || '';
    var mapRaw = Util.getProp(PROP.MPWA_PARAM_MAP, '');
    var map = { api_key: 'api_key', sender: 'sender', number: 'number', message: 'message' };
    if (mapRaw) {
      try {
        var custom = JSON.parse(mapRaw);
        Object.keys(custom).forEach(function (k) { map[k] = custom[k]; });
      } catch (e) { /* abaikan, pakai bawaan */ }
    }
    return {
      baseUrl: base,
      path: path ? (path.charAt(0) === '/' ? path : '/' + path) : '',
      apiKey: Util.getProp(PROP.MPWA_API_KEY, ''),
      sender: Util.getProp(PROP.MPWA_SENDER, ''),
      format: (Util.getProp(PROP.MPWA_BODY_FORMAT, 'json') || 'json').toLowerCase(),
      map: map
    };
  },

  /** Status konfigurasi tanpa membuka nilai rahasia. */
  status: function () {
    var c = Mpwa.config();
    var missing = [];
    if (!c.baseUrl) missing.push('MPWA_BASE_URL');
    if (!c.path) missing.push('MPWA_SEND_PATH');
    if (!c.apiKey) missing.push('MPWA_API_KEY');
    if (!c.sender) missing.push('MPWA_SENDER');
    return {
      configured: missing.length === 0,
      missing: missing,
      baseUrl: c.baseUrl,
      path: c.path,
      sender: c.sender ? Util.maskPhone(c.sender) : '',
      format: c.format
    };
  },

  /** Tafsirkan respons penyedia. */
  isSuccess: function (httpCode, body) {
    if (httpCode < 200 || httpCode >= 300 || !body) return false;
    var s = body.status;
    return s === true || s === 'true' || s === 'success' || body.success === true;
  },

  /**
   * Kirim pesan teks.
   * @param {string} phone 62xxxx
   * @param {string} text
   * @param {string} purpose contoh: otp_reset, uji_mpwa
   * @param {{secret?:boolean,userId?:string}} opts secret=true -> isi pesan tidak dicatat
   * @return {{ok:boolean, httpCode:number, summary:string, providerMessage:string}}
   */
  send: function (phone, text, purpose, opts) {
    opts = opts || {};
    var st = Mpwa.status();
    var log = Db.insert('MessageQueue', {
      user_id: opts.userId || '',
      phone_e164: phone,
      kanal: 'whatsapp',
      tujuan: purpose,
      isi_ringkas: opts.secret ? '[isi disembunyikan]' : Util.cleanText(text, 120),
      status: 'mengirim',
      percobaan: 1,
      created_at: Util.nowIso()
    });
    if (!st.configured) {
      var summaryNc = 'BELUM TERHUBUNG: isi ' + st.missing.join(', ') + ' di Script Properties.';
      Db.update('MessageQueue', log.id, { status: 'gagal', respons_provider: summaryNc });
      return { ok: false, httpCode: 0, summary: summaryNc, providerMessage: '' };
    }
    var c = Mpwa.config();
    var payload = {};
    payload[c.map.api_key] = c.apiKey;
    payload[c.map.sender] = c.sender;
    payload[c.map.number] = phone;
    payload[c.map.message] = text;
    var options = { method: 'post', muteHttpExceptions: true, followRedirects: true };
    if (c.format === 'form') {
      options.payload = payload;
    } else {
      options.contentType = 'application/json';
      options.payload = JSON.stringify(payload);
    }
    var httpCode = 0, raw = '', body = null, errMsg = '';
    try {
      var res = UrlFetchApp.fetch(c.baseUrl + c.path, options);
      httpCode = res.getResponseCode();
      raw = res.getContentText() || '';
      try { body = JSON.parse(raw); } catch (e) { body = null; }
    } catch (e) {
      errMsg = e.message;
    }
    var ok = Mpwa.isSuccess(httpCode, body);
    var providerMessage = body ? String(body.msg || body.message || body.status || '') : '';
    var summary = ok
      ? 'Terkirim (HTTP ' + httpCode + ')' + (providerMessage ? ': ' + providerMessage : '')
      : 'Gagal' + (httpCode ? ' (HTTP ' + httpCode + ')' : '') + ': ' + (errMsg || providerMessage || Util.cleanText(raw, 150) || 'respons tidak dikenali');
    // Pastikan API key tidak ikut tercatat.
    var safeRaw = Util.cleanText(raw, 300).split(c.apiKey).join('***');
    Db.update('MessageQueue', log.id, {
      status: ok ? 'terkirim' : 'gagal',
      http_code: httpCode,
      respons_provider: safeRaw || errMsg,
      terkirim_at: ok ? Util.nowIso() : ''
    });
    return { ok: ok, httpCode: httpCode, summary: summary.split(c.apiKey).join('***'), providerMessage: providerMessage };
  }
};

// ===================================================================== 09_Users.js
/**
 * 09_Users.js — Manajemen akun panitia oleh Admin sistem. Role sistem (hak akses) terpisah dari jabatan kepanitiaan.
 * Tidak ada pendaftaran publik. Kata sandi awal hanya ditampilkan sekali.
 */

var Users = {
  STATUS: ['aktif', 'nonaktif'],

  /** Gabungkan Users + Members + peran untuk ditampilkan. Tanpa field rahasia. */
  list: function () {
    var members = {};
    Db.all('Members').forEach(function (m) { members[m.id] = m; });
    var divisions = {};
    Db.all('Divisions').forEach(function (d) { divisions[d.id] = d.nama; });
    var roles = {};
    Db.all('Roles').forEach(function (r) { roles[r.id] = r; });
    var assignments = Db.all('RoleAssignments');
    return Db.all('Users').map(function (u) {
      var m = members[u.member_id] || {};
      var userRoles = Perm.sortRoles(assignments.filter(function (a) { return a.member_id === u.member_id; }).map(function (a) {
        var r = roles[a.role_id];
        return r ? { assignment_id: a.id, kode: r.kode, nama: r.nama, sementara: !!r.sementara, berlaku_sampai: a.berlaku_sampai } : null;
      }).filter(Boolean));
      return {
        id: u.id,
        member_id: u.member_id,
        nomor_akun: u.nomor_akun,
        nama: m.nama || '',
        nim: m.nim || '',
        phone: u.phone_e164,
        division_id: m.division_id || '',
        divisi: divisions[m.division_id] || '',
        jabatan: m.jabatan || '',
        status: u.status,
        must_change_pw: !!u.must_change_pw,
        terkunci: !!(u.locked_until && !Util.isPast(u.locked_until)),
        last_login_at: u.last_login_at,
        roles: userRoles
      };
    }).sort(function (a, b) { return a.nomor_akun < b.nomor_akun ? -1 : 1; });
  },

  tempPasswordFields: function () {
    var temp = Util.randomPassword();
    var h = Crypto.hashPassword(temp);
    return {
      temp: temp,
      fields: {
        password_hash: h.hash, salt: h.salt, iterations: h.iterations, must_change_pw: true,
        temp_pw_expires_at: Util.addMinutes(new Date(), LIMITS.TEMP_PW_HOURS * 60).toISOString(),
        failed_count: 0, locked_until: ''
      }
    };
  },

  validateDivision: function (divisionId) {
    if (!divisionId) return '';
    if (!Db.byId('Divisions', divisionId)) throw new AppError('BAD_REQUEST', 'Divisi tidak ditemukan.');
    return divisionId;
  },

  /**
   * Buat anggota + akun + peran. Dipakai Admin dan setup() (akun Admin pertama).
   * @return {{user:Object, member:Object, tempPassword:string}}
   */
  createAccount: function (actor, data) {
    var nama = Util.requireText(data.nama, 'Nama', 120);
    var phone = Util.normalizePhone(data.phone);
    if (Auth.findUserByPhone(phone)) throw new AppError('CONFLICT', 'Nomor telepon sudah dipakai akun lain.');
    var roles = Users.parseRoles(data);
    var divisionId = Users.validateDivision(data.division_id);
    var actorId = actor && actor.user ? actor.user.id : 'setup';

    var member = Db.insert('Members', {
      nama: nama,
      nim: Util.cleanText(data.nim, 30),
      phone_e164: phone,
      division_id: divisionId,
      jabatan: Util.cleanText(data.jabatan, 80),
      status: 'aktif'
    }, actorId);
    var nomor = Db.nextCounter('akun', '', '');
    var tp = Users.tempPasswordFields();
    var userObj = { member_id: member.id, phone_e164: phone, nomor_akun: 'PKM-' + Util.pad(nomor, 3), status: 'aktif' };
    Object.keys(tp.fields).forEach(function (k) { userObj[k] = tp.fields[k]; });
    var user = Db.insert('Users', userObj, actorId);
    roles.forEach(function (role) { Db.insert('RoleAssignments', { member_id: member.id, role_id: role.id, division_id: divisionId }, actorId); });
    Audit.log(actor, 'pengguna_dibuat', 'Users', user.id, user.nomor_akun + ' ' + nama + ' · role: ' + roles.map(function (r) { return r.nama; }).join(' + ') +
      (member.jabatan ? ' · jabatan: ' + member.jabatan : ''));
    return { user: user, member: member, tempPassword: tp.temp };
  },

  /**
   * NIM anggota panitia (wajib untuk akun baru, dipakai di sertifikat panitia).
   * Format dibuat longgar (huruf, angka, titik, garis, garis miring; 5-30 karakter) karena format NIM kampus tidak diasumsikan.
   * Satu NIM tidak boleh dipakai dua anggota.
   */
  checkNim: function (value, exceptMemberId) {
    var nim = Util.cleanText(value, 30);
    if (!nim) throw new AppError('BAD_REQUEST', 'NIM wajib diisi.');
    if (!/^[A-Za-z0-9.\/-]{5,30}$/.test(nim)) throw new AppError('BAD_REQUEST', 'NIM hanya berisi huruf, angka, titik, garis, atau garis miring (5-30 karakter).');
    var dup = Db.first('Members', function (m) { return m.id !== exceptMemberId && String(m.nim || '').toLowerCase() === nim.toLowerCase(); });
    if (dup) throw new AppError('CONFLICT', 'NIM sudah dipakai anggota lain (' + dup.nama + ').');
    return nim;
  },

  create: function (ctx, data) {
    data.nim = Users.checkNim(data.nim, '');
    var r = Users.createAccount(ctx, data);
    return {
      id: r.user.id,
      nomor_akun: r.user.nomor_akun,
      nama: r.member.nama,
      nim: r.member.nim,
      phone: r.user.phone_e164,
      tempPassword: r.tempPassword,
      tempPasswordExpiresHours: LIMITS.TEMP_PW_HOURS
    };
  },

  update: function (ctx, data) {
    var user = Db.byId('Users', data.id);
    if (!user) throw new AppError('NOT_FOUND', 'Akun tidak ditemukan.');
    var member = Db.byId('Members', user.member_id);
    var patch = {};
    if (data.nama !== undefined) patch.nama = Util.requireText(data.nama, 'Nama', 120);
    if (data.nim !== undefined) patch.nim = Users.checkNim(data.nim, member.id);
    if (data.jabatan !== undefined) patch.jabatan = Util.cleanText(data.jabatan, 80);
    var before = { nama: member.nama, jabatan: member.jabatan || '' };
    if (data.division_id !== undefined) patch.division_id = Users.validateDivision(data.division_id);
    if (data.phone !== undefined) {
      var phone = Util.normalizePhone(data.phone);
      var other = Auth.findUserByPhone(phone);
      if (other && other.id !== user.id) throw new AppError('CONFLICT', 'Nomor telepon sudah dipakai akun lain.');
      if (phone !== user.phone_e164) {
        Db.update('Users', user.id, { phone_e164: phone }, ctx.user.id);
        patch.phone_e164 = phone;
      }
    }
    if (Object.keys(patch).length) Db.update('Members', member.id, patch, ctx.user.id);
    var roleChange = (data.role_kodes || data.role_kode) ? Users.setRoles(ctx, member.id, Users.parseRoles(data), patch.division_id !== undefined ? patch.division_id : member.division_id) : null;
    Auth.invalidatePerms(member.id);
    var notes = Object.keys(patch).filter(function (k) { return k !== 'nama' && k !== 'jabatan'; });
    if (patch.nama !== undefined && patch.nama !== before.nama) notes.push('nama: ' + before.nama + ' → ' + patch.nama);
    if (patch.jabatan !== undefined && patch.jabatan !== before.jabatan) notes.push('jabatan: ' + (before.jabatan || '-') + ' → ' + (patch.jabatan || '-'));
    if (roleChange && roleChange.changed) notes.push('role sistem: ' + roleChange.before + ' → ' + roleChange.after);
    Audit.log(ctx, 'pengguna_diubah', 'Users', user.id, user.nomor_akun + ': ' + (notes.join('; ') || 'tanpa perubahan'));
    return { updated: true };
  },

  /** Daftar role sistem (non-sementara) dari data.role_kodes (array) atau data.role_kode (lama). Minimal satu. */
  parseRoles: function (data) {
    var kodes = Array.isArray(data.role_kodes) ? data.role_kodes : [data.role_kode || 'anggota'];
    var seen = {};
    var roles = kodes.map(function (k) { return String(k || '').trim(); }).filter(function (k) { if (!k || seen[k]) return false; seen[k] = true; return true; })
      .map(function (k) {
        var r = Perm.roleByKode(k);
        if (!r) throw new AppError('BAD_REQUEST', 'Role tidak ditemukan: ' + k);
        if (r.sementara) throw new AppError('BAD_REQUEST', 'Role Hari-H diberikan lewat menu Tugas Hari-H, bukan di sini.');
        return r;
      });
    if (!roles.length) throw new AppError('BAD_REQUEST', 'Pilih minimal satu role sistem.');
    return roles;
  },

  /**
   * Tetapkan role sistem (non-sementara) seorang anggota. Role Hari-H tidak disentuh.
   * Pengaman: Admin terakhir tidak bisa dicabut, dan Admin tidak bisa mencabut role Admin dari akunnya sendiri.
   */
  setRoles: function (ctx, memberId, roles, divisionId) {
    var roleById = {};
    Db.all('Roles').forEach(function (r) { roleById[r.id] = r; });
    var current = Db.where('RoleAssignments', function (a) {
      return a.member_id === memberId && roleById[a.role_id] && !roleById[a.role_id].sementara;
    });
    var names = function (list) { return Perm.sortRoles(list).map(function (r) { return r.nama; }).join(' + ') || '-'; };
    var beforeRoles = current.map(function (a) { return roleById[a.role_id]; });
    var wasAdmin = beforeRoles.some(function (r) { return r.kode === 'admin'; });
    var willAdmin = roles.some(function (r) { return r.kode === 'admin'; });
    if (wasAdmin && !willAdmin) {
      if (ctx && ctx.member && ctx.member.id === memberId) throw new AppError('CONFLICT', 'Anda tidak bisa mencabut role Admin dari akun sendiri. Minta Admin lain melakukannya.');
      Users.ensureNotLastAdmin(memberId);
    }
    var keyOf = function (list) { return list.map(function (r) { return r.kode; }).sort().join(','); };
    var changed = keyOf(beforeRoles) !== keyOf(roles);
    var actor = ctx && ctx.user ? ctx.user.id : 'setup';
    if (changed) {
      var keep = {};
      roles.forEach(function (r) { keep[r.id] = true; });
      current.forEach(function (a) { if (!keep[a.role_id]) Db.softDelete('RoleAssignments', a.id, actor); });
      var have = {};
      current.forEach(function (a) { have[a.role_id] = true; });
      roles.forEach(function (r) { if (!have[r.id]) Db.insert('RoleAssignments', { member_id: memberId, role_id: r.id, division_id: divisionId || '' }, actor); });
    }
    return { changed: changed, before: names(beforeRoles), after: names(roles) };
  },

  /** Ubah jabatan kepanitiaan saja (Ketua/Sekretariat lewat izin struktur K). Tidak mengubah role sistem. */
  setJabatan: function (ctx, data) {
    var member = Db.byId('Members', data.member_id);
    if (!member) throw new AppError('NOT_FOUND', 'Anggota tidak ditemukan.');
    var jab = Util.cleanText(data.jabatan, 80);
    if (jab === (member.jabatan || '')) return { updated: false };
    Db.update('Members', member.id, { jabatan: jab }, ctx.user.id);
    Audit.log(ctx, 'jabatan_diubah', 'Members', member.id, member.nama + ': ' + (member.jabatan || '-') + ' → ' + (jab || '-'));
    try { CacheService.getScriptCache().remove('public_content'); } catch (e) { /* abaikan */ }
    return { updated: true };
  },

  adminMemberIds: function () {
    var admin = Perm.roleByKode('admin');
    if (!admin) return [];
    var activeUsersByMember = {};
    Db.all('Users').forEach(function (u) { if (u.status === 'aktif') activeUsersByMember[u.member_id] = true; });
    return Db.where('RoleAssignments', function (a) { return a.role_id === admin.id && activeUsersByMember[a.member_id]; })
      .map(function (a) { return a.member_id; });
  },

  ensureNotLastAdmin: function (memberId) {
    var others = Users.adminMemberIds().filter(function (id) { return id !== memberId; });
    if (others.length === 0) throw new AppError('CONFLICT', 'Tidak bisa: ini satu-satunya Admin aktif.');
  },

  resetPassword: function (ctx, data) {
    var user = Db.byId('Users', data.id);
    if (!user) throw new AppError('NOT_FOUND', 'Akun tidak ditemukan.');
    var tp = Users.tempPasswordFields();
    Db.update('Users', user.id, tp.fields, ctx.user.id);
    var revoked = Auth.revokeSessions(user.id, null);
    Audit.log(ctx, 'reset_sandi_admin', 'Users', user.id, user.nomor_akun + ', ' + revoked + ' sesi dicabut');
    return { nomor_akun: user.nomor_akun, tempPassword: tp.temp, tempPasswordExpiresHours: LIMITS.TEMP_PW_HOURS };
  },

  setStatus: function (ctx, data) {
    var user = Db.byId('Users', data.id);
    if (!user) throw new AppError('NOT_FOUND', 'Akun tidak ditemukan.');
    var status = String(data.status || '');
    if (Users.STATUS.indexOf(status) === -1) throw new AppError('BAD_REQUEST', 'Status tidak dikenal.');
    if (user.id === ctx.user.id && status !== 'aktif') throw new AppError('CONFLICT', 'Anda tidak bisa menonaktifkan akun sendiri.');
    if (status === 'nonaktif' && Users.adminMemberIds().indexOf(user.member_id) !== -1) Users.ensureNotLastAdmin(user.member_id);
    Db.update('Users', user.id, { status: status }, ctx.user.id);
    var revoked = status === 'nonaktif' ? Auth.revokeSessions(user.id, null) : 0;
    Auth.invalidatePerms(user.member_id);
    Audit.log(ctx, status === 'aktif' ? 'pengguna_diaktifkan' : 'pengguna_dinonaktifkan', 'Users', user.id, user.nomor_akun + (revoked ? ', ' + revoked + ' sesi dicabut' : ''));
    return { status: status };
  },

  roles: function () {
    return Db.all('Roles').map(function (r) {
      return { id: r.id, kode: r.kode, nama: r.nama, deskripsi: r.deskripsi, sementara: !!r.sementara, permissions: r.permissions_json };
    });
  },

  divisions: function () {
    return Db.all('Divisions').sort(function (a, b) { return (a.urutan || 0) - (b.urutan || 0); })
      .map(function (d) { return { id: d.id, nama: d.nama, urutan: d.urutan }; });
  }
};

// ===================================================================== 10_Drive.js
/**
 * 10_Drive.js — Struktur folder Google Drive dan unggah berkas.
 * Semua folder dan berkas bersifat privat milik akun proyek.
 * Akses berkas selalu lewat API setelah izin diperiksa.
 */

var Drive = {
  folderIds: function () {
    var raw = Util.getProp(PROP.FOLDERS_JSON, '');
    return raw ? JSON.parse(raw) : {};
  },

  tryFolder: function (id) {
    if (!id) return null;
    try {
      var f = DriveApp.getFolderById(id);
      return f.isTrashed && f.isTrashed() ? null : f;
    } catch (e) { return null; }
  },

  findOrCreateChild: function (parent, name) {
    var it = parent.getFoldersByName(name);
    return it.hasNext() ? it.next() : parent.createFolder(name);
  },

  /** Buat folder akar + subfolder bila belum ada. Aman dijalankan berulang. */
  ensureFolders: function () {
    var props = Util.props();
    var root = Drive.tryFolder(props.getProperty(PROP.ROOT_FOLDER_ID));
    var created = [];
    if (!root) {
      var it = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
      root = it.hasNext() ? it.next() : DriveApp.createFolder(ROOT_FOLDER_NAME);
      props.setProperty(PROP.ROOT_FOLDER_ID, root.getId());
      created.push(ROOT_FOLDER_NAME);
    }
    var ids = Drive.folderIds();
    Object.keys(DRIVE_FOLDERS).forEach(function (key) {
      var f = Drive.tryFolder(ids[key]);
      if (!f) {
        f = Drive.findOrCreateChild(root, DRIVE_FOLDERS[key]);
        ids[key] = f.getId();
        created.push(DRIVE_FOLDERS[key]);
      }
    });
    props.setProperty(PROP.FOLDERS_JSON, JSON.stringify(ids));
    return { rootId: root.getId(), folders: ids, created: created };
  },

  folder: function (key) {
    var ids = Drive.folderIds();
    var f = Drive.tryFolder(ids[key]);
    if (!f) throw new AppError('NOT_CONFIGURED', 'Folder Drive "' + key + '" belum ada. Jalankan setup().');
    return f;
  },

  /**
   * Unggah berkas dari base64.
   * @param {string} folderKey kunci di DRIVE_FOLDERS
   * @param {{name:string, mimeType:string, base64:string}} file
   */
  upload: function (folderKey, file) {
    if (!file || !file.base64) throw new AppError('BAD_REQUEST', 'Berkas kosong.');
    var mime = String(file.mimeType || '').toLowerCase();
    if (ALLOWED_UPLOAD_MIME.indexOf(mime) === -1) {
      throw new AppError('BAD_REQUEST', 'Jenis berkas tidak diizinkan. Gunakan JPG, PNG, PDF, DOCX, atau PPTX.');
    }
    var bytes = Utilities.base64Decode(String(file.base64).replace(/^data:[^,]+,/, ''));
    if (bytes.length > LIMITS.UPLOAD_MAX_BYTES) {
      throw new AppError('BAD_REQUEST', 'Ukuran berkas melebihi ' + Math.round(LIMITS.UPLOAD_MAX_BYTES / 1048576) + ' MB.');
    }
    var safeName = Util.cleanText(file.name, 120).replace(/[\\/:*?"<>|]/g, '_') || ('berkas-' + Date.now());
    var blob = Utilities.newBlob(bytes, mime, safeName);
    var created = Drive.folder(folderKey).createFile(blob);
    return { id: created.getId(), name: created.getName(), size: bytes.length, mimeType: mime };
  }
};

// ===================================================================== 11_Settings.js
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

// ===================================================================== 12_Poc.js
/**
 * 12_Poc.js — Endpoint uji arsitektur (Proof of Concept, Dokumen Induk bagian 15).
 * Dipanggil dari halaman "Uji Sistem" di dashboard.
 */

var Poc = {
  ping: function () {
    var configured = { spreadsheet: false, drive: false, pepper: false, mpwa: false };
    try { configured.spreadsheet = !!Util.getProp(PROP.SPREADSHEET_ID); } catch (e) {}
    try { configured.drive = !!Util.getProp(PROP.FOLDERS_JSON); } catch (e) {}
    try { configured.pepper = !!Util.getProp(PROP.PEPPER); } catch (e) {}
    try { configured.mpwa = Mpwa.status().configured; } catch (e) {}
    return { app: APP.NAME, version: APP.VERSION, developer: APP.DEVELOPER, serverTime: Util.nowIso(), configured: configured };
  },

  /** Uji 2: tulis satu baris ke _PocLog lalu baca ulang dari Sheets (bukan dari cache). */
  sheetRoundtrip: function (ctx) {
    var t0 = Date.now();
    var angka = Math.floor(Math.random() * 1000000);
    var row = Db.insert('_PocLog', { created_at: Util.nowIso(), created_by: ctx.user.id, catatan: 'uji baca/tulis', angka: angka });
    SpreadsheetApp.flush();
    Db.reset();
    var back = Db.byId('_PocLog', row.id);
    return { written: angka, readBack: back ? back.angka : null, match: !!back && back.angka === angka, id: row.id, ms: Date.now() - t0 };
  },

  whoami: function (ctx) {
    return {
      nama: ctx.member ? ctx.member.nama : '',
      nomor_akun: ctx.user.nomor_akun,
      roles: ctx.roles,
      perms: ctx.perms
    };
  },

  adminOnly: function () {
    return { allowed: true };
  },

  upload: function (ctx, data) {
    var info = Drive.upload('uji', data.file || {});
    Audit.log(ctx, 'uji_unggah', 'Drive', info.id, info.name + ' (' + info.size + ' byte)');
    return info;
  },

  /** Uji 6: nomor urut di bawah lock. Permintaan paralel harus menghasilkan nomor unik berurutan. */
  counter: function () {
    return { value: Db.nextCounter('uji_paralel', '', '') };
  },

  /** Ukur waktu PBKDF2 untuk menentukan jumlah iterasi. */
  hashBench: function () {
    var levels = [1000, 5000, 10000, 20000];
    var results = [];
    var salt = Crypto.newSalt();
    for (var i = 0; i < levels.length; i++) {
      var t0 = Date.now();
      Crypto.hashPassword('uji-kata-sandi-123', salt, levels[i]);
      var ms = Date.now() - t0;
      results.push({ iterations: levels[i], ms: ms });
      if (ms > 4000) break; // hentikan bila sudah terlalu lambat
    }
    var ok = results.filter(function (r) { return r.ms <= 1500; });
    var recommended = ok.length ? ok[ok.length - 1].iterations : levels[0];
    return { results: results, current: Crypto.iterations(), recommended: recommended };
  },

  /** Uji 8: kirim pesan uji ke nomor milik pengguna yang sedang login. */
  mpwaTest: function (ctx) {
    var text = 'Tes ' + APP.NAME + ': pesan uji koneksi MPWA pada ' + Util.nowIso() + '. Abaikan pesan ini.';
    var r = Mpwa.send(ctx.user.phone_e164, text, 'uji_mpwa', { userId: ctx.user.id });
    Audit.log(ctx, r.ok ? 'uji_mpwa_berhasil' : 'uji_mpwa_gagal', 'MessageQueue', '', r.summary);
    return { ok: r.ok, httpCode: r.httpCode, summary: r.summary, to: Util.maskPhone(ctx.user.phone_e164), status: Mpwa.status() };
  }
};

// ===================================================================== 13_Router.js
/**
 * 13_Router.js — Satu pintu masuk API.
 *
 * Permintaan: POST, body teks berisi JSON
 *   { action: 'auth.login', token: '...', requestId: 'uuid', device: 'id-perangkat', data: {...} }
 * Content-Type text/plain dipakai agar browser tidak mengirim preflight CORS.
 *
 * Respons: { ok: true, data, meta } atau { ok: false, error: {code, message}, meta }
 */

/**
 * Daftar aksi.
 *  auth:false          -> aksi publik (tanpa token)
 *  write:true          -> dijalankan di dalam LockService
 *  perm:[modul,[tingkat]] -> izin minimal
 *  allowMustChange     -> boleh dipanggil saat pengguna wajib ganti sandi
 *  rate:true           -> dibatasi per perangkat (aksi publik); rateMax = batas khusus per 10 menit
 *  idempotent:true     -> requestId yang sama tidak diproses dua kali
 */
var ACTIONS = {
  'poc.ping':            { auth: false, fn: function () { return Poc.ping(); } },
  'settings.public':     { auth: false, fn: function () { return Router.cachedPublicSettings(); } },

  'auth.login':          { auth: false, write: true, rate: true, rateGlobal: 300, fn: function (ctx, d) { return Auth.login(d); } },
  'auth.requestOtp':     { auth: false, write: true, rate: true, rateGlobal: 40, fn: function (ctx, d) { return Auth.requestOtp(d); } },
  'auth.verifyOtp':      { auth: false, write: true, rate: true, rateGlobal: 150, fn: function (ctx, d) { return Auth.verifyOtp(d); } },
  'auth.resetPassword':  { auth: false, write: true, rate: true, rateGlobal: 60, fn: function (ctx, d) { return Auth.resetPassword(d); } },

  'auth.me':             { allowMustChange: true, fn: function (ctx) { return Auth.me(ctx); } },
  'auth.logout':         { write: true, allowMustChange: true, fn: function (ctx) { return Auth.logout(ctx); } },
  'auth.logoutAll':      { write: true, fn: function (ctx) { return Auth.logoutAll(ctx); } },
  'auth.changePassword': { write: true, allowMustChange: true, fn: function (ctx, d) { return Auth.changePassword(ctx, d); } },
  'auth.sessions':       { fn: function (ctx) { return Auth.listSessions(ctx); } },

  'users.list':          { perm: ['pengguna', ['K', 'L']], fn: function () { return Users.list(); } },
  'users.create':        { write: true, perm: ['pengguna', ['K']], fn: function (ctx, d) { return Users.create(ctx, d); } },
  'users.update':        { write: true, perm: ['pengguna', ['K']], fn: function (ctx, d) { return Users.update(ctx, d); } },
  'users.resetPassword': { write: true, perm: ['pengguna', ['K']], fn: function (ctx, d) { return Users.resetPassword(ctx, d); } },
  'users.setStatus':     { write: true, perm: ['pengguna', ['K']], fn: function (ctx, d) { return Users.setStatus(ctx, d); } },
  'roles.list':          { perm: ['pengguna', ['K', 'L']], fn: function () { return Users.roles(); } },
  'divisions.list':      { fn: function () { return Users.divisions(); } },

  'settings.get':        { fn: function (ctx) { if (!Perm.has(ctx.perms, 'pengaturan', ['K', 'L']) && !Perm.has(ctx.perms, 'kegiatan', ['K', 'L'])) throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin untuk tindakan ini.'); return Settings.listForAdmin(ctx); } },
  'settings.update':     { write: true, fn: function (ctx, d) { return Settings.update(ctx, d); } },
  'members.setJabatan':  { write: true, perm: ['struktur', ['K']], fn: function (ctx, d) { return Users.setJabatan(ctx, d); } },
  'audit.list':          { perm: ['audit', ['K', 'L']], fn: function () { return Audit.list(100); } },

  'poc.sheetRoundtrip':  { write: true, idempotent: true, perm: ['uji', ['K', 'L']], fn: function (ctx) { return Poc.sheetRoundtrip(ctx); } },
  'poc.whoami':          { perm: ['uji', ['K', 'L']], fn: function (ctx) { return Poc.whoami(ctx); } },
  'poc.adminOnly':       { perm: ['pengaturan', ['K']], fn: function () { return Poc.adminOnly(); } },
  'poc.upload':          { write: true, idempotent: true, perm: ['uji', ['K', 'L']], fn: function (ctx, d) { return Poc.upload(ctx, d); } },
  'poc.counter':         { write: true, idempotent: true, perm: ['uji', ['K', 'L']], fn: function () { return Poc.counter(); } },
  'poc.hashBench':       { perm: ['pengaturan', ['K']], fn: function () { return Poc.hashBench(); } },
  'poc.mpwaTest':        { write: true, perm: ['pengaturan', ['K']], fn: function (ctx) { return Poc.mpwaTest(ctx); } }
};

var Router = {
  json: function (obj) {
    return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
  },

  cachedPublicSettings: function () {
    var cache = CacheService.getScriptCache();
    var hit = cache.get('public_settings');
    if (hit) return JSON.parse(hit);
    var data = Settings.getPublic();
    cache.put('public_settings', JSON.stringify(data), 60);
    return data;
  },

  /**
   * Batas permintaan publik. Batas per perangkat memakai ID perangkat dari klien (bisa diganti penyerang),
   * maka aksi sensitif juga punya batas GLOBAL per 10 menit (rateGlobal) sebagai pengaman kedua.
   */
  rateLimit: function (action, device, max, globalMax) {
    var cache = CacheService.getScriptCache();
    var key = 'rl:' + action + ':' + String(device || 'anon').substring(0, 64);
    var n = parseInt(cache.get(key) || '0', 10);
    if (n >= (max || LIMITS.PUBLIC_RATE_PER_10MIN)) {
      throw new AppError('RATE_LIMITED', 'Terlalu banyak permintaan dari perangkat ini. Coba lagi dalam 10 menit.');
    }
    if (globalMax) {
      var gkey = 'rlg:' + action;
      var g = parseInt(cache.get(gkey) || '0', 10);
      if (g >= globalMax) throw new AppError('RATE_LIMITED', 'Layanan sedang sangat sibuk. Coba lagi beberapa menit lagi.');
      cache.put(gkey, String(g + 1), 600);
    }
    cache.put(key, String(n + 1), 600);
  },

  /**
   * Proses satu permintaan. Dipisah dari doPost agar mudah diuji.
   * @param {Object} req objek permintaan yang sudah di-parse
   * @return {Object} objek respons
   */
  handle: function (req) {
    var t0 = Date.now();
    Db.beginRequest();
    var requestId = req && req.requestId ? String(req.requestId).substring(0, 64) : '';
    var meta = function () { return { ms: Date.now() - t0, requestId: requestId, version: APP.VERSION }; };
    try {
      if (!req || typeof req !== 'object') throw new AppError('BAD_REQUEST', 'Permintaan tidak valid.');
      var def = ACTIONS[req.action];
      if (!def) throw new AppError('NOT_FOUND', 'Aksi tidak dikenal: ' + String(req.action).substring(0, 60));
      var data = req.data && typeof req.data === 'object' ? req.data : {};
      data.device = req.device || '';

      var idemKey = def.idempotent && requestId ? 'idem:' + requestId : '';
      if (idemKey) {
        var prev = CacheService.getScriptCache().get(idemKey);
        if (prev) return { ok: true, data: JSON.parse(prev), meta: meta(), replayed: true };
      }

      var run = function () {
        var ctx = null;
        if (def.auth !== false) {
          ctx = Auth.context(req.token, requestId);
          if (ctx.user.must_change_pw && !def.allowMustChange) {
            throw new AppError('MUST_CHANGE_PASSWORD', 'Ganti kata sandi awal terlebih dahulu.');
          }
          if (def.perm) Perm.require(ctx, def.perm[0], def.perm[1]);
        } else if (def.rate) {
          Router.rateLimit(req.action, req.device, def.rateMax, def.rateGlobal);
        }
        return def.fn(ctx, data);
      };
      var result = def.write ? withLock(run) : run();
      if (idemKey) CacheService.getScriptCache().put(idemKey, JSON.stringify(result), LIMITS.IDEMPOTENCY_CACHE_SEC);
      return { ok: true, data: result, meta: meta() };
    } catch (err) {
      if (err instanceof AppError || (err && err.name === 'AppError')) {
        return { ok: false, error: { code: err.code, message: err.message }, meta: meta() };
      }
      var ref = Util.uuid().substring(0, 8);
      console.error('[' + ref + '] ' + (err && err.stack ? err.stack : err));
      return { ok: false, error: { code: 'INTERNAL', message: 'Terjadi kesalahan di server (kode ' + ref + '). Coba lagi atau hubungi Admin.' }, meta: meta() };
    }
  }
};

/** Pintu masuk API (Web App). */
function doPost(e) {
  var req = null;
  try {
    req = JSON.parse(e && e.postData && e.postData.contents ? e.postData.contents : '{}');
  } catch (err) {
    return Router.json({ ok: false, error: { code: 'BAD_REQUEST', message: 'Format JSON tidak valid.' } });
  }
  return Router.json(Router.handle(req));
}

/** GET hanya untuk cek hidup: buka URL Web App di browser. */
function doGet(e) {
  return Router.json(Router.handle({ action: 'poc.ping' }));
}

// ===================================================================== 14_Setup.js
/**
 * 14_Setup.js — Fungsi yang dijalankan pemilik proyek dari editor Apps Script.
 *
 *   setup()               Siapkan spreadsheet, folder Drive, pepper, skema, peran, pengaturan,
 *                         kegiatan aktif, divisi awal, dan akun Admin pertama. Aman diulang.
 *   cekStatus()           Tampilkan status konfigurasi di log.
 *   resetSandiAdmin()     Pemulihan darurat: kata sandi awal baru untuk ADMIN_PHONE.
 *   pasangTrigger()       Pasang ulang trigger backup 01.00 dan ringkasan WA 07.00 WIB.
 *   backupSekarang()      Buat salinan spreadsheet ke folder Backup sekarang.
 *
 * Sebelum setup() pertama kali, isi Script Properties:
 *   ADMIN_PHONE  nomor WhatsApp pengelola utama (akun pertama: role Admin + Ketua)
 *   ADMIN_NAME   nama lengkap pengelola utama (hanya dipakai saat akun pertama dibuat; ubah nama berikutnya lewat menu Pengguna)
 */

/** Divisi yang direncanakan (Dokumen Induk bagian 5). Bisa diubah kapan saja. */
var INITIAL_DIVISIONS = ['Ketua dan Wakil Ketua', 'Sekretariat', 'Bendahara', 'Acara', 'Materi dan Edukasi',
  'Perizinan dan Humas', 'Operasional dan Perlengkapan', 'Dokumentasi dan Publikasi', 'Konsumsi dan Logistik'];

function setup() {
  var report = Setup.run();
  Logger.log(JSON.stringify(report.summary, null, 2));
  if (report.adminTempPassword) {
    Logger.log('==================================================');
    Logger.log('AKUN ADMIN PERTAMA DIBUAT');
    Logger.log('Nomor login : ' + report.adminPhone);
    Logger.log('Kata sandi awal (sekali tampil, wajib diganti saat login pertama): ' + report.adminTempPassword);
    Logger.log('==================================================');
  }
  return report.summary;
}

/** Pasang ulang trigger backup harian dan ringkasan harian. */
function pasangTrigger() {
  Logger.log(Setup.installTriggers());
}

/** Jalankan backup sekarang (uji backup dan pemulihan). */
function backupSekarang() {
  var r = withLock(function () { return Jobs.backup(); });
  Logger.log('Backup dibuat: ' + r.name + ' (disimpan ' + r.disimpan + ', dibuang ' + r.dibuang + ')');
}

function cekStatus() {
  var s = Setup.status();
  Logger.log(JSON.stringify(s, null, 2));
  return s;
}

/**
 * Rapikan identitas akun pengelola utama dari editor Apps Script (tanpa nama tertulis di kode):
 * akun dengan nomor ADMIN_PHONE diberi nama ADMIN_NAME, role sistem Admin + Ketua, dan jabatan Ketua.
 * Kata sandi dan sesi tidak diubah. Semua perubahan masuk audit log.
 */
function aturAkunUtama() {
  var phoneRaw = Util.getProp(PROP.ADMIN_PHONE);
  var name = Util.getProp(PROP.ADMIN_NAME);
  if (!phoneRaw || !name) throw new Error('Isi Script Properties ADMIN_PHONE dan ADMIN_NAME terlebih dahulu.');
  var r = withLock(function () { return Setup.fixMainAccount(Util.normalizePhone(phoneRaw), name); });
  Logger.log('Akun utama: ' + r.nama + ' · role sistem: ' + r.roles + ' · jabatan: ' + r.jabatan + (r.notes.length ? ' · diubah: ' + r.notes.join('; ') : ' · tidak ada perubahan'));
  return r;
}

function resetSandiAdmin() {
  var phoneRaw = Util.getProp(PROP.ADMIN_PHONE);
  if (!phoneRaw) throw new Error('Isi Script Property ADMIN_PHONE terlebih dahulu.');
  var result = withLock(function () {
    var user = Auth.findUserByPhone(Util.normalizePhone(phoneRaw));
    if (!user) throw new Error('Akun dengan ADMIN_PHONE tidak ditemukan.');
    var tp = Users.tempPasswordFields();
    tp.fields.status = 'aktif';
    Db.update('Users', user.id, tp.fields, 'pemilik-skrip');
    Auth.revokeSessions(user.id, null);
    Audit.log(null, 'reset_sandi_darurat', 'Users', user.id, 'Dijalankan pemilik skrip dari editor');
    return { nomor: user.nomor_akun, temp: tp.temp };
  });
  Logger.log('Kata sandi awal baru untuk ' + result.nomor + ': ' + result.temp + ' (wajib diganti saat login).');
}

var Setup = {
  fixMainAccount: function (phone, name) {
    var user = Auth.findUserByPhone(phone);
    if (!user) throw new Error('Akun dengan ADMIN_PHONE tidak ditemukan.');
    var member = Db.byId('Members', user.member_id);
    var notes = [];
    var nama = Util.requireText(name, 'Nama', 120);
    var patch = {};
    if (member.nama !== nama) { patch.nama = nama; notes.push('nama: ' + member.nama + ' → ' + nama); }
    if ((member.jabatan || '') !== 'Ketua') { patch.jabatan = 'Ketua'; notes.push('jabatan: ' + (member.jabatan || '-') + ' → Ketua'); }
    if (Object.keys(patch).length) Db.update('Members', member.id, patch, 'pemilik-skrip');
    Perm.seedRoles('pemilik-skrip');
    var roles = Users.parseRoles({ role_kodes: ['admin', 'ketua'].concat(Db.where('RoleAssignments', function (a) { return a.member_id === member.id; })
      .map(function (a) { var x = Db.byId('Roles', a.role_id); return x && !x.sementara ? x.kode : ''; }).filter(Boolean)) });
    var rc = Users.setRoles(null, member.id, roles, member.division_id);
    if (rc.changed) notes.push('role sistem: ' + rc.before + ' → ' + rc.after);
    Auth.invalidatePerms(member.id);
    if (notes.length) Audit.log(null, 'akun_utama_dirapikan', 'Users', user.id, user.nomor_akun + ': ' + notes.join('; '));
    try { CacheService.getScriptCache().remove('public_content'); } catch (e) { /* abaikan */ }
    return { nama: nama, roles: rc.after, jabatan: 'Ketua', notes: notes };
  },


  ensureSpreadsheet: function () {
    var props = Util.props();
    var id = props.getProperty(PROP.SPREADSHEET_ID);
    if (id) {
      try { SpreadsheetApp.openById(id); return { id: id, created: false }; } catch (e) { /* buat ulang */ }
    }
    var book = SpreadsheetApp.create(SPREADSHEET_NAME);
    props.setProperty(PROP.SPREADSHEET_ID, book.getId());
    return { id: book.getId(), created: true };
  },

  ensurePepper: function () {
    var props = Util.props();
    if (props.getProperty(PROP.PEPPER)) return false;
    // PEPPER tidak boleh diganti setelah ada akun: semua kata sandi akan tidak cocok.
    props.setProperty(PROP.PEPPER, Util.randomToken() + Util.randomToken());
    return true;
  },

  ensureActiveEvent: function () {
    var activeId = Db.activeEventId();
    if (activeId && Db.byId('Events', activeId)) return { id: activeId, created: false };
    var ev = Db.insert('Events', { judul: '', tema: '', tujuan: '', tanggal: '', lokasi: '', mitra: '', status: 'aktif' }, 'setup');
    Settings.set('active_event_id', ev.id, 'setup');
    return { id: ev.id, created: true };
  },

  ensureDivisions: function () {
    if (Db.all('Divisions').length > 0) return [];
    var rows = INITIAL_DIVISIONS.map(function (n, i) { return { nama: n, urutan: i + 1, coordinator_member_id: '', catatan: '' }; });
    Db.insertMany('Divisions', rows, 'setup');
    return INITIAL_DIVISIONS;
  },

  ensureFirstAdmin: function () {
    if (Users.adminMemberIds().length > 0) return { created: false };
    var phone = Util.getProp(PROP.ADMIN_PHONE);
    var name = Util.getProp(PROP.ADMIN_NAME);
    if (!phone || !name) return { created: false, missing: 'Isi Script Properties ADMIN_PHONE dan ADMIN_NAME, lalu jalankan setup() lagi.' };
    var existing = Auth.findUserByPhone(Util.normalizePhone(phone));
    if (existing) return { created: false, missing: 'Nomor ADMIN_PHONE sudah dipakai akun lain.' };
    // Akun pertama: role sistem Admin + Ketua (dua role terpisah), jabatan kepanitiaan Ketua.
    var r = Users.createAccount(null, { nama: name, phone: phone, role_kodes: ['admin', 'ketua'], jabatan: 'Ketua' });
    return { created: true, phone: r.user.phone_e164, temp: r.tempPassword };
  },

  run: function () {
    var sheet = Setup.ensureSpreadsheet();
    var folders = Drive.ensureFolders();
    if (sheet.created) {
      try { DriveApp.getFileById(sheet.id).moveTo(DriveApp.getFolderById(folders.rootId)); } catch (e) { /* biarkan di root */ }
    }
    var pepperCreated = Setup.ensurePepper();
    Db.reset();
    var schemaReport = Db.initSchema();
    Db.invalidateAll();
    return withLock(function () {
      var roles = Perm.seedRoles('setup');
      var settings = Settings.seed();
      var ev = Setup.ensureActiveEvent();
      var divisions = Setup.ensureDivisions();
      var forms = Evaluation.seedForms();
      var admin = Setup.ensureFirstAdmin();
      var migrasiRole = Perm.migrateRoles();
      Audit.log(null, 'setup', '', '', 'Setup dijalankan. Sheet baru: ' + schemaReport.created.length);
      return {
        summary: {
          spreadsheetId: sheet.id,
          spreadsheetBaru: sheet.created,
          folderBaru: folders.created,
          pepperBaru: pepperCreated,
          sheetBaru: schemaReport.created,
          kolomDitambah: schemaReport.columnsAdded,
          sheetTidakBerubah: schemaReport.unchanged.length,
          peranDitambah: roles,
          pengaturanDitambah: settings,
          kegiatanAktif: ev,
          divisiDitambah: divisions,
          formulirEvaluasiDitambah: forms,
          trigger: Setup.installTriggers(),
          adminPertama: admin.created ? 'dibuat' : (admin.missing || 'sudah ada'),
          migrasiRole: migrasiRole,
          mpwa: Mpwa.status()
        },
        adminTempPassword: admin.created ? admin.temp : '',
        adminPhone: admin.created ? admin.phone : ''
      };
    });
  },

  installTriggers: function () {
    try { Jobs.install(); return 'backup 01.00 & ringkasan 07.00 WIB terpasang'; }
    catch (e) { return 'GAGAL memasang trigger: ' + e.message + '. Jalankan pasangTrigger() dari editor.'; }
  },

  status: function () {
    var out = { versi: APP.VERSION, spreadsheet: false, folderDrive: false, pepper: false, admin: false, mpwa: null, iterasiPbkdf2: null };
    out.spreadsheet = !!Util.getProp(PROP.SPREADSHEET_ID);
    out.folderDrive = !!Util.getProp(PROP.FOLDERS_JSON);
    out.pepper = !!Util.getProp(PROP.PEPPER);
    try { out.admin = Users.adminMemberIds().length > 0; } catch (e) { out.admin = 'belum bisa dicek: ' + e.message; }
    out.mpwa = Mpwa.status();
    out.iterasiPbkdf2 = Crypto.iterations();
    return out;
  }
};

// ===================================================================== 15_Crud.js
/**
 * 15_Crud.js — Mesin CRUD umum berbasis definisi entitas.
 *
 * Satu definisi field dipakai untuk: validasi di server, aturan hak akses,
 * dan formulir/daftar di frontend (lewat aksi crud.meta).
 *
 * Tingkat izin (Dokumen Induk bagian 6):
 *   K kelola semua · D kelola milik divisi sendiri · S hanya milik sendiri · A mengajukan · L lihat
 */

var ENTITIES = {};

/**
 * @param {string} key kunci entitas yang dipakai frontend, contoh 'tugas'
 * @param {Object} def {
 *   sheet, modul, label, fields: {nama: {type,label,required,options,max,min,ref,readonly,hint}},
 *   ownerField?, divisionField?, readScope?: {S:'own'|'all', A:'own'|'all', D:'division'|'all'},
 *   selfFields?: [] field yang boleh diubah oleh pemilik (S), writeLevels?: ['K','D','S','A'],
 *   createLevels?, sort?: fn, beforeSave?, afterSave?, beforeDelete?, decorate?: fn(rows, ctx)
 * }
 */
function defineEntity(key, def) {
  def.key = key;
  ENTITIES[key] = def;
}

/** Tabel acuan untuk field bertipe ref. */
var REF_SHEETS = {
  members: 'Members', divisions: 'Divisions', agenda: 'Agenda', budget: 'Budget', dues: 'Dues',
  consumption: 'ConsumptionItems', forms: 'EvaluationForms'
};

var Crud = {
  def: function (key) {
    var d = ENTITIES[key];
    if (!d) throw new AppError('NOT_FOUND', 'Data tidak dikenal: ' + key);
    return d;
  },

  levels: function (ctx, d) {
    if (Perm.isSuper(ctx)) return ['K'];
    return ctx.perms[d.modul] || [];
  },

  has: function (levels, list) {
    for (var i = 0; i < list.length; i++) if (levels.indexOf(list[i]) !== -1) return true;
    return false;
  },

  isOwn: function (ctx, d, row) {
    if (!row) return false;
    if (d.ownFn && d.ownFn(ctx, row)) return true;
    if (d.ownerField && ctx.member && row[d.ownerField] === ctx.member.id) return true;
    return row.created_by === ctx.user.id;
  },

  inDivision: function (ctx, d, row) {
    if (!d.divisionField || !ctx.member || !ctx.member.division_id) return false;
    return row[d.divisionField] === ctx.member.division_id;
  },

  canRead: function (ctx, d, row, lv) {
    if (Crud.has(lv, ['K', 'L'])) return true;
    var scope = d.readScope || {};
    if (lv.indexOf('D') !== -1) {
      if ((scope.D || 'all') === 'all') return true;
      if (Crud.inDivision(ctx, d, row) || Crud.isOwn(ctx, d, row)) return true;
    }
    if (lv.indexOf('S') !== -1) {
      if ((scope.S || 'all') === 'all') return true;
      if (Crud.isOwn(ctx, d, row)) return true;
    }
    if (lv.indexOf('A') !== -1) {
      if ((scope.A || 'own') === 'all') return true;
      if (Crud.isOwn(ctx, d, row)) return true;
    }
    return false;
  },

  /** Kembalikan daftar field yang boleh ditulis, atau null jika tidak boleh menulis. */
  writableFields: function (ctx, d, existing, lv) {
    var allowed = d.writeLevels || ['K', 'D'];
    var all = Object.keys(d.fields).filter(function (f) { return !d.fields[f].readonly; });
    if (lv.indexOf('K') !== -1 && allowed.indexOf('K') !== -1) return all;
    if (lv.indexOf('D') !== -1 && allowed.indexOf('D') !== -1) {
      if (!existing) return all;
      if (Crud.inDivision(ctx, d, existing) || Crud.isOwn(ctx, d, existing)) return all;
    }
    if (lv.indexOf('A') !== -1 && allowed.indexOf('A') !== -1) {
      if (!existing) return all;
      if (Crud.isOwn(ctx, d, existing) && (!d.editableByOwner || d.editableByOwner(existing))) return all;
    }
    if (lv.indexOf('S') !== -1 && allowed.indexOf('S') !== -1) {
      if (!existing && d.createLevels && d.createLevels.indexOf('S') !== -1) return all;
      if (existing && Crud.isOwn(ctx, d, existing)) return d.selfFields || all;
    }
    return null;
  },

  canDelete: function (ctx, d, row, lv) {
    if (lv.indexOf('K') !== -1) return true;
    if (d.deleteLevels && d.deleteLevels.indexOf('D') !== -1 && lv.indexOf('D') !== -1) {
      return Crud.inDivision(ctx, d, row) || Crud.isOwn(ctx, d, row);
    }
    if (d.deleteLevels && d.deleteLevels.indexOf('A') !== -1 && lv.indexOf('A') !== -1) {
      return Crud.isOwn(ctx, d, row) && (!d.editableByOwner || d.editableByOwner(row));
    }
    return false;
  },

  /** Ubah nilai input sesuai tipe field. Lempar AppError jika tidak valid. */
  coerce: function (name, f, value) {
    var label = f.label || name;
    var empty = value === undefined || value === null || value === '';
    if (empty) {
      if (f.required) throw new AppError('BAD_REQUEST', label + ' wajib diisi.');
      if (f.type === 'number') return null;
      if (f.type === 'bool') return false;
      if (f.type === 'json' || f.type === 'files' || f.type === 'lines') return [];
      return '';
    }
    switch (f.type) {
      case 'number':
        var n = Number(String(value).replace(/[^\d.\-]/g, ''));
        if (isNaN(n)) throw new AppError('BAD_REQUEST', label + ' harus berupa angka.');
        if (f.min !== undefined && n < f.min) throw new AppError('BAD_REQUEST', label + ' minimal ' + f.min + '.');
        if (f.max !== undefined && n > f.max) throw new AppError('BAD_REQUEST', label + ' maksimal ' + f.max + '.');
        return f.integer === false ? n : Math.round(n);
      case 'bool':
        return value === true || value === 'true' || value === 'TRUE' || value === 1 || value === '1' || value === 'on';
      case 'date':
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) throw new AppError('BAD_REQUEST', label + ' harus berformat tanggal YYYY-MM-DD.');
        return String(value);
      case 'time':
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value))) throw new AppError('BAD_REQUEST', label + ' harus berformat jam HH:MM.');
        return String(value);
      case 'datetime':
        var s = String(value);
        // Input datetime-local (YYYY-MM-DDTHH:MM) dianggap WIB.
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) s = s + ':00+07:00';
        var d = new Date(s);
        if (isNaN(d.getTime())) throw new AppError('BAD_REQUEST', label + ' tidak valid.');
        return d.toISOString();
      case 'enum':
        if (f.options.indexOf(String(value)) === -1) throw new AppError('BAD_REQUEST', label + ' tidak valid.');
        return String(value);
      case 'ref':
        var refRow = Db.byId(REF_SHEETS[f.ref], String(value));
        if (!refRow) throw new AppError('BAD_REQUEST', label + ': data acuan tidak ditemukan.');
        return String(value);
      case 'url':
        var u = Util.cleanText(value, 500);
        if (!/^https:\/\/[^\s]+$/.test(u)) throw new AppError('BAD_REQUEST', label + ' harus alamat https://');
        if (f.youtube && !/^https:\/\/(www\.)?(youtube\.com|youtu\.be|m\.youtube\.com)\//.test(u)) {
          throw new AppError('BAD_REQUEST', label + ' harus tautan YouTube.');
        }
        return u;
      case 'json':
      case 'files':
        if (typeof value === 'string') { try { value = JSON.parse(value); } catch (e) { throw new AppError('BAD_REQUEST', label + ' tidak valid.'); } }
        if (f.type === 'files') {
          if (!Array.isArray(value)) throw new AppError('BAD_REQUEST', label + ' tidak valid.');
          return value.map(function (x) { return Util.cleanText(x, 100); }).filter(Boolean).slice(0, 10);
        }
        return value;
      case 'lines':
        var arr = Array.isArray(value) ? value : String(value).split('\n');
        return arr.map(function (x) { return Util.cleanText(x, 300); }).filter(Boolean).slice(0, 20);
      case 'longtext':
        return Util.cleanText(value, f.max || 5000);
      default:
        return Util.cleanText(value, f.max || 300);
    }
  },

  activeRows: function (d) {
    var eventId = Db.activeEventId();
    var scoped = getSchema()[d.sheet].scoped;
    return Db.all(d.sheet).filter(function (r) { return !scoped || !r.kegiatan_id || r.kegiatan_id === eventId; });
  },

  // ---------------------------------------------------------------- aksi

  meta: function (ctx, key) {
    var d = Crud.def(key);
    var lv = Crud.levels(ctx, d);
    if (!lv.length) throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin untuk modul ini.');
    var fields = Object.keys(d.fields).map(function (k) {
      var f = d.fields[k];
      return { name: k, type: f.type || 'text', label: f.label || k, required: !!f.required, options: f.options || null,
        ref: f.ref || null, readonly: !!f.readonly, hint: f.hint || '', list: !!f.list, min: f.min, max: f.max, def: f.def };
    });
    var allowed = d.writeLevels || ['K', 'D'];
    var canCreate = Crud.has(lv, ['K']) && allowed.indexOf('K') !== -1 ||
      (lv.indexOf('D') !== -1 && allowed.indexOf('D') !== -1) ||
      (lv.indexOf('A') !== -1 && allowed.indexOf('A') !== -1) ||
      (lv.indexOf('S') !== -1 && (d.createLevels || []).indexOf('S') !== -1);
    return { key: key, label: d.label, fields: fields, levels: lv, canCreate: !!canCreate, selfFields: d.selfFields || null };
  },

  list: function (ctx, key, filters) {
    var d = Crud.def(key);
    var lv = Crud.levels(ctx, d);
    if (!lv.length) throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin untuk modul ini.');
    var rows = Crud.activeRows(d).filter(function (r) { return Crud.canRead(ctx, d, r, lv); });
    if (filters && typeof filters === 'object') {
      Object.keys(filters).forEach(function (k) {
        if (!d.fields[k] || filters[k] === '' || filters[k] === null || filters[k] === undefined) return;
        rows = rows.filter(function (r) { return String(r[k]) === String(filters[k]); });
      });
    }
    if (d.sort) rows.sort(d.sort);
    rows = rows.map(function (r) {
      r._canEdit = !!Crud.writableFields(ctx, d, r, lv);
      r._canDelete = Crud.canDelete(ctx, d, r, lv);
      if (d.hidden) d.hidden.forEach(function (h) { delete r[h]; });
      return r;
    });
    if (d.decorate) rows = d.decorate(rows, ctx);
    return rows;
  },

  save: function (ctx, key, record) {
    var d = Crud.def(key);
    var lv = Crud.levels(ctx, d);
    record = record || {};
    var existing = record.id ? Db.byId(d.sheet, String(record.id)) : null;
    if (record.id && !existing) throw new AppError('NOT_FOUND', 'Data tidak ditemukan.');
    var writable = Crud.writableFields(ctx, d, existing, lv);
    if (!writable) throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin mengubah data ini.');
    var data = {};
    Object.keys(d.fields).forEach(function (name) {
      var f = d.fields[name];
      if (f.readonly) return;
      if (writable.indexOf(name) === -1) return;
      if (!(name in record)) {
        if (existing) return;
        if (f.def !== undefined) { data[name] = f.def; return; }
      }
      data[name] = Crud.coerce(name, f, record[name]);
    });
    // Koordinator (D) hanya boleh membuat data untuk divisinya sendiri.
    if (!existing && d.divisionField && lv.indexOf('K') === -1 && lv.indexOf('D') !== -1 && d.divisionField !== 'id') {
      data[d.divisionField] = ctx.member.division_id || '';
    }
    if (d.beforeSave) d.beforeSave(ctx, data, existing, lv);
    var saved = existing ? Db.update(d.sheet, existing.id, data, ctx.user.id) : Db.insert(d.sheet, data, ctx.user.id);
    if (d.afterSave) d.afterSave(ctx, saved, existing, data);
    var title = saved.judul || saved.nama || saved.agenda || saved.kategori || saved.id;
    Audit.log(ctx, (existing ? 'ubah_' : 'tambah_') + key, d.sheet, saved.id, String(title).substring(0, 120));
    PublicSite.invalidate();
    return saved;
  },

  remove: function (ctx, key, id) {
    var d = Crud.def(key);
    var lv = Crud.levels(ctx, d);
    var row = Db.byId(d.sheet, String(id || ''));
    if (!row) throw new AppError('NOT_FOUND', 'Data tidak ditemukan.');
    if (!Crud.canDelete(ctx, d, row, lv)) throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin menghapus data ini.');
    if (d.beforeDelete) d.beforeDelete(ctx, row);
    Db.softDelete(d.sheet, row.id, ctx.user.id);
    PublicSite.invalidate();
    Audit.log(ctx, 'hapus_' + key, d.sheet, row.id, String(row.judul || row.nama || row.agenda || row.id).substring(0, 120));
    return { deleted: true };
  },

  /** Daftar anggota ringkas untuk pilihan PIC (tanpa nomor telepon). */
  refs: function () {
    var divs = {};
    Db.all('Divisions').forEach(function (d) { divs[d.id] = d.nama; });
    var activeMembers = {};
    Db.all('Users').forEach(function (u) { if (u.status === 'aktif') activeMembers[u.member_id] = true; });
    return {
      members: Db.all('Members').filter(function (m) { return activeMembers[m.id]; })
        .map(function (m) { return { id: m.id, nama: m.nama, division_id: m.division_id, divisi: divs[m.division_id] || '', jabatan: m.jabatan }; })
        .sort(function (a, b) { return a.nama < b.nama ? -1 : 1; }),
      divisions: Db.all('Divisions').sort(function (a, b) { return (a.urutan || 0) - (b.urutan || 0); })
        .map(function (d) { return { id: d.id, nama: d.nama, coordinator_member_id: d.coordinator_member_id }; }),
      agenda: Crud.activeRows({ sheet: 'Agenda' }).map(function (a) { return { id: a.id, nama: a.judul, mulai: a.mulai }; }),
      budget: Crud.activeRows({ sheet: 'Budget' }).map(function (b) { return { id: b.id, nama: b.kategori }; }),
      consumption: Crud.activeRows({ sheet: 'ConsumptionItems' }).map(function (c) { return { id: c.id, nama: c.nama }; }),
      forms: Crud.activeRows({ sheet: 'EvaluationForms' }).map(function (f) { return { id: f.id, nama: f.judul }; })
    };
  }
};

// ===================================================================== 16_Entities.js
/**
 * 16_Entities.js — Definisi entitas yang dikelola lewat mesin CRUD.
 * Field `list: true` ditampilkan di daftar frontend. Pilihan (options) adalah
 * kategori/status dari Dokumen Induk, bukan data kegiatan.
 */

var TASK_STATUS = ['Belum dimulai', 'Sedang dikerjakan', 'Menunggu pemeriksaan', 'Perlu revisi', 'Selesai', 'Dibatalkan'];
var DOC_STATUS = ['Konsep', 'Diperiksa', 'Perlu revisi', 'Disetujui', 'Dikirim', 'Diterima', 'Selesai'];
var DOC_KATEGORI = ['Proposal', 'Surat permohonan izin', 'Surat pengantar', 'Surat balasan', 'Surat tugas', 'Surat undangan',
  'Surat pemberitahuan', 'Notulen rapat', 'Dokumen pendukung', 'Laporan', 'Lainnya'];
var MEDIA_KATEGORI = ['Rapat', 'Persiapan', 'Koordinasi', 'Perizinan', 'Registrasi', 'Pembukaan', 'Materi', 'Permainan',
  'Penutupan', 'Foto bersama', 'Evaluasi'];
var AKUN_KAS = ['Tunai', 'Rekening Bendahara', 'E-wallet'];

/** Hanya Admin atau Editor Publikasi yang boleh menerbitkan konten publik. */
function requirePublisher(ctx) {
  if (!Perm.isSuper(ctx) && !Perm.has(ctx.perms, 'publikasi', ['K'])) {
    throw new AppError('FORBIDDEN', 'Hanya Admin atau Editor Publikasi yang boleh menerbitkan ke situs publik.');
  }
}

function minutesOf(hhmm) {
  if (!hhmm) return null;
  var p = String(hhmm).split(':');
  return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
}

defineEntity('divisi', {
  sheet: 'Divisions', modul: 'struktur', label: 'Divisi', divisionField: 'id',
  fields: {
    nama: { label: 'Nama divisi', required: true, max: 80, list: true },
    coordinator_member_id: { type: 'ref', ref: 'members', label: 'Koordinator', list: true },
    urutan: { type: 'number', label: 'Urutan tampil', min: 0, def: 99 },
    catatan: { type: 'longtext', label: 'Catatan ruang kerja divisi' }
  },
  sort: function (a, b) { return (a.urutan || 0) - (b.urutan || 0); },
  beforeDelete: function (ctx, row) {
    var used = Db.where('Members', function (m) { return m.division_id === row.id; }).length;
    if (used) throw new AppError('CONFLICT', 'Divisi masih punya ' + used + ' anggota. Pindahkan anggota terlebih dahulu.');
  }
});

defineEntity('tugas', {
  sheet: 'Tasks', modul: 'tugas', label: 'Tugas', ownerField: 'pic_member_id', divisionField: 'division_id',
  readScope: { S: 'own', D: 'division' }, selfFields: ['status'], deleteLevels: ['D'], writeLevels: ['K', 'D', 'S'],
  fields: {
    judul: { label: 'Judul tugas', required: true, max: 150, list: true },
    deskripsi: { type: 'longtext', label: 'Deskripsi' },
    division_id: { type: 'ref', ref: 'divisions', label: 'Divisi', list: true },
    pic_member_id: { type: 'ref', ref: 'members', label: 'PIC', list: true },
    prioritas: { type: 'enum', options: ['Rendah', 'Sedang', 'Tinggi'], label: 'Prioritas', def: 'Sedang', list: true },
    mulai: { type: 'date', label: 'Tanggal mulai' },
    tenggat: { type: 'date', label: 'Tenggat', list: true },
    status: { type: 'enum', options: TASK_STATUS, label: 'Status', def: 'Belum dimulai', list: true },
    h_minus: { type: 'number', label: 'H-minus (hari sebelum acara)', min: 0, hint: 'Isi untuk tugas template; tenggat dihitung otomatis dari tanggal acara.' }
  },
  sort: function (a, b) { return String(a.tenggat || '9999') < String(b.tenggat || '9999') ? -1 : 1; },
  beforeSave: function (ctx, data, existing) {
    var tanggal = Settings.map().tanggal_kegiatan;
    if (data.h_minus && !data.tenggat && tanggal) {
      data.tenggat = Util.ymdAddDays(tanggal, -data.h_minus);
    }
  },
  afterSave: function (ctx, saved, existing) {
    if (!existing) Tasks.activity(ctx, saved.id, 'dibuat', 'Tugas dibuat');
    else if (existing.status !== saved.status) Tasks.activity(ctx, saved.id, 'status', existing.status + ' → ' + saved.status);
    else Tasks.activity(ctx, saved.id, 'ubah', 'Detail tugas diubah');
  },
  decorate: function (rows) {
    var today = Dashboard.todayYmd();
    return rows.map(function (r) {
      r._terlambat = !!(r.tenggat && r.tenggat < today && r.status !== 'Selesai' && r.status !== 'Dibatalkan');
      return r;
    });
  }
});

defineEntity('agenda', {
  sheet: 'Agenda', modul: 'agenda', label: 'Agenda & rapat',
  fields: {
    jenis: { type: 'enum', options: ['Rapat', 'Persiapan', 'Pelaksanaan', 'Evaluasi', 'Milestone', 'Lainnya'], label: 'Jenis', def: 'Rapat', list: true },
    judul: { label: 'Judul', required: true, max: 150, list: true },
    deskripsi: { type: 'longtext', label: 'Deskripsi' },
    mulai: { type: 'datetime', label: 'Mulai', required: true, list: true },
    selesai: { type: 'datetime', label: 'Selesai' },
    lokasi: { label: 'Lokasi', max: 150, list: true },
    notulen: { type: 'longtext', label: 'Notulen', max: 20000, hint: 'Baris yang diawali "TL:" bisa dijadikan tugas tindak lanjut.' },
    notulis_member_id: { type: 'ref', ref: 'members', label: 'Notulis' },
    publik: { type: 'bool', label: 'Tampilkan di situs publik (Informasi Kegiatan)' }
  },
  sort: function (a, b) { return String(a.mulai) < String(b.mulai) ? -1 : 1; },
  beforeSave: function (ctx, data, existing) {
    if (data.publik && (!existing || !existing.publik)) requirePublisher(ctx);
  }
});

defineEntity('rundown', {
  sheet: 'Rundown', modul: 'rundown', label: 'Rundown', divisionField: 'division_id', deleteLevels: ['D'],
  fields: {
    urutan: { type: 'number', label: 'Urutan', min: 0, hint: 'Kosongkan: diurutkan otomatis menurut jam mulai.' },
    mulai_rencana: { type: 'time', label: 'Mulai (rencana)', required: true, list: true },
    selesai_rencana: { type: 'time', label: 'Selesai (rencana)', required: true, list: true },
    agenda: { label: 'Agenda', required: true, max: 150, list: true },
    deskripsi: { type: 'longtext', label: 'Deskripsi' },
    pic_member_id: { type: 'ref', ref: 'members', label: 'PIC', list: true },
    division_id: { type: 'ref', ref: 'divisions', label: 'Divisi' },
    lokasi: { label: 'Lokasi', max: 120 },
    perlengkapan: { type: 'longtext', label: 'Perlengkapan', max: 1000 },
    catatan_mc: { type: 'longtext', label: 'Naskah/catatan MC', max: 5000 },
    status: { type: 'enum', options: ['Belum', 'Berjalan', 'Selesai', 'Dibatalkan'], label: 'Status', def: 'Belum', list: true },
    mulai_aktual: { type: 'time', label: 'Mulai (aktual)' },
    selesai_aktual: { type: 'time', label: 'Selesai (aktual)' },
    publik: { type: 'bool', label: 'Tampilkan di situs publik' }
  },
  sort: function (a, b) {
    var ma = minutesOf(a.mulai_rencana), mb = minutesOf(b.mulai_rencana);
    if (ma !== mb) return ma - mb;
    return (a.urutan || 0) - (b.urutan || 0);
  },
  beforeSave: function (ctx, data, existing) {
    var s = data.mulai_rencana || (existing && existing.mulai_rencana);
    var e = data.selesai_rencana || (existing && existing.selesai_rencana);
    if (s && e && minutesOf(e) <= minutesOf(s)) throw new AppError('BAD_REQUEST', 'Jam selesai harus setelah jam mulai.');
    if (data.publik && (!existing || !existing.publik)) requirePublisher(ctx);
  },
  decorate: function (rows) {
    var active = rows.filter(function (r) { return r.status !== 'Dibatalkan'; });
    return rows.map(function (r) {
      var s = minutesOf(r.mulai_rencana), e = minutesOf(r.selesai_rencana);
      r._durasi = s !== null && e !== null ? e - s : null;
      if (r.mulai_aktual && r.selesai_aktual) r._durasiAktual = minutesOf(r.selesai_aktual) - minutesOf(r.mulai_aktual);
      r._bentrok = r.status === 'Dibatalkan' ? [] : active.filter(function (o) {
        if (o.id === r.id) return false;
        var os = minutesOf(o.mulai_rencana), oe = minutesOf(o.selesai_rencana);
        return s < oe && os < e;
      }).map(function (o) { return o.agenda; });
      return r;
    });
  }
});

defineEntity('dokumen', {
  sheet: 'Documents', modul: 'dokumen', label: 'Surat & dokumen', ownerField: 'pic_member_id', deleteLevels: ['D'],
  fields: {
    kategori: { type: 'enum', options: DOC_KATEGORI, label: 'Kategori', required: true, list: true },
    nama: { label: 'Nama dokumen', required: true, max: 200, list: true },
    nomor_surat: { label: 'Nomor surat', max: 120, list: true, hint: 'Kosongkan lalu tekan "Buat nomor" untuk penomoran otomatis.' },
    tanggal: { type: 'date', label: 'Tanggal', list: true },
    pengirim: { label: 'Pengirim', max: 150 },
    penerima: { label: 'Penerima', max: 150 },
    deskripsi: { type: 'longtext', label: 'Deskripsi' },
    pic_member_id: { type: 'ref', ref: 'members', label: 'PIC' },
    status: { type: 'enum', options: DOC_STATUS, label: 'Status', def: 'Konsep', list: true },
    drive_file_id: { type: 'file', label: 'Berkas (PDF/DOCX)' },
    versi: { type: 'number', label: 'Versi', readonly: true },
    publik: { type: 'bool', label: 'Terbitkan di situs publik (hanya laporan yang disetujui)' }
  },
  sort: function (a, b) { return String(a.tanggal || '') < String(b.tanggal || '') ? 1 : -1; },
  beforeSave: function (ctx, data, existing) {
    if (data.drive_file_id && (!existing || existing.drive_file_id !== data.drive_file_id)) {
      data.versi = (existing && existing.versi ? existing.versi : 0) + 1;
    }
    if (data.publik && (!existing || !existing.publik)) {
      requirePublisher(ctx);
      var st = data.status || (existing && existing.status);
      if (['Disetujui', 'Selesai'].indexOf(st) === -1) throw new AppError('BAD_REQUEST', 'Hanya dokumen berstatus Disetujui/Selesai yang boleh dipublikasikan.');
      var fileId = data.drive_file_id || (existing && existing.drive_file_id);
      if (fileId) data.public_file_id = Files.publish(fileId);
    }
  },
  afterSave: function (ctx, saved, existing) {
    if (saved.drive_file_id && (!existing || existing.drive_file_id !== saved.drive_file_id)) {
      Db.insert('DocumentRevisions', { document_id: saved.id, versi: saved.versi || 1, drive_file_id: saved.drive_file_id, catatan: 'Berkas diunggah' }, ctx.user.id);
    }
  }
});

defineEntity('kontak', {
  sheet: 'Contacts', modul: 'dokumen', label: 'Kontak mitra', deleteLevels: ['D'],
  fields: {
    nama: { label: 'Nama', required: true, max: 120, list: true },
    instansi: { label: 'Instansi', max: 150, list: true },
    jabatan: { label: 'Jabatan', max: 100 },
    telepon: { label: 'Telepon', max: 30, list: true },
    email: { label: 'Email', max: 120 },
    kategori: { type: 'enum', options: ['Sekolah mitra', 'Kampus', 'Vendor', 'Narasumber', 'Lainnya'], label: 'Kategori', def: 'Sekolah mitra', list: true },
    catatan: { type: 'longtext', label: 'Catatan komunikasi' }
  }
});

defineEntity('inventaris', {
  sheet: 'Inventory', modul: 'operasional', label: 'Inventaris & perlengkapan', ownerField: 'pic_member_id', deleteLevels: ['D'],
  fields: {
    nama: { label: 'Nama barang', required: true, max: 150, list: true },
    jumlah: { type: 'number', label: 'Jumlah', min: 0, def: 1, list: true },
    sumber: { type: 'enum', options: ['Milik panitia', 'Pinjam', 'Beli'], label: 'Sumber', def: 'Pinjam', list: true },
    pemilik: { label: 'Pemilik/peminjam dari', max: 150 },
    kondisi: { type: 'enum', options: ['Baik', 'Rusak ringan', 'Rusak berat'], label: 'Kondisi', def: 'Baik' },
    pic_member_id: { type: 'ref', ref: 'members', label: 'PIC', list: true },
    status_cek: { type: 'enum', options: ['Belum dicek', 'Siap', 'Dipinjam', 'Dikembalikan', 'Hilang'], label: 'Status', def: 'Belum dicek', list: true },
    dipinjam_at: { type: 'date', label: 'Tanggal dipinjam' },
    dikembalikan_at: { type: 'date', label: 'Tanggal dikembalikan' },
    catatan: { type: 'longtext', label: 'Catatan' }
  }
});

defineEntity('anggaran', {
  sheet: 'Budget', modul: 'keuangan', label: 'Anggaran', writeLevels: ['K'],
  readScope: { A: 'all' },
  fields: {
    kategori: { label: 'Kategori', required: true, max: 80, list: true },
    nominal_rencana: { type: 'number', label: 'Nominal rencana (Rp)', required: true, min: 0, list: true },
    catatan: { type: 'longtext', label: 'Catatan' }
  }
});

var RAB_KATEGORI = ['A. Konsumsi', 'B. Perlengkapan kegiatan', 'C. Cetak bahan kegiatan', 'D. Teknis dan pendukung', 'E. Dana tak terduga'];

defineEntity('rab', {
  sheet: 'BudgetItems', modul: 'keuangan', label: 'Rincian RAB', writeLevels: ['K'],
  readScope: { A: 'all' },
  fields: {
    kategori: { type: 'enum', options: RAB_KATEGORI, label: 'Kategori', required: true, list: true },
    nama: { label: 'Nama kebutuhan', required: true, max: 120, list: true },
    spesifikasi: { label: 'Spesifikasi', max: 200 },
    volume: { type: 'number', label: 'Volume', required: true, min: 0, list: true },
    satuan: { label: 'Satuan', required: true, max: 30, list: true },
    harga_satuan: { type: 'number', label: 'Harga satuan (Rp)', required: true, min: 0, list: true },
    catatan: { type: 'longtext', label: 'Catatan (misalnya sumber harga atau nomor nota)' }
  }
});

defineEntity('pemasukan', {
  sheet: 'Income', modul: 'keuangan', label: 'Pemasukan lain', writeLevels: ['K'],
  fields: {
    tanggal: { type: 'date', label: 'Tanggal', required: true, list: true },
    sumber: { label: 'Sumber', required: true, max: 150, list: true },
    nominal: { type: 'number', label: 'Nominal (Rp)', required: true, min: 1, list: true },
    keterangan: { type: 'longtext', label: 'Keterangan' },
    akun_kas: { type: 'enum', options: AKUN_KAS, label: 'Akun kas', def: 'Tunai', list: true },
    bukti_file_id: { type: 'file', label: 'Bukti penerimaan' }
  },
  sort: function (a, b) { return String(a.tanggal) < String(b.tanggal) ? 1 : -1; }
});

defineEntity('iuran', {
  sheet: 'Dues', modul: 'keuangan', label: 'Kewajiban iuran', writeLevels: ['K'], ownerField: 'member_id',
  readScope: { A: 'own' },
  fields: {
    member_id: { type: 'ref', ref: 'members', label: 'Anggota', required: true, list: true },
    nominal_kewajiban: { type: 'number', label: 'Nominal kewajiban (Rp)', required: true, min: 0, list: true },
    jatuh_tempo: { type: 'date', label: 'Jatuh tempo', list: true },
    catatan: { type: 'longtext', label: 'Catatan' }
  },
  beforeSave: function (ctx, data, existing) {
    var mid = data.member_id || (existing && existing.member_id);
    var dup = Crud.activeRows({ sheet: 'Dues' }).filter(function (d) { return d.member_id === mid && (!existing || d.id !== existing.id); });
    if (dup.length) throw new AppError('CONFLICT', 'Anggota ini sudah punya data kewajiban iuran.');
  },
  beforeDelete: function (ctx, row) {
    if (Db.where('DuesPayments', function (p) { return p.dues_id === row.id; }).length) {
      throw new AppError('CONFLICT', 'Sudah ada pembayaran. Hapus pembayaran terlebih dahulu.');
    }
  },
  decorate: function (rows) { return Finance.decorateDues(rows); }
});

defineEntity('bayar_iuran', {
  sheet: 'DuesPayments', modul: 'keuangan', label: 'Pembayaran iuran', writeLevels: ['K'],
  readScope: { A: 'own' },
  ownFn: function (ctx, row) { var d = Db.byId('Dues', row.dues_id); return !!(d && ctx.member && d.member_id === ctx.member.id); },
  fields: {
    dues_id: { type: 'ref', ref: 'dues', label: 'Kewajiban iuran', required: true, list: true },
    tanggal: { type: 'date', label: 'Tanggal bayar', required: true, list: true },
    nominal: { type: 'number', label: 'Nominal (Rp)', required: true, min: 1, list: true },
    metode: { type: 'enum', options: ['Tunai', 'Transfer', 'E-wallet'], label: 'Metode', def: 'Tunai', list: true },
    akun_kas: { type: 'enum', options: AKUN_KAS, label: 'Masuk ke akun kas', def: 'Tunai' },
    bukti_file_id: { type: 'file', label: 'Bukti pembayaran' },
    catatan: { label: 'Catatan', max: 300 }
  },
  sort: function (a, b) { return String(a.tanggal) < String(b.tanggal) ? 1 : -1; },
  decorate: function (rows) {
    var dues = {}; Db.all('Dues').forEach(function (d) { dues[d.id] = d; });
    var members = {}; Db.all('Members').forEach(function (m) { members[m.id] = m.nama; });
    return rows.map(function (r) { var d = dues[r.dues_id]; r._anggota = d ? members[d.member_id] || '' : ''; return r; });
  }
});

defineEntity('pengeluaran', {
  sheet: 'Expenses', modul: 'keuangan', label: 'Pengeluaran', writeLevels: ['K', 'A'], deleteLevels: ['A'],
  ownerField: 'pic_member_id', readScope: { A: 'own' },
  editableByOwner: function (row) { return ['Draf', 'Perlu revisi'].indexOf(row.status_pengajuan) !== -1; },
  fields: {
    tanggal: { type: 'date', label: 'Tanggal', required: true, list: true },
    budget_id: { type: 'ref', ref: 'budget', label: 'Kategori anggaran', list: true },
    nominal: { type: 'number', label: 'Nominal (Rp)', required: true, min: 1, list: true },
    penerima: { label: 'Toko/penerima', required: true, max: 150, list: true },
    division_id: { type: 'ref', ref: 'divisions', label: 'Divisi pengaju' },
    pic_member_id: { type: 'ref', ref: 'members', label: 'PIC' },
    deskripsi: { type: 'longtext', label: 'Nama kebutuhan & deskripsi', required: true },
    akun_kas: { type: 'enum', options: AKUN_KAS, label: 'Dibayar dari akun kas', def: 'Tunai' },
    bukti_file_ids: { type: 'files', label: 'Nota/kuitansi/bukti transfer' },
    reimburse_member_id: { type: 'ref', ref: 'members', label: 'Reimburse ke anggota (jika memakai uang pribadi)' },
    status_pengajuan: { type: 'enum', options: ['Draf', 'Diajukan', 'Diverifikasi', 'Disetujui', 'Ditolak', 'Perlu revisi'], label: 'Status pengajuan', readonly: true, list: true },
    status_pembayaran: { type: 'enum', options: ['Belum dibayar', 'Dibayar', 'Dibatalkan'], label: 'Status pembayaran', readonly: true, list: true }
  },
  sort: function (a, b) { return String(a.tanggal) < String(b.tanggal) ? 1 : -1; },
  beforeSave: function (ctx, data, existing) {
    if (!existing) {
      data.status_pengajuan = 'Draf';
      data.status_pembayaran = 'Belum dibayar';
      if (!data.pic_member_id && ctx.member) data.pic_member_id = ctx.member.id;
    } else if (existing.status_pembayaran === 'Dibayar') {
      throw new AppError('CONFLICT', 'Pengeluaran yang sudah dibayar tidak bisa diubah. Buat catatan koreksi.');
    }
  },
  beforeDelete: function (ctx, row) {
    if (row.status_pembayaran === 'Dibayar') throw new AppError('CONFLICT', 'Pengeluaran yang sudah dibayar tidak bisa dihapus.');
  }
});

defineEntity('konsumsi_item', {
  sheet: 'ConsumptionItems', modul: 'konsumsi', label: 'Item konsumsi', deleteLevels: ['D'],
  fields: {
    nama: { label: 'Nama konsumsi', required: true, max: 100, list: true },
    sasaran: { type: 'enum', options: ['Peserta', 'Panitia', 'Peserta dan panitia'], label: 'Untuk', def: 'Peserta dan panitia', list: true },
    stok: { type: 'number', label: 'Jumlah pesanan/stok', required: true, min: 0, list: true },
    harga: { type: 'number', label: 'Harga satuan (Rp)', min: 0, list: true },
    vendor: { label: 'Vendor', max: 150 },
    expense_id: { label: 'Kode pengeluaran terkait (opsional)', max: 60 }
  },
  beforeDelete: function (ctx, row) {
    if (Db.where('ConsumptionDistributions', function (x) { return x.item_id === row.id; }).length) {
      throw new AppError('CONFLICT', 'Item sudah dibagikan; tidak bisa dihapus.');
    }
  }
});

defineEntity('materi', {
  sheet: 'Materials', modul: 'materi', label: 'Materi edukasi', deleteLevels: ['D'],
  readScope: { S: 'all' }, createLevels: ['S'], writeLevels: ['K', 'D', 'S'],
  fields: {
    judul: { label: 'Judul', required: true, max: 200, list: true },
    kategori: { label: 'Kategori', max: 80, list: true },
    urutan: { type: 'number', label: 'Urutan', min: 0, def: 99 },
    tujuan: { type: 'longtext', label: 'Tujuan pembelajaran' },
    isi: { type: 'longtext', label: 'Isi materi (teks)', max: 30000 },
    drive_file_id: { type: 'file', label: 'Berkas PDF/PPT/infografis' },
    youtube_url: { type: 'url', youtube: true, label: 'Video YouTube' },
    referensi: { type: 'longtext', label: 'Referensi' },
    status_publikasi: { type: 'enum', options: ['Draf', 'Diajukan', 'Publik'], label: 'Status', def: 'Draf', list: true }
  },
  sort: function (a, b) { return (a.urutan || 0) - (b.urutan || 0); },
  beforeSave: function (ctx, data, existing) {
    if (data.status_publikasi === 'Publik' && (!existing || existing.status_publikasi !== 'Publik')) {
      requirePublisher(ctx);
      var fid = data.drive_file_id || (existing && existing.drive_file_id);
      if (fid) data.public_file_id = Files.publish(fid);
    }
  }
});

defineEntity('soal', {
  sheet: 'Questions', modul: 'materi', label: 'Bank soal', deleteLevels: ['D'],
  fields: {
    bank: { label: 'Nama bank soal', required: true, max: 80, def: 'Latihan', list: true },
    jenis: { type: 'enum', options: ['Latihan', 'Pre-test', 'Post-test'], label: 'Jenis', def: 'Latihan', list: true },
    pertanyaan: { type: 'longtext', label: 'Pertanyaan', required: true, max: 1000, list: true },
    opsi_json: { type: 'lines', label: 'Pilihan jawaban (satu per baris, 2–6 pilihan)', required: true },
    kunci: { type: 'number', label: 'Nomor jawaban benar (1 = pilihan pertama)', required: true, min: 1, max: 6 },
    pembahasan: { type: 'longtext', label: 'Pembahasan' },
    poin: { type: 'number', label: 'Poin', min: 0, def: 10 },
    durasi: { type: 'number', label: 'Durasi (detik)', min: 0, def: 30 }
  },
  beforeSave: function (ctx, data, existing) {
    var opsi = data.opsi_json || (existing && existing.opsi_json) || [];
    if (opsi.length < 2 || opsi.length > 6) throw new AppError('BAD_REQUEST', 'Isi 2 sampai 6 pilihan jawaban.');
    var k = data.kunci || (existing && Number(existing.kunci));
    if (k > opsi.length) throw new AppError('BAD_REQUEST', 'Nomor jawaban benar melebihi jumlah pilihan.');
    if (data.kunci) data.kunci = String(data.kunci);
  }
});

defineEntity('dokumentasi', {
  sheet: 'Media', modul: 'materi', label: 'Dokumentasi', deleteLevels: ['D'],
  createLevels: ['S'], writeLevels: ['K', 'D', 'S'], readScope: { S: 'all' },
  fields: {
    album: { label: 'Album', max: 100, list: true },
    kategori: { type: 'enum', options: MEDIA_KATEGORI, label: 'Kategori', def: 'Persiapan', list: true },
    drive_file_id: { type: 'file', label: 'Foto', hint: 'Foto dikompres otomatis sebelum diunggah. Video besar unggah ke YouTube (tidak publik).' },
    youtube_url: { type: 'url', youtube: true, label: 'Video YouTube' },
    keterangan: { label: 'Keterangan', max: 300, list: true },
    tanggal: { type: 'date', label: 'Tanggal', list: true },
    agenda_id: { type: 'ref', ref: 'agenda', label: 'Agenda terkait' },
    ada_peserta: { type: 'bool', label: 'Ada wajah peserta (siswa) di foto' },
    izin_publikasi: { type: 'bool', label: 'Sudah ada izin publikasi dari sekolah/wali' },
    status_publikasi: { type: 'enum', options: ['Internal', 'Diajukan', 'Publik'], label: 'Status', def: 'Internal', list: true }
  },
  sort: function (a, b) { return String(a.tanggal || '') < String(b.tanggal || '') ? 1 : -1; },
  beforeSave: function (ctx, data, existing) {
    var merged = {};
    if (existing) Object.keys(existing).forEach(function (k) { merged[k] = existing[k]; });
    Object.keys(data).forEach(function (k) { merged[k] = data[k]; });
    if (merged.status_publikasi === 'Publik' && (!existing || existing.status_publikasi !== 'Publik')) {
      requirePublisher(ctx);
      if (merged.ada_peserta && !merged.izin_publikasi) {
        throw new AppError('BAD_REQUEST', 'Foto berisi peserta hanya boleh dipublikasikan bila sudah ada izin publikasi.');
      }
      if (merged.drive_file_id) data.public_file_id = Files.publish(merged.drive_file_id);
    }
  }
});

defineEntity('form_evaluasi', {
  sheet: 'EvaluationForms', modul: 'evaluasi', label: 'Formulir evaluasi',
  fields: {
    judul: { label: 'Judul formulir', required: true, max: 150, list: true },
    target: { type: 'enum', options: ['Peserta', 'Panitia'], label: 'Untuk', def: 'Peserta', list: true },
    pertanyaan_json: { type: 'json', label: 'Pertanyaan', hint: 'Diatur dari halaman Evaluasi.' },
    anonim: { type: 'bool', label: 'Anonim (nama tidak wajib)', def: true },
    buka: { type: 'datetime', label: 'Dibuka mulai' },
    tutup: { type: 'datetime', label: 'Ditutup pada' },
    status: { type: 'enum', options: ['Draf', 'Dibuka', 'Ditutup'], label: 'Status', def: 'Draf', list: true }
  },
  beforeSave: function (ctx, data, existing) {
    var q = data.pertanyaan_json || (existing && existing.pertanyaan_json);
    if (q) Evaluation.validateQuestions(q);
  }
});

// ===================================================================== 17_Tasks.js
/**
 * 17_Tasks.js — Riwayat & komentar tugas, tindak lanjut notulen, absensi panitia.
 */

var Tasks = {
  activity: function (ctx, taskId, jenis, isi, fileId) {
    return Db.insert('TaskActivity', { task_id: taskId, jenis: jenis, isi: Util.cleanText(isi, 2000), file_id: fileId || '' }, ctx.user.id);
  },

  /** Pastikan pengguna boleh melihat tugas (memakai aturan entitas 'tugas'). */
  visibleTask: function (ctx, taskId) {
    var d = Crud.def('tugas');
    var t = Db.byId('Tasks', taskId);
    if (!t) throw new AppError('NOT_FOUND', 'Tugas tidak ditemukan.');
    var lv = Crud.levels(ctx, d);
    if (!Crud.canRead(ctx, d, t, lv)) throw new AppError('FORBIDDEN', 'Anda tidak memiliki akses ke tugas ini.');
    return t;
  },

  detail: function (ctx, data) {
    var t = Tasks.visibleTask(ctx, data.id);
    var users = {};
    Db.all('Users').forEach(function (u) { users[u.id] = u.member_id; });
    var members = {};
    Db.all('Members').forEach(function (m) { members[m.id] = m.nama; });
    var acts = Db.where('TaskActivity', function (a) { return a.task_id === t.id; })
      .sort(function (a, b) { return a.created_at < b.created_at ? -1 : 1; })
      .map(function (a) { return { id: a.id, jenis: a.jenis, isi: a.isi, file_id: a.file_id, waktu: a.created_at, oleh: members[users[a.created_by]] || 'Sistem' }; });
    return { task: t, activity: acts };
  },

  comment: function (ctx, data) {
    var t = Tasks.visibleTask(ctx, data.id);
    var isi = Util.cleanText(data.isi, 2000);
    if (!isi && !data.file_id) throw new AppError('BAD_REQUEST', 'Komentar kosong.');
    var row = Tasks.activity(ctx, t.id, data.file_id ? 'lampiran' : 'komentar', isi || 'Lampiran ditambahkan', data.file_id);
    return { id: row.id };
  },

  /** Ubah baris "TL: ..." di notulen menjadi tugas. */
  createFollowups: function (ctx, data) {
    var ag = Db.byId('Agenda', data.agenda_id);
    if (!ag) throw new AppError('NOT_FOUND', 'Agenda tidak ditemukan.');
    var items = Array.isArray(data.items) ? data.items : [];
    if (!items.length) throw new AppError('BAD_REQUEST', 'Tidak ada tindak lanjut yang dipilih.');
    var created = [];
    items.slice(0, 30).forEach(function (it) {
      var saved = Crud.save(ctx, 'tugas', {
        judul: it.judul, pic_member_id: it.pic_member_id || '', tenggat: it.tenggat || '',
        division_id: it.division_id || '', deskripsi: 'Tindak lanjut dari: ' + ag.judul, status: 'Belum dimulai', prioritas: 'Sedang'
      });
      Db.update('Tasks', saved.id, { source_agenda_id: ag.id }, ctx.user.id);
      created.push(saved.id);
    });
    return { created: created.length };
  },

  // ----------------------------------------------------------- absensi panitia

  attendanceFor: function (ctx, data) {
    var ag = Db.byId('Agenda', data.agenda_id);
    if (!ag) throw new AppError('NOT_FOUND', 'Agenda tidak ditemukan.');
    var rows = Db.where('CommitteeAttendance', function (a) { return a.agenda_id === ag.id; });
    var byMember = {};
    rows.forEach(function (r) { byMember[r.member_id] = r; });
    return Crud.refs().members.map(function (m) {
      var r = byMember[m.id];
      return { member_id: m.id, nama: m.nama, divisi: m.divisi, status: r ? r.status : '', check_in: r ? r.check_in : '', check_out: r ? r.check_out : '', catatan: r ? r.catatan : '' };
    });
  },

  setAttendance: function (ctx, data) {
    var ag = Db.byId('Agenda', data.agenda_id);
    if (!ag) throw new AppError('NOT_FOUND', 'Agenda tidak ditemukan.');
    var self = ctx.member && data.member_id === ctx.member.id;
    if (!self && !Perm.has(ctx.perms, 'agenda', ['K'])) throw new AppError('FORBIDDEN', 'Hanya pengelola agenda yang bisa mengisi absensi orang lain.');
    var status = String(data.status || '');
    if (['Hadir', 'Izin', 'Sakit', 'Tidak hadir'].indexOf(status) === -1) throw new AppError('BAD_REQUEST', 'Status kehadiran tidak valid.');
    if (!Db.byId('Members', data.member_id)) throw new AppError('NOT_FOUND', 'Anggota tidak ditemukan.');
    var existing = Db.first('CommitteeAttendance', function (a) { return a.agenda_id === ag.id && a.member_id === data.member_id; });
    var now = Util.nowIso();
    var patch = { status: status, catatan: Util.cleanText(data.catatan, 200) };
    if (data.checkout) patch.check_out = now;
    else if (status === 'Hadir' && (!existing || !existing.check_in)) patch.check_in = now;
    if (existing) Db.update('CommitteeAttendance', existing.id, patch, ctx.user.id);
    else { patch.agenda_id = ag.id; patch.member_id = data.member_id; Db.insert('CommitteeAttendance', patch, ctx.user.id); }
    return { saved: true };
  },

  attendanceRecap: function () {
    var members = Crud.refs().members;
    var agendas = Crud.activeRows({ sheet: 'Agenda' });
    var ids = {};
    agendas.forEach(function (a) { ids[a.id] = true; });
    var rows = Db.where('CommitteeAttendance', function (a) { return ids[a.agenda_id]; });
    var perMember = members.map(function (m) {
      var mine = rows.filter(function (r) { return r.member_id === m.id; });
      var c = { Hadir: 0, Izin: 0, Sakit: 0, 'Tidak hadir': 0 };
      mine.forEach(function (r) { if (c[r.status] !== undefined) c[r.status]++; });
      return { member_id: m.id, nama: m.nama, divisi: m.divisi, hadir: c.Hadir, izin: c.Izin, sakit: c.Sakit, tidak_hadir: c['Tidak hadir'], tercatat: mine.length };
    });
    var perDivisi = {};
    perMember.forEach(function (p) {
      var k = p.divisi || 'Tanpa divisi';
      perDivisi[k] = perDivisi[k] || { divisi: k, hadir: 0, tercatat: 0 };
      perDivisi[k].hadir += p.hadir; perDivisi[k].tercatat += p.tercatat;
    });
    return { agendaCount: agendas.length, perMember: perMember, perDivisi: Object.keys(perDivisi).map(function (k) { return perDivisi[k]; }) };
  }
};

// ===================================================================== 18_Finance.js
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

// ===================================================================== 19_Participants.js
/**
 * 19_Participants.js — Registrasi peserta langsung pada Hari-H.
 *
 * Keputusan final: TIDAK ada prapendaftaran. Petugas menginput nama, kelas, jurusan;
 * simpan = HADIR. Nomor peserta per meja (A-001) diberikan server di bawah lock,
 * sehingga tetap unik walau beberapa meja bekerja bersamaan.
 * client_request_id membuat pengiriman ulang (antrean offline) tidak tercatat dua kali.
 */

var Participants = {
  normalizeName: function (nama) {
    return String(nama || '').toLowerCase().replace(/[^a-z0-9\u00C0-\u024F ]/g, ' ').replace(/\s+/g, ' ').trim();
  },

  splitList: function (s) {
    return String(s || '').split(/[,\n]/).map(function (x) { return x.trim(); }).filter(Boolean);
  },

  config: function () {
    var s = Settings.map();
    var meja = Participants.splitList(s.meja_registrasi);
    return {
      kelas: Participants.splitList(s.daftar_kelas),
      jurusan: Participants.splitList(s.daftar_jurusan),
      meja: meja.length ? meja : ['A', 'B', 'C']
    };
  },

  publicRow: function (p) {
    return {
      id: p.id, nomor_peserta: p.nomor_peserta, nama: p.nama, kelas: p.kelas, jurusan: p.jurusan,
      registered_at: p.registered_at, meja: p.meja, flag_ganda: !!p.flag_ganda, izin_foto: p.izin_foto,
      catatan_koreksi: p.catatan_koreksi, client_request_id: p.client_request_id
    };
  },

  active: function () {
    return Crud.activeRows({ sheet: 'Participants' });
  },

  registerOne: function (ctx, item, existingRows) {
    var cid = Util.cleanText(item.client_request_id, 64);
    if (!cid) throw new AppError('BAD_REQUEST', 'client_request_id wajib.');
    var prev = Db.first('Participants', function (p) { return p.client_request_id === cid; }, { includeDeleted: true });
    if (prev) return { participant: Participants.publicRow(prev), replayed: true, duplicate: !!prev.flag_ganda };

    var nama = Util.requireText(item.nama, 'Nama', 120);
    var kelas = Util.requireText(item.kelas, 'Kelas', 40);
    var jurusan = Util.requireText(item.jurusan, 'Jurusan', 80);
    var cfg = Participants.config();
    var meja = Util.cleanText(item.meja, 10).toUpperCase() || cfg.meja[0];
    if (!/^[A-Z0-9]{1,3}$/.test(meja)) throw new AppError('BAD_REQUEST', 'Kode meja tidak valid.');

    var nn = Participants.normalizeName(nama);
    var dupOf = existingRows.filter(function (p) {
      return p.nama_normal === nn && String(p.kelas).toLowerCase() === kelas.toLowerCase() && String(p.jurusan).toLowerCase() === jurusan.toLowerCase();
    })[0];

    // Waktu kedatangan dari perangkat (antrean offline) diterima bila wajar: tidak di masa depan, maksimal 24 jam lalu.
    var at = Util.nowIso();
    if (item.registered_at) {
      var t = new Date(item.registered_at).getTime();
      if (!isNaN(t) && t <= Date.now() + 60000 && t >= Date.now() - 86400000) at = new Date(t).toISOString();
    }
    var nomor = meja + '-' + Util.pad(Db.nextCounter('peserta', meja, ''), 3);
    var row = Db.insert('Participants', {
      nomor_peserta: nomor, nama: nama, nama_normal: nn, kelas: kelas, jurusan: jurusan,
      registered_at: at, registered_by: ctx.user.id, meja: meja, client_request_id: cid,
      izin_foto: Util.cleanText(item.izin_foto, 20), status: 'Hadir', flag_ganda: !!dupOf, catatan_koreksi: ''
    }, ctx.user.id);
    existingRows.push(row);
    return { participant: Participants.publicRow(row), replayed: false, duplicate: !!dupOf, duplicateOf: dupOf ? dupOf.nomor_peserta : '' };
  },

  register: function (ctx, data) {
    var r = Participants.registerOne(ctx, data, Participants.active());
    if (!r.replayed) Audit.log(ctx, 'registrasi_peserta', 'Participants', r.participant.id, r.participant.nomor_peserta + (r.duplicate ? ' (kemungkinan ganda)' : ''));
    return r;
  },

  /** Kirim banyak registrasi sekaligus (sinkronisasi antrean offline). */
  registerBatch: function (ctx, data) {
    var items = Array.isArray(data.items) ? data.items.slice(0, 60) : [];
    var rows = Participants.active();
    var results = items.map(function (it) {
      try { var r = Participants.registerOne(ctx, it, rows); r.ok = true; r.client_request_id = it.client_request_id; return r; }
      catch (e) { return { ok: false, client_request_id: it.client_request_id, error: e.message }; }
    });
    var created = results.filter(function (r) { return r.ok && !r.replayed; }).length;
    if (created) Audit.log(ctx, 'registrasi_peserta_sinkron', 'Participants', '', created + ' peserta dari antrean');
    return { results: results };
  },

  list: function () {
    return Participants.active().sort(function (a, b) { return a.registered_at < b.registered_at ? 1 : -1; }).map(Participants.publicRow);
  },

  update: function (ctx, data) {
    var p = Db.byId('Participants', data.id);
    if (!p) throw new AppError('NOT_FOUND', 'Peserta tidak ditemukan.');
    var patch = {};
    if (data.nama !== undefined) { patch.nama = Util.requireText(data.nama, 'Nama', 120); patch.nama_normal = Participants.normalizeName(patch.nama); }
    if (data.kelas !== undefined) patch.kelas = Util.requireText(data.kelas, 'Kelas', 40);
    if (data.jurusan !== undefined) patch.jurusan = Util.requireText(data.jurusan, 'Jurusan', 80);
    if (data.izin_foto !== undefined) patch.izin_foto = Util.cleanText(data.izin_foto, 20);
    if (data.flag_ganda !== undefined) patch.flag_ganda = !!data.flag_ganda;
    patch.catatan_koreksi = Util.cleanText(data.catatan_koreksi || ('Dikoreksi ' + Util.nowIso().substring(0, 16)), 300);
    var saved = Db.update('Participants', p.id, patch, ctx.user.id);
    Audit.log(ctx, 'koreksi_peserta', 'Participants', p.id, p.nomor_peserta + ': ' + Object.keys(patch).join(', '));
    return Participants.publicRow(saved);
  },

  cancel: function (ctx, data) {
    var p = Db.byId('Participants', data.id);
    if (!p) throw new AppError('NOT_FOUND', 'Peserta tidak ditemukan.');
    var alasan = Util.requireText(data.alasan, 'Alasan pembatalan', 200);
    if (Db.where('ConsumptionDistributions', function (c) { return c.penerima_id === p.id; }).length) {
      throw new AppError('CONFLICT', 'Peserta sudah menerima konsumsi. Batalkan catatan konsumsi terlebih dahulu.');
    }
    Db.update('Participants', p.id, { status: 'Dibatalkan', catatan_koreksi: alasan, deleted_at: Util.nowIso() }, ctx.user.id);
    Audit.log(ctx, 'batal_registrasi', 'Participants', p.id, p.nomor_peserta + ': ' + alasan);
    return { cancelled: true };
  },

  stats: function () {
    var rows = Participants.active();
    var group = function (field) {
      var m = {};
      rows.forEach(function (r) { var k = r[field] || '–'; m[k] = (m[k] || 0) + 1; });
      return Object.keys(m).sort().map(function (k) { return { nama: k, jumlah: m[k] }; });
    };
    var slots = {};
    rows.forEach(function (r) {
      var wib = new Date(new Date(r.registered_at).getTime() + 7 * 3600000).toISOString();
      var hh = wib.substring(11, 13), mm = Math.floor(parseInt(wib.substring(14, 16), 10) / 15) * 15;
      var k = hh + ':' + Util.pad(mm, 2);
      slots[k] = (slots[k] || 0) + 1;
    });
    return {
      hadir: rows.length,
      kemungkinanGanda: rows.filter(function (r) { return r.flag_ganda; }).length,
      perKelas: group('kelas'),
      perJurusan: group('jurusan'),
      perMeja: group('meja'),
      per15Menit: Object.keys(slots).sort().map(function (k) { return { jam: k, jumlah: slots[k] }; }),
      diperbarui: Util.nowIso()
    };
  }
};

// ===================================================================== 20_Consumption.js
/**
 * 20_Consumption.js — Distribusi konsumsi.
 * Penerima hanya peserta yang sudah tercatat hadir atau panitia aktif.
 * Satu item hanya bisa diterima satu kali per orang (kunci unik item + penerima, di bawah lock).
 */

var Consumption = {
  items: function () {
    return Crud.activeRows({ sheet: 'ConsumptionItems' });
  },

  distributions: function () {
    return Crud.activeRows({ sheet: 'ConsumptionDistributions' });
  },

  give: function (ctx, data) {
    var item = Db.byId('ConsumptionItems', data.item_id);
    if (!item) throw new AppError('NOT_FOUND', 'Item konsumsi tidak ditemukan.');
    var jenis = data.penerima_jenis === 'panitia' ? 'panitia' : 'peserta';
    if (jenis === 'peserta' && item.sasaran === 'Panitia') throw new AppError('BAD_REQUEST', 'Item ini khusus panitia.');
    if (jenis === 'panitia' && item.sasaran === 'Peserta') throw new AppError('BAD_REQUEST', 'Item ini khusus peserta.');
    var who = jenis === 'peserta' ? Db.byId('Participants', data.penerima_id) : Db.byId('Members', data.penerima_id);
    if (!who) throw new AppError('NOT_FOUND', jenis === 'peserta' ? 'Peserta tidak ditemukan atau belum registrasi.' : 'Panitia tidak ditemukan.');

    var cid = Util.cleanText(data.client_request_id, 64);
    if (cid) {
      var replay = Db.first('ConsumptionDistributions', function (d) { return d.client_request_id === cid; });
      if (replay) return { ok: true, replayed: true, id: replay.id };
    }
    var prev = Db.first('ConsumptionDistributions', function (d) { return d.item_id === item.id && d.penerima_id === who.id; });
    if (prev) {
      var petugas = Db.byId('Users', prev.petugas_id);
      var pm = petugas ? Db.byId('Members', petugas.member_id) : null;
      var jam = new Date(new Date(prev.diterima_at).getTime() + 7 * 3600000).toISOString().substring(11, 16);
      return { ok: false, duplicate: true, message: 'Sudah menerima ' + item.nama + ' pukul ' + jam + ' WIB' + (pm ? ' oleh ' + pm.nama : '') + '.' };
    }
    var given = Consumption.distributions().filter(function (d) { return d.item_id === item.id; }).length;
    if (item.stok && given >= item.stok) throw new AppError('CONFLICT', 'Stok ' + item.nama + ' sudah habis menurut catatan.');
    var row = Db.insert('ConsumptionDistributions', {
      item_id: item.id, penerima_jenis: jenis, penerima_id: who.id, diterima_at: Util.nowIso(),
      petugas_id: ctx.user.id, client_request_id: cid, konflik: false
    }, ctx.user.id);
    return { ok: true, id: row.id };
  },

  /** Batalkan catatan: petugas yang sama dalam 10 menit, atau pengelola konsumsi (K). */
  undo: function (ctx, data) {
    var row = Db.byId('ConsumptionDistributions', data.id);
    if (!row) throw new AppError('NOT_FOUND', 'Catatan tidak ditemukan.');
    var recentOwn = row.petugas_id === ctx.user.id && Date.now() - new Date(row.diterima_at).getTime() < 600000;
    if (!recentOwn && !Perm.has(ctx.perms, 'konsumsi', ['K'])) throw new AppError('FORBIDDEN', 'Hanya pengelola konsumsi yang bisa membatalkan catatan lama.');
    Db.softDelete('ConsumptionDistributions', row.id, ctx.user.id);
    Audit.log(ctx, 'batal_konsumsi', 'ConsumptionDistributions', row.id, Util.cleanText(data.alasan || 'salah ketuk', 200));
    return { undone: true };
  },

  /** Status semua item + siapa yang sudah menerima (untuk layar petugas). */
  overview: function () {
    var items = Consumption.items();
    var dist = Consumption.distributions();
    var hadir = Participants.active().length;
    var panitia = Crud.refs().members.length;
    return {
      hadir: hadir,
      panitia: panitia,
      items: items.map(function (it) {
        var mine = dist.filter(function (d) { return d.item_id === it.id; });
        var peserta = mine.filter(function (d) { return d.penerima_jenis === 'peserta'; }).length;
        var pan = mine.filter(function (d) { return d.penerima_jenis === 'panitia'; }).length;
        var sasaran = (it.sasaran !== 'Panitia' ? hadir : 0) + (it.sasaran !== 'Peserta' ? panitia : 0);
        return {
          id: it.id, nama: it.nama, sasaran: it.sasaran, stok: it.stok || 0, harga: it.harga || 0,
          dibagikanPeserta: peserta, dibagikanPanitia: pan, dibagikan: mine.length,
          belumDibagikan: Math.max(sasaran - mine.length, 0), sisaStok: (it.stok || 0) - mine.length
        };
      }),
      received: dist.map(function (d) { return { id: d.id, item_id: d.item_id, penerima_id: d.penerima_id, jenis: d.penerima_jenis, at: d.diterima_at, petugas_id: d.petugas_id }; })
    };
  }
};

// ===================================================================== 21_Certificates.js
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

// ===================================================================== 22_Evaluation.js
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

// ===================================================================== 23_Dashboard.js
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

// ===================================================================== 24_Reports.js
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
    if (!Perm.isSuper(ctx) && !Perm.has(ctx.perms, t.perm[0], t.perm[1])) throw new AppError('FORBIDDEN', 'Anda tidak memiliki akses ke laporan ini.');
    return t;
  },

  types: function (ctx) {
    return Object.keys(REPORT_TYPES).filter(function (k) {
      var t = REPORT_TYPES[k];
      return Perm.isSuper(ctx) || Perm.has(ctx.perms, t.perm[0], t.perm[1]);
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
          Perm.has(ctx.perms, 'keuangan', ['K', 'L']) ? Reports.sKeuangan(ctx) : [section('Laporan keuangan', ['Bagian ini hanya dapat disusun oleh pemegang izin keuangan (Ketua/Bendahara).'], null)],
          Reports.sEvaluasi(ctx), Reports.sDokumentasi());
        break;
    }
    return {
      jenis: jenis, title: t.label, subtitle: (s.judul_kegiatan || 'Kegiatan PKM-UNTARA') + ' · ' + (s.perguruan_tinggi || ''),
      generatedAt: Util.nowIso(), generatedBy: ctx.member ? ctx.member.nama : '', sections: sections,
      catatan: 'Disusun otomatis dari database PKM-UNTARA. Angka wajib diperiksa sebelum laporan diserahkan.'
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
    if (next === 'Diperiksa' && !Perm.has(ctx.perms, 'laporan', ['K'])) throw new AppError('FORBIDDEN', 'Pemeriksaan oleh Sekretariat/Ketua (izin laporan).');
    if ((next === 'Disetujui' || next === 'Final') && !Perm.isKetua(ctx)) throw new AppError('FORBIDDEN', 'Persetujuan laporan oleh Ketua.');
    var patch = { status: next };
    if (next === 'Diperiksa') patch.diperiksa_oleh = ctx.member ? ctx.member.nama : '';
    if (next === 'Disetujui') patch.disetujui_oleh = ctx.member ? ctx.member.nama : '';
    Db.update('Reports', r.id, patch, ctx.user.id);
    Audit.log(ctx, 'laporan_' + next.toLowerCase(), 'Reports', r.id, (REPORT_TYPES[r.jenis] || {}).label + ' v' + r.versi);
    return { status: next };
  }
};

// ===================================================================== 25_Files.js
/**
 * 25_Files.js — Unggah, ambil, dan publikasi berkas Google Drive.
 *
 * - Semua berkas internal privat milik akun proyek. Panitia mengambil berkas lewat API (files.get)
 *   hanya untuk berkas yang berada di dalam folder sistem. ID berkas hanya diketahui dari data
 *   yang memang boleh dilihat pengguna.
 * - Publikasi: berkas DISALIN ke folder Publik lalu salinannya dibagikan "siapa saja yang memiliki link".
 *   Berkas asli tetap privat.
 */

var UPLOAD_FOLDERS = ['surat', 'keuangan', 'materi', 'dokumentasi', 'sertifikat', 'laporan', 'uji'];

var Files = {
  upload: function (ctx, data) {
    var folder = String(data.folder || '');
    if (UPLOAD_FOLDERS.indexOf(folder) === -1) throw new AppError('BAD_REQUEST', 'Folder tujuan tidak dikenal.');
    if (folder === 'keuangan' && !Perm.has(ctx.perms, 'keuangan', ['K', 'A'])) throw new AppError('FORBIDDEN', 'Tidak boleh mengunggah ke folder keuangan.');
    var info = Drive.upload(folder, data.file || {});
    Audit.log(ctx, 'unggah_berkas', 'Drive', info.id, folder + '/' + info.name + ' (' + Math.round(info.size / 1024) + ' KB)');
    return info;
  },

  /** Pastikan berkas berada di dalam salah satu folder sistem. */
  insideSystem: function (file) {
    var ids = {};
    var folders = Drive.folderIds();
    Object.keys(folders).forEach(function (k) { ids[folders[k]] = true; });
    var root = Util.getProp(PROP.ROOT_FOLDER_ID);
    if (root) ids[root] = true;
    var parents = file.getParents();
    while (parents.hasNext()) { if (ids[parents.next().getId()]) return true; }
    return false;
  },

  get: function (ctx, data) {
    var id = Util.cleanText(data.id, 100);
    var file;
    try { file = DriveApp.getFileById(id); } catch (e) { throw new AppError('NOT_FOUND', 'Berkas tidak ditemukan.'); }
    if (!Files.insideSystem(file)) throw new AppError('FORBIDDEN', 'Berkas di luar folder sistem.');
    var size = file.getSize();
    if (size > 8 * 1024 * 1024) throw new AppError('BAD_REQUEST', 'Berkas terlalu besar untuk ditampilkan (maks 8 MB).');
    var blob = file.getBlob();
    return { id: id, name: file.getName(), mimeType: blob.getContentType(), size: size, base64: Utilities.base64Encode(blob.getBytes()) };
  },

  /** Salin ke folder Publik dan bagikan salinannya. Mengembalikan ID salinan publik. */
  publish: function (fileId) {
    var src;
    try { src = DriveApp.getFileById(fileId); } catch (e) { throw new AppError('NOT_FOUND', 'Berkas untuk dipublikasikan tidak ditemukan.'); }
    if (!Files.insideSystem(src)) throw new AppError('FORBIDDEN', 'Berkas di luar folder sistem.');
    var copy = src.makeCopy(src.getName(), Drive.folder('publik'));
    copy.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return copy.getId();
  }
};

// ===================================================================== 26_Jobs.js
/**
 * 26_Jobs.js — Tugas terjadwal: backup harian dan ringkasan harian WhatsApp.
 * Trigger dipasang oleh setup(). Total waktu trigger akun Gmail biasa: 90 menit/hari.
 */

var BACKUP_KEEP = 14;

var Jobs = {
  install: function () {
    var handlers = ['jobBackupHarian', 'jobRingkasanHarian'];
    ScriptApp.getProjectTriggers().forEach(function (t) {
      if (handlers.indexOf(t.getHandlerFunction()) !== -1) ScriptApp.deleteTrigger(t);
    });
    ScriptApp.newTrigger('jobBackupHarian').timeBased().everyDays(1).atHour(1).inTimezone(APP.TZ).create();
    ScriptApp.newTrigger('jobRingkasanHarian').timeBased().everyDays(1).atHour(7).inTimezone(APP.TZ).create();
    return handlers;
  },

  backup: function () {
    var id = Util.getProp(PROP.SPREADSHEET_ID);
    if (!id) throw new AppError('NOT_CONFIGURED', 'Database belum disiapkan.');
    var folder = Drive.folder('backup');
    var name = 'Backup PKM-UNTARA ' + Util.todayWib() + ' ' + Util.nowHmWib().replace(':', '');
    var copy = DriveApp.getFileById(id).makeCopy(name, folder);
    // Simpan 14 cadangan terbaru, sisanya ke Sampah (bisa dipulihkan 30 hari).
    var files = [];
    var it = folder.getFiles();
    while (it.hasNext()) { var f = it.next(); var nm = f.getName(); if (nm.indexOf('Backup PKM-UNTARA') === 0 || nm.indexOf('Backup PKM 3A2') === 0) files.push(f); }
    files.sort(function (a, b) { return b.getDateCreated().getTime() - a.getDateCreated().getTime(); });
    var removed = 0;
    files.slice(BACKUP_KEEP).forEach(function (f) { f.setTrashed(true); removed++; });
    return { name: name, id: copy.getId(), disimpan: Math.min(files.length, BACKUP_KEEP), dibuang: removed };
  },

  /** Konteks pengguna untuk proses terjadwal (tanpa sesi). */
  ctxFor: function (user) {
    var member = Db.byId('Members', user.member_id);
    var r = Perm.resolve(user.member_id);
    return { user: user, member: member, perms: r.perms, roles: r.roles, requestId: 'trigger' };
  },

  /** Satu pesan per orang, hanya jika ada hal penting. Tidak untuk pesan massal. */
  digest: function () {
    var s = Settings.map();
    if (s.wa_ringkasan_harian !== 'ya') return { skipped: 'Ringkasan harian WhatsApp tidak diaktifkan di Pengaturan.' };
    if (!Mpwa.status().configured) return { skipped: 'MPWA belum terhubung.' };
    var hour = parseInt(Util.nowHmWib().substring(0, 2), 10);
    if (hour >= 21 || hour < 6) return { skipped: 'Jam tenang (21.00–06.00 WIB).' };
    var sent = 0, failed = 0;
    Db.all('Users').filter(function (u) { return u.status === 'aktif'; }).slice(0, 60).forEach(function (u) {
      var ctx = Jobs.ctxFor(u);
      var items = Dashboard.notificationsFor(ctx).filter(function (n) { return n.level !== 'info' || n.link === 'agenda'; });
      if (!items.length) return;
      var lines = items.slice(0, 5).map(function (n) { return '• ' + n.judul + ': ' + n.isi; });
      var text = 'Ringkasan ' + APP.NAME + ' (' + Util.todayWib() + ')\n' + lines.join('\n') +
        (items.length > 5 ? '\n• dan ' + (items.length - 5) + ' lainnya' : '') + (s.url_aplikasi ? '\nBuka: ' + s.url_aplikasi : '');
      var r = withLock(function () { return Mpwa.send(u.phone_e164, text, 'ringkasan_harian', { userId: u.id }); });
      if (r.ok) sent++; else failed++;
      Utilities.sleep(2000);
    });
    return { terkirim: sent, gagal: failed };
  }
};

/** Dipanggil trigger harian pukul 01.00 WIB. */
function jobBackupHarian() {
  var r = withLock(function () { return Jobs.backup(); });
  withLock(function () { Audit.log(null, 'backup_harian', 'Drive', r.id, r.name + ', dibuang ' + r.dibuang); });
}

/** Dipanggil trigger harian pukul 07.00 WIB. */
function jobRingkasanHarian() {
  var r = Jobs.digest();
  if (!r.skipped) withLock(function () { Audit.log(null, 'ringkasan_harian', 'MessageQueue', '', 'Terkirim ' + r.terkirim + ', gagal ' + r.gagal); });
}

// ===================================================================== 27_Actions.js
/**
 * 27_Actions.js — Pendaftaran aksi API untuk semua modul (melengkapi 13_Router.js),
 * penomoran surat otomatis, dan penugasan peran Hari-H.
 */

var DOC_KODE = {
  'Proposal': 'PROP', 'Surat permohonan izin': 'IZN', 'Surat pengantar': 'PGT', 'Surat balasan': 'BLS', 'Surat tugas': 'TGS',
  'Surat undangan': 'UND', 'Surat pemberitahuan': 'PBT', 'Notulen rapat': 'NOT', 'Dokumen pendukung': 'DOK', 'Laporan': 'LAP', 'Lainnya': 'LL'
};

var Docs = {
  /** Beri nomor surat otomatis sesuai format di Pengaturan. Nomor tidak pernah ganda (Counters + lock). */
  number: function (ctx, data) {
    var d = Db.byId('Documents', data.id);
    if (!d) throw new AppError('NOT_FOUND', 'Dokumen tidak ditemukan.');
    var def = Crud.def('dokumen');
    if (!Crud.writableFields(ctx, def, d, Crud.levels(ctx, def))) throw new AppError('FORBIDDEN', 'Tidak boleh mengubah dokumen ini.');
    if (d.nomor_surat) throw new AppError('CONFLICT', 'Dokumen sudah bernomor: ' + d.nomor_surat);
    var s = Settings.map();
    var ymd = d.tanggal || Util.todayWib();
    var kode = DOC_KODE[d.kategori] || 'LL';
    var urut = Db.nextCounter('surat', '', ymd.substring(0, 4));
    var nomor = (s.format_nomor_surat || '{urut}/{kategori}/PKM-UNTARA/3A2/{bulan_romawi}/{tahun}')
      .replace('{urut}', Util.pad(urut, 3)).replace('{kategori}', kode)
      .replace('{bulan_romawi}', ROMAN[parseInt(ymd.substring(5, 7), 10) - 1]).replace('{tahun}', ymd.substring(0, 4));
    Db.update('Documents', d.id, { nomor_surat: nomor }, ctx.user.id);
    Audit.log(ctx, 'nomor_surat', 'Documents', d.id, nomor);
    return { nomor_surat: nomor };
  },

  revisions: function (ctx, data) {
    return Db.where('DocumentRevisions', function (r) { return r.document_id === data.id; })
      .sort(function (a, b) { return (a.versi || 0) - (b.versi || 0); })
      .map(function (r) { return { versi: r.versi, file_id: r.drive_file_id, catatan: r.catatan, waktu: r.created_at }; });
  }
};

var Duty = {
  /** Beri peran sementara (contoh Petugas Registrasi) yang berlaku pada rentang waktu tertentu. */
  assign: function (ctx, data) {
    var role = Perm.roleByKode(data.role_kode);
    if (!role || !role.sementara) throw new AppError('BAD_REQUEST', 'Pilih peran tugas Hari-H.');
    if (!Db.byId('Members', data.member_id)) throw new AppError('NOT_FOUND', 'Anggota tidak ditemukan.');
    var dari = data.berlaku_dari ? Crud.coerce('berlaku_dari', { type: 'datetime', label: 'Berlaku dari' }, data.berlaku_dari) : '';
    var sampai = Crud.coerce('berlaku_sampai', { type: 'datetime', label: 'Berlaku sampai', required: true }, data.berlaku_sampai);
    if (dari && dari >= sampai) throw new AppError('BAD_REQUEST', 'Waktu selesai harus setelah waktu mulai.');
    var row = Db.insert('RoleAssignments', { member_id: data.member_id, role_id: role.id, division_id: '', berlaku_dari: dari, berlaku_sampai: sampai }, ctx.user.id);
    Auth.invalidatePerms(data.member_id);
    Audit.log(ctx, 'tugas_harih_diberikan', 'RoleAssignments', row.id, role.nama + ' sampai ' + sampai);
    return { id: row.id };
  },

  remove: function (ctx, data) {
    var a = Db.byId('RoleAssignments', data.id);
    if (!a) throw new AppError('NOT_FOUND', 'Penugasan tidak ditemukan.');
    var role = Db.byId('Roles', a.role_id);
    if (!role || !role.sementara) throw new AppError('BAD_REQUEST', 'Hanya peran tugas Hari-H yang bisa dicabut di sini.');
    Db.softDelete('RoleAssignments', a.id, ctx.user.id);
    Auth.invalidatePerms(a.member_id);
    Audit.log(ctx, 'tugas_harih_dicabut', 'RoleAssignments', a.id, role.nama);
    return { removed: true };
  },

  list: function () {
    var roles = {};
    Db.all('Roles').forEach(function (r) { roles[r.id] = r; });
    var members = {};
    Db.all('Members').forEach(function (m) { members[m.id] = m.nama; });
    return Db.all('RoleAssignments').filter(function (a) { return roles[a.role_id] && roles[a.role_id].sementara; }).map(function (a) {
      return { id: a.id, member_id: a.member_id, nama: members[a.member_id] || '', peran: roles[a.role_id].nama, role_kode: roles[a.role_id].kode,
        berlaku_dari: a.berlaku_dari, berlaku_sampai: a.berlaku_sampai, aktif: (!a.berlaku_dari || a.berlaku_dari <= Util.nowIso()) && (!a.berlaku_sampai || a.berlaku_sampai >= Util.nowIso()) };
    });
  }
};

function anyPerm(ctx, modules) {
  if (Perm.isSuper(ctx)) return true;
  for (var i = 0; i < modules.length; i++) if ((ctx.perms[modules[i]] || []).length) return true;
  throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin untuk modul ini.');
}

(function registerActions() {
  var A = {
    // CRUD umum
    'crud.meta':   { fn: function (c, d) { return Crud.meta(c, d.entity); } },
    'crud.list':   { fn: function (c, d) { return Crud.list(c, d.entity, d.filters); } },
    'crud.save':   { write: true, fn: function (c, d) { return Crud.save(c, d.entity, d.record); } },
    'crud.delete': { write: true, fn: function (c, d) { return Crud.remove(c, d.entity, d.id); } },
    'refs':        { fn: function () { return Crud.refs(); } },

    // Dashboard & notifikasi
    'dashboard.summary':  { fn: function (c) { return Dashboard.summary(c); } },
    'notifications.list': { fn: function (c) { return Dashboard.notifications(c); } },

    // Tugas, notulen, absensi panitia
    'tasks.detail':      { fn: function (c, d) { return Tasks.detail(c, d); } },
    'tasks.comment':     { write: true, fn: function (c, d) { return Tasks.comment(c, d); } },
    'tasks.followups':   { write: true, perm: ['agenda', ['K']], fn: function (c, d) { return Tasks.createFollowups(c, d); } },
    'attendance.list':   { perm: ['agenda', ['K', 'L', 'S']], fn: function (c, d) { return Tasks.attendanceFor(c, d); } },
    'attendance.set':    { write: true, perm: ['agenda', ['K', 'L', 'S']], fn: function (c, d) { return Tasks.setAttendance(c, d); } },
    'attendance.recap':  { perm: ['agenda', ['K', 'L']], fn: function () { return Tasks.attendanceRecap(); } },

    // Keuangan
    'finance.summary':   { fn: function (c) { return Finance.summary(c); } },
    'finance.myDues':    { fn: function (c) { return Finance.myDues(c); } },
    'finance.submit':    { write: true, fn: function (c, d) { return Finance.submit(c, d); } },
    'finance.verify':    { write: true, fn: function (c, d) { return Finance.verify(c, d); } },
    'finance.decide':    { write: true, fn: function (c, d) { return Finance.decide(c, d); } },
    'finance.pay':       { write: true, fn: function (c, d) { return Finance.pay(c, d); } },
    'finance.history':   { fn: function (c, d) { return Finance.history(c, d); } },
    'finance.reconcile': { write: true, fn: function (c, d) { return Finance.reconcile(c, d); } },

    // Dokumen
    'documents.number':    { write: true, fn: function (c, d) { return Docs.number(c, d); } },
    'documents.revisions': { perm: ['dokumen', ['K', 'D', 'L', 'S', 'A']], fn: function (c, d) { return Docs.revisions(c, d); } },

    // Peserta Hari-H
    'participants.config':   { fn: function (c) { anyPerm(c, ['peserta', 'konsumsi']); return Participants.config(); } },
    'participants.list':     { fn: function (c) { anyPerm(c, ['peserta', 'konsumsi', 'sertifikat']); return Participants.list(); } },
    'participants.stats':    { perm: ['peserta', ['K', 'L']], fn: function () { return Participants.stats(); } },
    'participants.register': { write: true, perm: ['peserta', ['K']], fn: function (c, d) { return Participants.register(c, d); } },
    'participants.batch':    { write: true, perm: ['peserta', ['K']], fn: function (c, d) { return Participants.registerBatch(c, d); } },
    'participants.update':   { write: true, perm: ['peserta', ['K']], fn: function (c, d) { return Participants.update(c, d); } },
    'participants.cancel':   { write: true, perm: ['peserta', ['K']], fn: function (c, d) { return Participants.cancel(c, d); } },

    // Konsumsi
    'consumption.overview': { fn: function (c) { anyPerm(c, ['konsumsi']); return Consumption.overview(); } },
    'consumption.give':     { write: true, perm: ['konsumsi', ['K', 'D']], fn: function (c, d) { return Consumption.give(c, d); } },
    'consumption.undo':     { write: true, perm: ['konsumsi', ['K', 'D']], fn: function (c, d) { return Consumption.undo(c, d); } },

    // Sertifikat
    'certificates.preview': { perm: ['sertifikat', ['K']], fn: function (c, d) { return Certificates.preview(c, d); } },
    'certificates.issue':   { write: true, perm: ['sertifikat', ['K']], fn: function (c, d) { return Certificates.issue(c, d); } },
    'certificates.list':    { perm: ['sertifikat', ['K', 'L']], fn: function (c, d) { return Certificates.list(c, d); } },
    'certificates.revoke':  { write: true, perm: ['sertifikat', ['K']], fn: function (c, d) { return Certificates.revoke(c, d); } },
    'certificates.design':  { perm: ['sertifikat', ['K', 'L']], fn: function () { return Certificates.design(); } },
    'certificates.verify':  { auth: false, rate: true, rateGlobal: 400, fn: function (c, d) { return Certificates.verify(d); } },

    // Evaluasi, kuis, situs publik
    'evaluation.public':         { auth: false, fn: function () { return Evaluation.publicForm(); } },
    'evaluation.submit':         { auth: false, write: true, rate: true, rateGlobal: 800, fn: function (c, d) { return Evaluation.submitPublic(d); } },
    'evaluation.panitiaForm':    { fn: function (c) { return Evaluation.panitiaForm(c); } },
    'evaluation.submitPanitia':  { write: true, fn: function (c, d) { return Evaluation.submitPanitia(c, d); } },
    'evaluation.submitInternal': { write: true, fn: function (c, d) { anyPerm(c, ['evaluasi', 'peserta']); if (!Perm.isSuper(c) && !Perm.has(c.perms, 'evaluasi', ['K']) && !Perm.has(c.perms, 'peserta', ['K'])) throw new AppError('FORBIDDEN', 'Tidak ada izin.'); return Evaluation.submitInternal(c, d); } },
    'evaluation.results':        { perm: ['evaluasi', ['K', 'L']], fn: function (c, d) { return Evaluation.results(c, d); } },
    'quiz.banks':                { auth: false, fn: function () { return Quiz.banks(); } },
    'quiz.practice':             { auth: false, fn: function (c, d) { return Quiz.practice(d); } },
    'public.content':            { auth: false, fn: function () { return PublicSite.content(); } },

    // Laporan
    'reports.types':     { fn: function (c) { return Reports.types(c); } },
    'reports.preview':   { fn: function (c, d) { return Reports.preview(c, d); } },
    'reports.export':    { write: true, fn: function (c, d) { return Reports.exportFile(c, d); } },
    'reports.list':      { fn: function (c) { return Reports.list(c); } },
    'reports.setStatus': { write: true, fn: function (c, d) { return Reports.setStatus(c, d); } },

    // Berkas
    'files.upload': { write: true, fn: function (c, d) { return Files.upload(c, d); } },
    'files.get':    { fn: function (c, d) { return Files.get(c, d); } },

    // Peran Hari-H
    'duty.list':   { perm: ['pengguna', ['K', 'L']], fn: function () { return Duty.list(); } },
    'duty.assign': { write: true, perm: ['pengguna', ['K']], fn: function (c, d) { return Duty.assign(c, d); } },
    'duty.remove': { write: true, perm: ['pengguna', ['K']], fn: function (c, d) { return Duty.remove(c, d); } },

    // Pemeliharaan (Admin)
    'jobs.backupNow': { perm: ['pengaturan', ['K']], fn: function (c) { var r = withLock(function () { var x = Jobs.backup(); Audit.log(c, 'backup_manual', 'Drive', x.id, x.name); return x; }); return r; } },
    'jobs.digestNow': { perm: ['pengaturan', ['K']], fn: function () { return Jobs.digest(); } }
  };
  Object.keys(A).forEach(function (k) { ACTIONS[k] = A[k]; });
})();

// ===================================================================== 28_Game.js
/**
 * 28_Game.js — Game kuis interaktif dengan papan peringkat (gaya Kahoot / Quizizz).
 *
 * Mode:
 *  - live    : pembawa acara mengendalikan soal di layar proyektor; semua peserta menjawab bersamaan
 *              dari HP. Poin lebih besar untuk jawaban benar yang lebih cepat, ditambah bonus beruntun.
 *  - mandiri : peserta mengerjakan sesuai kecepatan masing-masing; peringkat diperbarui terus.
 *
 * Peserta bergabung dari situs publik dengan PIN 6 angka + nomor peserta hasil registrasi
 * (atau nama bebas bila pembawa acara memilihnya). Tanpa akun.
 *
 * Kinerja: selama permainan status, pemain, dan jawaban disimpan di CacheService (cepat, jawaban
 * tidak perlu antre kunci). Status sesi juga dicadangkan di Script Properties. Saat permainan
 * diakhiri, hasil disimpan permanen ke Sheets (GameSessions, GamePlayers, GameAnswers).
 */

var GAME_TTL = 21600; // 6 jam (batas maksimum CacheService)
var GAME_MAX_PLAYERS = 300;
var GAME_STATE_RATE = 1500; // permintaan per perangkat per 10 menit untuk game.state / game.answer

var Game = {
  cache: function () { return CacheService.getScriptCache(); },
  key: function (sid, part) { return 'g:' + sid + ':' + part; },
  get: function (sid, part) {
    var v = Game.cache().get(Game.key(sid, part));
    if (v) return JSON.parse(v);
    if (part === 'st' || part === 'qs') { // cadangan bila cache terhapus
      var p = PropertiesService.getScriptProperties().getProperty('GAME_' + part + '_' + sid);
      if (p) { Game.cache().put(Game.key(sid, part), p, GAME_TTL); return JSON.parse(p); }
    }
    return null;
  },
  put: function (sid, part, val) {
    var s = JSON.stringify(val);
    Game.cache().put(Game.key(sid, part), s, GAME_TTL);
    if (part === 'st' || part === 'qs') {
      try { PropertiesService.getScriptProperties().setProperty('GAME_' + part + '_' + sid, s.length < 9000 ? s : JSON.stringify({ terlalu_besar: true })); } catch (e) { /* cadangan opsional */ }
    }
  },
  dropBackup: function (sid) {
    var p = PropertiesService.getScriptProperties();
    p.deleteProperty('GAME_st_' + sid); p.deleteProperty('GAME_qs_' + sid);
  },

  canHost: function (ctx) {
    if (!ctx || !(Perm.has(ctx.perms, 'materi', ['K']) || Perm.has(ctx.perms, 'rundown', ['K']) || Perm.has(ctx.perms, 'evaluasi', ['K']))) {
      throw new AppError('FORBIDDEN', 'Hanya divisi Materi/Acara, operator acara, atau Admin yang bisa memandu game.');
    }
  },

  /** Poin: benar = 500–1000 tergantung kecepatan, + bonus beruntun 50 per jawaban benar berturut-turut (maks 250). */
  points: function (benar, ms, durasiMs, streak) {
    if (!benar) return 0;
    var speed = Math.max(0, Math.min(1, ms / durasiMs));
    return Math.round(1000 * (1 - speed / 2)) + Math.min(Math.max(streak - 1, 0), 5) * 50;
  },

  shuffle: function (arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  },

  newPin: function () {
    for (var i = 0; i < 20; i++) {
      var pin = String(100000 + Math.floor(Math.random() * 900000));
      if (!Game.cache().get('gp:' + pin)) return pin;
    }
    throw new AppError('CONFLICT', 'Gagal membuat PIN. Coba lagi.');
  },

  sidFromPin: function (pin) {
    pin = String(pin || '').replace(/\D/g, '');
    if (pin.length !== 6) throw new AppError('BAD_REQUEST', 'PIN game terdiri dari 6 angka.');
    var sid = Game.cache().get('gp:' + pin);
    if (!sid) {
      var row = Db.where('GameSessions', function (r) { return r.pin === pin && r.status !== 'selesai' && !r.deleted_at; })[0];
      if (row) sid = row.id;
    }
    if (!sid) throw new AppError('NOT_FOUND', 'PIN tidak ditemukan atau game sudah selesai.');
    return sid;
  },

  state: function (sid) {
    var st = Game.get(sid, 'st');
    if (!st) throw new AppError('NOT_FOUND', 'Game tidak ditemukan atau sudah kedaluwarsa.');
    return st;
  },
  players: function (sid) { return Game.get(sid, 'pl') || []; },
  publicPlayer: function (p) { return { id: p.id, nama: p.nama, kelas: p.kelas || '', nomor: p.nomor || '' }; },

  /** Papan peringkat lengkap: [{id,nama,kelas,nomor,skor,benar}] terurut. */
  board: function (sid, st) {
    var pl = Game.players(sid);
    var scores;
    if (st.mode === 'mandiri') {
      var keys = pl.map(function (p) { return Game.key(sid, 'ps:' + p.id); });
      var got = keys.length ? Game.cache().getAll(keys) : {};
      scores = {};
      pl.forEach(function (p) { var v = got[Game.key(sid, 'ps:' + p.id)]; if (v) { var x = JSON.parse(v); scores[p.id] = { s: x.s, b: x.b, i: x.i }; } });
    } else {
      scores = Game.get(sid, 'sc') || {};
    }
    return pl.map(function (p) {
      var s = scores[p.id] || { s: 0, b: 0, i: 0 };
      return { id: p.id, nama: p.nama, kelas: p.kelas || '', nomor: p.nomor || '', skor: s.s || 0, benar: s.b || 0, dijawab: s.i || 0, urut: p.urut };
    }).sort(function (a, b) { return b.skor - a.skor || b.benar - a.benar || a.urut - b.urut; });
  },
  saveBoard: function (sid, board) {
    Game.put(sid, 'bd', board.map(function (r) { return [r.id, r.skor, r.benar]; }));
  },
  rankOf: function (sid, playerId) {
    var bd = Game.get(sid, 'bd') || [];
    for (var i = 0; i < bd.length; i++) if (bd[i][0] === playerId) return { peringkat: i + 1, dari: bd.length };
    return { peringkat: null, dari: bd.length };
  },
  topFromSnapshot: function (sid, n) {
    var bd = Game.get(sid, 'bd') || [];
    var pl = Game.players(sid);
    var byId = {};
    pl.forEach(function (p) { byId[p.id] = p; });
    return bd.slice(0, n).map(function (r, i) { var p = byId[r[0]] || {}; return { peringkat: i + 1, nama: p.nama || '-', kelas: p.kelas || '', skor: r[1], benar: r[2] }; });
  },

  bump: function (sid, st) { st.v = (st.v || 0) + 1; Game.put(sid, 'st', st); return st; },

  // ------------------------------------------------------------------ pembawa acara
  create: function (ctx, d) {
    Game.canHost(ctx);
    var bank = Util.cleanText(d.bank, 80);
    var mode = d.mode === 'mandiri' ? 'mandiri' : 'live';
    var durasi = Math.max(5, Math.min(120, parseInt(d.durasi, 10) || 20));
    var maks = Math.max(1, Math.min(50, parseInt(d.maks, 10) || 10));
    var identitas = d.identitas === 'nomor' ? 'nomor' : 'bebas'; // bawaan: cukup nama panggilan (lebih cepat dan seru)
    var semua = bank === '*';
    var rows = Crud.activeRows({ sheet: 'Questions' }).filter(function (q) { return semua || q.bank === bank; });
    if (!rows.length) throw new AppError('BAD_REQUEST', semua ? 'Belum ada soal di bank soal mana pun.' : 'Bank soal "' + bank + '" belum berisi soal.');
    if (d.acak !== false) Game.shuffle(rows);
    var qs = rows.slice(0, maks).map(function (q) {
      return { id: q.id, pertanyaan: q.pertanyaan, opsi: q.opsi_json || [], kunci: Number(q.kunci), pembahasan: q.pembahasan || '' };
    });
    var pin = Game.newPin();
    var judul = Util.cleanText(d.judul, 100) || ('Game ' + (semua ? 'semua bank soal' : bank));
    var row = Db.insert('GameSessions', {
      pin: pin, judul: judul, bank: semua ? 'Semua bank' : bank, mode: mode, identitas: identitas, status: 'lobby', jumlah_soal: qs.length,
      durasi: durasi, host_member_id: ctx.user.member_id || '', mulai_at: '', selesai_at: '', jumlah_pemain: 0, juara_json: []
    }, ctx.user.id);
    var st = { id: row.id, pin: pin, judul: judul, mode: mode, identitas: identitas, status: 'lobby', idx: -1, total: qs.length,
      durasi: durasi, startedAt: 0, endsAt: 0, revealed: -1, v: 1, nextUrut: 1 };
    Game.put(row.id, 'qs', qs);
    Game.put(row.id, 'pl', []);
    Game.put(row.id, 'sc', {});
    Game.put(row.id, 'bd', []);
    Game.put(row.id, 'st', st);
    Game.cache().put('gp:' + pin, row.id, GAME_TTL);
    Audit.log(ctx, 'game_dibuat', 'GameSessions', row.id, judul + ' (' + mode + ', ' + qs.length + ' soal)');
    var view = Game.hostView(ctx, { sid: row.id });
    // Soal berjenis Latihan tampil di situs publik (Kuis & permainan) BESERTA kuncinya.
    var publik = rows.slice(0, maks).filter(function (q) { return q.jenis === 'Latihan'; }).length;
    if (publik) view.peringatan = publik + ' dari ' + qs.length + ' soal berjenis Latihan, sehingga soal dan kuncinya bisa dilihat siapa saja di halaman Kuis & permainan. Untuk game berhadiah, pakai bank soal berjenis Pre-test/Post-test.';
    return view;
  },

  hostView: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    var qs = Game.get(sid, 'qs') || [];
    var pl = Game.players(sid);
    var out = { st: st, now: Date.now(), pemain: pl.map(Game.publicPlayer), jumlahPemain: pl.length };
    if (st.mode === 'live' && st.idx >= 0 && st.idx < qs.length) {
      out.soal = qs[st.idx];
      var keys = pl.map(function (p) { return Game.key(sid, 'a:' + st.idx + ':' + p.id); });
      var got = keys.length ? Game.cache().getAll(keys) : {};
      out.jumlahJawab = Object.keys(got).length;
      if (st.status === 'hasil') out.hasil = Game.get(sid, 'rv:' + st.idx);
    }
    var board = Game.board(sid, st);
    if (st.mode === 'mandiri' && st.status === 'berjalan') Game.saveBoard(sid, board);
    out.papan = board.slice(0, 20);
    if (st.mode === 'mandiri') out.selesaiSemua = pl.length > 0 && board.every(function (r) { return r.dijawab >= st.total; });
    return out;
  },

  start: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    if (st.status !== 'lobby') return Game.hostView(ctx, d);
    if (!Game.players(sid).length) throw new AppError('BAD_REQUEST', 'Belum ada pemain yang bergabung.');
    // Tanpa menulis ke Sheets (lambat, antre kunci). Waktu mulai dicatat di cache dan disimpan permanen saat game diakhiri.
    st.mulaiIso = Util.nowIso();
    Game.put(sid, 'st', st);
    if (st.mode === 'mandiri') {
      st.status = 'berjalan';
      st.startedAt = Date.now();
      Game.bump(sid, st);
      return Game.hostView(ctx, d);
    }
    return Game.next(ctx, d);
  },

  next: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    if (st.mode !== 'live') throw new AppError('BAD_REQUEST', 'Mode mandiri tidak memakai tombol soal berikutnya.');
    if (st.status === 'soal') throw new AppError('CONFLICT', 'Tampilkan jawaban soal ini terlebih dahulu.');
    if (st.status === 'selesai') return Game.hostView(ctx, d);
    if (st.idx + 1 >= st.total) return withLock(function () { return Game.finish(ctx, d); }); // menyimpan permanen: perlu kunci
    st.idx += 1;
    st.status = 'soal';
    st.startedAt = Date.now();
    st.endsAt = st.startedAt + st.durasi * 1000;
    Game.bump(sid, st);
    return Game.hostView(ctx, d);
  },

  reveal: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    if (st.mode !== 'live' || st.status !== 'soal') return Game.hostView(ctx, d);
    var qs = Game.get(sid, 'qs');
    var q = qs[st.idx];
    var pl = Game.players(sid);
    var sc = Game.get(sid, 'sc') || {};
    var keys = pl.map(function (p) { return Game.key(sid, 'a:' + st.idx + ':' + p.id); });
    var got = keys.length ? Game.cache().getAll(keys) : {};
    var dist = q.opsi.map(function () { return 0; });
    var benarN = 0;
    var poinMap = {};
    pl.forEach(function (p) {
      var s = sc[p.id] || { s: 0, b: 0, k: 0, i: 0 };
      var raw = got[Game.key(sid, 'a:' + st.idx + ':' + p.id)];
      if (raw) {
        var a = JSON.parse(raw);
        var ok = Number(a.p) === q.kunci;
        if (a.p >= 1 && a.p <= dist.length) dist[a.p - 1]++;
        s.k = ok ? s.k + 1 : 0;
        var poin = Game.points(ok, a.ms, st.durasi * 1000, s.k);
        s.s += poin; s.b += ok ? 1 : 0; s.i += 1;
        s.last = { p: a.p, benar: ok, poin: poin };
        poinMap[p.id] = poin;
        if (ok) benarN++;
      } else {
        s.k = 0;
        s.last = { p: 0, benar: false, poin: 0 };
      }
      sc[p.id] = s;
    });
    Game.put(sid, 'sc', sc);
    Game.put(sid, 'rv:' + st.idx, { kunci: q.kunci, distribusi: dist, jumlahJawab: Object.keys(got).length, benar: benarN, pembahasan: q.pembahasan, poin: poinMap });
    Game.saveBoard(sid, Game.board(sid, st));
    st.status = 'hasil';
    st.revealed = st.idx;
    Game.bump(sid, st);
    return Game.hostView(ctx, d);
  },

  kick: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var pl = Game.players(sid).filter(function (p) {
      if (p.id === d.playerId) { Game.cache().remove(Game.key(sid, 'pn:' + p.kunci)); Game.cache().remove(Game.key(sid, 'pp:' + p.id)); return false; }
      return true;
    });
    Game.put(sid, 'pl', pl);
    Audit.log(ctx, 'game_keluarkan_pemain', 'GameSessions', sid, '');
    return Game.hostView(ctx, d);
  },

  finish: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    if (st.saved) return Game.hostView(ctx, d);
    if (st.mode === 'live' && st.status === 'soal') { Game.reveal(ctx, d); st = Game.state(sid); }
    var qs = Game.get(sid, 'qs') || [];
    var pl = Game.players(sid);
    var board = Game.board(sid, st);
    Game.saveBoard(sid, board);
    var rankById = {};
    board.forEach(function (r, i) { rankById[r.id] = i + 1; });
    var pRows = board.map(function (r) {
      var p = pl.filter(function (x) { return x.id === r.id; })[0] || {};
      return { session_id: sid, player_ref: r.id, nama: p.nama || '', kelas: p.kelas || '', nomor_peserta: p.nomor || '',
        participant_id: p.participant_id || '', skor: r.skor, benar: r.benar, peringkat: rankById[r.id] };
    });
    var aRows = [];
    if (st.mode === 'live') {
      for (var i = 0; i <= Math.min(st.idx, qs.length - 1); i++) {
        var rvp = (Game.get(sid, 'rv:' + i) || {}).poin || {};
        var keys = pl.map(function (p) { return Game.key(sid, 'a:' + i + ':' + p.id); });
        var got = keys.length ? Game.cache().getAll(keys) : {};
        pl.forEach(function (p) {
          var raw = got[Game.key(sid, 'a:' + i + ':' + p.id)];
          if (!raw) return;
          var a = JSON.parse(raw);
          aRows.push({ session_id: sid, player_ref: p.id, soal_id: qs[i].id, urutan: i + 1, jawaban: a.p, benar: Number(a.p) === qs[i].kunci, poin: rvp[p.id] || 0, ms: a.ms });
        });
      }
    } else {
      pl.forEach(function (p) {
        var ps = Game.get(sid, 'ps:' + p.id);
        (ps && ps.ans || []).forEach(function (a) {
          aRows.push({ session_id: sid, player_ref: p.id, soal_id: a.q, urutan: a.i + 1, jawaban: a.p, benar: a.b, poin: a.poin, ms: a.ms });
        });
      });
    }
    if (pRows.length) Db.insertMany('GamePlayers', pRows, ctx.user.id);
    if (aRows.length) Db.insertMany('GameAnswers', aRows, ctx.user.id);
    Db.update('GameSessions', sid, {
      status: 'selesai', mulai_at: st.mulaiIso || '', selesai_at: Util.nowIso(), jumlah_pemain: pl.length,
      juara_json: board.slice(0, 3).map(function (r) { return { nama: r.nama, kelas: r.kelas, skor: r.skor }; })
    }, ctx.user.id);
    st.status = 'selesai';
    st.saved = true;
    Game.bump(sid, st);
    Game.dropBackup(sid);
    Audit.log(ctx, 'game_selesai', 'GameSessions', sid, pl.length + ' pemain');
    return Game.hostView(ctx, d);
  },

  list: function (ctx) {
    Game.canHost(ctx);
    return Db.where('GameSessions', function (r) { return !r.deleted_at && r.kegiatan_id === Db.activeEventId(); })
      .sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); })
      .map(function (r) { return { id: r.id, pin: r.pin, judul: r.judul, bank: r.bank, mode: r.mode, status: r.status, jumlah_soal: r.jumlah_soal, jumlah_pemain: r.jumlah_pemain, juara: r.juara_json || [], created_at: r.created_at }; });
  },

  results: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var s = Db.byId('GameSessions', sid);
    if (!s) throw new AppError('NOT_FOUND', 'Game tidak ditemukan.');
    var players = Db.where('GamePlayers', function (r) { return r.session_id === sid; }).sort(function (a, b) { return a.peringkat - b.peringkat; });
    var answers = Db.where('GameAnswers', function (r) { return r.session_id === sid; });
    var qmap = {};
    Crud.activeRows({ sheet: 'Questions' }).forEach(function (q) { qmap[q.id] = q.pertanyaan; });
    var perSoal = {};
    answers.forEach(function (a) {
      var k = a.urutan;
      perSoal[k] = perSoal[k] || { urutan: k, pertanyaan: qmap[a.soal_id] || '(soal dihapus)', dijawab: 0, benar: 0 };
      perSoal[k].dijawab++; if (a.benar) perSoal[k].benar++;
    });
    return {
      sesi: { id: s.id, judul: s.judul, bank: s.bank, mode: s.mode, status: s.status, mulai_at: s.mulai_at, selesai_at: s.selesai_at },
      pemain: players.map(function (p) { return { peringkat: p.peringkat, nama: p.nama, kelas: p.kelas, nomor: p.nomor_peserta, skor: p.skor, benar: p.benar }; }),
      perSoal: Object.keys(perSoal).map(function (k) { return perSoal[k]; }).sort(function (a, b) { return a.urutan - b.urutan; })
    };
  },

  /**
   * Bandingkan dua game (pre-test dan post-test) per peserta. Peserta dicocokkan lewat participant_id,
   * atau nomor peserta bila participant_id kosong. Hanya peserta yang ikut KEDUANYA masuk perbandingan.
   */
  compare: function (ctx, d) {
    Game.canHost(ctx);
    var preId = String(d.pre || ''), postId = String(d.post || '');
    if (!preId || !postId || preId === postId) throw new AppError('BAD_REQUEST', 'Pilih dua game yang berbeda: pre-test dan post-test.');
    var pre = Db.byId('GameSessions', preId), post = Db.byId('GameSessions', postId);
    if (!pre || !post) throw new AppError('NOT_FOUND', 'Game tidak ditemukan.');
    var key = function (p) { return p.participant_id || (p.nomor_peserta ? 'no:' + p.nomor_peserta : ''); };
    var load = function (sid) {
      var m = {}; var tanpa = 0;
      Db.where('GamePlayers', function (r) { return r.session_id === sid; }).forEach(function (p) { var k = key(p); if (k) m[k] = p; else tanpa++; });
      return { map: m, tanpa: tanpa };
    };
    var A = load(preId), B = load(postId);
    var nPre = Number(pre.jumlah_soal) || 0, nPost = Number(post.jumlah_soal) || 0;
    var rows = [];
    Object.keys(A.map).forEach(function (k) {
      var a = A.map[k], b = B.map[k];
      if (!b) return;
      var pa = nPre ? Math.round(Number(a.benar || 0) / nPre * 100) : 0;
      var pb = nPost ? Math.round(Number(b.benar || 0) / nPost * 100) : 0;
      rows.push({ nomor: a.nomor_peserta || b.nomor_peserta || '', nama: a.nama || b.nama, kelas: a.kelas || b.kelas || '',
        pre_benar: Number(a.benar || 0), post_benar: Number(b.benar || 0), pre_nilai: pa, post_nilai: pb, selisih: pb - pa });
    });
    rows.sort(function (x, y) { return String(x.nomor).localeCompare(String(y.nomor)); });
    var avg = function (f) { return rows.length ? Math.round(rows.reduce(function (t, r) { return t + r[f]; }, 0) / rows.length * 10) / 10 : 0; };
    return {
      pre: { id: pre.id, judul: pre.judul, jumlah_soal: nPre, pemain: Object.keys(A.map).length + A.tanpa },
      post: { id: post.id, judul: post.judul, jumlah_soal: nPost, pemain: Object.keys(B.map).length + B.tanpa },
      ringkas: {
        pasangan: rows.length, rata_pre: avg('pre_nilai'), rata_post: avg('post_nilai'), rata_selisih: avg('selisih'),
        naik: rows.filter(function (r) { return r.selisih > 0; }).length,
        sama: rows.filter(function (r) { return r.selisih === 0; }).length,
        turun: rows.filter(function (r) { return r.selisih < 0; }).length,
        hanya_pre: Object.keys(A.map).filter(function (k) { return !B.map[k]; }).length,
        hanya_post: Object.keys(B.map).filter(function (k) { return !A.map[k]; }).length,
        tanpa_nomor: A.tanpa + B.tanpa
      },
      baris: rows
    };
  },

  /** Nama peserta hadir untuk Roda undian. */
  wheelNames: function (ctx) {
    Game.canHost(ctx);
    return Db.where('Participants', function (p) { return !p.deleted_at && p.status !== 'batal' && p.kegiatan_id === Db.activeEventId(); })
      .map(function (p) { return { nomor: p.nomor_peserta, nama: p.nama, kelas: p.kelas, jurusan: p.jurusan }; });
  },

  // ------------------------------------------------------------------ pemain (publik)
  join: function (d) {
    var sid = Game.sidFromPin(d.pin);
    var st = Game.state(sid);
    if (st.status === 'selesai') throw new AppError('CONFLICT', 'Game sudah selesai.');
    var pl = Game.players(sid);
    var device = String(d.device || '').substring(0, 64);
    var who;
    if (st.identitas === 'nomor') {
      var nomor = String(d.nomor || '').toUpperCase().replace(/\s+/g, '');
      if (!nomor) throw new AppError('BAD_REQUEST', 'Isi nomor peserta (contoh A-012).');
      if (/^[A-Z]+\d+$/.test(nomor)) nomor = nomor.replace(/^([A-Z]+)(\d+)$/, function (m, a, b) { return a + '-' + ('000' + b).slice(-3); });
      var part = Db.where('Participants', function (p) { return p.nomor_peserta === nomor && !p.deleted_at && p.status !== 'batal' && p.kegiatan_id === Db.activeEventId(); })[0];
      if (!part) throw new AppError('NOT_FOUND', 'Nomor peserta ' + nomor + ' tidak ditemukan. Nomor ada di kartu/layar registrasi; tanyakan ke petugas.');
      who = { kunci: nomor, nama: part.nama, kelas: [part.kelas, part.jurusan].filter(String).join(' '), nomor: nomor, participant_id: part.id };
    } else {
      var nama = Util.cleanText(d.nama, 24);
      if (nama.length < 2) throw new AppError('BAD_REQUEST', 'Isi nama panggilan (2–24 huruf).');
      who = { kunci: 'n:' + nama.toLowerCase() + ':' + device, nama: nama, kelas: '', nomor: '', participant_id: '' };
    }
    var existingId = Game.cache().get(Game.key(sid, 'pn:' + who.kunci));
    if (existingId) {
      var ex = pl.filter(function (p) { return p.id === existingId; })[0];
      if (ex && (ex.device === device || (d.token && d.token === ex.token))) {
        return { sid: sid, playerId: ex.id, token: ex.token, nama: ex.nama, mode: st.mode, judul: st.judul };
      }
      if (ex) throw new AppError('CONFLICT', 'Nomor ini sudah dipakai bermain di perangkat lain. Minta bantuan pembawa acara bila keliru.');
    }
    // Bagian kritis singkat: hanya baca-ubah-tulis daftar pemain di cache (puluhan milidetik).
    // Pencarian peserta di atas sudah selesai SEBELUM kunci diambil, jadi 50 pemain yang masuk bersamaan tidak saling menunggu lama.
    var p = Game.withPlayersLock(function () {
      var cur = Game.players(sid);
      var again = Game.cache().get(Game.key(sid, 'pn:' + who.kunci));
      if (again) {
        var ex2 = cur.filter(function (x) { return x.id === again; })[0];
        if (ex2 && (ex2.device === device || (d.token && d.token === ex2.token))) return ex2;
        if (ex2) throw new AppError('CONFLICT', 'Nomor ini sudah dipakai bermain di perangkat lain. Minta bantuan pembawa acara bila keliru.');
      }
      if (st.identitas === 'bebas' && cur.some(function (x) { return x.nama.toLowerCase() === who.nama.toLowerCase(); })) {
        who.nama = who.nama + ' ' + (cur.length + 1);
      }
      if (cur.length >= GAME_MAX_PLAYERS) throw new AppError('CONFLICT', 'Pemain sudah penuh (' + GAME_MAX_PLAYERS + ').');
      var urut = 1;
      cur.forEach(function (x) { if ((x.urut || 0) >= urut) urut = x.urut + 1; });
      var np = { id: Util.uuid().substring(0, 12), token: Util.randomToken(), device: device, urut: urut,
        nama: who.nama, kelas: who.kelas, nomor: who.nomor, participant_id: who.participant_id, kunci: who.kunci };
      cur.push(np);
      Game.put(sid, 'pl', cur);
      Game.cache().put(Game.key(sid, 'pn:' + who.kunci), np.id, GAME_TTL);
      Game.cache().put(Game.key(sid, 'pp:' + np.id), JSON.stringify(np), GAME_TTL);
      if (st.mode === 'mandiri') Game.put(sid, 'ps:' + np.id, { i: 0, s: 0, b: 0, k: 0, servedAt: 0, ans: [] });
      return np;
    });
    return { sid: sid, playerId: p.id, token: p.token, nama: p.nama, mode: st.mode, judul: st.judul };
  },

  /** Kunci singkat untuk mengubah daftar pemain (bukan kunci panjang milik penulisan Sheets). */
  withPlayersLock: function (fn) {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) throw new AppError('RATE_LIMITED', 'Banyak pemain masuk bersamaan. Coba lagi sebentar.');
    try { return fn(); } finally { lock.releaseLock(); }
  },

  auth: function (d) {
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    var pid = String(d.playerId || '');
    var raw = pid ? Game.cache().get(Game.key(sid, 'pp:' + pid)) : null;
    var p = raw ? JSON.parse(raw) : Game.players(sid).filter(function (x) { return x.id === d.playerId; })[0];
    if (!p || !d.token || !Util.safeEqual(String(d.token), p.token)) throw new AppError('UNAUTHENTICATED', 'Sesi game tidak dikenal. Gabung lagi dengan PIN.');
    return { sid: sid, st: st, p: p };
  },

  playerState: function (d) {
    var a = Game.auth(d);
    var sid = a.sid, st = a.st, p = a.p;
    var out = { status: st.status, mode: st.mode, judul: st.judul, idx: st.idx, total: st.total, durasi: st.durasi, now: Date.now(), v: st.v, nama: p.nama };
    if (st.status === 'lobby') { out.jumlahPemain = Game.players(sid).length; return out; }
    if (st.mode === 'mandiri') return Game.mandiriState(sid, st, p, out);
    var qs;
    if (st.status === 'soal') {
      qs = Game.get(sid, 'qs');
      out.soal = { pertanyaan: qs[st.idx].pertanyaan, opsi: qs[st.idx].opsi };
      out.endsAt = st.endsAt;
      out.sudahJawab = !!Game.cache().get(Game.key(sid, 'a:' + st.idx + ':' + p.id));
    }
    if (st.status === 'hasil' || st.status === 'selesai') {
      var sc = (Game.get(sid, 'sc') || {})[p.id] || { s: 0, b: 0, k: 0 };
      var rk = Game.rankOf(sid, p.id);
      out.skor = sc.s; out.benarTotal = sc.b; out.beruntun = sc.k;
      out.peringkat = rk.peringkat; out.dari = rk.dari;
      out.top = Game.topFromSnapshot(sid, st.status === 'selesai' ? 10 : 5);
      if (st.status === 'hasil') {
        var rv = Game.get(sid, 'rv:' + st.idx) || {};
        qs = Game.get(sid, 'qs');
        out.soal = { pertanyaan: qs[st.idx].pertanyaan, opsi: qs[st.idx].opsi };
        out.kunci = rv.kunci; out.pembahasan = rv.pembahasan;
        out.terakhir = sc.last || { p: 0, benar: false, poin: 0 };
      }
    }
    return out;
  },

  mandiriState: function (sid, st, p, out) {
    var ps = Game.get(sid, 'ps:' + p.id) || { i: 0, s: 0, b: 0, k: 0, servedAt: 0, ans: [] };
    out.skor = ps.s; out.benarTotal = ps.b; out.dijawab = ps.i;
    var rk = Game.rankOf(sid, p.id);
    out.peringkat = rk.peringkat; out.dari = rk.dari;
    if (st.status === 'berjalan' && ps.i < st.total) {
      var qs = Game.get(sid, 'qs');
      if (!ps.servedAt) { ps.servedAt = Date.now(); Game.put(sid, 'ps:' + p.id, ps); }
      out.soal = { pertanyaan: qs[ps.i].pertanyaan, opsi: qs[ps.i].opsi };
      out.idx = ps.i;
      out.endsAt = ps.servedAt + st.durasi * 1000;
    }
    if (st.status === 'selesai' || ps.i >= st.total) out.top = Game.topFromSnapshot(sid, 10);
    return out;
  },

  answer: function (d) {
    var a = Game.auth(d);
    var sid = a.sid, st = a.st, p = a.p;
    var pilihan = parseInt(d.pilihan, 10);
    var now = Date.now();
    if (st.mode === 'mandiri') {
      if (st.status !== 'berjalan') throw new AppError('CONFLICT', 'Game belum dimulai atau sudah selesai.');
      var ps = Game.get(sid, 'ps:' + p.id);
      if (!ps || ps.i >= st.total) throw new AppError('CONFLICT', 'Semua soal sudah dijawab.');
      if (parseInt(d.idx, 10) !== ps.i) throw new AppError('CONFLICT', 'Soal sudah dijawab.');
      var qs = Game.get(sid, 'qs');
      var q = qs[ps.i];
      // Waktu jawab: ukuran dari HP (cms) dibatasi waktu nyata sejak server mengirim hasil soal sebelumnya,
      // sehingga tidak bisa lebih lama dari kenyataan dan tidak mungkin di bawah 0,4 dtk.
      var base = ps.servedAt || ps.pendingFrom || 0;
      var elapsed = base ? now - base : st.durasi * 1000;
      var cms = Number(d.cms);
      var ms = isFinite(cms) && d.cms !== undefined && d.cms !== null && d.cms !== '' ? Math.max(400, Math.min(cms, elapsed)) : elapsed;
      var telat = ms > st.durasi * 1000 + 1500;
      var ok = !telat && pilihan === q.kunci;
      ps.k = ok ? ps.k + 1 : 0;
      var poin = Game.points(ok, ms, st.durasi * 1000, ps.k);
      ps.ans.push({ i: ps.i, q: q.id, p: telat ? 0 : pilihan, b: ok, poin: poin, ms: Math.min(ms, st.durasi * 1000) });
      ps.s += poin; ps.b += ok ? 1 : 0; ps.i += 1; ps.servedAt = 0; ps.pendingFrom = now;
      Game.put(sid, 'ps:' + p.id, ps);
      var nq = ps.i < st.total ? qs[ps.i] : null;
      // Soal berikutnya ikut dikirim agar HP tidak perlu meminta lagi (satu perjalanan ke server lebih singkat).
      return { benar: ok, telat: telat, kunci: q.kunci, pembahasan: q.pembahasan, poin: poin, skor: ps.s, beruntun: ps.k, sisa: st.total - ps.i,
        berikut: nq ? { idx: ps.i, pertanyaan: nq.pertanyaan, opsi: nq.opsi } : null };
    }
    if (st.status !== 'soal' || parseInt(d.idx, 10) !== st.idx) throw new AppError('CONFLICT', 'Waktu menjawab soal ini sudah habis.');
    if (now > st.endsAt + 1500) throw new AppError('CONFLICT', 'Waktu habis.');
    var key = Game.key(sid, 'a:' + st.idx + ':' + p.id);
    if (Game.cache().get(key)) return { diterima: true, sudah: true };
    var qn = (Game.get(sid, 'qs') || [])[st.idx];
    if (!qn || !(pilihan >= 1 && pilihan <= qn.opsi.length)) throw new AppError('BAD_REQUEST', 'Pilihan tidak valid.');
    Game.cache().put(key, JSON.stringify({ p: pilihan, ms: Math.max(0, Math.min(now - st.startedAt, st.durasi * 1000)) }), GAME_TTL);
    return { diterima: true };
  }
};

(function registerGameActions() {
  var A = {
    'game.create':  { write: true, fn: function (c, d) { return Game.create(c, d); } },
    'game.host':    { fn: function (c, d) { return Game.hostView(c, d); } },
    'game.start':   { fn: function (c, d) { return Game.start(c, d); } },
    'game.next':    { fn: function (c, d) { return Game.next(c, d); } },
    'game.reveal':  { fn: function (c, d) { return Game.reveal(c, d); } },
    'game.kick':    { write: true, fn: function (c, d) { return Game.kick(c, d); } },
    'game.finish':  { write: true, fn: function (c, d) { return Game.finish(c, d); } },
    'game.list':    { fn: function (c) { return Game.list(c); } },
    'game.compare': { fn: function (c, d) { return Game.compare(c, d); } },
    'game.results': { fn: function (c, d) { return Game.results(c, d); } },
    'game.wheelNames': { fn: function (c) { return Game.wheelNames(c); } },
    // publik (tanpa login)
    'game.join':    { auth: false, rate: true, rateGlobal: 900, fn: function (c, d) { return Game.join(d); } },
    'game.state':   { auth: false, rate: true, rateMax: GAME_STATE_RATE, fn: function (c, d) { return Game.playerState(d); } },
    'game.answer':  { auth: false, rate: true, rateMax: GAME_STATE_RATE, fn: function (c, d) { return Game.answer(d); } }
  };
  Object.keys(A).forEach(function (k) { ACTIONS[k] = A[k]; });
})();

// ===================================================================== 29_Template.js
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

// ===================================================================== 30_Harih.js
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

// ===================================================================== 31_Reset.js
/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * 31_Reset.js — Reset data uji coba sebelum hari-H.
 *
 * Menghapus PERMANEN data percobaan (peserta, sertifikat, hasil game, jawaban evaluasi) dan mengembalikan
 * nomor peserta serta nomor sertifikat ke 1. Tidak menyentuh akun, panitia, tugas, keuangan, bank soal, materi,
 * pengaturan, dan penomoran surat.
 *
 * Pengaman: (1) hanya Admin sistem; (2) wajib mengetik kalimat konfirmasi; (3) backup otomatis lebih dulu;
 * (4) ditolak pada hari pelaksanaan dan sesudahnya; (5) tercatat di log audit.
 */
var RESET_PHRASE = 'HAPUS DATA UJI';

var RESET_GROUPS = {
  peserta:    { label: 'Peserta, registrasi, dan konsumsi', sheets: ['ConsumptionDistributions', 'Participants'], counters: ['peserta'] },
  sertifikat: { label: 'Sertifikat (peserta dan panitia)', sheets: ['Certificates'], counters: ['sertifikat'] },
  game:       { label: 'Game dan hasil tes (sesi, pemain, jawaban)', sheets: ['GameAnswers', 'GamePlayers', 'GameSessions'], counters: [] },
  evaluasi:   { label: 'Jawaban evaluasi', sheets: ['EvaluationResponses'], counters: [] }
};

var Reset = {
  /** Jumlah baris yang akan terhapus per kelompok, plus status penguncian. */
  info: function () {
    var s = Settings.map();
    var tgl = s.tanggal_kegiatan || '';
    var today = Util.todayWib();
    var terkunci = !!tgl && today >= tgl;
    var groups = Object.keys(RESET_GROUPS).map(function (k) {
      var g = RESET_GROUPS[k];
      var n = 0;
      g.sheets.forEach(function (sh) { n += Db.all(sh, { includeDeleted: true }).length; });
      var counters = Db.all('Counters').filter(function (c) { return g.counters.indexOf(c.jenis) !== -1 && (c.nomor_terakhir || 0) > 0; })
        .map(function (c) { return { jenis: c.jenis, kategori: c.kategori, nomor_terakhir: c.nomor_terakhir }; });
      return { kode: k, label: g.label, baris: n, counters: counters };
    });
    return { groups: groups, tanggal_kegiatan: tgl, terkunci: terkunci, phrase: RESET_PHRASE,
      alasan_kunci: terkunci ? 'Reset ditolak karena hari pelaksanaan (' + tgl + ') sudah tiba atau lewat.' : '' };
  },

  run: function (ctx, data) {
    var info = Reset.info();
    if (info.terkunci) throw new AppError('FORBIDDEN', info.alasan_kunci);
    if (String(data.konfirmasi || '').trim().toUpperCase() !== RESET_PHRASE) {
      throw new AppError('BAD_REQUEST', 'Ketik persis: ' + RESET_PHRASE);
    }
    var pilih = Array.isArray(data.kelompok) ? data.kelompok.filter(function (k) { return RESET_GROUPS[k]; }) : [];
    if (!pilih.length) throw new AppError('BAD_REQUEST', 'Pilih minimal satu kelompok data.');
    // Sertifikat menunjuk peserta; bila peserta dihapus, sertifikat ikut dihapus agar tidak yatim.
    if (pilih.indexOf('peserta') !== -1 && pilih.indexOf('sertifikat') === -1) pilih.push('sertifikat');

    var backup = null;
    if (data.lewati_backup !== true) backup = Jobs.backup();

    var hasil = [];
    pilih.forEach(function (k) {
      var g = RESET_GROUPS[k];
      var n = 0;
      g.sheets.forEach(function (sh) { n += Db.purge(sh); });
      var diatur = 0;
      Db.all('Counters').forEach(function (c) {
        if (g.counters.indexOf(c.jenis) !== -1 && (c.nomor_terakhir || 0) > 0) {
          Db.update('Counters', c.id, { nomor_terakhir: 0, updated_at: Util.nowIso() }, ctx.user.id);
          diatur++;
        }
      });
      hasil.push({ kode: k, label: g.label, dihapus: n, penghitung_diatur_ulang: diatur });
    });
    Db.invalidateAll();
    Audit.log(ctx, 'reset_data_uji', 'Sistem', '', pilih.join(',') + ' | backup: ' + (backup ? backup.name : 'dilewati'));
    return { hasil: hasil, backup: backup ? backup.name : '' };
  },

  /** Muat ulang data dari Sheets setelah diedit manual (cache bisa menahan data lama hingga 10 menit). */
  refresh: function (ctx) {
    Db.invalidateAll();
    Audit.log(ctx, 'muat_ulang_cache', 'Sistem', '', 'cache dibersihkan');
    return { ok: true };
  }
};

(function () {
  ACTIONS['reset.info'] = { perm: ['pengaturan', ['K']], fn: function () { return Reset.info(); } };
  ACTIONS['reset.run'] = { write: true, perm: ['pengaturan', ['K']], fn: function (c, d) { return Reset.run(c, d); } };
  ACTIONS['cache.refresh'] = { write: true, perm: ['pengaturan', ['K']], fn: function (c) { return Reset.refresh(c); } };
})();

// ===================================================================== 32_Rab.js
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

