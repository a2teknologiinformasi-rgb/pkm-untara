/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Kepanitiaan & administrasi: tugas, agenda/rapat/notulen/absensi, struktur & bagan, surat & dokumen, kontak.
 */
import { api } from '../api.js';
import { esc, $, $$, toast, busy, openDialog, errorText, badge, dateTime, shortDate, hm, JABATAN_INTI } from '../ui.js';
import { crudPage, getRefs, refName, viewFile, uploadFile } from '../crud.js';
import { howto, flow, isiOtomatis } from '../guide.js';
import { pilihSurat } from './cetak.js';
import { openLampiran, kopLampiran, blokTtd, kakiLampiran, formalTable } from '../print.js';

const TASK_STATUS = ['Belum dimulai', 'Sedang dikerjakan', 'Menunggu pemeriksaan', 'Perlu revisi', 'Selesai', 'Dibatalkan'];

export async function tugas(main, ctx) {
  await crudPage(main, {
    entity: 'tugas', title: 'Tugas', folder: 'dokumentasi',
    desc: 'Tugas per divisi dengan PIC, tenggat, status, komentar, dan riwayat. Pengingat dan eskalasi muncul di lonceng notifikasi.',
    filters: ['status', 'division_id', 'pic_member_id', 'prioritas'],
    sub: (r) => (r.pic_member_id ? '' : '<div class="meta">Belum ada PIC</div>'),
    actions: [{ label: 'Detail & komentar', run: (row, reload) => taskDetail(row, reload) }],
    toolbar: () => (ctx.can('tugas', ['K']) ? [{ label: 'Isi tugas otomatis', run: (reload) => isiOtomatis('tugas', reload) }] : []),
    before: async (box) => {
      box.innerHTML = howto('tugas', 'Apa itu Tugas dan cara memakainya', `
        <p class="small">Tugas adalah daftar pekerjaan panitia. Setiap tugas punya <strong>penanggung jawab (PIC)</strong>, <strong>tenggat</strong>, dan <strong>status</strong>. Beranda dan lonceng notifikasi mengingatkan tugas yang mendekati atau melewati tenggat.</p>
        ${flow([
          ['Ketua/Sekretariat: isi daftar tugas', 'Tekan "Isi tugas otomatis" untuk memuat tugas persiapan standar, atau "Tambah" untuk tugas sendiri. Aman diulang, tidak menggandakan.'],
          ['Tetapkan PIC dan tenggat', 'Buka tugas lewat "Ubah", pilih PIC dari daftar panitia. Tugas tanpa PIC ditandai "Belum ada PIC".'],
          ['PIC memperbarui status', 'Buka "Detail & komentar", ubah status (Belum dimulai, Sedang dikerjakan, Selesai), tulis kendala, atau lampirkan foto bukti.'],
          ['Pantau dan cetak', 'Pindah ke tampilan "Tabel" untuk daftar resmi, atau "Cetak lampiran" untuk kertas/PDF.']
        ])}`);
    },
    table: { doc: 'Daftar Tugas Panitia', cols: [
      { h: 'No', cls: 'c', v: (r, no) => String(no) },
      { h: 'Tugas', v: (r) => r.judul },
      { h: 'Divisi', v: (r, n, refs) => refName(refs, 'divisions', r.division_id) || '-' },
      { h: 'PIC', v: (r, n, refs) => refName(refs, 'members', r.pic_member_id) || '-' },
      { h: 'Tenggat', cls: 'nw', v: (r) => shortDate(r.tenggat) || '-' },
      { h: 'Prioritas', v: (r) => r.prioritas || '-' },
      { h: 'Status', v: (r) => r.status || '-' }
    ] }
  });
}

