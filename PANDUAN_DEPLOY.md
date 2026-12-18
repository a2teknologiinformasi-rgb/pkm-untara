# Panduan Instalasi dari Nol — PKM-UNTARA

> Untuk **memperbarui situs yang sudah terpasang** (pkm-untara.web.id), pakai `PANDUAN_DEPLOY_TERBARU.md`. Dokumen ini hanya untuk memasang sistem di akun Google/GitHub yang baru.

PKM-UNTARA — Sistem Manajemen Pengabdian Kepada Masyarakat, Universitas Tangerang Raya. Developed & Designed by Fatur Rizky Fahriansyah. Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.

Dari nol sampai siap dipakai dan teruji. Satu kali deploy berisi semua modul: kepanitiaan, administrasi, keuangan, operasional, registrasi Hari-H (bisa offline), konsumsi, materi & kuis, **game kuis dengan papan peringkat (gaya Kahoot/Quizizz) dan permainan latihan (gaya Wordwall)**, roda undian, dokumentasi, evaluasi, sertifikat elektronik, laporan, situs publik, aplikasi PWA, dan notifikasi.

| | |
| --- | --- |
| Waktu deploy | ± 60–90 menit (sekali saja) |
| Perangkat | **Laptop** untuk deploy (editor Apps Script dan unggah GitHub sulit dari iPhone). iPhone untuk uji. |
| Akun Google proyek | `a2teknologi.informasi@gmail.com` |
| Akun GitHub kelas | `a2teknologiinfo…` |
| Paket | `pkm-untara-v1.3.0.zip` (ekstrak di laptop) |

> **Aturan rahasia.** API key MPWA, kata sandi, dan token **tidak pernah** ditempel ke chat, ke file mana pun di repository, atau ke `config.js`. Rahasia hanya disimpan di **Script Properties** Apps Script. Repository GitHub boleh publik karena tidak berisi rahasia.

## Sudah memasang versi sebelumnya? Langkah pembaruan ke v1.3.0

Langkah 1–6 di bawah berlaku untuk pembaruan dari v1.1 maupun v1.2. Hal yang baru di v1.3:

- `setup` sekaligus **memisahkan role Admin dan Ketua**. Akun Anda tetap Admin, dan karena jabatannya Ketua, akun itu otomatis juga mendapat role Ketua. Kata sandi dan sesi tidak berubah.
- **Nama akun utama masih salah** (misalnya sapaan menampilkan nama orang lain)? Pilih salah satu:
  - Apps Script → **Setelan proyek → Properti skrip**: ubah `ADMIN_NAME` menjadi nama lengkap Anda (misalnya `Fatur Rizky Fahriansyah`). Lalu di editor pilih fungsi **`aturAkunUtama`** → **Jalankan**. Akun dengan nomor `ADMIN_PHONE` mendapat nama itu, role Admin + Ketua, dan jabatan Ketua.
  - Atau, di aplikasi: **Pengguna → Ubah** pada akun Anda. Ganti nama, isi jabatan `Ketua`, dan centang role **Admin Sistem** dan **Ketua**.
- Admin lain yang bukan berjabatan Ketua **tidak** otomatis menjadi Ketua. Periksa **Audit log → migrasi role 1 3**, lalu atur role mereka di menu Pengguna bila perlu.



1. **Backend:** buka editor Apps Script, buka `Kode.gs`, hapus semua isinya, lalu tempel seluruh isi `dist/Code.gs` versi terbaru dan klik **Simpan**. Berkas `backend/src/*.js` **tidak perlu** disalin satu per satu karena semuanya sudah tergabung di `dist/Code.gs`.
2. Pilih fungsi `setup`, klik **Jalankan** sekali. Langkah ini aman dan tidak menghapus data. Fungsinya mengganti nama sistem di Pengaturan menjadi PKM-UNTARA, tetapi hanya bila nilainya masih bawaan lama. Format nomor surat dan sertifikat diganti hanya bila belum ada surat bernomor atau sertifikat terbit, supaya penomoran tidak campur.
3. **Deploy → Kelola deployment → ikon pensil → Versi baru → Deploy.** URL API tetap sama.
4. **Frontend:** unggah ulang seluruh isi folder `frontend/` ke repo dan timpa berkas lama. Berkas baru yang ikut terunggah:
   - `assets/js/brand.js`;
   - `assets/img/logo-*.png`, `icon-maskable-512.png`;
   - `assets/vendor/THIRD_PARTY_LICENSES.md`.

   Sertakan juga `LICENSE` dan `KEPEMILIKAN_DAN_HAK_CIPTA.md` di akar repo. **Isi `API_URL` di `config.js` lagi** bila berkas itu ikut tertimpa.
5. Buka aplikasi, lalu ketuk **Muat ulang** pada banner versi baru. Ikon di Layar Utama iPhone baru berganti ke logo PKM-UNTARA setelah ikon lama dihapus dan aplikasi dipasang ulang lewat Safari (Bagikan → Tambahkan ke Layar Utama).
6. Folder Drive dan spreadsheet lama (**PKM 3A2 - …**) tetap dipakai karena dicari lewat ID, bukan nama. Ganti namanya secara manual di Drive bila ingin.

