/** Dua belas soal pre-test dan post-test: disalin dari Proposal Lampiran 2 bagian D (Tabel 24). Soal 9, 10, 12 wajib dicocokkan pemateri dengan teks resmi UUD 1945. */
export const BANK_PRE_POST = 'Pre-test dan Post-test';
export const SOAL_PROPOSAL = [
  ['Sila Pancasila yang paling berkaitan dengan sikap tidak merendahkan orang lain di kolom komentar adalah…', ['Sila pertama', 'Sila kedua', 'Sila keempat', 'Sila kelima'], 2],
  ['Manakah yang termasuk kritik yang baik?', ['“Kamu tidak berbakat.”', '“Hapus saja akunmu.”', '“Warna posternya kurang kontras, mungkin bisa dibuat lebih gelap.”', '“Cuma segitu?”'], 3],
  ['Sebelum mengunggah foto teman yang sedang tertawa lepas, yang paling tepat adalah…', ['Meminta izin temannya', 'Langsung unggah karena lucu', 'Unggah lalu hapus kalau protes', 'Unggah dengan akun palsu'], 1],
  ['Jejak digital adalah…', ['Bekas jari di layar', 'Daftar teman', 'Riwayat baterai', 'Rekam jejak unggahan dan aktivitas kita yang bisa tersimpan lama'], 4],
  ['Ciri kabar yang patut dicurigai adalah…', ['Ada nama penulis dan tanggal', 'Judul provokatif dan meminta disebarkan ke banyak orang', 'Mencantumkan sumber resmi', 'Sama dengan beberapa media tepercaya'], 2],
  ['Kamu menerima pesan “Sebarkan! Besok listrik padam seluruh kota” tanpa sumber. Tindakan pertama yang tepat adalah…', ['Langsung menyebarkan', 'Membalas dengan marah', 'Memeriksa ke sumber resmi sebelum membagikan', 'Menyebarkan agar aman'], 3],
  ['Cara memeriksa apakah sebuah foto pernah dipakai di konteks lain adalah…', ['Pencarian gambar terbalik', 'Memperbesar gambar', 'Mengubah warna', 'Menanyakan ke teman'], 1],
  ['Perbedaan misinformasi dan disinformasi yang benar adalah…', ['Keduanya sama', 'Misinformasi selalu benar', 'Disinformasi hanya ada di televisi', 'Misinformasi: salah dan disebar tanpa sengaja; disinformasi: sengaja untuk menipu'], 4],
  ['UUD 1945 pasal berapa yang menjamin hak berkomunikasi dan memperoleh informasi?', ['Pasal 31', 'Pasal 33', 'Pasal 28F', 'Pasal 7'], 3],
  ['Salah satu kewajiban warga negara di ruang digital adalah…', ['Menulis apa saja asal anonim', 'Menghormati hak dan privasi orang lain', 'Menyebar data pribadi bila itu fakta', 'Membalas hinaan dengan hinaan'], 2],
  ['Kamu menerima pesan bernada ancaman. Langkah yang tepat adalah…', ['Membalas lebih kasar', 'Menghapus semua bukti', 'Menyebarkannya ke grup', 'Menyimpan tangkapan layar, tidak membalas kasar, melapor ke platform dan guru BK atau orang tua'], 4],
  ['Pernyataan yang benar tentang kebebasan berpendapat adalah…', ['Dijamin, tetapi dibatasi kewajiban menghormati hak orang lain dan aturan hukum', 'Tidak ada batas', 'Hanya untuk orang dewasa', 'Hanya untuk media resmi'], 1]
].map(([pertanyaan, opsi_json, kunci]) => ({ bank: BANK_PRE_POST, jenis: 'Pre-test', pertanyaan, opsi_json, kunci, poin: 10, durasi: 30 }));
