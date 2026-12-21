/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Mode proyektor hari-H: menayangkan slide materi (hasil ekspor PPT) layar penuh dan video YouTube materi.
 * Slide disimpan sebagai gambar di assets/materi/ (daftar di decks.json) dan di-cache perangkat sehingga tetap
 * tampil tanpa internet. Video YouTube butuh internet. Layar penuh ala presentasi: panah/spasi, ketuk sisi layar, geser.
 */
import { apiSWR } from '../api.js';
import { esc, $, youtubeId } from '../ui.js';
import { howto, flow } from '../guide.js';

const BASE = new URL('../../materi/', import.meta.url).href;

async function loadDecks() {
  const r = await fetch(BASE + 'decks.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error('Daftar slide tidak ditemukan.');
  return (await r.json()).decks || [];
}

export async function proyektor(main, ctx) {
  main.innerHTML = '<div class="skeleton"></div>';
  let decks = [];
  let deckErr = '';
  try { decks = await loadDecks(); } catch (e) { deckErr = e.message; }
  let videos = [];
  try { videos = (await apiSWR('crud.list', { entity: 'materi' })).filter((m) => youtubeId(m.youtube_url)); } catch { /* tanpa video */ }
  main.innerHTML = `<div class="page-head"><div><h1>Mode proyektor</h1><p class="muted small">Tayangkan materi di layar besar saat hari-H.</p></div></div>
    ${howto('proyektor', 'Cara memakai Mode proyektor di hari-H', flow([
      ['Sambungkan laptop ke proyektor', 'Buka aplikasi ini di laptop, masuk, lalu buka menu ini. Atur layar proyektor ke mode "perluas" atau "duplikat".'],
      ['Putar slide', 'Tekan "Putar layar penuh". Maju/mundur dengan panah, spasi, atau ketuk sisi kanan/kiri layar. Tekan F untuk layar penuh, B untuk layar hitam, Esc untuk keluar.'],
      ['Catatan pemateri', 'Tekan N untuk menampilkan catatan pemateri di layar laptop. Jangan nyalakan saat layar diduplikasi ke proyektor.'],
      ['Siap tanpa internet', 'Slide tersimpan di perangkat setelah dibuka sekali (indikator "siap offline"). Video YouTube tetap butuh internet; siapkan cadangan berkas video.']
    ]))}
    <h2 class="mt-16">Presentasi materi</h2>
    <p class="small muted">Layar penuh di sini menampilkan slide sebagai gambar, jadi tanpa animasi dan tetap tampil walau offline. <strong>Unduh PPT</strong> memberi file PowerPoint yang bisa diedit, dengan transisi memudar antar slide; tayangkan dari PowerPoint bila ingin mengubah isi.</p>
    ${deckErr ? `<div class="alert err">${esc(deckErr)}</div>` : decks.map((d) => `<section class="card proj-card" data-deck="${esc(d.id)}">
        <div class="card-row"><div><h3 class="mb-0">${esc(d.judul)}</h3><p class="small muted mb-0">${esc(d.keterangan || '')}</p></div>
        <div class="btn-row mb-0"><button class="btn" data-play="${esc(d.id)}">Putar layar penuh</button>${d.pptx ? `<a class="btn secondary" href="${esc(BASE + d.pptx)}" download>Unduh PPT</a>` : ''}</div></div>
        <p class="small mb-0" data-offline="${esc(d.id)}">Menyiapkan slide agar bisa tampil tanpa internet…</p>
        <ol class="proj-list">${d.slides.map((s, i) => `<li><button type="button" class="link-btn" data-play="${esc(d.id)}" data-at="${i}">${esc(s.judul)}</button></li>`).join('')}</ol></section>`).join('') || '<div class="alert info">Belum ada presentasi.</div>'}
    <h2 class="mt-16">Video materi</h2>
    ${videos.length ? `<ul class="list">${videos.map((v) => `<li class="list-item"><div class="row"><span class="title">${esc(v.judul)}</span><button class="btn secondary small" data-video="${esc(youtubeId(v.youtube_url))}" data-vt="${esc(v.judul)}">Putar video</button></div><div class="meta">Butuh internet</div></li>`).join('')}</ul>`
      : '<div class="alert info">Belum ada materi dengan tautan video YouTube. Tambahkan tautan di menu Materi &amp; kuis (kolom video) bila ada video untuk ditayangkan.</div>'}
    <p class="small muted mt-16">Game kuis dan papan peringkat ditayangkan dari menu Game &amp; undian (layar pembawa acara).</p>`;

  // Unduh semua slide ke cache perangkat (Service Worker menyimpan setiap gambar yang berhasil diambil).
  decks.forEach(async (d) => {
    const el = main.querySelector(`[data-offline="${d.id}"]`);
    let n = 0;
    await Promise.all(d.slides.map((s) => new Promise((res) => {
      const im = new Image();
      im.onload = () => { n += 1; res(); };
      im.onerror = () => res();
      im.src = BASE + d.id + '/' + s.file;
    })));
    if (el && main.isConnected) el.textContent = n === d.slides.length ? `Siap offline: ${n} dari ${d.slides.length} slide tersimpan di perangkat ini.` : `Hanya ${n} dari ${d.slides.length} slide berhasil dimuat. Periksa koneksi lalu buka halaman ini lagi.`;
  });

  main.addEventListener('click', (e) => {
    const p = e.target.closest('[data-play]');
    if (p) { const d = decks.find((x) => x.id === p.dataset.play); if (d) play(d, Number(p.dataset.at) || 0); return; }
    const v = e.target.closest('[data-video]');
    if (v) playVideo(v.dataset.video, v.dataset.vt);
  });
}

function shell() {
  const el = document.createElement('div');
  el.className = 'proj';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Mode proyektor');
  document.body.appendChild(el);
  document.body.classList.add('proj-open');
  return el;
}

function fullscreen(el) {
  try { if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {}); } catch { /* abaikan */ }
}

