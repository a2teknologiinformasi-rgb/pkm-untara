/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Dokumen cetak otomatis: surat, berita acara, daftar hadir, kerangka laporan akhir.
 * Isi diambil dari data sistem (Pengaturan, rundown, struktur, peserta). Kata baku surat hanyalah templat;
 * hal yang belum diketahui (nomor surat, nama pimpinan sekolah, jumlah hadir) diberi titik-titik agar diisi manusia,
 * tidak dikarang. Kertas bisa diketik langsung sebelum dicetak.
 */
import { api } from '../api.js';
import { esc, toast, errorText, openDialog } from '../ui.js';
import { openLampiran, lampiranInfo, tanggalPanjang, formalTable, kakiLampiran, blokTtd } from '../print.js';
import { howto } from '../guide.js';

const DOT = '……………………';
const v = (x, d = DOT) => (x && String(x).trim() ? esc(String(x).trim()) : d);
const hari = (ymd) => (ymd ? tanggalPanjang(ymd) : DOT);
const today = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);

async function dasar() {
  const info = await lampiranInfo();
  const k = info.kegiatan || {};
  let rd = [];
  try { rd = await api('crud.list', { entity: 'rundown' }); } catch { /* tanpa rundown */ }
  rd = rd.slice().sort((a, b) => String(a.mulai_rencana || '').localeCompare(String(b.mulai_rencana || '')));
  const mulai = rd.length ? rd[0].mulai_rencana : '';
  const selesai = rd.length ? rd[rd.length - 1].selesai_rencana : '';
  return { info, k, rd, waktu: mulai && selesai ? `${mulai} – ${selesai} WIB` : '' };
}

function kopSurat(k) {
  const baris = [k.perguruan_tinggi, k.program_studi, k.kelas ? 'Kelas ' + k.kelas : ''].filter(Boolean);
  return `<header class="surat-kop">${baris.map((b, i) => `<div class="${i === 0 ? 'k1' : 'k2'}">${esc(b)}</div>`).join('') || `<div class="k1">${DOT}</div>`}</header>`;
}

function kv(rows) {
  return `<table class="kv">${rows.map(([a, b]) => `<tr><td>${esc(a)}</td><td>:</td><td>${b}</td></tr>`).join('')}</table>`;
}

const DOCS = [
  { id: 'izin', judul: 'Surat permohonan izin pelaksanaan', ket: 'Ke pihak sekolah mitra, lengkap dengan hari, tanggal, waktu, dan tempat.' },
  { id: 'undangan', judul: 'Surat undangan (guru/tamu)', ket: 'Undangan menghadiri kegiatan untuk guru pendamping atau tamu.' },
  { id: 'ba', judul: 'Berita acara pelaksanaan', ket: 'Ditandatangani Ketua Pelaksana dan pihak sekolah setelah acara.' },
  { id: 'hadir-peserta', judul: 'Daftar hadir peserta', ket: 'Dari data registrasi, atau kosong untuk diisi tangan.' },
  { id: 'hadir-panitia', judul: 'Daftar hadir panitia', ket: 'Nama, NIM, dan jabatan dari data panitia.' },
  { id: 'kerangka', judul: 'Kerangka laporan akhir (BAB I–IV)', ket: 'Fakta kegiatan terisi otomatis; narasi diketik tim.' }
];

