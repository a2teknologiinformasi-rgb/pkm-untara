/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * game-player.js — Layar pemain di HP (situs publik #/game). Tanpa akun:
 * PIN 6 angka + nomor peserta (atau nama panggilan bila pembawa acara memilihnya).
 */
import { api } from './api.js';
import { esc, errorText } from './ui.js';
import { optionTiles, boardList } from './game-ui.js';

const KEY = 'pkm.game';
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const save = (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify(v)); else localStorage.removeItem(KEY); } catch { /* abaikan */ } };
const P = (action, data) => api(action, data, { token: null, timeoutMs: 15000 });

let run = 0; // penanda sesi tampilan; tampilan lama berhenti sendiri saat halaman berganti

export async function gamePage(box, query) {
  const my = ++run;
  const params = new URLSearchParams(query || '');
  const pinQ = (params.get('pin') || '').replace(/\D/g, '');
  const s = saved();
  if (s && (!pinQ || pinQ === s.pin)) {
    try { await P('game.state', s); return play(box, s, my); }
    catch (e) { save(null); }
  }
  joinForm(box, pinQ, my);
}

function joinForm(box, pin, my, msg = '') {
  box.innerHTML = `<div class="g-player"><form id="gj" class="card g-joincard">
    <h3>Gabung game</h3>${msg ? `<div class="alert err">${esc(msg)}</div>` : ''}
    <div class="field"><label for="gj-pin">PIN game</label><input id="gj-pin" inputmode="numeric" maxlength="6" autocomplete="off" value="${esc(pin)}" placeholder="6 angka di layar depan" required></div>
    <div class="field" id="gj-nf"><label for="gj-no">Nomor peserta</label><input id="gj-no" autocapitalize="characters" autocomplete="off" placeholder="Contoh A-012"></div>
    <div class="field hidden" id="gj-mf"><label for="gj-nm">Nama panggilan</label><input id="gj-nm" maxlength="24" autocomplete="off" placeholder="2–24 huruf"></div>
    <p class="small"><a href="#" id="gj-sw">Tidak punya nomor peserta? Pakai nama panggilan</a></p>
    <button class="btn block big" type="submit">Masuk</button>
    <p class="small muted mt-8 mb-0">Nomor peserta ada di layar/kartu saat registrasi. Lupa? Tanyakan ke petugas.</p></form></div>`;
  const $ = (id) => box.querySelector(id);
  $('#gj-sw').addEventListener('click', (e) => {
    e.preventDefault();
    const toName = $('#gj-mf').classList.contains('hidden');
    $('#gj-mf').classList.toggle('hidden', !toName); $('#gj-nf').classList.toggle('hidden', toName);
    e.target.textContent = toName ? 'Pakai nomor peserta' : 'Tidak punya nomor peserta? Pakai nama panggilan';
  });
  $('#gj').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true; btn.textContent = 'Masuk…';
    const pinV = $('#gj-pin').value.replace(/\D/g, '');
    try {
      const useName = !$('#gj-mf').classList.contains('hidden');
      const r = await P('game.join', { pin: pinV, nomor: useName ? '' : $('#gj-no').value, nama: useName ? $('#gj-nm').value : '' });
      const sess = { sid: r.sid, playerId: r.playerId, token: r.token, pin: pinV };
      save(sess);
      play(box, sess, my);
    } catch (err) { joinForm(box, pinV, my, errorText(err)); }
  });
}

