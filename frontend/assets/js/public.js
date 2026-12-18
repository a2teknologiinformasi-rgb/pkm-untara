/*!
 * PKM-UNTARA Management System
 * Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * No permission is granted to reproduce, redistribute, commercially exploit, or claim authorship of this project
 * without prior written permission from the copyright holder, except as otherwise permitted by applicable law.
 */
/**
 * public.js — Situs publik (tanpa login). Hanya konten yang disetujui; tanpa data pribadi peserta.
 * Halaman: beranda, tim, informasi, materi & video, kuis, galeri, evaluasi, verifikasi sertifikat, laporan, kontak.
 */
import { api, apiUrl } from './api.js';
import { esc, longDate, youtubeId, toast, dateTime, errorText, icon } from './ui.js';
import { registerSW } from './pwa.js';
import { creditFooter, aboutHtml, fillCopyright } from './brand.js';
import { renderQuestionForm, readAnswers } from './views/edukasi.js';
import { gamePage } from './game-player.js';
import { matchGame, scrambleGame, truthGame } from './minigames.js';

const el = (id) => document.getElementById(id);
const PAGES = [
  ['beranda', 'Beranda'], ['tim', 'Tim pelaksana'], ['informasi', 'Informasi kegiatan'], ['materi', 'Materi & video'],
  ['game', 'Main game'], ['kuis', 'Kuis & permainan'], ['galeri', 'Dokumentasi'], ['evaluasi', 'Evaluasi'], ['sertifikat', 'Cek sertifikat'], ['laporan', 'Laporan'], ['kontak', 'Kontak'], ['tentang', 'Tentang sistem']
];
let content = null;      // konten publik terbaru di memori
let fresh = null;        // janji pengambilan konten dari server (sekali per kunjungan)
const CACHE_KEY = 'pkm.pubContent';
// Halaman yang tidak butuh konten publik untuk tampil (datanya diambil sendiri atau statis).
const STATIC_PAGES = ['game', 'sertifikat', 'evaluasi', 'tentang'];
// Halaman tanpa isian pengguna: aman digambar ulang saat konten terbaru datang.
const REDRAW_PAGES = ['beranda', 'tim', 'informasi', 'materi', 'galeri', 'laporan', 'kontak'];