async function taskDetail(row, reload) {
  const d = openDialog('<h2>Memuat…</h2>');
  const render = async () => {
    const r = await api('tasks.detail', { id: row.id });
    const t = r.task;
    d.innerHTML = `
      <h2>${esc(t.judul)}</h2>
      <p>${badge(t.status)} ${badge(t.prioritas)} ${t.tenggat ? `<span class="badge">Tenggat ${esc(shortDate(t.tenggat))}</span>` : ''}</p>
      ${t.deskripsi ? `<p class="small">${esc(t.deskripsi)}</p>` : ''}
      ${row._canEdit ? `<div class="field"><label for="st">Ubah status</label><select id="st">${TASK_STATUS.map((s) => `<option ${s === t.status ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></div>` : ''}
      <h3 class="mt-16">Riwayat & komentar</h3>
      <ul class="list">${r.activity.map((a) => `<li class="list-item"><div class="row"><strong class="small">${esc(a.oleh)}</strong><span class="meta">${esc(dateTime(a.waktu))}</span></div>
        <div class="small">${esc(a.isi)}</div>${a.file_id ? `<button class="btn ghost small" data-view="${esc(a.file_id)}">Lihat lampiran</button>` : ''}</li>`).join('')}</ul>
      <form id="cm" class="mt-8"><div class="field"><label for="isi">Komentar</label><textarea id="isi" placeholder="Tulis progres atau kendala"></textarea></div>
        <div class="btn-row"><button class="btn" type="submit">Kirim komentar</button>
        <label class="btn secondary">Lampirkan bukti<input type="file" class="sr-only" id="att" accept="image/*,application/pdf"></label></div></form>
      <div class="dialog-actions"><button class="btn secondary" data-close>Tutup</button></div>`;
    const st = $('#st', d);
    if (st) st.addEventListener('change', async () => {
      try { await api('crud.save', { entity: 'tugas', record: { id: t.id, status: st.value } }); toast('Status diperbarui.', 'ok'); reload(); render(); }
      catch (e) { toast(errorText(e), 'err'); }
    });
    $('#cm', d).addEventListener('submit', async (e) => {
      e.preventDefault();
      const done = busy(e.submitter);
      try { await api('tasks.comment', { id: t.id, isi: $('#isi', d).value }); render(); } catch (err) { toast(errorText(err), 'err'); done(); }
    });
    $('#att', d).addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      toast('Mengunggah…');
      try { const id = await uploadFile(f, 'dokumentasi'); await api('tasks.comment', { id: t.id, isi: 'Bukti pekerjaan: ' + f.name, file_id: id }); render(); }
      catch (err) { toast(errorText(err), 'err'); }
    });
  };
  d.addEventListener('click', (e) => { const v = e.target.closest('[data-view]'); if (v) viewFile(v.dataset.view); });
  try { await render(); } catch (e) { d.innerHTML = `<div class="alert err">${esc(errorText(e))}</div><div class="dialog-actions"><button class="btn" data-close>Tutup</button></div>`; }
}

export async function agenda(main, ctx) {
  const canManage = ctx.can('agenda', ['K']);
  await crudPage(main, {
    entity: 'agenda', title: 'Agenda & rapat', filters: ['jenis'],
    desc: 'Kalender rapat dan milestone. Notulen dengan baris "TL:" bisa dijadikan tugas tindak lanjut.',
    sub: (r) => `<div class="meta">${esc(dateTime(r.mulai))}${r.lokasi ? ' · ' + esc(r.lokasi) : ''}</div>`,
    actions: [
      { label: 'Absensi', run: (row) => attendance(row, ctx) },
      { label: 'Tindak lanjut', show: (r) => canManage && /(^|\n)\s*TL:/i.test(r.notulen || ''), run: (row) => followups(row) },
      { label: 'Lihat notulen', show: (r) => !!r.notulen, run: (row) => openDialog(`<h2>Notulen: ${esc(row.judul)}</h2><div class="small mono">${esc(row.notulen).replace(/\n/g, '<br>')}</div><div class="dialog-actions"><button class="btn" data-close>Tutup</button></div>`) }
    ],
    toolbar: () => [].concat(ctx.can('agenda', ['K', 'L']) ? [{ label: 'Rekap absensi', run: () => attendanceRecap() }] : [], canManage ? [{ label: 'Isi agenda otomatis', run: (reload) => isiOtomatis('agenda', reload) }] : []),
    before: async (box) => {
      box.innerHTML = howto('agenda', 'Apa itu Agenda dan cara memakainya', `
        <p class="small">Agenda adalah kalender rapat dan tonggak kegiatan (milestone). Di sini juga tempat <strong>notulen</strong> dan <strong>absensi panitia</strong>.</p>
        ${flow([
          ['Buat agenda', 'Tekan "Tambah" atau "Isi agenda otomatis" (usulan jadwal dari tanggal kegiatan; ubah sesuai kesepakatan).'],
          ['Catat kehadiran', 'Buka "Absensi": panitia mengisi kehadirannya sendiri, Sekretariat bisa mengisi semuanya.'],
          ['Tulis notulen', 'Isi kolom Notulen lewat "Ubah". Tulis keputusan yang perlu dikerjakan dengan awalan "TL:" di awal baris.'],
          ['Jadikan tugas', 'Tekan "Tindak lanjut" pada agenda itu untuk mengubah baris "TL:" menjadi tugas lengkap dengan PIC.']
        ])}`);
    },
    table: { doc: 'Jadwal Agenda dan Rapat Panitia', cols: [
      { h: 'No', cls: 'c', v: (r, no) => String(no) },
      { h: 'Hari/Tanggal & Waktu', cls: 'nw', v: (r) => dateTime(r.mulai) },
      { h: 'Jenis', v: (r) => r.jenis || '-' },
      { h: 'Agenda', v: (r) => r.judul },
      { h: 'Tempat', v: (r) => r.lokasi || '-' }
    ] }
  });
}

async function attendance(row, ctx) {
  const canAll = ctx.can('agenda', ['K']);
  const d = openDialog('<h2>Memuat absensi…</h2>');
  const render = async () => {
    const list = await api('attendance.list', { agenda_id: row.id });
    const mine = list.find((m) => m.member_id === ctx.user.member_id);
    const opts = ['Hadir', 'Izin', 'Sakit', 'Tidak hadir'];
    d.innerHTML = `<h2>Absensi: ${esc(row.judul)}</h2><p class="muted small">${esc(dateTime(row.mulai))}</p>
      ${mine ? `<div class="card flat"><strong>Kehadiran saya</strong><div class="chips mt-8">${opts.map((o) => `<button class="chip ${mine.status === o ? 'on' : ''}" data-self="${o}">${o}</button>`).join('')}</div>
        ${mine.status === 'Hadir' && !mine.check_out ? '<button class="btn secondary small mt-8" data-out>Check-out</button>' : ''}
        ${mine.check_in ? `<p class="small muted mt-8 mb-0">Check-in ${esc(hm(mine.check_in))}${mine.check_out ? ' · check-out ' + esc(hm(mine.check_out)) : ''} WIB</p>` : ''}</div>` : ''}
      ${canAll ? `<h3 class="mt-16">Semua panitia</h3><ul class="list">${list.map((m) => `<li class="list-item"><div class="row"><span>${esc(m.nama)} <span class="meta">${esc(m.divisi || '')}</span></span>
        <select data-m="${esc(m.member_id)}" aria-label="Status ${esc(m.nama)}"><option value="">–</option>${opts.map((o) => `<option ${m.status === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div></li>`).join('')}</ul>` : ''}
      <div class="dialog-actions"><button class="btn" data-close>Selesai</button></div>`;
  };
  d.addEventListener('click', async (e) => {
    const s = e.target.closest('[data-self]');
    const o = e.target.closest('[data-out]');
    try {
      if (s) { await api('attendance.set', { agenda_id: row.id, member_id: ctx.user.member_id, status: s.dataset.self }); await render(); }
      if (o) { await api('attendance.set', { agenda_id: row.id, member_id: ctx.user.member_id, status: 'Hadir', checkout: true }); await render(); }
    } catch (err) { toast(errorText(err), 'err'); }
  });
  d.addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-m]');
    if (!sel || !sel.value) return;
    try { await api('attendance.set', { agenda_id: row.id, member_id: sel.dataset.m, status: sel.value }); toast('Tersimpan.', 'ok'); } catch (err) { toast(errorText(err), 'err'); }
  });
  try { await render(); } catch (e) { d.innerHTML = `<div class="alert err">${esc(errorText(e))}</div><div class="dialog-actions"><button class="btn" data-close>Tutup</button></div>`; }
}

