# Arsitektur Teknis — PKM-UNTARA (v1.3.0)

PKM-UNTARA Management System. Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved. Dirancang dan dikembangkan oleh Fatur Rizky Fahriansyah (System Designer, Developer & Project Creator).

Sesuai Dokumen Induk bagian 3 dan 13. Prinsip: **sederhana di depan, cerdas di belakang**.

## Komponen

```
iPhone / laptop
  └─ GitHub Pages (statis, HTTPS)
       ├─ /          situs publik (public.js): beranda, tim, informasi, materi & video, kuis,
       │             dokumentasi, evaluasi, verifikasi sertifikat, laporan, kontak, tentang sistem
       ├─ /app/      aplikasi panitia (app.js + views/*.js), PWA
       └─ /sw.js     service worker: cache berkas aplikasi (network-first), tidak meng-cache API
            │  POST text/plain  {action, token, requestId, device, data}
            ▼
  Google Apps Script Web App (berjalan sebagai akun proyek)
       Router → cek sesi → cek izin → modul → LockService (aksi tulis)
            ├─ Google Sheets   (1 spreadsheet, 41 sheet, tidak dibagikan)
            ├─ Google Drive    (folder "PKM-UNTARA - Sistem" untuk instalasi baru; instalasi lama tetap dikenali lewat ID, berkas privat; salinan publik di folder Publik)
            ├─ Google Docs     (laporan → PDF/DOCX; Excel lewat Spreadsheet sementara)
            ├─ CacheService    (sesi, izin, konten publik 60 dtk, batas laju, idempotensi)
            ├─ Trigger         (backup 01.00 WIB, ringkasan WhatsApp 07.00 WIB)
            └─ UrlFetchApp → MPWA (OTP, pesan uji, ringkasan harian)
```

## Struktur folder

```
pkm3a2/
├─ backend/
│  ├─ appsscript.json        manifes Apps Script (zona waktu, scope, web app)
│  └─ src/                   kode sumber modular (urutan file = urutan muat)
│     ├─ 00_Config.js        konstanta, nama Script Properties, batas keamanan
│     ├─ 01_Util.js          AppError, nomor HP, sanitasi, token acak
│     ├─ 02_Schema.js        skema 36 sheet (sumber tunggal DATABASE_SCHEMA.md)
│     ├─ 03_Db.js            akses Sheets (batch, cache per eksekusi, initSchema), withLock
│     ├─ 04_Crypto.js        PBKDF2-HMAC-SHA256 + salt + pepper
│     ├─ 05_Audit.js         audit log
│     ├─ 06_Permissions.js   peran bawaan, resolusi izin, pemeriksaan
│     ├─ 07_Auth.js          login, sesi, ganti sandi, OTP, reset
│     ├─ 08_Mpwa.js          integrasi MPWA (terkonfigurasi, tanpa endpoint tertanam)
│     ├─ 09_Users.js         manajemen akun oleh Admin
│     ├─ 10_Drive.js         folder otomatis, unggah berkas
│     ├─ 11_Settings.js      pengaturan identitas/kegiatan
│     ├─ 12_Poc.js           endpoint uji arsitektur (Uji Sistem)
│     ├─ 13_Router.js        daftar aksi inti, doPost/doGet
│     ├─ 14_Setup.js         setup(), cekStatus(), resetSandiAdmin(), pasangTrigger(), backupSekarang()
│     ├─ 15_Crud.js          mesin CRUD generik: validasi tipe, hak akses K/D/S/A/L, meta form
│     ├─ 16_Entities.js      definisi 17 entitas (tugas, agenda, rundown, dokumen, keuangan, materi, …)
│     ├─ 17_Tasks.js         detail & komentar tugas, tindak lanjut notulen, absensi rapat
│     ├─ 18_Finance.js       ringkasan, alur pengeluaran, iuran, rekonsiliasi
│     ├─ 19_Participants.js  registrasi Hari-H (idempoten, offline), rekap
│     ├─ 20_Consumption.js   distribusi konsumsi anti-dobel, stok
│     ├─ 21_Certificates.js  penerbitan, nomor, kode HMAC, verifikasi publik, pencabutan
│     ├─ 22_Evaluation.js    formulir evaluasi, kuis latihan, konten situs publik
│     ├─ 23_Dashboard.js     kesiapan H-14/H-7/H-1, ringkasan beranda, notifikasi
│     ├─ 24_Reports.js       8 jenis laporan, ekspor PDF/DOCX/XLSX, persetujuan
│     ├─ 25_Files.js         unggah/ambil berkas, publikasi ke folder Publik
│     ├─ 26_Jobs.js          backup harian, ringkasan WhatsApp harian
│     ├─ 27_Actions.js       pendaftaran aksi modul v1.0
│     └─ 28_Game.js          game kuis live/mandiri, papan peringkat, roda undian
├─ frontend/                 di-deploy ke GitHub Pages
│  ├─ index.html             situs publik (SPA hash)
│  ├─ app/index.html         aplikasi panitia
│  ├─ sw.js                  service worker
│  ├─ manifest.webmanifest   PWA (ikon, start_url ./app/)
│  ├─ assets/css/app.css
│  ├─ assets/js/             config, api, ui, app, pwa, offline, crud, poc, public, game-ui, game-player, minigames
│  ├─ assets/js/views/       beranda, kepanitiaan, keuangan, harih, edukasi, game, hasil, sistem
│  └─ assets/vendor/         pdf-lib (MIT), QR encoder Kazuhiko Arase (MIT) — tanpa CDN
├─ dist/                     hasil build: Code.gs + appsscript.json untuk salin-tempel
├─ tests/                    simulasi Google, uji backend, uji modul, uji browser, server lokal
├─ scripts/                  build-gs.js, gen-schema-doc.js, build-vendor.js
└─ .github/workflows/pages.yml
```

