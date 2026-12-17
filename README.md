# Sistem Manajemen PKM 3A2

Sistem informasi kegiatan Pengabdian kepada Masyarakat kelas 3A2 Teknologi Informasi, Universitas Tangerang Raya.
Mitra: SMKS Gyokai Kompeten Indonesia, Jeungjing, Cisoka, Kabupaten Tangerang.

**Status:** v1.1.0 — semua modul dibangun dan lulus uji lokal; menunggu deploy dan Uji Sistem di Google sungguhan. Lihat [`PROJECT_STATUS.md`](PROJECT_STATUS.md).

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
- **Keamanan:** PBKDF2 + salt + pepper, sesi token ter-hash, izin per modul di server, audit log, backup harian.

## Teknologi

- Frontend: HTML, CSS, JavaScript tanpa framework, di GitHub Pages
- Backend: Google Apps Script (Web App sebagai API)
- Database: Google Sheets · Berkas: Google Drive · WhatsApp: MPWA

## Mulai

- **Deploy dari awal sampai uji: [`PANDUAN_DEPLOY.md`](PANDUAN_DEPLOY.md)**
- Arsitektur: [`TECHNICAL_ARCHITECTURE.md`](TECHNICAL_ARCHITECTURE.md)
- Database: [`DATABASE_SCHEMA.md`](DATABASE_SCHEMA.md)
- Rencana: [`DEVELOPMENT_ROADMAP.md`](DEVELOPMENT_ROADMAP.md) · Perubahan: [`CHANGELOG.md`](CHANGELOG.md)

## Perintah pengembang (Node.js 18+)

```bash
npm test             # uji backend + modul + game dengan simulasi layanan Google
npm run test:e2e     # uji browser ujung-ke-ujung (butuh Chrome/Playwright)
npm run build        # dist/Code.gs + DATABASE_SCHEMA.md
npm run dev          # server lokal http://localhost:8787 dengan backend simulasi
```

Ubah kode backend di `backend/src/`, lalu `npm run build` sebelum menyalin `dist/Code.gs` ke Apps Script.

## Keamanan

Repository ini tidak berisi rahasia. API key MPWA, pepper, dan konfigurasi sensitif hanya disimpan di Script Properties Apps Script.
