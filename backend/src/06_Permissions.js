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
