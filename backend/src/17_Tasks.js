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
