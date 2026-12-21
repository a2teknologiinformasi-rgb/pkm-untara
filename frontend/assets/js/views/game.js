/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Game & undian (panitia): buat game kuis live (gaya Kahoot) atau mandiri (gaya Quizizz),
 * layar pembawa acara untuk proyektor, hasil & peringkat, serta Roda undian peserta.
 */
import { api } from '../api.js';
import { esc, $, $$, toast, busy, openDialog, confirmDialog, errorText, tabs, dateTime, badge } from '../ui.js';
import { openLampiran, kopLampiran, kakiLampiran, formalTable } from '../print.js';
import { SOAL_PROPOSAL, BANK_PRE_POST } from './soal-proposal.js';
import { qrMatrix } from '../../vendor/qrcode.js';
import { optionTiles, playUrl, boardList, podium, wClass, liveBoard, snapBoard, playBoard, confetti } from '../game-ui.js';

export async function game(main, ctx) {
  const list = [{ id: 'kuis', label: 'Game kuis' }, { id: 'roda', label: 'Roda undian' }];
  let active = sessionStorage.getItem('pkm.tabGame') || 'kuis';
  main.innerHTML = `<div class="page-head"><div><h1>Game & undian</h1><p class="muted small">Kuis interaktif dengan papan peringkat untuk peserta, dimainkan dari HP lewat situs publik. Tampilkan layar pembawa acara di proyektor.</p></div></div>
    ${tabs(list, active)}<div id="tab"></div>`;
  const show = async (id) => {
    sessionStorage.setItem('pkm.tabGame', id);
    $$('.tab', main).forEach((t) => t.classList.toggle('active', t.dataset.tab === id));
    const old = $('#tab', main); const box = old.cloneNode(false); old.replaceWith(box);
    box.innerHTML = '<div class="skeleton"></div>';
    try { if (id === 'roda') await wheelTab(box); else await gameTab(box, ctx); } catch (e) { box.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; }
  };
  $$('.tab', main).forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
  await show(active);
}