function terbuka(id) {
  const date = today();
  if (id === 'izin' || id === 'undangan') {
    const izin = id === 'izin';
    return openLampiran({
      title: izin ? 'Surat permohonan izin' : 'Surat undangan', editable: true,
      options: [
        { key: 'nomor', type: 'text', label: 'Nomor surat', placeholder: '001/PKM-3A2/I/2027' },
        { key: 'tgl', type: 'date', label: 'Tanggal surat', value: date },
        { key: 'kepada', type: 'text', label: 'Ditujukan kepada', value: 'Kepala Sekolah', max: 80 },
        { key: 'tempat', type: 'text', label: 'Tempat acara', placeholder: 'Aula' },
        { key: 'waktu', type: 'text', label: 'Waktu (kosong = dari rundown)', placeholder: '08.00 – 12.00 WIB' }
      ],
      build: async (o) => {
        const { info, k, waktu } = await dasar();
        const w = o.waktu || waktu;
        const lokasi = [o.tempat, k.mitra].filter(Boolean).join(', ');
        const isi = izin
          ? `<p>Sehubungan dengan pelaksanaan mata kuliah ${v(k.mata_kuliah)} pada ${v(k.program_studi)} ${v(k.perguruan_tinggi)}${k.kelas ? ', Kelas ' + esc(k.kelas) : ''}, kami bermaksud melaksanakan kegiatan Pengabdian kepada Masyarakat berjudul <strong>“${v(k.judul)}”</strong>.</p>
             <p>Sehubungan dengan hal tersebut, kami memohon izin untuk melaksanakan kegiatan di sekolah Bapak/Ibu dengan rincian sebagai berikut:</p>`
          : `<p>Kami mengundang Bapak/Ibu untuk menghadiri kegiatan Pengabdian kepada Masyarakat berjudul <strong>“${v(k.judul)}”</strong>, yang diselenggarakan oleh ${v(k.penyelenggara || ('mahasiswa Kelas ' + (k.kelas || '')))}, ${v(k.perguruan_tinggi)}, pada:</p>`;
        return `${kopSurat(k)}<hr class="surat-garis">
          <div class="surat">
          ${kv([['Nomor', v(o.nomor)], ['Lampiran', izin ? '1 (satu) berkas proposal' : '-'], ['Hal', `<strong>${izin ? 'Permohonan Izin Pelaksanaan Kegiatan' : 'Undangan Menghadiri Kegiatan'}</strong>`]])}
          <p class="tgl">${o.tgl ? esc(tanggalPanjang(o.tgl).replace(/^[^,]+, /, '')) : DOT}</p>
          <p>Yth. ${v(o.kepada)}<br>${v(k.mitra)}<br>${v(k.lokasi_mitra, '')}<br>di tempat</p>
          <p>Dengan hormat,</p>${isi}
          ${kv([['Hari, tanggal', hari(k.tanggal)], ['Waktu', v(w)], ['Tempat', v(lokasi)], ['Acara', v(k.judul)]])}
          <p>${izin ? 'Demikian permohonan ini kami sampaikan. Atas perhatian dan izin Bapak/Ibu, kami ucapkan terima kasih.' : 'Demikian undangan ini kami sampaikan. Atas kehadiran Bapak/Ibu, kami ucapkan terima kasih.'}</p>
          </div>${await blokTtd({ peran: 'sekretaris' })}${kakiLampiran(izin ? 'Surat permohonan izin' : 'Surat undangan')}`;
      }
    });
  }
  if (id === 'ba') {
    return openLampiran({
      title: 'Berita acara pelaksanaan', editable: true,
      options: [
        { key: 'peserta', type: 'text', label: 'Jumlah peserta hadir', max: 6 },
        { key: 'tempat', type: 'text', label: 'Tempat', placeholder: 'Aula' },
        { key: 'pihak', type: 'text', label: 'Nama pihak sekolah', placeholder: 'Nama Kepala Sekolah/guru pendamping' },
        { key: 'jab', type: 'text', label: 'Jabatan pihak sekolah', value: 'Kepala Sekolah', max: 60 }
      ],
      build: async (o) => {
        const { info, k, rd } = await dasar();
        const rows = formalTable([
          { h: 'No', cls: 'c', v: (r, n) => String(n) }, { h: 'Waktu', cls: 'nw', v: (r) => `${r.mulai_rencana || ''}–${r.selesai_rencana || ''}` },
          { h: 'Kegiatan', v: (r) => r.agenda || '' }, { h: 'Keterangan', v: (r) => (r.status === 'Selesai' ? 'Terlaksana' : r.status === 'Dibatalkan' ? 'Dibatalkan' : '') }
        ], rd, { empty: 'Rundown belum diisi.' });
        const ketua = { jabatan: 'Ketua Pelaksana', nama: (info.tim || {}).ketua || ((info.ttd || [])[0] || {}).nama || '' };
        return `${kopSurat(k)}<hr class="surat-garis"><div class="surat">
          <h2 class="ctr">BERITA ACARA PELAKSANAAN KEGIATAN</h2>
          <p>Pada hari ini, ${hari(k.tanggal)}, bertempat di ${v([o.tempat, k.mitra].filter(Boolean).join(', '))}, telah dilaksanakan kegiatan Pengabdian kepada Masyarakat berjudul <strong>“${v(k.judul)}”</strong> yang diselenggarakan oleh ${v(k.penyelenggara || ('Kelas ' + (k.kelas || '')))}, ${v(k.perguruan_tinggi)}.</p>
          <p>Kegiatan diikuti oleh ${v(o.peserta, '……')} peserta dan berjalan dengan susunan acara sebagai berikut:</p>${rows}
          <p>Demikian berita acara ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.</p></div>
          <div class="lamp-ttd"><div class="lamp-ttd-box"><div>${v(o.jab)}<br>${v(k.mitra, '')}</div><div class="lamp-ttd-space"></div><div class="lamp-ttd-name">${v(o.pihak)}</div></div>
          <div class="lamp-ttd-box"><div>${v(ketua && ketua.jabatan, 'Ketua Pelaksana')}</div><div class="lamp-ttd-space"></div><div class="lamp-ttd-name">${v(ketua && ketua.nama)}</div></div></div>${kakiLampiran('Berita acara')}`;
      }
    });
  }
  if (id === 'hadir-peserta') {
    return openLampiran({
      title: 'Daftar hadir peserta',
      options: [{ key: 'isi', label: 'Isi', choices: [['reg', 'Dari data registrasi'], ['kosong', 'Kosong 100 baris (isi tangan)']] }],
      build: async (o) => {
        const { k } = await dasar();
        let list = [];
        if (o.isi === 'reg') { try { list = (await api('participants.list')).filter((p) => p.status !== 'batal'); } catch { /* tanpa izin */ } }
        if (!list.length) list = Array.from({ length: 100 }, () => ({ nama: '', kelas: '' }));
        list = list.slice().sort((a, b) => String(a.nomor_peserta || '').localeCompare(String(b.nomor_peserta || '')));
        return `<header class="lamp-kop"><h1>DAFTAR HADIR PESERTA</h1><div class="lamp-kegiatan">${esc(k.judul || '')}</div><div class="lamp-sub">${esc(hari(k.tanggal))}${k.mitra ? ' · ' + esc(k.mitra) : ''}</div></header>
          ${formalTable([{ h: 'No', cls: 'c', v: (r, n) => String(n) }, { h: 'Nama', v: (r) => r.nama || '' }, { h: 'Kelas/Jurusan', v: (r) => [r.kelas, r.jurusan].filter(Boolean).join(' ') }, { h: 'Tanda tangan', cls: 'ttd', v: () => '' }], list)}${kakiLampiran(list.length + ' baris')}`;
      }
    });
  }
  if (id === 'hadir-panitia') {
    return openLampiran({
      title: 'Daftar hadir panitia',
      build: async () => {
        const { k } = await dasar();
        let st = { anggota: [] };
        try { st = await api('struktur.formal'); } catch { /* tanpa izin */ }
        const list = st.anggota || [];
        return `<header class="lamp-kop"><h1>DAFTAR HADIR PANITIA</h1><div class="lamp-kegiatan">${esc(k.judul || '')}</div><div class="lamp-sub">${esc(hari(k.tanggal))}</div></header>
          ${formalTable([{ h: 'No', cls: 'c', v: (r, n) => String(n) }, { h: 'Nama', v: (r) => r.nama }, { h: 'NIM', cls: 'nw', v: (r) => r.nim || '-' }, { h: 'Jabatan', v: (r) => r.jabatan || '-' }, { h: 'Tanda tangan', cls: 'ttd', v: () => '' }], list, { empty: 'Data panitia belum tersedia (butuh akses Struktur).' })}${kakiLampiran(list.length + ' panitia')}`;
      }
    });
  }
  if (id === 'kerangka') return kerangka();
  return null;
}

