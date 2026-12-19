# Status Proyek — PKM-UNTARA

**PKM-UNTARA — Sistem Manajemen Pengabdian Kepada Masyarakat, Universitas Tangerang Raya**
Developed & Designed by **Fatur Rizky Fahriansyah** (System Designer, Developer & Project Creator). Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.

**Versi:** frontend 1.4.0 · backend 1.4.0 · **Diperbarui:** 18 Desember 2026 · **Terpasang:** https://pkm-untara.web.id · **Tahap:** semua modul dibangun, identitas & tampilan baru, role sistem dipisah dari jabatan, lulus uji lokal; **menunggu deploy dan Uji Sistem di Google sungguhan**

Pelaksana kegiatan: Mahasiswa Kelas 3A2 Teknologi Informasi. Panduan deploy: `PANDUAN_DEPLOY.md`. Audit & rekomendasi: `AUDIT_DAN_REKOMENDASI.md`. Kepemilikan: `KEPEMILIKAN_DAN_HAK_CIPTA.md`.

## Ringkasan jujur

| Hal | Status |
| --- | --- |
| Kode semua modul | Selesai: 29 modul backend, 100 aksi API, 24 halaman dashboard (termasuk Tentang sistem), dan 12 halaman situs publik |
| Identitas PKM-UNTARA & desain baru (v1.2) | Selesai dan teruji tampilan di 320/390/768/1366 px. **Belum dilihat di Safari iPhone asli** |
| Uji lokal (simulasi layanan Google) | **37/37** backend · **26/26** modul · **9/9** game · **6/6** v1.2 · **12/12** role & jabatan (v1.3) · **25/25** browser · **19/19** tampilan & tata letak (8 ukuran layar) |
| Role sistem vs jabatan (v1.3) | Admin dan Ketua menjadi dua role terpisah. Jabatan disimpan terpisah. Migrasi otomatis lewat `setup` |
| Uji di Google Apps Script/Sheets/Drive/Docs sungguhan | **BELUM**, menunggu deploy oleh pemilik akun |
| Uji di Safari iPhone asli | **BELUM**. Uji lokal memakai Chrome dengan ukuran iPhone |
| Mode offline registrasi | Lulus uji browser (Chrome + service worker). **Wajib diuji ulang di iPhone** (Mode Pesawat) saat gladi |
| Game kuis live untuk 100–200 HP | Logika dan tampilan lulus uji (host + 2 HP). **Beban banyak HP belum terbukti** |
| MPWA (WhatsApp) | **BELUM TERHUBUNG** |
| Data kegiatan | Judul, tema, tanggal **belum ditetapkan**. Sistem menampilkan "Belum ditetapkan" dan tidak mengarang isinya |
| Setelah memperbarui dari v1.1/v1.2 | Tempel `dist/Code.gs` baru, jalankan `setup` sekali (migrasi nama dan role), lalu deploy versi baru. Bila nama akun utama salah, isi `ADMIN_NAME` lalu jalankan `aturAkunUtama` |

## Uji v1.2 (baru)

### `node tests/v12.test.js` — 6/6 lulus
Nama sistem PKM-UNTARA, kelas 3A2 tetap sebagai pelaksana, versi 1.2.0, dan `developer` di `poc.ping`. Migrasi mengganti bawaan lama tanpa menyentuh isian Admin, aman diulang, dan tidak mengganti format nomor bila sudah ada surat bernomor. Batas global menolak permintaan ke-401 cek sertifikat meski ID perangkat diganti, sementara polling game tidak terkena. Kartu "Tugas saya" hanya berisi tugas milik pengguna, urut tenggat. Peringatan muncul untuk game dari soal Latihan, tidak untuk Pre-test.

### `node tests/visual.test.js` — 9/9 lulus
- Lebar 320, 390, 768, dan 1366 px: 24 halaman dashboard dan 12 halaman publik tanpa geser horizontal.
- Mode Hari-H tampil saat tanggal = hari ini.
- Sidebar bisa diciutkan dan tersimpan; pindah halaman tidak membangun ulang sidebar.
- `prefers-reduced-motion` tetap berfungsi.
- Footer atribusi (nama pengembang + © tahun berjalan) tampil di situs publik, cek sertifikat, halaman masuk, dashboard, dan halaman internal. Halaman Tentang sistem tampil di dashboard dan situs publik.
- Tanpa error JS/CSP.

## Uji lokal

### `node tests/backend.test.js` — 37/37 lulus
Setup idempoten (41 sheet), PBKDF2 identik dengan Node.js, login & penguncian, wajib ganti sandi awal, hak akses server, manajemen akun, OTP (tidak pernah diklaim terkirim tanpa respons sukses; batas 60 detik & 3/jam; sekali pakai; kedaluwarsa), unggah Drive, penomoran unik di bawah konkurensi, idempotensi `requestId`, lock sibuk, batas laju publik, audit tanpa rahasia.

