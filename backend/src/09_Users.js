/**
 * 09_Users.js — Manajemen akun panitia oleh Admin sistem. Role sistem (hak akses) terpisah dari jabatan kepanitiaan.
 * Tidak ada pendaftaran publik. Kata sandi awal hanya ditampilkan sekali.
 */

var Users = {
  STATUS: ['aktif', 'nonaktif'],

  /** Gabungkan Users + Members + peran untuk ditampilkan. Tanpa field rahasia. */
  list: function () {
    var members = {};
    Db.all('Members').forEach(function (m) { members[m.id] = m; });
    var divisions = {};
    Db.all('Divisions').forEach(function (d) { divisions[d.id] = d.nama; });
    var roles = {};
    Db.all('Roles').forEach(function (r) { roles[r.id] = r; });
    var assignments = Db.all('RoleAssignments');
    return Db.all('Users').map(function (u) {
      var m = members[u.member_id] || {};
      var userRoles = Perm.sortRoles(assignments.filter(function (a) { return a.member_id === u.member_id; }).map(function (a) {
        var r = roles[a.role_id];
        return r ? { assignment_id: a.id, kode: r.kode, nama: r.nama, sementara: !!r.sementara, berlaku_sampai: a.berlaku_sampai } : null;
      }).filter(Boolean));
      return {
        id: u.id,
        member_id: u.member_id,
        nomor_akun: u.nomor_akun,
        nama: m.nama || '',
        nim: m.nim || '',
        phone: u.phone_e164,
        division_id: m.division_id || '',
        divisi: divisions[m.division_id] || '',
        jabatan: m.jabatan || '',
        status: u.status,
        must_change_pw: !!u.must_change_pw,
        terkunci: !!(u.locked_until && !Util.isPast(u.locked_until)),
        last_login_at: u.last_login_at,
        roles: userRoles
      };
    }).sort(function (a, b) { return a.nomor_akun < b.nomor_akun ? -1 : 1; });
  },

  tempPasswordFields: function () {
    var temp = Util.randomPassword();
    var h = Crypto.hashPassword(temp);
    return {
      temp: temp,
      fields: {
        password_hash: h.hash, salt: h.salt, iterations: h.iterations, must_change_pw: true,
        temp_pw_expires_at: Util.addMinutes(new Date(), LIMITS.TEMP_PW_HOURS * 60).toISOString(),
        failed_count: 0, locked_until: ''
      }
    };
  },

  validateDivision: function (divisionId) {
    if (!divisionId) return '';
    if (!Db.byId('Divisions', divisionId)) throw new AppError('BAD_REQUEST', 'Divisi tidak ditemukan.');
    return divisionId;
  },

  /**
   * Buat anggota + akun + peran. Dipakai Admin dan setup() (akun Admin pertama).
   * @return {{user:Object, member:Object, tempPassword:string}}
   */
  createAccount: function (actor, data) {
    var nama = Util.requireText(data.nama, 'Nama', 120);
    var phone = Util.normalizePhone(data.phone);
    if (Auth.findUserByPhone(phone)) throw new AppError('CONFLICT', 'Nomor telepon sudah dipakai akun lain.');
    var roles = Users.parseRoles(data);
    var divisionId = Users.validateDivision(data.division_id);
    var actorId = actor && actor.user ? actor.user.id : 'setup';

    var member = Db.insert('Members', {
      nama: nama,
      nim: Util.cleanText(data.nim, 30),
      phone_e164: phone,
      division_id: divisionId,
      jabatan: Util.cleanText(data.jabatan, 80),
      status: 'aktif'
    }, actorId);
    var nomor = Db.nextCounter('akun', '', '');
    var tp = Users.tempPasswordFields();
    var userObj = { member_id: member.id, phone_e164: phone, nomor_akun: 'PKM-' + Util.pad(nomor, 3), status: 'aktif' };
    Object.keys(tp.fields).forEach(function (k) { userObj[k] = tp.fields[k]; });
    var user = Db.insert('Users', userObj, actorId);
    roles.forEach(function (role) { Db.insert('RoleAssignments', { member_id: member.id, role_id: role.id, division_id: divisionId }, actorId); });
    Audit.log(actor, 'pengguna_dibuat', 'Users', user.id, user.nomor_akun + ' ' + nama + ' · role: ' + roles.map(function (r) { return r.nama; }).join(' + ') +
      (member.jabatan ? ' · jabatan: ' + member.jabatan : ''));
    return { user: user, member: member, tempPassword: tp.temp };
  },

  /**
   * NIM anggota panitia (wajib untuk akun baru, dipakai di sertifikat panitia).
   * Format dibuat longgar (huruf, angka, titik, garis, garis miring; 5-30 karakter) karena format NIM kampus tidak diasumsikan.
   * Satu NIM tidak boleh dipakai dua anggota.
   */
  checkNim: function (value, exceptMemberId) {
    var nim = Util.cleanText(value, 30);
    if (!nim) throw new AppError('BAD_REQUEST', 'NIM wajib diisi.');
    if (!/^[A-Za-z0-9.\/-]{5,30}$/.test(nim)) throw new AppError('BAD_REQUEST', 'NIM hanya berisi huruf, angka, titik, garis, atau garis miring (5-30 karakter).');
    var dup = Db.first('Members', function (m) { return m.id !== exceptMemberId && String(m.nim || '').toLowerCase() === nim.toLowerCase(); });
    if (dup) throw new AppError('CONFLICT', 'NIM sudah dipakai anggota lain (' + dup.nama + ').');
    return nim;
  },

  create: function (ctx, data) {
    data.nim = Users.checkNim(data.nim, '');
    var r = Users.createAccount(ctx, data);
    return {
      id: r.user.id,
      nomor_akun: r.user.nomor_akun,
      nama: r.member.nama,
      nim: r.member.nim,
      phone: r.user.phone_e164,
      tempPassword: r.tempPassword,
      tempPasswordExpiresHours: LIMITS.TEMP_PW_HOURS
    };
  },

  update: function (ctx, data) {
    var user = Db.byId('Users', data.id);
    if (!user) throw new AppError('NOT_FOUND', 'Akun tidak ditemukan.');
    var member = Db.byId('Members', user.member_id);
    var patch = {};
    if (data.nama !== undefined) patch.nama = Util.requireText(data.nama, 'Nama', 120);
    if (data.nim !== undefined) patch.nim = Users.checkNim(data.nim, member.id);
    if (data.jabatan !== undefined) patch.jabatan = Util.cleanText(data.jabatan, 80);
    var before = { nama: member.nama, jabatan: member.jabatan || '' };
    if (data.division_id !== undefined) patch.division_id = Users.validateDivision(data.division_id);
    if (data.phone !== undefined) {
      var phone = Util.normalizePhone(data.phone);
      var other = Auth.findUserByPhone(phone);
      if (other && other.id !== user.id) throw new AppError('CONFLICT', 'Nomor telepon sudah dipakai akun lain.');
      if (phone !== user.phone_e164) {
        Db.update('Users', user.id, { phone_e164: phone }, ctx.user.id);
        patch.phone_e164 = phone;
      }
    }
    if (Object.keys(patch).length) Db.update('Members', member.id, patch, ctx.user.id);
    var roleChange = (data.role_kodes || data.role_kode) ? Users.setRoles(ctx, member.id, Users.parseRoles(data), patch.division_id !== undefined ? patch.division_id : member.division_id) : null;
    Auth.invalidatePerms(member.id);
    var notes = Object.keys(patch).filter(function (k) { return k !== 'nama' && k !== 'jabatan'; });
    if (patch.nama !== undefined && patch.nama !== before.nama) notes.push('nama: ' + before.nama + ' → ' + patch.nama);
    if (patch.jabatan !== undefined && patch.jabatan !== before.jabatan) notes.push('jabatan: ' + (before.jabatan || '-') + ' → ' + (patch.jabatan || '-'));
    if (roleChange && roleChange.changed) notes.push('role sistem: ' + roleChange.before + ' → ' + roleChange.after);
    Audit.log(ctx, 'pengguna_diubah', 'Users', user.id, user.nomor_akun + ': ' + (notes.join('; ') || 'tanpa perubahan'));
    return { updated: true };
  },

  /** Daftar role sistem (non-sementara) dari data.role_kodes (array) atau data.role_kode (lama). Minimal satu. */
  parseRoles: function (data) {
    var kodes = Array.isArray(data.role_kodes) ? data.role_kodes : [data.role_kode || 'anggota'];
    var seen = {};
    var roles = kodes.map(function (k) { return String(k || '').trim(); }).filter(function (k) { if (!k || seen[k]) return false; seen[k] = true; return true; })
      .map(function (k) {
        var r = Perm.roleByKode(k);
        if (!r) throw new AppError('BAD_REQUEST', 'Role tidak ditemukan: ' + k);
        if (r.sementara) throw new AppError('BAD_REQUEST', 'Role Hari-H diberikan lewat menu Tugas Hari-H, bukan di sini.');
        return r;
      });
    if (!roles.length) throw new AppError('BAD_REQUEST', 'Pilih minimal satu role sistem.');
    return roles;
  },

  /**
   * Tetapkan role sistem (non-sementara) seorang anggota. Role Hari-H tidak disentuh.
   * Pengaman: Admin terakhir tidak bisa dicabut, dan Admin tidak bisa mencabut role Admin dari akunnya sendiri.
   */
  setRoles: function (ctx, memberId, roles, divisionId) {
    var roleById = {};
    Db.all('Roles').forEach(function (r) { roleById[r.id] = r; });
    var current = Db.where('RoleAssignments', function (a) {
      return a.member_id === memberId && roleById[a.role_id] && !roleById[a.role_id].sementara;
    });
    var names = function (list) { return Perm.sortRoles(list).map(function (r) { return r.nama; }).join(' + ') || '-'; };
    var beforeRoles = current.map(function (a) { return roleById[a.role_id]; });
    var wasAdmin = beforeRoles.some(function (r) { return r.kode === 'admin'; });
    var willAdmin = roles.some(function (r) { return r.kode === 'admin'; });
    if (wasAdmin && !willAdmin) {
      if (ctx && ctx.member && ctx.member.id === memberId) throw new AppError('CONFLICT', 'Anda tidak bisa mencabut role Admin dari akun sendiri. Minta Admin lain melakukannya.');
      Users.ensureNotLastAdmin(memberId);
    }
    var keyOf = function (list) { return list.map(function (r) { return r.kode; }).sort().join(','); };
    var changed = keyOf(beforeRoles) !== keyOf(roles);
    var actor = ctx && ctx.user ? ctx.user.id : 'setup';
    if (changed) {
      var keep = {};
      roles.forEach(function (r) { keep[r.id] = true; });
      current.forEach(function (a) { if (!keep[a.role_id]) Db.softDelete('RoleAssignments', a.id, actor); });
      var have = {};
      current.forEach(function (a) { have[a.role_id] = true; });
      roles.forEach(function (r) { if (!have[r.id]) Db.insert('RoleAssignments', { member_id: memberId, role_id: r.id, division_id: divisionId || '' }, actor); });
    }
    return { changed: changed, before: names(beforeRoles), after: names(roles) };
  },

  /** Ubah jabatan kepanitiaan saja (Ketua/Sekretariat lewat izin struktur K). Tidak mengubah role sistem. */
  setJabatan: function (ctx, data) {
    var member = Db.byId('Members', data.member_id);
    if (!member) throw new AppError('NOT_FOUND', 'Anggota tidak ditemukan.');
    var jab = Util.cleanText(data.jabatan, 80);
    if (jab === (member.jabatan || '')) return { updated: false };
    Db.update('Members', member.id, { jabatan: jab }, ctx.user.id);
    Audit.log(ctx, 'jabatan_diubah', 'Members', member.id, member.nama + ': ' + (member.jabatan || '-') + ' → ' + (jab || '-'));
    try { CacheService.getScriptCache().remove('public_content'); } catch (e) { /* abaikan */ }
    return { updated: true };
  },

  adminMemberIds: function () {
    var admin = Perm.roleByKode('admin');
    if (!admin) return [];
    var activeUsersByMember = {};
    Db.all('Users').forEach(function (u) { if (u.status === 'aktif') activeUsersByMember[u.member_id] = true; });
    return Db.where('RoleAssignments', function (a) { return a.role_id === admin.id && activeUsersByMember[a.member_id]; })
      .map(function (a) { return a.member_id; });
  },

  ensureNotLastAdmin: function (memberId) {
    var others = Users.adminMemberIds().filter(function (id) { return id !== memberId; });
    if (others.length === 0) throw new AppError('CONFLICT', 'Tidak bisa: ini satu-satunya Admin aktif.');
  },

  resetPassword: function (ctx, data) {
    var user = Db.byId('Users', data.id);
    if (!user) throw new AppError('NOT_FOUND', 'Akun tidak ditemukan.');
    var tp = Users.tempPasswordFields();
    Db.update('Users', user.id, tp.fields, ctx.user.id);
    var revoked = Auth.revokeSessions(user.id, null);
    Audit.log(ctx, 'reset_sandi_admin', 'Users', user.id, user.nomor_akun + ', ' + revoked + ' sesi dicabut');
    return { nomor_akun: user.nomor_akun, tempPassword: tp.temp, tempPasswordExpiresHours: LIMITS.TEMP_PW_HOURS };
  },

  setStatus: function (ctx, data) {
    var user = Db.byId('Users', data.id);
    if (!user) throw new AppError('NOT_FOUND', 'Akun tidak ditemukan.');
    var status = String(data.status || '');
    if (Users.STATUS.indexOf(status) === -1) throw new AppError('BAD_REQUEST', 'Status tidak dikenal.');
    if (user.id === ctx.user.id && status !== 'aktif') throw new AppError('CONFLICT', 'Anda tidak bisa menonaktifkan akun sendiri.');
    if (status === 'nonaktif' && Users.adminMemberIds().indexOf(user.member_id) !== -1) Users.ensureNotLastAdmin(user.member_id);
    Db.update('Users', user.id, { status: status }, ctx.user.id);
    var revoked = status === 'nonaktif' ? Auth.revokeSessions(user.id, null) : 0;
    Auth.invalidatePerms(user.member_id);
    Audit.log(ctx, status === 'aktif' ? 'pengguna_diaktifkan' : 'pengguna_dinonaktifkan', 'Users', user.id, user.nomor_akun + (revoked ? ', ' + revoked + ' sesi dicabut' : ''));
    return { status: status };
  },

  roles: function () {
    return Db.all('Roles').map(function (r) {
      return { id: r.id, kode: r.kode, nama: r.nama, deskripsi: r.deskripsi, sementara: !!r.sementara, permissions: r.permissions_json };
    });
  },

  divisions: function () {
    return Db.all('Divisions').sort(function (a, b) { return (a.urutan || 0) - (b.urutan || 0); })
      .map(function (d) { return { id: d.id, nama: d.nama, urutan: d.urutan }; });
  }
};
