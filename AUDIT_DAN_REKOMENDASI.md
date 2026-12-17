# Audit dan Rekomendasi PKM-UNTARA v1.2.0

PKM-UNTARA Management System. Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.

Tanggal audit: 18 Desember 2026. Sumber: kode v1.1.0 (bukan dokumen status), dijalankan dan diuji ulang di lingkungan lokal.

**Batas audit.** Semua pengujian memakai simulasi layanan Google (Apps Script, Sheets, Drive, Docs) dan Chrome. Belum ada yang dijalankan di akun Google sungguhan atau Safari iPhone asli. Screenshot tampilan lama tidak ikut terlampir, sehingga kondisi tampilan dinilai dari tangkapan layar uji otomatis v1.1.0.

---

## 1. Hasil uji sebelum dan sesudah

| Pengujian | v1.1.0 (sebelum) | v1.2.0 (sesudah) |
|---|---|---|
| Uji backend (`backend.test.js`) | 37/37 | 37/37 |
| Uji modul (`modules.test.js`) | 26/26 | 26/26 (3 harapan format nomor diganti ke PKM-UNTARA) |
| Uji game (`game.test.js`) | 9/9 | 9/9 |
| Uji v1.2 (`v12.test.js`, baru) | — | 6/6 |
| Uji browser (`npm run test:e2e`) | 25/25 (49 detik) | 25/25 (±76 detik)¹ |
| Pemeriksaan tampilan (`npm run test:visual`, baru) | — | 9/9 |
| Geser horizontal | hanya diuji di 390 px | 0 di 320, 390, 768, dan 1366 px; 24 halaman dashboard + 12 halaman publik |
| Error JavaScript / pelanggaran CSP | 0 | 0 |

¹ Lebih lama terutama karena animasi masuk halaman (±0,3 detik) dan langkah uji tambahan. Tidak ada library baru. CSS bertambah dari 31 KB menjadi 72 KB (sebelum kompresi gzip GitHub Pages), dan gambar logo/ikon bertambah ±150 KB. Semuanya disimpan di cache service worker setelah kunjungan pertama, sehingga hanya kunjungan pertama yang sedikit lebih berat.

Ada satu penyesuaian pada uji lama. Fungsi pembantu `go()` di `e2e.test.js` menunggu `.page-head`. Beranda sekarang memakai `.dash-hero` sebagai pengganti `.page-head`, jadi selektor itu ditambahkan ke daftar tunggu. Logika uji lainnya tidak diubah.

---

## 2. Status fitur berdasarkan kode nyata

**Kategori 1 — berfungsi dan teruji lewat simulasi.** Semua fitur di bawah lulus uji otomatis, tetapi belum diuji di Google sungguhan.

- Login dan ganti sandi awal.
- Hak akses per modul, diperiksa di server.
- CRUD semua entitas.
- Keuangan berjenjang. Saldo hanya turun setelah dibayar.
- Registrasi Hari-H, termasuk antrean offline di Chrome.
- Konsumsi anti-dobel.
- Sertifikat PDF + QR, dan verifikasi publik.
- Evaluasi.
- Laporan PDF (pratinjau dan unduhan simulasi).
- Game live dan mandiri.
- Permainan latihan dan roda undian.
- Tema, animasi, dan atribusi.

**Kategori 2 — baru diuji secara simulasi.** Ini berlaku untuk seluruh backend. `tests/gas-mock.js` meniru SpreadsheetApp, DriveApp, CacheService, LockService, dan UrlFetchApp. Perilaku kuota, latensi, dan batas eksekusi Google yang sebenarnya belum teruji.

**Kategori 3 — belum terhubung ke layanan Google sungguhan.**
- Penyimpanan Sheets, unggah berkas ke Drive, dan ekspor Docs (DOCX/XLSX).
- Trigger harian: backup dan ringkasan WhatsApp.

**Kategori 4 — masih butuh konfigurasi.**
- MPWA (status: BELUM TERHUBUNG). Isi `MPWA_BASE_URL`, `MPWA_SEND_PATH`, dan kunci lain di Script Properties.
- `API_URL` di `config.js`.
- Isian `url_situs` untuk QR sertifikat.
- Judul, tema, tanggal, dan tujuan kegiatan (masih "Belum ditetapkan").

