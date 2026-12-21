/*!
 * PKM-UNTARA Management System
 * Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * No permission is granted to reproduce, redistribute, commercially exploit, or claim authorship of this project
 * without prior written permission from the copyright holder, except as otherwise permitted by applicable law.
 */

/**
 * brand.js — SATU-SATUNYA tempat identitas sistem, pengembang, versi, dan riwayat rilis di frontend.
 * Ubah di sini bila perlu; footer, halaman "Tentang sistem", dan halaman masuk ikut berubah.
 * Sengaja TIDAK disimpan di menu Pengaturan agar atribusi pengembang tidak bisa dihapus dari dalam aplikasi.
 */
import { esc } from './ui.js';

export const BRAND = {
  system: 'PKM-UNTARA',
  systemLong: 'Sistem Manajemen Pengabdian Kepada Masyarakat',
  project: 'PKM-UNTARA Management System',
  institution: 'Universitas Tangerang Raya',
  version: '1.4.4',
  developedSince: 2026,
  developer: {
    name: 'Fatur Rizky Fahriansyah',
    role: 'System Designer, Developer & Project Creator',
    roleShort: 'System Designer & Developer'
  }
};

/** Tahun berjalan (zona WIB), dipakai untuk pemberitahuan hak cipta. */
export function copyrightYear() {
  return Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Jakarta', year: 'numeric' }).format(new Date()));
}

/** Baris hak cipta footer (format final): "Copyright © <tahun berjalan>. All Rights Reserved." */
export const copyrightText = () => `Copyright © ${copyrightYear()}. All Rights Reserved.`;
/** Pemberitahuan lengkap dengan nama pemegang hak cipta (halaman Tentang sistem). */
export const ownerCopyright = () => `© ${copyrightYear()} ${BRAND.developer.name}. All Rights Reserved.`;

/**
 * Footer minimalis yang sama di situs publik, halaman masuk, dan dashboard. Tiga baris, rata tengah:
 *   Developed & Designed by <nama>  /  Copyright © <tahun>. All Rights Reserved.  /  v<versi>
 * variant hanya mengatur warna: 'pub' & 'auth' (latar navy), 'app' (latar terang).
 */
export function creditFooter(variant = 'app', aboutHref = '#/tentang') {
  return `<div class="credit credit-${variant}">
    <div class="credit-dev">Developed &amp; Designed by <a href="${esc(aboutHref)}" class="dev-name">${esc(BRAND.developer.name)}</a></div>
    <div class="credit-copy" data-copyright>${esc(copyrightText())}</div>
    <div class="credit-ver-row"><span class="credit-ver">v${esc(BRAND.version)}</span></div>
  </div>`;
}

/** Isi ulang teks hak cipta di elemen statis (mis. footer situs publik yang ditulis di HTML). */
export function fillCopyright(scope = document) {
  scope.querySelectorAll('[data-copyright]').forEach((el) => { el.textContent = copyrightText(); });
}

export const TECH = [
  ['Antarmuka', 'HTML, CSS, dan JavaScript (ES modules) tanpa framework; Progressive Web App (dapat dipasang di HP, service worker, antrean offline).'],
  ['Hosting antarmuka', 'GitHub Pages (berkas statis).'],
  ['Server/API', 'Google Apps Script Web App (JSON API, kunci tulis LockService, batas permintaan).'],
  ['Basis data & berkas', 'Google Sheets (41 sheet), Google Drive, Google Docs/Sheets untuk ekspor laporan.'],
  ['Keamanan akun', 'Kata sandi PBKDF2-HMAC-SHA256 dengan salt dan pepper, sesi bertoken, Content Security Policy ketat.'],
  ['WhatsApp', 'Gateway MPWA untuk OTP dan ringkasan harian (perlu konfigurasi).'],
  ['Pustaka pihak ketiga', 'pdf-lib (MIT) untuk PDF sertifikat; QRCode for JavaScript oleh Kazuhiko Arase (MIT). Lisensi masing-masing tetap berlaku.']
];

