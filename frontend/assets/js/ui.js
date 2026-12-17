/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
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
  el.innerHTML = icon(type === 'ok' ? 'check' : type === 'err' || type === 'warn' ? 'alert' : 'info') + '<span></span>';
  el.lastChild.textContent = message;
  el.addEventListener('click', () => el.remove()); // ketuk untuk menutup
  toastHost.appendChild(el);
  // Maksimal 2 pesan sekaligus agar tidak menutupi formulir di layar HP.
  const all = toastHost.querySelectorAll('.toast');
  for (let i = 0; i < all.length - 2; i++) all[i].remove();
  setTimeout(() => el.remove(), type === 'err' ? 5000 : Math.max(2500, Math.min(9000, String(message).length * 55)));
}

/** Tandai tombol sedang memproses; kembalikan fungsi untuk memulihkan. */
export function busy(button, label = 'Memproses…') {
  if (!button) return () => {};
  const old = button.textContent;
  button.disabled = true;
  button.textContent = label;
  button.setAttribute('aria-busy', 'true');
  return () => { button.disabled = false; button.textContent = old; button.removeAttribute('aria-busy'); };
}

export const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/**
 * Animasi hitung naik singkat untuk elemen [data-count]. Teks akhir sudah ada di DOM sejak awal
 * (pembaca layar & pengujian melihat angka asli); animasi hanya ditampilkan bila gerak tidak dibatasi.
 */
export function countUp(scope = document, ms = 700) {
  if (reducedMotion()) return;
  scope.querySelectorAll('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    if (!isFinite(end) || end === 0) return;
    const fmt = el.dataset.fmt === 'money' ? (v) => money(v) : el.dataset.fmt === 'pct' ? (v) => v + '%' : (v) => String(v);
    const final = el.textContent;
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      const eased = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? fmt(Math.round(end * eased)) : final;
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/** Inisial nama untuk avatar. */
export function initials(name) {
  const words = String(name || '').split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter(Boolean);
  return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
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
  settings: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  log: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.4 4.2-6.5 8-6.5s7 2.1 8 6.5"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  tasks: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="m7.5 12 3 3 6-6"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  org: '<rect x="9" y="2.5" width="6" height="5" rx="1"/><rect x="2.5" y="16.5" width="6" height="5" rx="1"/><rect x="15.5" y="16.5" width="6" height="5" rx="1"/><path d="M12 7.5v4M5.5 16.5v-2.5h13v2.5"/>',
  shield: '<path d="M12 2.8 4.5 5.6v5.8c0 4.6 3.1 8.3 7.5 9.8 4.4-1.5 7.5-5.2 7.5-9.8V5.6z"/><circle cx="12" cy="10" r="2.6"/><path d="M8 16.2c.9-1.6 2.3-2.4 4-2.4s3.1.8 4 2.4"/>',
  file: '<path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h5"/>',
  contact: '<path d="M21 16.4v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 1.1 3.7 2 2 0 0 1 3.1 1.5h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L7.1 9.4a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  wallet: '<path d="M19 7V5.5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h14a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5.5"/><path d="M17 14h.01"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17.5" rx="2"/><path d="M9 2.5h6v3H9zM8.5 11h7M8.5 15h7"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  coffee: '<path d="M4 8h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 9.5h1.5a2.5 2.5 0 0 1 0 5H17M7.5 2.5v2.5M11 2.5v2.5M14.5 2.5v2.5"/>',
  userplus: '<circle cx="9" cy="8" r="4"/><path d="M1.5 21c.9-4.2 3.9-6.3 7.5-6.3 1.6 0 3 .4 4.3 1.2M19 13v6M16 16h6"/>',
  idcard: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><circle cx="9" cy="11" r="2.3"/><path d="M5.5 16.5c.6-1.6 1.9-2.4 3.5-2.4s2.9.8 3.5 2.4M15 10h3.5M15 13.5h3.5"/>',
  book: '<path d="M2.5 5a2 2 0 0 1 2-2H10a2 2 0 0 1 2 2v16a1.5 1.5 0 0 0-1.5-1.5h-8zM21.5 5a2 2 0 0 0-2-2H14a2 2 0 0 0-2 2v16a1.5 1.5 0 0 1 1.5-1.5h8z"/>',
  game: '<rect x="2" y="6.5" width="20" height="11" rx="5.5"/><path d="M6.5 12h4M8.5 10v4"/><circle cx="15.5" cy="11" r=".9"/><circle cx="17.8" cy="13.3" r=".9"/>',
  camera: '<path d="M4 7.5h3l1.8-2.5h6.4L17 7.5h3a1.5 1.5 0 0 1 1.5 1.5v9.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5V9A1.5 1.5 0 0 1 4 7.5z"/><circle cx="12" cy="13.3" r="3.6"/>',
  star: '<path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z"/>',
  award: '<circle cx="12" cy="9" r="6"/><path d="m8.6 14 -1.4 7.5L12 19l4.8 2.5-1.4-7.5"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7.5 15.5v-4M12 15.5V8M16.5 15.5v-6"/>',
  activity: '<path d="M22 12h-4l-3 8.5L9 3.5 6 12H2"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1.5 14h5M9.5 8h5M17.5 16h5"/>',
  chevrons: '<path d="m11 17-5-5 5-5M18 17l-5-5 5-5"/>',
  trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 5.5H4a3 3 0 0 0 3 4.5M17 5.5h3a3 3 0 0 1-3 4.5M9.5 21h5M12 14v7"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.7 2.7L16 9.6"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  school: '<path d="M22 9 12 4 2 9l10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'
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
  if (el) el.innerHTML = text ? `<div class="alert ${type} with-icon" role="alert">${icon(type === 'ok' ? 'check' : type === 'err' ? 'alert' : 'info')}<span>${esc(text)}</span></div>` : '';
}

// ---------------------------------------------------------------- v1.3: role sistem vs jabatan kepanitiaan
/** Pilihan jabatan kepanitiaan standar (sama dengan JABATAN_STANDAR di backend; boleh diisi lain). */
export const JABATAN_STANDAR = ['Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara', 'Koordinator Divisi', 'Anggota'];
/** Jabatan pengurus inti untuk bagan struktur. */
export const JABATAN_INTI = ['Ketua', 'Wakil Ketua', 'Sekretaris', 'Bendahara'];

/** Nama tampilan role sistem. Role 'admin' ditampilkan "Admin Sistem" agar tidak tertukar dengan jabatan. */
export function roleLabel(role) {
  return role && role.kode === 'admin' ? 'Admin Sistem' : (role ? role.nama : '');
}

/** Role utama = role pertama (server sudah mengurutkan: Admin, Ketua, Wakil, ...). */
export function primaryRole(u) {
  return (u && u.roles && u.roles[0]) || null;
}

/** "Ketua" -> "Ketua PKM-UNTARA". Kosong bila jabatan belum diisi. */
export function jabatanLabel(jabatan) {
  const j = String(jabatan || '').trim();
  return j ? `${j} PKM-UNTARA` : '';
}

/** Baris identitas: "Admin Sistem | Ketua PKM-UNTARA" (dari data akun, tanpa nilai statis). */
export function identityLine(u) {
  const r = primaryRole(u);
  return [r ? roleLabel(r) : '', jabatanLabel(u && u.jabatan)].filter(Boolean).join(' | ') || 'Belum ada role';
}
