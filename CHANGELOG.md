# Catatan Perubahan

PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
Seluruh versi di bawah dirancang dan dikembangkan oleh **Fatur Rizky Fahriansyah** (System Designer, Developer & Project Creator).

## 1.4.4 — 22 Desember 2026 (bahan kegiatan, PPT, perbandingan tes)

- **Bahan kegiatan** (menu baru, Edukasi): cara menjalankan 12 sesi hari-H sesuai rundown proposal, kartu kasus simulasi, kartu Hoaks atau Fakta (dengan lembar kunci terpisah), kartu H, K, B, soal dan kunci pre/post-test cadangan kertas, lembar pesan kelompok, kartu ikrar (draf), piagam terima kasih (draf). Semua bisa dicetak A4 atau ditampilkan satu kartu per layar penuh (panah, J untuk jawaban). Tabel hadiah dan kenang-kenangan. Bagian di luar proposal diberi tanda USULAN.
- **Mode proyektor:** tombol Unduh PPT (4 file PowerPoint yang bisa diedit, transisi memudar antar slide).
- **Game:** kartu "Bandingkan pre-test dan post-test" per peserta (rata-rata, naik/sama/turun, bisa dicetak). Peserta dicocokkan lewat nomor peserta.
- Beranda (hari-H): tautan cepat ke Bahan dan Proyektor.
- Backend: aksi `game.compare`.

## 1.4.3 — 22 Desember 2026 (reset data uji, RAB, pre/post-test)

- **Reset data uji** (Pengaturan > Data uji coba, khusus Admin): menghapus peserta, sertifikat, game, dan evaluasi percobaan, mengembalikan nomor peserta dan sertifikat ke 1, membuat backup otomatis lebih dulu, wajib mengetik "HAPUS DATA UJI", dan terkunci mulai tanggal pelaksanaan. Penyebab nomor tidak kembali: penghitung disimpan di sheet Counters, bukan di tabel peserta.
- **Muat ulang data dari Sheets** untuk kasus Sheet diedit langsung (aplikasi menyimpan salinan sampai 10 menit).
- **RAB per barang** (Keuangan > RAB): 14 butir dari proposal Tabel 16 (estimasi), bisa diubah, dicetak, dan disinkronkan ke Anggaran per kategori.
- **Registrasi:** tombol "Kosongkan daftar di perangkat ini".
- **Game:** pilihan jenis Cerdas cermat / Pre-test / Post-test dan cara masuk (nama atau nomor peserta); tombol mengisi 12 soal pre/post-test dari proposal.
- Backend: sheet baru BudgetItems (43 sheet), jalankan `setup` sekali setelah memperbarui kode.

## 1.4.2 — 19 Desember 2026 (lampiran, struktur, PPT, proposal)

- **Tanda tangan lampiran** hanya tim pelaksana: Ketua Pelaksana + koordinator divisi terkait (Rundown: Acara; Perlengkapan: Operasional dan Perlengkapan; Pengeluaran: Bendahara; surat dan laporan: Sekretaris). Daftar internal (tugas, agenda, susunan panitia, kerangka laporan) tanpa tanda tangan. Nama yang belum diisi di sistem dibiarkan titik-titik. Tanpa Kaprodi/dosen.
- **Susunan panitia:** urut hierarki (Ketua, Wakil, Sekretaris, Bendahara, lalu per divisi dengan koordinator di atas). Bagan hanya opsional dan ringkas; tampilan di layar tidak lagi mengulang pengurus inti.
- **Panduan "Cara memakai"** kini selalu tertutup satu baris kecil dan bisa dibuka bila perlu.
- **Surat & perizinan:** tombol "Buat surat" (izin, undangan, berita acara).
- **Proyektor:** slide baru tampil setelah gambarnya termuat (tidak ada layar kosong), latar bukan hitam pekat, pesan memuat/gagal yang jelas, dua slide berikutnya dimuat lebih dulu.
- **Empat PPT materi baru (71 slide):** Pembuka dan penutup (10), Materi 1 Santun (21), Materi 2 Cerdas (20), Materi 3 Bertanggung jawab (20), masing-masing dengan studi kasus, mini kuis, latihan, slot video, dan catatan pemateri. Mode proyektor menampilkan keempat deck.
- **Menu Proposal:** bacaan responsif (daftar isi, satu bagian per layar, ukuran huruf, pencarian). NIM/NIDN dan lampiran instrumen tidak dimuat.
- Backend: `lampiran.info` menambah `tim` (ketua, sekretaris, bendahara, koordinator divisi); `struktur.formal` menambah `div_urut` dan `koor`.

