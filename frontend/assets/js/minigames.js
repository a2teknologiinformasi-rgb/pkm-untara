/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * minigames.js — Permainan latihan mandiri di situs publik (gaya Wordwall), dari bank soal Latihan.
 * Semua berjalan di HP (tanpa memanggil server setelah soal dimuat), jadi ringan untuk banyak pemain.
 *  - Pasangkan : cocokkan pertanyaan dengan jawabannya.
 *  - Susun kata: susun huruf acak menjadi jawaban yang benar.
 *  - Benar/Salah kilat: tebak cepat apakah pasangan soal-jawaban benar, 60 detik.
 */
import { esc } from './ui.js';

const shuffle = (a) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const answerOf = (q) => String(q.opsi[q.kunci - 1] || '');
const short = (t, n = 90) => (t.length > n ? t.slice(0, n - 1) + '…' : t);
const fmt = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const best = (k, v, lowerIsBetter) => {
  const key = 'pkm.best.' + k;
  const old = Number(localStorage.getItem(key) || 0);
  const better = !old || (lowerIsBetter ? v < old : v > old);
  if (better) localStorage.setItem(key, String(v));
  return { better, old };
};

// ------------------------------------------------------------------ Pasangkan
export function matchGame(box, qs, bank) {
  const pool = shuffle(qs).slice(0, 5);
  if (pool.length < 2) { box.innerHTML = '<p class="muted">Butuh minimal 2 soal.</p>'; return; }
  const left = pool.map((q, i) => ({ id: i, text: short(q.pertanyaan) }));
  const right = shuffle(pool.map((q, i) => ({ id: i, text: answerOf(q) })));
  let sel = null, done = 0, salah = 0;
  const t0 = Date.now();
  box.innerHTML = `<div class="card"><p class="small muted">Ketuk pertanyaan, lalu ketuk jawabannya.</p>
    <div class="mg-match"><div>${left.map((x) => `<button class="mg-item q" data-l="${x.id}">${esc(x.text)}</button>`).join('')}</div>
    <div>${right.map((x) => `<button class="mg-item a" data-r="${x.id}">${esc(x.text)}</button>`).join('')}</div></div>
    <p class="small center mb-0" id="mg-s">Salah: 0</p></div>`;
  box.onclick = (e) => {
    const l = e.target.closest('[data-l]'), r = e.target.closest('[data-r]');
    if (l && !l.disabled) { box.querySelectorAll('[data-l]').forEach((b) => b.classList.remove('sel')); l.classList.add('sel'); sel = l; return; }
    if (r && !r.disabled && sel) {
      if (r.dataset.r === sel.dataset.l) {
        [r, sel].forEach((b) => { b.classList.remove('sel'); b.classList.add('ok'); b.disabled = true; });
        sel = null; done++;
        if (done === pool.length) {
          const ms = Date.now() - t0;
          const b = best('match.' + bank, Math.round(ms / 100) * 100 + salah * 3000, true);
          box.innerHTML = `<div class="card center"><div class="ring">${fmt(ms)}</div><p>Semua pasangan benar! Salah ${salah} kali.${b.better && b.old ? ' Rekor baru di HP ini!' : ''}</p><button class="btn" data-again>Main lagi</button></div>`;
        }
      } else {
        salah++; r.classList.add('bad'); setTimeout(() => r.classList.remove('bad'), 450);
        box.querySelector('#mg-s').textContent = 'Salah: ' + salah;
      }
    }
    if (e.target.closest('[data-again]')) matchGame(box, qs, bank);
  };
}