Repositori dan folder boleh tetap bernama `pkm3a2`. Untuk instalasi baru, contoh di panduan ini tetap memakai `pkm3a2`; nama repo menentukan alamat situs. Soal akun mana yang sebaiknya memiliki repo, lihat `KEPEMILIKAN_DAN_HAK_CIPTA.md` bagian 4.

## Daftar isi

0. Persiapan
1. Backend: Google Apps Script
2. Frontend: GitHub Pages
3. Hubungkan frontend ke backend
4. Pengaturan awal di aplikasi
5. Pasang di iPhone (PWA) dan aktifkan notifikasi
6. Uji Sistem (wajib, di Google sungguhan)
7. WhatsApp: MPWA
8. Uji fungsi per modul (daftar periksa)
9. Gladi bersih H-3 dan prosedur Hari-H
10. Backup, pemulihan, dan pembaruan versi
11. Pemecahan masalah
12. Serah terima dan setelah kegiatan

---

## 0. Persiapan

1. Ekstrak `pkm-untara-v1.3.0.zip`. Isi penting:

   | Folder/berkas | Untuk |
   | --- | --- |
   | `dist/Code.gs` | Seluruh backend dalam satu berkas (ditempel ke Apps Script) |
   | `dist/appsscript.json` | Manifes (izin dan pengaturan Web App) |
   | `frontend/` | Situs publik + aplikasi panitia (diunggah ke GitHub) |
   | `.github/workflows/pages.yml` | Otomatis uji lalu terbitkan ke GitHub Pages |
   | `backend/src/` | Kode sumber backend per modul (untuk pengembang) |
   | `tests/` | Uji otomatis lokal |

2. Siapkan:
   - Nomor WhatsApp **pengelola utama** (akun pertama: role sistem Admin + Ketua, jabatan Ketua).
   - Laptop dengan Chrome/Edge/Safari, sudah masuk ke akun Google proyek **saja** (jika banyak akun Google masuk di browser yang sama, editor Apps Script kadang salah akun; pakai jendela Incognito/profil terpisah).
   - Aktifkan **Verifikasi 2 Langkah** di akun Google proyek dan akun GitHub kelas.

---

## 1. Backend: Google Apps Script

### 1.1 Buat proyek

1. Buka <https://script.google.com> dengan akun `a2teknologi.informasi@gmail.com` → **Proyek baru**.
2. Klik judul "Proyek tanpa judul" → ganti menjadi `PKM-UNTARA Backend`.
3. Klik ikon roda gigi **Setelan Project**:
   - Zona waktu: **(GMT+07:00) Jakarta**.
   - Centang **Tampilkan file manifes "appsscript.json" di editor**.

### 1.2 Tempel kode

1. Kembali ke **Editor** (ikon `< >`).
2. Buka `appsscript.json` → hapus semua isinya → tempel isi `dist/appsscript.json` → **Simpan** (Ctrl/Cmd+S).
3. Buka `Kode.gs` → hapus semua → tempel **seluruh** isi `dist/Code.gs` (± 5.100 baris) → **Simpan**.
   - Pastikan tidak ada pesan error merah saat menyimpan. Jika ada, kemungkinan tempelan terpotong; ulangi.

### 1.3 Script Properties (sebelum setup)

**Setelan Project → Properti skrip → Tambahkan properti skrip**:

| Properti | Isi | Wajib |
| --- | --- | --- |
| `ADMIN_PHONE` | Nomor WhatsApp pengelola utama, contoh `081234567890` | Ya |
| `ADMIN_NAME` | Nama lengkap pengelola utama (contoh: `Fatur Rizky Fahriansyah`). Dipakai saat akun pertama dibuat dan oleh `aturAkunUtama` | Ya |

Klik **Simpan properti skrip**. Properti lain (`SPREADSHEET_ID`, `ROOT_FOLDER_ID`, `FOLDERS_JSON`, `PEPPER`) dibuat otomatis oleh `setup`. **Jangan pernah menghapus `PEPPER`** — tanpa itu semua kata sandi harus direset satu per satu.

### 1.4 Jalankan setup

1. Di editor, pilih fungsi **`setup`** pada menu di sebelah tombol **Jalankan** → klik **Jalankan**.
2. Google meminta izin: pilih akun proyek → **Lanjutan** → **Buka PKM-UNTARA Backend (tidak aman)** → **Izinkan**.
   - Peringatan "tidak aman" muncul karena skrip buatan sendiri belum diverifikasi Google.
   - Izin yang diminta: Google Sheets, Google Drive, Google Docs (membuat laporan PDF/DOCX), koneksi ke layanan luar (MPWA), dan pengelolaan pemicu terjadwal (backup harian).
3. Buka **Log eksekusi**. Harus tampil ringkasan setup dan baris:

   `Kata sandi awal (sekali tampil, wajib diganti saat login pertama): xxxxxxxxxx`

   **Catat** kata sandi itu (jangan dikirim ke grup/chat).