## 1.4.1 — 19 Desember 2026 (siaga hari-H, dokumen cetak, game nama saja)

- **Siaga hari-H:** pemeriksaan kesiapan otomatis (identitas, panitia, tugas, materi, soal, perlengkapan, keuangan, data uji tersisa, akun cadangan, kecepatan login) dan checklist per divisi (H-1, pagi, saat acara, setelah acara) dengan catatan siapa dan kapan. Sheet `Checklist` dibuat otomatis saat pertama dipakai.
- **Dokumen cetak:** surat permohonan izin, surat undangan, berita acara, daftar hadir peserta/panitia, kerangka laporan akhir BAB I–IV. Isian yang belum diketahui diberi titik-titik; kertas bisa diketik langsung.
- **Panduan per peran** di dalam aplikasi.
- **Game:** pemain masuk cukup dengan nama panggilan (nama kembar diberi angka); pilihan nomor peserta dihapus dari form MC.
- **Izin:** Editor Publikasi kini dapat mengubah materi/dokumentasi menjadi Publik (migrasi hanya mengubah izin bawaan lama).
- Draf Laporan Akhir (Word) dari isi proposal, bagian hasil dikosongkan untuk diisi data nyata.

## 1.4.0 — 18 Desember 2026 (kecepatan, lampiran cetak, mode proyektor, game; backend + frontend)

Dari evaluasi panitia: situs terasa lambat, rundown/struktur/laporan hanya berbentuk kartu, materi hanya teks, game kurang responsif, dialog terlalu besar, fitur Tugas/Perlengkapan/Keuangan sulit dipahami.

- **Kecepatan (backend):** cache tabel lintas permintaan (CacheService, dibatalkan otomatis saat ada tulisan), `Db.append` untuk audit/sesi tanpa memuat seluruh sheet, iterasi PBKDF2 bawaan 1.000 (akun lama 10.000 tetap bisa masuk dan di-hash ulang), `finance.bulkDues` satu permintaan.
- **Kecepatan (frontend):** cache stale-while-revalidate, memuat meta/referensi/daftar paralel, simpan dan hapus tampil seketika (optimistis), pemanasan data di latar, gambar dari cache lebih dulu.
- **Game:** `game.join/start/next/reveal` tidak lagi memakai kunci global; start tidak menulis Sheets; jawaban mandiri membawa soal berikutnya dan waktu jawab dari HP (dibatasi server); polling adaptif; pilihan "Semua bank" (22 soal); papan peringkat animasi naik/turun, hitung skor, konfeti juara.
- **Lampiran formal cetak:** rundown, tugas, agenda, perlengkapan, struktur (nama-NIM-jabatan atau jabatan-nama-NIM, bagan), laporan akhir.
- **Mode proyektor:** slide materi layar penuh dan video YouTube materi.
- **Panduan dan isi otomatis:** tugas (31), agenda (9), tugas dari perlengkapan dan konsumsi; panduan Keuangan dan kartu "Perlu tindakan Anda".
- **Dialog** lebih kecil.

## 1.3.2 — 18 Desember 2026 (desain sertifikat; frontend + perubahan kecil di backend)

### Dasar permintaan
Sertifikat perlu memuat dua logo (universitas dan PKM-UNTARA), menegaskan bahwa pelaksananya **Kelas 3A2 Program Studi Teknologi Informasi** (bukan seluruh Untara), memakai penanda tangan **Ketua Pelaksana** dan **Kaprodi Teknologi Informasi** yang mudah diganti, dan tampil lebih menarik.

