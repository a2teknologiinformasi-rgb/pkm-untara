/**
 * 16_Entities.js — Definisi entitas yang dikelola lewat mesin CRUD.
 * Field `list: true` ditampilkan di daftar frontend. Pilihan (options) adalah
 * kategori/status dari Dokumen Induk, bukan data kegiatan.
 */

var TASK_STATUS = ['Belum dimulai', 'Sedang dikerjakan', 'Menunggu pemeriksaan', 'Perlu revisi', 'Selesai', 'Dibatalkan'];
var DOC_STATUS = ['Konsep', 'Diperiksa', 'Perlu revisi', 'Disetujui', 'Dikirim', 'Diterima', 'Selesai'];
var DOC_KATEGORI = ['Proposal', 'Surat permohonan izin', 'Surat pengantar', 'Surat balasan', 'Surat tugas', 'Surat undangan',
  'Surat pemberitahuan', 'Notulen rapat', 'Dokumen pendukung', 'Laporan', 'Lainnya'];
var MEDIA_KATEGORI = ['Rapat', 'Persiapan', 'Koordinasi', 'Perizinan', 'Registrasi', 'Pembukaan', 'Materi', 'Permainan',
  'Penutupan', 'Foto bersama', 'Evaluasi'];
var AKUN_KAS = ['Tunai', 'Rekening Bendahara', 'E-wallet'];

/** Hanya Admin atau Editor Publikasi yang boleh menerbitkan konten publik. */
function requirePublisher(ctx) {
  if (!Perm.isSuper(ctx) && !Perm.has(ctx.perms, 'publikasi', ['K'])) {
    throw new AppError('FORBIDDEN', 'Hanya Admin atau Editor Publikasi yang boleh menerbitkan ke situs publik.');
  }
}

function minutesOf(hhmm) {
  if (!hhmm) return null;
  var p = String(hhmm).split(':');
  return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
}

defineEntity('divisi', {
  sheet: 'Divisions', modul: 'struktur', label: 'Divisi', divisionField: 'id',
  fields: {
    nama: { label: 'Nama divisi', required: true, max: 80, list: true },
    coordinator_member_id: { type: 'ref', ref: 'members', label: 'Koordinator', list: true },
    urutan: { type: 'number', label: 'Urutan tampil', min: 0, def: 99 },
    catatan: { type: 'longtext', label: 'Catatan ruang kerja divisi' }
  },
  sort: function (a, b) { return (a.urutan || 0) - (b.urutan || 0); },
  beforeDelete: function (ctx, row) {
    var used = Db.where('Members', function (m) { return m.division_id === row.id; }).length;
    if (used) throw new AppError('CONFLICT', 'Divisi masih punya ' + used + ' anggota. Pindahkan anggota terlebih dahulu.');
  }
});

defineEntity('tugas', {
  sheet: 'Tasks', modul: 'tugas', label: 'Tugas', ownerField: 'pic_member_id', divisionField: 'division_id',
  readScope: { S: 'own', D: 'division' }, selfFields: ['status'], deleteLevels: ['D'], writeLevels: ['K', 'D', 'S'],
  fields: {
    judul: { label: 'Judul tugas', required: true, max: 150, list: true },
    deskripsi: { type: 'longtext', label: 'Deskripsi' },
    division_id: { type: 'ref', ref: 'divisions', label: 'Divisi', list: true },
    pic_member_id: { type: 'ref', ref: 'members', label: 'PIC', list: true },
    prioritas: { type: 'enum', options: ['Rendah', 'Sedang', 'Tinggi'], label: 'Prioritas', def: 'Sedang', list: true },
    mulai: { type: 'date', label: 'Tanggal mulai' },
    tenggat: { type: 'date', label: 'Tenggat', list: true },
    status: { type: 'enum', options: TASK_STATUS, label: 'Status', def: 'Belum dimulai', list: true },
    h_minus: { type: 'number', label: 'H-minus (hari sebelum acara)', min: 0, hint: 'Isi untuk tugas template; tenggat dihitung otomatis dari tanggal acara.' }
  },
  sort: function (a, b) { return String(a.tenggat || '9999') < String(b.tenggat || '9999') ? -1 : 1; },
  beforeSave: function (ctx, data, existing) {
    var tanggal = Settings.map().tanggal_kegiatan;
    if (data.h_minus && !data.tenggat && tanggal) {
      data.tenggat = Util.ymdAddDays(tanggal, -data.h_minus);
    }
  },
  afterSave: function (ctx, saved, existing) {
    if (!existing) Tasks.activity(ctx, saved.id, 'dibuat', 'Tugas dibuat');
    else if (existing.status !== saved.status) Tasks.activity(ctx, saved.id, 'status', existing.status + ' → ' + saved.status);
    else Tasks.activity(ctx, saved.id, 'ubah', 'Detail tugas diubah');
  },
  decorate: function (rows) {
    var today = Dashboard.todayYmd();
    return rows.map(function (r) {
      r._terlambat = !!(r.tenggat && r.tenggat < today && r.status !== 'Selesai' && r.status !== 'Dibatalkan');
      return r;
    });
  }
});

