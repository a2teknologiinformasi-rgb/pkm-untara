# Catatan Perubahan

## 1.1.0 — 17 Desember 2026

### Ditambahkan

- **Game kuis live (gaya Kahoot):** layar pembawa acara untuk proyektor (PIN 6 angka, QR bergabung, daftar pemain, soal + hitung mundur, jawaban otomatis tampil saat semua sudah menjawab/waktu habis, distribusi jawaban, peringkat sementara, podium juara). Pemain bergabung dari situs publik dengan PIN + nomor peserta (nama asli dari registrasi) atau nama panggilan.
- **Game mode mandiri (gaya Quizizz):** pemain mengerjakan sesuai kecepatan sendiri dengan waktu per soal, nilai & pembahasan langsung, papan peringkat bergerak di layar depan.
- **Skor:** 500–1.000 poin sesuai kecepatan + bonus beruntun; peringkat; hasil tersimpan ke sheet `GameSessions`, `GamePlayers`, `GameAnswers`; riwayat, hasil per soal, unduh CSV.
- **Roda undian** (doorprize/pilih kelompok) dari peserta hadir atau daftar sendiri.
- **Permainan latihan publik (gaya Wordwall):** Pasangkan, Susun kata, Benar/Salah kilat, selain Kuis; rekor tersimpan di HP.
- Menu **Game & undian** untuk divisi Materi/Acara, Operator Acara (Hari-H), dan Admin.
- Batas laju khusus per aksi (`rateMax`) agar polling game tidak terkena batas 30 permintaan publik.
- 9 uji game backend; 3 langkah uji browser baru (game live dengan host + 2 HP, roda undian, permainan latihan).

### Diperbaiki

- Tab **Bank soal** gagal dibuka (saringan "bank" berupa teks bebas tanpa daftar pilihan). Saringan kini mengambil pilihan dari data.

### Catatan teknis

- Selama permainan, status dan jawaban disimpan di CacheService (tanpa antre kunci) dan status sesi dicadangkan di Script Properties; data permanen ditulis ke Sheets saat game diakhiri. Pembaruan layar memakai polling 1–3 detik karena Apps Script tidak mendukung WebSocket.

## 1.0.0 — 17 Desember 2026

Semua modul Tahap 2–9 dalam satu rilis agar cukup satu kali deploy.

### Ditambahkan

- **Mesin CRUD generik** (`15_Crud.js`, `16_Entities.js`): satu definisi entitas mengatur validasi server, hak akses (K/D/S/A/L), dan formulir di aplikasi. 17 entitas.
- **Beranda**: kesiapan kegiatan (H-14/H-7/H-1, 8 komponen), ringkasan tugas, agenda, keuangan, perizinan, aktivitas.
- **Kepanitiaan**: tugas (PIC, divisi, prioritas, tenggat, H-minus, komentar, lampiran, riwayat), agenda/rapat + absensi + rekap, notulen `TL:` → tugas tindak lanjut, struktur & bagan organisasi, kontak mitra (sheet baru `Contacts`).
- **Administrasi**: surat & perizinan, penomoran otomatis `001/IZN/PKM-3A2/UTR/I/2027`, riwayat revisi, publikasi berkas setelah disetujui.
- **Keuangan**: anggaran vs realisasi, pemasukan, iuran bertahap (isi massal), pembayaran iuran, pengeluaran berjenjang dengan bukti, saldo resmi & komitmen, saldo per akun kas, arus mingguan, rekonsiliasi, riwayat.
- **Operasional**: rundown (durasi, bentrok, waktu aktual, tampilan MC layar penuh), perlengkapan, item konsumsi & stok.
- **Hari-H**: registrasi tanpa pendaftaran awal, nomor per meja dari server, deteksi nama mirip/ganda, **antrean offline** dengan pengiriman ulang aman, rekap per kelas/jurusan/meja/15 menit, koreksi & pembatalan beralasan; distribusi konsumsi (cari/per kelas/panitia, anti-dobel, batal 10 detik); **peran Hari-H berbatas waktu** (menu Pengguna → Tugas Hari-H).
- **Edukasi**: materi + video YouTube (youtube-nocookie), bank soal, kuis latihan publik, dokumentasi dengan izin publikasi & persetujuan Editor Publikasi, evaluasi peserta (publik/kertas/kios) dan panitia, editor pertanyaan, hasil per aspek, salin prompt analisis AI.
- **Hasil**: sertifikat PDF massal di browser (pdf-lib) dengan QR verifikasi, logo & tanda tangan, per kelas/gabungan, pencabutan; laporan 8 jenis → PDF/DOCX/XLSX dengan versi & alur persetujuan; arsip berkas.
- **Situs publik** baru (10 halaman), termasuk verifikasi sertifikat dari QR.
- **PWA**: service worker (offline), banner versi baru, pasang ke Layar Utama, badge ikon, notifikasi perangkat, lonceng notifikasi dengan eskalasi.
- **Pekerjaan terjadwal**: backup harian 01.00 WIB (14 salinan), ringkasan WhatsApp 07.00 WIB (opsional); tombol Backup/Ringkasan sekarang di Pengaturan.
- Uji Sistem ke-10: kesiapan PWA/offline.
- Uji otomatis: 26 uji modul baru; uji browser ditulis ulang (22 uji, termasuk offline dengan service worker).
- `PANDUAN_DEPLOY.md` menggantikan `PANDUAN_SETUP.md`.