### `node tests/modules.test.js` — 26/26 lulus
- Setup memasang 2 trigger, 2 formulir evaluasi, sheet `Contacts`.
- Tugas: Anggota hanya melihat tugas miliknya dan hanya mengubah status; Koordinator hanya divisinya; riwayat & komentar; H-minus → tenggat.
- Agenda, notulen → tindak lanjut, absensi; rundown bentrok & jam tidak valid ditolak.
- Dokumen: nomor berurutan tanpa ganda; publikasi hanya bila disetujui.
- Keuangan: iuran Lunas/Sebagian/Belum Bayar; pengeluaran Draf → Diajukan → Diverifikasi → Disetujui → Dibayar (wajib bukti); anggota hanya melihat pengajuannya; rekonsiliasi.
- Registrasi: hanya petugas berizin, peran Hari-H berbatas waktu; simpan = HADIR, nomor per meja unik, kirim ulang tidak ganda, deteksi ganda; batch offline idempoten dengan waktu kedatangan dari perangkat; koreksi & pembatalan tercatat.
- Konsumsi: cegah ganda, hanya peserta terdaftar, stok habis ditolak, batal oleh petugas.
- Sertifikat: hanya peserta hadir, nomor unik, verifikasi publik, pencabutan.
- Evaluasi: tertutup → dibuka → sekali per perangkat; input kertas; rekap. Publikasi: hanya Admin/Editor, foto peserta wajib izin. Kuis latihan publik.
- Beranda: angka dari database; anggota tidak melihat keuangan. Notifikasi: tugas terlambat, eskalasi ke koordinator, persetujuan untuk Ketua.
- Laporan: pratinjau dari database, ekspor PDF/DOCX/XLSX, versi bertambah, alur persetujuan.
- Berkas: di luar folder sistem ditolak; folder keuangan dibatasi. Backup menyimpan 14 salinan. Ringkasan WhatsApp mati secara bawaan; bila aktif, satu pesan per orang yang punya notifikasi.

### `node tests/game.test.js` — 9/9 lulus
PIN 6 angka dari bank soal; gabung dengan nomor peserta (nama dari registrasi, format `a001` dinormalkan), nomor salah/ganda di HP lain ditolak, gabung ulang di HP sama boleh; hanya Materi/Acara/Admin yang memandu; kunci jawaban tidak dikirim ke HP; rumus poin (950 untuk benar di detik ke-2 dari 20) dan bonus beruntun; jawaban terlambat/soal lama ditolak; polling 120 kali tidak terkena batas publik; akhiri game menyimpan peringkat, skor, statistik per soal, juara, dan idempoten; mode mandiri (nilai langsung, tidak bisa menjawab ulang, lewat waktu = 0, peringkat dari papan host); roda undian hanya peserta hadir.

### `node tests/e2e.test.js` — 25/25 lulus
Chrome, iPhone 390×844 DPR 3 dan laptop 1366×800:

1. Situs publik; data kosong ditandai "belum ditetapkan".
2. Masuk: sandi salah ditolak; sandi awal → wajib ganti → beranda.
3. Menu berkelompok, lonceng notifikasi, navigasi bawah.
4. Pengaturan tersimpan dan tampil di situs publik.
5. Tambah anggota (sandi awal sekali tampil); nomor ganda ditolak.
6. Tugas Hari-H: peran Petugas Registrasi sementara.
7. Tugas untuk anggota.
8. Keuangan lengkap: pemasukan → pengajuan → verifikasi → setuju → bayar dengan bukti; saldo Rp500.000 tetap sampai dibayar, lalu Rp350.000.
9. Registrasi online: nomor A-001, form kosong lagi.
10. **Registrasi offline**: 2 peserta tersimpan di HP saat server tak terjangkau, aplikasi tetap terbuka setelah dimuat ulang offline (service worker), antrean terkirim otomatis saat online.
11. Rekap: 3 hadir, nomor unik.
12. Konsumsi: diterima sekali, tidak bisa dobel.
13. Sertifikat: terbit, PDF gabungan valid (diperiksa visual: nama, nomor, QR, kode, penanda tangan).
14. Verifikasi sertifikat publik dari tautan QR: SAH; kode salah ditolak.
15. Evaluasi: dibuka Admin, diisi di situs publik, tidak bisa dua kali dari perangkat yang sama.
16. Laporan peserta dari database, ekspor PDF terunduh.
17. Bank soal: 3 soal ditambah dari aplikasi.
18. **Game live:** host di laptop membuat game, PIN + QR tampil, 2 HP iPhone bergabung dengan nomor peserta, 3 soal dijawab, jawaban tampil otomatis setelah semua menjawab, "Benar!/Belum tepat" + poin + peringkat di HP, podium juara di layar, hasil tersimpan; roda undian memilih pemenang.
19. Permainan latihan publik: Pasangkan (diselesaikan), Susun kata, Benar/Salah kilat, Kuis.
20. Uji Sistem (simulasi): uji 1–6, 9 lulus; 7, 8, 10 butuh konfirmasi manual (kuning).
21. Tanpa geser horizontal di 23 halaman panitia + 11 halaman publik.
22. Anggota: menu Registrasi muncul dari tugas Hari-H; menu admin tersembunyi; URL langsung ditolak.
23. Lupa sandi lewat OTP (MPWA disimulasikan).
24. Tampilan laptop.
25. Tanpa error JavaScript atau pelanggaran Content Security Policy.

