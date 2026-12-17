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