### Penyesuaian terhadap Dokumen Induk (dengan alasan)

- **Nomor peserta per meja diberikan server** (A-001, B-001) saat data diterima, bukan di HP, agar tidak pernah ganda antar-petugas. Saat offline, peserta tetap tercatat dengan waktu registrasi asli; nomornya muncul setelah terkirim.
- **Sheet `Contacts`** ditambahkan untuk kontak sekolah/vendor/narasumber (sebelumnya tidak ada tempatnya).
- **Notifikasi saat aplikasi tertutup** memakai ringkasan WhatsApp harian, karena Web Push membutuhkan server push yang tidak tersedia di Apps Script.
- **Kode verifikasi sertifikat** diturunkan dari HMAC (pepper, nomor) sehingga tidak perlu kolom rahasia terpisah dan tidak bisa ditebak.

### Diperbaiki

- Halaman memuat ulang sendiri saat service worker pertama aktif; cache gagal total bila satu berkas gagal; notifikasi menumpuk; laci menu sulit ditutup; baris tugas ganda; tenggat H-minus bergeser zona waktu; pemilik pembayaran iuran tidak terdeteksi; laporan publik memakai berkas privat.

## 0.1.0-poc — 17 Desember 2026

Tahap 0 dan fondasi Tahap 1 (proof of concept).

### Ditambahkan

- Backend Apps Script modular (15 modul) dengan satu pintu API `doPost`.
- Skema 36 sheet sesuai Dokumen Induk bagian 12 + sheet uji `_PocLog`; `setup()` idempoten.
- Login nomor telepon, sesi berbasis token (hash), logout, keluar dari semua perangkat.
- Hash kata sandi PBKDF2-HMAC-SHA256 + salt per akun + pepper di Script Properties.
- Wajib ganti kata sandi awal (berlaku 72 jam); lupa kata sandi via OTP WhatsApp; pemulihan manual Admin; `resetSandiAdmin()` darurat.
- 10 peran bawaan dengan izin per modul yang tersimpan sebagai data; peran Hari-H berbatas waktu.
- Manajemen akun panitia: buat, ubah, reset sandi, nonaktif/aktif, perlindungan Admin terakhir.
- Pengaturan identitas dan kegiatan (judul, tema, tanggal, mitra, dll.) lewat dashboard.
- Audit log; batas laju aksi publik; idempotensi `requestId`.
- Integrasi MPWA yang terkonfigurasi lewat Script Properties (status BELUM TERHUBUNG).
- Folder Google Drive otomatis dan unggah berkas dengan batas jenis/ukuran.
- Frontend mobile-first tanpa framework: situs publik, halaman masuk, lupa sandi 3 langkah, wajib ganti sandi, beranda, pengguna, pengaturan, audit log, akun saya, **Uji Sistem** (9 uji).
- Uji otomatis: simulasi layanan Google (37 uji backend), uji browser Chrome ukuran iPhone/laptop (13 uji).
- Workflow GitHub Actions untuk uji + deploy GitHub Pages.

### Penyesuaian terhadap Dokumen Induk (dengan alasan)

- **Penyimpanan waktu:** ISO 8601 UTC (`…Z`), bukan teks berzona Asia/Jakarta. Alasan: tidak ambigu, mudah diurutkan, bawaan JavaScript. Semua tampilan tetap WIB.
- **Aktivasi akun:** sesuai keputusan final terbaru, Admin membuat kata sandi awal dan pengguna wajib menggantinya; OTP hanya untuk lupa sandi.
- **Akun Admin pertama:** dibuat oleh `setup()` dari Script Properties `ADMIN_PHONE`/`ADMIN_NAME`, karena tidak ada pendaftaran publik.
- **Nama tabel pada prompt pembangunan** (Permissions, Activities, Committees, Meetings, Evaluations) dipetakan ke skema final Dokumen Induk; lihat tabel pemetaan di `DATABASE_SCHEMA.md`.
- **Mode offline:** belum dibangun di tahap ini dan tidak diklaim (dibangun di 1.0.0).