4. Setup membuat:
   - Spreadsheet **PKM-UNTARA - Database** (41 sheet, termasuk `_PocLog` untuk uji).
   - Folder Drive **PKM-UNTARA - Sistem** berisi subfolder: Surat, Keuangan, Materi, Dokumentasi, Sertifikat, Laporan, Publik, Backup, Uji.
   - Peran bawaan, 9 divisi, formulir evaluasi peserta dan panitia, akun Admin pertama.
   - Pemicu terjadwal: **backup harian 01.00 WIB** dan **ringkasan WhatsApp 07.00 WIB** (ringkasan nonaktif sampai diaktifkan di Pengaturan).
5. `setup` aman dijalankan ulang: tidak menggandakan sheet, peran, divisi, atau admin. Jika kata sandi awal tidak muncul (karena admin sudah ada), gunakan fungsi `resetSandiAdmin`.

Fungsi editor lain yang tersedia:

| Fungsi | Kegunaan |
| --- | --- |
| `cekStatus` | Menampilkan konfigurasi (tanpa nilai rahasia) dan jumlah data |
| `resetSandiAdmin` | Membuat kata sandi awal baru untuk Admin dari `ADMIN_PHONE` (darurat) |
| `pasangTrigger` | Memasang ulang pemicu backup dan ringkasan harian |
| `backupSekarang` | Membuat cadangan spreadsheet saat itu juga |

### 1.5 Deploy sebagai Web App

1. **Deploy → Deployment baru** → ikon roda gigi → **Aplikasi web**.
2. Isi:
   - Deskripsi: `v1.3.0`
   - Jalankan sebagai: **Saya (a2teknologi.informasi@gmail.com)**
   - Yang memiliki akses: **Siapa saja**
3. **Deploy** → salin **URL aplikasi web** (berakhiran `/exec`).
4. Buka URL itu di browser. Harus tampil JSON berisi `"ok":true` dan `"app":"PKM-UNTARA"` dan `"developer":"Fatur Rizky Fahriansyah"`.

> "Siapa saja" diperlukan agar halaman di GitHub Pages bisa memanggil API. Keamanan tetap terjaga: semua aksi internal wajib token sesi, izin diperiksa di server, dan aksi publik dibatasi 30 permintaan per perangkat per 10 menit.

---

## 2. Frontend: GitHub Pages

### 2.1 Buat repository

1. Masuk GitHub dengan akun kelas → **New repository**.
2. Nama: `pkm3a2` · **Public** · jangan centang README/.gitignore/license → **Create repository**.

### 2.2 Isi URL API

1. Di laptop, buka `frontend/assets/js/config.js` dengan editor teks (Notepad/TextEdit mode teks biasa/VS Code).
2. Ubah baris `API_URL: ''` menjadi:

   ```js
   API_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec',
   ```

   (URL dari langkah 1.5). Simpan. URL Web App **bukan rahasia**.

   Jika dibiarkan kosong, aplikasi akan meminta URL saat pertama dibuka di tiap perangkat. Mengisinya di `config.js` lebih praktis.

### 2.3 Unggah

1. Di halaman repo baru klik **uploading an existing file**.
2. Seret **seluruh isi** folder hasil ekstrak (bukan foldernya): `.github`, `backend`, `dist`, `frontend`, `scripts`, `tests`, `package.json`, `.gitignore`, semua berkas `.md`.
   - Folder `.github` tersembunyi: Mac tekan `Cmd+Shift+.` di Finder; Windows aktifkan **View → Hidden items**.
   - Jangan unggah `tests/screenshots` jika ada (tidak dibutuhkan).
3. Pesan commit: `v1.3.0` → **Commit changes**.
4. Periksa di repo bahwa folder `.github/workflows/pages.yml` ikut terunggah. Jika tidak: **Add file → Create new file**, nama `.github/workflows/pages.yml`, tempel isinya, commit.

### 2.4 Aktifkan Pages

1. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Tab **Actions** → workflow **Deploy GitHub Pages** berjalan: tahap *test* (uji backend, modul, dan game) lalu *deploy*. Tunggu hijau (± 1–2 menit).
   - Jika merah di tahap test: ada berkas yang tidak lengkap terunggah. Unggah ulang folder `backend` dan `tests`.
3. Alamat:
   - Situs publik: `https://<akun-github>.github.io/pkm3a2/`
   - Aplikasi panitia: `https://<akun-github>.github.io/pkm3a2/app/`

---

## 3. Hubungkan frontend ke backend

1. Buka `https://<akun-github>.github.io/pkm3a2/app/` di laptop.
2. Masuk: nomor `ADMIN_PHONE` + kata sandi awal dari log.
3. Sistem mewajibkan membuat kata sandi pribadi (minimal 8 karakter, tidak memakai nomor telepon, bukan sandi umum seperti `12345678`). Setelah itu tampil **Beranda**.

