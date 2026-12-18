# Kepemilikan dan Hak Cipta — PKM-UNTARA

**PKM-UNTARA Management System**
PKM-UNTARA — Sistem Manajemen Pengabdian Kepada Masyarakat, Universitas Tangerang Raya

Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
Developed & Designed by **Fatur Rizky Fahriansyah** — System Designer, Developer & Project Creator.

> Dokumen ini adalah catatan kepemilikan dan panduan praktis, **bukan nasihat hukum**. Untuk keputusan hukum (misalnya sengketa, lisensi komersial, atau perjanjian dengan kampus), konsultasikan dengan konsultan kekayaan intelektual atau sentra HKI di kampus.

---

## 1. Di mana atribusi pengembang tercantum

| Lokasi | Isi |
|---|---|
| Footer situs publik (semua halaman, termasuk Cek sertifikat) | "Developed & Designed by Fatur Rizky Fahriansyah", © tahun berjalan, identitas PKM-UNTARA |
| Footer dashboard (semua halaman internal) | Sama, ditambah nomor versi |
| Halaman masuk, lupa sandi, ganti sandi | Sama, di bawah kartu masuk |
| Halaman **Tentang sistem** (dashboard `#/tentang` dan situs publik `#/tentang`) | Deskripsi, tujuan, versi, pengembang, tahun, teknologi, riwayat rilis |
| `LICENSE` | Lisensi proprietary (all rights reserved) + daftar komponen pihak ketiga |
| Kepala berkas kode sumber (frontend, skrip, uji, `00_Config.js`) | Pemberitahuan hak cipta singkat |
| `dist/Code.gs` (yang ditempel ke Apps Script) | Pemberitahuan hak cipta lengkap di baris paling atas |
| `index.html`, `app/index.html` | Komentar hak cipta + `<meta name="author">` dan `<meta name="copyright">` |
| `package.json` | `author`, `license: UNLICENSED`, `copyright` |
| README, TECHNICAL_ARCHITECTURE, CHANGELOG, PROJECT_STATUS | Bagian Pengembang & Hak Cipta |
| Respons API `poc.ping` | Field `developer` |

**Diubah dari satu tempat:** semua teks atribusi di aplikasi diambil dari `frontend/assets/js/brand.js` (frontend) dan `APP.DEVELOPER`/`APP.COPYRIGHT` di `backend/src/00_Config.js` (backend). Tahun © dihitung otomatis dari tanggal berjalan (zona WIB).

Atribusi **sengaja tidak** dijadikan isian menu Pengaturan, supaya tidak bisa dihapus Admin dari dalam aplikasi.

**Tidak dicantumkan** di sertifikat peserta dan laporan resmi kegiatan. Keduanya dokumen kegiatan (penyelenggara: kelas 3A2/Universitas Tangerang Raya), dan menambahkan nama pengembang di sana bisa disalahartikan sebagai jabatan resmi dalam kegiatan. Jika memang diinginkan, tambahkan secara sadar setelah disepakati dengan panitia.

---

## 2. Apa yang dilindungi hukum dan apa yang tidak

Ringkasan berdasarkan UU No. 28 Tahun 2014 tentang Hak Cipta (UUHC):

1. **Program komputer adalah ciptaan yang dilindungi.** Lihat Pasal 40 ayat (1) huruf s.
2. **Perlindungan bersifat deklaratif.** Hak cipta lahir otomatis saat ciptaan diwujudkan. Pencatatan **bukan syarat** untuk memperoleh hak cipta (Pasal 64 ayat (2)), tetapi surat pencatatan menjadi bukti awal yang kuat bila terjadi sengketa.
3. **Masa berlaku.** Untuk program komputer, perlindungan berlaku 50 tahun sejak pertama kali dilakukan Pengumuman (Pasal 59).
4. **Nama pada ciptaan.** Orang yang namanya disebut pada ciptaan, kecuali terbukti sebaliknya, dianggap sebagai pencipta (Pasal 31). Footer dan pemberitahuan hak cipta mendukung anggapan ini, **tetapi tidak menggantikan bukti**.