defineEntity('agenda', {
  sheet: 'Agenda', modul: 'agenda', label: 'Agenda & rapat',
  fields: {
    jenis: { type: 'enum', options: ['Rapat', 'Persiapan', 'Pelaksanaan', 'Evaluasi', 'Milestone', 'Lainnya'], label: 'Jenis', def: 'Rapat', list: true },
    judul: { label: 'Judul', required: true, max: 150, list: true },
    deskripsi: { type: 'longtext', label: 'Deskripsi' },
    mulai: { type: 'datetime', label: 'Mulai', required: true, list: true },
    selesai: { type: 'datetime', label: 'Selesai' },
    lokasi: { label: 'Lokasi', max: 150, list: true },
    notulen: { type: 'longtext', label: 'Notulen', max: 20000, hint: 'Baris yang diawali "TL:" bisa dijadikan tugas tindak lanjut.' },
    notulis_member_id: { type: 'ref', ref: 'members', label: 'Notulis' },
    publik: { type: 'bool', label: 'Tampilkan di situs publik (Informasi Kegiatan)' }
  },
  sort: function (a, b) { return String(a.mulai) < String(b.mulai) ? -1 : 1; },
  beforeSave: function (ctx, data, existing) {
    if (data.publik && (!existing || !existing.publik)) requirePublisher(ctx);
  }
});

defineEntity('rundown', {
  sheet: 'Rundown', modul: 'rundown', label: 'Rundown', divisionField: 'division_id', deleteLevels: ['D'],
  fields: {
    urutan: { type: 'number', label: 'Urutan', min: 0, hint: 'Kosongkan: diurutkan otomatis menurut jam mulai.' },
    mulai_rencana: { type: 'time', label: 'Mulai (rencana)', required: true, list: true },
    selesai_rencana: { type: 'time', label: 'Selesai (rencana)', required: true, list: true },
    agenda: { label: 'Agenda', required: true, max: 150, list: true },
    deskripsi: { type: 'longtext', label: 'Deskripsi' },
    pic_member_id: { type: 'ref', ref: 'members', label: 'PIC', list: true },
    division_id: { type: 'ref', ref: 'divisions', label: 'Divisi' },
    lokasi: { label: 'Lokasi', max: 120 },
    perlengkapan: { type: 'longtext', label: 'Perlengkapan', max: 1000 },
    catatan_mc: { type: 'longtext', label: 'Naskah/catatan MC', max: 5000 },
    status: { type: 'enum', options: ['Belum', 'Berjalan', 'Selesai', 'Dibatalkan'], label: 'Status', def: 'Belum', list: true },
    mulai_aktual: { type: 'time', label: 'Mulai (aktual)' },
    selesai_aktual: { type: 'time', label: 'Selesai (aktual)' },
    publik: { type: 'bool', label: 'Tampilkan di situs publik' }
  },
  sort: function (a, b) {
    var ma = minutesOf(a.mulai_rencana), mb = minutesOf(b.mulai_rencana);
    if (ma !== mb) return ma - mb;
    return (a.urutan || 0) - (b.urutan || 0);
  },
  beforeSave: function (ctx, data, existing) {
    var s = data.mulai_rencana || (existing && existing.mulai_rencana);
    var e = data.selesai_rencana || (existing && existing.selesai_rencana);
    if (s && e && minutesOf(e) <= minutesOf(s)) throw new AppError('BAD_REQUEST', 'Jam selesai harus setelah jam mulai.');
    if (data.publik && (!existing || !existing.publik)) requirePublisher(ctx);
  },
  decorate: function (rows) {
    var active = rows.filter(function (r) { return r.status !== 'Dibatalkan'; });
    return rows.map(function (r) {
      var s = minutesOf(r.mulai_rencana), e = minutesOf(r.selesai_rencana);
      r._durasi = s !== null && e !== null ? e - s : null;
      if (r.mulai_aktual && r.selesai_aktual) r._durasiAktual = minutesOf(r.selesai_aktual) - minutesOf(r.mulai_aktual);
      r._bentrok = r.status === 'Dibatalkan' ? [] : active.filter(function (o) {
        if (o.id === r.id) return false;
        var os = minutesOf(o.mulai_rencana), oe = minutesOf(o.selesai_rencana);
        return s < oe && os < e;
      }).map(function (o) { return o.agenda; });
      return r;
    });
  }
});

