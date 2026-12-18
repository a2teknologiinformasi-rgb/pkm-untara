# Panduan Deploy Terbaru — PKM-UNTARA v1.3.2 (desain sertifikat dan NIM panitia)

Situs: **https://pkm-untara.web.id**. Bahan: `PKM-UNTARA_v1.3.2.zip`.

Pembaruan ini mengubah **dua tempat**:

1. **Apps Script (backend):** satu kali tempel `Code.gs` baru, jalankan `setup`, lalu deploy versi baru. Perubahannya kecil: satu pengaturan baru untuk logo universitas dan bawaan penanda tangan.
2. **GitHub (frontend):** unggah isi zip.

Database, struktur sheet, login, dan domain tidak berubah. Perkiraan waktu: ±20 menit.

---

## A. Apps Script (backend)

1. Buka proyek Apps Script Anda. Di zip, buka `dist/Code.gs`, salin **seluruh isinya**.
2. Di editor Apps Script, buka berkas `Code.gs`, hapus isinya, lalu tempel isi yang baru. Klik **Simpan**.
3. Pilih fungsi **`setup`** di bar atas, lalu klik **Jalankan**. Ini aman diulang. Fungsi ini hanya menambah pengaturan yang belum ada dan mengisi jabatan serta nama penanda tangan 2 **yang masih kosong**. Isian yang sudah Anda ubah tidak ditimpa.
4. **Deploy → Kelola deployment → ikon pensil → Versi: Versi baru → Deploy.** Jangan membuat deployment baru, agar URL `/exec` tetap sama.
5. Buka URL `…/exec` di browser. Harus tampil `"ok":true` dan `"version":"1.3.2"`.

## B. GitHub (frontend)

1. Ekstrak zip, lalu buka repo di GitHub: **Add file → Upload files**.
2. Seret **seluruh isi** folder hasil ekstrak. Folder `.github` tersembunyi: Mac `Cmd+Shift+.`, Windows **View → Hidden items**. Bila repo sudah pernah di-deploy, `.github` tidak berubah dan boleh dilewati.
3. Pesan commit `v1.3.2 sertifikat`, klik **Commit changes**, lalu tunggu tab **Actions** hijau (±2 menit).
4. Buka situs dan gulir ke bawah. Footer harus menampilkan **v1.3.2**. Bila masih v1.3.1, muat ulang sekali lagi.

Jangan ubah **Settings → Pages** (domain dan Source). `API_URL` di `config.js` sudah berisi URL yang sama dengan yang sekarang.

---

## C. NIM panitia

- Di menu **Pengguna**, formulir **Tambah anggota** dan **Ubah akun** kini punya kolom **NIM** yang **wajib**. NIM tidak boleh sama dengan anggota lain.
- Akun yang sudah ada belum punya NIM. Buka **Pengguna → Ubah** untuk tiap anggota (termasuk akun Anda sendiri) dan isi NIM-nya. Akun yang belum punya NIM tetap bisa masuk dan bekerja seperti biasa.
- Di **Sertifikat → Panitia**, aplikasi memperingatkan siapa saja yang belum punya NIM. Lengkapi dulu sebelum menerbitkan atau mencetak. Sertifikat tanpa NIM tetap bisa dicetak, hanya baris NIM-nya tidak muncul.
- NIM tercetak di PDF sertifikat panitia, di bawah nama. NIM tidak tampil di halaman cek sertifikat publik.

## D. Mengatur sertifikat di aplikasi

Masuk ke dashboard sebagai Ketua (butuh izin Kegiatan), lalu buka **Sertifikat → Logo & tanda tangan**.

1. **Logo universitas:** logo Universitas Tangerang Raya yang Anda kirim **sudah ikut sebagai bawaan**, jadi tidak perlu diunggah. Unggah hanya bila ingin menggantinya (PNG berlatar transparan lebih baik). Pastikan universitas mengizinkan pemakaian logonya di sertifikat.
2. **Pelaksana:** kalimat "diselenggarakan oleh …". Bawaannya "Mahasiswa Kelas 3A2 Program Studi Teknologi Informasi, Universitas Tangerang Raya".
3. **Penanda tangan 1:** jabatan **Ketua Pelaksana**. Isi **nama** Ketua Pelaksana, dan unggah gambar tanda tangan bila ada.
4. **Penanda tangan 2:** jabatan **Kaprodi Teknologi Informasi**. Nama terisi otomatis dari dosen pengampu (Saryani, S.Kom., M.TI.). **Periksa ejaan dan gelarnya**, ganti bila perlu. Kosongkan nama bila tidak dipakai.
5. Ketuk **Simpan**. Pengaturan ini berlaku untuk sertifikat peserta dan panitia.
6. Lengkapi juga di **Pengaturan**: judul kegiatan dan tanggal pelaksanaan. Selama kosong, sertifikat memakai tulisan "Kegiatan PKM-UNTARA" dan tanggal tidak tampil.

### Cek hasil

- Buka satu sertifikat dan ketuk **PDF**. Periksa: dua logo, kepala "Kelas 3A2 - Program Studi Teknologi Informasi", dua penanda tangan, dan QR di kiri bawah.
- **Cetak satu lembar uji dan pindai QR-nya dengan HP** sebelum mencetak banyak. Bagian ini belum bisa saya uji dari sini.
- Jangan menerbitkan sertifikat sungguhan sebelum nama penanda tangan, judul, dan tanggal final. Nomor yang sudah terbit tidak bisa dipakai ulang. Salah ketik nama penerima diperbaiki dengan mencabut lalu menerbitkan ulang.

---

## E. Bila ada masalah

- **Tampilan atau PDF bermasalah:** di GitHub, buka commit sebelumnya lalu pilih **Revert**. Data tidak terpengaruh.
- **Backend bermasalah:** di Apps Script, **Deploy → Kelola deployment → pensil → pilih versi sebelumnya → Deploy**. Frontend v1.3.2 tetap berjalan dengan backend lama, hanya dialog logo universitas yang tidak tersimpan.
- Pengaturan di Google Sheets (sheet `Settings`) bisa dilihat dan diubah langsung bila perlu. Perubahan lewat `setup` tercatat di sheet audit dengan keterangan `migrasi-1.3.2`.