## Kontrak API

Satu endpoint: `POST <URL Web App>/exec`, body teks JSON:

```json
{ "action": "auth.login", "token": "…", "requestId": "uuid", "device": "uuid-perangkat", "data": { } }
```

Respons: `{ "ok": true, "data": …, "meta": { "ms", "requestId", "version" } }` atau `{ "ok": false, "error": { "code", "message" } }`.

`Content-Type: text/plain` dipakai agar browser tidak mengirim preflight CORS, yang tidak didukung Apps Script. Token dikirim di body karena header kustom juga memicu preflight.

Kode error: `BAD_REQUEST`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `NOT_CONFIGURED`, `MUST_CHANGE_PASSWORD`, `INTERNAL`.

| Aksi | Akses | Tulis (lock) |
| --- | --- | --- |
| `poc.ping`, `settings.public` | publik | – |
| `auth.login`, `auth.requestOtp`, `auth.verifyOtp`, `auth.resetPassword` | publik, dibatasi per perangkat | ya |
| `auth.me`, `auth.sessions` | login | – |
| `auth.logout`, `auth.logoutAll`, `auth.changePassword` | login | ya |
| `users.list`, `roles.list` | pengguna K/L | – |
| `users.create`, `users.update`, `users.resetPassword`, `users.setStatus` | pengguna K | ya |
| `divisions.list` | login | – |
| `settings.get` / `settings.update` | pengaturan K/L / K | – / ya |
| `audit.list` | audit K/L | – |
| `poc.*` | uji K/L; `poc.adminOnly`, `poc.hashBench`, `poc.mpwaTest` khusus pengaturan K | sebagian |
| `crud.meta/list/save/delete` | per entitas sesuai modul & tingkat (K kelola, D divisi, S milik sendiri, A ajukan, L lihat) | save/delete |
| `dashboard.summary`, `notifications.list` | login (isi disaring izin) | – |
| `tasks.*`, `attendance.*` | tugas / agenda | sebagian |
| `finance.*` | keuangan; `finance.decide` khusus Admin/Ketua | sebagian |
| `documents.number`, `documents.revisions` | dokumen | number |
| `participants.*` | peserta K (registrasi), K/L (rekap) | register/batch/update/cancel |
| `consumption.*` | konsumsi | give/undo |
| `certificates.*` | sertifikat; `certificates.verify` publik dengan batas laju | issue/revoke |
| `evaluation.public/submit`, `quiz.*`, `public.content` | publik | submit |
| `evaluation.*` lainnya, `reports.*`, `files.*`, `duty.*` | sesuai modul | sebagian |
| `jobs.backupNow`, `jobs.digestNow` | pengaturan K | ya |
| `game.create/host/start/next/reveal/kick/finish/list/results/wheelNames` | materi K, rundown K, atau evaluasi K | sebagian |
| `game.join` / `game.state`, `game.answer` | publik (batas 30 / 1.500 per perangkat per 10 menit) | join |

