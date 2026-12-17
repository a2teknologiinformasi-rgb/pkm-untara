/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Edukasi & dokumentasi: materi, bank soal, dokumentasi (galeri), evaluasi (formulir, hasil, input kertas/kios, evaluasi panitia).
 */
import { api } from '../api.js';
import { esc, $, $$, toast, busy, openDialog, confirmDialog, errorText, badge, bars, tabs, copyText, shortDate, base64ToBlob } from '../ui.js';
import { crudPage, viewFile, uploadFile } from '../crud.js';

export async function materi(main, ctx) {
  const list = [{ id: 'materi', label: 'Materi' }, { id: 'soal', label: 'Bank soal' }];
  let active = sessionStorage.getItem('pkm.tabMat') || 'materi';
  main.innerHTML = `<div class="page-head"><div><h1>Materi & kuis</h1><p class="muted small">Materi berstatus Publik tampil di situs publik setelah disetujui Admin/Editor Publikasi. Kuis latihan memakai bank soal jenis "Latihan".</p></div></div>${tabs(list, active)}<div id="tab"></div>`;
  const show = async (id) => {
    sessionStorage.setItem('pkm.tabMat', id);
    $$('.tab', main).forEach((t) => t.classList.toggle('active', t.dataset.tab === id));
    const old = $('#tab', main); const box = old.cloneNode(false); old.replaceWith(box);
    try {
      if (id === 'materi') await crudPage(box, { entity: 'materi', title: 'Materi edukasi', folder: 'materi', filters: ['status_publikasi'],
        sub: (r) => `<div class="meta">${r.drive_file_id ? 'Ada berkas' : ''}${r.youtube_url ? ' · Ada video' : ''}${r.tujuan ? ' · ' + esc(r.tujuan.slice(0, 80)) : ''}</div>`,
        actions: [{ label: 'Lihat berkas', show: (r) => !!r.drive_file_id, run: (row) => viewFile(row.drive_file_id) }] });
      else await crudPage(box, { entity: 'soal', title: 'Bank soal', filters: ['jenis', 'bank'],
        desc: 'Semua bank soal bisa dimainkan sebagai game (menu Game & undian). Soal jenis "Latihan" juga muncul di situs publik untuk kuis dan permainan latihan.',
        sub: (r) => `<div class="meta">${(r.opsi_json || []).map((o, i) => (i + 1 === Number(r.kunci) ? '✓ ' : '') + esc(o)).join(' · ')}</div>` });
    } catch (e) { box.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; }
  };
  $$('.tab', main).forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
  await show(active);
}

export async function dokumentasi(main, ctx) {
  const thumbs = new Map();
  await crudPage(main, {
    entity: 'dokumentasi', title: 'Dokumentasi', folder: 'dokumentasi', filters: ['kategori', 'status_publikasi'],
    desc: 'Foto dikompres otomatis. Foto berisi peserta hanya bisa dipublikasikan bila sudah ada izin. Video besar unggah ke YouTube (tidak publik), lalu tempel tautannya.',
    titleField: 'kategori',
    sub: (r) => `<div class="meta">${esc(r.keterangan || '')}${r.tanggal ? ' · ' + esc(shortDate(r.tanggal)) : ''}${r.ada_peserta ? ' · ada peserta' : ''}${r.ada_peserta && !r.izin_publikasi ? ' (belum ada izin)' : ''}</div>`,
    actions: [{ label: 'Lihat', show: (r) => !!r.drive_file_id, run: (row) => viewFile(row.drive_file_id) }],
    toolbar: () => [{ label: 'Unggah banyak foto', run: (reload) => bulkUpload(reload) }]
  });
}