### Perubahan
- **Dua logo.** Logo Universitas Tangerang Raya di kiri atas (logo yang Anda kirim sudah ikut sebagai bawaan; bisa diganti lewat unggahan), logo PKM-UNTARA di kanan atas. Tanpa logo universitas, tampil satu logo di tengah seperti sebelumnya.
- **Identitas pelaksana di kepala sertifikat:** "Kegiatan Pengabdian kepada Masyarakat / Kelas 3A2 - Program Studi Teknologi Informasi / Universitas Tangerang Raya". Nilainya dari Pengaturan (kelas, program studi, perguruan tinggi). Kalimat "diselenggarakan oleh …" dan teks di sudut QR ("Sistem PKM-UNTARA - Kelas 3A2") juga menyebut kelas.
- **Penanda tangan** (peserta dan panitia sama): Ketua Pelaksana dan Kaprodi Teknologi Informasi. Jabatan, nama, gambar tanda tangan, dan kalimat pelaksana kini bisa diubah langsung di dialog **Logo & tanda tangan** (izin Ketua). Nama dan jabatan penanda tangan 2 dikosongkan = tidak tampil.
- **Tampilan:** latar lembut, bingkai ganda, ornamen sudut berlapis (navy, biru, oranye), pemisah hias di bawah judul. Logo kegiatan tidak lagi dipakai sebagai watermark (terlihat seperti kotak abu-abu).
- **NIM panitia.**
  - Formulir **Tambah anggota / Ubah akun** (menu Pengguna): NIM kini **wajib** (huruf, angka, titik, garis, garis miring; 5-30 karakter) dan tidak boleh dipakai dua anggota. Daftar pengguna menampilkan NIM dan bisa dicari dengan NIM.
  - Akun lama tanpa NIM tetap berfungsi. NIM wajib diisi saat akun itu diubah.
  - **Sertifikat panitia** mencetak "NIM …" di bawah nama. Halaman Sertifikat memperingatkan panitia yang belum memiliki NIM.
  - NIM **tidak** muncul di halaman cek sertifikat publik (diuji).
  - Akun yang dibuat otomatis oleh `setup` (akun utama) tidak diwajibkan NIM.
- **Backend:** kunci baru `sertifikat_logo2_file_id`; `certificates.design` mengirim logo 2, kelas, program studi, dan perguruan tinggi. Bawaan baru: jabatan penanda tangan 2 = Kaprodi Teknologi Informasi; nama = dosen pengampu yang tercatat (sama dengan Kaprodi menurut keterangan pengguna).
- **Migrasi `setup`:** hanya mengisi jabatan dan nama penanda tangan 2 **yang masih kosong**. Isian yang sudah diubah tidak ditimpa. Tidak ada perubahan pada struktur sheet.

### Pengujian
- Backend: 37, 26, 9, 6, 12, dan 7 uji baru (`tests/v132.test.js`, termasuk NIM wajib/ganda/format dan NIM tidak bocor di verifikasi publik) lulus.
- Browser: 26/26 (termasuk dialog Logo & tanda tangan), tata letak 19/19.
- PDF contoh dibuat dengan kode asli, lalu diperiksa visual: nama pendek, nama sangat panjang, sertifikat panitia, dan satu logo.
- Belum diuji: unggah logo universitas sungguhan lewat Google Drive, cetak ke kertas, dan pembacaan QR dari kertas.

## 1.3.1 — 18 Desember 2026 (perbaikan UI/UX dan kecepatan tampil; hanya frontend)

Diaudit dari situs yang terpasang di pkm-untara.web.id.

### Masalah yang ditemukan dan penyebabnya
- **Header publik bertabrakan.** Nama sistem dari Pengaturan ("Sistem Manajemen PKM UNTARA") lebih panjang dari bawaan. Elemen teksnya `white-space: nowrap` tanpa batas lebar, sehingga meluber ke bawah tombol "Masuk panitia".
- **Navigasi publik besar.** Padding vertikal besar, dan header serta navigasi masing-masing lengket dengan offset hitungan manual.
- **Hero publik terlalu tinggi di HP.** Logo 150 px ditumpuk di atas teks, padding 36/44 px, dan judul 30 px.
- **Footer publik panjang dan mengulang** logo, judul, deskripsi, dan menu yang sudah ada di header.
- **Layar kosong saat dibuka.** Semua halaman publik menunggu `public.content` dari Apps Script (±15 detik saat server "dingin") sebelum menggambar apa pun. Dashboard menunggu `auth.me` sebelum menggambar kerangka. Modul JS dimuat berantai (4 tingkat impor).
- **Halaman masuk** memakan hampir seluruh layar HP (logo 96 px, padding besar).
- **Topbar dan navigasi bawah dashboard** lebih tinggi dari yang perlu.

