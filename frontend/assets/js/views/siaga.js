/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/** Kesiapan (mode gladi H-1: pemeriksaan otomatis) dan Checklist hari-H per divisi. */
import { api } from '../api.js';
import { esc, $, $$, toast, errorText, tabs, busy, confirmDialog } from '../ui.js';
import { howto } from '../guide.js';
import { wClass } from '../game-ui.js';
import { openLampiran, formalTable, kopLampiran, kakiLampiran } from '../print.js';

const MARK = { ok: ['✔', 'Siap'], warn: ['!', 'Perlu perhatian'], fail: ['✖', 'Belum siap'] };

async function kesiapan(box) {
  box.innerHTML = '<div class="skeleton"></div>';
  const r = await api('readiness.check');
  const verdict = { siap: ['ok', 'Siap jalan', 'Semua pemeriksaan lolos.'], hampir: ['warn', 'Hampir siap', 'Tidak ada yang gagal, tetapi masih ada butir yang perlu perhatian.'], belum: ['err', 'Belum siap', 'Ada butir merah yang harus dibereskan sebelum hari-H.'] }[r.putusan];
  const grup = {};
  r.butir.forEach((b) => { (grup[b.grup] = grup[b.grup] || []).push(b); });
  const hm = r.hMinus === null ? 'Tanggal kegiatan belum diisi' : r.hMinus > 0 ? `H-${r.hMinus}` : r.hMinus === 0 ? 'Hari-H' : `H+${-r.hMinus}`;
  box.innerHTML = `<div class="alert ${verdict[0]} readiness"><strong>${esc(verdict[1])}</strong> · ${esc(hm)}<br><span class="small">${esc(verdict[2])} ${r.hitung.fail} belum siap, ${r.hitung.warn} perlu perhatian, ${r.hitung.ok} siap.</span></div>
    <div class="btn-row"><button class="btn secondary" id="rd-re">Periksa ulang</button><button class="btn secondary" id="rd-pr">Cetak hasil pemeriksaan</button></div>
    ${Object.keys(grup).map((g) => `<section class="card"><h3>${esc(g)}</h3><ul class="list">${grup[g].map((b) => `<li class="list-item chk ${b.status}"><div class="row"><span class="chk-mark" aria-label="${esc(MARK[b.status][1])}">${MARK[b.status][0]}</span><span class="title">${esc(b.label)}</span>${b.link && b.status !== 'ok' ? `<a class="btn small secondary" href="${esc(b.link)}">Buka</a>` : ''}</div><div class="meta">${esc(b.detail)}</div></li>`).join('')}</ul></section>`).join('')}
    <p class="small muted">Pemeriksaan hanya membaca data dan menghitung. Tidak ada yang diubah. Hasil ini tidak menggantikan gladi sungguhan dengan HP dan proyektor.</p>`;
  $('#rd-re', box).addEventListener('click', () => kesiapan(box).catch((e) => toast(errorText(e), 'err')));
  $('#rd-pr', box).addEventListener('click', () => openLampiran({
    title: 'Hasil pemeriksaan kesiapan',
    build: async () => `${await kopLampiran({ judul: 'Hasil Pemeriksaan Kesiapan', sub: hm })}${formalTable([
      { h: 'No', cls: 'c', v: (x, n) => String(n) }, { h: 'Kelompok', v: (x) => x.grup }, { h: 'Pemeriksaan', v: (x) => x.label }, { h: 'Status', cls: 'nw', v: (x) => MARK[x.status][1] }, { h: 'Keterangan', v: (x) => x.detail }
    ], r.butir)}${kakiLampiran(r.butir.length + ' butir')}`
  }));
}