Jika muncul "Gagal terhubung": lihat bagian 11.

---

## 4. Pengaturan awal di aplikasi

Masuk sebagai Admin → **Menu → Sistem → Pengaturan**. Isi yang sudah pasti; yang belum pasti biarkan kosong (sistem menampilkan "Belum ditetapkan", tidak mengarang).

| Kolom | Contoh isi | Catatan |
| --- | --- | --- |
| Judul, tema, tujuan kegiatan | sesuai proposal | Tampil di situs publik dan sertifikat |
| Tanggal pelaksanaan | `2027-02-20` | Format YYYY-MM-DD. Menggerakkan H-minus, pengingat, kesiapan |
| Daftar kelas peserta | `X, XI, XII` | Pilihan cepat di meja registrasi |
| Daftar jurusan peserta | sesuai data sekolah | Konfirmasi ke SMKS Gyokai |
| Kode meja registrasi | `A, B` | Nomor peserta per meja: A-001, B-001 |
| Penyelenggara | sudah terisi bawaan | Tercetak di sertifikat |
| Penanda tangan 1 & 2 | nama dan jabatan | Sertifikat tidak bisa dicetak tanpa penanda tangan 1 |
| Min. kehadiran rapat untuk sertifikat panitia | `50` | Persen |
| URL situs | `https://<akun-github>.github.io/pkm3a2/` | **Wajib**: dipakai QR verifikasi sertifikat |
| URL aplikasi | `https://<akun-github>.github.io/pkm3a2/app/` | Tautan di pesan WhatsApp |
| Ringkasan harian WhatsApp | `tidak` | Ubah ke `ya` setelah MPWA lulus uji (bagian 7) |

Lalu:

1. **Menu → Kepanitiaan → Struktur & divisi**: periksa 9 divisi; tetapkan koordinator setelah akun dibuat.
2. **Menu → Kepanitiaan → Pengguna → Tambah anggota** untuk setiap panitia: nama, nomor WhatsApp, divisi, jabatan, peran.
   - Kata sandi awal tampil **sekali**. Gunakan tombol **Kirim lewat WhatsApp Anda** (membuka WhatsApp Anda dengan pesan siap kirim) atau salin dan kirim pribadi.
   - Kata sandi awal berlaku 72 jam; setelah itu Admin menekan **Reset sandi**.
   - **Role sistem** (centang, boleh lebih dari satu): Admin Sistem, Ketua, Wakil Ketua, Sekretariat, Bendahara, Koordinator Divisi, Anggota, Editor Publikasi. Role Hari-H diberikan lewat tab **Tugas Hari-H**.
   - **Jabatan kepanitiaan** (Ketua, Wakil Ketua, Sekretaris, Bendahara, Koordinator Divisi, Anggota) hanya mencatat struktur dan tidak memberi hak akses. Jabatan Ketua tidak otomatis menjadi Admin, dan sebaliknya.
3. **Sertifikat → Logo & tanda tangan**: unggah logo dan gambar tanda tangan (PNG latar transparan paling bagus). Hanya Admin.

---

## 5. Pasang di iPhone (PWA) dan aktifkan notifikasi

1. Buka `https://<akun-github>.github.io/pkm3a2/app/` di **Safari** (bukan Chrome; pemasangan ke Layar Utama iPhone hanya lewat Safari).
2. Masuk dengan akun masing-masing.
3. Tekan **Bagikan** (kotak dengan panah ke atas) → **Tambah ke Layar Utama** → **Tambah**.
4. Mulai sekarang buka dari ikon **PKM-UNTARA** di Layar Utama (layar penuh, tanpa bilah Safari).
5. Notifikasi perangkat: **Menu → Akun saya → Aktifkan notifikasi perangkat** → **Izinkan**.
   - Di iPhone, izin notifikasi hanya bisa diberikan dari aplikasi yang sudah dipasang ke Layar Utama (iOS 16.4 ke atas).

Cara kerja notifikasi (jujur tentang batasannya):

| Jenis | Kapan muncul |
| --- | --- |
| **Lonceng** di aplikasi + angka di ikon | Saat aplikasi dibuka; diperiksa ulang tiap 5 menit dan saat aplikasi kembali dibuka |
| **Notifikasi perangkat** | Saat aplikasi terbuka atau berjalan di latar |
| **Ringkasan WhatsApp 07.00 WIB** | Saat aplikasi tertutup. Satu pesan per orang hanya jika ada hal penting (tugas terlambat/jatuh tempo, rapat hari ini, keputusan pengeluaran). Tidak dikirim pukul 21.00–06.00. Aktif setelah MPWA lulus uji |

Push notification saat aplikasi benar-benar tertutup membutuhkan server push yang tidak tersedia di Apps Script; karena itu ringkasan WhatsApp dipakai sebagai gantinya.

Isi notifikasi: tugas terlambat/jatuh tempo (eskalasi ke koordinator setelah 1 hari, ke Ketua setelah 3 hari), rapat/agenda hari ini dan besok, pengajuan pengeluaran menunggu verifikasi/keputusan/pembayaran, keputusan atas pengajuan Anda, publikasi menunggu persetujuan, iuran jatuh tempo.

