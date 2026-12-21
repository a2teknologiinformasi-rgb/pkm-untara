/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Beranda/dashboard PKM-UNTARA: sapaan, kesiapan H-14/H-7/H-1, statistik, tugas saya, tugas prioritas,
 * agenda, keuangan, perizinan, aktivitas. Semua angka dari server (dashboard.summary); tidak ada angka karangan.
 */
import { api } from '../api.js';
import { esc, badge, bars, money, dateTime, longDate, shortDate, icon, countUp, identityLine } from '../ui.js';

const todayLabel = () => new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

function ring(skor) {
  const v = Math.max(0, Math.min(100, Number(skor) || 0));
  return `<div class="ring-wrap" role="img" aria-label="Skor kesiapan ${v} persen">
    <svg viewBox="0 0 120 120" class="ring-svg" aria-hidden="true">
      <circle cx="60" cy="60" r="50" class="ring-bg" pathLength="100"/>
      ${v > 0 ? `<circle cx="60" cy="60" r="50" class="ring-fg" pathLength="100" stroke-dasharray="${v} 100" transform="rotate(-90 60 60)"/>` : ''}
    </svg>
    <div class="ring-text"><strong data-count="${v}" data-fmt="pct">${v}%</strong><small>kesiapan</small></div></div>`;
}

function stat(tone, ico, num, label, { count, fmt, href } = {}) {
  const tag = href ? 'a' : 'div';
  return `<${tag} class="stat tone-${tone}${href ? ' lift' : ''}"${href ? ` href="${href}"` : ''}>
    <span class="stat-ico">${icon(ico)}</span>
    <div class="num"${count !== undefined ? ` data-count="${count}"${fmt ? ` data-fmt="${fmt}"` : ''}` : ''}>${esc(num)}</div>
    <div class="lbl">${esc(label)}</div></${tag}>`;
}

const card = (title, ico, body, more = '') =>
  `<section class="card dash-card"><header class="card-head"><span class="card-ico">${icon(ico)}</span><h2>${esc(title)}</h2>${more}</header>${body}</section>`;

const dashKey = (u) => 'pkm.dash.' + u.id;

/**
 * Beranda tampil bertahap: sapaan langsung dari data akun, lalu ringkasan terakhir sesi ini (bila ada),
 * lalu data terbaru dari server menggantikannya. Angka yang ditampilkan selalu berasal dari server.
 */
export async function beranda(main, ctx) {
  const u = ctx.user;
  let shown = false;
  try {
    const c = JSON.parse(sessionStorage.getItem(dashKey(u)) || 'null');
    if (c) { render(main, ctx, c, false); shown = true; }
  } catch { /* abaikan */ }
  if (!shown) {
    main.innerHTML = `<section class="dash-hero"><div class="dash-hero-main"><p class="eyebrow">${icon('calendar')}${esc(todayLabel())}</p>
      <h1>Halo, ${esc(u.nama)}</h1><p class="hero-sub">${esc(identityLine(u))}</p><div class="skeleton on-dark short"></div></div></section>
      <div class="stat-grid"><div class="skeleton tall"></div><div class="skeleton tall"></div><div class="skeleton tall"></div><div class="skeleton tall"></div></div>`;
  }
  const d = await api('dashboard.summary');
  try { sessionStorage.setItem(dashKey(u), JSON.stringify(d)); } catch { /* abaikan */ }
  if (!main.isConnected) return;
  render(main, ctx, d, !shown);
}

