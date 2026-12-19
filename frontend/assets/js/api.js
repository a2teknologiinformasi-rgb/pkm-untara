/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * api.js — Komunikasi dengan backend Apps Script.
 * POST body teks JSON (Content-Type text/plain) agar tidak memicu preflight CORS.
 */
import { CONFIG } from './config.js';

const KEY_TOKEN = 'pkm.token';
const KEY_DEVICE = 'pkm.device';
const KEY_API = 'pkm.apiUrl';

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* mode privat */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* abaikan */ } }
};

export function uuid() {
  if (globalThis.crypto && crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function apiUrl() { return store.get(KEY_API) || CONFIG.API_URL || ''; }
export function setApiUrl(url) { if (url) store.set(KEY_API, url.trim()); else store.del(KEY_API); }
export function getToken() { return store.get(KEY_TOKEN); }
export function setToken(t) { store.set(KEY_TOKEN, t); }
export function clearToken() { store.del(KEY_TOKEN); purgeCache(); }

export function deviceId() {
  let id = store.get(KEY_DEVICE);
  if (!id) { id = uuid(); store.set(KEY_DEVICE, id); }
  return id;
}

export function deviceLabel() {
  const ua = navigator.userAgent;
  const dev = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Perangkat';
  const br = /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : /Firefox/.test(ua) ? 'Firefox' : 'Browser';
  return `${dev} · ${br}`;
}

export class ApiError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

/**
 * Panggil aksi backend.
 * @return {Promise<{data:any, meta:object, clientMs:number}>}
 */
export async function apiRaw(action, data = {}, opts = {}) {
  const url = opts.url || apiUrl();
  if (!url) throw new ApiError('NO_API', 'Alamat server (URL API) belum diatur.');
  const payload = {
    action,
    data,
    token: opts.token === undefined ? getToken() : opts.token,
    device: deviceId(),
    requestId: opts.requestId || uuid()
  };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs || CONFIG.REQUEST_TIMEOUT_MS);
  const t0 = performance.now();
  let res;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow',
      signal: ctrl.signal
    });
  } catch (e) {
    throw new ApiError('NETWORK', e.name === 'AbortError'
      ? 'Server tidak menjawab dalam 30 detik. Coba lagi.'
      : 'Tidak dapat terhubung ke server. Periksa koneksi internet.');
  } finally {
    clearTimeout(timer);
  }
  let json;
  try { json = await res.json(); } catch {
    throw new ApiError('BAD_RESPONSE', `Respons server tidak dikenali (HTTP ${res.status}). Pastikan URL API benar.`);
  }
  const clientMs = Math.round(performance.now() - t0);
  if (!json.ok) {
    const code = json.error ? json.error.code : 'INTERNAL';
    const message = json.error ? json.error.message : 'Terjadi kesalahan.';
    if (code === 'UNAUTHENTICATED' && payload.token && opts.token === undefined) {
      clearToken();
      window.dispatchEvent(new CustomEvent('pkm:logout', { detail: message }));
    }
    if (code === 'MUST_CHANGE_PASSWORD') window.dispatchEvent(new CustomEvent('pkm:mustchange'));
    throw new ApiError(code, message);
  }
  return { data: json.data, meta: json.meta || {}, clientMs, replayed: !!json.replayed };
}

export async function api(action, data = {}, opts = {}) {
  const out = (await apiRaw(action, data, opts)).data;
  if (READ_CACHEABLE.has(action) && opts.token === undefined) cacheWrite(cacheKey(action, data), out);
  return out;
}


// ====================================================================== cache "tampil dulu, segarkan kemudian"
/**
 * Halaman yang pernah dibuka langsung tampil dari cache di perangkat (0 detik), sementara data terbaru
 * diambil di latar dan menggantikan tampilan bila berbeda. Hak akses tetap diputuskan server pada setiap
 * permintaan; cache hanya mempercepat tampilan dan dihapus saat keluar akun.
 */
const C_PREFIX = 'pkm.c2.';
const C_MAX_AGE = 12 * 3600 * 1000; // data cache lebih tua dari 12 jam tidak ditampilkan
const C_MAX_CHARS = 250000;
const memCache = new Map();
const inflight = new Map();
const READ_CACHEABLE = new Set(['crud.meta', 'crud.list', 'refs', 'dashboard.summary', 'game.list', 'participants.stats', 'participants.list', 'consumption.overview', 'finance.summary', 'finance.history', 'finance.myDues', 'duty.list', 'reports.list', 'divisions.list', 'users.list']);

function cacheKey(action, data) {
  let t = '';
  try { t = (getToken() || '').slice(-8); } catch { /* abaikan */ }
  return `${action}|${JSON.stringify(data || {})}|${t}`;
}
function cacheRead(key) {
  const m = memCache.get(key);
  if (m) return m;
  try {
    const raw = localStorage.getItem(C_PREFIX + key);
    if (!raw) return null;
    const e = JSON.parse(raw);
    if (!e || Date.now() - e.at > C_MAX_AGE) return null;
    memCache.set(key, e);
    return e;
  } catch { return null; }
}
function cacheWrite(key, data) {
  const e = { at: Date.now(), data };
  memCache.set(key, e);
  try {
    const raw = JSON.stringify(e);
    if (raw.length <= C_MAX_CHARS) localStorage.setItem(C_PREFIX + key, raw);
  } catch { /* penyimpanan penuh/mode privat: cukup cache memori */ }
}
export function purgeCache() {
  memCache.clear();
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(C_PREFIX)).forEach((k) => localStorage.removeItem(k));
  } catch { /* abaikan */ }
}

/**
 * Ambil data baca. Bila ada cache: dikembalikan SEGERA, lalu data terbaru diambil di latar dan onUpdate(data)
 * dipanggil hanya bila isinya berbeda. Tanpa cache: menunggu server (permintaan sama yang sedang berjalan digabung).
 * opts.fresh = true -> abaikan cache (tunggu server). opts.ttl (ms) -> bila cache lebih muda, tidak perlu segarkan.
 */
export async function apiSWR(action, data = {}, opts = {}) {
  const key = cacheKey(action, data);
  const hit = opts.fresh ? null : cacheRead(key);
  const fetchFresh = () => {
    if (inflight.has(key)) return inflight.get(key);
    const p = api(action, data, opts.callOpts || {}).finally(() => inflight.delete(key));
    inflight.set(key, p);
    return p;
  };
  if (hit) {
    if (!opts.ttl || Date.now() - hit.at > opts.ttl) {
      fetchFresh().then((fresh) => {
        if (JSON.stringify(fresh) !== JSON.stringify(hit.data) && opts.onUpdate) opts.onUpdate(fresh);
      }).catch(() => { /* tampilan dari cache tetap dipakai */ });
    }
    return hit.data;
  }
  return fetchFresh();
}

/** Hangatkan cache beberapa pembacaan di latar (dipanggil saat waktu senggang, tanpa mengganggu layar). */
export function prefetch(calls) {
  const run = () => calls.forEach(([action, data]) => { apiSWR(action, data || {}, { ttl: 60000 }).catch(() => {}); });
  if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 4000 }); else setTimeout(run, 1500);
}
