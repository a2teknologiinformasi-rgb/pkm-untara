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
