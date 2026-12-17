/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Hasil kegiatan: sertifikat elektronik (PDF di browser + QR verifikasi), laporan (PDF/DOCX/Excel) dan arsip.
 */
import { api } from '../api.js';
import { esc, $, $$, toast, busy, openDialog, confirmDialog, errorText, badge, tabs, dateTime, longDate, base64ToBlob, downloadBlob, copyText, normalizeName, debounce } from '../ui.js';
import { viewFile, uploadFile } from '../crud.js';
import { qrMatrix } from '../../vendor/qrcode.js';

// ====================================================================== sertifikat
export async function sertifikat(main, ctx) {
  const manage = ctx.can('sertifikat', ['K']);
  let jenis = sessionStorage.getItem('pkm.certJenis') || 'peserta';
  main.innerHTML = `<div class="page-head"><div><h1>Sertifikat elektronik</h1><p class="muted small">Diterbitkan untuk peserta yang tercatat hadir. Nomor unik dan QR verifikasi; PDF dibuat di perangkat ini.</p></div></div>
    ${tabs([{ id: 'peserta', label: 'Peserta' }, { id: 'panitia', label: 'Panitia' }], jenis)}<div id="tab"></div>`;
  const show = async () => {
    sessionStorage.setItem('pkm.certJenis', jenis);
    $$('.tab', main).forEach((t) => t.classList.toggle('active', t.dataset.tab === jenis));
    const old = $('#tab', main); const box = old.cloneNode(false); old.replaceWith(box);
    box.innerHTML = '<div class="skeleton"></div>';
    try { await certTab(box, ctx, jenis, manage); } catch (e) { box.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; }
  };
  $$('.tab', main).forEach((t) => t.addEventListener('click', () => { jenis = t.dataset.tab; show(); }));
  await show();
}