defineEntity('dokumen', {
  sheet: 'Documents', modul: 'dokumen', label: 'Surat & dokumen', ownerField: 'pic_member_id', deleteLevels: ['D'],
  fields: {
    kategori: { type: 'enum', options: DOC_KATEGORI, label: 'Kategori', required: true, list: true },
    nama: { label: 'Nama dokumen', required: true, max: 200, list: true },
    nomor_surat: { label: 'Nomor surat', max: 120, list: true, hint: 'Kosongkan lalu tekan "Buat nomor" untuk penomoran otomatis.' },
    tanggal: { type: 'date', label: 'Tanggal', list: true },
    pengirim: { label: 'Pengirim', max: 150 },
    penerima: { label: 'Penerima', max: 150 },
    deskripsi: { type: 'longtext', label: 'Deskripsi' },
    pic_member_id: { type: 'ref', ref: 'members', label: 'PIC' },
    status: { type: 'enum', options: DOC_STATUS, label: 'Status', def: 'Konsep', list: true },
    drive_file_id: { type: 'file', label: 'Berkas (PDF/DOCX)' },
    versi: { type: 'number', label: 'Versi', readonly: true },
    publik: { type: 'bool', label: 'Terbitkan di situs publik (hanya laporan yang disetujui)' }
  },
  sort: function (a, b) { return String(a.tanggal || '') < String(b.tanggal || '') ? 1 : -1; },
  beforeSave: function (ctx, data, existing) {
    if (data.drive_file_id && (!existing || existing.drive_file_id !== data.drive_file_id)) {
      data.versi = (existing && existing.versi ? existing.versi : 0) + 1;
    }
    if (data.publik && (!existing || !existing.publik)) {
      requirePublisher(ctx);
      var st = data.status || (existing && existing.status);
      if (['Disetujui', 'Selesai'].indexOf(st) === -1) throw new AppError('BAD_REQUEST', 'Hanya dokumen berstatus Disetujui/Selesai yang boleh dipublikasikan.');
      var fileId = data.drive_file_id || (existing && existing.drive_file_id);
      if (fileId) data.public_file_id = Files.publish(fileId);
    }
  },
  afterSave: function (ctx, saved, existing) {
    if (saved.drive_file_id && (!existing || existing.drive_file_id !== saved.drive_file_id)) {
      Db.insert('DocumentRevisions', { document_id: saved.id, versi: saved.versi || 1, drive_file_id: saved.drive_file_id, catatan: 'Berkas diunggah' }, ctx.user.id);
    }
  }
});

defineEntity('kontak', {
  sheet: 'Contacts', modul: 'dokumen', label: 'Kontak mitra', deleteLevels: ['D'],
  fields: {
    nama: { label: 'Nama', required: true, max: 120, list: true },
    instansi: { label: 'Instansi', max: 150, list: true },
    jabatan: { label: 'Jabatan', max: 100 },
    telepon: { label: 'Telepon', max: 30, list: true },
    email: { label: 'Email', max: 120 },
    kategori: { type: 'enum', options: ['Sekolah mitra', 'Kampus', 'Vendor', 'Narasumber', 'Lainnya'], label: 'Kategori', def: 'Sekolah mitra', list: true },
    catatan: { type: 'longtext', label: 'Catatan komunikasi' }
  }
});

