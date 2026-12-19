/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Proposal kegiatan sebagai bacaan yang menyesuaikan layar (HP sampai laptop): daftar isi, satu bagian per layar,
 * ukuran huruf dapat diatur, tabel dapat digeser. Isi berasal dari berkas statis buatan sistem (bukan input pengguna),
 * tanpa NIM/NIDN dan tanpa lampiran instrumen (soal dan kunci tidak ditampilkan).
 */
import { esc, $, $$ } from '../ui.js';

const BASE = new URL('../../proposal/', import.meta.url).href;
const KEY = 'pkm.proposal.';

function pref(k, d) { try { return localStorage.getItem(KEY + k) || d; } catch { return d; } }
function setPref(k, v) { try { localStorage.setItem(KEY + k, v); } catch { /* abaikan */ } }

export async function proposal(main) {
  main.innerHTML = '<div class="skeleton"></div>';
  let data;
  try {
    const r = await fetch(BASE + 'proposal.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('Berkas proposal tidak ditemukan.');
    data = await r.json();
  } catch (e) { main.innerHTML = `<div class="alert err">${esc(e.message || e)}</div>`; return; }
  const sec = data.bagian;
  let cur = Math.max(0, Math.min(sec.length - 1, Number(pref('i', '0')) || 0));
  let fs = pref('fs', '2');
  const text = sec.map((s) => (s.judul + ' ' + s.html.replace(/<[^>]+>/g, ' ')).toLowerCase());

  main.innerHTML = `<div class="page-head"><div><h1>Proposal kegiatan</h1><p class="muted small">${esc(data.versi || '')}</p></div></div>
    <div class="prop-tools">
      <label class="sr-only" for="prop-sel">Pilih bagian</label>
      <select id="prop-sel">${sec.map((s, i) => `<option value="${i}">${esc(s.judul)}</option>`).join('')}</select>
      <input type="search" id="prop-q" placeholder="Cari di proposal" aria-label="Cari di proposal">
      <span class="prop-fs" role="group" aria-label="Ukuran huruf"><button type="button" class="btn secondary small" data-fs="-1" aria-label="Perkecil huruf">A−</button><button type="button" class="btn secondary small" data-fs="1" aria-label="Perbesar huruf">A+</button></span>
    </div>
    <div class="prop-hits hidden" id="prop-hits"></div>
    <div class="prop-wrap"><nav class="prop-toc" aria-label="Daftar isi proposal"><ol>${sec.map((s, i) => `<li><button type="button" data-i="${i}">${esc(s.judul)}</button></li>`).join('')}</ol></nav>
      <article class="prop-body" id="prop-body" tabindex="-1"></article></div>
    <div class="prop-pager"><button type="button" class="btn secondary" id="prop-prev">‹ Sebelumnya</button><span class="small muted" id="prop-pos"></span><button type="button" class="btn" id="prop-next">Berikutnya ›</button></div>`;

  const body = $('#prop-body', main);
  const draw = (focus = true) => {
    const s = sec[cur];
    body.className = 'prop-body fs' + fs;
    body.innerHTML = `<h2>${esc(s.judul)}</h2>${s.html.replace(/src="([^"/:]+\.(?:jpg|png))"/g, (m, f) => `src="${BASE}${f}"`)}`;
    $('#prop-sel', main).value = String(cur);
    $('#prop-pos', main).textContent = `${cur + 1} dari ${sec.length}`;
    $('#prop-prev', main).disabled = cur === 0;
    $('#prop-next', main).disabled = cur === sec.length - 1;
    $$('.prop-toc button', main).forEach((b) => b.classList.toggle('on', Number(b.dataset.i) === cur));
    setPref('i', String(cur));
    if (focus) { body.scrollIntoView({ block: 'start' }); window.scrollTo({ top: 0 }); }
  };
  const go = (i) => { cur = Math.max(0, Math.min(sec.length - 1, i)); draw(); };
  main.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]'); if (b) { $('#prop-hits', main).classList.add('hidden'); go(Number(b.dataset.i)); return; }
    const f = e.target.closest('[data-fs]');
    if (f) { fs = String(Math.max(1, Math.min(4, Number(fs) + Number(f.dataset.fs)))); setPref('fs', fs); body.className = 'prop-body fs' + fs; }
  });
  $('#prop-sel', main).addEventListener('change', (e) => go(Number(e.target.value)));
  $('#prop-prev', main).addEventListener('click', () => go(cur - 1));
  $('#prop-next', main).addEventListener('click', () => go(cur + 1));
  $('#prop-q', main).addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    const hits = $('#prop-hits', main);
    if (q.length < 3) { hits.classList.add('hidden'); return; }
    const found = sec.map((s, i) => [s, i]).filter(([, i]) => text[i].includes(q));
    hits.classList.remove('hidden');
    hits.innerHTML = found.length ? `<span class="small muted">Ditemukan di:</span> ${found.map(([s, i]) => `<button type="button" class="chip-btn" data-i="${i}">${esc(s.judul)}</button>`).join('')}` : '<span class="small muted">Tidak ditemukan.</span>';
  });
  draw(false);
}