const thumb = (id) => `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w1000`;
const driveView = (id) => `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;

/** Konten terakhir yang tersimpan di perangkat (ditampilkan langsung, lalu diperbarui dari server). */
function cached() {
  try { const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); return c && c.data && c.data.settings ? c.data : null; } catch { return null; }
}

/** Ambil konten dari server sekali per kunjungan; dipanggil sedini mungkin agar berjalan paralel dengan render. */
function fetchFresh() {
  if (fresh) return fresh;
  if (!apiUrl()) { fresh = Promise.reject(new Error('Situs sedang disiapkan.')); fresh.catch(() => {}); return fresh; }
  fresh = api('public.content', {}, { token: null }).then((data) => {
    const changed = !content || JSON.stringify(content) !== JSON.stringify(data);
    content = data;
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), data })); } catch { /* penyimpanan penuh: abaikan */ }
    return { data, changed };
  });
  fresh.catch(() => {});
  return fresh;
}

function applyHeader(c) {
  const nama = c.settings.nama_sistem || 'PKM-UNTARA';
  document.title = c.settings.judul_kegiatan ? `${c.settings.judul_kegiatan} · ${nama}` : `${nama} · Pengabdian Kepada Masyarakat ${c.settings.perguruan_tinggi || 'Universitas Tangerang Raya'}`;
  el('p-nama').textContent = nama;
}

/** Kerangka halaman saat konten belum pernah dimuat di perangkat ini: judul langsung tampil, isi berupa skeleton kecil. */
function placeholder(page) {
  const label = (PAGES.find(([id]) => id === page) || [])[1] || 'PKM-UNTARA';
  const lines = '<div class="skeleton"></div><div class="skeleton short"></div><div class="skeleton"></div>';
  if (page !== 'beranda') return section(label, lines);
  return `<section class="hero"><div class="hero-deco" aria-hidden="true"></div><div class="inner hero-grid">
    <div class="hero-copy" aria-busy="true"><div class="skeleton on-dark short"></div><div class="skeleton on-dark tall-line"></div><div class="skeleton on-dark"></div>
      <div class="btn-row hero-cta"><a class="btn accent" href="#/game">${icon('game')}Main game</a><a class="btn glass" href="#/materi">${icon('book')}Lihat materi</a></div></div>
    <div class="hero-logo"><img src="assets/img/logo-pkm-untara.png" alt="" width="260" height="260"></div></div></section>` +
    section('Jelajahi', exploreHtml(null), 'Untuk peserta & pengunjung');
}

function nav(active) {
  el('p-nav').innerHTML = PAGES.map(([id, l]) => `<a href="#/${id}" class="${id === active ? 'active' : ''}">${esc(l)}</a>`).join('');
  const a = el('p-nav').querySelector('.active');
  if (a) a.scrollIntoView({ block: 'nearest', inline: 'center' });
}

function hero(s) {
  const facts = [[ 'calendar', s.tanggal_kegiatan ? longDate(s.tanggal_kegiatan) : 'Tanggal belum ditetapkan'], ['school', s.mitra], ['pin', s.lokasi_mitra]].filter((f) => f[1]);
  return `<section class="hero"><div class="hero-deco" aria-hidden="true"></div><div class="inner hero-grid">
    <div class="hero-copy">
      <p class="eyebrow"><img class="hero-logo-sm" src="assets/img/logo-mark.png" alt="" width="40" height="40">${esc([s.program_studi, s.kelas ? 'Kelas ' + s.kelas : '', s.perguruan_tinggi].filter(Boolean).join(' · '))}</p>
      <h1>${esc(s.judul_kegiatan || 'Judul kegiatan belum ditetapkan')}</h1>
      ${s.tema_kegiatan ? `<p class="tema">Tema: ${esc(s.tema_kegiatan)}</p>` : '<p class="tema">Pengabdian Kepada Masyarakat — Universitas Tangerang Raya</p>'}
      <div class="facts">${facts.map(([ico, f]) => `<span class="fact">${icon(ico)}${esc(f)}</span>`).join('')}</div>
      <div class="btn-row hero-cta"><a class="btn accent" href="#/game">${icon('game')}Main game</a><a class="btn glass" href="#/materi">${icon('book')}Lihat materi</a></div>
    </div>
    <div class="hero-logo"><img src="assets/img/logo-pkm-untara.png" alt="Logo PKM-UNTARA, Pengabdian Kepada Masyarakat Universitas Tangerang Raya" width="260" height="260" fetchpriority="high"></div>
  </div></section>`;
}

const section = (title, html, eyebrow = '') => `<section class="pub-section"><div class="inner">${eyebrow ? `<p class="sec-eyebrow">${esc(eyebrow)}</p>` : ''}<h2 class="sec-title">${esc(title)}</h2>${html}</div></section>`;

const EXPLORE = [
  ['materi', 'book', 'Materi & video', 'Bahan edukasi yang sudah disetujui panitia.'],
  ['game', 'game', 'Main game', 'Gabung kuis live dengan PIN dari pembawa acara.'],
  ['kuis', 'star', 'Kuis & permainan', 'Latihan mandiri: kuis, pasangkan, susun kata.'],
  ['galeri', 'camera', 'Dokumentasi', 'Foto dan video kegiatan.'],
  ['evaluasi', 'clipboard', 'Evaluasi', 'Beri masukan untuk kegiatan ini.'],
  ['sertifikat', 'award', 'Cek sertifikat', 'Pastikan keaslian sertifikat lewat QR.']
];

function exploreHtml(c) {
  const open = !!(c && c.evaluasiDibuka);
  return `<div class="explore">${EXPLORE.map(([id, ico, t, d]) => `<a class="explore-card${id === 'evaluasi' && open ? ' is-open' : ''}" href="#/${id}"><span class="ex-ico">${icon(ico)}</span><strong>${esc(t)}</strong><span>${esc(id === 'evaluasi' && open ? 'Formulir sedang dibuka — isi sekarang.' : d)}</span>${icon('arrow')}</a>`).join('')}</div>`;
}

const VIEWS = {
  beranda(c) {
    const s = c.settings;
    const info = [['book', 'Mata kuliah', s.mata_kuliah], ['user', 'Dosen pengampu', s.dosen_pengampu], ['school', 'Program studi', s.program_studi], ['users', 'Kelas pelaksana', s.kelas],
      ['org', 'Mitra', s.mitra], ['pin', 'Lokasi', s.lokasi_mitra]].filter((r) => r[2]);
    return hero(s) +
      section('Tentang kegiatan', `<div class="about-grid"><div class="about-text card"><h3>${icon('target')}Tujuan</h3><p class="${s.tujuan_kegiatan ? '' : 'muted'} mb-0">${esc(s.tujuan_kegiatan || 'Tujuan kegiatan akan diumumkan.')}</p>
        ${s.penyelenggara ? `<p class="small muted mt-16 mb-0">Diselenggarakan oleh ${esc(s.penyelenggara)}.</p>` : ''}</div>
        <div class="info-grid">${info.map(([ico, k, v]) => `<div class="info-card"><span class="info-ico">${icon(ico)}</span><div><small>${esc(k)}</small><strong>${esc(v)}</strong></div></div>`).join('')}</div></div>`, 'Profil kegiatan') +
      section('Jelajahi', exploreHtml(c), 'Untuk peserta & pengunjung');
  },
  tim(c) {
    const inti = (c.inti || []).length ? `<div class="org-card head inti mb-12"><h3>Pengurus inti</h3>${c.inti.map((m) => `<div class="small"><strong>${esc(m.jabatan)}</strong> · ${esc(m.nama)}</div>`).join('')}</div>` : '';
    return section('Tim pelaksana', (c.struktur.length || inti) ? inti + `<div class="org">${c.struktur.map((d) => `<div class="org-card"><h3>${esc(d.nama)}</h3>
      ${d.koordinator ? `<div class="small muted">Koordinator: ${esc(d.koordinator)}</div>` : ''}
      ${d.anggota.map((m) => `<div class="small">${esc(m.nama)}${m.jabatan ? ' · ' + esc(m.jabatan) : ''}</div>`).join('')}</div>`).join('')}</div>` : '<p class="muted">Struktur panitia akan diumumkan.</p>');
  },
  informasi(c) {
    return section('Informasi kegiatan', `${c.rundown.length ? `<h3>Susunan acara</h3><div class="table-wrap"><table class="data"><thead><tr><th>Waktu</th><th>Agenda</th><th>Lokasi</th></tr></thead><tbody>
      ${c.rundown.map((r) => `<tr><td>${esc(r.mulai)}–${esc(r.selesai)}</td><td>${esc(r.agenda)}</td><td>${esc(r.lokasi || '')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Susunan acara akan diumumkan.</p>'}
      ${c.agenda.length ? `<h3 class="mt-16">Agenda</h3><ul class="list">${c.agenda.map((a) => `<li class="list-item"><div class="title">${esc(a.judul)}</div><div class="meta">${esc(dateTime(a.mulai))}${a.lokasi ? ' · ' + esc(a.lokasi) : ''}</div>${a.deskripsi ? `<div class="small">${esc(a.deskripsi)}</div>` : ''}</li>`).join('')}</ul>` : ''}`);
  },
  materi(c) {
    return section('Materi & video edukasi', c.materi.length ? c.materi.map((m) => `<article class="card"><h3>${esc(m.judul)}</h3>${m.kategori ? `<span class="badge info">${esc(m.kategori)}</span>` : ''}
      ${m.tujuan ? `<p class="small mt-8"><strong>Tujuan:</strong> ${esc(m.tujuan)}</p>` : ''}
      ${m.isi ? `<div class="small">${esc(m.isi).replace(/\n/g, '<br>')}</div>` : ''}
      ${youtubeId(m.youtube_url) ? `<div class="video mt-8"><iframe src="https://www.youtube-nocookie.com/embed/${esc(youtubeId(m.youtube_url))}" title="${esc(m.judul)}" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>` : ''}
      ${m.file_id ? `<p class="mt-8 mb-0"><a class="btn secondary small" href="${driveView(m.file_id)}" target="_blank" rel="noopener">Buka berkas materi</a></p>` : ''}
      ${m.referensi ? `<p class="small muted mt-8 mb-0">Referensi: ${esc(m.referensi)}</p>` : ''}</article>`).join('') : '<p class="muted">Materi akan dipublikasikan setelah disetujui.</p>');
  },
  kuis(c) {
    return section('Kuis & permainan latihan', c.kuis.length ? `<p class="small muted">Latihan mandiri tanpa akun. Nilai dan rekor hanya tersimpan di HP Anda. Untuk game bersama dengan papan peringkat, buka <a href="#/game">Main game</a>.</p>
      <div class="field"><label for="kb">Bank soal</label><select id="kb">${c.kuis.map((b) => `<option value="${esc(b.bank)}">${esc(b.bank)} (${b.jumlah} soal)</option>`).join('')}</select></div>
      <div class="mg-modes">${[['kuis', 'Kuis', 'Pilihan ganda + pembahasan'], ['pasang', 'Pasangkan', 'Cocokkan soal dan jawaban'], ['susun', 'Susun kata', 'Susun huruf acak'], ['bs', 'Benar/Salah kilat', '60 detik, sebanyak-banyaknya']]
        .map(([id, t, d]) => `<button class="mg-mode" data-mode="${id}"><strong>${t}</strong><span>${d}</span></button>`).join('')}</div><div id="quiz" class="mt-16"></div>` : '<p class="muted">Kuis belum tersedia.</p>');
  },
  game() {
    return section('Main game', '<div id="gm"><div class="skeleton"></div></div>');
  },
  galeri(c) {
    return section('Dokumentasi', c.galeri.length ? `<div class="gallery">${c.galeri.map((g) => g.file_id
      ? `<a href="${driveView(g.file_id)}" target="_blank" rel="noopener"><img src="${thumb(g.file_id)}" alt="${esc(g.keterangan || g.kategori)}" loading="lazy" referrerpolicy="no-referrer"></a>`
      : `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${esc(youtubeId(g.youtube_url))}" title="${esc(g.keterangan || 'Video')}" loading="lazy" allowfullscreen></iframe></div>`).join('')}</div>`
      : '<p class="muted">Dokumentasi akan dipublikasikan setelah kegiatan dan setelah izin publikasi diperiksa.</p>');
  },
  evaluasi() { return section('Evaluasi kegiatan', '<div id="ev"><div class="skeleton"></div></div>'); },
  sertifikat() {
    return section('Cek keaslian sertifikat', `<p class="small muted">Pindai QR pada sertifikat, atau masukkan nomor sertifikat dan kode verifikasi.</p>
      <form id="vf" class="card"><div class="field"><label for="vno">Nomor sertifikat</label><input id="vno" required placeholder="001/SERT-PESERTA/PKM-UNTARA/3A2/…"></div>
      <div class="field"><label for="vk">Kode verifikasi</label><input id="vk" required maxlength="8" autocapitalize="characters" placeholder="8 karakter"></div>
      <button class="btn block" type="submit">Periksa</button></form><div id="vr"></div>`);
  },
  laporan(c) {
    return section('Laporan', c.laporan.length ? `<ul class="list">${c.laporan.map((l) => `<li class="list-item"><div class="title">${esc(l.nama)}</div><div class="meta">${esc(l.kategori)}${l.tanggal ? ' · ' + esc(l.tanggal) : ''}</div>
      <a class="btn secondary small mt-8" href="${driveView(l.file_id)}" target="_blank" rel="noopener">Buka</a></li>`).join('')}</ul>` : '<p class="muted">Laporan akan dipublikasikan setelah disetujui.</p>');
  },
  tentang() {
    return `<section class="pub-section"><div class="inner">${aboutHtml({ titleTag: 'h2' })}</div></section>`;
  },
  kontak(c) {
    const s = c.settings;
    return section('Kontak', `<dl class="kv"><dt>Penyelenggara</dt><dd>${esc(s.penyelenggara || s.nama_sistem || '')}</dd><dt>Perguruan tinggi</dt><dd>${esc(s.perguruan_tinggi || '')}</dd>
      <dt>Mitra</dt><dd>${esc(s.mitra || '')}</dd><dt>Lokasi</dt><dd>${esc(s.lokasi_mitra || '')}</dd>${s.kontak_publik ? `<dt>Kontak</dt><dd>${esc(s.kontak_publik)}</dd>` : ''}</dl>
      <p class="mt-16"><a class="btn secondary" href="app/">Masuk panitia</a></p>`);
  }
};

async function startMini(mode) {
  const bank = el('kb').value;
  const box = el('quiz');
  document.querySelectorAll('.mg-mode').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
  box.onclick = null;
  box.innerHTML = '<div class="skeleton"></div>';
  let qs;
  try { qs = await api('quiz.practice', { bank }, { token: null }); } catch (e) { box.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; return; }
  if (mode === 'pasang') return matchGame(box, qs, bank);
  if (mode === 'susun') return scrambleGame(box, qs, bank);
  if (mode === 'bs') return truthGame(box, qs, bank);
  return quiz(box, qs, bank);
}

async function quiz(box, qs, bank) {
  let i = 0, score = 0, total = 0;
  const show = () => {
    if (i >= qs.length) { box.innerHTML = `<div class="card center"><div class="ring">${score}/${total}</div><p>Poin latihan Anda.</p><button class="btn" data-again>Ulangi</button></div>`; return; }
    const q = qs[i];
    box.innerHTML = `<div class="card"><p class="small muted">Soal ${i + 1} dari ${qs.length}</p><h3>${esc(q.pertanyaan)}</h3>
      ${q.opsi.map((o, k) => `<button class="quiz-opt" data-k="${k + 1}">${esc(o)}</button>`).join('')}<div id="qx"></div></div>`;
  };
  box.onclick = (e) => {
    const b = e.target.closest('[data-k]');
    const nx = e.target.closest('[data-next]');
    if (nx) { i++; show(); return; }
    if (e.target.closest('[data-again]')) { i = 0; score = 0; total = 0; show(); return; }
    if (!b || box.querySelector('.correct')) return;
    const q = qs[i];
    total += q.poin;
    const right = Number(b.dataset.k) === q.kunci;
    if (right) score += q.poin;
    box.querySelectorAll('[data-k]').forEach((x) => { if (Number(x.dataset.k) === q.kunci) x.classList.add('correct'); });
    if (!right) b.classList.add('wrong');
    el('qx').innerHTML = `<div class="alert ${right ? 'ok' : 'err'} mt-8">${right ? 'Benar!' : 'Belum tepat.'}${q.pembahasan ? ' ' + esc(q.pembahasan) : ''}</div><button class="btn" data-next>Lanjut</button>`;
  };
  show();
}

async function evaluasi() {
  const box = el('ev');
  const f = await api('evaluation.public', {}, { token: null });
  if (!f.open) { box.innerHTML = '<p class="muted">Formulir evaluasi belum dibuka. Silakan kembali saat kegiatan berlangsung.</p>'; return; }
  if (localStorage.getItem('pkm.evDone.' + f.id)) { box.innerHTML = '<div class="alert ok">Terima kasih, evaluasi dari perangkat ini sudah tersimpan.</div>'; return; }
  box.innerHTML = `<form id="evf" class="card"><h3>${esc(f.judul)}</h3>${f.anonim ? '<p class="small muted">Jawaban anonim. Nama boleh dikosongkan.</p>' : ''}
    ${renderQuestionForm(f.pertanyaan)}<div class="field"><label for="ev-n">Nama ${f.anonim ? '(opsional)' : '*'}</label><input id="ev-n" ${f.anonim ? '' : 'required'}></div>
    <button class="btn block" type="submit">Kirim evaluasi</button></form>`;
  el('evf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    try {
      const r = await api('evaluation.submit', { form_id: f.id, jawaban: readAnswers(e.target, f.pertanyaan), nama: el('ev-n').value }, { token: null });
      localStorage.setItem('pkm.evDone.' + f.id, '1');
      box.innerHTML = `<div class="alert ok">${esc(r.message)}</div>`;
    } catch (err) {
      if (err.code === 'CONFLICT') { localStorage.setItem('pkm.evDone.' + f.id, '1'); box.innerHTML = `<div class="alert ok">${esc(err.message)}</div>`; }
      else { toast(errorText(err), 'err'); btn.disabled = false; }
    }
  });
}

async function verify(no, k) {
  const out = el('vr');
  out.innerHTML = '<div class="skeleton"></div>';
  try {
    const r = await api('certificates.verify', { no, k }, { token: null });
    out.innerHTML = r.nama ? `<div class="card ${r.valid ? 'cert-ok' : 'cert-bad'}"><h3>${r.valid ? 'Sertifikat SAH' : 'Sertifikat TIDAK berlaku'}</h3><p>${esc(r.message)}</p>
      <dl class="kv"><dt>Nama</dt><dd>${esc(r.nama)}</dd><dt>Sebagai</dt><dd>${esc(r.jenis)}</dd><dt>Nomor</dt><dd class="mono">${esc(r.nomor)}</dd>
      <dt>Kegiatan</dt><dd>${esc(r.judul || '-')}</dd>${r.tanggal ? `<dt>Tanggal</dt><dd>${esc(longDate(r.tanggal))}</dd>` : ''}${r.penyelenggara ? `<dt>Penyelenggara</dt><dd>${esc(r.penyelenggara)}</dd>` : ''}</dl></div>`
      : `<div class="alert err">${esc(r.message)}</div>`;
  } catch (e) { out.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; }
}

let routeSeq = 0;

/** Pasang perilaku halaman setelah HTML-nya digambar. */
function mount(page, query, main) {
  if (page === 'evaluasi') evaluasi().catch((e) => { el('ev').innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; });
  main.onclick = page === 'kuis' ? (e) => { const b = e.target.closest('[data-mode]'); if (b) startMini(b.dataset.mode); } : null;
  if (page === 'game') gamePage(el('gm'), query).catch((e) => { el('gm').innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; });
  if (page === 'sertifikat') {
    const p = new URLSearchParams(query || '');
    el('vf').addEventListener('submit', (e) => { e.preventDefault(); verify(el('vno').value.trim(), el('vk').value.trim()); });
    if (p.get('no') && p.get('k')) { el('vno').value = p.get('no'); el('vk').value = p.get('k'); verify(p.get('no'), p.get('k')); }
  }
}

function draw(page, query, c, animate) {
  const main = el('p-main');
  main.innerHTML = VIEWS[page](c);
  if (animate) { main.classList.remove('page-enter'); void main.offsetWidth; main.classList.add('page-enter'); }
  mount(page, query, main);
}

/**
 * Rute situs publik. Prinsip cepat tampil:
 *  1. Halaman statis (game, cek sertifikat, evaluasi, tentang) langsung digambar tanpa menunggu konten.
 *  2. Halaman berdata digambar dari konten tersimpan di perangkat bila ada, lalu diperbarui diam-diam dari server.
 *  3. Kunjungan pertama: judul + skeleton kecil langsung tampil, isi menyusul.
 */
async function route() {
  const seq = ++routeSeq;
  const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
  const page = PAGES.some(([id]) => id === path) ? path : 'beranda';
  nav(page);
  const main = el('p-main');
  window.scrollTo(0, 0);
  const have = content || cached();
  if (have) { content = content || have; applyHeader(have); }
  if (STATIC_PAGES.includes(page)) {
    draw(page, query, have, true);
    fetchFresh().then((r) => { if (seq === routeSeq) applyHeader(r.data); }).catch(() => {});
    return;
  }
  if (have) draw(page, query, have, true);
  else { main.innerHTML = placeholder(page); main.classList.remove('page-enter'); void main.offsetWidth; main.classList.add('page-enter'); }
  try {
    const r = await fetchFresh();
    if (seq !== routeSeq) return;           // pengguna sudah pindah halaman
    applyHeader(r.data);
    const quizStarted = page === 'kuis' && el('quiz') && el('quiz').innerHTML.trim();
    if (!have || (r.changed && (REDRAW_PAGES.includes(page) || (page === 'kuis' && !quizStarted)))) draw(page, query, r.data, !have);
  } catch (e) {
    if (seq !== routeSeq) return;
    if (!have) main.innerHTML = section('PKM-UNTARA', `<div class="alert warn">${esc(e.message || 'Informasi belum bisa dimuat. Coba lagi nanti.')}</div>`);
  }
}

window.addEventListener('hashchange', route);
el('p-credit').innerHTML = creditFooter('pub', '#/tentang');
fillCopyright();
fetchFresh();   // mulai ambil konten sedini mungkin, paralel dengan render pertama
route();
// Service worker didaftarkan setelah halaman tampil agar tidak bersaing dengan render awal.
if (document.readyState === 'complete') registerSW('./sw.js'); else window.addEventListener('load', () => registerSW('./sw.js'), { once: true });