defineEntity('inventaris', {
  sheet: 'Inventory', modul: 'operasional', label: 'Inventaris & perlengkapan', ownerField: 'pic_member_id', deleteLevels: ['D'],
  fields: {
    nama: { label: 'Nama barang', required: true, max: 150, list: true },
    jumlah: { type: 'number', label: 'Jumlah', min: 0, def: 1, list: true },
    sumber: { type: 'enum', options: ['Milik panitia', 'Pinjam', 'Beli'], label: 'Sumber', def: 'Pinjam', list: true },
    pemilik: { label: 'Pemilik/peminjam dari', max: 150 },
    kondisi: { type: 'enum', options: ['Baik', 'Rusak ringan', 'Rusak berat'], label: 'Kondisi', def: 'Baik' },
    pic_member_id: { type: 'ref', ref: 'members', label: 'PIC', list: true },
    status_cek: { type: 'enum', options: ['Belum dicek', 'Siap', 'Dipinjam', 'Dikembalikan', 'Hilang'], label: 'Status', def: 'Belum dicek', list: true },
    dipinjam_at: { type: 'date', label: 'Tanggal dipinjam' },
    dikembalikan_at: { type: 'date', label: 'Tanggal dikembalikan' },
    catatan: { type: 'longtext', label: 'Catatan' }
  }
});

defineEntity('anggaran', {
  sheet: 'Budget', modul: 'keuangan', label: 'Anggaran', writeLevels: ['K'],
  readScope: { A: 'all' },
  fields: {
    kategori: { label: 'Kategori', required: true, max: 80, list: true },
    nominal_rencana: { type: 'number', label: 'Nominal rencana (Rp)', required: true, min: 0, list: true },
    catatan: { type: 'longtext', label: 'Catatan' }
  }
});

var RAB_KATEGORI = ['A. Konsumsi', 'B. Perlengkapan kegiatan', 'C. Cetak bahan kegiatan', 'D. Teknis dan pendukung', 'E. Dana tak terduga'];

defineEntity('rab', {
  sheet: 'BudgetItems', modul: 'keuangan', label: 'Rincian RAB', writeLevels: ['K'],
  readScope: { A: 'all' },
  fields: {
    kategori: { type: 'enum', options: RAB_KATEGORI, label: 'Kategori', required: true, list: true },
    nama: { label: 'Nama kebutuhan', required: true, max: 120, list: true },
    spesifikasi: { label: 'Spesifikasi', max: 200 },
    volume: { type: 'number', label: 'Volume', required: true, min: 0, list: true },
    satuan: { label: 'Satuan', required: true, max: 30, list: true },
    harga_satuan: { type: 'number', label: 'Harga satuan (Rp)', required: true, min: 0, list: true },
    catatan: { type: 'longtext', label: 'Catatan (misalnya sumber harga atau nomor nota)' }
  }
});

defineEntity('pemasukan', {
  sheet: 'Income', modul: 'keuangan', label: 'Pemasukan lain', writeLevels: ['K'],
  fields: {
    tanggal: { type: 'date', label: 'Tanggal', required: true, list: true },
    sumber: { label: 'Sumber', required: true, max: 150, list: true },
    nominal: { type: 'number', label: 'Nominal (Rp)', required: true, min: 1, list: true },
    keterangan: { type: 'longtext', label: 'Keterangan' },
    akun_kas: { type: 'enum', options: AKUN_KAS, label: 'Akun kas', def: 'Tunai', list: true },
    bukti_file_id: { type: 'file', label: 'Bukti penerimaan' }
  },
  sort: function (a, b) { return String(a.tanggal) < String(b.tanggal) ? 1 : -1; }
});

