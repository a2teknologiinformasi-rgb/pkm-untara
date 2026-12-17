/**
 * 14_Setup.js — Fungsi yang dijalankan pemilik proyek dari editor Apps Script.
 *
 *   setup()               Siapkan spreadsheet, folder Drive, pepper, skema, peran, pengaturan,
 *                         kegiatan aktif, divisi awal, dan akun Admin pertama. Aman diulang.
 *   cekStatus()           Tampilkan status konfigurasi di log.
 *   resetSandiAdmin()     Pemulihan darurat: kata sandi awal baru untuk ADMIN_PHONE.
 *   pasangTrigger()       Pasang ulang trigger backup 01.00 dan ringkasan WA 07.00 WIB.
 *   backupSekarang()      Buat salinan spreadsheet ke folder Backup sekarang.
 *
 * Sebelum setup() pertama kali, isi Script Properties:
 *   ADMIN_PHONE  nomor WhatsApp Ketua/Admin (contoh 081234567890)
 *   ADMIN_NAME   nama lengkap Ketua/Admin
 */

/** Divisi yang direncanakan (Dokumen Induk bagian 5). Bisa diubah kapan saja. */
var INITIAL_DIVISIONS = ['Ketua dan Wakil Ketua', 'Sekretariat', 'Bendahara', 'Acara', 'Materi dan Edukasi',
  'Perizinan dan Humas', 'Operasional dan Perlengkapan', 'Dokumentasi dan Publikasi', 'Konsumsi dan Logistik'];

function setup() {
  var report = Setup.run();
  Logger.log(JSON.stringify(report.summary, null, 2));
  if (report.adminTempPassword) {
    Logger.log('==================================================');
    Logger.log('AKUN ADMIN PERTAMA DIBUAT');
    Logger.log('Nomor login : ' + report.adminPhone);
    Logger.log('Kata sandi awal (sekali tampil, wajib diganti saat login pertama): ' + report.adminTempPassword);
    Logger.log('==================================================');
  }
  return report.summary;
}

/** Pasang ulang trigger backup harian dan ringkasan harian. */
function pasangTrigger() {
  Logger.log(Setup.installTriggers());
}

/** Jalankan backup sekarang (uji backup dan pemulihan). */
function backupSekarang() {
  var r = withLock(function () { return Jobs.backup(); });
  Logger.log('Backup dibuat: ' + r.name + ' (disimpan ' + r.disimpan + ', dibuang ' + r.dibuang + ')');
}

function cekStatus() {
  var s = Setup.status();
  Logger.log(JSON.stringify(s, null, 2));
  return s;
}

function resetSandiAdmin() {
  var phoneRaw = Util.getProp(PROP.ADMIN_PHONE);
  if (!phoneRaw) throw new Error('Isi Script Property ADMIN_PHONE terlebih dahulu.');
  var result = withLock(function () {
    var user = Auth.findUserByPhone(Util.normalizePhone(phoneRaw));
    if (!user) throw new Error('Akun dengan ADMIN_PHONE tidak ditemukan.');
    var tp = Users.tempPasswordFields();
    tp.fields.status = 'aktif';
    Db.update('Users', user.id, tp.fields, 'pemilik-skrip');
    Auth.revokeSessions(user.id, null);
    Audit.log(null, 'reset_sandi_darurat', 'Users', user.id, 'Dijalankan pemilik skrip dari editor');
    return { nomor: user.nomor_akun, temp: tp.temp };
  });
  Logger.log('Kata sandi awal baru untuk ' + result.nomor + ': ' + result.temp + ' (wajib diganti saat login).');
}

