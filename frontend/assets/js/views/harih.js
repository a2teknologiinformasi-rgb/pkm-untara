/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Operasional & Hari-H: registrasi peserta (dengan antrean offline), rekap peserta, distribusi konsumsi,
 * item konsumsi, rundown (+ tampilan MC/operator), inventaris & peminjaman.
 */
import { api } from '../api.js';
import { esc, $, $$, toast, busy, openDialog, confirmDialog, errorText, badge, bars, hm, normalizeName, debounce, tabs, money } from '../ui.js';
import { crudPage, getRefs, refName } from '../crud.js';
import { howto, flow, isiOtomatis } from '../guide.js';
import { enqueue, flush, queue, onQueueChange, startAutoFlush, cachedParticipants, setCachedParticipants, removeFromQueue } from '../offline.js';

// ====================================================================== registrasi
export async function registrasi(main, ctx) {
  const canReg = ctx.can('peserta', ['K']);
  main.innerHTML = '<div class="skeleton"></div>';
  let cfg = JSON.parse(localStorage.getItem('pkm.regCfg') || 'null');
  try {
    cfg = await api('participants.config');
    localStorage.setItem('pkm.regCfg', JSON.stringify(cfg));
    setCachedParticipants(await api('participants.list'));
  } catch (e) {
    if (!cfg) { main.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; return; }
  }
  let meja = localStorage.getItem('pkm.meja') || cfg.meja[0];
  let last = JSON.parse(localStorage.getItem('pkm.regLast') || '{}');
  const choice = (id, label, list, value) => list.length
    ? `<div class="field"><label for="${id}">${label}</label><select id="${id}" required>${list.map((x) => `<option ${x === value ? 'selected' : ''}>${esc(x)}</option>`).join('')}<option value="__lain">Lainnya…</option></select>
       <input id="${id}-lain" class="hidden mt-8" placeholder="Tulis ${label.toLowerCase()}"></div>`
    : `<div class="field"><label for="${id}">${label}</label><input id="${id}" value="${esc(value || '')}" required placeholder="Contoh: ${label === 'Kelas' ? 'XI' : 'TKJ'}"></div>`;

  main.innerHTML = `
    <div class="page-head"><div><h1>Registrasi Hari-H</h1><p class="muted small">Ketik nama, pilih kelas dan jurusan, tekan Simpan. Peserta langsung tercatat HADIR.</p></div></div>
    <div class="reg-status card flat">
      <div class="chips" role="group" aria-label="Meja">${cfg.meja.map((m) => `<button class="chip ${m === meja ? 'on' : ''}" data-meja="${esc(m)}">Meja ${esc(m)}</button>`).join('')}</div>
      <div class="small"><span id="net"></span> · Antrean: <strong id="qn">0</strong> · Hadir: <strong id="hadir">–</strong></div>
    </div>
    ${canReg ? `<form id="rf" class="card" autocomplete="off" novalidate>
      <div class="field"><label for="nama">Nama lengkap peserta</label><input id="nama" autocapitalize="words" autocomplete="off" enterkeyhint="done" required maxlength="120"></div>
      <div id="mirip"></div>
      <div class="grid two">${choice('kelas', 'Kelas', cfg.kelas, last.kelas)}${choice('jurusan', 'Jurusan', cfg.jurusan, last.jurusan)}</div>
      <button class="btn block" type="submit">Simpan · HADIR</button>
      <div id="hasil" class="mt-8"></div>
    </form>` : '<div class="alert warn">Anda belum diberi peran Petugas Registrasi. Minta Admin menambahkannya di menu Pengguna → Tugas Hari-H.</div>'}
    <section class="card"><div class="row"><h2>Antrean & terakhir di perangkat ini</h2></div>
      <div class="btn-row mb-0"><button class="btn secondary small" id="sync">Kirim antrean sekarang</button>
        <button class="btn ghost small" id="clear-dev">Kosongkan daftar di perangkat ini</button></div>
      <p class="small muted mb-0 mt-8">Tombol kedua hanya menghapus daftar yang tersimpan di HP ini (antrean dan riwayat terakhir). Data peserta di server tidak berubah.</p>
      <ul class="list" id="recent"></ul></section>`;

  const netEl = $('#net', main);
  const showNet = () => { netEl.innerHTML = navigator.onLine ? '<span class="badge ok">Online</span>' : '<span class="badge warn">Offline: data disimpan di HP</span>'; };
  showNet();
  window.addEventListener('online', showNet);
  window.addEventListener('offline', showNet);

  const recentKey = 'pkm.regRecent';
  const recent = () => JSON.parse(localStorage.getItem(recentKey) || '[]');
  const pushRecent = (x) => { const r = recent().filter((y) => y.cid !== x.cid); r.unshift(x); localStorage.setItem(recentKey, JSON.stringify(r.slice(0, 15))); };
  const renderRecent = () => {
    const q = queue();
    $('#qn', main).textContent = q.length;
    const items = recent();
    $('#recent', main).innerHTML = (q.filter((x) => x.status === 'gagal').map((x) => `<li class="list-item"><div class="row"><span class="title">${esc(x.nama)}</span>${badge('Ditolak')}</div>
      <div class="meta">${esc(x.error || '')}</div><div class="actions"><button class="btn ghost small" data-drop="${esc(x.client_request_id)}">Hapus dari antrean</button></div></li>`).join('')) +
      (items.map((x) => {
        const pending = q.some((y) => y.client_request_id === x.cid);
        return `<li class="list-item"><div class="row"><span class="title">${esc(x.nama)}</span><span class="badge ${pending ? 'warn' : 'ok'}">${pending ? 'Menunggu kirim' : esc(x.nomor || 'Terkirim')}</span></div>
          <div class="meta">${esc(x.kelas)} · ${esc(x.jurusan)} · Meja ${esc(x.meja)} · ${esc(hm(x.at))}${x.dup ? ' · kemungkinan ganda dengan ' + esc(x.dup) : ''}</div></li>`;
      }).join('') || '<li class="empty">Belum ada registrasi di perangkat ini.</li>');
  };
  const refreshCount = async () => { try { const s = await api('participants.stats'); $('#hadir', main).textContent = s.hadir; } catch { /* offline */ } };
  onQueueChange(renderRecent);
  renderRecent();
  refreshCount();
  startAutoFlush();
  const timer = setInterval(() => { if (!document.body.contains(main)) return clearInterval(timer); refreshCount(); }, 20000);

  $$('[data-meja]', main).forEach((b) => b.addEventListener('click', () => {
    meja = b.dataset.meja; localStorage.setItem('pkm.meja', meja);
    $$('[data-meja]', main).forEach((x) => x.classList.toggle('on', x === b));
  }));
  $('#clear-dev', main).addEventListener('click', async () => {
    const n = queue().length;
    if (!(await confirmDialog('Kosongkan daftar di perangkat ini?', n ? `Ada ${n} data yang belum terkirim ke server. Data itu akan HILANG bila dikosongkan. Tekan "Kirim antrean sekarang" dulu bila masih online.` : 'Daftar terakhir dan cache peserta di HP ini akan dihapus. Data di server tidak berubah.', 'Kosongkan', true))) return;
    ['pkm.regQueue', 'pkm.pesertaCache', 'pkm.regRecent', 'pkm.regLast'].forEach((k) => { try { localStorage.removeItem(k); } catch { /* abaikan */ } });
    last = {};
    renderRecent(); refreshCount();
    toast('Daftar di perangkat ini dikosongkan.', 'ok');
  });
  $('#sync', main).addEventListener('click', async () => { const r = await flush(); applyResults(r); toast(r.length ? r.length + ' data terkirim.' : (navigator.onLine ? 'Antrean kosong.' : 'Masih offline.')); renderRecent(); refreshCount(); });
  $('#recent', main).addEventListener('click', (e) => { const b = e.target.closest('[data-drop]'); if (b) { removeFromQueue(b.dataset.drop); renderRecent(); } });

  const applyResults = (done) => done.forEach((r) => {
    const items = recent();
    const it = items.find((x) => x.cid === r.client_request_id);
    if (it) { it.nomor = r.participant.nomor_peserta; it.dup = r.duplicateOf || ''; localStorage.setItem(recentKey, JSON.stringify(items)); }
  });

  if (!canReg) return;
  ['kelas', 'jurusan'].forEach((id) => {
    const sel = $('#' + id, main);
    if (sel && sel.tagName === 'SELECT') sel.addEventListener('change', () => $('#' + id + '-lain', main).classList.toggle('hidden', sel.value !== '__lain'));
  });
  const val = (id) => { const el = $('#' + id, main); return el.value === '__lain' ? $('#' + id + '-lain', main).value.trim() : el.value.trim(); };
  const findSimilar = (nama) => {
    const n = normalizeName(nama);
    if (n.length < 3) return [];
    const local = cachedParticipants().concat(queue().map((q) => ({ nama: q.nama, kelas: q.kelas, jurusan: q.jurusan, nomor_peserta: 'antrean' })));
    return local.filter((p) => normalizeName(p.nama).includes(n) || n.includes(normalizeName(p.nama))).slice(0, 4);
  };
  $('#nama', main).addEventListener('input', debounce(() => {
    const sim = findSimilar($('#nama', main).value);
    $('#mirip', main).innerHTML = sim.length ? `<div class="alert info small">Nama mirip sudah terdaftar: ${sim.map((p) => `${esc(p.nama)} (${esc(p.kelas)} ${esc(p.jurusan)}, ${esc(p.nomor_peserta)})`).join('; ')}</div>` : '';
  }, 200));

  $('#rf', main).addEventListener('submit', async (e) => {
    e.preventDefault();
    const nama = $('#nama', main).value.trim().replace(/\s+/g, ' ');
    const kelas = val('kelas'), jurusan = val('jurusan');
    if (!nama || !kelas || !jurusan) return toast('Isi nama, kelas, dan jurusan.', 'err');
    const exact = findSimilar(nama).find((p) => normalizeName(p.nama) === normalizeName(nama) && String(p.kelas).toLowerCase() === kelas.toLowerCase() && String(p.jurusan).toLowerCase() === jurusan.toLowerCase());
    if (exact && !(await confirmDialog('Mungkin sudah terdaftar', `${exact.nama} (${exact.kelas} ${exact.jurusan}) sudah tercatat dengan nomor ${exact.nomor_peserta}. Tetap simpan sebagai peserta baru?`, 'Tetap simpan'))) return;
    last = { kelas, jurusan };
    localStorage.setItem('pkm.regLast', JSON.stringify(last));
    const entry = enqueue({ nama, kelas, jurusan, meja });
    pushRecent({ cid: entry.client_request_id, nama, kelas, jurusan, meja, at: entry.registered_at });
    $('#nama', main).value = '';
    $('#mirip', main).innerHTML = '';
    $('#nama', main).focus();
    renderRecent();
    const res = await flush();
    applyResults(res);
    const mine = res.find((r) => r.client_request_id === entry.client_request_id);
    $('#hasil', main).innerHTML = mine
      ? `<div class="reg-number" aria-live="polite">${esc(mine.participant.nomor_peserta)}</div><p class="center small mb-0">${esc(nama)} tercatat HADIR${mine.duplicate ? ' · ditandai kemungkinan ganda' : ''}</p>`
      : `<div class="alert warn center">${esc(nama)} disimpan di HP. Nomor diberikan saat sinyal kembali.</div>`;
    renderRecent();
    refreshCount();
    setTimeout(() => { if ($('#hasil', main)) $('#hasil', main).innerHTML = ''; }, 4000);
  });
  $('#nama', main).focus();
}

