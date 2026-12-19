/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * print.js — Lampiran formal siap cetak (kertas A4) untuk rundown, struktur, laporan, dan daftar lain.
 * Layar pratinjau tampil seperti kertas; tombol Cetak membuka dialog cetak peramban (juga bisa "Simpan sebagai PDF").
 * Semua teks dari server lewat esc().
 */
import { esc } from './ui.js';
import { api } from './api.js';

let infoCache = null;
async function info() {
  if (infoCache) return infoCache;
  try { infoCache = await api('lampiran.info'); } catch { infoCache = { kegiatan: {}, ttd: [] }; }
  return infoCache;
}

const fmtLong = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export function tanggalPanjang(ymd) {
  if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return '';
  return fmtLong.format(new Date(ymd + 'T00:00:00+07:00'));
}
const nowLong = () => fmtLong.format(new Date());

/** Tabel resmi. cols: [{h, v:(row,i)=>teks, cls}]. group: (row)=>judul kelompok (opsional, baris sudah terurut). */
export function formalTable(cols, rows, { group = null, empty = 'Belum ada data.', ctx = null } = {}) {
  if (!rows.length) return `<p class="lamp-empty">${esc(empty)}</p>`;
  let body = '';
  let last = null;
  let no = 0;
  rows.forEach((r) => {
    if (group) {
      const g = group(r);
      if (g !== last) { last = g; body += `<tr class="lamp-group"><td colspan="${cols.length}">${esc(g)}</td></tr>`; }
    }
    no += 1;
    body += `<tr>${cols.map((c) => `<td class="${c.cls || ''}">${esc(typeof c.v === 'function' ? c.v(r, no, ctx) : '')}</td>`).join('')}</tr>`;
  });
  return `<table class="lamp"><thead><tr>${cols.map((c) => `<th class="${c.cls || ''}">${esc(c.h)}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
}

/** Kaki dokumen: waktu cetak dan sumber data. */
export function kakiLampiran(extra = '') {
  return `<div class="lamp-foot"><span>Dicetak dari PKM-UNTARA, ${esc(nowLong())}</span><span>${esc(extra)}</span></div>`;
}

/** Kepala dokumen (kop lampiran). */
export async function kopLampiran({ judul, sub = '' }) {
  const s = (await info()).kegiatan || {};
  const kegiatan = s.judul || '';
  const meta = [s.perguruan_tinggi, s.program_studi, s.kelas ? 'Kelas ' + s.kelas : '', s.mata_kuliah].filter(Boolean).join(' · ');
  return `<header class="lamp-kop">
    <div class="lamp-kop-top">LAMPIRAN</div>
    <h1>${esc(judul)}</h1>
    ${kegiatan ? `<div class="lamp-kegiatan">${esc(kegiatan)}</div>` : ''}
    ${s.tanggal ? `<div class="lamp-sub">${esc(tanggalPanjang(s.tanggal))}${s.mitra ? ' · ' + esc(s.mitra) : ''}</div>` : (s.mitra ? `<div class="lamp-sub">${esc(s.mitra)}</div>` : '')}
    ${meta ? `<div class="lamp-sub small">${esc(meta)}</div>` : ''}
    ${sub ? `<div class="lamp-sub">${esc(sub)}</div>` : ''}
  </header>`;
}

/**
 * Blok tanda tangan khusus tim pelaksana (bukan Kaprodi/dosen). Tanpa spec = tanpa tanda tangan (dokumen internal/daftar).
 * spec: { divisi: 'Acara' (kata kunci nama divisi), peran: 'sekretaris'|'bendahara' (alternatif divisi), judul?: 'Dibuat oleh' }
 * Kiri: Ketua Pelaksana (Mengetahui). Kanan: koordinator divisi / sekretaris / bendahara yang bersangkutan.
 * Nama yang belum diisi di sistem dibiarkan titik-titik, tidak dikarang.
 */
