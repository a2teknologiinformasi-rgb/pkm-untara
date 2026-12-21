# Skema Database Google Sheets

Dibuat otomatis dari `backend/src/02_Schema.js` dengan `node scripts/gen-schema-doc.js`. Jangan diedit manual.

Satu spreadsheet utama berisi **42 sheet data** + 1 sheet uji (`_PocLog`, boleh dihapus setelah PoC). Spreadsheet dibuat oleh `setup()` di akun Google proyek dan **tidak dibagikan** ke siapa pun.

## Aturan umum

- Identitas baris = kolom `id` (UUID). Nomor baris spreadsheet tidak pernah dipakai sebagai identitas.
- Kolom standar sheet bertanda *umum*: `id`, `created_at`, `created_by`, `updated_at`, `updated_by`, `deleted_at` (soft delete).
- Sheet bertanda *per kegiatan* punya `kegiatan_id` agar sistem bisa dipakai ulang untuk PKM berikutnya.
- Waktu disimpan sebagai teks ISO 8601 UTC (contoh `2026-12-17T03:00:00.000Z`) dan ditampilkan dalam WIB.
- Semua sel berformat teks agar nomor HP dan tanggal tidak diubah otomatis oleh Sheets. Tipe dikonversi oleh `Db` sesuai skema.
- Nilai teks yang diawali `= + - @` diberi awalan `'` untuk mencegah formula injection.
- Nominal uang = bilangan bulat rupiah.
- `setup()` aman dijalankan ulang: sheet yang kurang dibuat, kolom yang kurang ditambah di akhir, tidak ada yang dihapus atau digandakan.

## Ringkasan