async function certTab(box, ctx, jenis, manage) {
  const [pv, list, design] = await Promise.all([manage ? api('certificates.preview', { jenis }) : null, api('certificates.list', { jenis }), api('certificates.design')]);
  const missing = [];
  if (!design.judul) missing.push('judul kegiatan');
  if (!design.tanggal) missing.push('tanggal kegiatan');
  if (!design.ttd1_nama) missing.push('nama penanda tangan 1');
  const kelas = [...new Set(list.map((c) => c.kelas).filter(Boolean))].sort();
  box.innerHTML = `
    ${missing.length ? `<div class="alert warn">Lengkapi di Pengaturan sebelum mencetak: ${esc(missing.join(', '))}.</div>` : ''}
    ${pv ? `<section class="card"><h2>Penerbitan</h2>
      <p>${pv.memenuhi} memenuhi kriteria · ${pv.sudahTerbit} sudah terbit · <strong>${pv.belumTerbit} belum terbit</strong></p>
      ${jenis === 'peserta' ? '<p class="small muted">Periksa ejaan nama di menu Peserta (idealnya bersama wali kelas) sebelum menerbitkan.</p>' : '<p class="small muted">Kriteria panitia: minimal kehadiran rapat sesuai Pengaturan (0 = semua panitia aktif).</p>'}
      ${pv.namaBerubah.length ? `<div class="alert warn small">${pv.namaBerubah.length} nama sudah dikoreksi setelah sertifikat terbit: ${pv.namaBerubah.map((n) => `${esc(n.lama)} → ${esc(n.baru)}`).join('; ')}. Cabut sertifikat lama lalu terbitkan ulang.</div>` : ''}
      <div class="btn-row">${pv.belumTerbit ? `<button class="btn" id="issue">Terbitkan ${pv.belumTerbit} sertifikat</button>` : ''}
      ${ctx.can('kegiatan', ['K']) ? '<button class="btn secondary" id="design">Logo & tanda tangan</button>' : ''}</div></section>` : ''}
    <section class="card"><h2>Unduh PDF</h2>
      <div class="toolbar">${kelas.length ? `<select id="kf"><option value="">Semua kelas</option>${kelas.map((k) => `<option>${esc(k)}</option>`).join('')}</select>` : ''}
        <button class="btn secondary" id="dl-all">Unduh PDF gabungan</button></div>
      <p class="small muted mb-0" id="gen"></p></section>
    <div class="toolbar"><input type="search" id="q" placeholder="Cari nama atau nomor sertifikat"></div>
    <div class="card"><ul class="list" id="list"></ul></div>`;
  const render = () => {
    const q = normalizeName($('#q', box).value);
    const rows = list.filter((c) => !q || normalizeName(c.nama).includes(q) || c.nomor.toLowerCase().includes(q));
    $('#list', box).innerHTML = rows.slice(0, 300).map((c) => `<li class="list-item" data-id="${esc(c.id)}"><div class="row"><span class="title">${esc(c.nama)}</span>${badge(c.status)}</div>
      <div class="meta mono">${esc(c.nomor)} · kode ${esc(c.kode)}</div><div class="meta">${esc([c.kelas, c.jurusan, c.divisi, c.jabatan].filter(Boolean).join(' · '))}${c.alasan_cabut ? ' · dicabut: ' + esc(c.alasan_cabut) : ''}</div>
      <div class="actions">${c.status === 'Terbit' ? '<button class="btn secondary small" data-pdf>PDF</button>' : ''}${manage && c.status === 'Terbit' ? '<button class="btn ghost small" data-rev>Cabut</button>' : ''}</div></li>`).join('') || '<li class="empty">Belum ada sertifikat.</li>';
  };
  $('#q', box).addEventListener('input', debounce(render, 150));
  render();
  const issue = $('#issue', box);
  if (issue) issue.addEventListener('click', async () => {
    if (!(await confirmDialog('Terbitkan sertifikat?', `${pv.belumTerbit} nomor sertifikat akan dibuat dan tidak bisa dipakai ulang. Pastikan ejaan nama sudah diperiksa.`, 'Terbitkan'))) return;
    try { const r = await api('certificates.issue', { jenis }); toast(`${r.diterbitkan} sertifikat diterbitkan.`, 'ok'); certTab(box, ctx, jenis, manage); } catch (e) { toast(errorText(e), 'err'); }
  });
  const ds = $('#design', box);
  if (ds) ds.addEventListener('click', () => designDialog(design, () => certTab(box, ctx, jenis, manage)));
  const gen = async (certs, name) => {
    const st = $('#gen', box);
    try {
      st.textContent = 'Menyiapkan…';
      const bytes = await buildCertificatesPdf(certs.filter((c) => c.status === 'Terbit'), design, jenis, (i, n) => { st.textContent = `Membuat ${i} dari ${n}…`; });
      downloadBlob(new Blob([bytes], { type: 'application/pdf' }), name);
      st.textContent = `Selesai: ${certs.length} sertifikat.`;
    } catch (e) { st.textContent = ''; toast(errorText(e), 'err'); }
  };
  $('#dl-all', box).addEventListener('click', () => {
    const k = ($('#kf', box) || {}).value || '';
    const certs = list.filter((c) => c.status === 'Terbit' && (!k || c.kelas === k));
    if (!certs.length) return toast('Tidak ada sertifikat untuk diunduh.', 'err');
    gen(certs, `Sertifikat ${jenis}${k ? ' kelas ' + k : ''}.pdf`);
  });
  $('#list', box).addEventListener('click', async (e) => {
    const li = e.target.closest('[data-id]');
    if (!li) return;
    const c = list.find((x) => x.id === li.dataset.id);
    if (e.target.closest('[data-pdf]')) gen([c], `Sertifikat ${c.nama}.pdf`);
    if (e.target.closest('[data-rev]')) {
      const d = openDialog(`<h2>Cabut sertifikat?</h2><p class="mono small">${esc(c.nomor)}</p><form id="rv"><div class="field"><label for="rv-a">Alasan</label><input id="rv-a" required></div>
        <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn danger" type="submit">Cabut</button></div></form>`);
      $('#rv', d).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        try { await api('certificates.revoke', { id: c.id, alasan: $('#rv-a', d).value }); d.close(); toast('Dicabut. Halaman verifikasi akan menampilkan status dicabut.', 'ok'); certTab(box, ctx, jenis, manage); } catch (err) { toast(errorText(err), 'err'); }
      });
    }
  });
}

