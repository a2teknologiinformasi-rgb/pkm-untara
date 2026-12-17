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
