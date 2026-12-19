/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * guide.js — Panduan singkat di setiap halaman ("Cara memakai") dan tombol isian otomatis (tugas, agenda, perlengkapan).
 * Isi panduan statis buatan sistem (bukan data pengguna), jadi aman dimasukkan sebagai HTML.
 */
import { api } from './api.js';
import { esc, toast, confirmDialog, errorText } from './ui.js';
import { invalidateRefs } from './crud.js';

/** Kotak panduan. Terbuka pada kunjungan pertama, lalu tertutup (bisa dibuka lagi kapan saja). */
export function howto(key, title, bodyHtml) {
  let seen = false;
  try { seen = localStorage.getItem('pkm.howto.' + key) === '1'; localStorage.setItem('pkm.howto.' + key, '1'); } catch { /* abaikan */ }
  return `<details class="howto"${seen ? '' : ' open'}><summary>${esc(title)}</summary>${bodyHtml}</details>`;
}

/** Langkah bernomor dalam kartu. steps: [[judul, keterangan], ...] */
export function flow(steps) {
  return `<div class="flow">${steps.map(([t, d], i) => `<div class="flow-step"><span class="n">${i + 1}</span><div><strong>${esc(t)}</strong><span>${esc(d)}</span></div></div>`).join('')}</div>`;
}

const LABEL = { tugas: 'tugas persiapan', agenda: 'agenda', perlengkapan: 'tugas dari daftar perlengkapan dan konsumsi' };

/** Isi otomatis dari templat sistem. Aman diulang; yang sudah ada dilewati. */
export async function isiOtomatis(kind, reload) {
  let st;
  try { st = await api('template.status'); } catch (e) { toast(errorText(e), 'err'); return; }
  const n = kind === 'tugas' ? st.tugasBelum : kind === 'agenda' ? st.agendaBelum : st.perlengkapanBelum;
  if (!n) { toast('Semua isian otomatis sudah ada. Tidak ada yang perlu ditambahkan.', 'ok'); return; }
  const note = kind === 'agenda'
    ? 'Jadwal hanya usulan berdasarkan tanggal kegiatan; ubah sesuai kesepakatan panitia.'
    : 'Penanggung jawab (PIC) dikosongkan agar Ketua atau koordinator divisi yang menetapkan. Tenggat dihitung dari tanggal kegiatan.';
  if (!(await confirmDialog('Isi otomatis?', `Sistem akan menambahkan ${n} ${LABEL[kind]}. ${note} Aman diulang: yang sudah ada tidak digandakan.`, 'Tambahkan'))) return;
  try {
    const r = await api('template.seed', { kind }, { timeoutMs: 60000 });
    const total = (r.tugas || 0) + (r.agenda || 0) + (r.perlengkapan || 0);
    toast(`${total} data ditambahkan.`, 'ok');
    invalidateRefs();
    if (reload) await reload();
  } catch (e) { toast(errorText(e), 'err'); }
}