defineEntity('iuran', {
  sheet: 'Dues', modul: 'keuangan', label: 'Kewajiban iuran', writeLevels: ['K'], ownerField: 'member_id',
  readScope: { A: 'own' },
  fields: {
    member_id: { type: 'ref', ref: 'members', label: 'Anggota', required: true, list: true },
    nominal_kewajiban: { type: 'number', label: 'Nominal kewajiban (Rp)', required: true, min: 0, list: true },
    jatuh_tempo: { type: 'date', label: 'Jatuh tempo', list: true },
    catatan: { type: 'longtext', label: 'Catatan' }
  },
  beforeSave: function (ctx, data, existing) {
    var mid = data.member_id || (existing && existing.member_id);
    var dup = Crud.activeRows({ sheet: 'Dues' }).filter(function (d) { return d.member_id === mid && (!existing || d.id !== existing.id); });
    if (dup.length) throw new AppError('CONFLICT', 'Anggota ini sudah punya data kewajiban iuran.');
  },
  beforeDelete: function (ctx, row) {
    if (Db.where('DuesPayments', function (p) { return p.dues_id === row.id; }).length) {
      throw new AppError('CONFLICT', 'Sudah ada pembayaran. Hapus pembayaran terlebih dahulu.');
    }
  },
  decorate: function (rows) { return Finance.decorateDues(rows); }
});

defineEntity('bayar_iuran', {
  sheet: 'DuesPayments', modul: 'keuangan', label: 'Pembayaran iuran', writeLevels: ['K'],
  readScope: { A: 'own' },
  ownFn: function (ctx, row) { var d = Db.byId('Dues', row.dues_id); return !!(d && ctx.member && d.member_id === ctx.member.id); },
  fields: {
    dues_id: { type: 'ref', ref: 'dues', label: 'Kewajiban iuran', required: true, list: true },
    tanggal: { type: 'date', label: 'Tanggal bayar', required: true, list: true },
    nominal: { type: 'number', label: 'Nominal (Rp)', required: true, min: 1, list: true },
    metode: { type: 'enum', options: ['Tunai', 'Transfer', 'E-wallet'], label: 'Metode', def: 'Tunai', list: true },
    akun_kas: { type: 'enum', options: AKUN_KAS, label: 'Masuk ke akun kas', def: 'Tunai' },
    bukti_file_id: { type: 'file', label: 'Bukti pembayaran' },
    catatan: { label: 'Catatan', max: 300 }
  },
  sort: function (a, b) { return String(a.tanggal) < String(b.tanggal) ? 1 : -1; },
  decorate: function (rows) {
    var dues = {}; Db.all('Dues').forEach(function (d) { dues[d.id] = d; });
    var members = {}; Db.all('Members').forEach(function (m) { members[m.id] = m.nama; });
    return rows.map(function (r) { var d = dues[r.dues_id]; r._anggota = d ? members[d.member_id] || '' : ''; return r; });
  }
});

defineEntity('pengeluaran', {
  sheet: 'Expenses', modul: 'keuangan', label: 'Pengeluaran', writeLevels: ['K', 'A'], deleteLevels: ['A'],
  ownerField: 'pic_member_id', readScope: { A: 'own' },
  editableByOwner: function (row) { return ['Draf', 'Perlu revisi'].indexOf(row.status_pengajuan) !== -1; },
  fields: {
    tanggal: { type: 'date', label: 'Tanggal', required: true, list: true },
    budget_id: { type: 'ref', ref: 'budget', label: 'Kategori anggaran', list: true },
    nominal: { type: 'number', label: 'Nominal (Rp)', required: true, min: 1, list: true },
    penerima: { label: 'Toko/penerima', required: true, max: 150, list: true },
    division_id: { type: 'ref', ref: 'divisions', label: 'Divisi pengaju' },
    pic_member_id: { type: 'ref', ref: 'members', label: 'PIC' },
    deskripsi: { type: 'longtext', label: 'Nama kebutuhan & deskripsi', required: true },
    akun_kas: { type: 'enum', options: AKUN_KAS, label: 'Dibayar dari akun kas', def: 'Tunai' },
    bukti_file_ids: { type: 'files', label: 'Nota/kuitansi/bukti transfer' },
    reimburse_member_id: { type: 'ref', ref: 'members', label: 'Reimburse ke anggota (jika memakai uang pribadi)' },
    status_pengajuan: { type: 'enum', options: ['Draf', 'Diajukan', 'Diverifikasi', 'Disetujui', 'Ditolak', 'Perlu revisi'], label: 'Status pengajuan', readonly: true, list: true },
    status_pembayaran: { type: 'enum', options: ['Belum dibayar', 'Dibayar', 'Dibatalkan'], label: 'Status pembayaran', readonly: true, list: true }
  },
  sort: function (a, b) { return String(a.tanggal) < String(b.tanggal) ? 1 : -1; },
  beforeSave: function (ctx, data, existing) {
    if (!existing) {
      data.status_pengajuan = 'Draf';
      data.status_pembayaran = 'Belum dibayar';
      if (!data.pic_member_id && ctx.member) data.pic_member_id = ctx.member.id;
    } else if (existing.status_pembayaran === 'Dibayar') {
      throw new AppError('CONFLICT', 'Pengeluaran yang sudah dibayar tidak bisa diubah. Buat catatan koreksi.');
    }
  },
  beforeDelete: function (ctx, row) {
    if (row.status_pembayaran === 'Dibayar') throw new AppError('CONFLICT', 'Pengeluaran yang sudah dibayar tidak bisa dihapus.');
  }
});

