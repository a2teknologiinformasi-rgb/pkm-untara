# PKM-UNTARA

**PKM-UNTARA — Sistem Manajemen Pengabdian Kepada Masyarakat, Universitas Tangerang Raya**

Developed & Designed by **Fatur Rizky Fahriansyah**, System Designer, Developer & Project Creator.
Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved. Lihat [`LICENSE`](LICENSE) (proprietary, bukan open-source) dan [`KEPEMILIKAN_DAN_HAK_CIPTA.md`](KEPEMILIKAN_DAN_HAK_CIPTA.md).

Pelaksana kegiatan: Mahasiswa Kelas 3A2 Program Studi Teknologi Informasi, Universitas Tangerang Raya.
Mitra: SMKS Gyokai Kompeten Indonesia, Jeungjing, Cisoka, Kabupaten Tangerang.

**Status:** frontend v1.4.0, backend v1.4.0. Terpasang di https://pkm-untara.web.id. Semua modul sudah dibangun, identitas dan tampilan baru sudah diterapkan, dan semua uji lokal lulus. Langkah berikutnya: deploy dan Uji Sistem di Google sungguhan. Lihat [`PROJECT_STATUS.md`](PROJECT_STATUS.md) dan [`AUDIT_DAN_REKOMENDASI.md`](AUDIT_DAN_REKOMENDASI.md).

## Fitur

- **Kepanitiaan:** struktur & 9 divisi, tugas (PIC, tenggat, H-minus, komentar, lampiran, eskalasi), agenda/rapat, absensi panitia, notulen → tugas tindak lanjut.
- **Administrasi:** surat & perizinan dengan penomoran otomatis dan riwayat revisi, kontak mitra.
- **Keuangan:** iuran bertahap, pemasukan, anggaran vs realisasi, pengeluaran berjenjang (ajukan → verifikasi → setuju → bayar dengan bukti), saldo resmi, rekonsiliasi.
- **Operasional:** rundown (rencana vs aktual, bentrok, tampilan MC), perlengkapan, konsumsi & stok.
- **Hari-H:** registrasi cepat tanpa pendaftaran awal (nama, kelas, jurusan → HADIR + nomor per meja), **antrean offline**, deteksi nama ganda, rekap real-time, distribusi konsumsi anti-dobel, peran Hari-H berbatas waktu.
- **Edukasi:** materi + video YouTube, bank soal, dokumentasi dengan izin publikasi, evaluasi peserta (publik/kertas/kios) dan panitia.
- **Game:** kuis live gaya Kahoot (layar proyektor + HP peserta, PIN, papan peringkat, podium), mode mandiri gaya Quizizz, permainan latihan gaya Wordwall (Pasangkan, Susun kata, Benar/Salah kilat), roda undian doorprize.
- **Hasil:** sertifikat PDF massal dengan nomor unik + QR verifikasi publik, laporan PDF/DOCX/Excel dari database dengan alur persetujuan, arsip.
- **Aplikasi PWA:** pasang ke Layar Utama iPhone, bisa dibuka offline, lonceng notifikasi + badge ikon + notifikasi perangkat, ringkasan harian WhatsApp (MPWA).
- **Keamanan:** PBKDF2 + salt + pepper, sesi token ter-hash, izin per modul di server, batas laju per perangkat dan global, audit log, backup harian.
- **Tampilan (v1.2):** design system navy–royal blue–oranye dari logo, dashboard dengan skor kesiapan, Tugas saya, dan Mode Hari-H; sidebar yang bisa diciutkan; animasi ringan yang menghormati `prefers-reduced-motion`; halaman **Tentang sistem**.

## Teknologi

- Frontend: HTML, CSS, JavaScript tanpa framework, di GitHub Pages
- Backend: Google Apps Script (Web App sebagai API)
- Database: Google Sheets · Berkas: Google Drive · WhatsApp: MPWA

## Mulai

- **Memperbarui situs yang sudah terpasang: [`PANDUAN_DEPLOY_TERBARU.md`](PANDUAN_DEPLOY_TERBARU.md)**
- Instalasi dari nol (proyek baru): [`PANDUAN_DEPLOY.md`](PANDUAN_DEPLOY.md)
- Arsitektur: [`TECHNICAL_ARCHITECTURE.md`](TECHNICAL_ARCHITECTURE.md)
- Database: [`DATABASE_SCHEMA.md`](DATABASE_SCHEMA.md)
- Rencana: [`DEVELOPMENT_ROADMAP.md`](DEVELOPMENT_ROADMAP.md) · Perubahan: [`CHANGELOG.md`](CHANGELOG.md)

## Perintah pengembang (Node.js 18+)

```bash
npm test             # uji backend + modul + game + v1.2 + v1.3 (role & jabatan) dengan simulasi layanan Google
npm run test:e2e     # uji browser ujung-ke-ujung (butuh Chrome/Playwright)
npm run test:visual  # 4 ukuran layar, tanpa geser horizontal, atribusi, gerak dikurangi
npm run build        # dist/Code.gs + DATABASE_SCHEMA.md
npm run dev          # server lokal http://localhost:8787 dengan backend simulasi
```

Ubah kode backend di `backend/src/`, lalu `npm run build` sebelum menyalin `dist/Code.gs` ke Apps Script.

## Keamanan

Repository ini tidak berisi rahasia. API key MPWA, pepper, dan konfigurasi sensitif hanya disimpan di Script Properties Apps Script.

## Pengembang & hak cipta

| | |
|---|---|
| Developer | Fatur Rizky Fahriansyah |
| Role | System Designer & Developer (System Designer, Developer & Project Creator) |
| Project | PKM-UNTARA Management System |
| Tahun | 2026 |

Atribusi di aplikasi (footer dan halaman Tentang sistem) diatur dari satu berkas: `frontend/assets/js/brand.js`. Pustaka pihak ketiga tetap memakai lisensinya masing-masing; lihat `frontend/assets/vendor/THIRD_PARTY_LICENSES.md`.