---

## 6. Uji Sistem (wajib, di Google sungguhan)

Uji lokal memakai simulasi layanan Google. Pembuktian sebenarnya dilakukan di sini.

1. Dari **iPhone** (ikon Layar Utama): **Menu → Sistem → Uji sistem → Jalankan semua**.
2. Pada uji 5, pilih satu foto dari galeri.
3. Tekan **Salin hasil** dan simpan/kirim ke pengembang.
4. Ulangi dari **laptop**.

| No | Uji | Lulus jika |
| --- | --- | --- |
| 1 | Frontend terhubung ke backend | Hijau, rata-rata < 3.000 ms |
| 2 | Tulis-baca Google Sheets | Nilai ditulis = dibaca |
| 3 | Pengguna dikenali | Nama dan peran Anda tampil |
| 4 | Hak akses di server | Token palsu ditolak |
| 5 | Unggah ke Google Drive | Berkas tersimpan di folder Uji |
| 6 | 10 permintaan bersamaan | Nomor unik berurutan, tanpa ganda |
| 7 | Tampilan iPhone | Kuning = periksa mata: tidak ada teks terpotong/geser samping |
| 8 | MPWA | Lihat bagian 7. Merah "BELUM TERHUBUNG" wajar sebelum diisi |
| 9 | Kecepatan hash sandi | Ikuti saran iterasi (isi `PBKDF2_ITER` bila disarankan) |
| 10 | PWA siap offline | Hijau saat dibuka dari ikon Layar Utama; kuning di browser biasa |

Jika uji 9 menyarankan angka lain: **Setelan Project → Properti skrip → `PBKDF2_ITER`** = angka saran. Sandi lama tetap berlaku dan otomatis diperbarui saat pengguna login.

Untuk uji hak akses dengan akun biasa: buat akun peran Anggota, masuk di perangkat lain, jalankan uji 4, dan pastikan menu Pengguna/Pengaturan/Audit tidak tampil.

---

## 7. WhatsApp: MPWA

Status awal: **BELUM TERHUBUNG**. Dokumentasi API MPWA berada di balik login dashboard, sehingga endpoint **tidak dikarang** di kode.

1. Pastikan nomor pengirim (`6285694765370`) adalah **nomor khusus panitia**, bukan nomor pribadi. Gateway seperti MPWA memakai jalur WhatsApp tidak resmi; nomor bisa diblokir jika mengirim pesan massal.
2. Masuk ke dashboard MPWA → **API Docs** → bagian **Send Message** (pesan teks). Catat:
   - path endpoint (persis, misalnya bentuknya `/send-message`);
   - metode (POST/GET), format body (JSON atau form);
   - nama parameter untuk API key, nomor pengirim, nomor tujuan, isi pesan;
   - contoh respons sukses.
3. Isi **Apps Script → Setelan Project → Properti skrip**:

   | Properti | Isi |
   | --- | --- |
   | `MPWA_BASE_URL` | `https://mpwa.troyarya.my.id` |
   | `MPWA_SEND_PATH` | path dari API Docs |
   | `MPWA_API_KEY` | API key (rahasia, **hanya** di sini) |
   | `MPWA_SENDER` | nomor pengirim terhubung, format `62…` |
   | `MPWA_BODY_FORMAT` | `json` (bawaan) atau `form` |
   | `MPWA_PARAM_MAP` | hanya bila nama parameter berbeda dari bawaan, contoh `{"api_key":"api_key","sender":"sender","number":"number","message":"message"}` |

4. Aplikasi → **Uji sistem → uji 8**. Pesan uji dikirim ke nomor Admin. Dianggap berhasil hanya jika MPWA menjawab sukses **dan** pesan benar-benar masuk ke WhatsApp.
5. Setelah berhasil:
   - Uji **Lupa kata sandi** dari halaman masuk dengan akun Anggota uji (kode OTP 6 digit, berlaku 5 menit, maks 3 permintaan per jam).
   - Jika ingin ringkasan harian: Pengaturan → Ringkasan harian WhatsApp = `ya`. Untuk mencoba sekali: **Pengaturan → Pemeliharaan → Kirim ringkasan WhatsApp sekarang** (antara 06.00–21.00 WIB).
6. Jika gagal: kirim ke pengembang tangkapan layar bagian Send Message dari API Docs **dengan API key ditutupi**, beserta teks hasil uji 8. Selama MPWA belum jalan, pemulihan kata sandi dilakukan Admin lewat **Pengguna → Reset sandi**.

---

## 8. Uji fungsi per modul (daftar periksa)

Lakukan dengan **data uji** yang jelas bertanda (misalnya nama "UJI …"), lalu hapus/batalkan setelahnya. Centang setiap baris.