// ====================================================================== daftar & buat game
async function gameTab(box, ctx) {
  const [sessions, soal, pub] = await Promise.all([api('game.list'), api('crud.list', { entity: 'soal' }), api('settings.public')]);
  const banks = {};
  const latihan = {};
  soal.forEach((q) => { banks[q.bank] = (banks[q.bank] || 0) + 1; if (q.jenis === 'Latihan') latihan[q.bank] = (latihan[q.bank] || 0) + 1; });
  const bankNames = Object.keys(banks).sort();
  box.innerHTML = `
    <section class="card"><h2>Buat game baru</h2>
      ${bankNames.length ? `<form id="gf">
        <div class="field"><label for="g-p">Jenis game</label><select id="g-p"><option value="cerdas">Cerdas cermat (Live, pemain cukup nama)</option><option value="pre">Pre-test (Mandiri, pemain pakai nomor peserta)</option><option value="post">Post-test (Mandiri, pemain pakai nomor peserta)</option><option value="lain">Lainnya (atur sendiri)</option></select>
          <div class="hint">Pre-test dan Post-test memakai nomor peserta (contoh A-012) supaya nilainya terhubung ke peserta. Nomor didapat dari registrasi hari-H.</div></div>
        <div class="field"><label for="g-j">Judul game</label><input id="g-j" maxlength="100" placeholder="Contoh: Cerdas Cermat Kebangsaan"></div>
        <div class="grid two">
          <div class="field"><label for="g-b">Bank soal</label><select id="g-b">${bankNames.length > 1 ? `<option value="*">Semua bank (${soal.length} soal)</option>` : ''}${bankNames.map((b) => `<option value="${esc(b)}">${esc(b)} (${banks[b]} soal)</option>`).join('')}</select><div class="hint" id="g-bh"></div></div>
          <div class="field"><label for="g-m">Mode</label><select id="g-m"><option value="live">Live: semua bersamaan, dipandu MC</option><option value="mandiri">Mandiri: kerjakan sendiri-sendiri</option></select></div>
          <div class="field"><label for="g-d">Waktu per soal</label><select id="g-d">${[10, 15, 20, 30, 45, 60].map((d) => `<option ${d === 20 ? 'selected' : ''} value="${d}">${d} detik</option>`).join('')}</select></div>
          <div class="field"><label for="g-n">Jumlah soal maksimal</label><input id="g-n" type="number" min="1" max="50" value="10" inputmode="numeric"><div class="hint">Bila bank punya lebih sedikit soal, yang dipakai sebanyak soal yang ada.</div></div>
          <div class="field"><label for="g-i">Peserta masuk dengan</label><select id="g-i"><option value="bebas">Nama panggilan saja</option><option value="nomor">Nomor peserta (nilai tersambung ke peserta)</option></select></div>
          <div class="field"><label class="check"><input type="checkbox" id="g-a" checked> Acak urutan soal</label></div>
        </div>
        <button class="btn" type="submit">Buat game & buka layar</button></form>`
        : '<div class="alert info">Belum ada soal. Tambahkan di menu <a href="#/materi">Materi & kuis → Bank soal</a> (semua jenis bank soal bisa dipakai untuk game).</div>'}
    </section>
    <section class="card"><h2>Soal pre-test dan post-test</h2>
      <p class="small muted">${banks[BANK_PRE_POST] ? `Bank "${esc(BANK_PRE_POST)}" sudah ada (${banks[BANK_PRE_POST]} soal). Pre-test dan Post-test memakai bank yang sama.` : 'Isi 12 soal dari Proposal (Lampiran 2 bagian D) ke bank soal. Pemateri wajib mencocokkan soal nomor 9, 10, dan 12 dengan teks resmi UUD 1945 sebelum dipakai.'}</p>
      ${banks[BANK_PRE_POST] ? '' : '<button class="btn secondary" type="button" id="seed-soal">Isi 12 soal dari proposal</button>'}</section>
    <section class="card"><h2>Bandingkan pre-test dan post-test</h2>
      ${sessions.filter((x) => x.status === 'selesai').length >= 2 ? `<p class="small muted">Pilih game pre-test dan post-test yang sudah selesai. Peserta dicocokkan lewat nomor peserta, jadi kedua game harus memakai cara masuk "Nomor peserta".</p>
      <div class="grid two"><div class="field"><label for="cp-a">Pre-test</label><select id="cp-a">${sessions.filter((x) => x.status === 'selesai').map((x) => `<option value="${esc(x.id)}">${esc(x.judul)} · ${esc(dateTime(x.created_at))}</option>`).join('')}</select></div>
      <div class="field"><label for="cp-b">Post-test</label><select id="cp-b">${sessions.filter((x) => x.status === 'selesai').map((x, i) => `<option value="${esc(x.id)}" ${i === 0 ? 'selected' : ''}>${esc(x.judul)} · ${esc(dateTime(x.created_at))}</option>`).join('')}</select></div></div>
      <button class="btn secondary" type="button" id="cp-go">Bandingkan</button><div id="cp-out" class="mt-8"></div>`
        : '<p class="small muted">Tersedia setelah ada dua game yang selesai (pre-test dan post-test).</p>'}</section>
    <section class="card"><h2>Riwayat game</h2><ul class="list" id="gl">${sessions.map((s) => `<li class="list-item" data-id="${esc(s.id)}">
      <div class="row"><span class="title">${esc(s.judul)}</span>${badge(s.status === 'selesai' ? 'Selesai' : s.status === 'lobby' ? 'Menunggu pemain' : 'Berjalan')}</div>
      <div class="meta">PIN ${esc(s.pin)} · ${s.mode === 'live' ? 'Live' : 'Mandiri'} · ${esc(s.bank)} · ${s.jumlah_soal} soal${s.jumlah_pemain ? ' · ' + s.jumlah_pemain + ' pemain' : ''} · ${esc(dateTime(s.created_at))}</div>
      ${s.juara && s.juara.length ? `<div class="meta">Juara: ${s.juara.map((j, i) => `${i + 1}. ${esc(j.nama)} (${Number(j.skor).toLocaleString('id-ID')})`).join(' · ')}</div>` : ''}
      <div class="actions">${s.status !== 'selesai' ? '<button class="btn small" data-open>Buka layar</button>' : '<button class="btn secondary small" data-res>Hasil lengkap</button>'}</div></li>`).join('') || '<li class="empty">Belum ada game.</li>'}</ul></section>`;
  const f = $('#gf', box);
  const bankHint = () => {
    const b = $('#g-b', box).value; const n = b === '*' ? Object.values(latihan).reduce((x, y) => x + y, 0) : (latihan[b] || 0);
    $('#g-bh', box).innerHTML = n ? `<span class="warn-t">${n} soal berjenis Latihan: soal dan kuncinya terlihat publik di halaman Kuis & permainan. Untuk game berhadiah, pakai jenis Pre-test/Post-test.</span>` : (b === '*' ? 'Semua soal dari semua bank dicampur, lalu diacak.' : 'Soal bank ini tidak tampil di latihan publik.');
  };
  if (f) { bankHint(); $('#g-b', box).addEventListener('change', bankHint); }
  if (f) {
    const preset = () => {
      const p = $('#g-p', box).value; if (p === 'lain') return;
      const pre = p === 'pre' || p === 'post';
      $('#g-m', box).value = pre ? 'mandiri' : 'live';
      $('#g-i', box).value = pre ? 'nomor' : 'bebas';
      $('#g-d', box).value = pre ? '30' : '20';
      $('#g-n', box).value = pre ? '12' : '10';
      if (!$('#g-j', box).value || /^(Pre-test|Post-test|Cerdas cermat)/.test($('#g-j', box).value)) $('#g-j', box).value = p === 'pre' ? 'Pre-test' : p === 'post' ? 'Post-test' : p === 'cerdas' ? 'Cerdas cermat' : '';
      if (pre && banks[BANK_PRE_POST]) $('#g-b', box).value = BANK_PRE_POST;
      bankHint();
    };
    $('#g-p', box).addEventListener('change', preset);
    $('#g-p', box).value = 'cerdas'; preset();
  }
  if (f) f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const done = busy(e.submitter, 'Membuat…');
    try {
      const r = await api('game.create', { judul: $('#g-j', box).value, bank: $('#g-b', box).value, mode: $('#g-m', box).value, durasi: $('#g-d', box).value, maks: $('#g-n', box).value, identitas: $('#g-i', box).value, acak: $('#g-a', box).checked });
      if (r.peringatan) toast(r.peringatan, 'warn');
      openHost(r.st.id, pub.url_situs, () => gameTab(box, ctx));
    } catch (err) { toast(errorText(err), 'err'); }
    done();
  });
  const cpGo = $('#cp-go', box);
  if (cpGo) {
    const sel = $$('#cp-a option', box); if (sel.length > 1) $('#cp-a', box).value = sel[sel.length - 1].value; // terlama = pre-test
    cpGo.addEventListener('click', async () => {
      const out = $('#cp-out', box); const done = busy(cpGo, 'Membandingkan…');
      try {
        const r = await api('game.compare', { pre: $('#cp-a', box).value, post: $('#cp-b', box).value });
        const k = r.ringkas;
        const cols = [{ h: 'No', cls: 'c', v: (x, n) => String(n) }, { h: 'Nomor', v: (x) => x.nomor }, { h: 'Nama', v: (x) => x.nama }, { h: 'Kelas', v: (x) => x.kelas },
          { h: 'Pre', cls: 'c', v: (x) => x.pre_nilai + ' (' + x.pre_benar + '/' + r.pre.jumlah_soal + ')' }, { h: 'Post', cls: 'c', v: (x) => x.post_nilai + ' (' + x.post_benar + '/' + r.post.jumlah_soal + ')' },
          { h: 'Selisih', cls: 'c', v: (x) => (x.selisih > 0 ? '+' : '') + x.selisih }];
        const ringkas = `<div class="stat-grid"><div class="stat tone-blue"><div class="num">${k.rata_pre}</div><div class="lbl">Rata-rata pre-test</div></div><div class="stat tone-blue"><div class="num">${k.rata_post}</div><div class="lbl">Rata-rata post-test</div></div><div class="stat tone-blue"><div class="num">${k.rata_selisih > 0 ? '+' : ''}${k.rata_selisih}</div><div class="lbl">Rata-rata kenaikan</div></div><div class="stat tone-blue"><div class="num">${k.naik}/${k.pasangan}</div><div class="lbl">Peserta naik</div></div></div>
          <p class="small muted">Nilai = persen jawaban benar. ${k.pasangan} peserta ikut keduanya; naik ${k.naik}, sama ${k.sama}, turun ${k.turun}. Hanya pre-test: ${k.hanya_pre}. Hanya post-test: ${k.hanya_post}.${k.tanpa_nomor ? ' ' + k.tanpa_nomor + ' pemain tanpa nomor peserta tidak bisa dicocokkan.' : ''}</p>`;
        out.innerHTML = ringkas + `<div class="table-wrap">${formalTable(cols, r.baris, { empty: 'Belum ada peserta yang ikut keduanya.' })}</div><div class="btn-row"><button class="btn secondary small" type="button" id="cp-print">Cetak perbandingan</button></div>`;
        $('#cp-print', out).addEventListener('click', () => openLampiran({ title: 'Perbandingan pre-test dan post-test', build: async () => `${await kopLampiran({ judul: 'Perbandingan Nilai Pre-test dan Post-test' })}
          <p>Rata-rata pre-test <strong>${k.rata_pre}</strong>, post-test <strong>${k.rata_post}</strong>, selisih <strong>${k.rata_selisih}</strong> (skala 0 sampai 100). Peserta yang ikut keduanya: ${k.pasangan}; naik ${k.naik}, sama ${k.sama}, turun ${k.turun}.</p>
          ${formalTable(cols, r.baris, { empty: 'Belum ada data.' })}${kakiLampiran(r.pre.judul + ' dan ' + r.post.judul)}` }));
      } catch (err) { toast(errorText(err), 'err'); }
      done();
    });
  }
  const seed = $('#seed-soal', box);
  if (seed) seed.addEventListener('click', async () => {
    if (!(await confirmDialog('Isi 12 soal dari proposal?', 'Soal ditambahkan ke bank "' + BANK_PRE_POST + '" (jenis Pre-test, tidak tampil di situs publik).'))) return;
    const done = busy(seed, 'Mengisi…');
    try {
      for (let i = 0; i < SOAL_PROPOSAL.length; i++) { seed.textContent = `Mengisi ${i + 1}/12…`; await api('crud.save', { entity: 'soal', record: SOAL_PROPOSAL[i] }); }
      toast('12 soal terisi.', 'ok');
      gameTab(box, ctx);
    } catch (err) { toast(errorText(err) + ' Cek bank soal sebelum mengulang agar tidak ganda.', 'err'); done(); }
  });
  $('#gl', box).addEventListener('click', (e) => {
    const li = e.target.closest('[data-id]');
    if (!li) return;
    if (e.target.closest('[data-open]')) openHost(li.dataset.id, pub.url_situs, () => gameTab(box, ctx));
    if (e.target.closest('[data-res]')) showResults(li.dataset.id);
  });
}