export const RELEASES = [
  ['1.4.4', 'Desember 2026', 'Menu Bahan kegiatan (cara menjalankan tiap sesi, kartu siap cetak dan tampil di layar), unduhan PPT di Mode proyektor, dan perbandingan nilai pre-test dan post-test per peserta.'],
  ['1.4.3', 'Desember 2026', 'Reset data uji (nomor peserta dan sertifikat kembali ke 1), RAB per barang di Keuangan, jenis game Pre-test/Post-test dengan nomor peserta, isi 12 soal dari proposal, dan tombol kosongkan daftar registrasi di perangkat.'],
  ['1.4.2', 'Desember 2026', 'Tanda tangan lampiran hanya tim pelaksana per divisi; susunan panitia berurut hierarki tanpa bagan tumpang tindih; panduan penggunaan ringkas; pembuat surat di menu Surat & perizinan; empat PPT materi baru (71 slide); layar proyektor tidak lagi kosong saat slide dimuat; menu Proposal yang responsif.'],
  ['1.4.1', 'Desember 2026', 'Siaga hari-H: pemeriksaan kesiapan otomatis dan checklist per divisi; Dokumen cetak (surat izin, undangan, berita acara, daftar hadir, kerangka laporan akhir); panduan per peran; game cukup dengan nama; Editor Publikasi dapat menerbitkan materi.'],
  ['1.4.0', 'Desember 2026', 'Kecepatan dan hari-H: cache tabel di server, login lebih ringan, data tampil dari perangkat lalu diperbarui di latar, dialog lebih kecil; lampiran formal (rundown, struktur, tugas, agenda, perlengkapan, laporan) yang bisa dicetak; mode proyektor untuk slide dan video materi; game lebih responsif dengan papan peringkat animasi dan pilihan semua bank soal; panduan Keuangan, Tugas, dan Perlengkapan; isi otomatis tugas dan agenda.'],
  ['1.3.2', 'Desember 2026', 'Sertifikat: dua logo (universitas dan PKM-UNTARA), identitas pelaksana Kelas 3A2 Teknologi Informasi tampil jelas, penanda tangan Ketua Pelaksana dan Kaprodi Teknologi Informasi yang mudah diganti, serta ornamen dan watermark baru.'],
  ['1.3.1', 'Desember 2026', 'Tampilan dirapikan: header ringkas dengan tombol Masuk, navigasi lebih kecil, hero lebih pendek, footer tiga baris, halaman masuk dan navigasi bawah lebih kompak; halaman tampil lebih cepat (kerangka langsung muncul, konten tersimpan di perangkat diperbarui di latar).'],
  ['1.3.0', 'Desember 2026', 'Role sistem dipisah dari jabatan kepanitiaan: Admin (pengelola sistem) dan Ketua (pemimpin kegiatan) menjadi dua role dengan izin masing-masing; satu orang boleh memegang beberapa role; halaman masuk dirapikan dengan logo di tengah.'],
  ['1.2.0', 'Desember 2026', 'Identitas baru PKM-UNTARA dan logo resmi; design system navy-orange; dashboard, sidebar, dan situs publik baru; animasi ringan; kartu "Tugas saya"; batas permintaan global; peringatan kunci soal game; atribusi pengembang dan halaman Tentang sistem.'],
  ['1.1.0', 'Desember 2026', 'Game kuis live (gaya Kahoot) dan mandiri (gaya Quizizz) dengan papan peringkat, permainan latihan, roda undian.'],
  ['1.0.0', 'Desember 2026', 'Seluruh modul: kepanitiaan, keuangan, perizinan, Hari-H, konsumsi, sertifikat ber-QR, evaluasi, laporan, PWA, notifikasi.'],
  ['0.1.0', 'Desember 2026', 'Fondasi backend, uji sistem, dan proof of concept.']
];

/** Isi halaman "Tentang sistem" (dipakai di dashboard dan situs publik). */
export function aboutHtml({ serverVersion = '', titleTag = 'h1' } = {}) {
  const d = BRAND.developer;
  const T = titleTag;
  return `<div class="about">
    <section class="about-hero">
      <img src="${new URL('../img/logo-pkm-untara.png', import.meta.url).href}" alt="Logo PKM-UNTARA" width="120" height="120">
      <div><p class="eyebrow">Tentang sistem</p><${T}>${esc(BRAND.system)}</${T}>
        <p class="hero-sub">${esc(BRAND.systemLong)} — ${esc(BRAND.institution)}</p>
        <span class="chip-h">Versi ${esc(BRAND.version)}${serverVersion && serverVersion !== BRAND.version ? ` · server ${esc(serverVersion)}` : ''}</span></div>
    </section>
    <div class="about-cols">
      <section class="card"><h2>Deskripsi</h2>
        <p>${esc(BRAND.system)} adalah sistem manajemen kegiatan Pengabdian Kepada Masyarakat: kepanitiaan, tugas, agenda, keuangan, perizinan, registrasi Hari-H, konsumsi, materi edukasi, game kuis, evaluasi, sertifikat elektronik ber-QR, dan laporan, dalam satu aplikasi web yang bisa dipasang di HP.</p>
        <h3>Tujuan pengembangan</h3>
        <ul class="about-list"><li>Memudahkan panitia merencanakan dan memantau kesiapan kegiatan dari satu tempat.</li>
          <li>Membuat pencatatan keuangan, kehadiran, dan dokumen tertib serta dapat ditelusuri.</li>
          <li>Memberi peserta dan masyarakat akses ke materi, kuis, dokumentasi, dan verifikasi sertifikat.</li>
          <li>Menyusun laporan dari data yang benar-benar tercatat, bukan angka karangan.</li></ul></section>
      <section class="card dev-card"><h2>Informasi pengembang</h2>
        <dl class="kv"><dt>Developer</dt><dd><strong>${esc(d.name)}</strong></dd><dt>Role</dt><dd>${esc(d.roleShort)}</dd>
          <dt>Peran proyek</dt><dd>${esc(d.role)}</dd><dt>Project</dt><dd>${esc(BRAND.project)}</dd><dt>Tahun pengembangan</dt><dd>${BRAND.developedSince}</dd></dl>
        <p class="small muted mt-16 mb-0">${esc(ownerCopyright())}</p>
        <p class="small muted mb-0">Kode sumber bersifat proprietary (all rights reserved). Dilarang memperbanyak, menyebarluaskan, memanfaatkan secara komersial, atau mengaku sebagai pembuat tanpa izin tertulis pemegang hak cipta, kecuali sebagaimana diizinkan oleh hukum yang berlaku.</p></section>
    </div>
    <section class="card"><h2>Teknologi yang digunakan</h2><dl class="kv tech">${TECH.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></section>
    <section class="card"><h2>Riwayat pembaruan</h2><ol class="release-list">${RELEASES.map(([v, t, s]) => `<li><div class="rel-head"><span class="badge info">v${esc(v)}</span><span class="muted small">${esc(t)}</span></div><p class="mb-0">${esc(s)}</p></li>`).join('')}</ol></section>
  </div>`;
}