**Footer saja tidak memberi perlindungan hukum penuh.** Footer adalah pemberitahuan, bukan bukti kepemilikan. Bukti yang lebih kuat adalah:

- riwayat pengembangan yang bertanggal;
- arsip berkas;
- surat pencatatan ciptaan dari DJKI;
- perjanjian tertulis dengan pihak terkait.

### Hal yang perlu diperjelas lebih dulu (jujur dan penting)

- **Konteks tugas kuliah dan kepanitiaan.** Sistem ini dibuat untuk kegiatan PKM kelas 3A2 (mata kuliah Pendidikan Kewarganegaraan). Pastikan tidak ada aturan kampus, kontrak, atau kesepakatan kelas yang mengatur kepemilikan hasil tugas. Pastikan juga anggota lain tidak menyumbang kode atau desain yang membuat mereka ikut menjadi pencipta. Bila ada kontributor lain, catat perannya dan buat kesepakatan tertulis.
- **Logo dan identitas.** Logo PKM-UNTARA, serta nama dan lambang Universitas Tangerang Raya, bukan bagian dari hak cipta kode ini. Penggunaannya mengikuti izin pemiliknya.
- **Bantuan alat AI.** Sebagian kode ditulis dengan bantuan asisten AI di bawah arahan dan rancangan Anda. Kedudukan hukum bagian yang dihasilkan AI belum diatur tegas dalam UUHC. Simpan bukti kontribusi kreatif Anda sendiri, misalnya:
  - prompt dan keputusan desain;
  - revisi yang Anda minta;
  - konsep induk;
  - pemilihan fitur dan alur.
- **Logo Universitas Tangerang Raya** (`frontend/assets/img/logo-universitas.png`) milik universitas. Berkas diberikan oleh pengguna untuk dipakai di sertifikat; lisensi proprietary proyek ini tidak berlaku atasnya, dan pemakaiannya mengikuti izin dari universitas.
- **Pustaka pihak ketiga** (pdf-lib, QRCode for JavaScript) tetap milik pembuatnya dengan lisensi MIT. Lihat `frontend/assets/vendor/THIRD_PARTY_LICENSES.md`. Lisensi proprietary hanya berlaku untuk karya asli Anda.

---

## 3. Langkah perlindungan yang direkomendasikan

| # | Langkah | Kapan | Catatan |
|---|---|---|---|
| 1 | **Arsip bertanggal.** Simpan ZIP setiap rilis beserta sidik SHA-256-nya, misalnya `sha256sum pkm-untara-v1.2.0.zip`. Kirim ke email Anda sendiri dan simpan di 2 lokasi (Drive pribadi + flashdisk). | Setiap rilis | Murah, cepat, dan menjadi bukti tanggal keberadaan karya. |
| 2 | **Riwayat Git di akun pribadi.** Commit atas nama dan email Anda; jangan menulis ulang (rewrite) riwayat. | Selalu | Riwayat commit adalah bukti kronologi pengembangan. |
| 3 | **Pencatatan ciptaan di DJKI** lewat layanan e-Hak Cipta (hakcipta.dgip.go.id), jenis ciptaan "Program Komputer". | Setelah versi stabil | Siapkan identitas pemohon, surat pernyataan, contoh ciptaan (biasanya cover, program, dan manual penggunaan), lalu bayar PNBP sesuai tarif saat itu. Periksa persyaratan terbaru di situs DJKI atau sentra HKI kampus. |
| 4 | **Perjanjian izin pakai tertulis** dengan panitia/kelas. Isinya: panitia boleh memakai sistem untuk kegiatan PKM, hak cipta tetap pada Anda, dan atribusi tidak boleh dihapus. | Sebelum serah terima | Mencegah salah paham "ini milik kelas". |
| 5 | **Konsultasi sentra HKI kampus** bila ingin mengembangkan sistem ini lebih lanjut atau memakainya untuk institusi lain. | Opsional | Kampus sering membantu pencatatan bagi mahasiswa. |

