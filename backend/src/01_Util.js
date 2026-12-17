/**
 * 01_Util.js — Fungsi bantu umum.
 */

/**
 * Kesalahan yang aman ditampilkan ke pengguna.
 * @param {string} code  BAD_REQUEST | UNAUTHENTICATED | FORBIDDEN | NOT_FOUND | CONFLICT |
 *                       RATE_LIMITED | NOT_CONFIGURED | MUST_CHANGE_PASSWORD | INTERNAL
 * @param {string} message pesan berbahasa Indonesia untuk pengguna
 */
function AppError(code, message) {
  this.name = 'AppError';
  this.code = code;
  this.message = message;
}
AppError.prototype = Object.create(Error.prototype);
AppError.prototype.constructor = AppError;

var Util = {
  uuid: function () {
    return Utilities.getUuid();
  },

  nowIso: function () {
    return new Date().toISOString();
  },

  addMinutes: function (date, minutes) {
    return new Date(date.getTime() + minutes * 60000);
  },

  /** Bandingkan ISO string waktu dengan sekarang. true jika sudah lewat. */
  isPast: function (iso) {
    if (!iso) return false;
    return new Date(iso).getTime() <= Date.now();
  },

  /**
   * Normalisasi nomor telepon Indonesia ke format 62xxxxxxxxx.
   * Menerima 08xx, 8xx, 628xx, +628xx, dengan spasi/tanda hubung.
   */
  normalizePhone: function (input) {
    var digits = String(input == null ? '' : input).replace(/\D/g, '');
    if (digits.indexOf('0') === 0) digits = '62' + digits.substring(1);
    else if (digits.indexOf('8') === 0) digits = '62' + digits;
    if (!/^62\d{8,13}$/.test(digits)) {
      throw new AppError('BAD_REQUEST', 'Nomor telepon tidak valid. Contoh: 081234567890.');
    }
    return digits;
  },

  /** Cegah formula injection saat nilai teks ditulis ke Sheets atau diekspor. */
  sanitizeCell: function (value) {
    if (typeof value !== 'string') return value;
    if (/^[=+\-@\t\r]/.test(value)) return "'" + value;
    return value;
  },

  /** Bersihkan teks input: potong spasi, batasi panjang. */
  cleanText: function (value, maxLen) {
    if (value == null) return '';
    var s = String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
    var limit = maxLen || 500;
    if (s.length > limit) s = s.substring(0, limit);
    return s;
  },

  requireText: function (value, label, maxLen) {
    var s = Util.cleanText(value, maxLen);
    if (!s) throw new AppError('BAD_REQUEST', label + ' wajib diisi.');
    return s;
  },

  /** Byte acak dari UUID v4 (SecureRandom di sisi Google) yang di-hash SHA-256. */
  randomBytes: function () {
    var seed = Utilities.getUuid() + Utilities.getUuid() + Date.now();
    return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, seed, Utilities.Charset.UTF_8);
  },

  /** Token acak 256-bit, aman untuk URL. */
  randomToken: function () {
    return Utilities.base64EncodeWebSafe(Util.randomBytes()).replace(/=+$/, '');
  },

  /** Ambil karakter acak dari alphabet tanpa bias (rejection sampling). */
  randomFromAlphabet: function (alphabet, length) {
    var out = '';
    var n = alphabet.length;
    var limit = 256 - (256 % n);
    while (out.length < length) {
      var bytes = Util.randomBytes();
      for (var i = 0; i < bytes.length && out.length < length; i++) {
        var b = bytes[i] & 0xff;
        if (b < limit) out += alphabet.charAt(b % n);
      }
    }
    return out;
  },

  /** Kata sandi awal 10 karakter tanpa huruf yang mirip (0/O, 1/l/I). */
  randomPassword: function () {
    return Util.randomFromAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', 10);
  },

  randomOtp: function () {
    return Util.randomFromAlphabet('0123456789', 6);
  },

  bytesToHex: function (bytes) {
    var hex = '';
    for (var i = 0; i < bytes.length; i++) {
      var b = bytes[i] & 0xff;
      hex += (b < 16 ? '0' : '') + b.toString(16);
    }
    return hex;
  },

  sha256Hex: function (text) {
    return Util.bytesToHex(
      Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(text), Utilities.Charset.UTF_8)
    );
  },

  /** Perbandingan string dengan waktu konstan. */
  safeEqual: function (a, b) {
    a = String(a || '');
    b = String(b || '');
    if (a.length !== b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  },

  /** Tanggal hari ini di WIB, format YYYY-MM-DD. */
  todayWib: function () {
    return new Date(Date.now() + 7 * 3600000).toISOString().substring(0, 10);
  },

  /** Tambah/kurangi hari pada tanggal YYYY-MM-DD (tanpa pengaruh zona waktu). */
  ymdAddDays: function (ymd, days) {
    var p = String(ymd).split('-');
    var d = new Date(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10) + days));
    return d.toISOString().substring(0, 10);
  },

  /** Selisih hari (b - a) untuk dua tanggal YYYY-MM-DD. */
  ymdDiff: function (a, b) {
    var pa = String(a).split('-'), pb = String(b).split('-');
    return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
  },

  /** Jam sekarang di WIB, format HH:MM. */
  nowHmWib: function () {
    return new Date(Date.now() + 7 * 3600000).toISOString().substring(11, 16);
  },

  pad: function (num, size) {
    var s = String(num);
    while (s.length < size) s = '0' + s;
    return s;
  },

  /** Hilangkan field rahasia sebelum dikirim ke frontend. */
  omit: function (obj, keys) {
    var out = {};
    Object.keys(obj).forEach(function (k) {
      if (keys.indexOf(k) === -1) out[k] = obj[k];
    });
    return out;
  },

  /** Tampilkan nomor telepon tersamar: 6281****7890. */
  maskPhone: function (phone) {
    var p = String(phone || '');
    if (p.length < 8) return p;
    return p.substring(0, 4) + '****' + p.substring(p.length - 4);
  },

  props: function () {
    return PropertiesService.getScriptProperties();
  },

  getProp: function (key, fallback) {
    var v = Util.props().getProperty(key);
    return v == null || v === '' ? (fallback === undefined ? null : fallback) : v;
  }
};
