/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Bahan kegiatan: cara menjalankan tiap sesi hari-H, kartu dan lembar yang bisa dicetak (A4) atau ditampilkan di layar.
 * Isi kartu, soal, kunci, dan urutan acara DISALIN dari Proposal (Bab V rundown, Lampiran 2). Bagian bertanda "USULAN"
 * tidak ada di proposal dan harus disetujui Ketua atau dosen sebelum dipakai.
 */
import { esc, $ } from '../ui.js';
import { openLampiran, kopLampiran, kakiLampiran, blokTtd } from '../print.js';
import { SOAL_PROPOSAL } from './soal-proposal.js';

const KASUS = [
  ['Seorang siswa mengunggah foto lomba yang ia ikuti', 'Cuma juara tiga, payah banget.'],
  ['Video teman berbicara gugup di depan kelas', 'Haha, kasih tahu semua orang aja biar viral.'],
  ['Unggahan tentang klub olahraga favorit', 'Fans tim itu semuanya norak, jangan berteman.'],
  ['Teman menulis curhat sedih', 'Semangat, kalau mau cerita, aku siap dengar.'],
  ['Seseorang menyebarkan kabar tanpa sumber', 'Nih, kabar penting, langsung sebar ke semua grup!'],
  ['Teman salah menulis jawaban di grup kelas', 'Salah, tapi tidak apa-apa, ini jawaban yang benar menurut buku halaman sekian.']
];
const HOAKS = [
  ['“Minum rebusan daun tertentu tiap pagi menyembuhkan semua penyakit. Sebarkan!”', 'Hoaks: klaim berlebihan, tanpa sumber medis'],
  ['Pengumuman jadwal ujian di akun resmi sekolah, dengan tanggal dan tanda tangan kepala sekolah', 'Fakta bila sama dengan pengumuman di papan atau situs resmi sekolah'],
  ['Foto banjir besar bertuliskan “terjadi hari ini di kota kita”; pencarian gambar menunjukkan foto itu sudah ada bertahun-tahun lalu dari kota lain', 'Hoaks: konteks gambar salah'],
  ['“Klik tautan ini untuk klaim kuota gratis 50 GB. Isi nomor dan kata sandi.”', 'Hoaks (penipuan): meminta data pribadi'],
  ['Berita daring dengan nama penulis, tanggal, kutipan narasumber bernama, dan juga dimuat di dua media lain', 'Fakta: sumber jelas dan ada pembanding'],
  ['Video tokoh terkenal mengatakan hal mengejutkan, gerak bibir janggal, tidak ada di kanal resmi', 'Perlu dicek: kemungkinan rekayasa'],
  ['Tangkapan layar percakapan yang menyebut siswa tertentu akan dikeluarkan, tanpa sumber', 'Tidak terverifikasi: tanyakan ke pihak sekolah'],
  ['“Jika tidak disebar ke 10 orang, akunmu akan diblokir.”', 'Hoaks: pesan berantai yang memaksa']
];
const HKB = [
  ['Mencari informasi untuk tugas sekolah di internet', 'H', 'hak memperoleh informasi'],
  ['Meminta izin sebelum membagikan foto teman', 'K', 'menghormati hak orang lain'],
  ['Menyampaikan pendapat dengan sopan di kolom komentar', 'H', 'hak berpendapat'],
  ['Menulis hinaan terhadap seseorang karena tidak suka', 'B', 'melanggar batas'],
  ['Mengecek kabar sebelum membagikannya', 'K', 'kewajiban'],
  ['Menyebarkan alamat rumah seseorang tanpa izin', 'B', 'melanggar privasi dan batas']
];
const HKB_NAMA = { H: 'Hak', K: 'Kewajiban', B: 'Batas (dilanggar)' };
const EMPAT = ['Apakah ini benar?', 'Apakah ini perlu?', 'Apakah ini baik?', 'Apakah saya rela bila dibaca oleh orang yang saya maksud, orang tua, dan guru?'];
const LIMA = ['Baca sampai habis', 'Lihat sumbernya', 'Bandingkan dengan sumber lain', 'Periksa gambarnya', 'Tahan diri sebelum membagikan'];
const IKRAR = ['Saya akan berpikir dulu sebelum mengirim atau berkomentar.', 'Saya akan memeriksa kabar sebelum membagikannya.', 'Saya akan menghormati hak dan privasi orang lain di dunia maya.'];

