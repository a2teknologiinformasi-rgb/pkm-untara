/**
 * 03_Db.js — Lapisan akses Google Sheets.
 *
 * Prinsip:
 *  - Identitas baris = kolom `id` (UUID), bukan nomor baris.
 *  - Baca sekali per sheet per eksekusi (cache memori), tulis dengan setValues (batch).
 *  - Semua sel diformat teks ('@') agar tanggal/nomor HP tidak diubah otomatis oleh Sheets;
 *    konversi tipe dilakukan di sini berdasarkan skema.
 *  - Penulisan dilakukan di dalam LockService (diatur oleh Router untuk aksi tulis).
 */

var Db = (function () {
  var _ss = null;
  var _tableCache = {}; // sheetName -> {headers, rows(objects), rowIndexById}
  var _fresh = false;   // true di dalam lock: baca langsung dari Sheets (tidak memakai cache lintas-permintaan)
  var _hdrCache = {};   // sheetName -> header (untuk append cepat)

  // ---- Cache lintas-permintaan (L2) ------------------------------------------------------------
  // Membaca satu sheet dari Sheets butuh 0,3–1 dtk. Tabel kecil/sedang disimpan di CacheService
  // dengan nomor versi per tabel; setiap tulis menaikkan versi sehingga cache lama tidak pernah dipakai.
  // Aksi tulis (di dalam lock) selalu membaca langsung dari Sheets agar tidak ada data basi.
  var L2_TTL = 600;
  var L2_CHUNK = 85000;
  var L2_MAX_CHUNKS = 6;
  var L2_SKIP = { AuditLogs: 1, Sessions: 1, GameAnswers: 1, GamePlayers: 1, _PocLog: 1 };

  function l2() { try { return CacheService.getScriptCache(); } catch (e) { return null; } }
  function l2Ver(c, name, create) {
    var v = c.get('tv:' + name);
    if (!v && create) { v = String(Date.now()) + Math.floor(Math.random() * 1000); c.put('tv:' + name, v, 21600); }
    return v;
  }
  function l2Bump(name) {
    var c = l2();
    if (!c) return;
    try { c.put('tv:' + name, String(Date.now()) + Math.floor(Math.random() * 1000), 21600); } catch (e) { /* abaikan */ }
  }
  function l2Read(c, name, ver) {
    try {
      var meta = c.get('tb:' + name + ':' + ver + ':n');
      if (!meta) return null;
      var n = parseInt(meta, 10), keys = [];
      for (var i = 0; i < n; i++) keys.push('tb:' + name + ':' + ver + ':' + i);
      var got = c.getAll(keys), raw = '';
      for (var j = 0; j < n; j++) { var part = got[keys[j]]; if (part === undefined || part === null) return null; raw += part; }
      return JSON.parse(raw);
    } catch (e) { return null; }
  }
  function l2Write(c, name, ver, headers, rows) {
    try {
      var compact = { h: headers, r: rows.map(function (o) { var a = [o.__row]; for (var i = 0; i < headers.length; i++) a.push(o[headers[i]]); return a; }) };
      var raw = JSON.stringify(compact);
      var n = Math.ceil(raw.length / L2_CHUNK);
      if (n > L2_MAX_CHUNKS) return; // terlalu besar: tetap baca dari Sheets
      var put = {};
      for (var i = 0; i < n; i++) put['tb:' + name + ':' + ver + ':' + i] = raw.substring(i * L2_CHUNK, (i + 1) * L2_CHUNK);
      put['tb:' + name + ':' + ver + ':n'] = String(n);
      c.putAll(put, L2_TTL);
    } catch (e) { /* cache opsional */ }
  }

  function ss() {
    if (_ss) return _ss;
    var id = Util.getProp(PROP.SPREADSHEET_ID);
    if (!id) throw new AppError('NOT_CONFIGURED', 'Database belum disiapkan. Jalankan fungsi setup() di editor Apps Script.');
    _ss = SpreadsheetApp.openById(id);
    return _ss;
  }

  function sheet(name) {
    var sh = ss().getSheetByName(name);
    if (!sh) throw new AppError('NOT_CONFIGURED', 'Sheet "' + name + '" belum ada. Jalankan setup() ulang.');
    return sh;
  }

  function schemaOf(name) {
    var s = getSchema()[name];
    if (!s) throw new AppError('INTERNAL', 'Skema tidak dikenal: ' + name);
    return s;
  }

  function typeMap(name) {
    var map = {};
    schemaOf(name).columns.forEach(function (c) { map[c.name] = c.type; });
    return map;
  }

  function decode(value, type) {
    if (value === '' || value === null || value === undefined) {
      if (type === 'bool') return false;
      if (type === 'number') return null;
      if (type === 'json') return null;
      return '';
    }
    var s = String(value);
    if (s.charAt(0) === "'") s = s.substring(1);
    switch (type) {
      case 'number': var n = Number(s); return isNaN(n) ? null : n;
      case 'bool': return s === 'TRUE' || s === 'true' || s === '1';
      case 'json': try { return JSON.parse(s); } catch (e) { return null; }
      default: return s;
    }
  }

  function encode(value, type) {
    if (value === null || value === undefined) return '';
    switch (type) {
      case 'number': return value === '' ? '' : String(Number(value));
      case 'bool': return value ? 'TRUE' : 'FALSE';
      case 'json': return JSON.stringify(value);
      default: return Util.sanitizeCell(String(value));
    }
  }

  /** Muat seluruh isi sheet sekali per eksekusi. */
  function load(name) {
    if (_tableCache[name]) return _tableCache[name];
    var l2c = null, ver = null;
    if (!L2_SKIP[name] && schemaOf(name)) {
      l2c = l2();
      if (l2c) {
        ver = l2Ver(l2c, name, true);
        if (!_fresh) {
          var hit = l2Read(l2c, name, ver);
          if (hit) {
            var rowsHit = [], idxHit = {};
            for (var q = 0; q < hit.r.length; q++) {
              var o = {};
              for (var k = 0; k < hit.h.length; k++) o[hit.h[k]] = hit.r[q][k + 1];
              o.__row = hit.r[q][0];
              rowsHit.push(o);
              if (o.id) idxHit[o.id] = rowsHit.length - 1;
            }
            _tableCache[name] = { headers: hit.h, rows: rowsHit, rowIndexById: idxHit };
            return _tableCache[name];
          }
        }
      }
    }
    var sh = sheet(name);
    var lastRow = sh.getLastRow();
    var lastCol = sh.getLastColumn();
    var headers = lastCol > 0 ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
    var types = typeMap(name);
    var rows = [];
    var rowIndexById = {};
    if (lastRow > 1 && lastCol > 0) {
      var values = sh.getRange(2, 1, lastRow - 1, lastCol).getValues();
      for (var r = 0; r < values.length; r++) {
        var obj = {};
        for (var c = 0; c < headers.length; c++) {
          obj[headers[c]] = decode(values[r][c], types[headers[c]] || 'string');
        }
        obj.__row = r + 2;
        rows.push(obj);
        if (obj.id) rowIndexById[obj.id] = rows.length - 1;
      }
    }
    _tableCache[name] = { headers: headers, rows: rows, rowIndexById: rowIndexById };
    if (l2c && ver && !_fresh) l2Write(l2c, name, ver, headers, rows);
    return _tableCache[name];
  }

  function clean(obj) {
    var out = {};
    Object.keys(obj).forEach(function (k) { if (k !== '__row') out[k] = obj[k]; });
    return out;
  }

  function toRow(name, headers, obj) {
    var types = typeMap(name);
    return headers.map(function (h) { return encode(obj[h], types[h] || 'string'); });
  }

  return {
    /** Lupakan cache (dipakai setelah setup atau di uji). */
    reset: function () { _ss = null; _tableCache = {}; _hdrCache = {}; _fresh = true; },

    /** Awal setiap permintaan: kosongkan cache memori; baca boleh memakai cache lintas-permintaan. */
    beginRequest: function () { _ss = null; _tableCache = {}; _hdrCache = {}; _fresh = false; },

    /** Buang semua cache tabel (setelah setup/migrasi, atau bila Sheets diedit manual). */
    invalidateAll: function () {
      _tableCache = {}; _hdrCache = {};
      Object.keys(getSchema()).forEach(function (n) { l2Bump(n); });
    },

    spreadsheet: ss,
    sheet: sheet,

    /** Semua baris aktif (deleted_at kosong) kecuali includeDeleted. */
    all: function (name, opts) {
      var t = load(name);
      var includeDeleted = opts && opts.includeDeleted;
      return t.rows.filter(function (r) { return includeDeleted || !r.deleted_at; }).map(clean);
    },

    where: function (name, predicate, opts) {
      return this.all(name, opts).filter(predicate);
    },

    first: function (name, predicate, opts) {
      var rows = this.where(name, predicate, opts);
      return rows.length ? rows[0] : null;
    },

    byId: function (name, id, opts) {
      if (!id) return null;
      var t = load(name);
      var idx = t.rowIndexById[id];
      if (idx === undefined) return null;
      var r = t.rows[idx];
      if (r.deleted_at && !(opts && opts.includeDeleted)) return null;
      return clean(r);
    },

    /**
     * Sisipkan satu atau banyak baris sekaligus (satu panggilan setValues).
     * Mengisi id, created_at, created_by bila kolom tersedia.
     */
    insertMany: function (name, objs, actorId) {
      if (!objs.length) return [];
      var t = load(name);
      var sh = sheet(name);
      var now = Util.nowIso();
      var hasCol = function (c) { return t.headers.indexOf(c) !== -1; };
      var prepared = objs.map(function (o) {
        var row = {};
        Object.keys(o).forEach(function (k) { row[k] = o[k]; });
        if (!row.id) row.id = Util.uuid();
        if (hasCol('created_at') && !row.created_at) row.created_at = now;
        if (hasCol('created_by') && !row.created_by) row.created_by = actorId || '';
        if (hasCol('kegiatan_id') && !row.kegiatan_id && name !== 'Counters') row.kegiatan_id = Db.activeEventId();
        return row;
      });
      var start = sh.getLastRow() + 1;
      var matrix = prepared.map(function (o) { return toRow(name, t.headers, o); });
      sh.getRange(start, 1, matrix.length, t.headers.length).setValues(matrix);
      l2Bump(name);
      prepared.forEach(function (o, i) {
        var stored = {};
        t.headers.forEach(function (h) { stored[h] = decode(matrix[i][t.headers.indexOf(h)], typeMap(name)[h] || 'string'); });
        stored.__row = start + i;
        t.rows.push(stored);
        t.rowIndexById[stored.id] = t.rows.length - 1;
      });
      return prepared.map(function (o) { return Db.byId(name, o.id, { includeDeleted: true }); });
    },

    insert: function (name, obj, actorId) {
      return this.insertMany(name, [obj], actorId)[0];
    },

    /**
     * Tambah satu baris TANPA memuat seluruh isi sheet (untuk log yang terus tumbuh: audit, sesi).
     * Mengembalikan baris yang ditulis. Bila tabel sudah termuat di eksekusi ini, cache memori ikut diperbarui.
     */
    append: function (name, obj, actorId) {
      var sh = sheet(name);
      var headers = _hdrCache[name];
      if (!headers) {
        var lc = sh.getLastColumn();
        headers = lc > 0 ? sh.getRange(1, 1, 1, lc).getValues()[0].map(String) : [];
        _hdrCache[name] = headers;
      }
      var row = {};
      Object.keys(obj).forEach(function (k) { row[k] = obj[k]; });
      var has = function (c) { return headers.indexOf(c) !== -1; };
      if (!row.id) row.id = Util.uuid();
      if (has('created_at') && !row.created_at) row.created_at = Util.nowIso();
      if (has('created_by') && !row.created_by) row.created_by = actorId || '';
      if (has('kegiatan_id') && !row.kegiatan_id) row.kegiatan_id = Db.activeEventId();
      var start = sh.getLastRow() + 1;
      var types = typeMap(name);
      var cells = headers.map(function (h) { return encode(row[h], types[h] || 'string'); });
      sh.getRange(start, 1, 1, headers.length).setValues([cells]);
      l2Bump(name);
      var stored = { __row: start };
      headers.forEach(function (h, i) { stored[h] = decode(cells[i], types[h] || 'string'); });
      if (_tableCache[name]) {
        _tableCache[name].rows.push(stored);
        _tableCache[name].rowIndexById[stored.id] = _tableCache[name].rows.length - 1;
      }
      return clean(stored);
    },

    /** Ubah baris berdasarkan id. Menulis satu baris penuh (satu setValues). */
    update: function (name, id, patch, actorId) {
      var t = load(name);
      var idx = t.rowIndexById[id];
      if (idx === undefined) throw new AppError('NOT_FOUND', 'Data tidak ditemukan.');
      var current = t.rows[idx];
      var merged = {};
      Object.keys(current).forEach(function (k) { merged[k] = current[k]; });
      Object.keys(patch).forEach(function (k) { if (k !== 'id' && k !== '__row') merged[k] = patch[k]; });
      if (t.headers.indexOf('updated_at') !== -1) merged.updated_at = Util.nowIso();
      if (t.headers.indexOf('updated_by') !== -1 && actorId) merged.updated_by = actorId;
      var row = toRow(name, t.headers, merged);
      sheet(name).getRange(current.__row, 1, 1, t.headers.length).setValues([row]);
      l2Bump(name);
      var stored = { __row: current.__row };
      t.headers.forEach(function (h, i) { stored[h] = decode(row[i], typeMap(name)[h] || 'string'); });
      t.rows[idx] = stored;
      return clean(stored);
    },

    /** Kosongkan seluruh isi sheet (kecuali baris judul). Hanya untuk reset data uji; hasilnya tidak bisa dibatalkan. */
    purge: function (name) {
      var t = load(name);
      var n = t.rows.length;
      var sh = sheet(name);
      var last = sh.getLastRow();
      if (last > 1) sh.getRange(2, 1, last - 1, Math.max(t.headers.length, 1)).clearContent();
      _tableCache[name] = { headers: t.headers, rows: [], rowIndexById: {} };
      l2Bump(name);
      return n;
    },

    softDelete: function (name, id, actorId) {
      return this.update(name, id, { deleted_at: Util.nowIso() }, actorId);
    },

    /**
     * Nomor berurutan tanpa ganda. WAJIB dipanggil di dalam lock (aksi tulis).
     * @return {number} nomor berikutnya
     */
    nextCounter: function (jenis, kategori, tahun) {
      var key = function (r) { return r.jenis === jenis && r.kategori === (kategori || '') && String(r.tahun) === String(tahun || ''); };
      var row = this.first('Counters', key);
      if (!row) {
        this.insert('Counters', { jenis: jenis, kategori: kategori || '', tahun: tahun || '', nomor_terakhir: 1, updated_at: Util.nowIso(), kegiatan_id: '' });
        return 1;
      }
      var next = (row.nomor_terakhir || 0) + 1;
      this.update('Counters', row.id, { nomor_terakhir: next, updated_at: Util.nowIso() });
      return next;
    },

    /** ID kegiatan aktif (Settings.active_event_id). */
    activeEventId: function () {
      var s = this.first('Settings', function (r) { return r.key === 'active_event_id'; });
      return s ? s.value : '';
    },

    /**
     * Buat/lengkapi semua sheet sesuai skema. Aman dijalankan berulang:
     *  - sheet yang belum ada dibuat;
     *  - header kosong diisi;
     *  - kolom yang kurang ditambahkan di akhir;
     *  - tidak ada kolom/data yang dihapus atau digandakan.
     */
    /** Pastikan satu sheet ada (dibuat lewat initSchema bila belum): dipakai fitur baru agar tidak wajib menjalankan setup ulang. */
    ensureSheet: function (name) {
      if (ss().getSheetByName(name)) return false;
      this.initSchema();
      return true;
    },

    initSchema: function () {
      var book = ss();
      var schema = getSchema();
      var report = { created: [], columnsAdded: {}, unchanged: [], extraColumns: {} };
      Object.keys(schema).forEach(function (name) {
        var cols = schema[name].columns.map(function (c) { return c.name; });
        var sh = book.getSheetByName(name);
        if (!sh) {
          sh = book.insertSheet(name);
          report.created.push(name);
        }
        var lastCol = sh.getLastColumn();
        var existing = lastCol > 0 ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String).filter(function (h) { return h !== ''; }) : [];
        if (existing.length === 0) {
          sh.getRange(1, 1, 1, cols.length).setValues([cols]);
        } else {
          var missing = cols.filter(function (c) { return existing.indexOf(c) === -1; });
          var extra = existing.filter(function (c) { return cols.indexOf(c) === -1; });
          if (missing.length) {
            sh.getRange(1, existing.length + 1, 1, missing.length).setValues([missing]);
            report.columnsAdded[name] = missing;
          } else if (report.created.indexOf(name) === -1) {
            report.unchanged.push(name);
          }
          if (extra.length) report.extraColumns[name] = extra;
        }
        var totalCols = Math.max(cols.length, sh.getLastColumn());
        sh.getRange(1, 1, sh.getMaxRows(), totalCols).setNumberFormat('@');
        sh.getRange(1, 1, 1, totalCols).setFontWeight('bold');
        sh.setFrozenRows(1);
      });
      // Hapus sheet bawaan kosong ("Sheet1"/"Lembar1") jika ada.
      book.getSheets().forEach(function (sh) {
        var n = sh.getName();
        if ((n === 'Sheet1' || n === 'Lembar1' || n === 'Lembar 1') && sh.getLastRow() === 0 && book.getSheets().length > 1) {
          book.deleteSheet(sh);
        }
      });
      _tableCache = {};
      Object.keys(schema).forEach(function (n) { l2Bump(n); });
      return report;
    }
  };
})();

/** Jalankan fungsi di dalam script lock agar penulisan tidak bentrok. */
function withLock(fn) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(LIMITS.LOCK_WAIT_MS)) {
    throw new AppError('RATE_LIMITED', 'Server sedang sibuk. Coba lagi beberapa detik lagi.');
  }
  try {
    Db.reset(); // baca ulang data terbaru setelah mendapat kunci
    return fn();
  } finally {
    SpreadsheetApp.flush();
    lock.releaseLock();
  }
}