// ====================================================================== rekap & koreksi peserta
export async function peserta(main, ctx) {
  const canEdit = ctx.can('peserta', ['K']);
  main.innerHTML = '<div class="skeleton"></div>';
  const [stats, list] = await Promise.all([api('participants.stats'), api('participants.list')]);
  main.innerHTML = `
    <div class="page-head"><div><h1>Peserta & rekap kehadiran</h1><p class="muted small">Diperbarui ${esc(hm(stats.diperbarui))} WIB. Ekspor PDF/Excel di menu Laporan & arsip.</p></div>
      <button class="btn secondary" id="rf">Muat ulang</button></div>
    <div class="stat-grid"><div class="stat"><div class="num">${stats.hadir}</div><div class="lbl">Peserta hadir</div></div>
      <div class="stat"><div class="num">${stats.kemungkinanGanda}</div><div class="lbl">Ditandai kemungkinan ganda</div></div>
      <div class="stat"><div class="num">${stats.perKelas.length}</div><div class="lbl">Kelas</div></div>
      <div class="stat"><div class="num">${stats.perJurusan.length}</div><div class="lbl">Jurusan</div></div></div>
    <div class="grid two">
      <section class="card"><h2>Per kelas</h2>${bars(stats.perKelas.map((x) => ({ label: x.nama, value: x.jumlah })))}</section>
      <section class="card"><h2>Per jurusan</h2>${bars(stats.perJurusan.map((x) => ({ label: x.nama, value: x.jumlah })))}</section>
      <section class="card"><h2>Kedatangan per 15 menit</h2>${bars(stats.per15Menit.map((x) => ({ label: x.jam + ' WIB', value: x.jumlah })))}</section>
      <section class="card"><h2>Per meja</h2>${bars(stats.perMeja.map((x) => ({ label: 'Meja ' + x.nama, value: x.jumlah })))}</section>
    </div>
    <div class="toolbar"><input type="search" id="q" placeholder="Cari nama atau nomor peserta"><label class="check"><input type="checkbox" id="dup"> Hanya kemungkinan ganda</label></div>
    <div class="card"><ul class="list" id="list"></ul></div>`;
  const render = () => {
    const q = normalizeName($('#q', main).value);
    const rows = list.filter((p) => (!$('#dup', main).checked || p.flag_ganda) && (!q || normalizeName(p.nama).includes(q) || p.nomor_peserta.toLowerCase().includes(q)));
    $('#list', main).innerHTML = rows.slice(0, 300).map((p) => `<li class="list-item" data-id="${esc(p.id)}"><div class="row"><span class="title">${esc(p.nama)}</span><span class="badge info">${esc(p.nomor_peserta)}</span></div>
      <div class="meta">${esc(p.kelas)} · ${esc(p.jurusan)} · ${esc(hm(p.registered_at))} WIB${p.catatan_koreksi ? ' · ' + esc(p.catatan_koreksi) : ''}</div>
      <div class="badges">${p.flag_ganda ? badge('Kemungkinan ganda') : ''}</div>
      ${canEdit ? '<div class="actions"><button class="btn secondary small" data-ed>Koreksi</button><button class="btn ghost small" data-cancel>Batalkan</button></div>' : ''}</li>`).join('') || '<li class="empty">Tidak ada peserta.</li>';
  };
  $('#q', main).addEventListener('input', debounce(render, 150));
  $('#dup', main).addEventListener('change', render);
  $('#rf', main).addEventListener('click', () => peserta(main, ctx));
  render();
  $('#list', main).addEventListener('click', async (e) => {
    const li = e.target.closest('[data-id]');
    if (!li) return;
    const p = list.find((x) => x.id === li.dataset.id);
    if (e.target.closest('[data-ed]')) {
      const d = openDialog(`<h2>Koreksi ${esc(p.nomor_peserta)}</h2><form id="ef">
        <div class="field"><label for="e-n">Nama</label><input id="e-n" value="${esc(p.nama)}" required></div>
        <div class="grid two"><div class="field"><label for="e-k">Kelas</label><input id="e-k" value="${esc(p.kelas)}" required></div><div class="field"><label for="e-j">Jurusan</label><input id="e-j" value="${esc(p.jurusan)}" required></div></div>
        <div class="field"><label for="e-i">Izin foto</label><select id="e-i"><option value="">Mengikuti surat sekolah</option><option ${p.izin_foto === 'tidak' ? 'selected' : ''} value="tidak">Tidak mengizinkan foto</option></select></div>
        <label class="check"><input type="checkbox" id="e-g" ${p.flag_ganda ? 'checked' : ''}> Tandai kemungkinan ganda</label>
        <div class="field mt-8"><label for="e-c">Catatan koreksi</label><input id="e-c" required placeholder="Contoh: perbaikan ejaan"></div>
        <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn" type="submit">Simpan</button></div></form>`);
      $('#ef', d).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try { await api('participants.update', { id: p.id, nama: $('#e-n', d).value, kelas: $('#e-k', d).value, jurusan: $('#e-j', d).value, izin_foto: $('#e-i', d).value, flag_ganda: $('#e-g', d).checked, catatan_koreksi: $('#e-c', d).value }); d.close(); toast('Dikoreksi.', 'ok'); peserta(main, ctx); }
        catch (err) { toast(errorText(err), 'err'); }
      });
    }
    if (e.target.closest('[data-cancel]')) {
      const d = openDialog(`<h2>Batalkan registrasi ${esc(p.nomor_peserta)}?</h2><p>${esc(p.nama)} akan dihapus dari daftar hadir.</p><form id="cf"><div class="field"><label for="c-a">Alasan</label><input id="c-a" required placeholder="Contoh: data ganda"></div>
        <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn danger" type="submit">Batalkan registrasi</button></div></form>`);
      $('#cf', d).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try { await api('participants.cancel', { id: p.id, alasan: $('#c-a', d).value }); d.close(); toast('Dibatalkan.', 'ok'); peserta(main, ctx); } catch (err) { toast(errorText(err), 'err'); }
      });
    }
  });
}