async function showResults(sid) {
  const r = await api('game.results', { sid });
  openDialog(`<h2>${esc(r.sesi.judul)}</h2><p class="small muted">${esc(r.sesi.bank)} · ${r.sesi.mode === 'live' ? 'Live' : 'Mandiri'} · ${esc(dateTime(r.sesi.selesai_at))}</p>
    ${podium(r.pemain)}
    <div class="table-wrap"><table class="data"><thead><tr><th>#</th><th>Nama</th><th>Kelas</th><th>Benar</th><th>Skor</th></tr></thead><tbody>
    ${r.pemain.map((p) => `<tr><td>${p.peringkat}</td><td>${esc(p.nama)}</td><td>${esc(p.kelas || '')}</td><td>${p.benar}</td><td>${Number(p.skor).toLocaleString('id-ID')}</td></tr>`).join('')}</tbody></table></div>
    <h3 class="mt-16">Per soal</h3><ul class="list">${r.perSoal.map((s) => `<li class="list-item"><div class="small">${s.urutan}. ${esc(s.pertanyaan)}</div><div class="meta">${s.benar} dari ${s.dijawab} menjawab benar (${s.dijawab ? Math.round((s.benar / s.dijawab) * 100) : 0}%)</div></li>`).join('')}</ul>
    <div class="dialog-actions"><button class="btn secondary" id="csv">Unduh CSV</button><button class="btn" data-close>Tutup</button></div>`);
  $('#csv').addEventListener('click', () => {
    const rows = [['Peringkat', 'Nama', 'Kelas', 'Nomor peserta', 'Benar', 'Skor']].concat(r.pemain.map((p) => [p.peringkat, p.nama, p.kelas, p.nomor, p.benar, p.skor]));
    const csv = rows.map((x) => x.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
    a.download = `hasil-game-${r.sesi.judul.replace(/[^\w]+/g, '-').toLowerCase()}.csv`;
    a.click();
  });
}

function qrSvg(text) {
  const m = qrMatrix(text, 'M');
  const n = m.length;
  let d = '';
  m.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x + 2} ${y + 2}h1v1h-1z`; }));
  return `<svg viewBox="0 0 ${n + 4} ${n + 4}" class="g-qr" role="img" aria-label="QR untuk bergabung"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#0f2a4a"/></svg>`;
}

