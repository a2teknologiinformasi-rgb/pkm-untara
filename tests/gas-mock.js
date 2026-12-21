/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Simulasi layanan Google Apps Script untuk menguji backend di Node.js.
 * Ini BUKAN pengganti uji di Google sungguhan: kuota, kecepatan, dan
 * perilaku paralel asli hanya bisa dibuktikan lewat halaman Uji Sistem.
 */
const crypto = require('crypto');
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const toSigned = (buf) => Array.from(buf, (b) => (b > 127 ? b - 256 : b));
const toBuf = (v) => {
  if (typeof v === 'string') return Buffer.from(v, 'utf8');
  if (Array.isArray(v)) return Buffer.from(v.map((b) => b & 0xff));
  if (Buffer.isBuffer(v)) return v;
  throw new Error('Tipe tidak didukung: ' + typeof v);
};

function createEnv(options = {}) {
  const state = {
    props: {},
    cache: new Map(),
    spreadsheets: {},
    folders: {},
    files: {},
    fetchLog: [],
    logs: [],
    fetchHandler: options.fetchHandler || (() => ({ code: 200, body: JSON.stringify({ status: true, msg: 'Message sent successfully!' }) })),
    clockOffsetMs: 0
  };
  let idSeq = 0;
  const newId = (p) => `${p}_${(++idSeq).toString(36)}_${crypto.randomBytes(4).toString('hex')}`;

  // ---------------- Sheets ----------------
  class Range {
    constructor(sheet, r, c, nr, nc) { Object.assign(this, { sheet, r, c, nr, nc }); }
    getValues() {
      const out = [];
      for (let i = 0; i < this.nr; i++) {
        const row = [];
        for (let j = 0; j < this.nc; j++) {
          const v = (this.sheet.data[this.r - 1 + i] || [])[this.c - 1 + j];
          row.push(v === undefined ? '' : v);
        }
        out.push(row);
      }
      return out;
    }
    setValues(values) {
      if (values.length !== this.nr || values.some((r) => r.length !== this.nc)) {
        throw new Error(`Ukuran data tidak cocok dengan range (${this.nr}x${this.nc})`);
      }
      for (let i = 0; i < this.nr; i++) {
        const rowIdx = this.r - 1 + i;
        while (this.sheet.data.length <= rowIdx) this.sheet.data.push([]);
        for (let j = 0; j < this.nc; j++) this.sheet.data[rowIdx][this.c - 1 + j] = values[i][j];
      }
      this.sheet.book.writes++;
      return this;
    }
    clearContent() { for (let i = 0; i < this.nr; i++) { const row = this.sheet.data[this.r - 1 + i]; if (row) for (let j = 0; j < this.nc; j++) row[this.c - 1 + j] = ''; } this.sheet.book.writes++; return this; }
    setNumberFormat() { return this; }
    setFontWeight() { return this; }
  }
  class Sheet {
    constructor(book, name) { this.book = book; this.name = name; this.data = []; this.frozen = 0; }
    getName() { return this.name; }
    getLastRow() {
      for (let i = this.data.length - 1; i >= 0; i--) if ((this.data[i] || []).some((v) => v !== '' && v !== undefined)) return i + 1;
      return 0;
    }
    getLastColumn() { return this.data.reduce((m, r) => Math.max(m, (r || []).reduce((mm, v, j) => (v !== '' && v !== undefined ? j + 1 : mm), 0)), 0); }
    getMaxRows() { return Math.max(1000, this.data.length); }
    getRange(r, c, nr = 1, nc = 1) { return new Range(this, r, c, nr, nc); }
    setFrozenRows(n) { this.frozen = n; }
  }
  class Spreadsheet {
    constructor(name) { this.id = newId('ss'); this.name = name; this.sheets = [new Sheet(this, 'Sheet1')]; this.writes = 0; }
    getId() { return this.id; }
    getUrl() { return 'https://docs.google.com/spreadsheets/d/' + this.id; }
    getSheetByName(n) { return this.sheets.find((s) => s.name === n) || null; }
    getSheets() { return this.sheets.slice(); }
    insertSheet(n) { const s = new Sheet(this, n); this.sheets.push(s); return s; }
    deleteSheet(s) { this.sheets = this.sheets.filter((x) => x !== s); }
  }
  const SpreadsheetApp = {
    create(name) { const ss = new Spreadsheet(name); state.spreadsheets[ss.id] = ss; new File(name, null, 'root', ss.id, 'application/vnd.google-apps.spreadsheet'); return ss; },
    openById(id) { const ss = state.spreadsheets[id]; if (!ss) throw new Error('Spreadsheet tidak ditemukan'); return ss; },
    flush() {}
  };

  // ---------------- Properties / Cache / Lock ----------------
  const scriptProps = {
    getProperty: (k) => (k in state.props ? state.props[k] : null),
    setProperty: (k, v) => { state.props[k] = String(v); return scriptProps; },
    deleteProperty: (k) => { delete state.props[k]; return scriptProps; },
    getProperties: () => Object.assign({}, state.props)
  };
  const now = () => Date.now() + state.clockOffsetMs;
  const cache = {
    get: (k) => { const e = state.cache.get(k); if (!e) return null; if (e.exp < now()) { state.cache.delete(k); return null; } return e.v; },
    put: (k, v, ttl = 600) => { state.cache.set(k, { v: String(v), exp: now() + ttl * 1000 }); },
    remove: (k) => { state.cache.delete(k); },
    getAll: (keys) => { const o = {}; keys.forEach((k) => { const v = cache.get(k); if (v !== null) o[k] = v; }); return o; },
    putAll: (obj, ttl = 600) => { Object.keys(obj).forEach((k) => cache.put(k, obj[k], ttl)); },
    removeAll: (keys) => { keys.forEach((k) => state.cache.delete(k)); }
  };
  let lockHeld = false;
  const lock = {
    tryLock: () => { if (lockHeld) return false; lockHeld = true; return true; },
    waitLock: () => { if (lockHeld) throw new Error('lock timeout'); lockHeld = true; },
    releaseLock: () => { lockHeld = false; },
    hasLock: () => lockHeld
  };

  // ---------------- Utilities ----------------
  class Blob {
    constructor(bytes, type, name) { this.bytes = toBuf(bytes); this.type = type; this.name = name; }
    getBytes() { return toSigned(this.bytes); }
    getContentType() { return this.type; }
    getName() { return this.name; }
    getDataAsString() { return this.bytes.toString('utf8'); }
  }
  const Utilities = {
    DigestAlgorithm: { SHA_256: 'sha256' },
    Charset: { UTF_8: 'utf8' },
    getUuid: () => crypto.randomUUID(),
    computeDigest: (alg, value) => toSigned(crypto.createHash(alg).update(toBuf(value)).digest()),
    computeHmacSha256Signature: (value, key) => toSigned(crypto.createHmac('sha256', toBuf(key)).update(toBuf(value)).digest()),
    base64Encode: (v) => toBuf(v).toString('base64'),
    base64EncodeWebSafe: (v) => toBuf(v).toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
    base64Decode: (s) => toSigned(Buffer.from(String(s), 'base64')),
    newBlob: (data, type, name) => new Blob(data, type, name),
    sleep: () => {}
  };

  // ---------------- Drive ----------------
  const iter = (arr) => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] }; };
  class File {
    constructor(name, blob, parentId, id, mime) {
      this.id = id || newId('file'); this.name = name; this.blob = blob; this.parentId = parentId; this.mime = mime || (blob ? blob.type : '');
      this.created = new Date(now()); this.trashed = false; this.sharing = null; state.files[this.id] = this;
    }
    getId() { return this.id; }
    getName() { return this.name; }
    getSize() { return this.blob ? this.blob.bytes.length : 0; }
    getMimeType() { return this.mime; }
    getBlob() { return this.blob || new Blob('', this.mime, this.name); }
    getAs(type) { return new Blob('%PDF-1.4 simulasi ' + this.name, type, this.name + '.pdf'); }
    getParents() { const f = state.folders[this.parentId]; return iter(f ? [f] : []); }
    getDateCreated() { return this.created; }
    setTrashed(v) { this.trashed = v; }
    isTrashed() { return this.trashed; }
    setSharing(a, p) { this.sharing = a + ':' + p; }
    makeCopy(name, folder) { const c = new File(name, this.blob, folder.id, null, this.mime); state.copies = (state.copies || 0) + 1; return c; }
    moveTo(folder) { this.parentId = folder.id; return this; }
  }
  class Folder {
    constructor(name, parentId) { this.id = newId('folder'); this.name = name; this.parentId = parentId; this.trashed = false; state.folders[this.id] = this; }
    getId() { return this.id; }
    getName() { return this.name; }
    isTrashed() { return this.trashed; }
    createFolder(n) { return new Folder(n, this.id); }
    getFoldersByName(n) { return iter(Object.values(state.folders).filter((f) => f.parentId === this.id && f.name === n && !f.trashed)); }
    createFile(blob) { return new File(blob.getName(), blob, this.id); }
    getFiles() { return iter(Object.values(state.files).filter((f) => f instanceof File && f.parentId === this.id && !f.trashed)); }
  }
  const DriveApp = {
    Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' }, Permission: { VIEW: 'VIEW' },
    createFolder: (n) => new Folder(n, 'root'),
    getFolderById: (id) => { const f = state.folders[id]; if (!f) throw new Error('Folder tidak ditemukan'); return f; },
    getFoldersByName: (n) => iter(Object.values(state.folders).filter((f) => f.parentId === 'root' && f.name === n && !f.trashed)),
    getFileById: (id) => {
      if (state.files[id] instanceof File) return state.files[id];
      throw new Error('File tidak ditemukan');
    }
  };

  // ---------------- UrlFetch / Content ----------------
  const UrlFetchApp = {
    fetch: (url, opts) => {
      if (url.startsWith('https://docs.google.com/')) {
        const b = new Blob('PK simulasi ekspor ' + url, 'application/octet-stream', 'ekspor');
        return { getResponseCode: () => 200, getContentText: () => '', getBlob: () => b };
      }
      state.fetchLog.push({ url, opts });
      const r = state.fetchHandler(url, opts);
      if (r.throw) throw new Error(r.throw);
      return { getResponseCode: () => r.code, getContentText: () => r.body };
    }
  };
  const triggers = [];
  state.triggers = triggers;
  const ScriptApp = {
    getOAuthToken: () => 'token-simulasi',
    getProjectTriggers: () => triggers.slice(),
    deleteTrigger: (t) => { const i = triggers.indexOf(t); if (i >= 0) triggers.splice(i, 1); },
    newTrigger: (fn) => {
      const t = { fn, getHandlerFunction: () => fn };
      const b = { timeBased: () => b, everyDays: () => b, atHour: (h) => { t.hour = h; return b; }, inTimezone: () => b, create: () => { triggers.push(t); return t; } };
      return b;
    }
  };
  class Para {
    constructor(text) { this.text = text; }
    setText(t) { this.text = t; return this; }
    setHeading(h) { this.heading = h; return this; }
    editAsText() { return { setItalic: () => this, setBold: () => this }; }
    getText() { return this.text; }
  }
  const DocumentApp = {
    ParagraphHeading: { TITLE: 'TITLE', HEADING2: 'HEADING2' },
    create: (name) => {
      const file = new File(name, null, 'root', null, 'application/vnd.google-apps.document');
      const paras = [new Para('')];
      const tables = [];
      const body = {
        getParagraphs: () => paras,
        appendParagraph: (t) => { const p = new Para(t); paras.push(p); return p; },
        appendTable: (rows) => {
          if (!rows.every((r) => r.length === rows[0].length)) throw new Error('Tabel tidak rata');
          tables.push(rows);
          return { getRow: (i) => ({ getNumCells: () => rows[i].length, getCell: () => ({ editAsText: () => ({ setBold: () => {} }) }) }) };
        }
      };
      file.doc = { paras, tables };
      return { getBody: () => body, saveAndClose: () => {}, getId: () => file.id };
    }
  };
  const ContentService = {
    MimeType: { JSON: 'application/json' },
    createTextOutput: (s) => ({ content: s, setMimeType() { return this; }, getContent() { return this.content; } })
  };

  const sandbox = {
    SpreadsheetApp, PropertiesService: { getScriptProperties: () => scriptProps },
    CacheService: { getScriptCache: () => cache }, LockService: { getScriptLock: () => lock },
    Utilities, DriveApp, UrlFetchApp, ContentService, ScriptApp, DocumentApp,
    Logger: { log: (m) => state.logs.push(String(m)) },
    console: { log: () => {}, error: (m) => state.logs.push('ERROR ' + m), warn: () => {} },
    Date: class extends Date {
      constructor(...a) { if (a.length === 0) super(now()); else super(...a); }
      static now() { return now(); }
    },
    Math, JSON, Object, Array, String, Number, Boolean, Error, parseInt, parseFloat, isNaN, RegExp
  };
  return { sandbox, state, lock };
}

/** Muat semua file backend/src ke dalam sandbox (sama seperti dist/Code.gs). */
function loadBackend(options) {
  const env = createEnv(options);
  const srcDir = path.join(__dirname, '..', 'backend', 'src');
  const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.js')).sort();
  const code = files.map((f) => fs.readFileSync(path.join(srcDir, f), 'utf8')).join('\n;\n');
  vm.createContext(env.sandbox);
  vm.runInContext(code, env.sandbox, { filename: 'Code.gs' });
  env.call = (req) => JSON.parse(env.sandbox.doPost({ postData: { contents: JSON.stringify(req) } }).getContent());
  return env;
}

module.exports = { createEnv, loadBackend };