### 8.1 Akun & akses
- [ ] Admin membuat akun Anggota; sandi awal tampil sekali; nomor ganda ditolak.
- [ ] Anggota login → wajib ganti sandi → menu admin tidak tampil; membuka `#/pengguna` langsung dialihkan ke Beranda.
- [ ] 5 kali salah sandi → akun terkunci 15 menit (pesan jelas).
- [ ] Admin: Reset sandi, Nonaktifkan, Aktifkan. Admin terakhir tidak bisa dinonaktifkan.
- [ ] **Akun saya → Keluar dari semua perangkat** berfungsi.

### 8.2 Kepanitiaan
- [ ] Tugas: buat dengan PIC, divisi, tenggat; Anggota PIC bisa mengubah status; komentar dan lampiran di **Detail & komentar**.
- [ ] Tugas dengan H-minus (tanpa tenggat) → tenggat dihitung dari tanggal kegiatan.
- [ ] Agenda/rapat: buat rapat, isi **Absensi**, isi notulen dengan baris `TL: …` → **Tindak lanjut** (membuat tugas); **Rekap absensi** per anggota.
- [ ] Struktur: bagan organisasi tampil di aplikasi dan di situs publik (menu Tim pelaksana).

### 8.3 Administrasi
- [ ] Surat & perizinan: buat dokumen → **Buat nomor** (format `001/IZN/PKM-UNTARA/3A2/II/2027`), unggah berkas, ubah status, lihat **Riwayat revisi**.
- [ ] Kontak mitra: tambah kontak sekolah.

### 8.4 Keuangan
- [ ] Anggaran per kategori.
- [ ] Iuran: **Isi kewajiban iuran** semua anggota → catat pembayaran → status Lunas/Sebagian.
- [ ] Pemasukan lain tercatat.
- [ ] Pengeluaran: Anggota/Bendahara buat → **Kirim pengajuan** → Bendahara **Verifikasi** → Ketua **Putuskan** (Disetujui) → Bendahara **Catat dibayar** dengan nota.
- [ ] Saldo resmi **tidak berubah** sebelum status Dibayar; berubah setelahnya.
- [ ] Ditolak/Perlu revisi wajib catatan; data Dibayar terkunci.
- [ ] Rekonsiliasi: masukkan saldo fisik → selisih tampil.

### 8.5 Operasional
- [ ] Rundown: susun acara; bentrok waktu ditandai; **Tampilan MC/operator** → Mulai/Selesai mencatat waktu aktual.
- [ ] Perlengkapan: daftar barang, PIC, status.
- [ ] Konsumsi → Item & stok: tambah item (jumlah, harga, vendor).

### 8.6 Hari-H (lakukan juga di gladi)
- [ ] Pengguna → **Tugas Hari-H**: beri peran Petugas Registrasi/Konsumsi/Operator kepada anggota dengan waktu berlaku. Peran hilang otomatis setelah waktunya lewat.
- [ ] Registrasi: pilih meja → ketik nama → pilih kelas & jurusan → **Simpan · HADIR** → nomor besar tampil (A-001) → form kosong lagi, kelas/jurusan terakhir diingat.
- [ ] Nama mirip memunculkan peringatan; nama+kelas+jurusan sama meminta konfirmasi.
- [ ] **Offline:** nyalakan Mode Pesawat → simpan 2 peserta → muncul "disimpan di HP", Antrean 2 → tutup dan buka lagi aplikasi dari ikon (masih bisa dibuka) → matikan Mode Pesawat → antrean terkirim otomatis (≤ 15 detik) dan nomor muncul. **Wajib dicoba di iPhone sungguhan** sebelum Hari-H.
- [ ] Peserta & rekap: jumlah hadir, per kelas/jurusan/meja/15 menit; koreksi nama tercatat di audit; batalkan registrasi wajib alasan.
- [ ] Konsumsi → Distribusi: cari peserta → **Terima**; orang yang sama tidak bisa menerima item yang sama dua kali; **Batalkan** tersedia 10 detik.

### 8.7 Edukasi
- [ ] Materi: tambah materi dengan tautan YouTube → setelah status Publik tampil di situs publik (video tersemat).
- [ ] Bank soal: tambah soal jenis Latihan → muncul di situs publik menu Kuis.
- [ ] Dokumentasi: unggah foto; foto berisi peserta hanya bisa Publik jika izin publikasi dicentang dan disetujui Editor Publikasi/Admin.
- [ ] Game & undian → **Buat game** (mode Live) dari bank soal → layar pembawa acara menampilkan PIN dan QR → 2–3 HP bergabung dari situs publik (**Main game**) dengan nomor peserta → **Mulai game** → jawab dari HP → jawaban tampil otomatis setelah semua menjawab/waktu habis → **Soal berikutnya** → podium juara. **Hasil lengkap** menampilkan peringkat dan bisa diunduh CSV.
- [ ] Game mode **Mandiri**: pemain mengerjakan sendiri-sendiri, nilai langsung muncul, papan di layar depan bergerak; **Akhiri & umumkan juara**.
- [ ] Nomor peserta yang sama tidak bisa dipakai di HP lain; pembawa acara bisa mengeluarkan pemain (ketuk namanya di layar lobi).
- [ ] Roda undian: putar dari daftar peserta hadir; pemenang tidak ikut putaran berikutnya.
- [ ] Situs publik → **Kuis & permainan**: Kuis, Pasangkan, Susun kata, Benar/Salah kilat berjalan di HP.
- [ ] Evaluasi: **Atur pertanyaan**, **Buka** formulir → isi dari situs publik (satu kali per perangkat) → **Hasil** menampilkan rata-rata per aspek dan jawaban teks; **Input kertas/kios** berfungsi.