function play(deck, start = 0) {
  const el = shell();
  let i = Math.max(0, Math.min(start, deck.slides.length - 1));
  let black = false, notes = false, idleT = null;
  const slides = deck.slides;
  el.innerHTML = `<img class="proj-img" alt=""><div class="proj-msg" role="status"></div><div class="proj-black hidden"></div>
    <div class="proj-notes hidden"><strong>Catatan pemateri</strong><p></p></div>
    <div class="proj-ui"><button type="button" data-p="prev" aria-label="Sebelumnya">‹</button>
      <span class="proj-count"></span><button type="button" data-p="next" aria-label="Berikutnya">›</button>
      <span class="spacer"></span>
      <button type="button" data-p="notes">Catatan (N)</button><button type="button" data-p="full">Layar penuh (F)</button><button type="button" data-p="x">Tutup (Esc)</button></div>
    <div class="proj-bar"><span></span></div>`;
  const img = $('.proj-img', el);
  // Slide baru ditampilkan hanya setelah gambarnya selesai dimuat; slide sebelumnya tetap tampak (tidak ada layar kosong).
  // Bila gagal dimuat, dicoba ulang sekali lalu ditampilkan pesan yang jelas.
  const load = (src, tries = 0) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => (im.decode ? im.decode().catch(() => {}).then(() => res(src)) : res(src));
    im.onerror = () => (tries < 1 ? setTimeout(() => load(src, tries + 1).then(res, rej), 400) : rej(new Error('gagal')));
    im.src = src;
  });
  let seq = 0;
  const draw = () => {
    const s = slides[i];
    const my = ++seq;
    const src = BASE + deck.id + '/' + s.file;
    el.classList.remove('failed'); el.classList.add('loading'); $('.proj-msg', el).textContent = 'Memuat slide…';
    load(src).then(() => { if (my !== seq) return; img.src = src; img.alt = s.judul; el.classList.remove('loading', 'failed'); })
      .catch(() => { if (my === seq) { el.classList.remove('loading'); el.classList.add('failed'); $('.proj-msg', el).textContent = 'Gagal memuat slide. Periksa koneksi lalu tekan panah lagi.'; } });
    $('.proj-count', el).textContent = `${i + 1} / ${slides.length} · ${s.judul}`;
    if (!el.classList.contains('failed')) $('.proj-msg', el).textContent = 'Memuat slide…';
    $('.proj-notes p', el).textContent = s.catatan || '(tidak ada catatan)';
    $('.proj-bar span', el).className = 'w' + Math.round(((i + 1) / slides.length) * 20) * 5;
    [1, 2].forEach((k) => { const nx = slides[i + k]; if (nx) { const pre = new Image(); pre.src = BASE + deck.id + '/' + nx.file; } });
  };
  const go = (n) => { i = Math.max(0, Math.min(slides.length - 1, n)); draw(); };
  const close = () => {
    document.removeEventListener('keydown', onKey);
    clearTimeout(idleT);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    el.remove(); document.body.classList.remove('proj-open');
  };
  const onKey = (e) => {
    const k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown' || k === ' ' || k === 'Enter') { e.preventDefault(); go(i + 1); }
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') { e.preventDefault(); go(i - 1); }
    else if (k === 'Home') go(0);
    else if (k === 'End') go(slides.length - 1);
    else if (k === 'Escape') close();
    else if (k === 'f' || k === 'F') fullscreen(el);
    else if (k === 'b' || k === 'B' || k === '.') { black = !black; $('.proj-black', el).classList.toggle('hidden', !black); }
    else if (k === 'n' || k === 'N') { notes = !notes; $('.proj-notes', el).classList.toggle('hidden', !notes); }
  };
  document.addEventListener('keydown', onKey);
  const wake = () => { el.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => el.classList.add('idle'), 3000); };
  el.addEventListener('mousemove', wake);
  el.addEventListener('click', (e) => {
    wake();
    const b = e.target.closest('[data-p]');
    if (b) {
      const a = b.dataset.p;
      if (a === 'prev') go(i - 1); else if (a === 'next') go(i + 1); else if (a === 'x') close();
      else if (a === 'full') fullscreen(el);
      else if (a === 'notes') { notes = !notes; $('.proj-notes', el).classList.toggle('hidden', !notes); }
      return;
    }
    if (e.target.closest('.proj-ui')) return;
    const x = e.clientX / el.clientWidth;
    go(x < 0.3 ? i - 1 : i + 1);
  });
  let sx = null;
  el.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 50) go(dx < 0 ? i + 1 : i - 1);
  }, { passive: true });
  draw(); wake();
  fullscreen(el);
}

function playVideo(id, title) {
  const el = shell();
  el.classList.add('proj-video');
  el.innerHTML = `<iframe class="proj-frame" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?rel=0&modestbranding=1" title="${esc(title || 'Video materi')}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen></iframe>
    <div class="proj-ui"><span class="proj-count">${esc(title || 'Video materi')}</span><span class="spacer"></span><button type="button" data-p="full">Layar penuh</button><button type="button" data-p="x">Tutup (Esc)</button></div>`;
  const close = () => { document.removeEventListener('keydown', onKey); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); el.remove(); document.body.classList.remove('proj-open'); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  let idleT = null;
  const wake = () => { el.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => el.classList.add('idle'), 3000); };
  el.addEventListener('mousemove', wake);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]');
    if (!b) return;
    if (b.dataset.p === 'x') close(); else fullscreen(el);
  });
  wake();
}