function render(main, ctx, d, animate) {
  const u = ctx.user;
  const k = d.kegiatan;
  const ks = d.kesiapan;
  const h = ks.hariMenuju;
  const hLabel = h === null ? 'Tanggal belum ditetapkan' : h > 0 ? `H-${h}` : h === 0 ? 'Hari-H' : `H+${-h}`;
  const quick = [
    ctx.can('peserta', ['K']) && ['#/registrasi', 'userplus', 'Registrasi peserta'],
    ctx.can('tugas', ['K', 'D', 'S', 'A', 'L']) && ['#/tugas', 'tasks', 'Tugas'],
    (ctx.can('materi', ['K']) || ctx.can('rundown', ['K']) || ctx.can('evaluasi', ['K'])) && ['#/game', 'game', 'Game & undian'],
    ctx.can('keuangan', ['K', 'D', 'S', 'A', 'L']) && ['#/keuangan', 'wallet', 'Keuangan']
  ].filter(Boolean).slice(0, 3);
  const tl = d.tugas ? d.tugas.terlambat.length : 0;

  main.innerHTML = `
    <section class="dash-hero">
      <div class="dash-hero-main">
        <p class="eyebrow">${icon('calendar')}${esc(todayLabel())}</p>
        <h1>Halo, ${esc(u.nama)}</h1>
        <p class="hero-sub">${esc(identityLine(u))}</p>
        <div class="hero-chips">
          <span class="chip-h ${h === 0 ? 'is-hari' : ''}">${icon('clock')}${esc(hLabel)}</span>
          ${ks.checkpoint && h !== 0 ? `<span class="chip-h soft">${esc(ks.checkpoint)}</span>` : ''}
          ${tl ? `<a class="chip-h warn" href="#/tugas">${icon('alert')}${tl} tugas terlambat</a>` : ''}
        </div>
        ${quick.length ? `<div class="hero-actions">${quick.map(([href, ico, l], i) => `<a class="btn ${i === 0 ? 'accent' : 'glass'} small" href="${href}">${icon(ico)}${esc(l)}</a>`).join('')}</div>` : ''}
      </div>
      ${ring(ks.skor)}
    </section>

    ${h === 0 ? `<div class="harih-banner">${icon('sparkle')}<div><strong>Mode Hari-H</strong><span>Akses cepat petugas lapangan.</span></div>
      <div class="harih-links"><a href="#/registrasi">Registrasi</a><a href="#/konsumsi">Konsumsi</a><a href="#/rundown">Rundown</a><a href="#/game">Game</a><a href="#/bahan">Bahan</a><a href="#/proyektor">Proyektor</a></div></div>` : ''}

    <div class="stat-grid">
      ${d.tugas ? stat('blue', 'tasks', d.tugas.progres + '%', `Tugas selesai (${d.tugas.selesai}/${d.tugas.total})`, { count: d.tugas.progres, fmt: 'pct', href: '#/tugas' }) : ''}
      ${stat('orange', 'users', d.panitia.aktif, `Panitia aktif · ${d.panitia.divisi} divisi`, { count: d.panitia.aktif })}
      ${d.pesertaHadir !== undefined ? stat('green', 'idcard', d.pesertaHadir, 'Peserta hadir', { count: d.pesertaHadir, href: '#/peserta' }) : ''}
      ${d.keuangan ? stat('navy', 'wallet', money(d.keuangan.saldo), 'Saldo resmi', { count: d.keuangan.saldo, fmt: 'money', href: '#/keuangan' }) : ''}
    </div>

    <div class="dash-grid">
      ${card('Tugas saya', 'tasks', (d.tugasSaya || []).length
        ? `<ul class="list task-list">${d.tugasSaya.map((t) => `<li class="list-item"><div class="row"><span class="title">${esc(t.judul)}</span>${badge(t.terlambat ? 'Terlambat' : t.status)}</div>
            <div class="meta">${t.tenggat ? `${icon('clock')}Tenggat ${esc(shortDate(t.tenggat))}` : 'Tanpa tenggat'}${t.prioritas === 'Tinggi' ? ' · <span class="prio">Prioritas tinggi</span>' : ''}</div></li>`).join('')}</ul>`
        : `<div class="empty small">${icon('check')}<div>Tidak ada tugas aktif atas nama Anda.</div></div>`,
        '<a class="card-more" href="#/tugas">Semua</a>')}

      ${card('Kesiapan kegiatan', 'target', `${bars(ks.komponen.map((c) => ({ label: c.label, value: c.skor, note: c.detail })), { max: 100, format: (v) => v + '%' })}
        <p class="small muted mt-8 mb-0">Titik cek H-14, H-7, H-1. Dihitung dari data tugas, izin, iuran, rundown, perlengkapan, konsumsi, dan materi.</p>`)}

      ${d.tugas ? card('Tugas prioritas', 'alert', `
        ${d.tugas.terlambat.length ? `<h3 class="sub danger-t">Terlambat</h3><ul class="list">${d.tugas.terlambat.map((t) => `<li class="list-item"><div class="row"><span>${esc(t.judul)}</span>${badge('Terlambat')}</div><div class="meta">${esc(t.pic || 'Tanpa PIC')} · tenggat ${esc(shortDate(t.tenggat))}</div></li>`).join('')}</ul>` : ''}
        ${d.tugas.mendekatiTenggat.length ? `<h3 class="sub">Tenggat 3 hari ke depan</h3><ul class="list">${d.tugas.mendekatiTenggat.map((t) => `<li class="list-item"><div class="row"><span>${esc(t.judul)}</span>${badge(t.status)}</div><div class="meta">${esc(t.pic || 'Tanpa PIC')} · ${esc(shortDate(t.tenggat))}</div></li>`).join('')}</ul>` : ''}
        ${!d.tugas.terlambat.length && !d.tugas.mendekatiTenggat.length ? `<div class="empty small">${icon('check')}<div>Tidak ada tugas terlambat atau mendekati tenggat.</div></div>` : ''}`,
        '<a class="card-more" href="#/tugas">Buka</a>') : ''}

      ${card('Agenda terdekat', 'calendar', `<ul class="list timeline">${d.agenda.map((a) => `<li class="list-item"><div class="row"><span class="title">${esc(a.judul)}</span><span class="badge info">${esc(a.jenis)}</span></div><div class="meta">${esc(dateTime(a.mulai))}${a.lokasi ? ' · ' + esc(a.lokasi) : ''}</div></li>`).join('') || `<li class="empty small">${icon('calendar')}<div>Belum ada agenda mendatang.</div></li>`}</ul>`,
        '<a class="card-more" href="#/agenda">Kalender</a>')}

      ${d.tugas ? card('Progres per divisi', 'org', bars(d.tugas.perDivisi.map((x) => ({ label: x.divisi, value: x.total ? Math.round(x.selesai * 100 / x.total) : 0, note: `${x.selesai}/${x.total}` })), { max: 100, format: (v) => v + '%', empty: 'Belum ada tugas per divisi.' })) : ''}

      ${card('Kegiatan', 'school', `<dl class="kv">
        <dt>Judul</dt><dd>${k.judul ? esc(k.judul) : badge('Belum ditetapkan')}</dd>
        <dt>Tema</dt><dd>${k.tema ? esc(k.tema) : badge('Belum ditetapkan')}</dd>
        <dt>Tanggal</dt><dd>${k.tanggal ? esc(longDate(k.tanggal)) : badge('Belum ditetapkan')}</dd>
        <dt>Mitra</dt><dd>${esc(k.mitra || '–')}</dd><dt>Lokasi</dt><dd>${esc(k.lokasi || '–')}</dd></dl>`,
        ctx.can('pengaturan', ['K']) ? '<a class="card-more" href="#/pengaturan">Ubah</a>' : '')}

      ${d.keuangan ? card('Keuangan', 'wallet', `<div class="money-hl"><small>Saldo resmi</small><strong>${esc(money(d.keuangan.saldo))}</strong></div><dl class="kv">
        <dt>Pemasukan</dt><dd>${esc(money(d.keuangan.pemasukan))}</dd><dt>Pengeluaran dibayar</dt><dd>${esc(money(d.keuangan.pengeluaran))}</dd>
        <dt>Komitmen</dt><dd>${esc(money(d.keuangan.komitmen))}</dd>
        <dt>Iuran lunas</dt><dd>${d.keuangan.lunas} dari ${d.keuangan.wajib} · tunggakan ${esc(money(d.keuangan.tunggakan))}</dd>
        <dt>Menunggu persetujuan</dt><dd>${d.keuangan.menunggu ? `<span class="badge warn">${d.keuangan.menunggu} pengajuan</span>` : '0 pengajuan'}</dd></dl>`,
        '<a class="card-more" href="#/keuangan">Detail</a>') : ''}

      ${card('Perizinan', 'file', `<ul class="list">${d.perizinan.map((p) => `<li class="list-item"><div class="row"><span>${esc(p.nama)}</span>${badge(p.status)}</div>${p.tanggal ? `<div class="meta">${esc(shortDate(p.tanggal))}</div>` : ''}</li>`).join('') || `<li class="empty small">${icon('file')}<div>Belum ada surat permohonan izin.</div></li>`}</ul>`)}

      ${d.iuranSaya ? card('Iuran saya', 'wallet', `<dl class="kv"><dt>Status</dt><dd>${badge(d.iuranSaya.status)}</dd><dt>Sisa</dt><dd>${esc(money(d.iuranSaya.sisa))}</dd></dl>`) : ''}

      ${d.aktivitas ? card('Aktivitas terbaru', 'activity', `<ul class="list feed">${d.aktivitas.map((a) => `<li class="list-item"><div class="row"><span class="small strong">${esc(a.aksi.replace(/_/g, ' '))}</span><span class="meta">${esc(dateTime(a.waktu))}</span></div><div class="meta">${esc(a.nama || 'Sistem')}${a.ringkasan ? ' · ' + esc(a.ringkasan) : ''}</div></li>`).join('') || '<li class="empty small">Belum ada aktivitas.</li>'}</ul>`) : ''}
    </div>`;
  if (animate) countUp(main);
}
