# Panduan Deploy Terbaru — PKM-UNTARA v1.3.1 (perbaikan UI/UX)

Situs: **https://pkm-untara.web.id**. Bahan: `PKM-UNTARA_UI-UX_FINAL.zip`.

Pembaruan ini **hanya mengubah tampilan (frontend)**. Backend Apps Script, database (Google Sheets), autentikasi, dan domain tidak berubah.

- **Tidak perlu** menyentuh Apps Script: tidak perlu tempel `Code.gs`, menjalankan `setup`, atau deploy versi baru.
- `dist/Code.gs` di zip sama persis dengan yang sedang berjalan (backend v1.3.0).

Perkiraan waktu: ±15 menit.

---

## 1. Persiapan sebelum deployment

1. Ekstrak `PKM-UNTARA_UI-UX_FINAL.zip` di laptop. Isinya satu folder `PKM-UNTARA_UI-UX_FINAL/`.
2. Catat commit terakhir di repo GitHub sebagai titik kembali. Buka tab **Code → Commits**, lalu salin kode commit teratas (7 karakter). Kode ini dipakai bila perlu rollback (bagian 8).
3. Pastikan situs yang sekarang masih bisa dibuka. Dengan begitu, masalah sesudah deploy bisa dibedakan dari masalah yang sudah ada sebelumnya.

---

## 2. File dan folder yang diperbarui

| Berkas | Perubahan |
|---|---|
| `frontend/index.html` | Header dan navigasi dibungkus satu wadah lengket; tombol **Masuk**; navigasi tertulis langsung di HTML (tampil seketika); footer tiga baris; `modulepreload` |
| `frontend/app/index.html` | `modulepreload` untuk semua modul dashboard (pemuatan paralel) |
| `frontend/assets/css/app.css` | Bagian 13 baru: header, navigasi, hero, footer, halaman masuk, topbar, dan navigasi bawah dibuat ringkas; footer minimalis |
| `frontend/assets/js/public.js` | Kerangka halaman tampil langsung; konten tersimpan di perangkat ditampilkan dulu lalu diperbarui dari server; halaman statis tidak menunggu server |
| `frontend/assets/js/app.js` | Dashboard tampil dari data akun di perangkat, sesi diperiksa ulang di latar; service worker didaftarkan setelah halaman tampil |
| `frontend/assets/js/views/beranda.js` | Sapaan tampil seketika; ringkasan menyusul |
| `frontend/assets/js/brand.js` | Format footer final; versi 1.3.1 |
| `frontend/assets/js/config.js` | `API_URL` **sudah diisi** URL Web App yang dipakai situs sekarang |
| `frontend/sw.js` | Versi cache `pkm-untara-v1.3.1` (cache lama otomatis dibersihkan) |
| `tests/visual.test.js`, `tests/server.js` | Uji tata letak 8 ukuran layar dan uji cepat-tampil |
| `CHANGELOG.md`, `PROJECT_STATUS.md`, `README.md`, `package.json` | Catatan versi 1.3.1 |

Yang **tidak** berubah: `backend/`, `dist/Code.gs`, `.github/workflows/pages.yml`, dan struktur folder.

---

## 3. Deployment ke GitHub Pages

Situs dipublikasikan oleh GitHub Actions (`.github/workflows/pages.yml`) dari folder `frontend/`.

1. Buka repo di GitHub, lalu klik **Add file → Upload files**.
2. Buka folder hasil ekstrak `PKM-UNTARA_UI-UX_FINAL/`. Pilih **seluruh isinya** (bukan folder itu sendiri), lalu seret ke halaman unggah:
   - folder `.github`, `backend`, `dist`, `frontend`, `scripts`, `tests`;
   - berkas `package.json`, `.gitignore`, `LICENSE`, dan semua `.md`.

   Folder `.github` tersembunyi. Di Mac tekan `Cmd+Shift+.`; di Windows pilih **View → Hidden items**.
3. Pesan commit: `v1.3.1 UI/UX`, lalu klik **Commit changes**. Berkas lama yang namanya sama akan ditimpa, dan berkas lain di repo tidak dihapus.
4. Buka tab **Actions**. Workflow **Deploy GitHub Pages** berjalan dalam dua tahap, *test* lalu *deploy*. Tunggu sampai **hijau** (±2 menit).
   Bila merah di tahap test, ada berkas yang tidak terunggah. Unggah ulang folder `tests` dan `backend`.

---

## 4. Konfigurasi yang harus dipertahankan

