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
      Db.insert('AuditLogs', {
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
