/**
 * 13_Router.js — Satu pintu masuk API.
 *
 * Permintaan: POST, body teks berisi JSON
 *   { action: 'auth.login', token: '...', requestId: 'uuid', device: 'id-perangkat', data: {...} }
 * Content-Type text/plain dipakai agar browser tidak mengirim preflight CORS.
 *
 * Respons: { ok: true, data, meta } atau { ok: false, error: {code, message}, meta }
 */

/**
 * Daftar aksi.
 *  auth:false          -> aksi publik (tanpa token)
 *  write:true          -> dijalankan di dalam LockService
 *  perm:[modul,[tingkat]] -> izin minimal
 *  allowMustChange     -> boleh dipanggil saat pengguna wajib ganti sandi
 *  rate:true           -> dibatasi per perangkat (aksi publik); rateMax = batas khusus per 10 menit
 *  idempotent:true     -> requestId yang sama tidak diproses dua kali
 */
var ACTIONS = {
  'poc.ping':            { auth: false, fn: function () { return Poc.ping(); } },
  'settings.public':     { auth: false, fn: function () { return Router.cachedPublicSettings(); } },

  'auth.login':          { auth: false, write: true, rate: true, rateGlobal: 300, fn: function (ctx, d) { return Auth.login(d); } },
  'auth.requestOtp':     { auth: false, write: true, rate: true, rateGlobal: 40, fn: function (ctx, d) { return Auth.requestOtp(d); } },
  'auth.verifyOtp':      { auth: false, write: true, rate: true, rateGlobal: 150, fn: function (ctx, d) { return Auth.verifyOtp(d); } },
  'auth.resetPassword':  { auth: false, write: true, rate: true, rateGlobal: 60, fn: function (ctx, d) { return Auth.resetPassword(d); } },

  'auth.me':             { allowMustChange: true, fn: function (ctx) { return Auth.me(ctx); } },
  'auth.logout':         { write: true, allowMustChange: true, fn: function (ctx) { return Auth.logout(ctx); } },
  'auth.logoutAll':      { write: true, fn: function (ctx) { return Auth.logoutAll(ctx); } },
  'auth.changePassword': { write: true, allowMustChange: true, fn: function (ctx, d) { return Auth.changePassword(ctx, d); } },
  'auth.sessions':       { fn: function (ctx) { return Auth.listSessions(ctx); } },

  'users.list':          { perm: ['pengguna', ['K', 'L']], fn: function () { return Users.list(); } },
  'users.create':        { write: true, perm: ['pengguna', ['K']], fn: function (ctx, d) { return Users.create(ctx, d); } },
  'users.update':        { write: true, perm: ['pengguna', ['K']], fn: function (ctx, d) { return Users.update(ctx, d); } },
  'users.resetPassword': { write: true, perm: ['pengguna', ['K']], fn: function (ctx, d) { return Users.resetPassword(ctx, d); } },
  'users.setStatus':     { write: true, perm: ['pengguna', ['K']], fn: function (ctx, d) { return Users.setStatus(ctx, d); } },
  'roles.list':          { perm: ['pengguna', ['K', 'L']], fn: function () { return Users.roles(); } },
  'divisions.list':      { fn: function () { return Users.divisions(); } },

  'settings.get':        { fn: function (ctx) { if (!Perm.has(ctx.perms, 'pengaturan', ['K', 'L']) && !Perm.has(ctx.perms, 'kegiatan', ['K', 'L'])) throw new AppError('FORBIDDEN', 'Anda tidak memiliki izin untuk tindakan ini.'); return Settings.listForAdmin(ctx); } },
  'settings.update':     { write: true, fn: function (ctx, d) { return Settings.update(ctx, d); } },
  'members.setJabatan':  { write: true, perm: ['struktur', ['K']], fn: function (ctx, d) { return Users.setJabatan(ctx, d); } },
  'audit.list':          { perm: ['audit', ['K', 'L']], fn: function () { return Audit.list(100); } },

  'poc.sheetRoundtrip':  { write: true, idempotent: true, perm: ['uji', ['K', 'L']], fn: function (ctx) { return Poc.sheetRoundtrip(ctx); } },
  'poc.whoami':          { perm: ['uji', ['K', 'L']], fn: function (ctx) { return Poc.whoami(ctx); } },
  'poc.adminOnly':       { perm: ['pengaturan', ['K']], fn: function () { return Poc.adminOnly(); } },
  'poc.upload':          { write: true, idempotent: true, perm: ['uji', ['K', 'L']], fn: function (ctx, d) { return Poc.upload(ctx, d); } },
  'poc.counter':         { write: true, idempotent: true, perm: ['uji', ['K', 'L']], fn: function () { return Poc.counter(); } },
  'poc.hashBench':       { perm: ['pengaturan', ['K']], fn: function () { return Poc.hashBench(); } },
  'poc.mpwaTest':        { write: true, perm: ['pengaturan', ['K']], fn: function (ctx) { return Poc.mpwaTest(ctx); } }
};