async function bulkUpload(reload) {
  const d = openDialog(`<h2>Unggah banyak foto</h2><form id="bu">
    <div class="field"><label for="bu-k">Kategori</label><select id="bu-k">${['Rapat', 'Persiapan', 'Koordinasi', 'Perizinan', 'Registrasi', 'Pembukaan', 'Materi', 'Permainan', 'Penutupan', 'Foto bersama', 'Evaluasi'].map((k) => `<option>${k}</option>`).join('')}</select></div>
    <div class="field"><label for="bu-a">Album</label><input id="bu-a" placeholder="Contoh: Hari-H"></div>
    <label class="check"><input type="checkbox" id="bu-p"> Ada wajah peserta di foto</label>
    <div class="field mt-8"><label for="bu-f">Foto</label><input type="file" id="bu-f" accept="image/*" multiple required></div>
    <p class="small muted" id="bu-s"></p>
    <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Tutup</button><button class="btn" type="submit">Unggah</button></div></form>`);
  $('#bu', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    const files = Array.from($('#bu-f', d).files);
    const done = busy(e.submitter, 'Mengunggah…');
    let n = 0;
    for (const f of files) {
      $('#bu-s', d).textContent = `Mengunggah ${n + 1} dari ${files.length}…`;
      try {
        const id = await uploadFile(f, 'dokumentasi');
        await api('crud.save', { entity: 'dokumentasi', record: { drive_file_id: id, kategori: $('#bu-k', d).value, album: $('#bu-a', d).value, ada_peserta: $('#bu-p', d).checked, tanggal: new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10), keterangan: f.name } });
        n++;
      } catch (err) { toast(f.name + ': ' + errorText(err), 'err'); }
    }
    $('#bu-s', d).textContent = `${n} dari ${files.length} foto terunggah.`;
    done(); reload();
  });
}

// ====================================================================== evaluasi
export async function evaluasi(main, ctx) {
  const canManage = ctx.can('evaluasi', ['K']);
  const canSee = ctx.can('evaluasi', ['K', 'L']);
  const canInput = canManage || ctx.can('peserta', ['K']);
  const list = [];
  if (canSee) list.push({ id: 'form', label: 'Formulir & hasil' });
  if (canInput) list.push({ id: 'input', label: 'Input kertas / kios' });
  list.push({ id: 'panitia', label: 'Evaluasi panitia' });
  let active = sessionStorage.getItem('pkm.tabEval');
  if (!list.some((t) => t.id === active)) active = list[0].id;
  main.innerHTML = `<div class="page-head"><div><h1>Evaluasi</h1><p class="muted small">Peserta mengisi lewat tautan/QR di situs publik (bagian Evaluasi), tanpa akun, pilihan anonim.</p></div></div>${tabs(list, active)}<div id="tab"></div>`;
  const show = async (id) => {
    sessionStorage.setItem('pkm.tabEval', id);
    $$('.tab', main).forEach((t) => t.classList.toggle('active', t.dataset.tab === id));
    const old = $('#tab', main); const box = old.cloneNode(false); old.replaceWith(box);
    box.innerHTML = '<div class="skeleton"></div>';
    try {
      if (id === 'form') await formsTab(box, canManage);
      if (id === 'input') await inputTab(box);
      if (id === 'panitia') await panitiaTab(box);
    } catch (e) { box.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; }
  };
  $$('.tab', main).forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
  await show(active);
}

async function formsTab(box, canManage) {
  await crudPage(box, {
    entity: 'form_evaluasi', title: 'Formulir evaluasi', noCreate: !canManage,
    desc: 'Ubah status menjadi "Dibuka" agar formulir peserta muncul di situs publik.',
    sub: (r) => `<div class="meta">${(r.pertanyaan_json || []).length} pertanyaan${r.anonim ? ' · anonim' : ''}</div>`,
    actions: [
      { label: 'Atur pertanyaan', show: (r) => r._canEdit, run: (row, reload) => editQuestions(row, reload) },
      { label: 'Hasil', run: (row) => results(row) },
      { label: (r) => (r.status === 'Dibuka' ? 'Tutup' : 'Buka'), show: (r) => r._canEdit, run: async (row, reload) => { await api('crud.save', { entity: 'form_evaluasi', record: { id: row.id, status: row.status === 'Dibuka' ? 'Ditutup' : 'Dibuka' } }); reload(); } }
    ]
  });
}

