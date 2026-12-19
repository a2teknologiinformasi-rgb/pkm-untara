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
import { openLampiran, formalTable, kopLampiran, blokTtd, kakiLampiran } from '../print.js';
import { howto, flow } from '../guide.js';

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
    ${missing.length ? `<div class="alert warn">Lengkapi sebelum mencetak: ${esc(missing.join(', '))}.</div>` : ''}
    ${pv && pv.tanpaNim && pv.tanpaNim.length ? `<div class="alert warn">${pv.tanpaNim.length} panitia belum memiliki NIM, sehingga NIM tidak tercetak di sertifikatnya: ${esc(pv.tanpaNim.slice(0, 8).join(', '))}${pv.tanpaNim.length > 8 ? ', dan lainnya' : ''}. Lengkapi di menu Pengguna (Ubah) sebelum mencetak.</div>` : ''}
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
      <div class="meta mono">${esc(c.nomor)} · kode ${esc(c.kode)}</div><div class="meta">${esc([c.nim ? 'NIM ' + c.nim : '', c.kelas, c.jurusan, c.divisi, c.jabatan].filter(Boolean).join(' · '))}${c.alasan_cabut ? ' · dicabut: ' + esc(c.alasan_cabut) : ''}</div>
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
  const fileRow = (key, label, v) => `<div class="field"><label>${esc(label)}</label><div class="file-field"><span class="small muted">${v ? 'Sudah ada' : 'Belum ada'}</span>${v ? `<button type="button" class="btn secondary small" data-view="${esc(v)}">Lihat</button>` : ''}
        <label class="btn secondary small">Unggah<input type="file" class="sr-only" accept="image/png,image/jpeg" data-key="${key}"></label></div></div>`;
  const d = openDialog(`<h2>Logo & tanda tangan</h2>
    <p class="small muted">Semua isian di sini bisa diubah kapan saja sebelum sertifikat dicetak. Gunakan PNG berlatar transparan atau JPG.</p>
    <form id="dz" novalidate>
      <h3>Logo</h3>
      ${fileRow('sertifikat_logo2_file_id', 'Logo universitas (kosong = logo bawaan Universitas Tangerang Raya)', design.logo2_file_id)}
      ${fileRow('sertifikat_logo_file_id', 'Logo kegiatan (kosong = logo PKM-UNTARA)', design.logo_file_id)}
      <h3>Pelaksana</h3>
      <div class="field"><label for="dz-pen">Tertulis di sertifikat: "diselenggarakan oleh …"</label><input id="dz-pen" maxlength="200" value="${esc(design.penyelenggara)}"></div>
      <h3>Penanda tangan 1</h3>
      <div class="field"><label for="dz-j1">Jabatan</label><input id="dz-j1" maxlength="80" value="${esc(design.ttd1_jabatan)}"></div>
      <div class="field"><label for="dz-n1">Nama</label><input id="dz-n1" maxlength="120" value="${esc(design.ttd1_nama)}"></div>
      ${fileRow('sertifikat_ttd1_file_id', 'Gambar tanda tangan 1', design.ttd1_file_id)}
      <h3>Penanda tangan 2 (kosongkan nama untuk menyembunyikan)</h3>
      <div class="field"><label for="dz-j2">Jabatan</label><input id="dz-j2" maxlength="80" value="${esc(design.ttd2_jabatan)}"></div>
      <div class="field"><label for="dz-n2">Nama</label><input id="dz-n2" maxlength="120" value="${esc(design.ttd2_nama)}"></div>
      ${fileRow('sertifikat_ttd2_file_id', 'Gambar tanda tangan 2', design.ttd2_file_id)}
      <p class="small muted">Pastikan pemilik tanda tangan sudah memberi izin pemakaian. Berlaku untuk sertifikat peserta dan panitia.</p>
      <div class="dialog-actions"><button type="button" class="btn ghost" data-close>Tutup</button><button class="btn" type="submit">Simpan</button></div>
    </form>`, { onClose: done });
  d.addEventListener('click', (e) => { const v = e.target.closest('[data-view]'); if (v) viewFile(v.dataset.view); });
  d.addEventListener('submit', async (e) => {
    e.preventDefault();
    const val = (id) => $(id, d).value.trim();
    try {
      await api('settings.update', { values: { penyelenggara: val('#dz-pen'), penanda_tangan_1_jabatan: val('#dz-j1'), penanda_tangan_1_nama: val('#dz-n1'),
        penanda_tangan_2_jabatan: val('#dz-j2'), penanda_tangan_2_nama: val('#dz-n2') } });
      Object.assign(design, { penyelenggara: val('#dz-pen'), ttd1_jabatan: val('#dz-j1'), ttd1_nama: val('#dz-n1'), ttd2_jabatan: val('#dz-j2'), ttd2_nama: val('#dz-n2') });
      toast('Tersimpan.', 'ok');
    } catch (err) { toast(errorText(err), 'err'); }
  });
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

