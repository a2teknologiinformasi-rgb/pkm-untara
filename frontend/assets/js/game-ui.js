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

const reduced = () => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

/** Papan peringkat animasi: tiap baris punya data-k (id pemain) agar bisa dilacak naik/turun antar penyegaran. */
export function liveBoard(rows, { total = 0, max = 15 } = {}) {
  return `<ol class="g-board live anim">${rows.slice(0, max).map((r, i) => `<li data-k="${esc(r.id || r.nama)}" data-s="${Number(r.skor) || 0}" data-r="${i + 1}"><span class="rk">${i + 1}</span>
    <span class="nm">${esc(r.nama)}${r.kelas ? `<small>${esc(r.kelas)}</small>` : ''}<em class="mv"></em></span>
    ${total ? `<span class="pg"><span class="${wClass((r.dijawab || 0) / total)}"></span></span>` : ''}<span class="sk" data-v="${Number(r.skor) || 0}">${Number(r.skor || 0).toLocaleString('id-ID')}</span></li>`).join('')}</ol>`;
}

/** Rekam posisi dan skor baris papan sebelum layar digambar ulang. */
export function snapBoard(root) {
  const m = new Map();
  root.querySelectorAll('.g-board.anim li[data-k]').forEach((li) => {
    const r = li.getBoundingClientRect();
    m.set(li.dataset.k, { top: r.top, rank: Number(li.dataset.r), skor: Number(li.dataset.s) });
  });
  return m;
}

/**
 * Setelah digambar ulang: baris meluncur dari posisi lama ke posisi baru (FLIP), panah naik/turun muncul sebentar,
 * dan skor menghitung naik. Memakai CSSOM (el.style), jadi aman terhadap CSP. Hormati "kurangi gerakan".
 */
export function playBoard(root, before) {
  if (!before || !before.size || reduced()) return;
  root.querySelectorAll('.g-board.anim li[data-k]').forEach((li) => {
    const o = before.get(li.dataset.k);
    if (!o) { li.classList.add('enter'); return; }
    const n = li.getBoundingClientRect();
    const dy = o.top - n.top;
    if (Math.abs(dy) > 1) {
      li.style.transition = 'none';
      li.style.transform = `translateY(${dy}px)`;
      li.classList.add(dy > 0 ? 'rise' : 'fall');
      requestAnimationFrame(() => requestAnimationFrame(() => {
        li.style.transition = 'transform .7s cubic-bezier(.2,.8,.2,1)';
        li.style.transform = '';
      }));
    }
    const now = Number(li.dataset.r);
    const mv = li.querySelector('.mv');
    if (mv && o.rank !== now) mv.textContent = (o.rank > now ? '▲ ' : '▼ ') + Math.abs(o.rank - now);
    const sk = li.querySelector('.sk');
    const to = Number(li.dataset.s);
    if (sk && to > o.skor) {
      const t0 = performance.now(), d = 800;
      const step = (t) => {
        const p = Math.min(1, (t - t0) / d);
        sk.textContent = Math.round(o.skor + (to - o.skor) * (1 - Math.pow(1 - p, 3))).toLocaleString('id-ID');
        if (p < 1 && sk.isConnected) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      li.classList.add('gain');
    }
  });
}

/** Hujan konfeti untuk pengumuman juara. Elemen dibuat lewat DOM, gaya lewat CSSOM. */
export function confetti(root, n = 60) {
  if (reduced()) return;
  const box = document.createElement('div');
  box.className = 'g-confetti';
  const colors = ['#f2b01e', '#d64545', '#2f6fd6', '#2a9d5b', '#8e44ad', '#16a3b8'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.style.left = Math.random() * 100 + '%';
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = Math.random() * 1.8 + 's';
    c.style.animationDuration = 2.8 + Math.random() * 2.2 + 's';
    c.style.setProperty('--dx', Math.round((Math.random() - 0.5) * 240) + 'px');
    box.appendChild(c);
  }
  root.appendChild(box);
  setTimeout(() => box.remove(), 7000);
}
