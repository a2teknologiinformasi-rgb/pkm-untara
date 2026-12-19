/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * crud.js — Halaman daftar + formulir umum yang dibangun dari definisi field di server (crud.meta).
 * Satu sumber aturan: validasi dan hak akses tetap diputuskan server.
 */
import { api, apiSWR } from './api.js';
import { formalTable, kopLampiran, blokTtd, kakiLampiran, openLampiran } from './print.js';
import { esc, $, $$, toast, busy, openDialog, confirmDialog, errorText, badge, money, shortDate, dateTime, toLocalInput,
  compressImage, blobToBase64, base64ToBlob, downloadBlob, debounce } from './ui.js';

let refsCache = null;
let refsAt = 0;
export async function getRefs(force = false) {
  if (!refsCache || force || Date.now() - refsAt > 60000) {
    // Dari cache perangkat bila ada (langsung), lalu diperbarui di latar. Objek yang sama dimutakhirkan agar formulir terbuka ikut baru.
    const r = await apiSWR('refs', {}, { fresh: force, onUpdate: (f) => { if (refsCache) { Object.keys(refsCache).forEach((k) => delete refsCache[k]); Object.assign(refsCache, f); } else refsCache = f; refsAt = Date.now(); } });
    if (refsCache && !force) { Object.keys(refsCache).forEach((k) => delete refsCache[k]); Object.assign(refsCache, r); } else refsCache = r;
    refsAt = Date.now();
  }
  return refsCache;
}
export function invalidateRefs() { refsCache = null; }

export function refName(refs, ref, id) {
  if (!id) return '';
  const list = refs[ref] || [];
  const r = list.find((x) => x.id === id);
  return r ? r.nama : '';
}

/** Tampilkan nilai field secara ramah. */
export function fmtValue(f, v, refs) {
  if (v === null || v === undefined || v === '') return '';
  switch (f.type) {
    case 'ref': return refName(refs, f.ref, v);
    case 'date': return shortDate(v);
    case 'datetime': return dateTime(v);
    case 'number': return /\(Rp\)/.test(f.label) ? money(v) : Number(v).toLocaleString('id-ID');
    case 'bool': return v ? 'Ya' : '';
    case 'files': return Array.isArray(v) && v.length ? v.length + ' berkas' : '';
    case 'file': return 'Berkas terlampir';
    case 'lines': return Array.isArray(v) ? v.join(' · ') : String(v);
    default: return String(v);
  }
}

/** Ambil berkas dari server lalu tampilkan (gambar) atau tawarkan buka/unduh. */
export async function viewFile(id) {
  const d = openDialog('<h2>Memuat berkas…</h2><div class="loading-line"></div><div class="dialog-actions"><button class="btn secondary" data-close>Tutup</button></div>');
  try {
    const f = await api('files.get', { id }, { timeoutMs: 60000 });
    const blob = base64ToBlob(f.base64, f.mimeType);
    const url = URL.createObjectURL(blob);
    const isImg = /^image\//.test(f.mimeType);
    d.innerHTML = `<h2>${esc(f.name)}</h2>
      ${isImg ? `<img class="preview-img" src="${url}" alt="${esc(f.name)}">` : `<p class="muted small">${esc(f.mimeType)} · ${Math.round(f.size / 1024)} KB</p>`}
      <div class="dialog-actions">
        <a class="btn secondary" href="${url}" target="_blank" rel="noopener">Buka</a>
        <button class="btn secondary" id="dl">Unduh</button>
        <button class="btn" data-close>Tutup</button>
      </div>`;
    $('#dl', d).addEventListener('click', () => downloadBlob(blob, f.name));
  } catch (e) {
    d.innerHTML = `<h2>Gagal memuat</h2><div class="alert err">${esc(errorText(e))}</div><div class="dialog-actions"><button class="btn" data-close>Tutup</button></div>`;
  }
}

