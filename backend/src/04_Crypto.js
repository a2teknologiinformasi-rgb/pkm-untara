/**
 * 04_Crypto.js — Hash kata sandi.
 *
 * Skema: PBKDF2-HMAC-SHA256( HMAC-SHA256(password, PEPPER), salt, iterasi, 32 byte ).
 *  - Salt unik 16 byte per akun.
 *  - PEPPER rahasia di Script Properties: bocornya spreadsheet saja tidak cukup untuk menebak sandi.
 *  - Apps Script tidak menyediakan bcrypt/Argon2, jadi PBKDF2 dibangun dari HMAC bawaan.
 *  - Jumlah iterasi disimpan per akun, sehingga bisa dinaikkan kemudian (rehash saat login).
 */

var Crypto = {
  pepper: function () {
    var p = Util.getProp(PROP.PEPPER);
    if (!p) throw new AppError('NOT_CONFIGURED', 'PEPPER belum dibuat. Jalankan setup().');
    return p;
  },

  iterations: function () {
    var v = parseInt(Util.getProp(PROP.PBKDF2_ITER, String(DEFAULT_PBKDF2_ITER)), 10);
    return isNaN(v) || v < 1000 ? DEFAULT_PBKDF2_ITER : v;
  },

  newSalt: function () {
    var bytes = Util.randomBytes().slice(0, 16);
    return Utilities.base64Encode(bytes);
  },

  /** HMAC-SHA256 dengan input byte[] (bertanda, seperti Apps Script). */
  hmacBytes: function (valueBytes, keyBytes) {
    return Utilities.computeHmacSha256Signature(valueBytes, keyBytes);
  },

  /**
   * PBKDF2-HMAC-SHA256, satu blok (32 byte).
   * @param {number[]} passwordBytes
   * @param {number[]} saltBytes
   * @param {number} iterations
   * @return {number[]} 32 byte
   */
  pbkdf2: function (passwordBytes, saltBytes, iterations) {
    var block = saltBytes.concat([0, 0, 0, 1]); // INT(1) big-endian
    var u = Crypto.hmacBytes(block, passwordBytes);
    var result = u.slice();
    for (var i = 1; i < iterations; i++) {
      u = Crypto.hmacBytes(u, passwordBytes);
      for (var j = 0; j < result.length; j++) result[j] = result[j] ^ u[j];
    }
    return result;
  },

  /** @return {{hash:string, salt:string, iterations:number}} */
  hashPassword: function (password, saltB64, iterations) {
    var salt = saltB64 || Crypto.newSalt();
    var iter = iterations || Crypto.iterations();
    var peppered = Utilities.computeHmacSha256Signature(String(password), Crypto.pepper(), Utilities.Charset.UTF_8);
    var saltBytes = Utilities.base64Decode(salt);
    var dk = Crypto.pbkdf2(peppered, saltBytes, iter);
    return { hash: Utilities.base64Encode(dk), salt: salt, iterations: iter };
  },

  verifyPassword: function (password, user) {
    if (!user || !user.password_hash || !user.salt) return false;
    var h = Crypto.hashPassword(password, user.salt, user.iterations || DEFAULT_PBKDF2_ITER);
    return Util.safeEqual(h.hash, user.password_hash);
  },

  /** Hash untuk OTP/tiket/token (bukan kata sandi): HMAC dengan pepper. */
  hmacHex: function (text) {
    return Util.bytesToHex(
      Utilities.computeHmacSha256Signature(String(text), Crypto.pepper(), Utilities.Charset.UTF_8)
    );
  },

  /** Validasi aturan kata sandi baru. */
  validateNewPassword: function (pw, phone) {
    var s = String(pw || '');
    if (s.length < LIMITS.PW_MIN_LEN) throw new AppError('BAD_REQUEST', 'Kata sandi minimal ' + LIMITS.PW_MIN_LEN + ' karakter.');
    if (s.length > 128) throw new AppError('BAD_REQUEST', 'Kata sandi terlalu panjang.');
    if (/^(.)\1+$/.test(s)) throw new AppError('BAD_REQUEST', 'Kata sandi tidak boleh satu karakter berulang.');
    var digits = s.replace(/\D/g, '');
    if (phone && digits.length >= 8 && (phone.indexOf(digits) !== -1 || ('0' + phone.substring(2)).indexOf(digits) !== -1)) {
      throw new AppError('BAD_REQUEST', 'Kata sandi tidak boleh memakai nomor telepon.');
    }
    var weak = ['12345678', 'password', 'katasandi', 'qwertyui', 'pkm3a2pkm', 'pkmuntara', 'admin123'];
    if (weak.indexOf(s.toLowerCase()) !== -1) throw new AppError('BAD_REQUEST', 'Kata sandi terlalu mudah ditebak.');
    return s;
  }
};