// ------------------------------------------------------------------ Susun kata
export function scrambleGame(box, qs, bank) {
  const pool = shuffle(qs.filter((q) => { const a = answerOf(q).replace(/[^A-Za-z0-9]/g, ''); return a.length >= 3 && a.length <= 16; })).slice(0, 8);
  if (!pool.length) { box.innerHTML = '<p class="muted">Bank soal ini belum punya jawaban pendek (3–16 huruf) untuk disusun. Coba mode lain.</p>'; return; }
  let i = 0, skor = 0;
  const show = () => {
    if (i >= pool.length) {
      best('scramble.' + bank, skor, false);
      box.innerHTML = `<div class="card center"><div class="ring">${skor}/${pool.length}</div><p>Kata tersusun dengan benar.</p><button class="btn" data-again>Main lagi</button></div>`;
      return;
    }
    const q = pool[i];
    const word = answerOf(q).toUpperCase().replace(/[^A-Z0-9]/g, '');
    let letters = shuffle(word.split('').map((c, k) => ({ c, k })));
    if (word.length > 1 && letters.map((x) => x.c).join('') === word) letters = letters.reverse();
    const slots = [];
    let hinted = false;
    const draw = (msg = '') => {
      box.innerHTML = `<div class="card"><p class="small muted">Soal ${i + 1} dari ${pool.length}</p><h3>${esc(q.pertanyaan)}</h3>
        <div class="mg-slots">${word.split('').map((_, k) => `<button class="mg-slot" data-slot="${k}">${slots[k] ? esc(slots[k].c) : ''}</button>`).join('')}</div>
        <div class="mg-tiles">${letters.map((x, k) => `<button class="mg-tile" data-t="${k}" ${slots.includes(x) ? 'disabled' : ''}>${esc(x.c)}</button>`).join('')}</div>
        ${msg}<div class="btn-row mt-8"><button class="btn ghost small" data-hint ${hinted ? 'disabled' : ''}>Petunjuk huruf pertama</button><button class="btn ghost small" data-skip>Lewati</button></div></div>`;
    };
    box.onclick = (e) => {
      if (e.target.closest('[data-again]')) return scrambleGame(box, qs, bank);
      const t = e.target.closest('[data-t]'), s = e.target.closest('[data-slot]');
      if (t && !t.disabled) {
        const x = letters[Number(t.dataset.t)];
        const free = slots.findIndex((v) => !v) === -1 ? slots.length : slots.findIndex((v) => !v);
        if (free < word.length) slots[free] = x;
        const full = word.split('').every((_, k) => slots[k]);
        if (full) {
          if (slots.map((v) => v.c).join('') === word) { skor++; draw('<div class="alert ok mt-8">Benar!</div>'); setTimeout(() => { i++; show(); }, 900); return; }
          draw('<div class="alert err mt-8">Belum tepat, coba lagi.</div>');
          setTimeout(() => { slots.length = 0; draw(); }, 900);
          return;
        }
        return draw();
      }
      if (s && slots[Number(s.dataset.slot)]) { slots[Number(s.dataset.slot)] = null; return draw(); }
      if (e.target.closest('[data-hint]')) { hinted = true; slots.length = 0; slots[0] = letters.find((x) => x.k === 0); return draw(); }
      if (e.target.closest('[data-skip]')) { i++; show(); }
    };
    draw();
  };
  show();
}

// ------------------------------------------------------------------ Benar/Salah kilat
export function truthGame(box, qs, bank) {
  if (!qs.length) { box.innerHTML = '<p class="muted">Belum ada soal.</p>'; return; }
  const LIMIT = 60000;
  let skor = 0, total = 0, cur = null, timer = null;
  const t0 = Date.now();
  const next = () => {
    const q = qs[Math.floor(Math.random() * qs.length)];
    const truth = Math.random() < 0.5 || q.opsi.length < 2;
    let shown = q.kunci;
    if (!truth) { const others = q.opsi.map((_, k) => k + 1).filter((k) => k !== q.kunci); shown = others[Math.floor(Math.random() * others.length)]; }
    cur = { q, truth: shown === q.kunci, text: q.opsi[shown - 1] };
    draw();
  };
  const end = () => {
    clearInterval(timer);
    const b = best('truth.' + bank, skor, false);
    box.innerHTML = `<div class="card center"><div class="ring">${skor}</div><p>Benar ${skor} dari ${total} dalam 60 detik.${b.better && b.old ? ' Rekor baru di HP ini!' : ''}</p><button class="btn" data-again>Main lagi</button></div>`;
  };
  const draw = (flash = '') => {
    box.innerHTML = `<div class="card"><div class="row"><span class="small muted">Skor ${skor}</span><span class="g-timer sm dark" id="tg">${Math.ceil((LIMIT - (Date.now() - t0)) / 1000)}</span></div>
      <h3>${esc(cur.q.pertanyaan)}</h3><div class="mg-claim ${flash}">${esc(cur.text)}</div>
      <div class="mg-tf"><button class="btn big tf-yes" data-tf="1">Benar</button><button class="btn big tf-no" data-tf="0">Salah</button></div></div>`;
  };
  box.onclick = (e) => {
    if (e.target.closest('[data-again]')) return truthGame(box, qs, bank);
    const b = e.target.closest('[data-tf]');
    if (!b || !cur) return;
    total++;
    const right = (b.dataset.tf === '1') === cur.truth;
    if (right) skor++;
    next();
    const c = box.querySelector('.mg-claim'); if (c) { c.classList.add(right ? 'flash-ok' : 'flash-bad'); }
  };
  timer = setInterval(() => {
    if (!document.body.contains(box)) return clearInterval(timer);
    const left = LIMIT - (Date.now() - t0);
    const t = box.querySelector('#tg'); if (t) t.textContent = Math.max(0, Math.ceil(left / 1000));
    if (left <= 0) end();
  }, 250);
  next();
}