function editQuestions(row, reload) {
  let qs = JSON.parse(JSON.stringify(row.pertanyaan_json || []));
  const aspek = ['Kualitas kegiatan', 'Materi', 'Pemateri', 'Panitia', 'Fasilitas', 'Pemahaman', 'Kritik', 'Saran', 'Lainnya'];
  const d = openDialog('<div id="qe"></div>');
  const render = () => {
    $('#qe', d).innerHTML = `<h2>Pertanyaan: ${esc(row.judul)}</h2>
      ${qs.map((q, i) => `<div class="q-edit" data-i="${i}">
        <div class="field"><label>Pertanyaan ${i + 1}</label><textarea data-k="teks">${esc(q.teks)}</textarea></div>
        <div class="grid two"><div class="field"><label>Tipe</label><select data-k="tipe">${[['skala', 'Skala 1–5'], ['pilihan', 'Pilihan ganda'], ['singkat', 'Jawaban singkat'], ['panjang', 'Jawaban panjang']].map(([v, l]) => `<option value="${v}" ${q.tipe === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field"><label>Aspek</label><select data-k="aspek">${aspek.map((a) => `<option ${q.aspek === a ? 'selected' : ''}>${a}</option>`).join('')}</select></div></div>
        ${q.tipe === 'pilihan' ? `<div class="field"><label>Opsi (satu per baris)</label><textarea data-k="opsi">${esc((q.opsi || []).join('\n'))}</textarea></div>` : ''}
        <div class="btn-row"><label class="check"><input type="checkbox" data-k="wajib" ${q.wajib ? 'checked' : ''}> Wajib</label>
          <button type="button" class="btn ghost small" data-up>Naik</button><button type="button" class="btn ghost small" data-del>Hapus</button></div></div>`).join('')}
      <button type="button" class="btn secondary" data-add>Tambah pertanyaan</button>
      <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button type="button" class="btn" data-save>Simpan</button></div>`;
  };
  const collect = () => {
    $$('.q-edit', d).forEach((el) => {
      const q = qs[Number(el.dataset.i)];
      q.teks = $('[data-k="teks"]', el).value.trim();
      q.tipe = $('[data-k="tipe"]', el).value;
      q.aspek = $('[data-k="aspek"]', el).value;
      q.wajib = $('[data-k="wajib"]', el).checked;
      const o = $('[data-k="opsi"]', el);
      if (o) q.opsi = o.value.split('\n').map((x) => x.trim()).filter(Boolean);
    });
  };
  d.addEventListener('change', (e) => { if (e.target.dataset.k === 'tipe') { collect(); render(); } });
  d.addEventListener('click', async (e) => {
    const el = e.target.closest('.q-edit');
    if (e.target.closest('[data-add]')) { collect(); qs.push({ id: 'q' + Date.now().toString(36), tipe: 'skala', aspek: 'Kualitas kegiatan', teks: '', wajib: false }); render(); }
    if (el && e.target.closest('[data-del]')) { collect(); qs.splice(Number(el.dataset.i), 1); render(); }
    if (el && e.target.closest('[data-up]')) { collect(); const i = Number(el.dataset.i); if (i > 0) [qs[i - 1], qs[i]] = [qs[i], qs[i - 1]]; render(); }
    if (e.target.closest('[data-save]')) {
      collect();
      try { await api('crud.save', { entity: 'form_evaluasi', record: { id: row.id, pertanyaan_json: qs } }); toast('Pertanyaan disimpan.', 'ok'); d.close(); reload(); }
      catch (err) { toast(errorText(err), 'err'); }
    }
  });
  render();
}

async function results(row) {
  const r = await api('evaluation.results', { form_id: row.id });
  const texts = r.pertanyaan.filter((q) => q.jawaban && q.jawaban.length);
  const d = openDialog(`<h2>Hasil: ${esc(r.form.judul)}</h2>
    <div class="stat-grid"><div class="stat"><div class="num">${r.responden}</div><div class="lbl">Responden</div></div>
      <div class="stat"><div class="num">${r.rataRataKeseluruhan ?? '–'}</div><div class="lbl">Rata-rata (1–5)</div></div>
      <div class="stat"><div class="num">${r.persenPuasKeseluruhan ?? '–'}${r.persenPuasKeseluruhan !== null ? '%' : ''}</div><div class="lbl">Puas (skor 4–5)</div></div>
      <div class="stat"><div class="num">${Object.entries(r.sumber).map(([k, v]) => `${v} ${k}`).join(', ') || '–'}</div><div class="lbl">Sumber</div></div></div>
    <h3>Per aspek</h3>${bars(r.perAspek.map((a) => ({ label: a.aspek, value: a.rataRata })), { max: 5 })}
    ${r.pertanyaan.filter((q) => q.tipe === 'skala').map((q) => `<h3 class="mt-16">${esc(q.teks)}</h3><p class="small muted">Rata-rata ${q.rataRata ?? '–'} · ${q.dijawab} jawaban</p>${bars(q.distribusi.map((v, i) => ({ label: 'Nilai ' + (i + 1), value: v })), { max: Math.max(1, ...q.distribusi) })}`).join('')}
    ${r.pertanyaan.filter((q) => q.tipe === 'pilihan').map((q) => `<h3 class="mt-16">${esc(q.teks)}</h3>${bars(q.hitung.map((h) => ({ label: h.opsi, value: h.jumlah })))}`).join('')}
    ${texts.map((q) => `<h3 class="mt-16">${esc(q.teks)} (${q.jawaban.length})</h3><ul class="list">${q.jawaban.slice(0, 100).map((j) => `<li class="list-item small">${esc(j)}</li>`).join('')}</ul>`).join('')}
    <div class="alert info small mt-16">Analisis saran dengan AI: tekan "Salin prompt AI", tempel ke Claude/Gemini/ChatGPT. Jangan sertakan data pribadi. Hasil AI wajib diperiksa sebelum masuk laporan.</div>
    <div class="dialog-actions"><button class="btn secondary" id="ai">Salin prompt AI</button><button class="btn" data-close>Tutup</button></div>`);
  $('#ai', d).addEventListener('click', async () => {
    const prompt = `Anda membantu panitia PKM menganalisis evaluasi kegiatan. Data (anonim):\n` +
      `Responden: ${r.responden}. Rata-rata skala 1-5: ${r.rataRataKeseluruhan}. Persen puas: ${r.persenPuasKeseluruhan}%.\n` +
      `Per aspek: ${r.perAspek.map((a) => `${a.aspek} ${a.rataRata}`).join('; ')}.\n\n` +
      texts.map((q) => `${q.teks}:\n- ${q.jawaban.join('\n- ')}`).join('\n\n') +
      `\n\nTugas: kelompokkan kritik dan saran menjadi tema utama (jumlah kemunculan tiap tema), sebutkan 3 kekuatan dan 3 perbaikan prioritas. Jangan mengarang angka di luar data di atas.`;
    toast((await copyText(prompt)) ? 'Prompt disalin.' : 'Gagal menyalin.', 'ok');
  });
}

function renderQuestionForm(qs) {
  return qs.map((q) => {
    const req = q.wajib ? 'required' : '';
    let input;
    if (q.tipe === 'skala') input = `<div class="scale" role="radiogroup">${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="${esc(q.id)}" value="${n}" ${req}><span>${n}</span></label>`).join('')}</div><div class="small muted">1 = sangat tidak setuju/puas, 5 = sangat setuju/puas</div>`;
    else if (q.tipe === 'pilihan') input = (q.opsi || []).map((o) => `<label class="check mt-8"><input type="radio" name="${esc(q.id)}" value="${esc(o)}" ${req}> ${esc(o)}</label>`).join('');
    else if (q.tipe === 'panjang') input = `<textarea name="${esc(q.id)}" ${req}></textarea>`;
    else input = `<input name="${esc(q.id)}" ${req}>`;
    return `<div class="field"><label>${esc(q.teks)}${q.wajib ? ' *' : ''}</label>${input}</div>`;
  }).join('');
}