Tangkapan layar: `tests/screenshots/` (dibuat ulang setiap `npm run test:e2e`).

## Uji di Google sungguhan (halaman Uji Sistem)

| No | Uji | Status |
| --- | --- | --- |
| 1 | Frontend ↔ backend | MENUNGGU DEPLOY |
| 2 | Tulis-baca Sheets | MENUNGGU DEPLOY |
| 3 | Pengguna dikenali | MENUNGGU DEPLOY |
| 4 | Hak akses di server | MENUNGGU DEPLOY |
| 5 | Unggah dari iPhone ke Drive | MENUNGGU DEPLOY |
| 6 | 10 permintaan bersamaan | MENUNGGU DEPLOY |
| 7 | Tampilan iPhone | MENUNGGU DEPLOY |
| 8 | MPWA | BELUM TERHUBUNG |
| 9 | Kecepatan hash | MENUNGGU DEPLOY |
| 10 | PWA siap offline | MENUNGGU DEPLOY |

Hal yang hanya bisa dibuktikan di Google: ekspor DOCX/XLSX lewat URL ekspor, pembuatan dokumen laporan, pemicu terjadwal (backup 01.00, ringkasan 07.00), batas waktu & kuota Apps Script, kecepatan PBKDF2, gambar Drive di situs publik.

## Bug yang diketahui

- Tidak ada bug terbuka dari uji lokal.
- Diperbaiki di v1.1: tab Bank soal gagal dibuka (saringan teks bebas); podium menampilkan "Belum ada skor" bila pemain < 4.
- Diperbaiki selama pengujian v1.0: halaman termuat ulang sendiri saat service worker pertama aktif (bisa menghapus isian form registrasi) — kini hanya memuat ulang bila pengguna menekan "Muat ulang"; cache service worker gagal total bila satu berkas gagal — kini per berkas; notifikasi menumpuk menutupi form — kini maks 2 dan bisa diketuk; laci menu sulit ditutup di iPhone — tombol Tutup + Escape; baris PIC/tenggat tampil dua kali di daftar tugas.

## Risiko

| Risiko | Penanganan |
| --- | --- |
| GitHub Pages ↔ Apps Script terhalang | Uji 1. Rencana B: dashboard lewat HTML Service (tanpa offline) |
| Sinyal buruk di sekolah | Antrean offline + formulir kertas cadangan; gladi H-3 dengan Mode Pesawat |
| Banyak petugas menulis bersamaan | LockService + idempotensi; uji 6; gladi 2–3 HP |
| Kuota Apps Script (akun Gmail) | 1 panggilan per layar, cache, batch registrasi |
| Nomor MPWA diblokir | Nomor khusus panitia, tanpa pesan massal, ringkasan hanya bila ada hal penting, pemulihan manual Admin |
| Akun proyek dipegang satu orang | Dua pemegang akses, verifikasi 2 langkah, panduan serah terima |
| Game live dengan ratusan HP membebani Apps Script | Jawaban tanpa kunci (cache), polling berjitter, batas 300 pemain; gladi dengan banyak HP; cadangan: main per kelompok / mode mandiri |
| Laporan Docs lambat/timeout | Ekspor per jenis laporan; batas 6 menit per eksekusi jauh di atas kebutuhan uji |

## Pekerjaan berikutnya

1. Pemilik akun menjalankan `PANDUAN_DEPLOY.md` bagian 1–6 dan mengirim hasil **Salin hasil** Uji Sistem (iPhone + laptop).
2. Konfigurasi MPWA dari API Docs (bagian 7), lalu uji 8 dan lupa sandi.
3. Sesuaikan `PBKDF2_ITER` sesuai uji 9.
4. Isi data kegiatan begitu ditetapkan; daftar kelas/jurusan dari sekolah.
5. Daftar periksa modul (bagian 8) dan gladi H-3 (bagian 9), termasuk **uji game dengan sebanyak mungkin HP**.
6. Siapkan bank soal game (10–15 soal PKn sesuai materi) setelah materi ditetapkan.
