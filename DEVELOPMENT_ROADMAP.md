# Roadmap Pembangunan

Mengikuti Dokumen Induk bagian 16. Semua tahap pembangunan sudah dikodekan (v1.0.0, game di v1.1.0) agar cukup satu kali deploy. Gerbang yang tersisa adalah **pembuktian di Google sungguhan dan di iPhone**.

| Tahap | Isi | Kode | Gerbang pembuktian |
| --- | --- | --- | --- |
| 0 | Pemeriksaan lingkungan, struktur, dokumen | Selesai | – |
| 1 | Proof of concept (Uji Sistem 1–10) | Selesai | Uji 1–7, 9, 10 lulus di Google; uji 8 setelah MPWA |
| 2 | Database, login, hak akses, akun, beranda, backup harian | Selesai | Panitia mulai memakai sistem |
| 3 | Kepanitiaan: struktur, tugas, agenda, notulen → tindak lanjut, pengingat, eskalasi, absensi | Selesai | Tugas & rapat dikelola di sistem |
| 4 | Administrasi & keuangan, ekspor | Selesai | Kesiapan H-14 terbaca |
| 5 | Operasional: rundown, perlengkapan, kontak, konsumsi, dokumentasi | Selesai | – |
| 6 | Registrasi Hari-H + antrean offline | Selesai | **Gladi H-3 di iPhone (Mode Pesawat)** |
| 7 | Distribusi konsumsi | Selesai | Gladi H-3 |
| 8 | Materi, kuis, **game live/mandiri + papan peringkat**, permainan latihan, roda undian, evaluasi, sertifikat + verifikasi | Selesai | Cetak contoh & pindai QR; game dengan banyak HP saat gladi |
| 9 | Laporan & arsip | Selesai | Ekspor PDF/DOCX/XLSX di Google |

## Urutan kerja berikutnya

1. Deploy dan Uji Sistem (`PANDUAN_DEPLOY.md` bagian 1–6); kirim hasil.
2. Perbaiki apa pun yang gagal di lingkungan Google (rilis 1.0.x).
3. MPWA (bagian 7), iterasi PBKDF2.
4. Isi data kegiatan, akun panitia, daftar periksa modul (bagian 8), gladi H-3 (bagian 9).

## Ide setelah 1.0 (tidak wajib)

- Impor daftar peserta dari Excel sekolah (opsional, bila sekolah memberi data).
- Halaman statistik publik setelah kegiatan (jumlah peserta per kelas, tanpa nama).
- Mode kios evaluasi dengan pengatur waktu otomatis kembali ke awal.
