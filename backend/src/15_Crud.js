/**
 * 15_Crud.js — Mesin CRUD umum berbasis definisi entitas.
 *
 * Satu definisi field dipakai untuk: validasi di server, aturan hak akses,
 * dan formulir/daftar di frontend (lewat aksi crud.meta).
 *
 * Tingkat izin (Dokumen Induk bagian 6):
 *   K kelola semua · D kelola milik divisi sendiri · S hanya milik sendiri · A mengajukan · L lihat
 */

var ENTITIES = {};

/**
 * @param {string} key kunci entitas yang dipakai frontend, contoh 'tugas'
 * @param {Object} def {
 *   sheet, modul, label, fields: {nama: {type,label,required,options,max,min,ref,readonly,hint}},
 *   ownerField?, divisionField?, readScope?: {S:'own'|'all', A:'own'|'all', D:'division'|'all'},
 *   selfFields?: [] field yang boleh diubah oleh pemilik (S), writeLevels?: ['K','D','S','A'],
 *   createLevels?, sort?: fn, beforeSave?, afterSave?, beforeDelete?, decorate?: fn(rows, ctx)
 * }
 */
function defineEntity(key, def) {
  def.key = key;
  ENTITIES[key] = def;
}

/** Tabel acuan untuk field bertipe ref. */
var REF_SHEETS = {
  members: 'Members', divisions: 'Divisions', agenda: 'Agenda', budget: 'Budget', dues: 'Dues',
  consumption: 'ConsumptionItems', forms: 'EvaluationForms'
};