| No | Sheet | Kelompok | Umum | Per kegiatan | Fungsi |
| --- | --- | --- | --- | --- | --- |
| 1 | `Settings` | Sistem | - | - | Pengaturan kunci-nilai: identitas sistem, format nomor, daftar kelas/jurusan |
| 2 | `Events` | Sistem | ya | - | Kegiatan PKM. Sistem dapat dipakai ulang untuk kegiatan berikutnya |
| 3 | `Users` | Akun | ya | - | Akun login panitia (hash kata sandi, status, penguncian) |
| 4 | `Sessions` | Akun | - | - | Sesi login. Hanya hash token yang disimpan |
| 5 | `OtpRequests` | Akun | - | - | Permintaan OTP lupa kata sandi. OTP disimpan sebagai hash |
| 6 | `Roles` | Akun | ya | - | Peran dan izin per modul (permissions_json) |
| 7 | `RoleAssignments` | Akun | ya | ya | Penugasan peran ke anggota, termasuk peran Hari-H yang berbatas waktu |
| 8 | `Members` | Panitia | ya | ya | Anggota panitia |
| 9 | `Divisions` | Panitia | ya | ya | Divisi kepanitiaan |
| 10 | `Tasks` | Kerja | ya | ya | Tugas dengan PIC, tenggat, status |
| 11 | `TaskActivity` | Kerja | ya | - | Komentar, perubahan status, lampiran tugas (riwayat) |
| 12 | `Agenda` | Kerja | ya | ya | Rapat dan milestone timeline, termasuk notulen |
| 13 | `CommitteeAttendance` | Kerja | ya | ya | Absensi panitia per agenda |
| 14 | `Rundown` | Kerja | ya | ya | Susunan acara: rencana vs aktual |
| 15 | `Documents` | Dokumen | ya | ya | Surat dan dokumen berkategori |
| 16 | `DocumentRevisions` | Dokumen | ya | - | Riwayat revisi dokumen |
| 17 | `Counters` | Dokumen | - | - | Penomoran otomatis (akun, surat, sertifikat). Diubah hanya di bawah LockService |
| 18 | `Participants` | Peserta | ya | ya | Peserta yang diregistrasi langsung pada Hari-H (simpan = HADIR) |
| 19 | `Contacts` | Operasional | ya | ya | Kontak sekolah mitra, kampus, vendor, narasumber (perizinan & humas) |
| 20 | `ConsumptionItems` | Operasional | ya | ya | Item konsumsi: stok, sasaran, vendor |
| 21 | `ConsumptionDistributions` | Operasional | ya | ya | Catatan penerimaan konsumsi; unik per (item_id, penerima_id) |
| 22 | `Inventory` | Operasional | ya | ya | Inventaris perlengkapan milik dan pinjaman |
| 23 | `Budget` | Keuangan | ya | ya | Anggaran per kategori |
| 24 | `BudgetItems` | Keuangan | ya | ya | Rincian RAB per barang atau jasa (volume x harga satuan), dikelompokkan per kategori anggaran |
| 25 | `Dues` | Keuangan | ya | ya | Kewajiban iuran per anggota |
| 26 | `DuesPayments` | Keuangan | ya | ya | Pembayaran iuran (mendukung bertahap) |
| 27 | `Income` | Keuangan | ya | ya | Pemasukan selain iuran |
| 28 | `Expenses` | Keuangan | ya | ya | Pengeluaran: status pengajuan dan status pembayaran terpisah |
| 29 | `ExpenseApprovals` | Keuangan | ya | - | Riwayat keputusan persetujuan pengeluaran |
| 30 | `Checklist` | Operasional | ya | ya | Checklist hari-H per divisi (H-1, pagi, saat acara, setelah acara) |
| 31 | `Materials` | Edukasi | ya | ya | Materi edukasi |
| 32 | `Questions` | Edukasi | ya | ya | Bank soal (latihan, pre-test, post-test) |
| 33 | `GameSessions` | Edukasi | ya | ya | Sesi game kuis (live/mandiri): PIN, bank soal, status, juara |
| 34 | `GamePlayers` | Edukasi | ya | ya | Pemain dan skor akhir per sesi game (disimpan saat game diakhiri) |
| 35 | `GameAnswers` | Edukasi | ya | ya | Jawaban pemain per soal (pilihan, benar, poin, waktu jawab) |
| 36 | `Media` | Media | ya | ya | Foto/video dokumentasi dengan status izin publikasi |
| 37 | `EvaluationForms` | Evaluasi | ya | ya | Formulir evaluasi peserta dan panitia |
| 38 | `EvaluationResponses` | Evaluasi | ya | ya | Jawaban evaluasi (online, kertas, kios) |
| 39 | `Certificates` | Hasil | ya | ya | Sertifikat: nomor unik, hash kode verifikasi, status |
| 40 | `Reports` | Hasil | ya | ya | Laporan dengan alur persetujuan dan versi |
| 41 | `MessageQueue` | Sistem | - | - | Log/antrean pesan WhatsApp. Isi OTP tidak pernah disimpan |
| 42 | `AuditLogs` | Sistem | - | - | Jejak aktivitas penting |
| 43 | `_PocLog` | Uji | - | - | Catatan uji baca/tulis PoC |

## Kolom per sheet

### Settings

Pengaturan kunci-nilai: identitas sistem, format nomor, daftar kelas/jurusan.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `key` | string |
| `value` | string |
| `scope` | string |
| `updated_at` | string |
| `updated_by` | string |

### Events

Kegiatan PKM. Sistem dapat dipakai ulang untuk kegiatan berikutnya.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `judul` | string |
| `tema` | string |
| `tujuan` | string |
| `tanggal` | string |
| `lokasi` | string |
| `mitra` | string |
| `alamat_mitra` | string |
| `target_peserta` | number |
| `status` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Users

Akun login panitia (hash kata sandi, status, penguncian).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `member_id` | string |
| `phone_e164` | string |
| `nomor_akun` | string |
| `password_hash` | string |
| `salt` | string |
| `iterations` | number |
| `must_change_pw` | bool |
| `temp_pw_expires_at` | string |
| `status` | string |
| `failed_count` | number |
| `locked_until` | string |
| `last_login_at` | string |
| `password_changed_at` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Sessions

Sesi login. Hanya hash token yang disimpan.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `user_id` | string |
| `token_hash` | string |
| `device_label` | string |
| `created_at` | string |
| `last_seen_at` | string |
| `expires_at` | string |
| `revoked_at` | string |

