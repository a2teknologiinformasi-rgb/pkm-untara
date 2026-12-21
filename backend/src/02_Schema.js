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