// ====================================================================== layar pembawa acara
function openHost(sid, urlSitus, onClose) {
  const el = document.createElement('div');
  el.className = 'game-screen';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Layar game');
  document.body.appendChild(el);
  let data = null, off = 0, lastKey = '', busyCall = false, autoRevealed = -1, closed = false, celebrated = false;

  const call = async (action) => {
    if (busyCall) return;
    busyCall = true;
    // Umpan balik seketika: tombol langsung berubah sementara server bekerja, supaya MC tidak mengira layar macet.
    const label = { 'game.start': 'Memulai…', 'game.reveal': 'Menampilkan…', 'game.next': 'Memuat soal…', 'game.finish': 'Menyimpan hasil…' }[action];
    const btn = el.querySelector('[data-start],[data-reveal],[data-next]');
    if (btn && label) { btn.disabled = true; btn.textContent = label; btn.classList.add('pending'); }
    try { data = await api(action, { sid }); off = data.now - Date.now(); lastKey = ''; render(); }
    catch (e) { toast(errorText(e), 'err'); lastKey = ''; render(); }
    busyCall = false;
  };
  const poll = async () => {
    if (closed) return;
    try { data = await api('game.host', { sid }); off = data.now - Date.now(); render(); } catch (e) { /* coba lagi */ }
    if (!closed) setTimeout(poll, data && data.st.status === 'soal' ? 1200 : 2000);
  };
  const close = () => { closed = true; clearInterval(timer); el.remove(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); onClose(); };

  const remaining = () => (data && data.st.endsAt ? Math.max(0, Math.ceil((data.st.endsAt - (Date.now() + off)) / 1000)) : 0);
  const timer = setInterval(() => {
    if (!data || data.st.status !== 'soal') return;
    const r = remaining();
    const t = $('#gt', el);
    if (t) { t.textContent = r; t.classList.toggle('low', r <= 5); }
    const allIn = data.jumlahPemain > 0 && data.jumlahJawab >= data.jumlahPemain;
    if ((r <= 0 || allIn) && autoRevealed !== data.st.idx) { autoRevealed = data.st.idx; call('game.reveal'); }
  }, 250);

  const head = (st) => `<div class="g-top"><div class="g-title">${esc(st.judul)}</div><div class="g-pin">PIN <strong>${esc(st.pin)}</strong></div>
    <div class="g-tools"><button class="btn ghost small" data-fs>Layar penuh</button>${st.status !== 'selesai' ? '<button class="btn ghost small" data-end>Akhiri</button>' : ''}<button class="btn ghost small" data-x>Tutup</button></div></div>`;

  function render() {
    if (!data) return;
    const st = data.st;
    const key = [st.v, st.status, st.idx, data.jumlahPemain, data.jumlahJawab, JSON.stringify(data.papan.slice(0, 10).map((p) => p.skor + ':' + p.dijawab))].join('|');
    if (key === lastKey) return;
    lastKey = key;
    const before = snapBoard(el);
    const url = playUrl(urlSitus, st.pin);
    let body = '';
    if (st.status === 'lobby') {
      body = `<div class="g-lobby"><div class="g-join"><div>Buka di HP:</div><div class="g-url">${esc(url.replace(/^https?:\/\//, '').replace(/\?pin=\d+$/, ''))}</div>
          <div>lalu masukkan PIN</div><div class="g-bigpin">${esc(st.pin)}</div><div class="small">${st.identitas === 'nomor' ? 'dan nomor peserta (contoh A-012)' : 'lalu ketik nama kamu'}</div></div>
          <div class="g-qrbox">${qrSvg(url)}<div class="small">Pindai untuk bergabung</div></div></div>
        <div class="g-count-big">${data.jumlahPemain} pemain</div>
        <div class="g-chips">${data.pemain.map((p) => `<button class="g-chip" data-kick="${esc(p.id)}" title="Ketuk untuk mengeluarkan">${esc(p.nama)}</button>`).join('') || '<span class="muted-light">Menunggu pemain…</span>'}</div>
        <div class="g-actions"><button class="btn big" data-start ${data.jumlahPemain ? '' : 'disabled'}>Mulai game</button></div>`;
    } else if (st.mode === 'live' && st.status === 'soal') {
      body = `<div class="g-qhead"><span>Soal ${st.idx + 1} dari ${st.total}</span><span class="g-timer" id="gt">${remaining()}</span><span>${data.jumlahJawab}/${data.jumlahPemain} menjawab</span></div>
        <div class="g-question">${esc(data.soal.pertanyaan)}</div>${optionTiles(data.soal.opsi, { tag: 'div' })}
        <div class="g-actions"><button class="btn secondary" data-reveal>Tampilkan jawaban</button></div>`;
    } else if (st.mode === 'live' && st.status === 'hasil') {
      const h = data.hasil || {};
      body = `<div class="g-qhead"><span>Soal ${st.idx + 1} dari ${st.total}</span><span>${h.benar || 0} dari ${h.jumlahJawab || 0} benar</span></div>
        <div class="g-question small-q">${esc(data.soal.pertanyaan)}</div>${optionTiles(data.soal.opsi, { tag: 'div', kunci: h.kunci, counts: h.distribusi, total: h.jumlahJawab })}
        ${h.pembahasan ? `<div class="g-explain">${esc(h.pembahasan)}</div>` : ''}
        <h3 class="g-h3">Peringkat sementara</h3>${liveBoard(data.papan, { max: 5 })}
        <div class="g-actions"><button class="btn big" data-next>${st.idx + 1 >= st.total ? 'Lihat juara' : 'Soal berikutnya'}</button></div>`;
    } else if (st.mode === 'mandiri' && st.status === 'berjalan') {
      body = `<div class="g-qhead"><span>Mode mandiri · ${st.total} soal · ${st.durasi} detik per soal</span><span>${data.jumlahPemain} pemain</span></div>
        <div class="small center">Pemain baru masih bisa bergabung: ${esc(url.replace(/^https?:\/\//, '').replace(/\?pin=\d+$/, ''))} · PIN ${esc(st.pin)}</div>
        ${liveBoard(data.papan, { total: st.total, max: 15 })}
        ${data.selesaiSemua ? '<div class="g-explain">Semua pemain sudah selesai.</div>' : ''}
        <div class="g-actions"><button class="btn big" data-end>Akhiri & umumkan juara</button></div>`;
    } else if (st.status === 'selesai') {
      body = `<div class="g-final"><div class="g-congrats">Selamat kepada para juara!</div>${podium(data.papan)}${data.papan.length > 3 ? boardList(data.papan.slice(3, 10).map((r, i) => ({ ...r, peringkat: i + 4 }))) : ''}</div>
        <div class="g-actions"><button class="btn big" data-x>Selesai</button></div>`;
    }
    el.innerHTML = head(st) + `<div class="g-body">${body}</div>`;
    playBoard(el, before);
    if (st.status === 'selesai' && !celebrated) { celebrated = true; confetti(el); }
  }

  el.addEventListener('click', async (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-x')) return close();
    if (t.hasAttribute('data-fs')) { if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); return; }
    if (t.hasAttribute('data-start')) return call('game.start');
    if (t.hasAttribute('data-reveal')) { autoRevealed = data.st.idx; return call('game.reveal'); }
    if (t.hasAttribute('data-next')) return call('game.next');
    if (t.hasAttribute('data-end')) {
      if (!(await confirmDialog('Akhiri game?', 'Skor akhir disimpan dan juara diumumkan. Pemain tidak bisa menjawab lagi.', 'Akhiri game'))) return;
      return call('game.finish');
    }
    if (t.dataset.kick) {
      const p = data.pemain.find((x) => x.id === t.dataset.kick);
      if (p && (await confirmDialog('Keluarkan pemain?', `${p.nama} dikeluarkan dari game ini.`, 'Keluarkan', true))) {
        try { data = await api('game.kick', { sid, playerId: p.id }); lastKey = ''; render(); } catch (err) { toast(errorText(err), 'err'); }
      }
    }
  });
  el.innerHTML = '<div class="g-body"><div class="g-question">Memuat…</div></div>';
  poll();
}