async function attendanceRecap() {
  const r = await api('attendance.recap');
  openDialog(`<h2>Rekap absensi panitia</h2><p class="muted small">${r.agendaCount} agenda tercatat.</p>
    <div class="table-wrap"><table class="data"><thead><tr><th>Nama</th><th>Divisi</th><th>Hadir</th><th>Izin</th><th>Sakit</th><th>Tidak</th></tr></thead>
    <tbody>${r.perMember.map((m) => `<tr><td>${esc(m.nama)}</td><td>${esc(m.divisi)}</td><td>${m.hadir}</td><td>${m.izin}</td><td>${m.sakit}</td><td>${m.tidak_hadir}</td></tr>`).join('')}</tbody></table></div>
    <h3 class="mt-16">Per divisi</h3><div class="table-wrap"><table class="data"><thead><tr><th>Divisi</th><th>Hadir</th><th>Tercatat</th></tr></thead>
    <tbody>${r.perDivisi.map((x) => `<tr><td>${esc(x.divisi)}</td><td>${x.hadir}</td><td>${x.tercatat}</td></tr>`).join('')}</tbody></table></div>
    <div class="dialog-actions"><button class="btn" data-close>Tutup</button></div>`);
}

async function followups(row) {
  const refs = await getRefs();
  const lines = (row.notulen || '').split('\n').map((l) => l.match(/^\s*TL:\s*(.+)$/i)).filter(Boolean).map((m) => m[1].trim());
  const d = openDialog(`<h2>Tindak lanjut rapat</h2><p class="muted small">Pilih butir yang dijadikan tugas.</p>
    <form id="fu">${lines.map((l, i) => `<div class="q-edit"><label class="check"><input type="checkbox" data-i="${i}" checked> ${esc(l)}</label>
      <div class="grid two mt-8"><div class="field mb-0"><label for="p${i}">PIC</label><select id="p${i}"><option value="">–</option>${refs.members.map((m) => `<option value="${esc(m.id)}">${esc(m.nama)}</option>`).join('')}</select></div>
      <div class="field mb-0"><label for="t${i}">Tenggat</label><input type="date" id="t${i}"></div></div></div>`).join('')}
      <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn" type="submit">Buat tugas</button></div></form>`);
  $('#fu', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    const items = lines.map((l, i) => ({ judul: l, pic_member_id: $('#p' + i, d).value, tenggat: $('#t' + i, d).value, on: $(`[data-i="${i}"]`, d).checked })).filter((x) => x.on);
    const done = busy(e.submitter);
    try { const r = await api('tasks.followups', { agenda_id: row.id, items }); toast(`${r.created} tugas dibuat.`, 'ok'); d.close(); } catch (err) { toast(errorText(err), 'err'); done(); }
  });
}