---

## 4. Keamanan dan kendali repositori

Akun yang terlihat di tangkapan layar sebelumnya adalah akun bersama kelas (Google `a2teknologi.informasi@…` dan GitHub `a2teknologiinfo…`). **Akun bersama tidak menunjukkan kepemilikan pribadi.** Siapa pun yang memegang sandinya dapat menghapus repositori atau atribusi. Rekomendasi:

- [ ] **Repositori induk di akun GitHub pribadi Anda.** Kode utama disimpan di sana. Akun kelas cukup diundang sebagai kolaborator, atau dipakai untuk fork yang khusus deploy.
- [ ] **Aktifkan autentikasi dua faktor (2FA)** di akun GitHub dan Google pribadi.
- [ ] **Kelola kolaborator** di *Settings → Collaborators*. Beri hak *Write* hanya bila perlu. Cabut akses setelah kegiatan selesai.
- [ ] **Lindungi cabang `main`** (*Settings → Branches → Branch protection*): larang force-push dan larang penghapusan.
- [ ] **Perhatikan visibilitas.** GitHub Pages gratis hanya untuk repositori **publik**. Halaman dari repositori privat memerlukan paket berbayar (GitHub Pro/Team). Pilihan Anda:
  - (a) repositori publik dengan `LICENSE` proprietary. Orang bisa **melihat** kode, tetapi tidak diizinkan memakainya.
  - (b) GitHub Pro.
  - (c) repositori privat untuk kode induk, ditambah repositori publik terpisah yang hanya berisi folder `frontend/` hasil rilis.

  Backend (`dist/Code.gs`) tidak perlu dipublikasikan sama sekali.
- [ ] **Rahasia tidak masuk repositori.** API key MPWA, PEPPER, dan ID spreadsheet tersimpan di Script Properties Apps Script. `.gitignore` sudah menolak `.clasprc.json`, `.clasp.json`, log, dan tangkapan layar uji. Periksa sebelum push dengan `git grep -i "api_key\|token\|password"`.
- [ ] **Pemilik Apps Script dan Spreadsheet.** Proyek Apps Script dan database dimiliki akun Google yang menjalankan `setup`. Jika itu akun kelas, catat siapa pemegang aksesnya. Pertimbangkan menjadikan akun pribadi Anda sebagai *editor/pemilik*.
- [ ] **Backup kode sumber.** Gunakan Git ditambah arsip ZIP bertanggal (langkah 1). Backup data harian sudah otomatis (14 salinan terakhir di folder Backup Drive).

---

## 5. Serah terima (handover)

Saat sistem diserahkan ke panitia/kelas atau pengelola berikutnya:

1. Sertakan `LICENSE`, `README.md`, dan dokumen ini dalam paket serah terima. **Jangan hapus atau ubah atribusi.**
2. Nyatakan tertulis bahwa yang diserahkan adalah **izin pakai untuk kegiatan PKM**, bukan pengalihan hak cipta. Pengalihan hak hanya sah lewat perjanjian tertulis.
3. Akun Admin aplikasi boleh diserahkan. Hak cipta tidak ikut berpindah.
4. Simpan salinan paket serah terima (ZIP + SHA-256) di arsip pribadi Anda.

---

## 6. Mengubah informasi atribusi

| Yang diubah | Berkas |
|---|---|
| Nama, peran, deskripsi sistem, versi, riwayat rilis (tampilan aplikasi) | `frontend/assets/js/brand.js` |
| Nama pengembang dan baris hak cipta di backend | `backend/src/00_Config.js` (`APP.DEVELOPER`, `APP.COPYRIGHT`), lalu `npm run build` |
| Teks lisensi | `LICENSE` |
| Banner `dist/Code.gs` | `scripts/build-gs.js` |

Setelah mengubah frontend, naikkan `VERSION` di `frontend/sw.js` agar cache PWA lama diganti.
