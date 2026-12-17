/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * game-ui.js — Bagian tampilan game yang dipakai bersama layar pembawa acara dan HP pemain.
 */
import { esc } from './ui.js';

/** Kelas lebar 0–100% kelipatan 5 (CSP melarang atribut style). */
export const wClass = (fraction) => 'w' + Math.round(Math.max(0, Math.min(1, fraction)) * 20) * 5;

export const SHAPES = ['▲', '◆', '●', '■', '★', '⬟'];

/** Ubin pilihan jawaban berwarna dengan bentuk (mudah dikenali walau dari jauh / buta warna). */
export function optionTiles(opsi, { tag = 'button', kunci = 0, picked = 0, counts = null, total = 0, disabled = false } = {}) {
  return `<div class="g-opts n${opsi.length}">${opsi.map((o, i) => {
    const n = i + 1;
    const cls = ['g-opt', 'opt-' + i, kunci ? (n === kunci ? 'is-right' : 'is-dim') : '', picked === n ? 'is-picked' : ''].join(' ');
    const bar = counts ? `<span class="g-count">${counts[i] || 0}</span><span class="g-bar ${wClass(total ? (counts[i] || 0) / total : 0)}"></span>` : '';
    const attrs = tag === 'button' ? `type="button" data-pick="${n}" ${disabled ? 'disabled' : ''}` : '';
    return `<${tag} class="${cls}" ${attrs}><span class="g-shape" aria-hidden="true">${SHAPES[i]}</span><span class="g-text">${esc(o)}</span>${bar}${kunci && n === kunci ? '<span class="g-check" aria-label="jawaban benar">✓</span>' : ''}</${tag}>`;
  }).join('')}</div>`;
}

/** Alamat bermain untuk pemain (situs publik). */
export function playUrl(urlSitus, pin) {
  let base = urlSitus || new URL('../', location.href).href;
  if (!base.endsWith('/')) base += '/';
  return `${base}#/game?pin=${pin}`;
}

/** Papan peringkat. rows: [{nama, kelas, skor}] */
export function boardList(rows, { highlight = '' } = {}) {
  if (!rows || !rows.length) return '<p class="muted center">Belum ada skor.</p>';
  return `<ol class="g-board">${rows.map((r, i) => `<li class="${highlight && r.nama === highlight ? 'me' : ''}"><span class="rk">${r.peringkat || i + 1}</span>
    <span class="nm">${esc(r.nama)}${r.kelas ? `<small>${esc(r.kelas)}</small>` : ''}</span><span class="sk">${Number(r.skor || 0).toLocaleString('id-ID')}</span></li>`).join('')}</ol>`;
}

/** Podium juara 1–3 (urutan tampil 2-1-3). */
export function podium(rows) {
  const p = [rows[1], rows[0], rows[2]];
  const cls = ['p2', 'p1', 'p3'];
  const rank = [2, 1, 3];
  return `<div class="g-podium">${p.map((r, i) => r ? `<div class="pd ${cls[i]}"><div class="pd-name">${esc(r.nama)}</div><div class="pd-score">${Number(r.skor).toLocaleString('id-ID')}</div><div class="pd-block">${rank[i]}</div></div>` : '<div class="pd empty"></div>').join('')}</div>`;
}