export async function struktur(main, ctx) {
  await crudPage(main, {
    entity: 'divisi', title: 'Struktur & divisi',
    onReload: async (rows) => { const refs = await getRefs(true); $('#before', main).innerHTML = orgChart(rows, refs); bindLampiran(main); },
    desc: 'Divisi, koordinator, dan ruang kerja divisi. Jabatan kepanitiaan (Ketua, Sekretaris, …) terpisah dari role sistem (hak akses) dan diatur di menu Pengguna.',
    sub: (r, refs) => `<div class="meta">${refs.members.filter((m) => m.division_id === r.id).length} anggota${r.catatan ? ' · ' + esc(r.catatan.slice(0, 80)) : ''}</div>`,
    before: async (box, rows, refs) => { box.innerHTML = orgChart(rows, refs); bindLampiran(box); }
  });
}

function bindLampiran(scope) {
  const b = $('#open-struktur', scope);
  if (b) b.addEventListener('click', lampiranStruktur);
}

const INTI = ['ketua', 'wakil ketua', 'sekretaris', 'bendahara'];
const KOL = {
  nama: { h: 'Nama', v: (m) => m.nama },
  nim: { h: 'NIM', cls: 'nw', v: (m) => m.nim || '-' },
  jabatan: { h: 'Jabatan', v: (m) => m.jabatan },
  divisi: { h: 'Divisi', v: (m) => m.divisi || '-' }
};

