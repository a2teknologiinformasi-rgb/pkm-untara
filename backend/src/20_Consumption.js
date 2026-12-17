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
