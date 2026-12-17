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
  'peserta', 'konsumsi', 'operasional', 'materi', 'evaluasi', 'sertifikat', 'laporan', 'publikasi', 'audit', 'uji'];

var DEFAULT_ROLES = [
  { kode: 'admin', nama: 'Ketua/Admin', deskripsi: 'Akses penuh ke semua modul', sistem: true, sementara: false,
    perms: { '*': 'K' } },
  { kode: 'wakil', nama: 'Wakil Ketua', deskripsi: 'Memantau semua modul, kelola tugas/agenda/rundown', sistem: true, sementara: false,
    perms: { pengaturan: 'L', pengguna: 'L', struktur: 'L', tugas: 'K', agenda: 'K', rundown: 'K', dokumen: 'L', keuangan: 'L',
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
    perms: { publikasi: 'K', materi: 'L' } }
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
    return { roles: roles, perms: perms };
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

  isAdmin: function (ctx) {
    return !!(ctx && ctx.perms['*'] && ctx.perms['*'].indexOf('K') !== -1);
  }
};