**Kategori 5 — berpotensi bermasalah (sudah ditangani di v1.2).** Lihat bagian 3.

**Kategori 6 — perlu ditingkatkan.**
- Polling game: belum terbukti untuk 100–200 HP.
- Ringkasan dashboard membaca ±12 sheet per panggilan. Sekarang masih aman, tetapi bisa lambat bila data besar.

**Kategori 7 — sebenarnya belum diperlukan.**
- Ringkasan WhatsApp harian untuk kegiatan satu hari. Fitur ini sudah mati secara bawaan; biarkan begitu.
- Mode kios evaluasi, bila evaluasi lewat QR sudah cukup.

**Kategori 8 — berpotensi memperlambat.**
- `dashboard.summary` dan `PublicSite.content` (cache 60 detik).
- `quiz.practice` tanpa cache.
- Polling game setiap 1,2–2,5 detik per HP. Ini beban terbesar di Hari-H.

**Kategori 9 — berpotensi menimbulkan masalah keamanan.** Lihat bagian 3: batas laju, kunci soal, dan token di localStorage.

**Kategori 10 — bisa disederhanakan.**
- Ikon dipakai ulang untuk banyak menu. Sudah diperbaiki.
- Kerangka dashboard dibangun ulang setiap pindah halaman. Sudah diperbaiki.
- Gaya terpencar tanpa token desain. Sudah diperbaiki.

---

## 3. Temuan nyata di kode v1.1.0

| # | Temuan | Dampak | Status v1.2.0 |
|---|---|---|---|
| A1 | **Batas laju publik memakai ID perangkat yang dikirim klien.** Penyerang cukup mengganti ID untuk melewati batas 30 permintaan per 10 menit (login, OTP, verifikasi sertifikat, evaluasi, gabung game). | Spam evaluasi, tebak-tebakan sertifikat, OTP WhatsApp berulang | **Diperbaiki.** Ditambah batas **global** per aksi (`rateGlobal`): OTP 40, login 300, cek sertifikat 400, evaluasi 800, gabung game 900 per 10 menit. Polling game sengaja dikecualikan. Teruji di `v12.test.js`. |
| A2 | **Kunci soal bisa terlihat sebelum game.** Game memakai semua soal di bank, sedangkan halaman Kuis & permainan publik mengirim soal berjenis *Latihan* lengkap dengan kuncinya. | Peserta bisa mengintip jawaban game berhadiah | **Diperbaiki.** Saat membuat game muncul peringatan, dan formulir menampilkan petunjuk per bank. Saran: pakai jenis Pre-test/Post-test untuk game berhadiah. |
| A3 | Kerangka dashboard (sidebar, topbar) **dibangun ulang setiap pindah halaman**, dan `<main>` dipakai ulang. | Kedip, transisi tidak halus; pendengar event halaman lama bisa terbawa | **Diperbaiki.** Kerangka dibuat sekali; `<main>` diganti elemen baru setiap rute. |
| A4 | Ikon menu dipakai ulang secara keliru, misalnya Keuangan memakai ikon roda gigi dan Tugas memakai ikon tabung lab. | Navigasi membingungkan | **Diperbaiki** dengan 30+ ikon konsisten. |
| A5 | Kartu "Tanggal belum ditetapkan" di beranda HP memenuhi layar; label "Registrasi peserta" di navigasi bawah terpotong dua baris. | Tampilan kaku | **Diperbaiki.** H-minus dipindah ke chip di header, dan label pendek dipakai di navigasi bawah. |
| A6 | Nama sistem **tersimpan di sheet Settings**. Mengganti kode saja tidak mengubah nama di database yang sudah di-setup. | Nama lama tetap muncul | **Diperbaiki** dengan migrasi aman (`Settings.migrate()`, dijalankan lewat `setup`). Migrasi hanya mengganti nilai yang masih sama persis dengan bawaan lama. Format nomor tidak diganti bila sudah ada surat bernomor atau sertifikat terbit. |
| A7 | Pemangkasan backup mencari nama "Backup PKM 3A2". | Setelah ganti nama, backup lama tidak terpangkas | **Diperbaiki.** Kedua awalan dikenali. |
| A8 | Token sesi disimpan di `localStorage`. | Bila terjadi XSS, token bisa dicuri | **Tetap.** Risiko ditekan oleh CSP `script-src 'self'` tanpa inline script dan oleh `esc()` di semua data. Pindah ke cookie HttpOnly tidak mungkin di Apps Script. |
| A9 | Antrean offline menyimpan nama peserta di `localStorage` HP petugas. | Data pribadi tertinggal di HP bersama | **Tetap.** Antrean dihapus setelah terkirim. Di SOP: jangan logout sebelum antrean kosong, lalu hapus data situs setelah acara. |
| A10 | Login terkunci 15 menit setelah 5 kali salah, per akun. | Orang lain bisa sengaja mengunci akun Ketua | **Tetap** (kompromi umum). Admin bisa membuka kunci lewat reset. |
| A11 | Bila `API_URL` kosong, aplikasi meminta URL server di layar pertama. | Petugas bisa salah tempel URL | **Tetap.** Wajib isi `API_URL` saat deploy (Panduan bagian 5). |

