/**
 * Beranda/dashboard: ringkasan kegiatan, kesiapan H-14/H-7/H-1, tugas, agenda, keuangan, perizinan, aktivitas.
 * Semua angka dari server (dashboard.summary).
 */
import { api } from '../api.js';
import { esc, badge, bars, money, dateTime, longDate, shortDate } from '../ui.js';

export async function beranda(main, ctx) {
  main.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
  const d = await api('dashboard.summary');
  const u = ctx.user;
  const k = d.kegiatan;
  const ks = d.kesiapan;
  const hLabel = ks.hariMenuju === null ? 'Tanggal belum ditetapkan' : ks.hariMenuju > 0 ? `H-${ks.hariMenuju}` : ks.hariMenuju === 0 ? 'Hari-H' : `H+${-ks.hariMenuju}`;
  main.innerHTML = `
    <div class="page-head"><div><h1>Halo, ${esc(u.nama)}</h1>
      <p class="muted">${esc((u.roles || []).map((r) => r.nama).join(', ') || 'Belum ada peran')}${u.jabatan ? ' · ' + esc(u.jabatan) : ''}</p></div></div>

    <div class="stat-grid">
      <div class="stat"><div class="num">${esc(hLabel)}</div><div class="lbl">${esc(ks.checkpoint || 'Menunggu tanggal')}</div></div>
      <div class="stat"><div class="num">${ks.skor}%</div><div class="lbl">Skor kesiapan</div></div>
      ${d.tugas ? `<div class="stat"><div class="num">${d.tugas.progres}%</div><div class="lbl">Tugas selesai (${d.tugas.selesai}/${d.tugas.total})</div></div>` : ''}
      <div class="stat"><div class="num">${d.panitia.aktif}</div><div class="lbl">Panitia aktif · ${d.panitia.divisi} divisi</div></div>
      ${d.pesertaHadir !== undefined ? `<div class="stat"><div class="num">${d.pesertaHadir}</div><div class="lbl">Peserta hadir</div></div>` : ''}
      ${d.keuangan ? `<div class="stat"><div class="num">${esc(money(d.keuangan.saldo))}</div><div class="lbl">Saldo resmi</div></div>` : ''}
    </div>

    <div class="grid two">
      <section class="card"><h2>Kegiatan</h2><dl class="kv">
        <dt>Judul</dt><dd>${k.judul ? esc(k.judul) : badge('Belum ditetapkan')}</dd>
        <dt>Tema</dt><dd>${k.tema ? esc(k.tema) : badge('Belum ditetapkan')}</dd>
        <dt>Tanggal</dt><dd>${k.tanggal ? esc(longDate(k.tanggal)) : badge('Belum ditetapkan')}</dd>
        <dt>Mitra</dt><dd>${esc(k.mitra || '–')}</dd><dt>Lokasi</dt><dd>${esc(k.lokasi || '–')}</dd></dl>
        ${ctx.can('pengaturan', ['K']) ? '<p class="mt-16 mb-0"><a href="#/pengaturan">Ubah di Pengaturan</a></p>' : ''}</section>

      <section class="card"><h2>Kesiapan kegiatan</h2>
        ${bars(ks.komponen.map((c) => ({ label: c.label, value: c.skor, note: c.detail })), { max: 100, format: (v) => v + '%' })}
        <p class="small muted mt-8 mb-0">Titik cek: H-14, H-7, H-1. Skor dihitung dari data tugas, izin, iuran, rundown, perlengkapan, konsumsi, dan materi.</p></section>

      ${d.tugas ? `<section class="card"><h2>Tugas perlu perhatian</h2>
        ${d.tugas.terlambat.length ? `<h3 class="small">Terlambat</h3><ul class="list">${d.tugas.terlambat.map((t) => `<li class="list-item"><div class="row"><span>${esc(t.judul)}</span>${badge('Terlambat')}</div><div class="meta">${esc(t.pic || 'Tanpa PIC')} · tenggat ${esc(shortDate(t.tenggat))}</div></li>`).join('')}</ul>` : ''}
        ${d.tugas.mendekatiTenggat.length ? `<h3 class="small mt-8">Tenggat 3 hari ke depan</h3><ul class="list">${d.tugas.mendekatiTenggat.map((t) => `<li class="list-item"><div class="row"><span>${esc(t.judul)}</span>${badge(t.status)}</div><div class="meta">${esc(t.pic || 'Tanpa PIC')} · ${esc(shortDate(t.tenggat))}</div></li>`).join('')}</ul>` : ''}
        ${!d.tugas.terlambat.length && !d.tugas.mendekatiTenggat.length ? '<p class="muted mb-0">Tidak ada tugas terlambat atau mendekati tenggat.</p>' : ''}
        <p class="mt-8 mb-0"><a href="#/tugas">Buka semua tugas</a></p></section>
      <section class="card"><h2>Progres per divisi</h2>${bars(d.tugas.perDivisi.map((x) => ({ label: x.divisi, value: x.total ? Math.round(x.selesai * 100 / x.total) : 0, note: `${x.selesai}/${x.total}` })), { max: 100, format: (v) => v + '%', empty: 'Belum ada tugas per divisi.' })}</section>` : ''}

      <section class="card"><h2>Agenda terdekat</h2>
        <ul class="list">${d.agenda.map((a) => `<li class="list-item"><div class="row"><span class="title">${esc(a.judul)}</span><span class="badge info">${esc(a.jenis)}</span></div><div class="meta">${esc(dateTime(a.mulai))}${a.lokasi ? ' · ' + esc(a.lokasi) : ''}</div></li>`).join('') || '<li class="empty">Belum ada agenda mendatang.</li>'}</ul>
        <p class="mt-8 mb-0"><a href="#/agenda">Kalender agenda</a></p></section>

      <section class="card"><h2>Perizinan</h2>
        <ul class="list">${d.perizinan.map((p) => `<li class="list-item"><div class="row"><span>${esc(p.nama)}</span>${badge(p.status)}</div>${p.tanggal ? `<div class="meta">${esc(shortDate(p.tanggal))}</div>` : ''}</li>`).join('') || '<li class="empty">Belum ada surat permohonan izin.</li>'}</ul></section>

      ${d.keuangan ? `<section class="card"><h2>Keuangan</h2><dl class="kv">
        <dt>Pemasukan</dt><dd>${esc(money(d.keuangan.pemasukan))}</dd><dt>Pengeluaran dibayar</dt><dd>${esc(money(d.keuangan.pengeluaran))}</dd>
        <dt>Saldo resmi</dt><dd><strong>${esc(money(d.keuangan.saldo))}</strong></dd><dt>Komitmen</dt><dd>${esc(money(d.keuangan.komitmen))}</dd>
        <dt>Iuran lunas</dt><dd>${d.keuangan.lunas} dari ${d.keuangan.wajib} · tunggakan ${esc(money(d.keuangan.tunggakan))}</dd>
        <dt>Menunggu persetujuan</dt><dd>${d.keuangan.menunggu} pengajuan</dd></dl><p class="mt-8 mb-0"><a href="#/keuangan">Detail keuangan</a></p></section>` : ''}

      ${d.iuranSaya ? `<section class="card"><h2>Iuran saya</h2><dl class="kv"><dt>Status</dt><dd>${badge(d.iuranSaya.status)}</dd><dt>Sisa</dt><dd>${esc(money(d.iuranSaya.sisa))}</dd></dl></section>` : ''}

      ${d.aktivitas ? `<section class="card"><h2>Aktivitas terbaru</h2><ul class="list">${d.aktivitas.map((a) => `<li class="list-item"><div class="row"><span class="small">${esc(a.aksi.replace(/_/g, ' '))}</span><span class="meta">${esc(dateTime(a.waktu))}</span></div><div class="meta">${esc(a.nama || 'Sistem')}${a.ringkasan ? ' · ' + esc(a.ringkasan) : ''}</div></li>`).join('')}</ul></section>` : ''}
    </div>`;
}