// ====================================================================== roda undian
async function wheelTab(box) {
  let peserta = [];
  try { peserta = await api('game.wheelNames'); } catch (e) { /* tetap bisa memakai daftar sendiri */ }
  const KEY = 'pkm.wheelWinners';
  const winners = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
  box.innerHTML = `<div class="grid two">
    <section class="card"><h2>Roda undian</h2>
      <div class="field"><label for="w-src">Isi roda</label><select id="w-src"><option value="peserta">Peserta hadir (${peserta.length})</option><option value="sendiri">Daftar sendiri</option></select></div>
      <div class="field hidden" id="w-own"><label for="w-list">Satu nama/pilihan per baris</label><textarea id="w-list" placeholder="Kelompok 1&#10;Kelompok 2&#10;Kelompok 3"></textarea></div>
      <label class="check"><input type="checkbox" id="w-ex" checked> Pemenang tidak ikut putaran berikutnya</label>
      <div class="wheel-wrap"><div class="wheel-pointer" aria-hidden="true">▼</div><canvas id="wheel" width="600" height="600" aria-label="Roda undian"></canvas></div>
      <div class="btn-row"><button class="btn big" id="spin">Putar</button><button class="btn secondary" id="w-fs">Layar penuh</button></div>
      <div id="w-res" class="wheel-result" aria-live="polite"></div></section>
    <section class="card"><h2>Pemenang</h2><ol id="w-win" class="g-wins"></ol><button class="btn ghost small" id="w-clr">Hapus riwayat pemenang</button>
      <p class="small muted">Riwayat tersimpan di perangkat ini. Catat pemenang doorprize di notulen/laporan bila perlu.</p></section></div>`;
  const cv = $('#wheel', box);
  const g = cv.getContext('2d');
  const COLORS = ['#d64545', '#2f6fd6', '#d99a00', '#2a9d5b', '#8e44ad', '#e67e22', '#16a3b8', '#c0397a'];
  let angle = 0, spinning = false;

  const items = () => {
    const ex = $('#w-ex', box).checked ? new Set(winners().map((w) => w.key)) : new Set();
    const src = $('#w-src', box).value === 'peserta'
      ? peserta.map((p) => ({ key: 'p:' + p.nomor, label: p.nama, sub: [p.nomor, p.kelas, p.jurusan].filter(Boolean).join(' · ') }))
      : $('#w-list', box).value.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => ({ key: 's:' + s, label: s, sub: '' }));
    return src.filter((x) => !ex.has(x.key));
  };
  const draw = () => {
    const list = items();
    const n = list.length;
    const c = 300, r = 290;
    g.clearRect(0, 0, 600, 600);
    if (!n) { g.fillStyle = '#eef2f8'; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill(); g.fillStyle = '#5a6b82'; g.font = '24px sans-serif'; g.textAlign = 'center'; g.fillText('Roda kosong', c, c); return; }
    const seg = (Math.PI * 2) / n;
    for (let i = 0; i < n; i++) {
      const a0 = angle + i * seg - Math.PI / 2;
      g.beginPath(); g.moveTo(c, c); g.arc(c, c, r, a0, a0 + seg); g.closePath();
      g.fillStyle = COLORS[i % COLORS.length]; g.fill();
      if (n <= 60) {
        g.save(); g.translate(c, c); g.rotate(a0 + seg / 2); g.fillStyle = '#fff';
        g.font = `600 ${n > 30 ? 12 : n > 16 ? 15 : 20}px sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle';
        const t = list[i].label.length > 22 ? list[i].label.slice(0, 21) + '…' : list[i].label;
        g.fillText(t, r - 14, 0); g.restore();
      }
    }
    g.beginPath(); g.arc(c, c, 34, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  };
  const renderWins = () => {
    $('#w-win', box).innerHTML = winners().map((w) => `<li><strong>${esc(w.label)}</strong>${w.sub ? ` <span class="small muted">${esc(w.sub)}</span>` : ''}</li>`).join('') || '<li class="muted">Belum ada.</li>';
  };
  $('#w-src', box).addEventListener('change', () => { $('#w-own', box).classList.toggle('hidden', $('#w-src', box).value !== 'sendiri'); draw(); });
  $('#w-list', box).addEventListener('input', draw);
  $('#w-ex', box).addEventListener('change', draw);
  $('#w-clr', box).addEventListener('click', async () => { if (await confirmDialog('Hapus riwayat pemenang?', 'Semua nama kembali ikut diundi.', 'Hapus')) { localStorage.removeItem(KEY); renderWins(); draw(); } });
  $('#w-fs', box).addEventListener('click', () => { const w = $('.wheel-wrap', box).closest('.card'); if (w.requestFullscreen) w.requestFullscreen().catch(() => {}); });
  $('#spin', box).addEventListener('click', () => {
    const list = items();
    if (spinning || !list.length) return;
    spinning = true;
    $('#w-res', box).innerHTML = '';
    const n = list.length, seg = (Math.PI * 2) / n;
    const win = crypto.getRandomValues(new Uint32Array(1))[0] % n;
    // Pemenang berada di bawah penunjuk (atas): pusat segmen win di sudut -PI/2.
    const target = -(win * seg + seg / 2);
    const start = angle;
    const end = target - (Math.ceil((start - target) / (Math.PI * 2)) + 5) * Math.PI * 2;
    const t0 = performance.now(), dur = 5200;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      angle = start + (end - start) * (1 - Math.pow(1 - p, 4));
      draw();
      if (p < 1) return requestAnimationFrame(step);
      spinning = false;
      angle = ((end % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const w = list[win];
      $('#w-res', box).innerHTML = `<div class="wr-label">${esc(w.label)}</div>${w.sub ? `<div class="wr-sub">${esc(w.sub)}</div>` : ''}`;
      const all = winners(); all.push({ key: w.key, label: w.label, sub: w.sub, at: new Date().toISOString() });
      localStorage.setItem(KEY, JSON.stringify(all));
      renderWins();
    };
    requestAnimationFrame(step);
  });
  draw(); renderWins();
}
