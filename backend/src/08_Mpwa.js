/**
 * 08_Mpwa.js — Integrasi WhatsApp Gateway MPWA.
 *
 * STATUS: BELUM TERHUBUNG sampai Script Properties diisi dan uji kirim berhasil.
 *
 * Endpoint dan nama parameter TIDAK ditanam di kode, karena dokumentasi API MPWA
 * berada di dalam dashboard (perlu login). Isi dari menu "API Docs" di dashboard MPWA:
 *   MPWA_BASE_URL     contoh: https://mpwa.troyarya.my.id
 *   MPWA_SEND_PATH    path endpoint kirim pesan teks, persis seperti di API Docs
 *   MPWA_API_KEY      API key dari dashboard (rahasia)
 *   MPWA_SENDER       nomor pengirim yang terhubung, format 62xxxx
 *   MPWA_BODY_FORMAT  json (bawaan) atau form, sesuai API Docs
 *   MPWA_PARAM_MAP    opsional, JSON nama parameter bila berbeda dari bawaan:
 *                     {"api_key":"api_key","sender":"sender","number":"number","message":"message"}
 *
 * Pesan hanya dianggap TERKIRIM bila HTTP 2xx DAN respons JSON menyatakan sukses
 * (status true/"success" atau success true). Selain itu dianggap GAGAL.
 */

var Mpwa = {
  config: function () {
    var base = (Util.getProp(PROP.MPWA_BASE_URL, '') || '').replace(/\/+$/, '');
    var path = Util.getProp(PROP.MPWA_SEND_PATH, '') || '';
    var mapRaw = Util.getProp(PROP.MPWA_PARAM_MAP, '');
    var map = { api_key: 'api_key', sender: 'sender', number: 'number', message: 'message' };
    if (mapRaw) {
      try {
        var custom = JSON.parse(mapRaw);
        Object.keys(custom).forEach(function (k) { map[k] = custom[k]; });
      } catch (e) { /* abaikan, pakai bawaan */ }
    }
    return {
      baseUrl: base,
      path: path ? (path.charAt(0) === '/' ? path : '/' + path) : '',
      apiKey: Util.getProp(PROP.MPWA_API_KEY, ''),
      sender: Util.getProp(PROP.MPWA_SENDER, ''),
      format: (Util.getProp(PROP.MPWA_BODY_FORMAT, 'json') || 'json').toLowerCase(),
      map: map
    };
  },

  /** Status konfigurasi tanpa membuka nilai rahasia. */
  status: function () {
    var c = Mpwa.config();
    var missing = [];
    if (!c.baseUrl) missing.push('MPWA_BASE_URL');
    if (!c.path) missing.push('MPWA_SEND_PATH');
    if (!c.apiKey) missing.push('MPWA_API_KEY');
    if (!c.sender) missing.push('MPWA_SENDER');
    return {
      configured: missing.length === 0,
      missing: missing,
      baseUrl: c.baseUrl,
      path: c.path,
      sender: c.sender ? Util.maskPhone(c.sender) : '',
      format: c.format
    };
  },

  /** Tafsirkan respons penyedia. */
  isSuccess: function (httpCode, body) {
    if (httpCode < 200 || httpCode >= 300 || !body) return false;
    var s = body.status;
    return s === true || s === 'true' || s === 'success' || body.success === true;
  },

  /**
   * Kirim pesan teks.
   * @param {string} phone 62xxxx
   * @param {string} text
   * @param {string} purpose contoh: otp_reset, uji_mpwa
   * @param {{secret?:boolean,userId?:string}} opts secret=true -> isi pesan tidak dicatat
   * @return {{ok:boolean, httpCode:number, summary:string, providerMessage:string}}
   */
  send: function (phone, text, purpose, opts) {
    opts = opts || {};
    var st = Mpwa.status();
    var log = Db.insert('MessageQueue', {
      user_id: opts.userId || '',
      phone_e164: phone,
      kanal: 'whatsapp',
      tujuan: purpose,
      isi_ringkas: opts.secret ? '[isi disembunyikan]' : Util.cleanText(text, 120),
      status: 'mengirim',
      percobaan: 1,
      created_at: Util.nowIso()
    });
    if (!st.configured) {
      var summaryNc = 'BELUM TERHUBUNG: isi ' + st.missing.join(', ') + ' di Script Properties.';
      Db.update('MessageQueue', log.id, { status: 'gagal', respons_provider: summaryNc });
      return { ok: false, httpCode: 0, summary: summaryNc, providerMessage: '' };
    }
    var c = Mpwa.config();
    var payload = {};
    payload[c.map.api_key] = c.apiKey;
    payload[c.map.sender] = c.sender;
    payload[c.map.number] = phone;
    payload[c.map.message] = text;
    var options = { method: 'post', muteHttpExceptions: true, followRedirects: true };
    if (c.format === 'form') {
      options.payload = payload;
    } else {
      options.contentType = 'application/json';
      options.payload = JSON.stringify(payload);
    }
    var httpCode = 0, raw = '', body = null, errMsg = '';
    try {
      var res = UrlFetchApp.fetch(c.baseUrl + c.path, options);
      httpCode = res.getResponseCode();
      raw = res.getContentText() || '';
      try { body = JSON.parse(raw); } catch (e) { body = null; }
    } catch (e) {
      errMsg = e.message;
    }
    var ok = Mpwa.isSuccess(httpCode, body);
    var providerMessage = body ? String(body.msg || body.message || body.status || '') : '';
    var summary = ok
      ? 'Terkirim (HTTP ' + httpCode + ')' + (providerMessage ? ': ' + providerMessage : '')
      : 'Gagal' + (httpCode ? ' (HTTP ' + httpCode + ')' : '') + ': ' + (errMsg || providerMessage || Util.cleanText(raw, 150) || 'respons tidak dikenali');
    // Pastikan API key tidak ikut tercatat.
    var safeRaw = Util.cleanText(raw, 300).split(c.apiKey).join('***');
    Db.update('MessageQueue', log.id, {
      status: ok ? 'terkirim' : 'gagal',
      http_code: httpCode,
      respons_provider: safeRaw || errMsg,
      terkirim_at: ok ? Util.nowIso() : ''
    });
    return { ok: ok, httpCode: httpCode, summary: summary.split(c.apiKey).join('***'), providerMessage: providerMessage };
  }
};