export async function blokTtd(spec) {
  if (!spec) return '';
  const tim = (await info()).tim || {};
  const dots = '……………………………';
  const box = (atas, jabatan, nama) => `<div class="lamp-ttd-box"><div>${atas ? esc(atas) + '<br>' : ''}${esc(jabatan)}</div><div class="lamp-ttd-space"></div><div class="lamp-ttd-name">${nama ? esc(nama) : dots}</div></div>`;
  let kanan = '';
  if (spec.peran === 'sekretaris') kanan = box(spec.judul || 'Dibuat oleh,', 'Sekretaris', tim.sekretaris);
  else if (spec.peran === 'bendahara') kanan = box(spec.judul || 'Dibuat oleh,', 'Bendahara', tim.bendahara);
  else if (spec.divisi) {
    const key = String(spec.divisi).toLowerCase();
    const d = (tim.divisi || []).find((x) => String(x.nama).toLowerCase().includes(key));
    kanan = box(spec.judul || 'Dibuat oleh,', 'Koordinator Divisi ' + (d ? d.nama : spec.divisi), d && d.koordinator);
  }
  return `<div class="lamp-ttd">${box('Mengetahui,', 'Ketua Pelaksana', tim.ketua)}${kanan}</div>`;
}

/**
 * Buka layar lampiran.
 * opts: { title, build: async (option) => htmlIsi, options: [{key,label,choices:[[nilai,label]]}] }
 * Pilihan (options) menggambar ulang isi tanpa memanggil server.
 */
export async function openLampiran({ title, build, options = [], editable = false }) {
  document.querySelectorAll('.print-overlay').forEach((el) => el.remove());
  const state = {};
  options.forEach((o) => { state[o.key] = o.type === 'text' || o.type === 'date' ? (o.value || '') : o.choices[0][0]; });
  const el = document.createElement('div');
  el.className = 'print-overlay';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Lampiran ' + title);
  el.innerHTML = `<div class="print-bar">
      <strong class="print-title">${esc(title)}</strong>
      ${options.map((o) => (o.type === 'text' || o.type === 'date'
        ? `<label class="print-opt">${esc(o.label)}<input data-opt="${esc(o.key)}" type="${o.type === 'date' ? 'date' : 'text'}" maxlength="${o.max || 120}" value="${esc(o.value || '')}" placeholder="${esc(o.placeholder || '')}"></label>`
        : `<label class="print-opt">${esc(o.label)}<select data-opt="${esc(o.key)}">${o.choices.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select></label>`)).join('')}
      <span class="spacer"></span>
      <button type="button" class="btn" data-print>Cetak / Simpan PDF</button>
      <button type="button" class="btn secondary" data-x>Tutup</button>
    </div>
    <div class="print-hint">Pratinjau kertas A4. ${editable ? 'Teks di kertas bisa diketik langsung sebelum dicetak (mengubah isian di atas akan menyusun ulang kertas). ' : ''}Pilih <em>Simpan sebagai PDF</em> di dialog cetak untuk berkas digital. Di HP, buka dari laptop bila hasil cetak perlu rapi.</div>
    <div class="paper-wrap"><article class="paper"><p class="lamp-loading">Menyusun lampiran…</p></article></div>`;
  document.body.appendChild(el);
  document.body.classList.add('printing-open');
  const paper = el.querySelector('.paper');
  if (editable) { paper.contentEditable = 'true'; paper.spellcheck = false; paper.classList.add('editable'); }
  const draw = async () => {
    try { paper.innerHTML = await build(state); }
    catch (e) { paper.innerHTML = `<p class="lamp-empty">Gagal menyusun lampiran: ${esc(e.message || e)}</p>`; }
  };
  const close = () => { document.removeEventListener('keydown', onKey); el.remove(); document.body.classList.remove('printing-open'); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-x]')) close();
    if (e.target.closest('[data-print]')) window.print();
  });
  el.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-opt]');
    if (sel) { state[sel.dataset.opt] = sel.value; draw(); }
  });
  let t = null;
  el.addEventListener('input', (e) => {
    const inp = e.target.closest('input[data-opt]');
    if (!inp) return;
    state[inp.dataset.opt] = inp.value;
    clearTimeout(t); t = setTimeout(draw, 350);
  });
  await draw();
}

export { info as lampiranInfo };