function readAnswers(form, qs) {
  const fd = new FormData(form);
  const out = {};
  qs.forEach((q) => { const v = fd.get(q.id); if (v !== null && v !== '') out[q.id] = v; });
  return out;
}

async function inputTab(box) {
  const forms = (await api('crud.list', { entity: 'form_evaluasi' }).catch(() => null)) || [];
  const peserta = forms.filter((f) => f.target === 'Peserta');
  if (!peserta.length) { box.innerHTML = '<div class="alert info">Belum ada formulir peserta.</div>'; return; }
  const f = peserta[0];
  box.innerHTML = `<div class="card"><h2>${esc(f.judul)}</h2>
    <div class="chips"><button class="chip on" data-src="kertas">Input dari kertas</button><button class="chip" data-src="kios">Mode kios (HP panitia)</button></div>
    <p class="small muted mt-8">Kertas: panitia menyalin jawaban formulir kertas. Kios: serahkan HP ke peserta; formulir kosong lagi setelah dikirim.</p>
    <form id="ev">${f.anonim ? '' : '<div class="field"><label>Nama</label><input name="__nama" required></div>'}${renderQuestionForm(f.pertanyaan_json || [])}
    ${f.anonim ? '<div class="field"><label>Nama (opsional)</label><input name="__nama"></div>' : ''}
    <button class="btn block" type="submit">Kirim</button></form><p class="small muted mt-8" id="ev-n"></p></div>`;
  let src = 'kertas', count = 0;
  box.addEventListener('click', (e) => { const c = e.target.closest('[data-src]'); if (c) { src = c.dataset.src; $$('[data-src]', box).forEach((x) => x.classList.toggle('on', x === c)); } });
  $('#ev', box).addEventListener('submit', async (e) => {
    e.preventDefault();
    const done = busy(e.submitter, 'Mengirim…');
    try {
      await api('evaluation.submitInternal', { form_id: f.id, sumber: src, jawaban: readAnswers(e.target, f.pertanyaan_json || []), nama: new FormData(e.target).get('__nama') || '' });
      count++; e.target.reset(); $('#ev-n', box).textContent = `${count} formulir terkirim dari perangkat ini.`;
      toast(src === 'kios' ? 'Terima kasih! Formulir siap untuk peserta berikutnya.' : 'Tersimpan.', 'ok'); window.scrollTo(0, 0);
    } catch (err) { toast(errorText(err), 'err'); }
    done();
  });
}

async function panitiaTab(box) {
  const f = await api('evaluation.panitiaForm');
  if (!f.open) { box.innerHTML = '<div class="alert info">Evaluasi internal panitia belum dibuka. Admin membukanya di tab Formulir & hasil.</div>'; return; }
  if (f.sudahMengisi) { box.innerHTML = '<div class="alert ok">Terima kasih, Anda sudah mengisi evaluasi panitia.</div>'; return; }
  box.innerHTML = `<form id="pe" class="card"><h2>${esc(f.judul)}</h2>${f.anonim ? '<p class="small muted">Jawaban anonim: nama Anda tidak disimpan.</p>' : ''}${renderQuestionForm(f.pertanyaan || [])}<button class="btn block" type="submit">Kirim</button></form>`;
  $('#pe', box).addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await api('evaluation.submitPanitia', { form_id: f.id, jawaban: readAnswers(e.target, f.pertanyaan) }); box.innerHTML = '<div class="alert ok">Terima kasih, evaluasi tersimpan.</div>'; }
    catch (err) { toast(errorText(err), 'err'); }
  });
}

export { renderQuestionForm, readAnswers };