var Crud = {
  def: function (key) {
    var d = ENTITIES[key];
    if (!d) throw new AppError('NOT_FOUND', 'Data tidak dikenal: ' + key);
    return d;
  },

  levels: function (ctx, d) {
    if (Perm.isAdmin(ctx)) return ['K'];
    return ctx.perms[d.modul] || [];
  },

  has: function (levels, list) {
    for (var i = 0; i < list.length; i++) if (levels.indexOf(list[i]) !== -1) return true;
    return false;
  },

  isOwn: function (ctx, d, row) {
    if (!row) return false;
    if (d.ownFn && d.ownFn(ctx, row)) return true;
    if (d.ownerField && ctx.member && row[d.ownerField] === ctx.member.id) return true;
    return row.created_by === ctx.user.id;
  },

  inDivision: function (ctx, d, row) {
    if (!d.divisionField || !ctx.member || !ctx.member.division_id) return false;
    return row[d.divisionField] === ctx.member.division_id;
  },

  canRead: function (ctx, d, row, lv) {
    if (Crud.has(lv, ['K', 'L'])) return true;
    var scope = d.readScope || {};
    if (lv.indexOf('D') !== -1) {
      if ((scope.D || 'all') === 'all') return true;
      if (Crud.inDivision(ctx, d, row) || Crud.isOwn(ctx, d, row)) return true;
    }
    if (lv.indexOf('S') !== -1) {
      if ((scope.S || 'all') === 'all') return true;
      if (Crud.isOwn(ctx, d, row)) return true;
    }
    if (lv.indexOf('A') !== -1) {
      if ((scope.A || 'own') === 'all') return true;
      if (Crud.isOwn(ctx, d, row)) return true;
    }
    return false;
  },

  /** Kembalikan daftar field yang boleh ditulis, atau null jika tidak boleh menulis. */
  writableFields: function (ctx, d, existing, lv) {
    var allowed = d.writeLevels || ['K', 'D'];
    var all = Object.keys(d.fields).filter(function (f) { return !d.fields[f].readonly; });
    if (lv.indexOf('K') !== -1 && allowed.indexOf('K') !== -1) return all;
    if (lv.indexOf('D') !== -1 && allowed.indexOf('D') !== -1) {
      if (!existing) return all;
      if (Crud.inDivision(ctx, d, existing) || Crud.isOwn(ctx, d, existing)) return all;
    }
    if (lv.indexOf('A') !== -1 && allowed.indexOf('A') !== -1) {
      if (!existing) return all;
      if (Crud.isOwn(ctx, d, existing) && (!d.editableByOwner || d.editableByOwner(existing))) return all;
    }
    if (lv.indexOf('S') !== -1 && allowed.indexOf('S') !== -1) {
      if (!existing && d.createLevels && d.createLevels.indexOf('S') !== -1) return all;
      if (existing && Crud.isOwn(ctx, d, existing)) return d.selfFields || all;
    }
    return null;
  },

  canDelete: function (ctx, d, row, lv) {
    if (lv.indexOf('K') !== -1) return true;
    if (d.deleteLevels && d.deleteLevels.indexOf('D') !== -1 && lv.indexOf('D') !== -1) {
      return Crud.inDivision(ctx, d, row) || Crud.isOwn(ctx, d, row);
    }
    if (d.deleteLevels && d.deleteLevels.indexOf('A') !== -1 && lv.indexOf('A') !== -1) {
      return Crud.isOwn(ctx, d, row) && (!d.editableByOwner || d.editableByOwner(row));
    }
    return false;
  },

  /** Ubah nilai input sesuai tipe field. Lempar AppError jika tidak valid. */
  coerce: function (name, f, value) {
    var label = f.label || name;
    var empty = value === undefined || value === null || value === '';
    if (empty) {
      if (f.required) throw new AppError('BAD_REQUEST', label + ' wajib diisi.');
      if (f.type === 'number') return null;
      if (f.type === 'bool') return false;
      if (f.type === 'json' || f.type === 'files' || f.type === 'lines') return [];
      return '';
    }
    switch (f.type) {
      case 'number':
        var n = Number(String(value).replace(/[^\d.\-]/g, ''));
        if (isNaN(n)) throw new AppError('BAD_REQUEST', label + ' harus berupa angka.');
        if (f.min !== undefined && n < f.min) throw new AppError('BAD_REQUEST', label + ' minimal ' + f.min + '.');
        if (f.max !== undefined && n > f.max) throw new AppError('BAD_REQUEST', label + ' maksimal ' + f.max + '.');
        return f.integer === false ? n : Math.round(n);
      case 'bool':
        return value === true || value === 'true' || value === 'TRUE' || value === 1 || value === '1' || value === 'on';
      case 'date':
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) throw new AppError('BAD_REQUEST', label + ' harus berformat tanggal YYYY-MM-DD.');
        return String(value);
      case 'time':
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value))) throw new AppError('BAD_REQUEST', label + ' harus berformat jam HH:MM.');
        return String(value);
      case 'datetime':
        var s = String(value);
        // Input datetime-local (YYYY-MM-DDTHH:MM) dianggap WIB.
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) s = s + ':00+07:00';
        var d = new Date(s);
        if (isNaN(d.getTime())) throw new AppError('BAD_REQUEST', label + ' tidak valid.');
        return d.toISOString();
      case 'enum':
        if (f.options.indexOf(String(value)) === -1) throw new AppError('BAD_REQUEST', label + ' tidak valid.');
        return String(value);
      case 'ref':
        var refRow = Db.byId(REF_SHEETS[f.ref], String(value));
        if (!refRow) throw new AppError('BAD_REQUEST', label + ': data acuan tidak ditemukan.');
        return String(value);
      case 'url':
        var u = Util.cleanText(value, 500);
        if (!/^https:\/\/[^\s]+$/.test(u)) throw new AppError('BAD_REQUEST', label + ' harus alamat https://');
        if (f.youtube && !/^https:\/\/(www\.)?(youtube\.com|youtu\.be|m\.youtube\.com)\//.test(u)) {
          throw new AppError('BAD_REQUEST', label + ' harus tautan YouTube.');
        }
        return u;
      case 'json':
      case 'files':
        if (typeof value === 'string') { try { value = JSON.parse(value); } catch (e) { throw new AppError('BAD_REQUEST', label + ' tidak valid.'); } }
        if (f.type === 'files') {
          if (!Array.isArray(value)) throw new AppError('BAD_REQUEST', label + ' tidak valid.');
          return value.map(function (x) { return Util.cleanText(x, 100); }).filter(Boolean).slice(0, 10);
        }
        return value;
      case 'lines':
        var arr = Array.isArray(value) ? value : String(value).split('\n');
        return arr.map(function (x) { return Util.cleanText(x, 300); }).filter(Boolean).slice(0, 20);
      case 'longtext':
        return Util.cleanText(value, f.max || 5000);
      default:
        return Util.cleanText(value, f.max || 300);
    }
  },

  activeRows: function (d) {
    var eventId = Db.activeEventId();
    var scoped = getSchema()[d.sheet].scoped;
    return Db.all(d.sheet).filter(function (r) { return !scoped || !r.kegiatan_id || r.kegiatan_id === eventId; });
  },

  // ---------------------------------------------------------------- aksi

  meta: function (ctx, key) {
    var d = Crud.def(key);
    var lv = Crud.levels(ctx, d);
    if (!lv.length) throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin untuk modul ini.');
    var fields = Object.keys(d.fields).map(function (k) {
      var f = d.fields[k];
      return { name: k, type: f.type || 'text', label: f.label || k, required: !!f.required, options: f.options || null,
        ref: f.ref || null, readonly: !!f.readonly, hint: f.hint || '', list: !!f.list, min: f.min, max: f.max, def: f.def };
    });
    var allowed = d.writeLevels || ['K', 'D'];
    var canCreate = Crud.has(lv, ['K']) && allowed.indexOf('K') !== -1 ||
      (lv.indexOf('D') !== -1 && allowed.indexOf('D') !== -1) ||
      (lv.indexOf('A') !== -1 && allowed.indexOf('A') !== -1) ||
      (lv.indexOf('S') !== -1 && (d.createLevels || []).indexOf('S') !== -1);
    return { key: key, label: d.label, fields: fields, levels: lv, canCreate: !!canCreate, selfFields: d.selfFields || null };
  },

  list: function (ctx, key, filters) {
    var d = Crud.def(key);
    var lv = Crud.levels(ctx, d);
    if (!lv.length) throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin untuk modul ini.');
    var rows = Crud.activeRows(d).filter(function (r) { return Crud.canRead(ctx, d, r, lv); });
    if (filters && typeof filters === 'object') {
      Object.keys(filters).forEach(function (k) {
        if (!d.fields[k] || filters[k] === '' || filters[k] === null || filters[k] === undefined) return;
        rows = rows.filter(function (r) { return String(r[k]) === String(filters[k]); });
      });
    }
    if (d.sort) rows.sort(d.sort);
    rows = rows.map(function (r) {
      r._canEdit = !!Crud.writableFields(ctx, d, r, lv);
      r._canDelete = Crud.canDelete(ctx, d, r, lv);
      if (d.hidden) d.hidden.forEach(function (h) { delete r[h]; });
      return r;
    });
    if (d.decorate) rows = d.decorate(rows, ctx);
    return rows;
  },

  save: function (ctx, key, record) {
    var d = Crud.def(key);
    var lv = Crud.levels(ctx, d);
    record = record || {};
    var existing = record.id ? Db.byId(d.sheet, String(record.id)) : null;
    if (record.id && !existing) throw new AppError('NOT_FOUND', 'Data tidak ditemukan.');
    var writable = Crud.writableFields(ctx, d, existing, lv);
    if (!writable) throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin mengubah data ini.');
    var data = {};
    Object.keys(d.fields).forEach(function (name) {
      var f = d.fields[name];
      if (f.readonly) return;
      if (writable.indexOf(name) === -1) return;
      if (!(name in record)) {
        if (existing) return;
        if (f.def !== undefined) { data[name] = f.def; return; }
      }
      data[name] = Crud.coerce(name, f, record[name]);
    });
    // Koordinator (D) hanya boleh membuat data untuk divisinya sendiri.
    if (!existing && d.divisionField && lv.indexOf('K') === -1 && lv.indexOf('D') !== -1 && d.divisionField !== 'id') {
      data[d.divisionField] = ctx.member.division_id || '';
    }
    if (d.beforeSave) d.beforeSave(ctx, data, existing, lv);
    var saved = existing ? Db.update(d.sheet, existing.id, data, ctx.user.id) : Db.insert(d.sheet, data, ctx.user.id);
    if (d.afterSave) d.afterSave(ctx, saved, existing, data);
    var title = saved.judul || saved.nama || saved.agenda || saved.kategori || saved.id;
    Audit.log(ctx, (existing ? 'ubah_' : 'tambah_') + key, d.sheet, saved.id, String(title).substring(0, 120));
    PublicSite.invalidate();
    return saved;
  },

  remove: function (ctx, key, id) {
    var d = Crud.def(key);
    var lv = Crud.levels(ctx, d);
    var row = Db.byId(d.sheet, String(id || ''));
    if (!row) throw new AppError('NOT_FOUND', 'Data tidak ditemukan.');
    if (!Crud.canDelete(ctx, d, row, lv)) throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin menghapus data ini.');
    if (d.beforeDelete) d.beforeDelete(ctx, row);
    Db.softDelete(d.sheet, row.id, ctx.user.id);
    PublicSite.invalidate();
    Audit.log(ctx, 'hapus_' + key, d.sheet, row.id, String(row.judul || row.nama || row.agenda || row.id).substring(0, 120));
    return { deleted: true };
  },

  /** Daftar anggota ringkas untuk pilihan PIC (tanpa nomor telepon). */
  refs: function () {
    var divs = {};
    Db.all('Divisions').forEach(function (d) { divs[d.id] = d.nama; });
    var activeMembers = {};
    Db.all('Users').forEach(function (u) { if (u.status === 'aktif') activeMembers[u.member_id] = true; });
    return {
      members: Db.all('Members').filter(function (m) { return activeMembers[m.id]; })
        .map(function (m) { return { id: m.id, nama: m.nama, division_id: m.division_id, divisi: divs[m.division_id] || '', jabatan: m.jabatan }; })
        .sort(function (a, b) { return a.nama < b.nama ? -1 : 1; }),
      divisions: Db.all('Divisions').sort(function (a, b) { return (a.urutan || 0) - (b.urutan || 0); })
        .map(function (d) { return { id: d.id, nama: d.nama, coordinator_member_id: d.coordinator_member_id }; }),
      agenda: Crud.activeRows({ sheet: 'Agenda' }).map(function (a) { return { id: a.id, nama: a.judul, mulai: a.mulai }; }),
      budget: Crud.activeRows({ sheet: 'Budget' }).map(function (b) { return { id: b.id, nama: b.kategori }; }),
      consumption: Crud.activeRows({ sheet: 'ConsumptionItems' }).map(function (c) { return { id: c.id, nama: c.nama }; }),
      forms: Crud.activeRows({ sheet: 'EvaluationForms' }).map(function (f) { return { id: f.id, nama: f.judul }; })
    };
  }
};