Total 100 aksi. Daftar lengkap ada di `13_Router.js` dan `27_Actions.js`.

## PWA, offline, dan notifikasi

- **Service worker** (`frontend/sw.js`): menyimpan berkas aplikasi saat dipasang; strategi network-first (online selalu versi terbaru, offline memakai cache). Permintaan ke Apps Script tidak pernah di-cache. Versi baru memunculkan banner "Muat ulang"; halaman tidak dimuat ulang tanpa persetujuan pengguna (agar isian form tidak hilang).
- **Antrean offline registrasi** (`offline.js`): setiap entri mendapat `client_request_id` dan waktu registrasi lokal, disimpan di `localStorage`, dikirim dalam batch 50 saat online (otomatis tiap 15 detik dan saat event `online`). Server mengabaikan `client_request_id` yang sudah pernah diproses, jadi pengiriman ulang tidak membuat data ganda. Nomor peserta diberikan server saat data diterima.
- **Data akun dan konfigurasi registrasi** disimpan di perangkat agar aplikasi tetap terbuka saat offline.
- **Notifikasi:** dihitung di server dari data (tugas terlambat/jatuh tempo + eskalasi, agenda, keuangan, publikasi, iuran). Ditampilkan di lonceng, badge ikon (Badging API), dan notifikasi perangkat saat aplikasi terbuka/di latar. Push saat aplikasi tertutup memerlukan server push (VAPID) yang tidak tersedia di Apps Script; sebagai gantinya ringkasan harian WhatsApp pukul 07.00 WIB (opsional, jam tenang 21.00–06.00).

## Game kuis

- **Live:** status sesi (`lobby → soal → hasil → … → selesai`) dipegang server. HP pemain melakukan polling `game.state` tiap ±2,5 detik (dengan jitter); layar host polling `game.host` tiap 1,2–2 detik dan otomatis memanggil `game.reveal` saat waktu habis atau semua pemain sudah menjawab. Jawaban dicatat dengan waktu server, bukan waktu HP.
- **Mandiri:** setiap pemain punya status sendiri; soal berikutnya disajikan saat diminta dan waktunya dihitung server.
- **Penyimpanan:** CacheService (6 jam) untuk status, pemain, jawaban, skor; status & soal dicadangkan di Script Properties; ditulis permanen ke `GameSessions`, `GamePlayers`, `GameAnswers` saat diakhiri. Jawaban tidak memakai LockService sehingga ratusan jawaban bersamaan tidak saling menunggu; hanya bergabung dan aksi host yang memakai kunci.
- **Keamanan:** kunci jawaban tidak pernah dikirim ke HP sebelum ditampilkan; token pemain acak per perangkat; satu nomor peserta hanya untuk satu perangkat.
- **Batas:** bukan real-time (WebSocket tidak tersedia di Apps Script). Beban ±200 HP polling tiap 2,5 detik ≈ 80 permintaan/detik singkat; harus dibuktikan saat gladi.

## Sertifikat

PDF dibuat di browser dengan pdf-lib (A4 lanskap, logo dan tanda tangan dari Drive, QR digambar sebagai vektor). Kode verifikasi = 8 karakter pertama `HMAC-SHA256(pepper, nomor)`, sehingga tidak bisa ditebak tanpa pepper dan tidak perlu disimpan terpisah. Halaman verifikasi publik: `<url_situs>#/sertifikat?no=…&k=…`.

## Laporan

