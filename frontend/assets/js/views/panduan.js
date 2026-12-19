/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/** Panduan singkat per peran di dalam aplikasi. Peran milik pengguna dibuka lebih dulu. Menu yang disebut sesuai menu sebenarnya. */
import { esc } from '../ui.js';

const P = [
  { kode: 'ketua', nama: 'Ketua / Ketua Pelaksana', tugas: 'Memimpin, memutuskan, memastikan semua divisi bergerak.',
    langkah: ['Beranda: lihat kartu "Perlu tindakan" dan kesiapan.', 'Tugas: pastikan setiap tugas punya PIC (tekan "Isi tugas otomatis" sekali bila masih kosong).', 'Keuangan > Pengeluaran: tekan "Putuskan" pada pengajuan yang sudah diverifikasi Bendahara.', 'Siaga hari-H > Kesiapan: tindak lanjuti semua butir merah sebelum rapat final.', 'Laporan & arsip: setujui laporan yang sudah diperiksa.'] },
  { kode: 'wakil', nama: 'Wakil Ketua', tugas: 'Memantau semua modul dan membantu Ketua.',
    langkah: ['Pantau Tugas, Agenda, dan Rundown.', 'Gunakan Siaga hari-H > Checklist untuk memeriksa kemajuan tiap divisi.'] },
  { kode: 'sekretariat', nama: 'Sekretariat', tugas: 'Data panitia, surat, agenda, evaluasi, sertifikat, laporan.',
    langkah: ['Pengguna: lengkapi nama, NIM, jabatan, dan divisi semua panitia.', 'Dokumen cetak: surat izin, undangan, berita acara, dan daftar hadir.', 'Agenda: catat rapat dan notulen; baris "TL:" bisa dijadikan tugas.', 'Setelah acara: buka Evaluasi, terbitkan Sertifikat, susun Laporan akhir (Dokumen cetak > Kerangka laporan akhir).'] },
  { kode: 'bendahara', nama: 'Bendahara', tugas: 'Mencatat uang masuk, memverifikasi dan membayar pengeluaran.',
    langkah: ['Keuangan > Iuran: "Isi untuk semua anggota", lalu catat setiap pembayaran.', 'Pengeluaran: verifikasi pengajuan, tunggu persetujuan Ketua, bayar, unggah nota.', 'Rekonsiliasi saldo sebelum dan sesudah acara.'] },
  { kode: 'koordinator', nama: 'Koordinator Divisi', tugas: 'Mengatur tugas dan data divisi sendiri.',
    langkah: ['Tugas: tetapkan PIC dan pantau status tugas divisi.', 'Siaga hari-H > Checklist: pilih divisi Anda dan pastikan semua butirnya tercentang.', 'Perlengkapan/konsumsi: tekan "Jadikan tugas" agar tiap barang punya penanggung jawab.'] },
  { kode: 'anggota', nama: 'Anggota Panitia', tugas: 'Mengerjakan tugas sendiri dan mengikuti informasi.',
    langkah: ['Tugas: buka tugas Anda, ubah status saat mulai dan selesai.', 'Keuangan > Iuran saya: lihat kewajiban iuran Anda.', 'Siaga hari-H > Checklist: centang butir yang sudah Anda selesaikan.'] },
  { kode: 'petugas_registrasi', nama: 'Petugas Registrasi (hari-H)', tugas: 'Mendaftarkan peserta di meja registrasi.',
    langkah: ['Registrasi peserta: isi nama, kelas, jurusan, lalu Simpan = HADIR dan nomor peserta muncul.', 'Tanpa sinyal pun data tersimpan di HP dan terkirim saat online (jangan menutup aplikasi sebelum muncul tanda terkirim).'] },
  { kode: 'petugas_konsumsi', nama: 'Petugas Konsumsi (hari-H)', tugas: 'Mencatat penerima konsumsi.',
    langkah: ['Konsumsi: pilih item, cari peserta atau panitia, tekan terima. Satu orang hanya bisa menerima sekali.'] },
  { kode: 'operator_acara', nama: 'Operator Acara / MC (hari-H)', tugas: 'Menjalankan rundown, proyektor, dan game.',
    langkah: ['Rundown: catat waktu mulai dan selesai aktual.', 'Mode proyektor: buka dari laptop sebelum acara (slide tersimpan di perangkat); panah/spasi untuk maju, B layar hitam.', 'Game & undian: Buat game, tampilkan layar depan, peserta masuk cukup dengan PIN dan nama.'] },
  { kode: 'editor_publikasi', nama: 'Editor Publikasi', tugas: 'Menyetujui materi dan dokumentasi yang tampil di situs publik.',
    langkah: ['Materi & kuis / Dokumentasi: ubah status ke Publik hanya bila isi sudah benar.', 'Foto yang memuat peserta wajib punya izin publikasi dari sekolah/wali.'] },
  { kode: 'admin', nama: 'Admin Sistem', tugas: 'Akun pengguna, pengaturan sistem, audit, uji.',
    langkah: ['Pengguna: buat akun dan atur peran; jangan membagikan sandi lewat obrolan.', 'Pengaturan: isi identitas kegiatan dan penanda tangan.', 'Uji sistem: jalankan sebelum hari-H (uji nomor 5 dan 8 mengunggah berkas dan mengirim pesan WhatsApp).', 'Siapkan minimal satu akun cadangan berwenang.'] }
];

export function panduan(main, ctx) {
  const mine = new Set(((ctx.user && ctx.user.roles) || []).map((r) => r.kode));
  const urut = P.slice().sort((a, b) => (mine.has(b.kode) ? 1 : 0) - (mine.has(a.kode) ? 1 : 0));
  main.innerHTML = `<div class="page-head"><div><h1>Panduan</h1><p class="muted small">Ringkasan tugas dan langkah untuk tiap peran. Peran Anda dibuka lebih dulu.</p></div></div>
    <div class="alert info small">Tiap menu punya kotak "Cara memakai" di bagian atas. Bila ragu, tanyakan ke Ketua atau Admin Sistem.</div>
    ${urut.map((r) => `<details class="howto" ${mine.has(r.kode) ? 'open' : ''}><summary><strong>${esc(r.nama)}</strong>${mine.has(r.kode) ? ' · peran Anda' : ''}</summary>
      <p class="small">${esc(r.tugas)}</p><ol class="small">${r.langkah.map((l) => `<li>${esc(l)}</li>`).join('')}</ol></details>`).join('')}`;
}