### Perubahan
- **Header publik:**
  - logo di kiri, nama sistem proporsional (`clamp`, dipotong "…" bila tidak muat), tombol **Masuk** di kanan;
  - header dan navigasi dalam satu wadah lengket.
- **Navigasi publik:** lebih pendek, bisa digeser di HP dan rata tengah di laptop, indikator aktif tetap. Menu ditulis langsung di HTML sehingga tampil seketika.
- **Hero publik:**
  - padding dan judul responsif;
  - di HP memakai logo kecil 40 px di samping keterangan, di laptop logo 180 px di kanan;
  - fakta kegiatan lebih kecil.
- **Footer** (publik, halaman masuk, dashboard) hanya tiga baris rata tengah: pengembang, `Copyright © <tahun berjalan>. All Rights Reserved.`, dan versi.
- **Halaman masuk** lebih kompak:
  - logo 60 px, judul dan deskripsi lebih kecil;
  - padding dan jarak berkurang, tombol **Lihat** ringkas;
  - tinggi kartu mengikuti isi;
  - semua tautan dan fungsi tetap ada.
- **Dashboard:**
  - topbar lebih pendek (tidak menutupi sapaan; diuji dengan `elementFromPoint`);
  - navigasi bawah 56 px, ikon dan label lebih kecil, ruang bawah konten disesuaikan;
  - cincin kesiapan lebih kecil di HP.
- **Kecepatan tampil:**
  - Situs publik menggambar kerangka segera. Halaman statis (game, cek sertifikat, evaluasi, tentang) tidak menunggu server.
  - Konten publik terakhir disimpan di perangkat, ditampilkan langsung, lalu diperbarui dari server di latar.
  - Pengambilan konten dimulai sebelum render pertama dan hanya sekali per kunjungan.
- **Dashboard tampil cepat:**
  - kerangka dan sapaan digambar dari data akun di perangkat, lalu sesi diperiksa ulang di latar;
  - hak akses tetap diputuskan server, dan bila role berubah, tampilan digambar ulang;
  - ringkasan beranda per sesi tampil dulu lalu diganti data terbaru.
- **Pemuatan modul dan service worker:**
  - `modulepreload` untuk semua modul (unduhan paralel, bukan berantai);
  - service worker didaftarkan setelah halaman tampil;
  - gambar di luar area awal tetap `loading="lazy"`.
- `config.js` berisi URL Web App yang dipakai situs. Versi cache service worker `pkm-untara-v1.3.1`.

### Tidak diubah
- backend, `dist/Code.gs`, database dan struktur spreadsheet;
- autentikasi, hak akses, integrasi Apps Script dan MPWA;
- domain, konten kegiatan, logo.

### Uji
- `tests/visual.test.js` ditambah 9 pemeriksaan:
  - tata letak di 360, 375, 390, 412, 430, 768, 1366, dan 1920 px. Yang diukur: header tidak bertabrakan meski nama sistem panjang, tinggi navigasi, hero ≤ 62% layar HP, footer tiga baris, kartu masuk, topbar tidak menutupi sapaan, navigasi bawah, dan tanpa geser horizontal;
  - cepat tampil dengan jawaban server ditunda 4 detik.
- Hasil: semua uji lama tetap lulus.

## 1.3.0 — 18 Desember 2026

### Pemisahan role sistem dan jabatan kepanitiaan
- **Role sistem** (hak akses aplikasi) dan **jabatan kepanitiaan** sekarang terpisah.
  - Role sistem disimpan di `RoleAssignments`.
  - Jabatan disimpan di `Members.jabatan` (Ketua, Wakil Ketua, Sekretaris, Bendahara, Koordinator Divisi, Anggota, atau isian lain).
  - Jabatan tidak memberi hak akses apa pun.
- Role gabungan **"Ketua/Admin" dihapus**, diganti dua role terpisah:
  - **Admin**: kelola akun pengguna, pengaturan sistem, audit, dan uji sistem; hanya melihat data kegiatan. Admin tidak menyetujui keuangan atau laporan dan tidak mengubah identitas kegiatan.
  - **Ketua**: kelola semua modul kegiatan, identitas kegiatan (izin baru `kegiatan`), dan keputusan (izin baru `keputusan`: setujui pengeluaran, setujui/finalkan laporan, eskalasi). Ketua tidak mengelola akun atau pengaturan sistem.