defineEntity('konsumsi_item', {
  sheet: 'ConsumptionItems', modul: 'konsumsi', label: 'Item konsumsi', deleteLevels: ['D'],
  fields: {
    nama: { label: 'Nama konsumsi', required: true, max: 100, list: true },
    sasaran: { type: 'enum', options: ['Peserta', 'Panitia', 'Peserta dan panitia'], label: 'Untuk', def: 'Peserta dan panitia', list: true },
    stok: { type: 'number', label: 'Jumlah pesanan/stok', required: true, min: 0, list: true },
    harga: { type: 'number', label: 'Harga satuan (Rp)', min: 0, list: true },
    vendor: { label: 'Vendor', max: 150 },
    expense_id: { label: 'Kode pengeluaran terkait (opsional)', max: 60 }
  },
  beforeDelete: function (ctx, row) {
    if (Db.where('ConsumptionDistributions', function (x) { return x.item_id === row.id; }).length) {
      throw new AppError('CONFLICT', 'Item sudah dibagikan; tidak bisa dihapus.');
    }
  }
});

defineEntity('materi', {
  sheet: 'Materials', modul: 'materi', label: 'Materi edukasi', deleteLevels: ['D'],
  readScope: { S: 'all' }, createLevels: ['S'], writeLevels: ['K', 'D', 'S'],
  fields: {
    judul: { label: 'Judul', required: true, max: 200, list: true },
    kategori: { label: 'Kategori', max: 80, list: true },
    urutan: { type: 'number', label: 'Urutan', min: 0, def: 99 },
    tujuan: { type: 'longtext', label: 'Tujuan pembelajaran' },
    isi: { type: 'longtext', label: 'Isi materi (teks)', max: 30000 },
    drive_file_id: { type: 'file', label: 'Berkas PDF/PPT/infografis' },
    youtube_url: { type: 'url', youtube: true, label: 'Video YouTube' },
    referensi: { type: 'longtext', label: 'Referensi' },
    status_publikasi: { type: 'enum', options: ['Draf', 'Diajukan', 'Publik'], label: 'Status', def: 'Draf', list: true }
  },
  sort: function (a, b) { return (a.urutan || 0) - (b.urutan || 0); },
  beforeSave: function (ctx, data, existing) {
    if (data.status_publikasi === 'Publik' && (!existing || existing.status_publikasi !== 'Publik')) {
      requirePublisher(ctx);
      var fid = data.drive_file_id || (existing && existing.drive_file_id);
      if (fid) data.public_file_id = Files.publish(fid);
    }
  }
});