---

## 4. Rekomendasi pengembangan

Keterangan: P = prioritas (Tinggi/Sedang/Rendah), K = kesulitan (Mudah/Sedang/Sulit).

### 4.1 Wajib diperbaiki

| Fitur | Fungsi & manfaat | Cara kerja | P | K | Risiko | Kapan |
|---|---|---|---|---|---|---|
| Batas laju global (A1) | Menahan spam meski ID perangkat diganti | Penghitung per aksi di CacheService | Tinggi | Mudah | Batas terlalu ketat di Hari-H | **Sudah (v1.2)** |
| Peringatan kunci soal (A2) | Game berhadiah tetap adil | Cek jenis soal saat membuat game | Tinggi | Mudah | — | **Sudah (v1.2)** |
| Migrasi nama PKM-UNTARA (A6) | Nama baru tampil di semua tempat | `Settings.migrate()` di `setup` | Tinggi | Mudah | — | **Sudah (v1.2)** |
| **Uji beban game dengan HP sungguhan** | Memastikan 100–200 HP sanggup | Gladi H-3: 30–50 HP; ukur jeda dan error | Tinggi | Sedang | Kuota Apps Script | **Sebelum Hari-H (tugas panitia)** |
| **Uji di Google + Safari iPhone** | Membuktikan fitur di layanan nyata | Panduan Deploy bagian 7 (Uji Sistem) | Tinggi | Mudah | — | **Setelah deploy** |

### 4.2 Sangat direkomendasikan

| Fitur | Fungsi & manfaat | Cara kerja | P | K | Risiko | Kapan |
|---|---|---|---|---|---|---|
| Kartu "Tugas saya" | Anggota langsung melihat tugasnya | `dashboard.summary.tugasSaya` | Tinggi | Mudah | — | **Sudah (v1.2)** |
| Mode Hari-H di dashboard | Petugas cepat ke Registrasi/Konsumsi/Rundown/Game | Banner otomatis saat H = 0 | Tinggi | Mudah | — | **Sudah (v1.2)** |
| Cache `quiz.practice` 60 detik | Mengurangi baca sheet saat banyak peserta latihan | CacheService per bank | Sedang | Mudah | Soal baru tampil terlambat 1 menit | Sekarang/v1.2.1 |
| Pengingat tenggat via WhatsApp per tugas (H-1) | Mengurangi tugas terlambat | Trigger harian + MPWA (sudah ada fondasinya) | Sedang | Sedang | Biaya/kuota MPWA, spam | Setelah MPWA terhubung |
| Riwayat perubahan rundown | MC dan petugas tahu apa yang berubah | Catat versi + selisih di audit log, tampilkan "berubah 10 menit lalu" | Sedang | Sedang | — | Nanti (sebelum gladi) |
| Grafik keuangan per minggu | Bendahara melihat tren | Data arus kas per minggu sudah ada; tinggal grafik batang | Rendah | Mudah | — | Nanti |
| Ekspor CSV peserta per meja | Cadangan cetak di Hari-H | Ekspor dari rekap peserta | Sedang | Mudah | Data pribadi di berkas | Sekarang/v1.2.1 |