// ====================================================================== konsumsi
export async function konsumsi(main, ctx) {
  const list = [{ id: 'bagi', label: 'Distribusi' }, { id: 'item', label: 'Item & stok' }];
  let active = sessionStorage.getItem('pkm.tabKons') || 'bagi';
  main.innerHTML = `<div class="page-head"><div><h1>Konsumsi</h1><p class="muted small">Penerima hanya peserta yang tercatat hadir dan panitia aktif. Satu item hanya bisa diterima satu kali per orang.</p></div></div>${tabs(list, active)}<div id="tab"></div>`;
  const show = async (id) => {
    sessionStorage.setItem('pkm.tabKons', id);
    $$('.tab', main).forEach((t) => t.classList.toggle('active', t.dataset.tab === id));
    const old = $('#tab', main);
    const box = old.cloneNode(false);
    old.replaceWith(box);
    box.innerHTML = '<div class="skeleton"></div>';
    try {
      if (id === 'item') await crudPage(box, { entity: 'konsumsi_item', title: 'Item konsumsi', noHead: false, desc: 'Jumlah pesanan, harga, vendor. Biaya dicatat sebagai pengeluaran di menu Keuangan.' });
      else await distribusi(box, ctx);
    } catch (e) { box.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; }
  };
  $$('.tab', main).forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
  await show(active);
}