- Satu orang boleh memegang beberapa role (contoh: Admin + Ketua). Admin bisa lebih dari satu.
- Pengaman akun:
  - Admin terakhir tidak bisa dicabut atau dinonaktifkan.
  - Admin tidak bisa mencabut role Admin dari akunnya sendiri.
  - Akun tidak pernah dihapus, hanya dinonaktifkan.
- Pengaturan dibagi dua kelompok: **Identitas & data kegiatan** (Ketua) dan **Pengaturan sistem** (Admin). Isian yang bukan kewenangan pengguna tampil terkunci, dan server juga menolak perubahannya.
- Aksi baru `members.setJabatan` (izin struktur K, yaitu Ketua/Sekretariat): mengubah jabatan saja, tanpa mengubah role.
- Audit log mencatat perubahan nama, jabatan, dan role dalam format sebelum → sesudah.
- Struktur (dashboard dan situs publik) menampilkan **Pengurus inti** berdasarkan jabatan.
- Fungsi editor baru `aturAkunUtama()`. Fungsi ini memberi akun `ADMIN_PHONE` nama dari `ADMIN_NAME`, role Admin + Ketua, dan jabatan Ketua. Kata sandi dan sesi tidak diubah, dan tidak ada nama yang ditulis di kode.

### Migrasi aman (otomatis saat `setup`)
1. Role `admin` lama ("Ketua/Admin", akses penuh `*`) diubah menjadi Admin dengan izin terbatas. Izin yang sudah diubah sendiri oleh Admin tidak disentuh.
2. Role `ketua` ditambahkan.
3. Pemegang role admin yang jabatannya **Ketua** otomatis diberi role Ketua, sehingga tetap bisa menyetujui pengeluaran dan laporan.
4. Admin lain **tidak** otomatis menjadi Ketua. Namanya dicatat di audit log (`migrasi_role_1_3`) untuk ditinjau.

Akun, kata sandi, sesi, dan data tidak diubah. Tidak ada sheet atau kolom baru.

### Tampilan
- Dashboard: sapaan memakai nama akun yang login. Di bawahnya tampil "Role utama | Jabatan", misalnya "Admin Sistem | Ketua PKM-UNTARA".
- Akun saya: Nama, Role sistem, Role tambahan, Jabatan.
- Pengguna: role sistem dipilih lewat kotak centang (boleh lebih dari satu) disertai deskripsi; jabatan dipilih dari daftar standar.
- Halaman masuk dirapikan:
  - logo PKM-UNTARA di tengah kartu, ukuran sedang (96 px; 80 px di layar kecil);
  - tanpa panel samping;
  - teks "Belum memiliki akun? Hubungi Administrator PKM-UNTARA untuk mendapatkan akses.";
  - tanpa tombol pendaftaran.

### Uji
- Baru: `tests/v13.test.js`, 12 uji yang mencakup:
  - skenario Admin, Ketua, Admin+Ketua, pengguna biasa, jabatan Ketua tanpa role, dan nama dari akun;
  - pengaman Admin;
  - audit;
  - pengurus inti;
  - `aturAkunUtama`;
  - migrasi v1.2 → v1.3.
- Ditambah satu pemeriksaan tampilan untuk login, sapaan, profil, dan form role.

## 1.2.0 — 18 Desember 2026

### Identitas
- Nama sistem **PKM 3A2 → PKM-UNTARA** (Pengabdian Kepada Masyarakat — Universitas Tangerang Raya). Kelas 3A2 tetap tampil sebagai penyelenggara/pelaksana.
- Logo resmi PKM-UNTARA tanpa digambar ulang. Hanya latar putih di luar bingkai yang dibuat transparan.
- Aset baru: `logo-pkm-untara.png`, `logo-mark.png`, ikon PWA 192/512, ikon maskable 512, ikon Apple.
- Nama baru diterapkan di manifest PWA, nama aplikasi di HP (`PKM-UNTARA`), judul tab, sertifikat (logo bawaan PKM-UNTARA bila Admin belum mengunggah logo; warna navy/oranye), laporan, pesan akun WhatsApp, nama berkas backup, dan dokumentasi.
- Format nomor bawaan: `{urut}/{kategori}/PKM-UNTARA/3A2/{bulan_romawi}/{tahun}`.
- **Migrasi aman** `Settings.migrate()` (berjalan lewat `setup`): hanya mengganti nilai yang masih sama dengan bawaan lama, dan tidak mengganti format nomor bila sudah ada surat bernomor atau sertifikat terbit.

