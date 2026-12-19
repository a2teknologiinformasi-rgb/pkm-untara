/**
 * 07_Auth.js — Login, sesi, ganti kata sandi, lupa kata sandi (OTP WhatsApp).
 */

var GENERIC_LOGIN_ERROR = 'Nomor telepon atau kata sandi salah.';
var OTP_GENERIC_MESSAGE = 'Jika nomor terdaftar dan aktif, kode OTP akan dikirim lewat WhatsApp dalam 1 menit. ' +
  'Jika kode tidak datang, hubungi Admin untuk reset kata sandi manual.';

var Auth = {
  cache: function () { return CacheService.getScriptCache(); },

  publicUser: function (user, member, resolved) {
    return {
      id: user.id,
      member_id: user.member_id,
      nomor_akun: user.nomor_akun,
      phone: user.phone_e164,
      status: user.status,
      must_change_pw: !!user.must_change_pw,
      nama: member ? member.nama : '',
      jabatan: member ? member.jabatan : '',
      division_id: member ? member.division_id : '',
      roles: resolved ? resolved.roles : [],
      perms: resolved ? resolved.perms : {}
    };
  },

  permsFor: function (memberId) {
    var key = 'perm:' + memberId;
    var cached = Auth.cache().get(key);
    if (cached) return JSON.parse(cached);
    var resolved = Perm.resolve(memberId);
    Auth.cache().put(key, JSON.stringify(resolved), 300);
    return resolved;
  },

  invalidatePerms: function (memberId) {
    Auth.cache().remove('perm:' + memberId);
  },

  /** Bangun konteks pengguna dari token sesi. */
  context: function (token, requestId) {
    if (!token || typeof token !== 'string' || token.length < 20) {
      throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid. Silakan masuk kembali.');
    }
    var tokenHash = Util.sha256Hex(token);
    var sessKey = 'sess:' + tokenHash;
    var cached = Auth.cache().get(sessKey);
    var sess = cached ? JSON.parse(cached) : null;
    if (!sess) {
      var row = Db.first('Sessions', function (s) { return s.token_hash === tokenHash; });
      if (!row || row.revoked_at || Util.isPast(row.expires_at)) {
        throw new AppError('UNAUTHENTICATED', 'Sesi berakhir. Silakan masuk kembali.');
      }
      sess = { id: row.id, user_id: row.user_id, expires_at: row.expires_at };
      Auth.cache().put(sessKey, JSON.stringify(sess), LIMITS.SESSION_CACHE_SEC);
    }
    if (Util.isPast(sess.expires_at)) throw new AppError('UNAUTHENTICATED', 'Sesi berakhir. Silakan masuk kembali.');
    var user = Db.byId('Users', sess.user_id);
    if (!user || user.status !== 'aktif') {
      Auth.cache().remove(sessKey);
      throw new AppError('UNAUTHENTICATED', 'Akun tidak aktif. Hubungi Admin.');
    }
    var member = Db.byId('Members', user.member_id);
    var resolved = Auth.permsFor(user.member_id);
    return {
      user: user, member: member, perms: resolved.perms, roles: resolved.roles,
      sessionId: sess.id, tokenHash: tokenHash, requestId: requestId || ''
    };
  },

  createSession: function (user, deviceLabel) {
    var token = Util.randomToken();
    var now = new Date();
    Db.append('Sessions', {
      user_id: user.id,
      token_hash: Util.sha256Hex(token),
      device_label: Util.cleanText(deviceLabel, 120),
      created_at: now.toISOString(),
      last_seen_at: now.toISOString(),
      expires_at: Util.addMinutes(now, LIMITS.SESSION_DAYS * 24 * 60).toISOString(),
      revoked_at: ''
    });
    return token;
  },

  /** Cabut sesi pengguna. exceptSessionId = sesi yang tetap dipertahankan. */
  revokeSessions: function (userId, exceptSessionId) {
    var now = Util.nowIso();
    var count = 0;
    Db.where('Sessions', function (s) { return s.user_id === userId && !s.revoked_at && s.id !== exceptSessionId; })
      .forEach(function (s) {
        Db.update('Sessions', s.id, { revoked_at: now });
        Auth.cache().remove('sess:' + s.token_hash);
        count++;
      });
    return count;
  },

  findUserByPhone: function (phone) {
    return Db.first('Users', function (u) { return u.phone_e164 === phone; });
  },

  // ------------------------------------------------------------------ aksi

  login: function (data) {
    var phone = Util.normalizePhone(data.phone);
    var password = String(data.password || '');
    if (!password) throw new AppError('BAD_REQUEST', 'Kata sandi wajib diisi.');
    var user = Auth.findUserByPhone(phone);
    if (!user) {
      // Tetap hitung hash agar waktu respons mirip dengan nomor terdaftar.
      Crypto.hashPassword(password, 'AAAAAAAAAAAAAAAAAAAAAA==', Crypto.iterations());
      throw new AppError('UNAUTHENTICATED', GENERIC_LOGIN_ERROR);
    }
    if (user.locked_until && !Util.isPast(user.locked_until)) {
      throw new AppError('RATE_LIMITED', 'Terlalu banyak percobaan salah. Akun terkunci sementara, coba lagi dalam ' + LIMITS.LOCK_MINUTES + ' menit.');
    }
    var ok = Crypto.verifyPassword(password, user);
    if (!ok) {
      var fails = (user.failed_count || 0) + 1;
      var patch = { failed_count: fails };
      if (fails >= LIMITS.LOGIN_MAX_FAIL) {
        patch.failed_count = 0;
        patch.locked_until = Util.addMinutes(new Date(), LIMITS.LOCK_MINUTES).toISOString();
      }
      Db.update('Users', user.id, patch);
      Audit.log({ user: user }, 'login_gagal', 'Users', user.id, 'Percobaan ke-' + fails + (patch.locked_until ? ', akun dikunci sementara' : ''));
      throw new AppError('UNAUTHENTICATED', GENERIC_LOGIN_ERROR);
    }
    if (user.status !== 'aktif') {
      throw new AppError('FORBIDDEN', 'Akun dinonaktifkan. Hubungi Admin.');
    }
    if (user.must_change_pw && user.temp_pw_expires_at && Util.isPast(user.temp_pw_expires_at)) {
      throw new AppError('FORBIDDEN', 'Kata sandi awal sudah kedaluwarsa. Minta Admin membuat kata sandi awal baru.');
    }
    var patchOk = { failed_count: 0, locked_until: '', last_login_at: Util.nowIso() };
    // Samakan iterasi hash dengan pengaturan (naik atau turun). Turun = login berikutnya jauh lebih cepat.
    if (!user.must_change_pw && (user.iterations || 0) !== Crypto.iterations()) {
      var h = Crypto.hashPassword(password);
      patchOk.password_hash = h.hash; patchOk.salt = h.salt; patchOk.iterations = h.iterations;
    }
    user = Db.update('Users', user.id, patchOk);
    var label = Util.cleanText(data.deviceLabel || data.device, 80);
    var token = Auth.createSession(user, label);
    var member = Db.byId('Members', user.member_id);
    var resolved = Perm.resolve(user.member_id);
    Audit.log({ user: user, member: member }, 'login', 'Users', user.id, 'Masuk dari ' + label);
    return { token: token, user: Auth.publicUser(user, member, resolved) };
  },

  me: function (ctx) {
    return Auth.publicUser(ctx.user, ctx.member, { roles: ctx.roles, perms: ctx.perms });
  },

  logout: function (ctx) {
    Db.update('Sessions', ctx.sessionId, { revoked_at: Util.nowIso() });
    Auth.cache().remove('sess:' + ctx.tokenHash);
    return { loggedOut: true };
  },

  logoutAll: function (ctx) {
    var n = Auth.revokeSessions(ctx.user.id, null);
    Audit.log(ctx, 'keluar_semua_perangkat', 'Sessions', ctx.user.id, n + ' sesi dicabut');
    return { revoked: n };
  },

  changePassword: function (ctx, data) {
    var oldPw = String(data.oldPassword || '');
    if (!Crypto.verifyPassword(oldPw, ctx.user)) throw new AppError('BAD_REQUEST', 'Kata sandi lama salah.');
    var newPw = Crypto.validateNewPassword(data.newPassword, ctx.user.phone_e164);
    if (newPw === oldPw) throw new AppError('BAD_REQUEST', 'Kata sandi baru harus berbeda dari yang lama.');
    var h = Crypto.hashPassword(newPw);
    Db.update('Users', ctx.user.id, {
      password_hash: h.hash, salt: h.salt, iterations: h.iterations,
      must_change_pw: false, temp_pw_expires_at: '', password_changed_at: Util.nowIso()
    }, ctx.user.id);
    var revoked = Auth.revokeSessions(ctx.user.id, ctx.sessionId);
    Audit.log(ctx, 'ganti_kata_sandi', 'Users', ctx.user.id, revoked + ' sesi lain dicabut');
    return { changed: true, otherSessionsRevoked: revoked };
  },

  listSessions: function (ctx) {
    return Db.where('Sessions', function (s) { return s.user_id === ctx.user.id && !s.revoked_at && !Util.isPast(s.expires_at); })
      .map(function (s) {
        return { id: s.id, device_label: s.device_label, created_at: s.created_at, current: s.id === ctx.sessionId };
      });
  },

  // ---------------------------------------------------------- lupa sandi

  requestOtp: function (data) {
    var phone = Util.normalizePhone(data.phone);
    var result = { message: OTP_GENERIC_MESSAGE };

    // Batas permintaan berlaku untuk semua nomor (terdaftar atau tidak),
    // agar pesan batas tidak membocorkan nomor mana yang terdaftar.
    var cache = Auth.cache();
    if (cache.get('otpwait:' + phone)) {
      throw new AppError('RATE_LIMITED', 'Tunggu ' + LIMITS.OTP_RESEND_SEC + ' detik sebelum meminta kode baru.');
    }
    var hourCount = parseInt(cache.get('otphour:' + phone) || '0', 10);
    if (hourCount >= LIMITS.OTP_MAX_PER_HOUR) {
      throw new AppError('RATE_LIMITED', 'Batas permintaan kode tercapai. Coba lagi dalam 1 jam atau hubungi Admin.');
    }
    cache.put('otpwait:' + phone, '1', LIMITS.OTP_RESEND_SEC);
    cache.put('otphour:' + phone, String(hourCount + 1), 3600);

    var user = Auth.findUserByPhone(phone);
    if (!user || user.status !== 'aktif') return result;

    var recent = Db.where('OtpRequests', function (r) {
      return r.phone_e164 === phone && r.purpose === 'reset' && !r.used_at;
    });
    // Nonaktifkan OTP lama yang belum dipakai.
    recent.forEach(function (r) { if (!r.used_at) Db.update('OtpRequests', r.id, { used_at: 'diganti' }); });

    var otp = Util.randomOtp();
    var id = Util.uuid();
    var req = Db.insert('OtpRequests', {
      id: id, phone_e164: phone, user_id: user.id, purpose: 'reset',
      otp_hash: Crypto.hmacHex(id + ':' + otp),
      expires_at: Util.addMinutes(new Date(), LIMITS.OTP_TTL_MIN).toISOString(),
      attempts: 0, used_at: '', send_status: 'mengirim'
    });
    var text = 'Kode OTP ' + APP.NAME + ': ' + otp + '\n' +
      'Berlaku ' + LIMITS.OTP_TTL_MIN + ' menit. Jangan berikan kode ini kepada siapa pun, termasuk panitia.';
    var send = Mpwa.send(phone, text, 'otp_reset', { secret: true, userId: user.id });
    Db.update('OtpRequests', req.id, {
      send_status: send.ok ? 'terkirim' : 'gagal',
      provider_response: Util.cleanText(send.summary, 300)
    });
    Audit.log({ user: user }, send.ok ? 'otp_dikirim' : 'otp_gagal_kirim', 'OtpRequests', req.id, send.summary);
    return result;
  },

  verifyOtp: function (data) {
    var phone = Util.normalizePhone(data.phone);
    var code = String(data.code || '').replace(/\D/g, '');
    if (code.length !== 6) throw new AppError('BAD_REQUEST', 'Kode OTP terdiri dari 6 angka.');
    var candidates = Db.where('OtpRequests', function (r) {
      return r.phone_e164 === phone && r.purpose === 'reset' && !r.used_at;
    }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });
    var req = candidates[0];
    var invalid = new AppError('BAD_REQUEST', 'Kode OTP salah atau sudah kedaluwarsa.');
    if (!req || Util.isPast(req.expires_at)) throw invalid;
    if ((req.attempts || 0) >= LIMITS.OTP_MAX_ATTEMPTS) {
      throw new AppError('RATE_LIMITED', 'Terlalu banyak percobaan. Minta kode OTP baru.');
    }
    if (!Util.safeEqual(Crypto.hmacHex(req.id + ':' + code), req.otp_hash)) {
      var attempts = (req.attempts || 0) + 1;
      Db.update('OtpRequests', req.id, { attempts: attempts, used_at: attempts >= LIMITS.OTP_MAX_ATTEMPTS ? 'terlalu_banyak_percobaan' : '' });
      throw invalid;
    }
    var ticket = Util.randomToken();
    Db.update('OtpRequests', req.id, {
      used_at: Util.nowIso(),
      ticket_hash: Util.sha256Hex(ticket),
      ticket_expires_at: Util.addMinutes(new Date(), LIMITS.RESET_TICKET_MIN).toISOString()
    });
    return { ticket: ticket, expiresInMinutes: LIMITS.RESET_TICKET_MIN };
  },

  resetPassword: function (data) {
    var ticket = String(data.ticket || '');
    if (ticket.length < 20) throw new AppError('BAD_REQUEST', 'Tiket reset tidak valid.');
    var th = Util.sha256Hex(ticket);
    var req = Db.first('OtpRequests', function (r) { return r.ticket_hash === th; });
    if (!req || req.ticket_used_at || Util.isPast(req.ticket_expires_at)) {
      throw new AppError('BAD_REQUEST', 'Tiket reset sudah kedaluwarsa. Ulangi dari awal.');
    }
    var user = Db.byId('Users', req.user_id);
    if (!user || user.status !== 'aktif') throw new AppError('FORBIDDEN', 'Akun tidak aktif. Hubungi Admin.');
    var newPw = Crypto.validateNewPassword(data.newPassword, user.phone_e164);
    var h = Crypto.hashPassword(newPw);
    Db.update('Users', user.id, {
      password_hash: h.hash, salt: h.salt, iterations: h.iterations, must_change_pw: false,
      temp_pw_expires_at: '', failed_count: 0, locked_until: '', password_changed_at: Util.nowIso()
    });
    Db.update('OtpRequests', req.id, { ticket_used_at: Util.nowIso() });
    var revoked = Auth.revokeSessions(user.id, null);
    Audit.log({ user: user }, 'reset_sandi_otp', 'Users', user.id, revoked + ' sesi dicabut');
    return { reset: true };
  }
};