### OtpRequests

Permintaan OTP lupa kata sandi. OTP disimpan sebagai hash.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `phone_e164` | string |
| `user_id` | string |
| `purpose` | string |
| `otp_hash` | string |
| `created_at` | string |
| `expires_at` | string |
| `attempts` | number |
| `used_at` | string |
| `send_status` | string |
| `provider_response` | string |
| `ticket_hash` | string |
| `ticket_expires_at` | string |
| `ticket_used_at` | string |

### Roles

Peran dan izin per modul (permissions_json).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kode` | string |
| `nama` | string |
| `deskripsi` | string |
| `permissions_json` | json |
| `sistem` | bool |
| `sementara` | bool |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### RoleAssignments

Penugasan peran ke anggota, termasuk peran Hari-H yang berbatas waktu.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `member_id` | string |
| `role_id` | string |
| `division_id` | string |
| `berlaku_dari` | string |
| `berlaku_sampai` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Members

Anggota panitia.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `nama` | string |
| `nim` | string |
| `phone_e164` | string |
| `division_id` | string |
| `jabatan` | string |
| `status` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Divisions

Divisi kepanitiaan.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `nama` | string |
| `coordinator_member_id` | string |
| `urutan` | number |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Tasks

Tugas dengan PIC, tenggat, status.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `division_id` | string |
| `judul` | string |
| `deskripsi` | string |
| `pic_member_id` | string |
| `anggota_ids` | json |
| `prioritas` | string |
| `mulai` | string |
| `tenggat` | string |
| `status` | string |
| `source_agenda_id` | string |
| `h_minus` | number |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### TaskActivity

Komentar, perubahan status, lampiran tugas (riwayat).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `task_id` | string |
| `jenis` | string |
| `isi` | string |
| `file_id` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Agenda

Rapat dan milestone timeline, termasuk notulen.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `jenis` | string |
| `judul` | string |
| `deskripsi` | string |
| `mulai` | string |
| `selesai` | string |
| `lokasi` | string |
| `notulen` | string |
| `notulis_member_id` | string |
| `publik` | bool |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### CommitteeAttendance

Absensi panitia per agenda.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `agenda_id` | string |
| `member_id` | string |
| `status` | string |
| `check_in` | string |
| `check_out` | string |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Rundown

Susunan acara: rencana vs aktual.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `urutan` | number |
| `mulai_rencana` | string |
| `selesai_rencana` | string |
| `mulai_aktual` | string |
| `selesai_aktual` | string |
| `agenda` | string |
| `deskripsi` | string |
| `pic_member_id` | string |
| `division_id` | string |
| `lokasi` | string |
| `perlengkapan` | string |
| `catatan_mc` | string |
| `status` | string |
| `publik` | bool |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Documents

Surat dan dokumen berkategori.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `kategori` | string |
| `nama` | string |
| `nomor_surat` | string |
| `tanggal` | string |
| `pengirim` | string |
| `penerima` | string |
| `deskripsi` | string |
| `pic_member_id` | string |
| `status` | string |
| `drive_file_id` | string |
| `versi` | number |
| `publik` | bool |
| `public_file_id` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### DocumentRevisions

Riwayat revisi dokumen.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `document_id` | string |
| `versi` | number |
| `drive_file_id` | string |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Counters

Penomoran otomatis (akun, surat, sertifikat). Diubah hanya di bawah LockService.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `jenis` | string |
| `kategori` | string |
| `tahun` | string |
| `nomor_terakhir` | number |
| `updated_at` | string |

### Participants

Peserta yang diregistrasi langsung pada Hari-H (simpan = HADIR).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `nomor_peserta` | string |
| `nama` | string |
| `nama_normal` | string |
| `kelas` | string |
| `jurusan` | string |
| `registered_at` | string |
| `registered_by` | string |
| `meja` | string |
| `client_request_id` | string |
| `izin_foto` | string |
| `status` | string |
| `flag_ganda` | bool |
| `catatan_koreksi` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Contacts

Kontak sekolah mitra, kampus, vendor, narasumber (perizinan & humas).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `nama` | string |
| `instansi` | string |
| `jabatan` | string |
| `telepon` | string |
| `email` | string |
| `kategori` | string |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### ConsumptionItems

Item konsumsi: stok, sasaran, vendor.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `nama` | string |
| `sasaran` | string |
| `stok` | number |
| `harga` | number |
| `vendor` | string |
| `expense_id` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### ConsumptionDistributions

Catatan penerimaan konsumsi; unik per (item_id, penerima_id).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `item_id` | string |
| `penerima_jenis` | string |
| `penerima_id` | string |
| `diterima_at` | string |
| `petugas_id` | string |
| `client_request_id` | string |
| `konflik` | bool |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Inventory

Inventaris perlengkapan milik dan pinjaman.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `nama` | string |
| `jumlah` | number |
| `sumber` | string |
| `pemilik` | string |
| `kondisi` | string |
| `pic_member_id` | string |
| `status_cek` | string |
| `dipinjam_at` | string |
| `dikembalikan_at` | string |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Budget

Anggaran per kategori.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `kategori` | string |
| `nominal_rencana` | number |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### BudgetItems

Rincian RAB per barang atau jasa (volume x harga satuan), dikelompokkan per kategori anggaran.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `kategori` | string |
| `nama` | string |
| `spesifikasi` | string |
| `volume` | number |
| `satuan` | string |
| `harga_satuan` | number |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Dues

Kewajiban iuran per anggota.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `member_id` | string |
| `nominal_kewajiban` | number |
| `jatuh_tempo` | string |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### DuesPayments

Pembayaran iuran (mendukung bertahap).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `dues_id` | string |
| `tanggal` | string |
| `nominal` | number |
| `metode` | string |
| `akun_kas` | string |
| `bukti_file_id` | string |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Income

Pemasukan selain iuran.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `tanggal` | string |
| `sumber` | string |
| `nominal` | number |
| `keterangan` | string |
| `akun_kas` | string |
| `bukti_file_id` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Expenses

Pengeluaran: status pengajuan dan status pembayaran terpisah.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `tanggal` | string |
| `budget_id` | string |
| `nominal` | number |
| `penerima` | string |
| `division_id` | string |
| `pic_member_id` | string |
| `deskripsi` | string |
| `status_pengajuan` | string |
| `status_pembayaran` | string |
| `akun_kas` | string |
| `bukti_file_ids` | json |
| `reimburse_member_id` | string |
| `dibayar_at` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### ExpenseApprovals

Riwayat keputusan persetujuan pengeluaran.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `expense_id` | string |
| `keputusan` | string |
| `oleh` | string |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Checklist

Checklist hari-H per divisi (H-1, pagi, saat acara, setelah acara).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `fase` | string |
| `division_id` | string |
| `item` | string |
| `urutan` | number |
| `selesai` | bool |
| `selesai_oleh` | string |
| `selesai_at` | string |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Materials

Materi edukasi.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `judul` | string |
| `kategori` | string |
| `urutan` | number |
| `isi` | string |
| `drive_file_id` | string |
| `youtube_url` | string |
| `tujuan` | string |
| `referensi` | string |
| `status_publikasi` | string |
| `public_file_id` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Questions

Bank soal (latihan, pre-test, post-test).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `bank` | string |
| `pertanyaan` | string |
| `opsi_json` | json |
| `kunci` | string |
| `pembahasan` | string |
| `poin` | number |
| `durasi` | number |
| `jenis` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### GameSessions

Sesi game kuis (live/mandiri): PIN, bank soal, status, juara.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `pin` | string |
| `judul` | string |
| `bank` | string |
| `mode` | string |
| `identitas` | string |
| `status` | string |
| `jumlah_soal` | number |
| `durasi` | number |
| `host_member_id` | string |
| `mulai_at` | string |
| `selesai_at` | string |
| `jumlah_pemain` | number |
| `juara_json` | json |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### GamePlayers

Pemain dan skor akhir per sesi game (disimpan saat game diakhiri).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `session_id` | string |
| `player_ref` | string |
| `nama` | string |
| `kelas` | string |
| `nomor_peserta` | string |
| `participant_id` | string |
| `skor` | number |
| `benar` | number |
| `peringkat` | number |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### GameAnswers

Jawaban pemain per soal (pilihan, benar, poin, waktu jawab).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `session_id` | string |
| `player_ref` | string |
| `soal_id` | string |
| `urutan` | number |
| `jawaban` | number |
| `benar` | bool |
| `poin` | number |
| `ms` | number |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Media

Foto/video dokumentasi dengan status izin publikasi.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `album` | string |
| `kategori` | string |
| `drive_file_id` | string |
| `youtube_url` | string |
| `keterangan` | string |
| `tanggal` | string |
| `agenda_id` | string |
| `ada_peserta` | bool |
| `izin_publikasi` | bool |
| `status_publikasi` | string |
| `public_file_id` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### EvaluationForms

Formulir evaluasi peserta dan panitia.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `judul` | string |
| `target` | string |
| `pertanyaan_json` | json |
| `anonim` | bool |
| `buka` | string |
| `tutup` | string |
| `status` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### EvaluationResponses

Jawaban evaluasi (online, kertas, kios).

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `form_id` | string |
| `jawaban_json` | json |
| `sumber` | string |
| `nama_opsional` | string |
| `device_hash` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Certificates

Sertifikat: nomor unik, hash kode verifikasi, status.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `nomor` | string |
| `jenis` | string |
| `penerima_id` | string |
| `nama_tercetak` | string |
| `kode_hash` | string |
| `drive_file_id` | string |
| `status` | string |
| `diterbitkan_at` | string |
| `dicabut_at` | string |
| `alasan_cabut` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### Reports

Laporan dengan alur persetujuan dan versi.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `kegiatan_id` | string |
| `jenis` | string |
| `versi` | number |
| `status` | string |
| `diperiksa_oleh` | string |
| `disetujui_oleh` | string |
| `drive_file_ids` | json |
| `catatan` | string |
| `created_at` | string |
| `created_by` | string |
| `updated_at` | string |
| `updated_by` | string |
| `deleted_at` | string |

### MessageQueue

Log/antrean pesan WhatsApp. Isi OTP tidak pernah disimpan.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `user_id` | string |
| `phone_e164` | string |
| `kanal` | string |
| `tujuan` | string |
| `isi_ringkas` | string |
| `status` | string |
| `percobaan` | number |
| `http_code` | number |
| `respons_provider` | string |
| `created_at` | string |
| `terkirim_at` | string |

### AuditLogs

Jejak aktivitas penting.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `waktu` | string |
| `user_id` | string |
| `nama_user` | string |
| `aksi` | string |
| `tabel` | string |
| `record_id` | string |
| `ringkasan` | string |
| `request_id` | string |

### _PocLog

Catatan uji baca/tulis PoC.

| Kolom | Tipe |
| --- | --- |
| `id` | string |
| `created_at` | string |
| `created_by` | string |
| `catatan` | string |
| `angka` | number |

## Pemetaan nama tabel di prompt pembangunan

| Nama di prompt | Di skema final (Dokumen Induk bagian 12) |
| --- | --- |
| Users | Users |
| Roles | Roles |
| Permissions | Roles.permissions_json + RoleAssignments |
| Activities | Events (kegiatan PKM) |
| Committees | Members |
| Divisions | Divisions |
| Tasks | Tasks + TaskActivity |
| Meetings | Agenda (jenis = rapat) + CommitteeAttendance |
| Documents | Documents + DocumentRevisions |
| Participants | Participants |
| Rundown | Rundown |
| Dues / DuesPayments | Dues / DuesPayments |
| Income / Expenses / Budget | Income / Expenses (+ ExpenseApprovals) / Budget |
| Inventory | Inventory |
| ConsumptionItems / ConsumptionDistributions | sama |
| Evaluations | EvaluationForms + EvaluationResponses |
| Certificates | Certificates |
| AuditLogs | AuditLogs |
| Counters | Counters |
| Settings | Settings |