### Desain & interaksi
- Design system baru (CSS variables): warna merek dari logo, gradasi terukur, tipografi, jarak, radius, bayangan, gerak.
- Komponen tombol (utama/aksen/sekunder/ghost/glass, spinner saat memproses), input dan select, tab, badge, alert berikon, tabel, kartu, dialog, toast, dan skeleton.
- Dashboard baru:
  - header gradasi berisi sapaan, tanggal, chip H-minus, cincin skor kesiapan, dan tombol cepat sesuai peran;
  - kartu statistik berwarna dengan hitung naik;
  - kartu **Tugas saya**, tugas prioritas, agenda garis waktu, keuangan, dan aktivitas;
  - **Mode Hari-H** otomatis.
- Sidebar navy dengan penanda oranye, **bisa diciutkan** (tersimpan), judul halaman di topbar, dan profil + keluar di sidebar. Navigasi bawah HP dengan indikator aktif dan label pendek. Laci menu meluncur halus.
- Kerangka dashboard dibuat sekali (tidak berkedip saat pindah halaman). `<main>` diganti elemen baru tiap rute.
- 30+ ikon konsisten per menu.
- Situs publik baru: hero gradasi dengan logo, profil kegiatan, kartu Jelajahi, header lengket, footer navy.
- Halaman masuk: panel identitas (laptop) dan kartu masuk di latar navy.
- Notifikasi: ikon dan warna per tingkat, lonceng bergoyang saat ada yang baru.
- Animasi ringan memakai CSS saja: transisi halaman, hover/tekan, kartu terangkat, dialog/toast masuk, progres tumbuh, podium naik. Semua mengikuti `prefers-reduced-motion`.

### Atribusi pengembang & hak cipta
- Footer "Developed & Designed by Fatur Rizky Fahriansyah", © tahun berjalan (otomatis, WIB), identitas PKM-UNTARA, dan versi. Footer tampil di situs publik (termasuk Cek sertifikat), halaman masuk, dan semua halaman dashboard.
- Halaman **Tentang sistem** di dashboard dan situs publik: deskripsi, tujuan, versi, pengembang, tahun, teknologi, riwayat rilis.
- Pusat data atribusi: `frontend/assets/js/brand.js` dan `APP.DEVELOPER` di backend. Respons `poc.ping` memuat `developer`.
- `LICENSE` proprietary (all rights reserved), `frontend/assets/vendor/THIRD_PARTY_LICENSES.md`, `KEPEMILIKAN_DAN_HAK_CIPTA.md`, pemberitahuan hak cipta di kepala berkas kode dan banner `dist/Code.gs`, serta metadata `author`/`license` di `package.json` dan `<meta>` HTML.

### Keamanan & perbaikan
- **Batas laju global** per aksi publik (`rateGlobal`), sehingga mengganti ID perangkat tidak lagi bisa melewati batas: OTP 40, login 300, cek sertifikat 400, evaluasi 800, gabung game 900 per 10 menit.
- **Peringatan kunci soal:** game yang memakai soal berjenis Latihan memberi peringatan, karena soal dan kuncinya terlihat di halaman latihan publik.
- Pemangkasan backup mengenali nama lama dan baru.
- Toast tampil di atas layar game. Durasinya menyesuaikan panjang pesan.

### Uji
- Baru: `tests/v12.test.js` (6 uji) dan `tests/visual.test.js` (9 pemeriksaan: 4 ukuran layar tanpa geser horizontal, Hari-H, sidebar ciut, gerak dikurangi, atribusi, tanpa error JS/CSP).
- Hasil: 37/37 + 26/26 + 9/9 + 6/6 + 25/25 browser + 9/9 tampilan.
- Struktur database tidak berubah (41 sheet).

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