Disusun dari database oleh `24_Reports.js` (bagian tanpa data ditulis "Data belum tersedia"), dibuat sebagai Google Docs lalu diekspor PDF (`getAs`) atau DOCX/XLSX (URL ekspor + token OAuth skrip). Setiap ekspor menjadi versi baru di sheet `Reports` dengan status Draf → Diperiksa → Disetujui → Final.

## Model keamanan

- **Autentikasi:** nomor HP + kata sandi. Hash PBKDF2-HMAC-SHA256 (`HMAC(password, PEPPER)` sebagai input, salt 16 byte per akun). Iterasi disimpan per akun dan dinaikkan otomatis saat login. Pepper hanya ada di Script Properties.
- **Sesi:** token acak 256-bit; server menyimpan SHA-256 token. Berlaku 30 hari, dicabut saat logout, ganti sandi, reset, atau nonaktif.
- **Otorisasi:** izin `{modul: tingkat}` dari peran aktif, dihitung di server per permintaan (cache 5 menit, dibuang saat peran berubah). Frontend hanya menyembunyikan menu; keputusan tetap di server.
- **Brute force:** 5 kali salah → kunci 15 menit; 30 permintaan publik per perangkat per 10 menit; OTP 60 detik jeda, 3 per jam, 5 kali salah.
- **Enumerasi nomor:** pesan login dan lupa sandi sama untuk nomor terdaftar maupun tidak.
- **Data:** spreadsheet tidak dibagikan; sel diformat teks; formula injection dicegah; audit log tanpa rahasia; soft delete.
- **Frontend:** Content Security Policy ketat (hanya skrip dari domain sendiri; koneksi hanya ke Apps Script; gambar dari Drive; iframe hanya youtube-nocookie), semua data di-escape sebelum ditampilkan, tanpa kunci rahasia, tanpa CDN.
- **Situs publik:** hanya konten berstatus Publik/disetujui; tidak menampilkan data pribadi peserta; dokumentasi berisi peserta wajib izin publikasi.
- **Konkurensi:** semua aksi tulis memakai `LockService.getScriptLock()`; `requestId` mencegah pemrosesan ganda.

## Keputusan dan alternatif

| Keputusan | Alasan | Alternatif bila uji gagal |
| --- | --- | --- |
| Frontend di GitHub Pages, backend Apps Script sebagai API | PWA, tanpa banner Apps Script, URL rapi, service worker kelak | **Rencana B:** dashboard disajikan HTML Service (`doGet` mengembalikan HTML) memakai `google.script.run`. Kelebihan: pasti kompatibel. Kekurangan: banner peringatan Google, tanpa service worker/offline, URL panjang. Situs publik tetap di GitHub Pages |
| Tanpa framework dan build tool | Mudah dipelajari tim semester 3; tidak ada langkah build yang rusak | – |
| Salin-tempel `dist/Code.gs` | Bisa dilakukan tanpa instalasi apa pun | `clasp push` untuk pengembang |
| Waktu disimpan ISO 8601 **UTC** | Tidak ambigu, mudah diurutkan, bawaan JavaScript; tampilan tetap WIB | (Dokumen Induk menulis "zona Asia/Jakarta"; lihat CHANGELOG) |
| Akun Admin pertama dibuat oleh `setup()` | Tidak ada pendaftaran publik; kata sandi awal hanya di log pemilik skrip | – |
| Endpoint MPWA dari Script Properties | Dokumentasi asli belum terlihat; tidak mengarang endpoint | – |

## Batas Apps Script yang relevan (akun Gmail biasa)

30 eksekusi bersamaan per pengguna, URL Fetch 20.000/hari, total waktu trigger 90 menit/hari, maksimal 6 menit per eksekusi. Karena Web App berjalan sebagai satu akun proyek, semua panitia berbagi batas ini. Desain: satu panggilan per layar, cache, aksi tulis singkat di dalam lock.


## Tampilan v1.2 (PKM-UNTARA)