function play(box, sess, my) {
  let off = 0, lastKey = '', state = null, answering = false, picked = 0, feedback = null, tick = null, shownAt = 0, shownIdx = -1, pollT = null, lat = 0;
  const alive = () => my === run && document.body.contains(box);

  const remaining = () => (state && state.endsAt ? Math.max(0, Math.ceil((state.endsAt - (Date.now() + off)) / 1000)) : 0);
  const startTick = () => {
    clearInterval(tick);
    tick = setInterval(() => {
      if (!alive()) return clearInterval(tick);
      const t = box.querySelector('#pt');
      if (t) { const r = remaining(); t.textContent = r; t.classList.toggle('low', r <= 5); if (r <= 0 && state && state.mode === 'mandiri' && !answering && !feedback) answer(0); }
    }, 250);
  };

  /**
   * Polling hemat dan adaptif: ratusan permintaan Apps Script bersamaan membuat semua pemain lambat.
   * - soal belum dijawab (live): tidak perlu bertanya sampai waktu soal habis, karena MC baru bisa menampilkan
   *   jawaban lebih awal setelah SEMUA pemain menjawab;
   * - sudah menjawab / menunggu: tiap ~3 dtk, diacak agar permintaan tersebar;
   * - bila server terasa lambat (latensi tinggi), jarak polling ikut melebar sehingga beban tidak menumpuk.
   */
  async function poll() {
    if (!alive()) return;
    clearTimeout(pollT);
    let wait = 3000;
    const t0 = Date.now();
    try {
      state = await P('game.state', sess);
      lat = Date.now() - t0;
      off = state.now - Date.now();
      render();
      if (state.status === 'lobby') wait = 3500;
      if (state.status === 'selesai') return; // berhenti
      if (state.mode === 'mandiri' && state.status === 'berjalan' && state.soal) return; // menunggu jawaban pemain
      if (state.mode === 'mandiri' && state.status === 'berjalan') wait = 5000;
      if (state.mode === 'live' && state.status === 'soal' && !state.sudahJawab && state.endsAt) {
        wait = Math.max(1500, state.endsAt - (Date.now() + off) + 300);
      }
    } catch (e) {
      if (e.code === 'UNAUTHENTICATED' || e.code === 'NOT_FOUND') { save(null); return joinForm(box, sess.pin, my, errorText(e)); }
      wait = 4000;
    }
    wait = Math.max(wait, Math.min(8000, lat * 2));
    pollT = setTimeout(poll, wait + Math.floor(Math.random() * 900));
  }

  async function answer(n) {
    if (answering) return;
    const cms = shownAt ? Date.now() - shownAt : undefined;
    answering = true; picked = n;
    try { if (navigator.vibrate) navigator.vibrate(15); } catch { /* abaikan */ }
    lastKey = '';
    render(true); // tampilan terkunci muncul seketika, tanpa menunggu server
    if (state.mode === 'live') {
      try { await P('game.answer', { ...sess, idx: state.idx, pilihan: n }); state.sudahJawab = true; }
      catch (e) { box.querySelector('#pmsg') && (box.querySelector('#pmsg').textContent = errorText(e)); }
      answering = false; lastKey = ''; render();
      return;
    }
    try {
      feedback = await P('game.answer', { ...sess, idx: state.idx, pilihan: n, cms });
      feedback.pilihan = n;
    } catch (e) { feedback = { error: errorText(e) }; }
    answering = false; lastKey = ''; render();
  }

  /** Lanjut ke soal berikutnya memakai soal yang sudah dikirim bersama hasil jawaban (tanpa perjalanan ke server). */
  function nextLocal() {
    const f = feedback;
    feedback = null; lastKey = '';
    if (f && f.berikut && state) {
      state.idx = f.berikut.idx;
      state.soal = { pertanyaan: f.berikut.pertanyaan, opsi: f.berikut.opsi };
      state.endsAt = Date.now() + off + (state.durasi || 20) * 1000;
      state.skor = f.skor;
      picked = 0;
      render();
      return;
    }
    if (state) state.soal = null;
    render();
    poll();
  }

  function header(extra = '') {
    return `<div class="g-phead"><span>${esc(state.nama || '')}</span>${extra}</div>`;
  }

  function render(sending = false) {
    if (!alive() || !state) return;
    const key = [state.status, state.idx, state.sudahJawab, state.jumlahPemain, sending, feedback ? 'fb' : '', state.peringkat, state.soal ? 's' : ''].join('|');
    if (key === lastKey) return;
    lastKey = key;
    const st = state;
    if (!sending && !feedback && st.soal && st.status !== 'hasil' && !st.sudahJawab && shownIdx !== st.idx) { shownIdx = st.idx; shownAt = Date.now(); }
    let html = '';
    if (st.status === 'lobby') {
      html = header() + `<div class="g-wait"><div class="g-big">Kamu sudah masuk!</div><p>${esc(st.judul)}</p><p class="muted-light">Lihat layar depan. Menunggu pembawa acara memulai… (${st.jumlahPemain} pemain)</p><div class="g-dots"><span></span><span></span><span></span></div></div>`;
    } else if (st.mode === 'live' && st.status === 'soal') {
      if (st.sudahJawab || sending) {
        html = header(`<span>Soal ${st.idx + 1}/${st.total}</span>`) + `<div class="g-wait"><div class="g-big">${sending ? 'Jawaban terkunci' : 'Jawaban terkirim'}</div>${picked ? optionTiles([st.soal.opsi[picked - 1]], { tag: 'div' }).replace('opt-0', 'opt-' + (picked - 1)) : ''}<p class="muted-light">Tunggu jawaban ditampilkan di layar depan.</p><p id="pmsg" class="small"></p></div>`;
      } else {
        html = header(`<span>Soal ${st.idx + 1}/${st.total}</span><span class="g-timer sm" id="pt">${remaining()}</span>`) +
          `<div class="g-pq">${esc(st.soal.pertanyaan)}</div>${optionTiles(st.soal.opsi)}`;
      }
    } else if (st.mode === 'live' && st.status === 'hasil') {
      const t = st.terakhir || {};
      html = header(`<span>Soal ${st.idx + 1}/${st.total}</span>`) + `<div class="g-result ${t.benar ? 'ok' : 'bad'}"><div class="g-big">${t.benar ? 'Benar!' : t.p ? 'Belum tepat' : 'Waktu habis'}</div>
        <div class="g-plus">${t.benar ? '+' + t.poin.toLocaleString('id-ID') : '+0'}</div>${st.beruntun > 1 ? `<div class="g-streak">${st.beruntun}× benar beruntun</div>` : ''}</div>
        <div class="g-stat"><div><small>Skor</small><strong>${(st.skor || 0).toLocaleString('id-ID')}</strong></div><div><small>Peringkat</small><strong>${st.peringkat || '-'}<small> dari ${st.dari}</small></strong></div></div>
        <p class="small">Jawaban benar: <strong>${esc(st.soal.opsi[st.kunci - 1] || '')}</strong></p>${st.pembahasan ? `<p class="small muted">${esc(st.pembahasan)}</p>` : ''}
        ${boardList(st.top, { highlight: st.nama })}`;
    } else if (st.mode === 'mandiri' && st.status === 'berjalan' && sending && st.soal) {
      html = header(`<span>Soal ${st.idx + 1}/${st.total}</span>`) + `<div class="g-pq">${esc(st.soal.pertanyaan)}</div>${optionTiles(st.soal.opsi, { picked, disabled: true })}<p class="g-checking" aria-live="polite">Memeriksa jawaban…</p>`;
    } else if (st.mode === 'mandiri' && st.status === 'berjalan' && feedback) {
      const f = feedback;
      html = header(`<span>${(f.skor || 0).toLocaleString('id-ID')} poin</span>`) + (f.error ? `<div class="alert err">${esc(f.error)}</div>` : `<div class="g-result ${f.benar ? 'ok' : 'bad'}"><div class="g-big">${f.benar ? 'Benar!' : f.telat || f.pilihan === 0 ? 'Waktu habis' : 'Belum tepat'}</div><div class="g-plus">+${(f.poin || 0).toLocaleString('id-ID')}</div>${f.beruntun > 1 ? `<div class="g-streak">${f.beruntun}× beruntun</div>` : ''}</div>
        <p class="small">Jawaban benar: <strong>${esc((st.soal && st.soal.opsi[f.kunci - 1]) || '')}</strong></p>${f.pembahasan ? `<p class="small muted">${esc(f.pembahasan)}</p>` : ''}`) +
        `<button class="btn block big" id="pnext">${f.sisa === 0 ? 'Lihat hasil' : 'Soal berikutnya'}</button>`;
    } else if (st.mode === 'mandiri' && st.status === 'berjalan' && st.soal) {
      html = header(`<span>Soal ${st.idx + 1}/${st.total}</span><span class="g-timer sm" id="pt">${remaining()}</span>`) + `<div class="g-pq">${esc(st.soal.pertanyaan)}</div>${optionTiles(st.soal.opsi, { disabled: answering })}`;
    } else if (st.mode === 'mandiri' && st.status === 'berjalan') {
      html = header() + `<div class="g-wait"><div class="g-big">Selesai!</div><div class="g-stat"><div><small>Skor</small><strong>${(st.skor || 0).toLocaleString('id-ID')}</strong></div><div><small>Benar</small><strong>${st.benarTotal}/${st.total}</strong></div></div>
        <p class="muted-light">Peringkat sementara: ${st.peringkat || '-'} dari ${st.dari}. Juara diumumkan di layar depan.</p></div>${boardList(st.top, { highlight: st.nama })}`;
    } else if (st.status === 'selesai') {
      html = header() + `<div class="g-wait"><div class="g-big">Peringkat ${st.peringkat || '-'}</div><p>dari ${st.dari} pemain</p><div class="g-stat"><div><small>Skor akhir</small><strong>${(st.skor || 0).toLocaleString('id-ID')}</strong></div><div><small>Benar</small><strong>${st.benarTotal || 0}/${st.total}</strong></div></div>
        <p>Terima kasih sudah bermain!</p></div>${boardList(st.top, { highlight: st.nama })}<button class="btn secondary block" id="pnew">Main game lain</button>`;
    } else {
      html = header() + '<div class="g-wait"><div class="g-big">Bersiap…</div></div>';
    }
    box.innerHTML = `<div class="g-player">${html}</div>`;
    if (box.querySelector('#pt')) startTick();
  }

  box.onclick = async (e) => {
    if (!alive()) return;
    const b = e.target.closest('[data-pick]');
    if (b && !answering) return answer(Number(b.dataset.pick));
    if (e.target.closest('#pnext')) return nextLocal();
    if (e.target.closest('#pnew')) { save(null); box.onclick = null; return joinForm(box, '', my); }
  };
  poll();
}
