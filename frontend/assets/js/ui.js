/**
 * ui.js — Komponen antarmuka kecil yang dipakai ulang.
 * Semua data dari server WAJIB lewat esc() sebelum masuk ke innerHTML.
 */

export function esc(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const fmtDT = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmtD = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

export function dateTime(iso) {
  if (!iso) return '–';
  const d = new Date(iso);
  return isNaN(d) ? '–' : fmtDT.format(d) + ' WIB';
}

/** Tanggal acara 'YYYY-MM-DD' -> 'Sabtu, 14 Februari 2027'. */
export function longDate(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return '';
  const d = new Date(ymd + 'T00:00:00+07:00');
  return fmtD.format(d);
}

export function phoneDisplay(p) {
  const s = String(p || '');
  return s.startsWith('62') ? '0' + s.slice(2) : s;
}

let toastHost = null;
export function toast(message, type = '') {
  if (!toastHost) {
    toastHost = document.createElement('div');
    toastHost.className = 'toast-host';
    toastHost.setAttribute('role', 'status');
    toastHost.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastHost);
  }
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = message;
  el.addEventListener('click', () => el.remove()); // ketuk untuk menutup
  toastHost.appendChild(el);
  // Maksimal 2 pesan sekaligus agar tidak menutupi formulir di layar HP.
  const all = toastHost.querySelectorAll('.toast');
  for (let i = 0; i < all.length - 2; i++) all[i].remove();
  setTimeout(() => el.remove(), type === 'err' ? 5000 : 2500);
}

/** Tandai tombol sedang memproses; kembalikan fungsi untuk memulihkan. */
export function busy(button, label = 'Memproses…') {
  if (!button) return () => {};
  const old = button.textContent;
  button.disabled = true;
  button.textContent = label;
  return () => { button.disabled = false; button.textContent = old; };
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  }
}

/**
 * Tampilkan dialog modal. html = isi (sudah di-escape). Kembalikan elemen dialog.
 * Tombol dengan data-close menutup dialog.
 */
export function openDialog(html, { onClose } = {}) {
  const d = document.createElement('dialog');
  d.innerHTML = html;
  document.body.appendChild(d);
  d.addEventListener('close', () => { d.remove(); if (onClose) onClose(); });
  d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) d.close(); });
  d.showModal();
  return d;
}

export function confirmDialog(title, message, okLabel = 'Ya, lanjutkan', danger = false) {
  return new Promise((resolve) => {
    let answered = false;
    const d = openDialog(`
      <h2>${esc(title)}</h2>
      <p>${esc(message)}</p>
      <div class="dialog-actions">
        <button class="btn secondary" data-close>Batal</button>
        <button class="btn ${danger ? 'danger' : ''}" data-ok>${esc(okLabel)}</button>
      </div>`, { onClose: () => { if (!answered) resolve(false); } });
    d.querySelector('[data-ok]').addEventListener('click', () => { answered = true; resolve(true); d.close(); });
  });
}

export function errorText(err) {
  return err && err.message ? err.message : 'Terjadi kesalahan.';
}

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.8c1.9.7 3.1 2.4 3.5 5.2"/>',
  test: '<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 14h10"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  log: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.4 4.2-6.5 8-6.5s7 2.1 8 6.5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'
};

export function icon(name) {
  return `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}

/** Perkecil foto sebelum diunggah (sisi terpanjang maks 1600 px, JPEG 0.82). */
export async function compressImage(file, maxSide = 1600, quality = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('Gambar tidak bisa dibaca.'));
      im.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    return { blob, width: canvas.width, height: canvas.height };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(new Error('Berkas tidak bisa dibaca.'));
    r.readAsDataURL(blob);
  });
}

// ---------------------------------------------------------------- tambahan v1.0

export function money(n) {
  return 'Rp' + Number(n || 0).toLocaleString('id-ID');
}

/** Status -> kelas badge. */
export function badge(text) {
  const t = String(text || '');
  const ok = ['Selesai', 'Lunas', 'Disetujui', 'Dibayar', 'Terbit', 'Publik', 'Siap', 'Hadir', 'Final', 'Dibuka', 'Diterima', 'Dikembalikan', 'Baik', 'aktif', 'Terkirim'];
  const warn = ['Perlu revisi', 'Sebagian', 'Diajukan', 'Diverifikasi', 'Menunggu pemeriksaan', 'Berjalan', 'Sedang dikerjakan', 'Diperiksa', 'Izin', 'Sakit', 'Dipinjam', 'Rusak ringan', 'Belum dicek', 'Konsep', 'Draf'];
  const err = ['Ditolak', 'Belum Bayar', 'Dicabut', 'Terlambat', 'Hilang', 'Rusak berat', 'Tidak hadir', 'Dibatalkan', 'nonaktif', 'Ditutup', 'Tinggi'];
  const cls = ok.includes(t) ? 'ok' : warn.includes(t) ? 'warn' : err.includes(t) ? 'err' : 'info';
  return `<span class="badge ${cls}">${esc(t)}</span>`;
}

/** Grafik batang horizontal ringan (tanpa library). items: [{label, value, note?}] */
export function bars(items, { max, format = (v) => String(v), empty = 'Belum ada data.' } = {}) {
  if (!items || !items.length) return `<p class="muted small">${esc(empty)}</p>`;
  const top = max || Math.max(1, ...items.map((i) => Number(i.value) || 0));
  return `<div class="bars">${items.map((i) => {
    const pct = Math.max(0, Math.min(100, Math.round((Number(i.value) || 0) * 100 / top)));
    return `<div class="bar-row"><div class="bar-label">${esc(i.label)}</div>
      <div class="bar-track" role="img" aria-label="${esc(i.label)}: ${esc(format(i.value))}"><div class="bar-fill w${Math.round(pct / 5) * 5}"></div></div>
      <div class="bar-value">${esc(format(i.value))}${i.note ? ` <span class="muted">${esc(i.note)}</span>` : ''}</div></div>`;
  }).join('')}</div>`;
}

export function base64ToBlob(b64, mime) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: mime || 'application/octet-stream' });
}

/** Unduh berkas dari Blob (bekerja di iPhone Safari 13+). */
export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** ISO -> nilai input datetime-local dalam WIB. */
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(new Date(iso).getTime() + 7 * 3600000);
  return isNaN(d) ? '' : d.toISOString().slice(0, 16);
}

export function shortDate(ymd) {
  if (!ymd) return '–';
  const m = String(ymd).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(ymd);
  const bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${Number(m[3])} ${bln[Number(m[2]) - 1]} ${m[1]}`;
}

export function hm(iso) {
  if (!iso) return '';
  return new Date(new Date(iso).getTime() + 7 * 3600000).toISOString().slice(11, 16);
}

export function debounce(fn, ms = 250) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

/** Normalisasi nama untuk pencarian/deteksi ganda (sama dengan server). */
export function normalizeName(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function youtubeId(url) {
  const m = String(url || '').match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}

export function tabs(list, active) {
  return `<div class="tabs" role="tablist">${list.map((t) => `<button type="button" role="tab" class="tab ${t.id === active ? 'active' : ''}" data-tab="${esc(t.id)}" aria-selected="${t.id === active}">${esc(t.label)}</button>`).join('')}</div>`;
}

/** Pesan di dalam form (alert). */
export function showMsg(el, text, type = 'err') {
  if (el) el.innerHTML = text ? `<div class="alert ${type}" role="alert">${esc(text)}</div>` : '';
}