async function kerangka() {
  let rep = null;
  try { rep = await api('reports.preview', { jenis: 'akhir' }, { timeoutMs: 60000 }); } catch { /* tanpa izin laporan */ }
  return openLampiran({
    title: 'Kerangka laporan akhir', editable: true,
    build: async () => {
      const { k, info } = await dasar();
      const bagian = (rep ? rep.sections : []);
      const tabel = (s) => {
        if (!s.table) return '';
        const sudahNo = /^no$/i.test(s.table.headers[0]);
        const base = s.table.headers.map((h, i) => ({ h, cls: sudahNo && i === 0 ? 'c' : '', v: (r) => r[i] }));
        return formalTable(sudahNo ? base : [{ h: 'No', cls: 'c', v: (r, n) => String(n) }].concat(base), s.table.rows, { empty: 'Data belum tersedia.' });
      };
      const bab3 = bagian.length ? bagian.map((s, i) => `<h3>${String.fromCharCode(65 + (i % 26))}. ${esc(s.heading)}</h3>${s.paragraphs.map((p) => `<p>${esc(p)}</p>`).join('')}${tabel(s)}`).join('')
        : '<p class="lamp-empty">Data hasil belum dapat dimuat (butuh akses Laporan). Isi manual atau gunakan menu Laporan &amp; arsip.</p>';
      const T = (m = 'Narasi diketik tim.') => `<p class="isi-tim">[${esc(m)}]</p>`;
      return `<header class="lamp-kop"><div class="lamp-kop-top">DRAF</div><h1>LAPORAN AKHIR KEGIATAN</h1><div class="lamp-kegiatan">${esc(k.judul || '')}</div>
        <div class="lamp-sub">${esc([k.perguruan_tinggi, k.program_studi, k.kelas ? 'Kelas ' + k.kelas : ''].filter(Boolean).join(' · '))}</div></header>
        <h2>BAB I — PENDAHULUAN</h2>
        <h3>A. Latar belakang</h3>${T('Salin dan ringkas latar belakang dari proposal, perbarui dengan kondisi sebenarnya.')}
        <h3>B. Tujuan kegiatan</h3>${T('Salin tujuan dari proposal.')}
        <h3>C. Manfaat kegiatan</h3>${T()}
        <h2>BAB II — PELAKSANAAN KEGIATAN</h2>
        <h3>A. Waktu dan tempat</h3><p>Kegiatan dilaksanakan pada ${esc(hari(k.tanggal))}${k.mitra ? ' di ' + esc(k.mitra) : ''}${k.lokasi_mitra ? ', ' + esc(k.lokasi_mitra) : ''}.</p>
        <h3>B. Susunan panitia</h3><p>Susunan panitia terlampir (Lampiran: Struktur dan Susunan Panitia).</p>
        <h3>C. Susunan acara</h3><p>Rundown terlampir (Lampiran: Rundown Acara). Catat bila ada perubahan dari rencana.</p>${T('Uraikan jalannya kegiatan, kendala, dan penanganannya.')}
        <h2>BAB III — HASIL DAN PEMBAHASAN</h2>${bab3}${T('Bahas hasil: kenaikan nilai pre-test ke post-test, antusiasme, temuan evaluasi.')}
        <h2>BAB IV — PENUTUP</h2><h3>A. Kesimpulan</h3>${T()}<h3>B. Saran</h3>${T()}
        <h2>LAMPIRAN</h2><ol><li>Proposal kegiatan</li><li>Struktur dan susunan panitia</li><li>Rundown acara</li><li>Daftar hadir peserta dan panitia</li><li>Berita acara pelaksanaan</li><li>Dokumentasi foto</li><li>Rekap keuangan beserta nota</li><li>Hasil evaluasi</li></ol>
        ${kakiLampiran('Kerangka laporan akhir')}`;
    }
  });
}