defineEntity('soal', {
  sheet: 'Questions', modul: 'materi', label: 'Bank soal', deleteLevels: ['D'],
  fields: {
    bank: { label: 'Nama bank soal', required: true, max: 80, def: 'Latihan', list: true },
    jenis: { type: 'enum', options: ['Latihan', 'Pre-test', 'Post-test'], label: 'Jenis', def: 'Latihan', list: true },
    pertanyaan: { type: 'longtext', label: 'Pertanyaan', required: true, max: 1000, list: true },
    opsi_json: { type: 'lines', label: 'Pilihan jawaban (satu per baris, 2–6 pilihan)', required: true },
    kunci: { type: 'number', label: 'Nomor jawaban benar (1 = pilihan pertama)', required: true, min: 1, max: 6 },
    pembahasan: { type: 'longtext', label: 'Pembahasan' },
    poin: { type: 'number', label: 'Poin', min: 0, def: 10 },
    durasi: { type: 'number', label: 'Durasi (detik)', min: 0, def: 30 }
  },
  beforeSave: function (ctx, data, existing) {
    var opsi = data.opsi_json || (existing && existing.opsi_json) || [];
    if (opsi.length < 2 || opsi.length > 6) throw new AppError('BAD_REQUEST', 'Isi 2 sampai 6 pilihan jawaban.');
    var k = data.kunci || (existing && Number(existing.kunci));
    if (k > opsi.length) throw new AppError('BAD_REQUEST', 'Nomor jawaban benar melebihi jumlah pilihan.');
    if (data.kunci) data.kunci = String(data.kunci);
  }
});

defineEntity('dokumentasi', {
  sheet: 'Media', modul: 'materi', label: 'Dokumentasi', deleteLevels: ['D'],
  createLevels: ['S'], writeLevels: ['K', 'D', 'S'], readScope: { S: 'all' },
  fields: {
    album: { label: 'Album', max: 100, list: true },
    kategori: { type: 'enum', options: MEDIA_KATEGORI, label: 'Kategori', def: 'Persiapan', list: true },
    drive_file_id: { type: 'file', label: 'Foto', hint: 'Foto dikompres otomatis sebelum diunggah. Video besar unggah ke YouTube (tidak publik).' },
    youtube_url: { type: 'url', youtube: true, label: 'Video YouTube' },
    keterangan: { label: 'Keterangan', max: 300, list: true },
    tanggal: { type: 'date', label: 'Tanggal', list: true },
    agenda_id: { type: 'ref', ref: 'agenda', label: 'Agenda terkait' },
    ada_peserta: { type: 'bool', label: 'Ada wajah peserta (siswa) di foto' },
    izin_publikasi: { type: 'bool', label: 'Sudah ada izin publikasi dari sekolah/wali' },
    status_publikasi: { type: 'enum', options: ['Internal', 'Diajukan', 'Publik'], label: 'Status', def: 'Internal', list: true }
  },
  sort: function (a, b) { return String(a.tanggal || '') < String(b.tanggal || '') ? 1 : -1; },
  beforeSave: function (ctx, data, existing) {
    var merged = {};
    if (existing) Object.keys(existing).forEach(function (k) { merged[k] = existing[k]; });
    Object.keys(data).forEach(function (k) { merged[k] = data[k]; });
    if (merged.status_publikasi === 'Publik' && (!existing || existing.status_publikasi !== 'Publik')) {
      requirePublisher(ctx);
      if (merged.ada_peserta && !merged.izin_publikasi) {
        throw new AppError('BAD_REQUEST', 'Foto berisi peserta hanya boleh dipublikasikan bila sudah ada izin publikasi.');
      }
      if (merged.drive_file_id) data.public_file_id = Files.publish(merged.drive_file_id);
    }
  }
});

defineEntity('form_evaluasi', {
  sheet: 'EvaluationForms', modul: 'evaluasi', label: 'Formulir evaluasi',
  fields: {
    judul: { label: 'Judul formulir', required: true, max: 150, list: true },
    target: { type: 'enum', options: ['Peserta', 'Panitia'], label: 'Untuk', def: 'Peserta', list: true },
    pertanyaan_json: { type: 'json', label: 'Pertanyaan', hint: 'Diatur dari halaman Evaluasi.' },
    anonim: { type: 'bool', label: 'Anonim (nama tidak wajib)', def: true },
    buka: { type: 'datetime', label: 'Dibuka mulai' },
    tutup: { type: 'datetime', label: 'Ditutup pada' },
    status: { type: 'enum', options: ['Draf', 'Dibuka', 'Ditutup'], label: 'Status', def: 'Draf', list: true }
  },
  beforeSave: function (ctx, data, existing) {
    var q = data.pertanyaan_json || (existing && existing.pertanyaan_json);
    if (q) Evaluation.validateQuestions(q);
  }
});