/** Bagan ringkas: hanya jabatan dan koordinator (daftar lengkap ada di tabel, urutannya sama). */
function baganCetak(data, anggota) {
  const by = (j) => anggota.filter((m) => m.jabatan.toLowerCase() === j);
  const box = (m) => `<div class="lamp-org-box top">${esc(m.jabatan)}<br>${esc(m.nama)}</div>`;
  const ketua = by('ketua');
  const row2 = [...by('wakil ketua'), ...by('sekretaris'), ...by('bendahara')];
  const divBoxes = data.divisi.map((d) => {
    const koor = anggota.find((m) => m.koor && m.division_id === d.id);
    const n = anggota.filter((m) => m.division_id === d.id && !INTI.includes(m.jabatan.toLowerCase())).length;
    if (!n) return '';
    return `<div class="lamp-org-box"><h4>${esc(d.nama)}</h4><div>${koor ? 'Koord.: ' + esc(koor.nama) : 'Koordinator belum ditetapkan'}</div><div class="small">${n} orang</div></div>`;
  }).join('');
  return `<div class="lamp-org">
    ${ketua.length ? `<div class="lamp-org-row">${ketua.map(box).join('')}</div><div class="lamp-org-line"></div>` : ''}
    ${row2.length ? `<div class="lamp-org-row">${row2.map(box).join('')}</div><div class="lamp-org-line"></div>` : ''}
    <div class="lamp-org-row">${divBoxes || ''}</div></div>`;
}

/** Urutan hierarki: Ketua, Wakil, Sekretaris, Bendahara; lalu per divisi (koordinator dahulu, lalu anggota A–Z). */
function urutHierarki(anggota) {
  const inti = (m) => INTI.includes(m.jabatan.toLowerCase());
  return anggota.slice().sort((a, b) => {
    if (inti(a) !== inti(b)) return inti(a) ? -1 : 1;
    if (inti(a)) return a.urut - b.urut || String(a.nama).localeCompare(String(b.nama));
    return a.div_urut - b.div_urut || (b.koor ? 1 : 0) - (a.koor ? 1 : 0) || String(a.nama).localeCompare(String(b.nama));
  });
}

export async function lampiranStruktur() {
  const data = await api('struktur.formal', {}, { timeoutMs: 45000 });
  const anggota = urutHierarki(data.anggota);
  const tanpaNim = anggota.filter((m) => !m.nim).length;
  await openLampiran({
    title: 'Susunan Panitia',
    options: [
      { key: 'bagan', label: 'Bagan', choices: [['tidak', 'Daftar saja'], ['ya', 'Bagan ringkas + daftar']] }
    ],
    build: async (o) => {
      const cols = [{ h: 'No', cls: 'c', v: (m, no) => String(no) }, KOL.nama, KOL.nim,
        { h: 'Jabatan', v: (m) => (m.koor && /^anggota$/i.test(m.jabatan) ? 'Koordinator' : m.jabatan) }];
      const grup = (m) => (INTI.includes(m.jabatan.toLowerCase()) ? 'Pengurus inti' : (m.divisi || 'Tanpa divisi'));
      const tabel = formalTable(cols, anggota, { group: grup, empty: 'Belum ada data panitia. Lengkapi di menu Pengguna.' });
      return `${await kopLampiran({ judul: 'Susunan Panitia' })}
        ${o.bagan === 'ya' ? `<h2>Bagan struktur</h2>${baganCetak(data, anggota)}<h2>Daftar panitia</h2>` : ''}
        ${tabel}
        <p class="lamp-note">Jumlah panitia aktif: ${anggota.length} orang.${tanpaNim ? ` Catatan: ${tanpaNim} orang belum memiliki NIM di data sistem (ditulis "-"). Lengkapi di menu Pengguna sebelum mencetak final.` : ''}</p>
        ${kakiLampiran(anggota.length + ' panitia')}`;
    }
  });
}