function designDialog(design, done) {
  const d = openDialog(`<h2>Logo & tanda tangan</h2><p class="small muted">Gunakan PNG berlatar transparan atau JPG. Nama dan jabatan penanda tangan diisi di Pengaturan.</p>
    ${[['sertifikat_logo_file_id', 'Logo (kosongkan = logo PKM-UNTARA)', design.logo_file_id], ['sertifikat_ttd1_file_id', 'Tanda tangan 1 (' + (design.ttd1_nama || 'belum diisi') + ')', design.ttd1_file_id], ['sertifikat_ttd2_file_id', 'Tanda tangan 2 (opsional)', design.ttd2_file_id]]
      .map(([k, l, v]) => `<div class="field"><label>${esc(l)}</label><div class="file-field"><span class="small muted">${v ? 'Sudah ada' : 'Belum ada'}</span>${v ? `<button class="btn secondary small" data-view="${esc(v)}">Lihat</button>` : ''}
        <label class="btn secondary small">Unggah<input type="file" class="sr-only" accept="image/png,image/jpeg" data-key="${k}"></label></div></div>`).join('')}
    <p class="small muted">Pastikan pemilik tanda tangan sudah memberi izin pemakaian.</p>
    <div class="dialog-actions"><button class="btn" data-close>Selesai</button></div>`, { onClose: done });
  d.addEventListener('click', (e) => { const v = e.target.closest('[data-view]'); if (v) viewFile(v.dataset.view); });
  d.addEventListener('change', async (e) => {
    const inp = e.target.closest('[data-key]');
    if (!inp || !inp.files[0]) return;
    const f = inp.files[0];
    try {
      const b64 = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(f); });
      const up = await api('files.upload', { folder: 'sertifikat', file: { name: f.name, mimeType: f.type, base64: b64 } });
      await api('settings.update', { values: { [inp.dataset.key]: up.id } });
      inp.closest('.file-field').querySelector('span').textContent = 'Tersimpan';
      toast('Gambar tersimpan.', 'ok');
    } catch (err) { toast(errorText(err), 'err'); }
  });
}

const safe = (s) => String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E\xA0-\xFF]/g, '?');

async function fetchImage(id) {
  if (!id) return null;
  try { const f = await api('files.get', { id }, { timeoutMs: 60000 }); return { bytes: base64ToBlob(f.base64, f.mimeType).arrayBuffer(), mime: f.mimeType }; } catch { return null; }
}

function wrap(text, font, size, maxWidth) {
  const words = safe(text).split(' ');
  const lines = [];
  let line = '';
  words.forEach((w) => {
    const t = line ? line + ' ' + w : w;
    if (font.widthOfTextAtSize(t, size) > maxWidth && line) { lines.push(line); line = w; } else line = t;
  });
  if (line) lines.push(line);
  return lines;
}

/** Logo bawaan PKM-UNTARA (berkas statis aplikasi). */
async function defaultLogo() {
  try {
    const r = await fetch(new URL('../assets/img/logo-pkm-untara.png', location.href));
    if (!r.ok) return null;
    return { bytes: r.arrayBuffer(), mime: 'image/png' };
  } catch { return null; }
}