### 8.8 Hasil
- [ ] Sertifikat peserta: **Terbitkan** → **Unduh PDF gabungan** (per kelas bisa) → buka PDF: nama, nomor, QR, kode, tanda tangan benar.
- [ ] Pindai QR dengan kamera iPhone → halaman verifikasi **Sertifikat SAH**. Kode diubah → tidak valid. Cabut sertifikat → verifikasi menyatakan dicabut.
- [ ] Sertifikat panitia mengikuti minimal kehadiran rapat.
- [ ] Laporan: pratinjau tiap jenis; bagian tanpa data bertuliskan "Data belum tersedia"; **Unduh PDF / DOCX / Excel**; berkas tersimpan di folder Laporan; alur Draf → Diperiksa → Disetujui → Final di tab Riwayat.
- [ ] Arsip: daftar berkas per kategori.

### 8.9 Sistem & situs publik
- [ ] Audit log mencatat login, perubahan akun, keuangan, sertifikat.
- [ ] Situs publik: semua menu terbuka di iPhone tanpa geser samping; tidak ada data pribadi peserta.
- [ ] Notifikasi: buat tugas terlambat untuk diri sendiri → lonceng menampilkan; angka di ikon aplikasi muncul.
- [ ] Backup: **Pengaturan → Pemeliharaan → Backup sekarang** (atau `backupSekarang` di editor) → salinan muncul di folder Backup.

---

## 9. Gladi bersih H-3 dan prosedur Hari-H

### Gladi H-3
1. Semua petugas memasang aplikasi di HP masing-masing dan login.
2. Admin memberi **Tugas Hari-H** dengan waktu berlaku hari H pukul 05.00–18.00.
3. Simulasi registrasi 30 nama dari 2–3 HP bersamaan; satu HP dalam Mode Pesawat. Periksa nomor tidak ganda dan antrean terkirim.
4. Simulasi konsumsi, rundown mode MC, dan cetak 1 contoh sertifikat.
5. Batalkan data peserta uji (Peserta & rekap → Batalkan, alasan "gladi") atau minta Admin menghapus barisnya di sheet sebelum Hari-H.
6. Cetak **formulir registrasi kertas cadangan** dan daftar kelas/jurusan.

### Game kuis di Hari-H
- **Perangkat:** laptop pembawa acara tersambung ke proyektor → aplikasi panitia → **Game & undian** → buat game → **Layar penuh**. Peserta memakai HP masing-masing (data seluler/Wi-Fi sekolah).
- **Bergabung:** peserta membuka situs publik → **Main game** (atau pindai QR di layar), masukkan PIN dan **nomor peserta** dari registrasi. Nama asli otomatis tampil di papan peringkat.
- **Poin:** jawaban benar 500–1.000 poin (lebih cepat lebih besar) + bonus 50 per jawaban benar beruntun (maks. 250). Jawaban salah/tidak menjawab 0.
- **Kapasitas:** dirancang untuk ± 100–200 pemain; status game diperbarui tiap 2–3 detik (bukan seketika, karena Apps Script tidak mendukung koneksi langsung). **Wajib diuji saat gladi** dengan sebanyak mungkin HP. Jika terasa lambat: main per kelompok (satu HP per kelompok, pilih "Nama panggilan bebas" saat membuat game) atau pakai mode Mandiri.
- **Doorprize:** tab **Roda undian** → isi "Peserta hadir" → **Putar**. Riwayat pemenang tersimpan di laptop itu.
- Hasil game tersimpan saat **Akhiri**/podium tampil; lihat di **Riwayat game → Hasil lengkap**.

### Hari-H
- Buka aplikasi di tiap HP **sebelum** berangkat (saat sinyal bagus) agar data terbaru tersimpan.
- Sinyal hilang: tetap registrasi; antrean terkirim otomatis saat sinyal kembali. Jangan hapus data browser/aplikasi saat antrean belum 0.
- Server sibuk (pesan "Server sedang sibuk"): tunggu beberapa detik, ulangi; data tidak ganda karena setiap entri punya kode unik.
- Semua cara gagal: gunakan formulir kertas, lalu input setelahnya.
- Setelah acara: pastikan **Antrean 0** di semua HP, lalu buka Peserta & rekap.

---

## 10. Backup, pemulihan, dan pembaruan versi

**Backup otomatis**: setiap hari 01.00 WIB, salinan spreadsheet disimpan di folder Backup (14 terbaru; yang lama masuk Sampah dan bisa dipulihkan 30 hari). Riwayat versi Google Sheets (File → Riwayat versi) juga tersedia.