/** Pembuat surat untuk menu Surat & perizinan: pilih jenis surat, lalu isi dan cetak di kertas A4. */
export function pilihSurat() {
  const surat = DOCS.filter((d) => ['izin', 'undangan', 'ba'].includes(d.id));
  const d = openDialog(`<h2>Buat surat</h2><p class="small muted">Isi surat disusun dari data kegiatan; hal yang belum diketahui diberi titik-titik. Setelah dicetak atau disimpan PDF, unggah berkasnya ke arsip di halaman ini.</p>
    <ul class="list">${surat.map((x) => `<li class="list-item"><div class="row"><span class="title">${esc(x.judul)}</span><button type="button" class="btn small" data-doc="${x.id}">Buat</button></div><div class="meta">${esc(x.ket)}</div></li>`).join('')}</ul>
    <div class="dialog-actions"><button class="btn secondary" data-close>Tutup</button></div>`);
  d.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-doc]');
    if (!b) return;
    b.disabled = true;
    try { d.close ? d.close() : d.remove(); await terbuka(b.dataset.doc); } catch (err) { toast(errorText(err), 'err'); }
  });
}

export async function cetak(main) {
  main.innerHTML = `<div class="page-head"><div><h1>Dokumen cetak</h1><p class="muted small">Surat, berita acara, daftar hadir, dan kerangka laporan, dibuat dari data sistem.</p></div></div>
    ${howto('cetak', 'Cara memakai Dokumen cetak', `<p class="small">Pilih dokumen, isi kolom di bagian atas kertas (nomor surat, tempat, dan sebagainya), lalu ketik langsung di kertas bila perlu. Hal yang belum diketahui sistem diberi titik-titik agar diisi manusia. Tekan <em>Cetak / Simpan PDF</em> untuk mencetak atau menyimpan berkas.</p>
      <p class="small mb-0">Pastikan Pengaturan sudah memuat judul, tanggal, mitra, dan penanda tangan agar kop dan tanda tangan terisi.</p>`)}
    <ul class="list">${DOCS.map((d) => `<li class="list-item"><div class="row"><span class="title">${esc(d.judul)}</span><button class="btn small" data-doc="${d.id}">Buka</button></div><div class="meta">${esc(d.ket)}</div></li>`).join('')}</ul>`;
  main.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-doc]');
    if (!b) return;
    b.disabled = true;
    try { await terbuka(b.dataset.doc); } catch (err) { toast(errorText(err), 'err'); }
    b.disabled = false;
  });
}