- **Domain** `pkm-untara.web.id`: diatur di **Settings → Pages → Custom domain**, bukan oleh berkas di repo. Jangan diubah, dan jangan centang ulang apa pun di halaman itu.
- **Settings → Pages → Source** tetap **GitHub Actions**.
- **`frontend/assets/js/config.js`**: `API_URL` sudah berisi URL Web App yang sekarang dipakai (berakhiran `…qwrss6pw/exec`). Ganti hanya bila Anda membuat deployment Apps Script **baru**. Memperbarui versi pada deployment yang sama tidak mengubah URL.
- **Apps Script dan Script Properties** tidak disentuh, termasuk MPWA, `ADMIN_PHONE`, `ADMIN_NAME`, dan `PEPPER`.

---

## 5. Memastikan website berjalan setelah deployment

1. Buka https://pkm-untara.web.id. Di HP, tutup lalu buka lagi tab atau aplikasinya. Bila muncul banner **"Versi baru tersedia"**, ketuk **Muat ulang**.
2. Gulir ke paling bawah. Footer harus menampilkan **v1.3.1**. Bila masih v1.3.0, muat ulang sekali lagi (service worker sedang mengganti cache).
3. Buka https://pkm-untara.web.id/app/ lalu masuk dengan akun Anda.

---

## 6. Mengecek header, navigasi, hero, footer, dan loading

Cek di HP (iPhone atau Android) dan di laptop.

- [ ] **Header**: logo di kiri, nama sistem di tengah, tombol **Masuk** di kanan, tidak bertabrakan. Nama yang panjang ("Sistem Manajemen PKM UNTARA") dipotong dengan "…" di layar kecil, bukan menimpa tombol.
- [ ] **Navigasi**:
  - 12 menu tetap ada dan menu aktif berwarna biru;
  - di HP, menu bisa digeser ke samping dan halaman tidak ikut bergeser;
  - di laptop, menu rata tengah.
- [ ] **Hero**:
  - di HP lebih pendek, dengan logo kecil di samping keterangan program studi;
  - di laptop, logo besar di kanan;
  - tombol **Main game** dan **Lihat materi** berfungsi.
- [ ] **Footer** hanya tiga baris, rata tengah:
  - Developed & Designed by **Fatur Rizky Fahriansyah**
  - Copyright © 2026. All Rights Reserved.
  - v1.3.1

  Tidak ada logo, judul, atau menu di footer.
- [ ] **Halaman masuk**:
  - logo kecil di tengah, kartu tidak memenuhi layar;
  - tombol **Lihat** ringkas;
  - **Lupa kata sandi?**, info akses, dan **Kembali ke situs publik** tetap ada;
  - footer tiga baris.
- [ ] **Dashboard**:
  - header tidak menutupi sapaan "Halo, …";
  - navigasi bawah (Beranda, Tugas, Registrasi, Menu) lebih pendek dan tidak menutupi isi;
  - footer tiga baris di bawah konten.
- [ ] **Loading**:
  - Kunjungan pertama: header, menu, tombol, dan kartu "Jelajahi" langsung tampil. Hanya bagian berdata yang menampilkan garis abu-abu kecil sampai server menjawab. Tidak ada lagi layar kosong.
  - Kunjungan berikutnya: isi langsung tampil dari data tersimpan, lalu diperbarui diam-diam.
  - Dashboard yang dibuka ulang langsung menampilkan kerangka dan sapaan.

---

## 7. Memeriksa integrasi Google Apps Script

1. Buka URL `API_URL` (`…/exec`) di browser. Harus tampil `"ok":true`, `"version":"1.3.0"`, dan semua `configured` bernilai `true`.
2. Di dashboard, buka **Uji Sistem → Jalankan semua**. Semua uji harus lulus atau berstatus "cek manual" seperti sebelumnya.
3. Coba alur nyata yang singkat:
   - simpan satu pengaturan, lalu kembalikan nilainya;
   - buka **Keuangan** dan **Registrasi**;
   - di situs publik, buka **Cek sertifikat** dan **Main game** (halaman PIN tampil).
4. Perubahan data dari dashboard tampil di situs publik paling lambat ±1 menit (cache server 60 detik), sama seperti sebelumnya. Di perangkat yang sudah pernah membuka situs, isi lama tampil sesaat lalu diganti otomatis.

---

## 8. Rollback bila ditemukan masalah

Karena hanya frontend yang berubah, rollback cukup di GitHub. Data dan Apps Script tidak terpengaruh.

1. Buka repo → **Commits**, lalu klik commit `v1.3.1 UI/UX`.
2. Cara termudah lewat web: buka commit sebelumnya (kode yang dicatat di langkah 1.2), klik **Browse files**, lalu unduh ZIP repo pada titik itu (**Code → Download ZIP**). Unggah ulang isinya seperti bagian 3 dengan pesan commit `rollback ke v1.3.0`.
   Bila memakai Git di laptop, cukup jalankan `git revert <kode-commit-v1.3.1>` lalu `git push`.
3. Tunggu tab **Actions** hijau, lalu muat ulang situs dua kali. Footer kembali menampilkan v1.3.0.

---

PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