var Router = {
  json: function (obj) {
    return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
  },

  cachedPublicSettings: function () {
    var cache = CacheService.getScriptCache();
    var hit = cache.get('public_settings');
    if (hit) return JSON.parse(hit);
    var data = Settings.getPublic();
    cache.put('public_settings', JSON.stringify(data), 60);
    return data;
  },

  /**
   * Batas permintaan publik. Batas per perangkat memakai ID perangkat dari klien (bisa diganti penyerang),
   * maka aksi sensitif juga punya batas GLOBAL per 10 menit (rateGlobal) sebagai pengaman kedua.
   */
  rateLimit: function (action, device, max, globalMax) {
    var cache = CacheService.getScriptCache();
    var key = 'rl:' + action + ':' + String(device || 'anon').substring(0, 64);
    var n = parseInt(cache.get(key) || '0', 10);
    if (n >= (max || LIMITS.PUBLIC_RATE_PER_10MIN)) {
      throw new AppError('RATE_LIMITED', 'Terlalu banyak permintaan dari perangkat ini. Coba lagi dalam 10 menit.');
    }
    if (globalMax) {
      var gkey = 'rlg:' + action;
      var g = parseInt(cache.get(gkey) || '0', 10);
      if (g >= globalMax) throw new AppError('RATE_LIMITED', 'Layanan sedang sangat sibuk. Coba lagi beberapa menit lagi.');
      cache.put(gkey, String(g + 1), 600);
    }
    cache.put(key, String(n + 1), 600);
  },

  /**
   * Proses satu permintaan. Dipisah dari doPost agar mudah diuji.
   * @param {Object} req objek permintaan yang sudah di-parse
   * @return {Object} objek respons
   */
  handle: function (req) {
    var t0 = Date.now();
    Db.beginRequest();
    var requestId = req && req.requestId ? String(req.requestId).substring(0, 64) : '';
    var meta = function () { return { ms: Date.now() - t0, requestId: requestId, version: APP.VERSION }; };
    try {
      if (!req || typeof req !== 'object') throw new AppError('BAD_REQUEST', 'Permintaan tidak valid.');
      var def = ACTIONS[req.action];
      if (!def) throw new AppError('NOT_FOUND', 'Aksi tidak dikenal: ' + String(req.action).substring(0, 60));
      var data = req.data && typeof req.data === 'object' ? req.data : {};
      data.device = req.device || '';

      var idemKey = def.idempotent && requestId ? 'idem:' + requestId : '';
      if (idemKey) {
        var prev = CacheService.getScriptCache().get(idemKey);
        if (prev) return { ok: true, data: JSON.parse(prev), meta: meta(), replayed: true };
      }

      var run = function () {
        var ctx = null;
        if (def.auth !== false) {
          ctx = Auth.context(req.token, requestId);
          if (ctx.user.must_change_pw && !def.allowMustChange) {
            throw new AppError('MUST_CHANGE_PASSWORD', 'Ganti kata sandi awal terlebih dahulu.');
          }
          if (def.perm) Perm.require(ctx, def.perm[0], def.perm[1]);
        } else if (def.rate) {
          Router.rateLimit(req.action, req.device, def.rateMax, def.rateGlobal);
        }
        return def.fn(ctx, data);
      };
      var result = def.write ? withLock(run) : run();
      if (idemKey) CacheService.getScriptCache().put(idemKey, JSON.stringify(result), LIMITS.IDEMPOTENCY_CACHE_SEC);
      return { ok: true, data: result, meta: meta() };
    } catch (err) {
      if (err instanceof AppError || (err && err.name === 'AppError')) {
        return { ok: false, error: { code: err.code, message: err.message }, meta: meta() };
      }
      var ref = Util.uuid().substring(0, 8);
      console.error('[' + ref + '] ' + (err && err.stack ? err.stack : err));
      return { ok: false, error: { code: 'INTERNAL', message: 'Terjadi kesalahan di server (kode ' + ref + '). Coba lagi atau hubungi Admin.' }, meta: meta() };
    }
  }
};

/** Pintu masuk API (Web App). */
function doPost(e) {
  var req = null;
  try {
    req = JSON.parse(e && e.postData && e.postData.contents ? e.postData.contents : '{}');
  } catch (err) {
    return Router.json({ ok: false, error: { code: 'BAD_REQUEST', message: 'Format JSON tidak valid.' } });
  }
  return Router.json(Router.handle(req));
}

/** GET hanya untuk cek hidup: buka URL Web App di browser. */
function doGet(e) {
  return Router.json(Router.handle({ action: 'poc.ping' }));
}