**Memulihkan dari backup:**
1. Di Drive, buka folder sistem (**PKM-UNTARA - Sistem**, atau **PKM 3A2 - Sistem** untuk instalasi lama) **→ Backup**, pilih salinan → **Buat salinan** → beri nama `PKM-UNTARA - Database (pulih)`.
2. Buka salinan itu, salin ID dari URL (`/d/<ID>/edit`).
3. Apps Script → Properti skrip → ubah `SPREADSHEET_ID` menjadi ID tersebut.
4. Jalankan `cekStatus` lalu buka aplikasi.

**Memperbarui kode backend:** tempel `dist/Code.gs` baru → Simpan → **Deploy → Kelola deployment → ikon pensil → Versi: Versi baru → Deploy**. URL tetap sama. Jika versi baru membutuhkan sheet/kolom baru, jalankan `setup` sekali (aman).

**Memperbarui frontend:** unggah berkas yang berubah ke repo (Add file → Upload files, timpa) → Actions otomatis menerbitkan. Pengguna akan melihat banner **"Versi baru tersedia → Muat ulang"**.

**Pemulihan akses:**
- Admin lupa sandi dan MPWA belum jalan: editor → `resetSandiAdmin` → sandi awal baru di Log eksekusi.
- Akun anggota: Admin → Pengguna → Reset sandi.

---

## 11. Pemecahan masalah

| Gejala | Penyebab umum | Tindakan |
| --- | --- | --- |
| Aplikasi menampilkan "Hubungkan ke server" | `API_URL` di `config.js` kosong | Isi `config.js` lalu unggah ulang, atau tempel URL `/exec` di layar itu |
| "Gagal terhubung" / uji 1 merah | URL salah, deployment bukan "Siapa saja", atau memakai URL `/dev` | Periksa langkah 1.5; gunakan URL yang berakhiran `/exec` |
| Membuka URL `/exec` meminta login Google | Akses Web App bukan "Siapa saja" | Kelola deployment → ubah akses → Versi baru |
| Perubahan backend tidak berlaku | Belum membuat versi deployment baru | Kelola deployment → Versi baru |
| Error izin (Docs/pemicu) saat ekspor laporan atau backup | Izin baru belum diberikan | Jalankan `setup` sekali dari editor dan izinkan |
| Laporan PDF lama dibuat | Apps Script membuat dokumen lalu mengonversi | Normal 5–20 detik; tunggu |
| "Server sedang sibuk" | Banyak penulisan bersamaan | Ulangi beberapa detik lagi; data tidak ganda |
| Notifikasi perangkat tidak bisa diaktifkan di iPhone | Aplikasi dibuka dari Safari, bukan ikon Layar Utama | Pasang ke Layar Utama (bagian 5) |
| Gambar dokumentasi tidak tampil di situs publik | Belum dipublikasikan / izin belum disetujui | Ubah status menjadi Publik lewat Editor Publikasi/Admin |
| QR sertifikat membuka alamat salah | `URL situs` di Pengaturan kosong/salah | Isi lalu unduh ulang PDF (nomor & kode tetap) |
| Workflow GitHub merah di tahap test | Berkas `backend`/`tests` tidak lengkap | Unggah ulang kedua folder |
| Situs 404 | Pages belum diaktifkan / workflow belum selesai | Settings → Pages → GitHub Actions; tunggu hijau |
| Pemain tidak bisa gabung: "Nomor peserta tidak ditemukan" | Belum diregistrasi / salah ketik | Cek nomor di menu Peserta & rekap; atau buat game dengan nama panggilan bebas |
| Pemain: "Nomor ini sudah dipakai di perangkat lain" | Nomor dipakai teman / ganti HP | Pembawa acara mengeluarkan nama itu di lobi, lalu peserta gabung lagi |
| Layar game terlambat beberapa detik | Polling 2–3 detik, sinyal lemah | Normal; beri jeda sebelum menekan Soal berikutnya. Kurangi pemain (main per kelompok) bila sangat lambat |
| Antrean registrasi tidak pernah 0 | Data ditolak server (mis. kosong) | Lihat daftar di bawah form; "Hapus dari antrean" untuk yang ditolak, input ulang manual |

---

## 12. Serah terima dan setelah kegiatan

1. Minimal **dua** pemegang akses akun Google proyek (Ketua + Sekretaris/Bendahara), verifikasi 2 langkah aktif.
2. Setelah kegiatan: Final-kan laporan (Laporan → Riwayat), unduh PDF/DOCX untuk diserahkan ke dosen pengampu.
3. Tutup formulir evaluasi; nonaktifkan akun panitia yang tidak diperlukan lagi.
4. Arsip: unduh folder sistem dari Drive (klik kanan → Download) sebagai cadangan offline.
5. Data peserta (nama, kelas, jurusan) hanya dipakai untuk kegiatan ini; hapus atau anonimkan sesuai kesepakatan dengan sekolah.