export async function buildCertificatesPdf(certs, design, jenis, progress) {
  const { PDFDocument, StandardFonts, rgb } = await import('../../vendor/pdf-lib.esm.min.js');
  const pdf = await PDFDocument.create();
  pdf.setTitle('Sertifikat ' + safe(design.judul || 'PKM-UNTARA'));
  pdf.setCreator('PKM-UNTARA');
  const reg = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const serif = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const embed = async (img) => {
    if (!img) return null;
    const buf = await img.bytes;
    return img.mime === 'image/png' ? pdf.embedPng(buf) : pdf.embedJpg(buf);
  };
  // Logo: unggahan Admin bila ada; jika tidak, logo resmi PKM-UNTARA yang ikut di aplikasi.
  const logoSrc = design.logo_file_id ? fetchImage(design.logo_file_id) : defaultLogo();
  const [logo, ttd1, ttd2] = await Promise.all([logoSrc, fetchImage(design.ttd1_file_id), fetchImage(design.ttd2_file_id)].map((p) => p.then(embed).catch(() => null)));
  const navy = rgb(0, 0.18, 0.48), blue = rgb(0.11, 0.37, 0.84), orange = rgb(1, 0.57, 0.04), grey = rgb(0.35, 0.42, 0.51);
  const base = design.url_situs || new URL('../', location.href).href;
  const tanggal = design.tanggal ? longDate(design.tanggal).replace(/^\w+, /, '') : '';
  const W = 841.89, H = 595.28;
  const center = (page, text, y, font, size, color = navy) => {
    const t = safe(text);
    page.drawText(t, { x: (W - font.widthOfTextAtSize(t, size)) / 2, y, size, font, color });
  };
  for (let i = 0; i < certs.length; i++) {
    const c = certs[i];
    if (progress && i % 10 === 0) { progress(i + 1, certs.length); await new Promise((r) => setTimeout(r, 0)); }
    const page = pdf.addPage([W, H]);
    page.drawRectangle({ x: 22, y: 22, width: W - 44, height: H - 44, borderColor: navy, borderWidth: 3 });
    page.drawRectangle({ x: 32, y: 32, width: W - 64, height: H - 64, borderColor: orange, borderWidth: 1 });
    page.drawRectangle({ x: 22, y: H - 30, width: W - 44, height: 8, color: navy });
    page.drawRectangle({ x: W / 2 - 60, y: H - 30, width: 120, height: 8, color: orange });
    let top = H - 70;
    if (logo) {
      const s = Math.min(70 / logo.height, 160 / logo.width);
      page.drawImage(logo, { x: (W - logo.width * s) / 2, y: top - logo.height * s + 10, width: logo.width * s, height: logo.height * s });
      top -= logo.height * s + 6;
    }
    center(page, 'SERTIFIKAT', top - 34, serif, 40, navy);
    center(page, 'Nomor: ' + c.nomor, top - 54, reg, 11, grey);
    center(page, 'diberikan kepada', top - 92, reg, 14, grey);
    let size = 30;
    while (bold.widthOfTextAtSize(safe(c.nama), size) > 680 && size > 16) size -= 1;
    center(page, c.nama, top - 130, bold, size, navy);
    const nameW = Math.min(680, bold.widthOfTextAtSize(safe(c.nama), size) + 40);
    page.drawLine({ start: { x: (W - nameW) / 2, y: top - 140 }, end: { x: (W + nameW) / 2, y: top - 140 }, thickness: 1.2, color: orange });
    center(page, `atas partisipasinya sebagai ${jenis === 'panitia' ? 'Panitia' + (c.jabatan ? ' (' + c.jabatan + ')' : '') : 'Peserta'} dalam kegiatan Pengabdian kepada Masyarakat`, top - 168, reg, 13, navy);
    let y = top - 192;
    wrap(design.judul || 'Kegiatan PKM-UNTARA', bold, 15, 640).slice(0, 2).forEach((l) => { center(page, l, y, bold, 15, navy); y -= 19; });
    const detail = [design.penyelenggara ? 'yang diselenggarakan oleh ' + design.penyelenggara : '', design.mitra ? 'di ' + design.mitra + (design.lokasi ? ', ' + design.lokasi : '') : '', tanggal ? 'pada ' + tanggal : ''].filter(Boolean).join(' ') + '.';
    wrap(detail, reg, 11.5, 640).slice(0, 3).forEach((l) => { center(page, l, y - 4, reg, 11.5, grey); y -= 15; });

    // Tanda tangan
    const sigs = [[design.ttd1_nama, design.ttd1_jabatan, ttd1], [design.ttd2_nama, design.ttd2_jabatan, ttd2]].filter((s) => s[0]);
    const slots = sigs.length === 2 ? [W * 0.5, W * 0.78] : [W * 0.74];
    sigs.forEach(([nama, jab, img], k) => {
      const cx = slots[k];
      const t = (txt, yy, font, sz, col) => { const s = safe(txt); page.drawText(s, { x: cx - font.widthOfTextAtSize(s, sz) / 2, y: yy, size: sz, font, color: col }); };
      if (k === sigs.length - 1 && tanggal) t(tanggal, 158, reg, 10.5, grey);
      t(jab || '', 142, reg, 11, navy);
      if (img) { const s = Math.min(46 / img.height, 130 / img.width); page.drawImage(img, { x: cx - img.width * s / 2, y: 88, width: img.width * s, height: img.height * s }); }
      t(nama, 72, bold, 12, navy);
      const nw = bold.widthOfTextAtSize(safe(nama), 12);
      page.drawLine({ start: { x: cx - nw / 2, y: 69 }, end: { x: cx + nw / 2, y: 69 }, thickness: 0.8, color: navy });
    });

    // QR verifikasi
    const url = `${base}#/sertifikat?no=${encodeURIComponent(c.nomor)}&k=${c.kode}`;
    const m = qrMatrix(url, 'M');
    const box = 78, cell = box / (m.length + 2), qx = 52, qy = 52;
    page.drawRectangle({ x: qx, y: qy, width: box, height: box, color: rgb(1, 1, 1) });
    for (let r = 0; r < m.length; r++) for (let col = 0; col < m.length; col++) {
      if (m[r][col]) page.drawRectangle({ x: qx + (col + 1) * cell, y: qy + box - (r + 2) * cell, width: cell + 0.1, height: cell + 0.1, color: navy });
    }
    page.drawText('Verifikasi keaslian: pindai QR', { x: qx + box + 8, y: qy + 46, size: 8.5, font: bold, color: grey });
    page.drawText(safe('Kode: ' + c.kode), { x: qx + box + 8, y: qy + 33, size: 8.5, font: reg, color: grey });
    page.drawText(safe(base.replace(/^https?:\/\//, '').slice(0, 48)), { x: qx + box + 8, y: qy + 20, size: 7.5, font: reg, color: grey });
    page.drawText('PKM-UNTARA', { x: qx + box + 8, y: qy + 7, size: 7.5, font: bold, color: blue });
  }
  if (progress) progress(certs.length, certs.length);
  return pdf.save();
}

// ====================================================================== laporan & arsip
export async function laporan(main, ctx) {
  const list = [{ id: 'buat', label: 'Buat laporan' }, { id: 'riwayat', label: 'Riwayat & persetujuan' }, { id: 'arsip', label: 'Arsip' }];
  let active = sessionStorage.getItem('pkm.tabLap') || 'buat';
  main.innerHTML = `<div class="page-head"><div><h1>Laporan & arsip</h1><p class="muted small">Semua angka diambil dari database. Bagian tanpa data ditulis "Data belum tersedia". Laporan final disetujui Sekretariat lalu Ketua.</p></div></div>
    ${tabs(list, active)}<div id="tab"></div>`;
  const show = async (id) => {
    sessionStorage.setItem('pkm.tabLap', id);
    $$('.tab', main).forEach((t) => t.classList.toggle('active', t.dataset.tab === id));
    const old = $('#tab', main); const box = old.cloneNode(false); old.replaceWith(box);
    box.innerHTML = '<div class="skeleton"></div>';
    try { await LAP[id](box, ctx); } catch (e) { box.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; }
  };
  $$('.tab', main).forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
  await show(active);
}

function renderReport(rep) {
  return `<h2>${esc(rep.title)}</h2><p class="small muted">${esc(rep.subtitle)} · dibuat ${esc(dateTime(rep.generatedAt))}</p>
    ${rep.sections.map((s) => `<h3 class="mt-16">${esc(s.heading)}</h3>${s.paragraphs.map((p) => `<p class="small">${esc(p)}</p>`).join('')}
      ${s.table ? `<div class="table-wrap"><table class="data"><thead><tr>${s.table.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${s.table.rows.slice(0, 200).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${s.table.rows.length > 200 ? `<p class="small muted">Menampilkan 200 dari ${s.table.rows.length} baris; berkas ekspor memuat semuanya.</p>` : ''}` : ''}`).join('')}
    <p class="small muted mt-16">${esc(rep.catatan)}</p>`;
}

const LAP = {
  async buat(box) {
    const types = await api('reports.types');
    if (!types.length) { box.innerHTML = '<div class="alert info">Anda belum memiliki akses ke laporan mana pun.</div>'; return; }
    box.innerHTML = `<div class="card"><div class="toolbar mb-0"><select id="jenis">${types.map((t) => `<option value="${esc(t.jenis)}">${esc(t.label)}</option>`).join('')}</select>
      <button class="btn" id="pv">Pratinjau</button></div></div><div id="out"></div>`;
    let rep = null;
    $('#pv', box).addEventListener('click', async (e) => {
      const done = busy(e.target, 'Menyusun…');
      try {
        rep = await api('reports.preview', { jenis: $('#jenis', box).value }, { timeoutMs: 60000 });
        $('#out', box).innerHTML = `<div class="card"><div class="btn-row"><button class="btn secondary" data-fmt="pdf">Unduh PDF</button><button class="btn secondary" data-fmt="docx">Unduh DOCX</button><button class="btn secondary" data-fmt="xlsx">Unduh Excel</button>
          ${rep.jenis === 'akhir' ? '<button class="btn ghost" id="ai">Salin prompt draf narasi (AI)</button>' : ''}</div><p class="small muted mt-8 mb-0" id="ex"></p></div><div class="card">${renderReport(rep)}</div>`;
      } catch (err) { toast(errorText(err), 'err'); }
      done();
    });
    box.addEventListener('click', async (e) => {
      const f = e.target.closest('[data-fmt]');
      if (f && rep) {
        const st = $('#ex', box);
        st.textContent = 'Membuat berkas di Google Drive…';
        try {
          const r = await api('reports.export', { jenis: rep.jenis, format: f.dataset.fmt }, { timeoutMs: 120000 });
          downloadBlob(base64ToBlob(r.base64, r.mimeType), r.name);
          st.textContent = `Versi ${r.versi} tersimpan di folder Laporan dan diunduh. Ajukan pemeriksaan di tab Riwayat.`;
        } catch (err) { st.textContent = ''; toast(errorText(err), 'err'); }
      }
      if (e.target.closest('#ai') && rep) {
        const data = rep.sections.map((s) => `## ${s.heading}\n${s.paragraphs.join('\n')}${s.table ? '\n' + [s.table.headers.join(' | ')].concat(s.table.rows.slice(0, 40).map((r) => r.join(' | '))).join('\n') : ''}`).join('\n\n');
        const prompt = `Susun draf narasi laporan akhir kegiatan Pengabdian kepada Masyarakat (PKM) dalam bahasa Indonesia formal (Pendahuluan, Pelaksanaan, Hasil, Evaluasi, Penutup), berdasarkan data berikut.\nATURAN: gunakan hanya angka dan fakta yang ada di data. Jika data tidak ada, tulis "[data belum tersedia]". Jangan menambah nama, angka, atau kejadian.\n\n${data}`;
        toast((await copyText(prompt)) ? 'Prompt disalin. Hasil AI wajib diperiksa manusia.' : 'Gagal menyalin.', 'ok');
      }
    });
  },

  async riwayat(box, ctx) {
    const rows = await api('reports.list');
    const canCheck = ctx.can('laporan', ['K']);
    box.innerHTML = `<div class="card"><ul class="list">${rows.map((r) => `<li class="list-item" data-id="${esc(r.id)}"><div class="row"><span class="title">${esc(r.label)} v${r.versi}</span>${badge(r.status)}</div>
      <div class="meta">${esc(r.format)} · ${esc(dateTime(r.dibuat))}${r.oleh ? ' · ' + esc(r.oleh) : ''}${r.diperiksa_oleh ? ' · diperiksa ' + esc(r.diperiksa_oleh) : ''}${r.disetujui_oleh ? ' · disetujui ' + esc(r.disetujui_oleh) : ''}</div>
      <div class="actions">${r.file_id ? '<button class="btn secondary small" data-view>Lihat PDF</button>' : ''}
        ${r.status === 'Draf' && canCheck ? '<button class="btn secondary small" data-st="Diperiksa">Tandai diperiksa</button>' : ''}
        ${r.status === 'Diperiksa' && ctx.isKetua ? '<button class="btn small" data-st="Disetujui">Setujui</button><button class="btn ghost small" data-st="Draf">Kembalikan</button>' : ''}
        ${r.status === 'Disetujui' && ctx.isKetua ? '<button class="btn small" data-st="Final">Kunci sebagai final</button><button class="btn ghost small" data-st="Draf">Kembalikan</button>' : ''}</div></li>`).join('') || '<li class="empty">Belum ada laporan yang dibuat.</li>'}</ul></div>`;
    box.addEventListener('click', async (e) => {
      const li = e.target.closest('[data-id]');
      if (!li) return;
      const r = rows.find((x) => x.id === li.dataset.id);
      if (e.target.closest('[data-view]')) return viewFile(r.file_id);
      const st = e.target.closest('[data-st]');
      if (st) { try { await api('reports.setStatus', { id: r.id, status: st.dataset.st }); toast('Status laporan: ' + st.dataset.st, 'ok'); LAP.riwayat(box, ctx); } catch (err) { toast(errorText(err), 'err'); } }
    });
  },

  async arsip(box) {
    const [docs, reps] = await Promise.all([api('crud.list', { entity: 'dokumen' }).catch(() => []), api('reports.list').catch(() => [])]);
    const items = docs.map((d) => ({ jenis: d.kategori, nama: d.nama, info: [d.nomor_surat, d.tanggal, d.status].filter(Boolean).join(' · '), file: d.drive_file_id }))
      .concat(reps.map((r) => ({ jenis: 'Laporan sistem', nama: r.label + ' v' + r.versi, info: r.status + ' · ' + dateTime(r.dibuat), file: r.file_id })));
    const cats = [...new Set(items.map((i) => i.jenis))].sort();
    box.innerHTML = `<div class="toolbar"><input type="search" id="q" placeholder="Cari di arsip"><select id="c"><option value="">Semua kategori</option>${cats.map((c) => `<option>${esc(c)}</option>`).join('')}</select></div>
      <div class="card"><ul class="list" id="list"></ul></div><p class="small muted">Berkas tersimpan di folder Google Drive sistem (dibuat saat setup) milik akun proyek. Spreadsheet dicadangkan otomatis setiap hari.</p>`;
    const render = () => {
      const q = $('#q', box).value.toLowerCase(); const c = $('#c', box).value;
      const rows = items.filter((i) => (!c || i.jenis === c) && (!q || (i.nama + ' ' + i.info + ' ' + i.jenis).toLowerCase().includes(q)));
      $('#list', box).innerHTML = rows.map((i, k) => `<li class="list-item"><div class="row"><span class="title">${esc(i.nama)}</span><span class="badge">${esc(i.jenis)}</span></div><div class="meta">${esc(i.info)}</div>
        ${i.file ? `<div class="actions"><button class="btn secondary small" data-view="${esc(i.file)}">Lihat</button></div>` : ''}</li>`).join('') || '<li class="empty">Arsip kosong.</li>';
    };
    $('#q', box).addEventListener('input', debounce(render, 150));
    $('#c', box).addEventListener('change', render);
    box.addEventListener('click', (e) => { const v = e.target.closest('[data-view]'); if (v) viewFile(v.dataset.view); });
    render();
  }
};
