# Panduan Update PKM-UNTARA ke v1.4.2

Panduan ini satu-satunya yang perlu dipakai untuk update. Cukup ikuti urutannya. Perkiraan waktu: 20–30 menit.

## 0. Kenapa situs tadi kosong

Upload sebelumnya terpotong (batas 100 file per unggahan GitHub), sehingga sebagian file sudah baru dan sebagian masih lama. Situs memuat file baru yang butuh file lain yang belum ada, lalu layar tetap kosong. Paket ini hanya berisi file yang berubah dan sudah dibagi dua supaya tidak melewati batas.

Isi paket `PKM-UNTARA_v1.4.2_UPDATE.zip`:

- `LANGKAH-1-MATERI/` (72 file): slide PPT untuk Mode proyektor.
- `LANGKAH-2-KODE/` (25 file): kode aplikasi dan proposal.
- `DAFTAR_FILE.txt`: daftar semua file di atas, beserta statusnya (baru atau berubah).
- `Code.gs`: kode backend untuk Apps Script.

## 1. Backend (Apps Script)

1. Buka `Code.gs` dari paket, salin seluruh isinya.
2. Di editor Apps Script, buka `Code.gs`, hapus isinya, tempel yang baru, lalu **Simpan**.
3. Pilih fungsi **`setup`** di bar atas, lalu **Jalankan** (sekali saja, aman diulang).
4. **Deploy > Kelola deployment > ikon pensil > Versi: Versi baru > Deploy.** Jangan buat deployment baru supaya URL `/exec` tidak berubah.
5. Buka URL `/exec` di browser. Harus tampil `"ok":true` dan `"version":"1.4.2"`.
6. Properti Skrip: bila ada `PBKDF2_ITER`, ubah ke `1000` atau hapus barisnya.

## 2. Frontend (GitHub), dua kali unggah

Root repo GitHub Pages adalah isi folder `frontend/`. Isi kedua folder langkah sudah mengikuti susunan itu.

**Unggah 1 (materi):**

1. Di repo GitHub: **Add file > Upload files**.
2. Buka folder `LANGKAH-1-MATERI` di komputer. Seret **folder `assets`** yang ada di dalamnya ke halaman GitHub.
3. Tunggu semua file terbaca (72 file), isi pesan commit `v1.4.2 materi`, lalu **Commit changes**.

**Unggah 2 (kode):**

1. **Add file > Upload files** lagi.
2. Buka folder `LANGKAH-2-KODE`. Seret **semua isinya** (folder `app`, `assets`, dan file `index.html`, `sw.js`, dan seterusnya).
3. Pesan commit `v1.4.2 kode`, lalu **Commit changes**.
4. Tunggu tab **Actions** hijau (±2 menit).

Jangan ubah **Settings > Pages**. Folder `assets/materi/santun-cerdas/` (slide lama) boleh dibiarkan atau dihapus lewat GitHub (buka folder, tombol titik tiga, **Delete directory**).

## 3. Cek hasil

1. Di HP atau laptop, buka situs dan lakukan muat ulang keras. Di iPhone: tutup tab lalu buka lagi. Bila terpasang sebagai PWA, hapus lalu pasang ulang atau tutup aplikasinya sepenuhnya dan buka lagi.
2. Gulir ke bawah: footer harus menampilkan **v1.4.2**.
3. Masuk dan buka menu Proposal serta Mode proyektor.

Bila masih kosong, buka `https://pkm-untara.web.id/assets/js/views/proposal.js`. Kalau tampil kode (bukan "404"), unggahan sudah benar dan masalahnya ada di cache perangkat. Kalau masih "404", ulangi Unggah 2.

## 4. Setelah update

- Login pertama untuk akun lama sengaja lebih lambat sekali.
- Menu Tugas > "Isi tugas otomatis", Agenda > "Isi agenda otomatis", Perlengkapan > "Jadikan tugas" (sekali, setelah tanggal kegiatan di Pengaturan terisi). Hasilnya usulan awal: periksa dulu.
- Siaga hari-H > Checklist > "Isi checklist standar".
- Hapus data uji sebelum hari-H: game uji PIN 474030 dan peserta uji A-001. Nomor sertifikat asli mulai 002.
- Gladi dengan 20 lalu 50 HP sungguhan untuk game dan tes. Batas Google Apps Script tidak bisa dibuktikan dari uji lokal.
- Proposal ada di berkas publik `assets/proposal/proposal.json`. Bila tidak ingin proposal bisa dibuka siapa pun, jangan unggah folder `assets/proposal/`.

## 5. Bila ada masalah

- Tampilan bermasalah: di GitHub, buka commit sebelumnya lalu **Revert**. Data tidak terpengaruh.
- Backend bermasalah: Apps Script > Deploy > Kelola deployment > pensil > pilih versi sebelumnya > Deploy.