var Setup = {
  ensureSpreadsheet: function () {
    var props = Util.props();
    var id = props.getProperty(PROP.SPREADSHEET_ID);
    if (id) {
      try { SpreadsheetApp.openById(id); return { id: id, created: false }; } catch (e) { /* buat ulang */ }
    }
    var book = SpreadsheetApp.create(SPREADSHEET_NAME);
    props.setProperty(PROP.SPREADSHEET_ID, book.getId());
    return { id: book.getId(), created: true };
  },

  ensurePepper: function () {
    var props = Util.props();
    if (props.getProperty(PROP.PEPPER)) return false;
    // PEPPER tidak boleh diganti setelah ada akun: semua kata sandi akan tidak cocok.
    props.setProperty(PROP.PEPPER, Util.randomToken() + Util.randomToken());
    return true;
  },

  ensureActiveEvent: function () {
    var activeId = Db.activeEventId();
    if (activeId && Db.byId('Events', activeId)) return { id: activeId, created: false };
    var ev = Db.insert('Events', { judul: '', tema: '', tujuan: '', tanggal: '', lokasi: '', mitra: '', status: 'aktif' }, 'setup');
    Settings.set('active_event_id', ev.id, 'setup');
    return { id: ev.id, created: true };
  },

  ensureDivisions: function () {
    if (Db.all('Divisions').length > 0) return [];
    var rows = INITIAL_DIVISIONS.map(function (n, i) { return { nama: n, urutan: i + 1, coordinator_member_id: '', catatan: '' }; });
    Db.insertMany('Divisions', rows, 'setup');
    return INITIAL_DIVISIONS;
  },

  ensureFirstAdmin: function () {
    if (Users.adminMemberIds().length > 0) return { created: false };
    var phone = Util.getProp(PROP.ADMIN_PHONE);
    var name = Util.getProp(PROP.ADMIN_NAME);
    if (!phone || !name) return { created: false, missing: 'Isi Script Properties ADMIN_PHONE dan ADMIN_NAME, lalu jalankan setup() lagi.' };
    var existing = Auth.findUserByPhone(Util.normalizePhone(phone));
    if (existing) return { created: false, missing: 'Nomor ADMIN_PHONE sudah dipakai akun lain.' };
    var r = Users.createAccount(null, { nama: name, phone: phone, role_kode: 'admin', jabatan: 'Ketua' });
    return { created: true, phone: r.user.phone_e164, temp: r.tempPassword };
  },

  run: function () {
    var sheet = Setup.ensureSpreadsheet();
    var folders = Drive.ensureFolders();
    if (sheet.created) {
      try { DriveApp.getFileById(sheet.id).moveTo(DriveApp.getFolderById(folders.rootId)); } catch (e) { /* biarkan di root */ }
    }
    var pepperCreated = Setup.ensurePepper();
    Db.reset();
    var schemaReport = Db.initSchema();
    return withLock(function () {
      var roles = Perm.seedRoles('setup');
      var settings = Settings.seed();
      var ev = Setup.ensureActiveEvent();
      var divisions = Setup.ensureDivisions();
      var forms = Evaluation.seedForms();
      var admin = Setup.ensureFirstAdmin();
      Audit.log(null, 'setup', '', '', 'Setup dijalankan. Sheet baru: ' + schemaReport.created.length);
      return {
        summary: {
          spreadsheetId: sheet.id,
          spreadsheetBaru: sheet.created,
          folderBaru: folders.created,
          pepperBaru: pepperCreated,
          sheetBaru: schemaReport.created,
          kolomDitambah: schemaReport.columnsAdded,
          sheetTidakBerubah: schemaReport.unchanged.length,
          peranDitambah: roles,
          pengaturanDitambah: settings,
          kegiatanAktif: ev,
          divisiDitambah: divisions,
          formulirEvaluasiDitambah: forms,
          trigger: Setup.installTriggers(),
          adminPertama: admin.created ? 'dibuat' : (admin.missing || 'sudah ada'),
          mpwa: Mpwa.status()
        },
        adminTempPassword: admin.created ? admin.temp : '',
        adminPhone: admin.created ? admin.phone : ''
      };
    });
  },

  installTriggers: function () {
    try { Jobs.install(); return 'backup 01.00 & ringkasan 07.00 WIB terpasang'; }
    catch (e) { return 'GAGAL memasang trigger: ' + e.message + '. Jalankan pasangTrigger() dari editor.'; }
  },

  status: function () {
    var out = { versi: APP.VERSION, spreadsheet: false, folderDrive: false, pepper: false, admin: false, mpwa: null, iterasiPbkdf2: null };
    out.spreadsheet = !!Util.getProp(PROP.SPREADSHEET_ID);
    out.folderDrive = !!Util.getProp(PROP.FOLDERS_JSON);
    out.pepper = !!Util.getProp(PROP.PEPPER);
    try { out.admin = Users.adminMemberIds().length > 0; } catch (e) { out.admin = 'belum bisa dicek: ' + e.message; }
    out.mpwa = Mpwa.status();
    out.iterasiPbkdf2 = Crypto.iterations();
    return out;
  }
};