### 4.3 Fitur tambahan

- **Template dokumen** (surat izin, undangan) dengan isian otomatis dari Pengaturan, memakai Google Docs template. P Sedang, K Sedang. Butuh template resmi kampus, jadi jangan dikarang.
- **Persetujuan dokumen bertingkat** (penyusun → sekretaris → ketua). Sebagian alurnya sudah ada di laporan. P Rendah, K Sedang.
- **Checklist perlengkapan dengan foto** saat pinjam/kembali. Alur unggah foto sudah ada. P Rendah, K Mudah.
- **Mode gelap.** Token warna sudah siap. P Rendah, K Sedang.

### 4.4 Pengembangan masa depan

- **Push notification sungguhan** (aplikasi tertutup). Butuh server push (misalnya Firebase Cloud Messaging/Web Push dengan VAPID), karena Apps Script tidak bisa. K Sulit; ada biaya dan kunci baru.
- **Pindah basis data** ke Firestore/Supabase bila sistem dipakai lintas kegiatan atau lebih dari 500 peserta. Ini sekaligus menyelesaikan batas polling game lewat koneksi realtime. K Sulit.
- **Multi-kegiatan.** Fondasinya ada: sheet `Events` dan `active_event_id`. Layar pemilihan kegiatan belum ada.
- **Fitur inovatif yang relevan:**
  - *Jejak dampak kegiatan*: pre-test vs post-test per peserta, ditampilkan sebagai kenaikan pemahaman di laporan.
  - *Sertifikat di dompet HP*: tautan verifikasi + PDF di halaman publik per peserta, dengan kode.

  Keduanya memakai data yang sudah ada.

**Tidak direkomendasikan sekarang:** chat internal (WhatsApp grup sudah dipakai), dan gamifikasi panitia (poin/lencana). Keduanya menambah beban tanpa mempercepat persiapan.

---

## 5. Yang dikerjakan di v1.2.0

Rangkuman (rincian di `CHANGELOG.md`):

- **Identitas**
  - Nama PKM-UNTARA dan logo resmi (tidak digambar ulang; hanya latar putih di luar bingkai dibuat transparan).
  - Ikon PWA biasa dan maskable.
  - Manifest, judul halaman, sertifikat, nomor surat/sertifikat, nama berkas backup, dan dokumentasi.
- **Design system**
  - Token warna dari logo (navy `#002E7B`, royal blue `#1D5FD6`, oranye `#FE920A`), gradasi terukur, tipografi, jarak, radius, bayangan, dan gerak.
  - Komponen tombol, input, select, tab, badge, alert, tabel, kartu, dialog, toast, dan skeleton.
- **Dashboard**
  - Header gradasi dengan sapaan, tanggal, chip H-minus, cincin skor kesiapan, dan tombol cepat sesuai peran.
  - Kartu statistik berwarna dengan animasi hitung naik.
  - Kartu "Tugas saya", tugas prioritas, agenda bergaya garis waktu, keuangan, perizinan, dan aktivitas.
  - Mode Hari-H.
- **Navigasi**
  - Sidebar navy dengan penanda oranye, bisa diciutkan dan tersimpan.
  - Judul halaman di topbar.
  - Navigasi bawah HP dengan indikator aktif.
  - Laci menu yang meluncur halus.
- **Situs publik**
  - Hero gradasi dengan logo.
  - Kartu profil kegiatan dan kartu "Jelajahi".
  - Footer navy dan header lengket.
- **Animasi ringan (CSS saja)**
  - Transisi halaman, hover/tekan tombol, kartu terangkat, dialog dan toast masuk.
  - Bar progres tumbuh, skeleton berkilau, lonceng bergoyang saat notifikasi baru.
  - Semua dimatikan bila `prefers-reduced-motion` aktif.
- **Atribusi pengembang**
  - Footer di semua halaman dan halaman Tentang sistem.
  - `LICENSE` proprietary.
  - `KEPEMILIKAN_DAN_HAK_CIPTA.md`.

Struktur database **tidak diubah**; tidak ada sheet atau kolom baru.