function orgChart(divisions, refs) {
  const name = (id) => refName(refs, 'members', id);
  const isInti = (m) => JABATAN_INTI.some((j) => String(m.jabatan || '').trim().toLowerCase() === j.toLowerCase());
  const inti = JABATAN_INTI.flatMap((j) => refs.members.filter((m) => String(m.jabatan || '').trim().toLowerCase() === j.toLowerCase()));
  // Divisi pengurus inti (Ketua dan Wakil Ketua) tidak diulang bila isinya hanya pengurus inti.
  const kartu = divisions.map((d) => {
    const isi = refs.members.filter((m) => m.division_id === d.id && !isInti(m))
      .sort((a, b) => (b.id === d.coordinator_member_id) - (a.id === d.coordinator_member_id) || String(a.nama).localeCompare(String(b.nama)));
    return { d, isi };
  }).filter((x) => x.isi.length || !/ketua/i.test(x.d.nama));
  return `<section class="card"><div class="card-row"><h2>Susunan panitia</h2><button type="button" class="btn secondary" id="open-struktur">Cetak susunan panitia</button></div>
    <div class="org-card head inti"><h3>Pengurus inti</h3>${inti.map((m) => `<div class="small"><strong>${esc(m.jabatan)}</strong> · ${esc(m.nama)}</div>`).join('') || '<div class="small muted">Jabatan Ketua/Wakil/Sekretaris/Bendahara belum diisi di menu Pengguna.</div>'}</div>
    <div class="org mt-8">${kartu.map(({ d, isi }) => `<div class="org-card"><h3>${esc(d.nama)}</h3>
      <div class="small muted">Koordinator: ${esc(name(d.coordinator_member_id) || 'belum ditetapkan')}</div>
      ${isi.filter((m) => m.id !== d.coordinator_member_id).map((m) => `<div class="small">${esc(m.nama)}${m.jabatan ? ' · ' + esc(m.jabatan) : ''}</div>`).join('') || '<div class="small muted">Belum ada anggota</div>'}</div>`).join('')}</div></section>`;
}

export async function dokumen(main, ctx) {
  await crudPage(main, {
    entity: 'dokumen', title: 'Surat, dokumen & perizinan', folder: 'surat', filters: ['kategori', 'status'],
    desc: 'Arsip surat dengan nomor otomatis, status, dan riwayat revisi. Perizinan = kategori "Surat permohonan izin".',
    toolbar: () => [{ label: 'Buat surat', run: () => pilihSurat() }],
    sub: (r) => `<div class="meta">${r.versi ? 'Versi ' + r.versi : 'Belum ada berkas'}${r.penerima ? ' · Kepada ' + esc(r.penerima) : ''}</div>`,
    actions: [
      { label: 'Buat nomor', show: (r) => !r.nomor_surat && r._canEdit, run: async (row, reload) => { const x = await api('documents.number', { id: row.id }); toast('Nomor: ' + x.nomor_surat, 'ok'); reload(); } },
      { label: 'Lihat berkas', show: (r) => !!r.drive_file_id, run: (row) => viewFile(row.drive_file_id) },
      { label: 'Riwayat revisi', show: (r) => (r.versi || 0) > 0, run: async (row) => {
        const rev = await api('documents.revisions', { id: row.id });
        const d = openDialog(`<h2>Riwayat revisi</h2><ul class="list">${rev.map((v) => `<li class="list-item"><div class="row"><span>Versi ${v.versi}</span><span class="meta">${esc(dateTime(v.waktu))}</span></div>
          <button class="btn ghost small" data-view="${esc(v.file_id)}">Lihat</button></li>`).join('')}</ul><div class="dialog-actions"><button class="btn" data-close>Tutup</button></div>`);
        d.addEventListener('click', (e) => { const v = e.target.closest('[data-view]'); if (v) viewFile(v.dataset.view); });
      } }
    ]
  });
}

export async function kontak(main) {
  await crudPage(main, { entity: 'kontak', title: 'Kontak mitra & perizinan', filters: ['kategori'],
    desc: 'Kontak sekolah mitra, kampus, vendor, dan narasumber. Tidak tampil di situs publik.' });
}