const li = (a) => `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
const ol = (a) => `<ol>${a.map((x) => `<li>${x}</li>`).join('')}</ol>`;
const btn = (kind, key, label, cls = 'secondary') => `<button class="btn ${cls} small" type="button" data-${kind}="${key}">${esc(label)}</button>`;

/* Sesi hari-H, urut sesuai rundown proposal (Tabel 15). */
const SESI = [
  { waktu: '07.30–08.10', judul: 'Registrasi dan pre-test', petugas: 'Registrasi, Operator acara',
    isi: `<p>Peserta duduk berkelompok, didaftar, lalu mengerjakan pre-test di ponsel sendiri.</p>
      ${ol(['Sekali saja sebelum hari-H: Game & undian > tombol <strong>Isi 12 soal dari proposal</strong>. Pemateri mencocokkan soal 9, 10, dan 12 dengan teks resmi UUD 1945.',
        'Game & undian > Jenis game <strong>Pre-test</strong> > Buat game & buka layar. Layar depan menampilkan PIN dan kode QR.',
        'Peserta membuka situs (pindai QR) > Main game > isi PIN dan <strong>nomor peserta</strong> (contoh A-012, muncul di layar registrasi setelah Simpan) > mengerjakan sendiri-sendiri.',
        'Selesai: Game > Riwayat > Hasil lengkap. Nilai pre-test tersimpan per peserta.'])}
      <p class="small muted">Soal dan kunci sama dengan post-test, urutan diacak. Tidak ada hadiah di pre-test dan post-test. Bila internet bermasalah: cetak lembar soal cadangan di bawah.</p>`,
    cetak: [['tes', 'Soal cadangan di kertas'], ['kunci-tes', 'Kunci jawaban']], layar: [['soal', 'Tampilkan soal di layar']] },
  { waktu: '08.10–08.30', judul: 'Pembukaan', petugas: 'MC',
    isi: `<p>Urutan menurut proposal:</p>${ol(['MC membuka dan memandu doa.', 'Sambutan Ketua Pelaksana.', 'Sambutan pihak sekolah.', 'Sambutan dosen pengampu.', 'MC mengantar ke Materi 1.'])}
      <p class="small muted">Teks sambutan disiapkan masing-masing pembicara. Proposal tidak memuat naskah MC.</p>` },
  { waktu: '08.30–09.00', judul: 'Materi 1: Santun (Pancasila dan etika bermedia digital)', petugas: 'Pemateri 1',
    isi: `<p>Slide ada di Mode proyektor (PPT 1). Empat pertanyaan sebelum mengirim:</p>${li(EMPAT)}` },
  { waktu: '09.00–09.40', judul: 'Simulasi komentar (40 menit)', petugas: 'Fasilitator, MC, Pemateri 1',
    isi: `<p><strong>Tujuan:</strong> peserta menilai komentar di dunia maya: pantas atau tidak, apa nilai Pancasilanya, dan bagaimana versi yang lebih baik.</p>
      ${ol(['<strong>5 menit</strong>: pemateri menjelaskan cara kerja. Tampilkan kartu kasus di layar satu per satu.', '<strong>15 menit</strong>: tiap kelompok mendapat satu kartu kasus (dari enam) dan mengisi lembar kerja: (1) pantas atau tidak, (2) alasan dan nilai Pancasila yang dijaga atau dilanggar, (3) versi komentar yang lebih baik.', '<strong>12 menit</strong>: lima kelompok presentasi (MC mengundi), maksimal 2 menit per kelompok.', '<strong>8 menit</strong>: Pemateri 1 menanggapi.'])}
      <p class="small muted">Semua kasus fiktif dan tanpa nama. Fasilitator tidak menyalahkan siswa. Cetak: satu set kartu (digunting) dan satu lembar kerja per kelompok (10 lembar).</p>`,
    cetak: [['kasus', 'Kartu kasus (6)'], ['kerja', 'Lembar kerja kelompok']], layar: [['kasus', 'Tampilkan kartu di layar']] },
  { waktu: '09.40–09.55', judul: 'Ice breaking dan jeda', petugas: 'Acara; Konsumsi membagikan minum',
    isi: `<div class="alert warn small">USULAN: proposal hanya menulis "permainan singkat, minum" dan tidak merinci permainannya. Pilihan berikut belum disetujui; Divisi Acara dan Ketua memilih satu.</div>
      ${ol(['<strong>Berdiri-duduk benar atau salah</strong>: MC membacakan pernyataan tentang kebiasaan bermedia digital. Benar = berdiri, salah = duduk. Tanpa alat.', '<strong>Sambung kata</strong>: kelompok bergantian menyebut kata yang berkaitan dengan "santun". Kelompok yang macet gugur.', '<strong>Tebak gaya</strong>: perwakilan kelompok memperagakan perilaku baik di dunia maya tanpa bersuara, kelompoknya menebak.'])}
      <p class="small muted">Hadiah ice breaking tidak ada di RAB proposal (hanya hadiah game 10 x Rp20.000). Putuskan: tanpa hadiah (tepuk tangan), atau ambil dari dana tak terduga. Bila internet bermasalah, ice breaking menggantikan game cerdas cermat.</p>` },
  { waktu: '09.55–10.25', judul: 'Materi 2: Cerdas (hoaks dan cek fakta)', petugas: 'Pemateri 2',
    isi: `<p>Slide: PPT 2. Lima langkah cek fakta:</p>${ol(LIMA.map(esc))}
      <p class="small muted">Alat bantu: pencarian gambar terbalik, TurnBackHoax, CekFakta.com, dan situs resmi instansi. Pemateri memeriksa situs masih aktif beberapa hari sebelum acara.</p>` },
  { waktu: '10.25–11.00', judul: 'Praktik cek fakta (35 menit)', petugas: 'Fasilitator, Pemateri 2',
    isi: `<p><strong>Tujuan:</strong> peserta memakai lima langkah untuk menilai kabar.</p>
      ${ol(['Tiap kelompok mendapat <strong>tiga kartu</strong> "Hoaks atau Fakta?" (dari delapan).', 'Kelompok memeriksa tiap kartu dengan lima langkah dan menulis jawabannya: Hoaks, Fakta, atau Perlu dicek, beserta alasannya.', 'Beberapa kelompok menyampaikan hasil. Pemateri 2 membuka kunci dan menanggapi.'])}
      <p class="small muted">Kunci jawaban ada di lembar fasilitator (jangan dibagikan ke peserta). Dokumentasi memotret.</p>`,
    cetak: [['hoaks', 'Kartu hoaks atau fakta (8)'], ['kunci-hoaks', 'Kunci untuk fasilitator']], layar: [['hoaks', 'Tampilkan kartu di layar']] },
  { waktu: '12.00–12.30', judul: 'Materi 3: Bertanggung jawab (hak dan kewajiban)', petugas: 'Pemateri 3',
    isi: '<p>Slide: PPT 3. Hak dan kewajiban menurut UUD 1945, batas hukum secara garis besar, cara melapor, peran warga muda.</p>' },
  { waktu: '12.30–12.50', judul: 'Diskusi singkat: kartu H, K, B', petugas: 'Pemateri 3, fasilitator',
    isi: `<p>Satu situasi ditampilkan, kelompok berunding <strong>15 detik</strong>, lalu semua mengangkat kartu: <strong>H</strong> (hak), <strong>K</strong> (kewajiban), atau <strong>B</strong> (batas dilanggar). Ada enam situasi.</p>
      <p class="small muted">Cetak satu set kartu H, K, B per kelompok (10 set) dan kartu situasi untuk pemandu. Jawaban muncul setelah tombol "Tampilkan jawaban".</p>`,
    cetak: [['hkb', 'Kartu H, K, B (angkat)'], ['kunci-hkb', 'Situasi dan jawaban']], layar: [['hkb', 'Tampilkan situasi di layar']] },
  { waktu: '12.50–13.20', judul: 'Game cerdas cermat', petugas: 'Operator, MC',
    isi: `<p>Mode Live, 10 soal, 20 detik per soal, pemain masuk dengan PIN dan nama panggilan.</p>
      ${ol(['Materi dan kuis > Bank soal: buat bank "Cerdas Cermat" dari bahan materi (proposal tidak memuat soalnya). Pakai jenis <strong>Pre-test</strong> agar soal dan kunci tidak tampil di situs publik.', 'Game & undian > Jenis game <strong>Cerdas cermat</strong> > Buat game & buka layar.', 'Tampilkan layar depan: PIN dan QR. Mulai saat peserta sudah masuk.', 'Juara papan peringkat menerima hadiah (RAB: hadiah game 10 buah x Rp20.000).'])}` },
  { waktu: '13.20–14.00', judul: 'Aksi nyata: poster, kartu ikrar, ikrar bersama', petugas: 'Fasilitator, Perlengkapan, MC',
    isi: `<p>Urutan: poster kelompok <strong>20 menit</strong>, kartu ikrar <strong>5 menit</strong>, ikrar bersama <strong>5 menit</strong>, melihat poster kelompok lain <strong>10 menit</strong>.</p>
      <p><strong>Murah dan mudah:</strong> poster cukup satu lembar HVS per kelompok (sesuai RAB: 150 lembar HVS dan 30 pulpen), tanpa spidol warna. Isinya satu slogan dan tiga kalimat pesan; menggambar tidak wajib. Lembar pesan berbingkai di bawah boleh dicetak hitam putih untuk kelompok yang bingung memulai.</p>
      <div class="alert warn small">USULAN: proposal tidak memuat naskah ikrar. Naskah pada kartu ikrar adalah <strong>draf</strong> dari empat pertanyaan dan lima langkah materi. Ketua atau dosen perlu menyetujui sebelum dicetak. Kartu ikrar sukarela dan tidak dinilai.</div>
      <p class="small muted">Poster dan kartu ikrar diserahkan kepada sekolah sebagai luaran kegiatan.</p>`,
    cetak: [['pesan', 'Lembar pesan kelompok'], ['ikrar', 'Kartu ikrar (draf)']] },
  { waktu: '14.00–14.30', judul: 'Post-test dan evaluasi', petugas: 'Operator, Sekretariat',
    isi: `${ol(['Game & undian > Jenis game <strong>Post-test</strong> (soal sama dengan pre-test) > Buat game. Peserta masuk dengan PIN dan nomor peserta yang sama seperti pre-test.', 'Setelah selesai, Sekretariat membagikan tautan atau QR evaluasi (buka formulir Evaluasi lebih dulu di menu Evaluasi).', 'Perbandingan nilai pre-test dan post-test per peserta: menu Game & undian > kartu "Bandingkan pre-test dan post-test" (bisa dicetak).'])}
      <p class="small muted">Tidak ada hadiah di post-test. Sertifikat tidak dibagikan pada hari kegiatan; sertifikat PDF diterbitkan setelah kehadiran diverifikasi.</p>`,
    cetak: [['tes', 'Soal cadangan di kertas'], ['kunci-tes', 'Kunci jawaban']] },
  { waktu: '14.30–14.50', judul: 'Penutup', petugas: 'MC, Ketua Pelaksana, Dokumentasi',
    isi: `${ol(['Pengumuman juara game dan penyerahan hadiah.', 'Penyerahan plakat kenang-kenangan kepada sekolah (RAB: Rp100.000, disiapkan Perlengkapan).', 'Ketua Pelaksana menutup.', 'Foto bersama.'])}`,
    cetak: [['piagam', 'Piagam terima kasih untuk sekolah (draf)']] }
];

const HADIAH = [
  ['Pre-test', 'Tidak ada', 'Tidak ada di proposal'],
  ['Ice breaking', 'Belum ditetapkan', 'Tidak ada di RAB. Putuskan: tanpa hadiah atau dari dana tak terduga'],
  ['Game cerdas cermat', '10 hadiah sederhana', 'RAB item 11: 10 x Rp20.000 = Rp200.000'],
  ['Post-test', 'Tidak ada', 'Tidak ada di proposal'],
  ['Kenang-kenangan sekolah', '1 plakat', 'RAB item 12: Rp100.000'],
  ['Peserta', 'Sertifikat PDF', 'Diterbitkan lewat aplikasi setelah acara, bukan dibagikan hari-H']
];

/* ------------------------------------------------------------------ layar penuh, satu kartu per halaman */
function stage(judul, items) {
  document.querySelectorAll('.bk-stage').forEach((e) => e.remove());
  let i = 0; let buka = false;
  const el = document.createElement('div');
  el.className = 'bk-stage'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', judul);
  el.innerHTML = `<div class="bk-bar"><strong>${esc(judul)}</strong><span class="bk-n" id="bk-n"></span><span class="spacer"></span>
    <button class="btn secondary small" type="button" data-prev>Sebelumnya</button><button class="btn small" type="button" data-next>Berikutnya</button><button class="btn ghost small" type="button" data-x>Tutup</button></div>
    <div class="bk-body"><div class="bk-card-big" id="bk-c"></div></div><div class="bk-foot"><button class="btn accent" type="button" data-jawab>Tampilkan jawaban</button><span class="small">Tombol panah kiri/kanan, J = jawaban, Esc = tutup</span></div>`;
  document.body.appendChild(el);
  const draw = () => {
    const it = items[i];
    $('#bk-n', el).textContent = `${i + 1} / ${items.length}`;
    $('#bk-c', el).innerHTML = `<div class="bk-no">${esc(it.no)}</div><div class="bk-q">${it.q}</div>${it.sub ? `<div class="bk-sub">${it.sub}</div>` : ''}<div class="bk-a ${buka ? '' : 'hidden'}">${it.a || ''}</div>`;
    el.querySelector('[data-jawab]').classList.toggle('hidden', !items[i].a);
  };
  const go = (d) => { i = Math.min(items.length - 1, Math.max(0, i + d)); buka = false; draw(); };
  const jawab = () => { buka = !buka; $('.bk-a', el).classList.toggle('hidden', !buka); };
  const tutup = () => { document.removeEventListener('keydown', onKey); el.remove(); };
  const onKey = (e) => { if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'j' || e.key === 'J') jawab(); else if (e.key === 'Escape') tutup(); };
  document.addEventListener('keydown', onKey);
  el.addEventListener('click', (e) => { if (e.target.closest('[data-next]')) go(1); else if (e.target.closest('[data-prev]')) go(-1); else if (e.target.closest('[data-jawab]')) jawab(); else if (e.target.closest('[data-x]')) tutup(); });
  draw();
  if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
}

const LAYAR = {
  kasus: () => stage('Simulasi komentar: pantas atau tidak?', KASUS.map(([s, k], n) => ({ no: 'Kasus ' + (n + 1), q: esc(s), sub: 'Komentar: “' + esc(k) + '”' }))),
  hoaks: () => stage('Hoaks atau Fakta?', HOAKS.map(([k, j], n) => ({ no: 'Kartu ' + (n + 1), q: esc(k), a: esc(j) }))),
  hkb: () => stage('Hak, kewajiban, atau batas?', HKB.map(([s, h, a], n) => ({ no: 'Situasi ' + (n + 1) + ' · berunding 15 detik', q: esc(s), a: `<strong>${esc(h)}</strong>: ${esc(HKB_NAMA[h])} (${esc(a)})` }))),
  soal: () => stage('Soal pre-test dan post-test', SOAL_PROPOSAL.map((s, n) => ({ no: 'Soal ' + (n + 1), q: esc(s.pertanyaan), sub: ol(s.opsi_json.map(esc)), a: `Kunci: pilihan ${s.kunci}. ${esc(s.opsi_json[s.kunci - 1])}` })))
};

/* ------------------------------------------------------------------ lampiran cetak */
const kartu = (isi, kecil = '') => `<div class="bk-kartu"><div>${isi}</div>${kecil ? `<div class="bk-kecil">${kecil}</div>` : ''}</div>`;
const halaman = (html) => `<div class="bk-page">${html}</div>`;

const CETAK = {
  kasus: { title: 'Kartu kasus simulasi', build: async () => `${await kopLampiran({ judul: 'Kartu Kasus Simulasi Komentar', sub: '' })}
    <p class="lamp-note">Gunting sepanjang garis putus-putus. Semua contoh fiktif, tanpa nama atau akun nyata. Sumber: Proposal, Lampiran 2 bagian A.</p>
    <div class="bk-grid">${KASUS.map(([s, k], n) => kartu(`<div class="bk-no">Kasus ${n + 1}</div><p><strong>Situasi:</strong> ${esc(s)}</p><p><strong>Komentar:</strong> “${esc(k)}”</p>`, 'Pantas atau tidak?')).join('')}</div>${kakiLampiran('Proposal Lampiran 2A')}` },
  kerja: { title: 'Lembar kerja kelompok', build: async () => `${await kopLampiran({ judul: 'Lembar Kerja Simulasi Komentar' })}
    <p>Kelompok: ……………… &nbsp; Kasus nomor: ……… &nbsp; Juru bicara: ………………………………</p>
    <h3>1. Apakah komentar itu pantas? (lingkari)</h3><p>Pantas &nbsp;&nbsp; / &nbsp;&nbsp; Tidak pantas</p>
    <h3>2. Alasan, dan nilai Pancasila yang dijaga atau dilanggar</h3><div class="bk-garis"></div><div class="bk-garis"></div><div class="bk-garis"></div>
    <h3>3. Tulis versi komentar yang lebih baik</h3><div class="bk-garis"></div><div class="bk-garis"></div>
    <p class="lamp-note">Waktu diskusi 15 menit. Presentasi maksimal 2 menit per kelompok.</p>${kakiLampiran('Proposal Lampiran 2A')}` },
  hoaks: { title: 'Kartu Hoaks atau Fakta', build: async () => `${await kopLampiran({ judul: 'Kartu "Hoaks atau Fakta?"' })}
    <p class="lamp-note">Tanpa kunci, aman dibagikan ke peserta. Tiap kelompok memeriksa tiga kartu dengan lima langkah cek fakta. Sumber: Proposal, Lampiran 2 bagian B.</p>
    <div class="bk-grid">${HOAKS.map(([k], n) => kartu(`<div class="bk-no">Kartu ${n + 1}</div><p>${esc(k)}</p>`, 'Hoaks / Fakta / Perlu dicek? Alasan: ……………………')).join('')}</div>
    <h3>Lima langkah cek fakta</h3>${ol(LIMA.map(esc))}${kakiLampiran('Proposal Lampiran 2B')}` },
  'kunci-hoaks': { title: 'Kunci kartu Hoaks atau Fakta', build: async () => `${await kopLampiran({ judul: 'Kunci Kartu Hoaks atau Fakta (khusus fasilitator)' })}
    <table class="lamp"><thead><tr><th>No</th><th>Isi kartu</th><th>Jawaban dan alasan</th></tr></thead><tbody>${HOAKS.map(([k, j], n) => `<tr><td class="c">${n + 1}</td><td>${esc(k)}</td><td>${esc(j)}</td></tr>`).join('')}</tbody></table>${kakiLampiran('Proposal Lampiran 2B')}` },
  hkb: { title: 'Kartu H, K, B', build: async () => `${await kopLampiran({ judul: 'Kartu Angkat H, K, B' })}
    <p class="lamp-note">Satu set tiga kartu per kelompok. Halaman ini memuat 2 set; cetak 5 lembar untuk 10 kelompok.</p>
    <div class="bk-grid tiga">${[0, 1].map(() => ['H', 'K', 'B'].map((k) => `<div class="bk-kartu besar"><div class="bk-huruf">${k}</div><div class="bk-kecil">${esc(HKB_NAMA[k])}</div></div>`).join('')).join('')}</div>${kakiLampiran('Proposal Lampiran 2C')}` },
  'kunci-hkb': { title: 'Situasi dan jawaban H, K, B', build: async () => `${await kopLampiran({ judul: 'Situasi Kartu H, K, B (untuk pemandu)' })}
    <p class="lamp-note">Kelompok berunding 15 detik lalu mengangkat kartu. Sumber: Proposal, Lampiran 2 bagian C.</p>
    <table class="lamp"><thead><tr><th>No</th><th>Situasi</th><th>Jawaban</th></tr></thead><tbody>${HKB.map(([s, h, a], n) => `<tr><td class="c">${n + 1}</td><td>${esc(s)}</td><td>${esc(h)} (${esc(a)})</td></tr>`).join('')}</tbody></table>${kakiLampiran('Proposal Lampiran 2C')}` },
  tes: { title: 'Soal cadangan di kertas', build: async () => `${await kopLampiran({ judul: 'Soal Pre-test / Post-test (cadangan kertas)' })}
    <p>Nama: ………………………………… &nbsp; Kelas: ………… &nbsp; Nomor peserta: ………… &nbsp; (lingkari) Pre-test / Post-test</p>
    <ol class="bk-soal">${SOAL_PROPOSAL.map((s) => `<li><p>${esc(s.pertanyaan)}</p>${ol(s.opsi_json.map(esc)).replace('<ol>', '<ol type="A">')}</li>`).join('')}</ol>
    <p class="lamp-note">Dipakai bila internet sekolah bermasalah. Nilai diketik manual ke Sheets. Soal 9, 10, dan 12 wajib dicocokkan dengan teks resmi UUD 1945 sebelum dipakai.</p>${kakiLampiran('Proposal Lampiran 2D')}` },
  'kunci-tes': { title: 'Kunci pre-test dan post-test', build: async () => `${await kopLampiran({ judul: 'Kunci Jawaban Pre-test dan Post-test (khusus panitia)' })}
    <table class="lamp"><thead><tr><th>No</th><th>Kunci</th><th>Jawaban benar</th></tr></thead><tbody>${SOAL_PROPOSAL.map((s, n) => `<tr><td class="c">${n + 1}</td><td class="c">${s.kunci}</td><td>${esc(s.opsi_json[s.kunci - 1])}</td></tr>`).join('')}</tbody></table>${kakiLampiran('Proposal Lampiran 2D')}` },
  pesan: { title: 'Lembar pesan kelompok', build: async () => `${await kopLampiran({ judul: 'Lembar Pesan Kelompok (pengganti poster berwarna)' })}
    <p>Kelompok: ………………… &nbsp; Anggota: ……………………………………………………………</p>
    <div class="bk-bingkai"><div class="bk-kecil">Slogan kelompok (satu kalimat)</div><div class="bk-garis"></div><div class="bk-kecil">Tiga pesan untuk teman-teman di dunia maya</div><div class="bk-garis"></div><div class="bk-garis"></div><div class="bk-garis"></div><div class="bk-garis"></div><div class="bk-kecil">Gambar atau simbol (tidak wajib)</div><div class="bk-kotak"></div></div>
    <p class="lamp-note">Alternatif hemat: dicetak hitam putih di HVS, diisi dengan pulpen. Poster tetap satu lembar per kelompok sesuai proposal.</p>${kakiLampiran('')}` },
  ikrar: { title: 'Kartu ikrar (draf)', build: async () => `${await kopLampiran({ judul: 'Kartu Ikrar (DRAF, belum disetujui)' })}
    <p class="lamp-note">DRAF usulan: naskah tidak ada di proposal. Setujui dulu dengan Ketua atau dosen. Gunting tiap kartu. Ikrar bersifat sukarela dan tidak dinilai.</p>
    <div class="bk-grid">${[0, 1, 2, 3, 4, 5].map(() => kartu(`<div class="bk-no">Ikrar Santun dan Cerdas di Dunia Maya</div>${ol(IKRAR.map(esc))}<p>Nama: ………………………… Kelas: ………</p><p>Tanda tangan: …………………</p>`)).join('')}</div>${kakiLampiran('Draf usulan')}` },
  piagam: { title: 'Piagam terima kasih (draf)', build: async () => `${await kopLampiran({ judul: 'Piagam Ucapan Terima Kasih (DRAF)' })}
    <div class="bk-piagam"><p>Dengan penuh rasa terima kasih, panitia mengucapkan terima kasih kepada</p><h2>SMKS Gyokai Kompeten Indonesia</h2><p>atas dukungan dan kerja sama dalam kegiatan Sosialisasi dan Edukasi Bermedia Digital Santun dan Cerdas Berlandaskan Pancasila.</p></div>
    <p class="lamp-note">Draf usulan, belum ada di proposal. Plakat fisik tercantum di RAB (Rp100.000); piagam ini dapat ditempel pada plakat atau diserahkan bersama.</p>${await blokTtd({ peran: 'sekretaris' })}${kakiLampiran('Draf usulan')}` }
};

export function bahan(main) {
  main.innerHTML = `<div class="page-head"><div><h1>Bahan kegiatan</h1><p class="muted small">Cara menjalankan tiap sesi hari-H, lengkap dengan kartu yang bisa dicetak atau ditampilkan di layar. Isi kartu dan soal disalin dari Proposal.</p></div></div>
    <div class="alert info small">Tombol <strong>Cetak</strong> membuka pratinjau kertas A4 (bisa Simpan sebagai PDF). <strong>Tampilkan di layar</strong> membuka kartu satu per satu untuk proyektor. Bagian bertanda <strong>USULAN</strong> belum ada di proposal.</div>
    ${SESI.map((s, n) => `<details class="bk-sesi" ${n === 0 ? 'open' : ''}><summary><span class="bk-waktu">${esc(s.waktu)}</span><strong>${esc(s.judul)}</strong></summary>
      <div class="bk-isi">${s.isi}<p class="small muted mb-0">Petugas: ${esc(s.petugas)}</p>
      ${(s.cetak || s.layar) ? `<div class="btn-row">${(s.layar || []).map(([k, l]) => btn('layar', k, l, '')).join('')}${(s.cetak || []).map(([k, l]) => btn('cetak', k, 'Cetak: ' + l)).join('')}</div>` : ''}</div></details>`).join('')}
    <section class="card"><h2>Hadiah dan kenang-kenangan</h2><div class="table-wrap"><table class="data"><thead><tr><th>Sesi</th><th>Hadiah</th><th>Keterangan</th></tr></thead><tbody>${HADIAH.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="small muted mb-0">Rincian harga ada di Keuangan > RAB. Pre-test dan post-test memang tidak berhadiah; hadiah hanya di game, dan ice breaking perlu keputusan.</p></section>`;
  main.onclick = (e) => {
    const l = e.target.closest('[data-layar]'); if (l) return LAYAR[l.dataset.layar]();
    const c = e.target.closest('[data-cetak]'); if (c) { const d = CETAK[c.dataset.cetak]; openLampiran({ title: d.title, build: d.build }); }
  };
}
