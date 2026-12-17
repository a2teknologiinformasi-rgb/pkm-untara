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