async function distribusi(box, ctx) {
  const canGive = ctx.can('konsumsi', ['K', 'D']);
  let [ov, people, refs] = await Promise.all([api('consumption.overview'), api('participants.list'), getRefs()]);
  if (!ov.items.length) { box.innerHTML = '<div class="alert info">Belum ada item konsumsi. Tambahkan di tab "Item & stok".</div>'; return; }
  let itemId = sessionStorage.getItem('pkm.konsItem');
  if (!ov.items.some((i) => i.id === itemId)) itemId = ov.items[0].id;
  let mode = 'cari';
  let kelasSel = '';
  const received = () => new Map(ov.received.filter((r) => r.item_id === itemId).map((r) => [r.penerima_id, r]));
  const kelasList = [...new Set(people.map((p) => p.kelas))].sort();

  const render = () => {
    const it = ov.items.find((i) => i.id === itemId);
    const rec = received();
    const q = normalizeName(($('#kq', box) || {}).value || '');
    let rows = [];
    if (mode === 'panitia') rows = refs.members.map((m) => ({ id: m.id, nama: m.nama, sub: m.divisi || 'Panitia', jenis: 'panitia' }));
    else rows = people.map((p) => ({ id: p.id, nama: p.nama, sub: `${p.nomor_peserta} · ${p.kelas} ${p.jurusan}`, kelas: p.kelas, nomor: p.nomor_peserta, jenis: 'peserta' }));
    if (mode === 'kelas') rows = rows.filter((r) => r.kelas === kelasSel);
    if (q) rows = rows.filter((r) => normalizeName(r.nama).includes(q) || (r.nomor || '').toLowerCase().includes(q));
    if (mode === 'cari' && !q) rows = [];
    box.innerHTML = `
      <div class="chips mb-0">${ov.items.map((i) => `<button class="chip ${i.id === itemId ? 'on' : ''}" data-item="${esc(i.id)}">${esc(i.nama)}</button>`).join('')}</div>
      <div class="stat-grid mt-16">
        <div class="stat"><div class="num">${ov.hadir}</div><div class="lbl">Peserta hadir</div></div>
        <div class="stat"><div class="num">${it.dibagikan}</div><div class="lbl">Sudah dibagikan</div></div>
        <div class="stat"><div class="num">${it.belumDibagikan}</div><div class="lbl">Belum dibagikan</div></div>
        <div class="stat"><div class="num">${it.sisaStok}</div><div class="lbl">Sisa stok (dari ${it.stok})</div></div></div>
      <div class="chips">${[['cari', 'Cari peserta'], ['kelas', 'Per kelas'], ['panitia', 'Panitia']].filter(([m]) => m !== 'panitia' || it.sasaran !== 'Peserta').filter(([m]) => m === 'panitia' || it.sasaran !== 'Panitia')
        .map(([m, l]) => `<button class="chip ${m === mode ? 'on' : ''}" data-mode="${m}">${l}</button>`).join('')}</div>
      <div class="toolbar mt-8">${mode === 'kelas' ? `<select id="ks" aria-label="Kelas"><option value="">Pilih kelas</option>${kelasList.map((k) => `<option ${k === kelasSel ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>` : ''}
        <input type="search" id="kq" placeholder="${mode === 'cari' ? 'Ketik nama atau nomor peserta' : 'Saring nama'}" value="${esc(($('#kq', box) || {}).value || '')}"></div>
      <div class="card"><ul class="list">${rows.slice(0, 200).map((r) => {
        const got = rec.get(r.id);
        return `<li class="list-item ${got ? 'received' : ''}"><div class="row"><div><div class="title">${esc(r.nama)}</div><div class="meta">${esc(r.sub)}</div></div>
          ${got ? `<span class="badge ok">Diterima ${esc(hm(got.at))}</span>` : (canGive ? `<button class="btn small" data-give="${esc(r.id)}" data-jenis="${r.jenis}">Terima</button>` : '')}</div></li>`;
      }).join('') || `<li class="empty">${mode === 'cari' ? 'Ketik nama untuk mencari.' : mode === 'kelas' && !kelasSel ? 'Pilih kelas.' : 'Tidak ada data.'}</li>`}</ul></div>`;
    const kq = $('#kq', box);
    if (mode === 'cari') { kq.focus(); kq.setSelectionRange(kq.value.length, kq.value.length); }
  };
  const reload = async () => { ov = await api('consumption.overview'); render(); };
  box.addEventListener('input', debounce((e) => { if (e.target.id === 'kq') render(); }, 200));
  box.addEventListener('change', (e) => { if (e.target.id === 'ks') { kelasSel = e.target.value; render(); } });
  box.addEventListener('click', async (e) => {
    const it = e.target.closest('[data-item]'); const md = e.target.closest('[data-mode]'); const g = e.target.closest('[data-give]');
    if (it) { itemId = it.dataset.item; sessionStorage.setItem('pkm.konsItem', itemId); render(); }
    if (md) { mode = md.dataset.mode; render(); }
    if (g) {
      g.disabled = true;
      try {
        const r = await api('consumption.give', { item_id: itemId, penerima_id: g.dataset.give, penerima_jenis: g.dataset.jenis });
        if (r.ok) {
          const host = document.querySelector('.toast-host') || document.body;
          toast('Tercatat diterima.', 'ok');
          const undoBtn = document.createElement('button');
          undoBtn.className = 'btn small secondary mt-8'; undoBtn.textContent = 'Batalkan (10 detik)';
          undoBtn.addEventListener('click', async () => { try { await api('consumption.undo', { id: r.id, alasan: 'salah ketuk' }); toast('Dibatalkan.'); reload(); } catch (err) { toast(errorText(err), 'err'); } undoBtn.remove(); });
          host.appendChild(undoBtn); setTimeout(() => undoBtn.remove(), 10000);
        } else toast(r.message, 'err');
        await reload();
      } catch (err) { toast(errorText(err), 'err'); g.disabled = false; }
    }
  });
  render();
}

// ====================================================================== rundown & MC
export async function rundown(main, ctx) {
  const canRun = ctx.can('rundown', ['K', 'D']);
  let rowsCache = [];
  await crudPage(main, {
    entity: 'rundown', title: 'Rundown acara',
    desc: 'Urutan otomatis menurut jam, durasi, peringatan bentrok, waktu rencana vs aktual.',
    filters: ['status'],
    titleField: 'agenda',
    sub: (r, refs) => `<div class="meta">${esc(r.mulai_rencana)}–${esc(r.selesai_rencana)} (${r._durasi} menit)${r.mulai_aktual ? ' · aktual ' + esc(r.mulai_aktual) + '–' + esc(r.selesai_aktual || '…') : ''}${r.pic_member_id ? ' · PIC ' + esc(refName(refs, 'members', r.pic_member_id)) : ''}</div>
      ${r._bentrok && r._bentrok.length ? `<div class="alert warn small mt-8 mb-0">Bentrok dengan: ${esc(r._bentrok.join(', '))}</div>` : ''}`,
    onReload: (rows) => { rowsCache = rows; },
    actions: canRun ? [
      { label: 'Mulai sekarang', show: (r) => r.status === 'Belum', run: async (row, reload) => { await api('crud.save', { entity: 'rundown', record: { id: row.id, status: 'Berjalan', mulai_aktual: nowHm() } }); reload(); } },
      { label: 'Selesai', show: (r) => r.status === 'Berjalan', run: async (row, reload) => { await api('crud.save', { entity: 'rundown', record: { id: row.id, status: 'Selesai', selesai_aktual: nowHm() } }); reload(); } }
    ] : [],
    toolbar: () => [{ label: 'Tampilan MC/operator', run: () => mcMode(rowsCache, canRun) }],
    before: async (box, rows) => {
      rowsCache = rows;
      box.innerHTML = howto('rundown', 'Cara memakai Rundown', `
        <p class="small">Rundown adalah susunan acara hari-H, jam demi jam. Dipakai MC dan panitia untuk memantau jalannya acara.</p>
        ${flow([
          ['Tampilan kartu atau tabel', '"Kartu" untuk bekerja di HP, "Tabel" untuk daftar resmi seperti lampiran proposal atau laporan akhir.'],
          ['Cetak lampiran', 'Tekan "Cetak lampiran" untuk kertas A4 siap cetak atau simpan sebagai PDF (kop, tabel, kaki dokumen otomatis).'],
          ['Hari-H: Tampilan MC/operator', 'Layar besar berisi acara berjalan, sisa waktu, naskah MC, dan acara berikutnya. Tombol Mulai/Selesai mencatat waktu aktual.']
        ])}`);
    },
    table: { doc: 'Susunan Acara (Rundown)', ttd: { divisi: 'Acara' }, cols: [
      { h: 'No', cls: 'c', v: (r, no) => String(no) },
      { h: 'Waktu (WIB)', cls: 'nw', v: (r) => `${r.mulai_rencana} – ${r.selesai_rencana}` },
      { h: 'Durasi', cls: 'c nw', v: (r) => (r._durasi !== undefined ? r._durasi + ' mnt' : '') },
      { h: 'Kegiatan', v: (r) => r.agenda + (r.deskripsi ? ' — ' + r.deskripsi : '') },
      { h: 'Penanggung jawab', v: (r, n, refs) => refName(refs, 'members', r.pic_member_id) || refName(refs, 'divisions', r.division_id) || '-' },
      { h: 'Tempat', v: (r) => r.lokasi || '-' }
    ] }
  });
}

function nowHm() { return new Date(Date.now() + 7 * 3600000).toISOString().slice(11, 16); }

function mcMode(rows, canRun) {
  const list = rows.filter((r) => r.status !== 'Dibatalkan');
  const el = document.createElement('div');
  el.className = 'mc-screen';
  const render = () => {
    const now = nowHm();
    let idx = list.findIndex((r) => r.status === 'Berjalan');
    if (idx === -1) idx = list.findIndex((r) => r.status === 'Belum');
    const cur = list[idx];
    const next = list[idx + 1];
    let remain = '';
    if (cur) {
      const [h, m] = cur.selesai_rencana.split(':').map(Number);
      const [nh, nm] = now.split(':').map(Number);
      const diff = h * 60 + m - (nh * 60 + nm);
      remain = diff >= 0 ? `Sisa ${diff} menit menurut rencana` : `Lewat ${-diff} menit dari rencana`;
    }
    el.innerHTML = `<div class="time">${now} WIB · ${esc(remain)}</div>
      <div class="now">${cur ? esc(cur.agenda) : 'Semua agenda selesai'}</div>
      ${cur ? `<div class="time">${esc(cur.mulai_rencana)}–${esc(cur.selesai_rencana)}${cur.lokasi ? ' · ' + esc(cur.lokasi) : ''}</div>` : ''}
      ${cur && cur.catatan_mc ? `<div class="script">${esc(cur.catatan_mc)}</div>` : ''}
      ${cur && cur.perlengkapan ? `<div class="next">Perlengkapan: ${esc(cur.perlengkapan)}</div>` : ''}
      ${next ? `<div class="next mt-16">Berikutnya: ${esc(next.mulai_rencana)} ${esc(next.agenda)}</div>` : ''}
      <div class="btn-row mt-16">${canRun && cur ? (cur.status === 'Belum' ? '<button class="btn" data-start>Mulai</button>' : '<button class="btn" data-finish>Selesai & lanjut</button>') : ''}<button class="btn" data-close-mc>Tutup</button></div>`;
  };
  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-close-mc]')) { clearInterval(t); el.remove(); return; }
    const cur = list.find((r) => r.status === 'Berjalan') || list.find((r) => r.status === 'Belum');
    try {
      if (e.target.closest('[data-start]')) { await api('crud.save', { entity: 'rundown', record: { id: cur.id, status: 'Berjalan', mulai_aktual: nowHm() } }); cur.status = 'Berjalan'; cur.mulai_aktual = nowHm(); }
      if (e.target.closest('[data-finish]')) { await api('crud.save', { entity: 'rundown', record: { id: cur.id, status: 'Selesai', selesai_aktual: nowHm() } }); cur.status = 'Selesai'; }
      render();
    } catch (err) { toast(errorText(err), 'err'); }
  });
  const t = setInterval(render, 30000);
  render();
  document.body.appendChild(el);
}

export async function inventaris(main, ctx) {
  await crudPage(main, {
    entity: 'inventaris', title: 'Perlengkapan & inventaris', filters: ['status_cek', 'sumber'],
    toolbar: () => (ctx && ctx.can('tugas', ['K']) ? [{ label: 'Jadikan tugas', run: (reload) => isiOtomatis('perlengkapan', reload) }] : []),
    before: async (box) => {
      box.innerHTML = howto('inventaris', 'Fungsi Perlengkapan dan cara memakainya', `
        <p class="small"><strong>Fungsi:</strong> daftar semua barang yang dibutuhkan hari-H (dibeli, milik panitia, atau pinjaman), siapa yang membawa, dan sudah siap atau belum. Tujuannya agar tidak ada barang yang lupa atau tertinggal.</p>
        ${flow([
          ['Catat barang', 'Tekan "Tambah": nama, jumlah, dan sumber (Beli, Milik panitia, atau Pinjam). Untuk pinjaman, isi pemiliknya.'],
          ['Jadikan tugas', 'Tekan "Jadikan tugas": setiap barang (dan item konsumsi) otomatis menjadi tugas "Siapkan: …" di menu Tugas, tanpa menggandakan yang sudah ada.'],
          ['Cek kesiapan', 'Ubah status cek menjadi "Sudah dicek" saat barang sudah ada di tangan. Isi penanggung jawab (PIC) bila perlu.'],
          ['Pinjaman dikembalikan', 'Setelah acara, tekan "Tandai dikembalikan" pada barang pinjaman agar tidak ada yang terlupa.']
        ])}`);
    },
    table: { doc: 'Daftar Perlengkapan Kegiatan', ttd: { divisi: 'Perlengkapan' }, cols: [
      { h: 'No', cls: 'c', v: (r, no) => String(no) },
      { h: 'Barang', v: (r) => r.nama },
      { h: 'Jumlah', cls: 'c', v: (r) => String(r.jumlah ?? '') },
      { h: 'Sumber', v: (r) => r.sumber || '-' },
      { h: 'PIC', v: (r, n, refs) => refName(refs, 'members', r.pic_member_id) || '-' },
      { h: 'Status', v: (r) => r.status_cek || '-' }
    ] },
    desc: 'Barang milik panitia dan pinjaman. Catat tanggal pinjam dan kembali agar tidak ada barang tertinggal.',
    sub: (r) => (r.sumber === 'Pinjam' && r.status_cek !== 'Dikembalikan' && r.pemilik ? `<div class="meta">Pinjaman dari ${esc(r.pemilik)} · belum dikembalikan</div>` : ''),
    actions: [{ label: 'Tandai dikembalikan', show: (r) => r._canEdit && r.sumber === 'Pinjam' && r.status_cek !== 'Dikembalikan', run: async (row, reload) => {
      await api('crud.save', { entity: 'inventaris', record: { id: row.id, status_cek: 'Dikembalikan', dikembalikan_at: new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10) } }); reload();
    } }]
  });
}