async function checklist(box, ctx) {
  box.innerHTML = '<div class="skeleton"></div>';
  const data = await api('checklist.list');
  let filter = sessionStorage.getItem('pkm.clDiv') || '';
  const items = data.items;
  const draw = () => {
    const shown = items.filter((i) => !filter || i.division_id === filter);
    const done = items.filter((i) => i.selesai).length;
    box.innerHTML = `${howto('checklist', 'Cara memakai Checklist hari-H', `<p class="small mb-0">Setiap butir adalah pekerjaan yang harus beres pada fasenya. <strong>Centang saat selesai</strong>: sistem mencatat siapa dan kapan. Semua panitia boleh mencentang. Pilih divisi Anda di filter agar yang tampil hanya milik Anda. Ketua dan pengelola operasional dapat menambah atau menghapus butir.</p>`)}
      ${items.length ? `<div class="card"><div class="row"><strong>${done} dari ${items.length} selesai</strong><span class="spacer"></span><span class="small muted">${shown.length} butir tampil</span></div><div class="meter"><span class="${wClass(items.length ? done / items.length : 0)}"></span></div>
        <div class="toolbar mb-0"><select id="cl-div" aria-label="Filter divisi"><option value="">Semua divisi</option>${data.divisi.map((d) => `<option value="${esc(d.id)}" ${d.id === filter ? 'selected' : ''}>${esc(d.nama)}</option>`).join('')}</select>
        <button class="btn secondary small" id="cl-pr">Cetak checklist</button></div></div>`
        : `<div class="alert info">Belum ada checklist. ${data.bisaKelola ? 'Tekan tombol di bawah untuk mengisi butir standar (bisa diubah setelahnya).' : 'Minta Ketua mengisi checklist standar.'}</div>${data.bisaKelola ? '<button class="btn" id="cl-seed">Isi checklist standar</button>' : ''}`}
      ${data.fase.map((f) => { const rows = shown.filter((i) => i.fase === f); return rows.length ? `<section class="card"><h3>${esc(f)}</h3><ul class="list">${rows.map((i) => `<li class="list-item cl-item ${i.selesai ? 'done' : ''}" data-id="${esc(i.id)}"><label class="check"><input type="checkbox" ${i.selesai ? 'checked' : ''}> <span>${esc(i.item)}</span></label>
          <div class="meta">${esc(i.divisi)}${i.selesai ? ` · selesai oleh ${esc(i.oleh)}` : ''}${data.bisaKelola ? ' · <button type="button" class="link-btn" data-del>hapus</button>' : ''}</div></li>`).join('')}</ul></section>` : ''; }).join('')}
      ${data.bisaKelola && items.length ? `<section class="card"><h3>Tambah butir</h3><form id="cl-add" class="grid two"><div class="field"><label for="cl-i">Butir</label><input id="cl-i" maxlength="200" required></div>
        <div class="field"><label for="cl-f">Fase</label><select id="cl-f">${data.fase.map((f) => `<option>${esc(f)}</option>`).join('')}</select></div>
        <div class="field"><label for="cl-d">Divisi</label><select id="cl-d"><option value="">Umum</option>${data.divisi.map((d) => `<option value="${esc(d.id)}">${esc(d.nama)}</option>`).join('')}</select></div>
        <div class="field"><label>&nbsp;</label><button class="btn" type="submit">Tambah</button></div></form></section>` : ''}`;
    const sel = $('#cl-div', box);
    if (sel) sel.addEventListener('change', () => { filter = sel.value; sessionStorage.setItem('pkm.clDiv', filter); draw(); });
    const seed = $('#cl-seed', box);
    if (seed) seed.addEventListener('click', async () => {
      const done2 = busy(seed, 'Mengisi…');
      try { const r = await api('checklist.seed', {}, { timeoutMs: 60000 }); toast(`${r.dibuat} butir ditambahkan.`, 'ok'); checklist(box, ctx); } catch (e) { toast(errorText(e), 'err'); done2(); }
    });
    const pr = $('#cl-pr', box);
    if (pr) pr.addEventListener('click', () => openLampiran({
      title: 'Checklist hari-H',
      build: async () => `${await kopLampiran({ judul: 'Checklist Hari-H' })}${formalTable([
        { h: 'No', cls: 'c', v: (x, n) => String(n) }, { h: 'Butir', v: (x) => x.item }, { h: 'Divisi', v: (x) => x.divisi }, { h: 'Selesai', cls: 'c', v: (x) => (x.selesai ? '✔' : '') }, { h: 'Paraf', cls: 'ttd', v: () => '' }
      ], shown, { group: (x) => x.fase })}${kakiLampiran(shown.length + ' butir')}`
    }));
    const add = $('#cl-add', box);
    if (add) add.addEventListener('submit', async (e) => {
      e.preventDefault();
      const done2 = busy(e.submitter, 'Menambah…');
      try { await api('checklist.add', { item: $('#cl-i', box).value, fase: $('#cl-f', box).value, division_id: $('#cl-d', box).value }); toast('Butir ditambahkan.', 'ok'); checklist(box, ctx); } catch (err) { toast(errorText(err), 'err'); done2(); }
    });
  };
  draw();
  // Pasang ulang pendengar tiap checklist() dipanggil (kotak yang sama dipakai ulang), supaya tidak menumpuk dan tidak memakai data lama.
  if (box._cl) { box.removeEventListener('change', box._cl.ch); box.removeEventListener('click', box._cl.ck); }
  const ch = async (e) => {
    const cb = e.target.closest('.cl-item input[type=checkbox]');
    if (!cb) return;
    const li = cb.closest('.cl-item');
    const it = items.find((x) => x.id === li.dataset.id);
    if (!it) return;
    const was = it.selesai;
    it.selesai = cb.checked; li.classList.toggle('done', cb.checked); // tampil seketika
    try {
      const r = await api('checklist.toggle', { id: it.id, selesai: cb.checked });
      it.oleh = r.oleh; it.waktu = r.waktu;
      const m = $('.meta', li); if (m) m.firstChild.textContent = it.divisi + (it.selesai ? ` · selesai oleh ${it.oleh}` : '');
    } catch (err) { it.selesai = was; cb.checked = was; li.classList.toggle('done', was); toast(errorText(err), 'err'); }
  };
  const ck = async (e) => {
    const del = e.target.closest('[data-del]');
    if (!del) return;
    const li = del.closest('.cl-item');
    if (!(await confirmDialog('Hapus butir?', 'Butir checklist ini akan dihapus dari daftar.', 'Hapus', true))) return;
    try { await api('checklist.remove', { id: li.dataset.id }); toast('Butir dihapus.', 'ok'); checklist(box, ctx); } catch (err) { toast(errorText(err), 'err'); }
  };
  box.addEventListener('change', ch);
  box.addEventListener('click', ck);
  box._cl = { ch, ck };
}

export async function siaga(main, ctx) {
  const list = [{ id: 'kesiapan', label: 'Kesiapan (gladi H-1)' }, { id: 'checklist', label: 'Checklist hari-H' }];
  let active = sessionStorage.getItem('pkm.tabSiaga');
  if (!list.some((t) => t.id === active)) active = list[0].id;
  main.innerHTML = `<div class="page-head"><div><h1>Siaga hari-H</h1><p class="muted small">Pemeriksaan kesiapan otomatis dan checklist per divisi.</p></div></div>${tabs(list, active)}<div id="tab"></div>`;
  const show = (id) => {
    sessionStorage.setItem('pkm.tabSiaga', id);
    $$('.tab', main).forEach((t) => { const on = t.dataset.tab === id; t.classList.toggle('active', on); t.setAttribute('aria-selected', String(on)); });
    const box = $('#tab', main);
    (id === 'kesiapan' ? kesiapan(box) : checklist(box, ctx)).catch((e) => { box.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; });
  };
  main.addEventListener('click', (e) => { const t = e.target.closest('.tab'); if (t) show(t.dataset.tab); });
  show(active);
}