/** Unggah berkas (foto dikompres). Mengembalikan id berkas Drive. */
export async function uploadFile(file, folder) {
  let blob = file, name = file.name || 'berkas', mime = file.type || 'application/octet-stream';
  if (/^image\/(jpeg|png|webp|heic|heif)$/.test(mime) || /\.(heic|heif)$/i.test(name)) {
    const c = await compressImage(file);
    blob = c.blob; mime = 'image/jpeg'; name = name.replace(/\.\w+$/, '') + '.jpg';
  }
  if (blob.size > 10 * 1024 * 1024) throw new Error('Berkas lebih dari 10 MB.');
  const r = await api('files.upload', { folder, file: { name, mimeType: mime, base64: await blobToBase64(blob) } }, { timeoutMs: 120000 });
  return r.id;
}

function inputFor(f, value, refs, disabled) {
  const id = 'f-' + f.name;
  const dis = disabled ? 'disabled' : '';
  const req = f.required ? 'required' : '';
  let input;
  switch (f.type) {
    case 'longtext': input = `<textarea id="${id}" ${req} ${dis}>${esc(value || '')}</textarea>`; break;
    case 'lines': input = `<textarea id="${id}" ${req} ${dis}>${esc(Array.isArray(value) ? value.join('\n') : value || '')}</textarea>`; break;
    case 'number': input = `<input id="${id}" type="number" inputmode="decimal" ${f.min !== undefined && f.min !== null ? `min="${f.min}"` : ''} ${f.max !== undefined && f.max !== null ? `max="${f.max}"` : ''} value="${esc(value ?? '')}" ${req} ${dis}>`; break;
    case 'date': input = `<input id="${id}" type="date" value="${esc(value || '')}" ${req} ${dis}>`; break;
    case 'time': input = `<input id="${id}" type="time" value="${esc(value || '')}" ${req} ${dis}>`; break;
    case 'datetime': input = `<input id="${id}" type="datetime-local" value="${esc(toLocalInput(value))}" ${req} ${dis}>`; break;
    case 'url': input = `<input id="${id}" type="url" inputmode="url" placeholder="https://" value="${esc(value || '')}" ${req} ${dis}>`; break;
    case 'bool': return `<div class="field"><label class="check"><input id="${id}" type="checkbox" ${value ? 'checked' : ''} ${dis}> ${esc(f.label)}</label>${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}</div>`;
    case 'enum': input = `<select id="${id}" ${req} ${dis}>${f.required ? '' : '<option value="">–</option>'}${f.options.map((o) => `<option ${o === value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`; break;
    case 'ref': input = `<select id="${id}" ${req} ${dis}><option value="">–</option>${(refs[f.ref] || []).map((o) => `<option value="${esc(o.id)}" ${o.id === value ? 'selected' : ''}>${esc(o.nama)}${o.divisi ? ' · ' + esc(o.divisi) : ''}</option>`).join('')}</select>`; break;
    case 'file':
      input = `<div class="file-field" data-file="${esc(f.name)}" data-value="${esc(value || '')}">
        <span class="small muted" data-label>${value ? 'Berkas terlampir' : 'Belum ada berkas'}</span>
        ${value ? `<button type="button" class="btn secondary small" data-view="${esc(value)}">Lihat</button>` : ''}
        ${disabled ? '' : `<label class="btn secondary small">Pilih berkas<input type="file" class="sr-only" accept="image/*,application/pdf,.doc,.docx,.ppt,.pptx"></label>`}
      </div>`;
      break;
    case 'files':
      input = `<div class="file-field" data-files="${esc(f.name)}" data-value="${esc(JSON.stringify(value || []))}">
        <span class="small muted" data-label>${(value || []).length} berkas</span>
        ${(value || []).map((v, i) => `<button type="button" class="btn secondary small" data-view="${esc(v)}">Lihat ${i + 1}</button>`).join('')}
        ${disabled ? '' : `<label class="btn secondary small">Tambah berkas<input type="file" class="sr-only" accept="image/*,application/pdf"></label>`}
      </div>`;
      break;
    case 'json': return '';
    default: input = `<input id="${id}" value="${esc(value ?? '')}" ${f.max ? `maxlength="${f.max}"` : ''} ${req} ${dis}>`;
  }
  return `<div class="field"><label for="${id}">${esc(f.label)}${f.required ? ' *' : ''}</label>${input}${f.hint ? `<div class="hint">${esc(f.hint)}</div>` : ''}</div>`;
}

function readValue(f, root) {
  if (f.type === 'file') return $(`[data-file="${f.name}"]`, root).dataset.value || '';
  if (f.type === 'files') return JSON.parse($(`[data-files="${f.name}"]`, root).dataset.value || '[]');
  const el = $('#f-' + f.name, root);
  if (!el) return undefined;
  if (f.type === 'bool') return el.checked;
  return el.value;
}

/**
 * Buka formulir tambah/ubah. opts: {folder, title, onSaved, prefill, hide:[], only:[]}
 */
export function openForm(meta, refs, record, opts = {}) {
  const isNew = !record || !record.id;
  const selfOnly = !isNew && meta.selfFields && !meta.levels.some((l) => ['K', 'D', 'A'].includes(l)) ? meta.selfFields : null;
  const fields = meta.fields.filter((f) => !f.readonly && f.type !== 'json' && !(opts.hide || []).includes(f.name) && (!opts.only || opts.only.includes(f.name)));
  const val = (f) => (record && f.name in record ? record[f.name] : (opts.prefill && f.name in opts.prefill ? opts.prefill[f.name] : f.def ?? ''));
  const d = openDialog(`
    <h2>${esc(opts.title || (isNew ? 'Tambah ' : 'Ubah ') + meta.label.toLowerCase())}</h2>
    <div id="fmsg"></div>
    <form id="cf" novalidate>
      ${fields.map((f) => inputFor(f, val(f), refs, selfOnly && !selfOnly.includes(f.name))).join('')}
      <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn" type="submit">Simpan</button></div>
    </form>`);
  // Unggah berkas
  d.addEventListener('change', async (e) => {
    const input = e.target;
    if (input.type !== 'file' || !input.files[0]) return;
    const box = input.closest('[data-file],[data-files]');
    const label = $('[data-label]', box);
    label.textContent = 'Mengunggah…';
    try {
      const id = await uploadFile(input.files[0], opts.folder || 'dokumentasi');
      if (box.dataset.file) { box.dataset.value = id; label.textContent = 'Berkas baru terunggah'; }
      else { const arr = JSON.parse(box.dataset.value || '[]'); arr.push(id); box.dataset.value = JSON.stringify(arr); label.textContent = arr.length + ' berkas'; }
      toast('Berkas terunggah.', 'ok');
    } catch (err) { label.textContent = 'Gagal: ' + errorText(err); }
    input.value = '';
  });
  d.addEventListener('click', (e) => { const v = e.target.closest('[data-view]'); if (v) viewFile(v.dataset.view); });
  $('#cf', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    const rec = isNew ? {} : { id: record.id };
    fields.forEach((f) => { if (!selfOnly || selfOnly.includes(f.name)) rec[f.name] = readValue(f, d); });
    if (opts.extra) Object.assign(rec, opts.extra);
    const done = busy(e.submitter, 'Menyimpan…');
    try {
      const saved = await api('crud.save', { entity: meta.key, record: rec });
      toast('Tersimpan.', 'ok');
      d.close();
      if (opts.onSaved) opts.onSaved(saved);
    } catch (err) {
      $('#fmsg', d).innerHTML = `<div class="alert err">${esc(errorText(err))}</div>`;
      done();
    }
  });
  return d;
}

/**
 * Halaman daftar umum.
 * opts: {entity, title, desc, folder, filters:[field], titleField, sub:(row,refs)=>html, actions:[{label, show(row), run(row, reload)}],
 *        toolbar:(reload)=>[{label, run}], before:(container)=>Promise, empty}
 */
export async function crudPage(main, opts) {
  main.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
  // Tiga pembacaan berjalan BERSAMAAN (dulu berurutan) dan memakai cache perangkat bila ada: halaman yang pernah dibuka tampil seketika.
  let rows = [];
  let render = () => {};
  const onListUpdate = (fresh) => { rows = fresh; if (main.isConnected) { render(); if (opts.onReload) opts.onReload(rows); } };
  const [meta, refs, firstRows] = await Promise.all([
    apiSWR('crud.meta', { entity: opts.entity }, { ttl: 5 * 60000 }),
    getRefs(),
    apiSWR('crud.list', { entity: opts.entity }, { onUpdate: onListUpdate })
  ]);
  rows = firstRows;
  const listFields = meta.fields.filter((f) => f.list);
  const titleField = opts.titleField || listFields[0].name;
  const filterFields = (opts.filters || []).map((n) => meta.fields.find((f) => f.name === n)).filter(Boolean);
  main.innerHTML = `
    ${opts.noHead ? '' : `<div class="page-head"><div><h1>${esc(opts.title || meta.label)}</h1>${opts.desc ? `<p class="muted small">${esc(opts.desc)}</p>` : ''}</div>
      <div class="btn-row">${opts.table ? `<div class="view-switch" role="group" aria-label="Tampilan"><button type="button" data-vm="kartu">Kartu</button><button type="button" data-vm="tabel">Tabel</button></div>` : ''}
      ${(opts.toolbar ? opts.toolbar() : []).map((t, i) => `<button class="btn secondary" data-tb="${i}">${esc(t.label)}</button>`).join('')}
      ${opts.table ? '<button class="btn secondary" id="print-lamp">Cetak lampiran</button>' : ''}
      ${meta.canCreate && !opts.noCreate ? '<button class="btn" id="add">Tambah</button>' : ''}</div></div>`}
    <div id="before"></div>
    <div class="toolbar">
      <input type="search" id="q" placeholder="Cari…" aria-label="Cari">
      ${filterFields.map((f) => `<select data-filter="${esc(f.name)}" aria-label="${esc(f.label)}"><option value="">Semua ${esc(/^[A-Z]{2,}$/.test(f.label) ? f.label : f.label.toLowerCase())}</option>
        ${(f.type === 'ref' ? (refs[f.ref] || []).map((o) => `<option value="${esc(o.id)}">${esc(o.nama)}</option>`) : (f.options || [...new Set(rows.map((r) => r[f.name]).filter(Boolean))].sort()).map((o) => `<option>${esc(o)}</option>`)).join('')}</select>`).join('')}
    </div>
    <div class="card"><p class="small muted mb-0" id="count"></p><ul class="list" id="list"></ul><div class="table-wrap hidden" id="tbl"></div></div>`;
  const viewKey = 'pkm.view.' + opts.entity;
  let mode = 'kartu';
  try { mode = opts.table ? (sessionStorage.getItem(viewKey) || opts.table.default || 'kartu') : 'kartu'; } catch { /* abaikan */ }
  let lastShown = [];
  if (opts.before) await opts.before($('#before', main), rows, refs, meta);

  render = () => {
    const q = $('#q', main).value.trim().toLowerCase();
    const filters = $$('[data-filter]', main).map((s) => [s.dataset.filter, s.value]).filter((x) => x[1]);
    const shown = rows.filter((r) => {
      if (filters.some(([k, v]) => String(r[k]) !== v)) return false;
      if (!q) return true;
      return meta.fields.some((f) => String(fmtValue(f, r[f.name], refs)).toLowerCase().includes(q));
    });
    $('#count', main).textContent = `${shown.length} dari ${rows.length} data`;
    lastShown = shown;
    if (opts.table) {
      $$('[data-vm]', main).forEach((b) => b.classList.toggle('on', b.dataset.vm === mode));
      $('#tbl', main).classList.toggle('hidden', mode !== 'tabel');
      $('#list', main).classList.toggle('hidden', mode === 'tabel');
      if (mode === 'tabel') $('#tbl', main).innerHTML = formalTable(opts.table.cols, shown.slice(0, 500), { ctx: refs, empty: opts.empty || 'Belum ada data.', group: opts.table.group });
    }
    $('#list', main).innerHTML = shown.length ? shown.map((r) => {
      const metaLine = listFields.filter((f) => f.name !== titleField && f.type !== 'enum')
        .map((f) => { const v = fmtValue(f, r[f.name], refs); return v ? `<span>${esc(f.label)}: ${esc(v)}</span>` : ''; }).filter(Boolean).join(' · ');
      const badges = listFields.filter((f) => f.type === 'enum' && r[f.name]).map((f) => badge(r[f.name])).join('');
      const acts = (opts.actions || []).filter((a) => !a.show || a.show(r));
      return `<li class="list-item" data-id="${esc(r.id)}">
        <div class="title">${esc(fmtValue(meta.fields.find((f) => f.name === titleField), r[titleField], refs) || '(tanpa judul)')}</div>
        ${metaLine ? `<div class="meta">${metaLine}</div>` : ''}
        ${opts.sub ? opts.sub(r, refs) : ''}
        <div class="badges">${badges}${r._terlambat ? badge('Terlambat') : ''}</div>
        <div class="actions">
          ${r._canEdit ? '<button class="btn secondary small" data-act="edit">Ubah</button>' : ''}
          ${acts.map((a, i) => `<button class="btn secondary small" data-act="c${(opts.actions || []).indexOf(a)}">${esc(typeof a.label === 'function' ? a.label(r) : a.label)}</button>`).join('')}
          ${r._canDelete ? '<button class="btn ghost small" data-act="del">Hapus</button>' : ''}
        </div></li>`;
    }).join('') : `<li class="empty">${esc(opts.empty || 'Belum ada data.')}</li>`;
  };
  const reload = async () => { rows = await api('crud.list', { entity: opts.entity }); render(); if (opts.onReload) opts.onReload(rows); };
  // Setelah simpan: baris langsung diperbarui di layar dari hasil server, data lengkap menyusul di latar.
  const patchRow = (saved) => {
    if (!saved || typeof saved !== 'object' || !saved.id) return;
    const i = rows.findIndex((r) => r.id === saved.id);
    if (i >= 0) rows[i] = { ...rows[i], ...saved }; else rows = [{ _canEdit: true, _canDelete: meta.canDelete !== false, ...saved }, ...rows];
    render();
  };
  const afterSave = (saved) => { invalidateRefs(); patchRow(saved); reload().catch(() => {}); };
  $('#q', main).addEventListener('input', debounce(render, 150));
  $$('[data-filter]', main).forEach((s) => s.addEventListener('change', render));
  render();

  $$('[data-vm]', main).forEach((b) => b.addEventListener('click', () => { mode = b.dataset.vm; try { sessionStorage.setItem(viewKey, mode); } catch { /* abaikan */ } render(); }));
  const pl = $('#print-lamp', main);
  if (pl) pl.addEventListener('click', () => openLampiran({
    title: opts.table.doc || opts.title || meta.label,
    build: async () => `${await kopLampiran({ judul: opts.table.doc || opts.title || meta.label })}
      ${formalTable(opts.table.cols, lastShown, { ctx: refs, empty: opts.empty || 'Belum ada data.', group: opts.table.group })}
      ${opts.table.note ? `<p class="lamp-note">${esc(opts.table.note)}</p>` : ''}${await blokTtd(opts.table.ttd)}${kakiLampiran(lastShown.length + ' baris')}`
  }));
  const add = $('#add', main);
  if (add) add.addEventListener('click', () => openForm(meta, refs, null, { folder: opts.folder, onSaved: afterSave, prefill: opts.prefill }));
  $$('[data-tb]', main).forEach((b) => b.addEventListener('click', () => opts.toolbar()[Number(b.dataset.tb)].run(reload)));
  $('#list', main).addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const row = rows.find((r) => r.id === btn.closest('[data-id]').dataset.id);
    const act = btn.dataset.act;
    if (act === 'edit') return openForm(meta, refs, row, { folder: opts.folder, onSaved: afterSave });
    if (act === 'del') {
      if (!(await confirmDialog('Hapus data?', 'Data dipindahkan ke arsip terhapus (soft delete) dan bisa dipulihkan Admin dari spreadsheet.', 'Hapus', true))) return;
      // Hilang dari layar seketika; bila server menolak, baris dikembalikan.
      const before = rows;
      rows = rows.filter((r) => r.id !== row.id); render();
      try { await api('crud.delete', { entity: opts.entity, id: row.id }); toast('Dihapus.', 'ok'); invalidateRefs(); reload().catch(() => {}); }
      catch (err) { rows = before; render(); toast(errorText(err), 'err'); }
      return;
    }
    const custom = opts.actions[Number(act.slice(1))];
    try { await custom.run(row, reload, { meta, refs }); } catch (err) { toast(errorText(err), 'err'); }
  });
  return { reload, meta, refs, getRows: () => rows };
}