/** Logo Universitas Tangerang Raya bawaan (disediakan pengguna; hak ciptanya milik universitas). Dipakai bila logo universitas belum diunggah. */
async function defaultLogo2() {
  try {
    const r = await fetch(new URL('../assets/img/logo-universitas.png', location.href));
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
  // Logo kegiatan: unggahan bila ada; jika tidak, logo PKM-UNTARA yang ikut di aplikasi. Logo universitas: unggahan (opsional).
  const logoSrc = design.logo_file_id ? fetchImage(design.logo_file_id) : defaultLogo();
  const [logo, logo2, ttd1, ttd2] = await Promise.all([logoSrc, design.logo2_file_id ? fetchImage(design.logo2_file_id) : defaultLogo2(), fetchImage(design.ttd1_file_id), fetchImage(design.ttd2_file_id)].map((p) => p.then(embed).catch(() => null)));
  const navy = rgb(0, 0.18, 0.48), blue = rgb(0.11, 0.37, 0.84), orange = rgb(1, 0.57, 0.04), grey = rgb(0.35, 0.42, 0.51), sky = rgb(0.955, 0.972, 1);
  const base = design.url_situs || new URL('../', location.href).href;
  const tanggal = design.tanggal ? longDate(design.tanggal).replace(/^\w+, /, '') : '';
  const W = 841.89, H = 595.28;
  const center = (page, text, y, font, size, color = navy) => {
    const t = safe(text);
    page.drawText(t, { x: (W - font.widthOfTextAtSize(t, size)) / 2, y, size, font, color });
  };
  // Bentuk dengan koordinat PDF (asal kiri-bawah). drawSvgPath memakai sumbu-y terbalik, jadi y diubah.
  const poly = (page, pts, color) => page.drawSvgPath('M ' + pts.map(([x, y]) => `${x.toFixed(2)} ${(H - y).toFixed(2)}`).join(' L ') + ' Z', { x: 0, y: H, color, borderWidth: 0 });
  // Sudut berlapis: oranye (tepi tipis), navy, biru. ix/iy = arah ke dalam halaman.
  const corner = (page, cx, cy, ix, iy, L) => {
    const layer = (len, color) => {
      const pt = (a, b) => [cx + ix * len * a, cy + iy * len * b];
      const [x0, y0] = pt(0, 0), [x1, y1] = pt(1, 0), [x2, y2] = pt(0, 1), [c1x, c1y] = pt(0.38, 0.12), [c2x, c2y] = pt(0.12, 0.38);
      page.drawSvgPath(`M ${x0} ${H - y0} L ${x1} ${H - y1} C ${c1x} ${H - c1y} ${c2x} ${H - c2y} ${x2} ${H - y2} Z`, { x: 0, y: H, color, borderWidth: 0 });
    };
    layer(L * 1.12, orange); layer(L, navy); layer(L * 0.66, blue);
  };
  const diamond = (page, cx, cy, r, color) => poly(page, [[cx - r, cy], [cx, cy + r], [cx + r, cy], [cx, cy - r]], color);

  for (let i = 0; i < certs.length; i++) {
    const c = certs[i];
    if (progress && i % 10 === 0) { progress(i + 1, certs.length); await new Promise((r) => setTimeout(r, 0)); }
    const page = pdf.addPage([W, H]);
    // Latar lembut, panel putih, bingkai ganda
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: sky });
    page.drawRectangle({ x: 18, y: 18, width: W - 36, height: H - 36, color: rgb(1, 1, 1), borderColor: navy, borderWidth: 3 });
    page.drawRectangle({ x: 27, y: 27, width: W - 54, height: H - 54, borderColor: orange, borderWidth: 1 });
    // Sudut hias: besar di kiri-atas dan kanan-bawah, kecil di dua sudut lain (QR dan logo tetap bebas)
    corner(page, 27, H - 27, 1, -1, 92); corner(page, W - 27, 27, -1, 1, 92);
    corner(page, W - 27, H - 27, -1, -1, 52); corner(page, 27, 27, 1, 1, 46);

    // Kepala: logo universitas (kiri) dan logo PKM-UNTARA (kanan) mengapit identitas pelaksana; satu logo = di tengah
    const place = (img, cx, topY, maxH, maxW) => { const s = Math.min(maxH / img.height, maxW / img.width); page.drawImage(img, { x: cx - img.width * s / 2, y: topY - img.height * s, width: img.width * s, height: img.height * s }); return img.height * s; };
    const headTop = H - 46;
    let titleY;
    if (logo && logo2) {
      place(logo2, 150, headTop, 66, 96);
      place(logo, W - 150, headTop, 66, 96);
      const kop = [['KEGIATAN PENGABDIAN KEPADA MASYARAKAT', bold, 10.5, orange],
        [design.kelas || design.program_studi ? 'Kelas ' + (design.kelas || '') + (design.program_studi ? ' - Program Studi ' + design.program_studi : '') : '', bold, 13, navy],
        [design.perguruan_tinggi || '', reg, 12, navy]].filter((k) => k[0].trim());
      let ky = headTop - 18;
      kop.forEach(([t, f, sz, col]) => { center(page, t, ky, f, sz, col); ky -= sz + 6; });
      titleY = headTop - 100;
    } else {
      let used = 0;
      if (logo) used = place(logo, W / 2, headTop, 62, 150);
      titleY = headTop - used - 36;
    }
    center(page, 'SERTIFIKAT', titleY, serif, 40, navy);
    center(page, 'Nomor: ' + c.nomor, titleY - 20, reg, 11, grey);
    // Pemisah hias
    const dy = titleY - 36;
    page.drawLine({ start: { x: W / 2 - 110, y: dy }, end: { x: W / 2 - 14, y: dy }, thickness: 1, color: orange });
    page.drawLine({ start: { x: W / 2 + 14, y: dy }, end: { x: W / 2 + 110, y: dy }, thickness: 1, color: orange });
    diamond(page, W / 2, dy, 5, navy); diamond(page, W / 2 - 11, dy, 2.2, orange); diamond(page, W / 2 + 11, dy, 2.2, orange);

    center(page, 'diberikan kepada', titleY - 62, reg, 14, grey);
    let size = 30;
    while (bold.widthOfTextAtSize(safe(c.nama), size) > 640 && size > 16) size -= 1;
    const ny = titleY - 98;
    center(page, c.nama, ny, bold, size, navy);
    const nameW = Math.min(660, bold.widthOfTextAtSize(safe(c.nama), size) + 40);
    page.drawLine({ start: { x: (W - nameW) / 2, y: ny - 10 }, end: { x: (W + nameW) / 2, y: ny - 10 }, thickness: 1.2, color: orange });
    // Panitia: NIM di bawah nama (hanya di PDF; tidak ditampilkan di halaman cek sertifikat publik)
    const nimOff = jenis === 'panitia' && c.nim ? 15 : 0;
    if (nimOff) center(page, 'NIM ' + c.nim, ny - 27, reg, 12, grey);
    center(page, `atas partisipasinya sebagai ${jenis === 'panitia' ? 'Panitia' + (c.jabatan ? ' (' + c.jabatan + ')' : '') : 'Peserta'} dalam kegiatan Pengabdian kepada Masyarakat`, ny - 38 - nimOff, reg, 13, navy);
    let y = ny - 62 - nimOff;
    wrap(design.judul || 'Kegiatan PKM-UNTARA', bold, 15, 620).slice(0, 2).forEach((l) => { center(page, l, y, bold, 15, navy); y -= 19; });
    const detail = [design.penyelenggara ? 'yang diselenggarakan oleh ' + design.penyelenggara : '', design.mitra ? 'di ' + design.mitra + (design.lokasi ? ', ' + design.lokasi : '') : '', tanggal ? 'pada ' + tanggal : ''].filter(Boolean).join(' ') + '.';
    wrap(detail, reg, 11.5, 620).slice(0, 3).forEach((l) => { center(page, l, y - 4, reg, 11.5, grey); y -= 15; });

    // Tanda tangan (peserta dan panitia sama): penanda tangan 1 dan 2 dari Pengaturan, mudah diganti
    const sigs = [[design.ttd1_nama, design.ttd1_jabatan, ttd1], [design.ttd2_nama, design.ttd2_jabatan, ttd2]].filter((x) => x[0]);
    const slots = sigs.length === 2 ? [W * 0.5, W * 0.76] : [W * 0.72];
    sigs.forEach(([nama, jab, img], k) => {
      const cx = slots[k];
      const t = (txt, yy, font, sz, col) => { const x = safe(txt); page.drawText(x, { x: cx - font.widthOfTextAtSize(x, sz) / 2, y: yy, size: sz, font, color: col }); };
      if (k === sigs.length - 1 && tanggal) t(tanggal, 158, reg, 10.5, grey);
      t(jab || '', 142, reg, 11, navy);
      if (img) { const sc = Math.min(46 / img.height, 130 / img.width); page.drawImage(img, { x: cx - img.width * sc / 2, y: 88, width: img.width * sc, height: img.height * sc }); }
      t(nama, 72, bold, 12, navy);
      const nw = bold.widthOfTextAtSize(safe(nama), 12);
      page.drawLine({ start: { x: cx - nw / 2, y: 69 }, end: { x: cx + nw / 2, y: 69 }, thickness: 0.8, color: navy });
    });

    // QR verifikasi
    const url = `${base}#/sertifikat?no=${encodeURIComponent(c.nomor)}&k=${c.kode}`;
    const m = qrMatrix(url, 'M');
    const box = 78, cell = box / (m.length + 2), qx = 60, qy = 60;
    page.drawRectangle({ x: qx, y: qy, width: box, height: box, color: rgb(1, 1, 1), borderColor: sky, borderWidth: 1 });
    for (let r = 0; r < m.length; r++) for (let col = 0; col < m.length; col++) {
      if (m[r][col]) page.drawRectangle({ x: qx + (col + 1) * cell, y: qy + box - (r + 2) * cell, width: cell + 0.1, height: cell + 0.1, color: navy });
    }
    page.drawText('Verifikasi keaslian: pindai QR', { x: qx + box + 8, y: qy + 46, size: 8.5, font: bold, color: grey });
    page.drawText(safe('Kode: ' + c.kode), { x: qx + box + 8, y: qy + 33, size: 8.5, font: reg, color: grey });
    page.drawText(safe(base.replace(/^https?:\/\//, '').slice(0, 48)), { x: qx + box + 8, y: qy + 20, size: 7.5, font: reg, color: grey });
    page.drawText('Sistem PKM-UNTARA' + (design.kelas ? ' - Kelas ' + design.kelas : ''), { x: qx + box + 8, y: qy + 7, size: 7.5, font: bold, color: blue });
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
  main.querySelector('.page-head').insertAdjacentHTML('afterend', howto('laporan', 'Cara membuat laporan akhir untuk dicetak', flow([
    ['Pilih jenis laporan lalu Pratinjau', 'Laporan akhir menggabungkan identitas, kepanitiaan, rundown, peserta, konsumsi, perlengkapan, keuangan, dan evaluasi. Angka diambil dari database.'],
    ['Cetak lampiran', 'Tekan "Cetak / simpan PDF (lampiran)": tampil seperti kertas A4 dengan kop, tabel resmi, dan tanda tangan. Pilih "Simpan sebagai PDF" untuk berkas digital.'],
    ['Lampiran terpisah', 'Rundown dan struktur panitia punya tombol "Cetak lampiran" sendiri di menu Rundown dan Struktur & divisi, agar bisa dilampirkan terpisah.'],
    ['Ajukan persetujuan', 'Tab Riwayat: Sekretariat memeriksa, lalu Ketua menyetujui. Periksa semua angka sebelum menyerahkan.']
  ])));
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

/** Laporan siap cetak: kop, bab bernomor, tabel resmi tanpa batas baris, tanda tangan dari Pengaturan, kaki dokumen. */
export function cetakLaporan(rep) {
  return openLampiran({
    title: rep.title,
    build: async () => {
      const bagian = rep.sections.map((sec, i) => {
        const huruf = String.fromCharCode(65 + (i % 26));
        const rows = sec.table ? sec.table.rows : [];
        // Bila kolom pertama tabel sudah "No", jangan gandakan nomor.
        const sudahNo = !!sec.table && /^no$/i.test(sec.table.headers[0]);
        const base = sec.table ? sec.table.headers.map((h, k) => ({ h, cls: sudahNo && k === 0 ? 'c' : '', v: (r) => r[k] })) : [];
        const colsFinal = sudahNo ? base : [{ h: 'No', cls: 'c', v: (r, no) => String(no) }].concat(base);
        return `<h2>${huruf}. ${esc(sec.heading)}</h2>${sec.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
          ${sec.table ? formalTable(colsFinal, rows, { empty: 'Data belum tersedia.' }) : ''}`;
      }).join('');
      return `${await kopLampiran({ judul: rep.title })}${bagian}<p class="lamp-note">${esc(rep.catatan || '')} Dibuat ${esc(dateTime(rep.generatedAt))}${rep.generatedBy ? ' oleh ' + esc(rep.generatedBy) : ''}.</p>${await blokTtd({ peran: 'sekretaris' })}${kakiLampiran(rep.sections.length + ' bagian')}`;
    }
  });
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
        $('#out', box).innerHTML = `<div class="card"><div class="btn-row"><button class="btn" id="cetak-lap">Cetak / simpan PDF (lampiran)</button><button class="btn secondary" data-fmt="pdf">Unduh PDF</button><button class="btn secondary" data-fmt="docx">Unduh DOCX</button><button class="btn secondary" data-fmt="xlsx">Unduh Excel</button>
          ${rep.jenis === 'akhir' ? '<button class="btn ghost" id="ai">Salin prompt draf narasi (AI)</button>' : ''}</div><p class="small muted mt-8 mb-0" id="ex"></p></div><div class="card">${renderReport(rep)}</div>`;
      } catch (err) { toast(errorText(err), 'err'); }
      done();
    });
    box.addEventListener('click', async (e) => {
      if (e.target.closest('#cetak-lap') && rep) { cetakLaporan(rep); return; }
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