- **Design system** ada di `frontend/assets/css/app.css` bagian 1 (token). Isinya:
  - warna merek dari logo: navy `#002E7B`, royal blue `#1D5FD6`, oranye `#FE920A`, sky `#E9F1FF`;
  - gradasi `--grad-navy`, `--grad-btn`, `--grad-orange`, `--grad-line`;
  - skala huruf, jarak, radius, bayangan, dan gerak.

  Komponen di bagian 4 hanya memakai token. Ganti tema dengan mengubah token.
- **Kerangka dashboard** dibuat sekali per sesi (`buildShell` di `app.js`). Setiap pindah halaman, kerangka hanya memperbarui menu aktif, judul topbar, dan `<title>`, lalu mengganti `<main>` dengan elemen baru supaya pendengar event halaman lama ikut terbuang. `<main aria-busy="true">` menandai halaman yang masih memuat.
- **Animasi** hanya memakai CSS (tanpa library):
  - transisi halaman `.page-enter`;
  - dialog dan toast masuk, laci menu meluncur;
  - bar tumbuh (`transform: scaleX`), cincin kesiapan (SVG `stroke-dasharray`);
  - hitung naik di dashboard (`countUp`, teks akhir sudah ada di DOM sejak awal).

  `@media (prefers-reduced-motion: reduce)` mematikan semuanya.
- **CSP tetap ketat**: tanpa atribut `style` inline. Lebar bar memakai kelas `.w0`–`.w100`, dan cincin memakai atribut presentasi SVG.
- **Atribusi pengembang** terpusat di `frontend/assets/js/brand.js` (`BRAND`, `creditFooter()`, `aboutHtml()`, `copyrightYear()` dalam WIB). Di backend, atribusi ada di `APP.DEVELOPER` dan `APP.COPYRIGHT` (`00_Config.js`), plus banner `dist/Code.gs` dari `scripts/build-gs.js`.
- **Batas laju** (`Router.rateLimit`) bekerja per perangkat dan, bila `rateGlobal` diisi, juga global per aksi. Keduanya memakai CacheService dengan jendela 10 menit.


## Role sistem vs jabatan kepanitiaan (v1.3)

| Konsep | Disimpan di | Fungsi |
|---|---|---|
| Role sistem | `Roles` + `RoleAssignments` (boleh lebih dari satu per orang; role Hari-H berbatas waktu) | Hak akses aplikasi, diperiksa di server (`Perm.has`, `Perm.isAdmin`, `Perm.isKetua`) |
| Jabatan kepanitiaan | `Members.jabatan` | Kedudukan di struktur kegiatan; **tidak** memberi hak akses |

Izin role bawaan (K = kelola, L = lihat; modul lain tanpa akses):

| Role | Izin utama |
|---|---|
| **Admin** | `pengguna` K, `pengaturan` K (pengaturan sistem), `audit` K, `uji` K; lihat (L) modul kegiatan; **tanpa** `keuangan`, `keputusan`, dan `kegiatan` K |
| **Ketua** | `kegiatan` K (identitas kegiatan), `keputusan` K (setujui pengeluaran, setujui/finalkan laporan), K di semua modul kegiatan termasuk `keuangan`; `pengguna`/`pengaturan`/`audit`/`uji` hanya L |
| Wakil Ketua, Sekretariat, Bendahara, Koordinator, Anggota, Editor Publikasi, Petugas Hari-H | Sama seperti v1.2 (Wakil ditambah `kegiatan` L) |

- `Perm.isAdmin(ctx)` artinya punya `pengguna` K.
- `Perm.isKetua(ctx)` artinya punya `keputusan` K.
- `Perm.isSuper(ctx)` (izin `*`) hanya untuk role kustom lama; role bawaan tidak memakainya.

Kunci pengaturan punya `grup`:
- `sistem` (nama sistem, URL, WhatsApp) diubah dengan izin `pengaturan` K;
- `kegiatan` (lainnya) diubah dengan izin `kegiatan` K.

Server menolak kunci di luar kewenangan.

Urutan role utama untuk tampilan: admin, ketua, wakil, sekretariat, bendahara, koordinator, anggota, dst. (`ROLE_PRIORITY`). Frontend menampilkan "Admin Sistem | Ketua PKM-UNTARA" dari role utama + jabatan (`identityLine` di `ui.js`).
