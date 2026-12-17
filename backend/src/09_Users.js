/**
 * 09_Users.js — Manajemen akun panitia oleh Ketua/Admin.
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
      var userRoles = assignments.filter(function (a) { return a.member_id === u.member_id; }).map(function (a) {
        var r = roles[a.role_id];
        return r ? { assignment_id: a.id, kode: r.kode, nama: r.nama, berlaku_sampai: a.berlaku_sampai } : null;
      }).filter(Boolean);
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
    var role = Perm.roleByKode(data.role_kode || 'anggota');
    if (!role) throw new AppError('BAD_REQUEST', 'Peran tidak ditemukan.');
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
    Db.insert('RoleAssignments', { member_id: member.id, role_id: role.id, division_id: divisionId }, actorId);
    Audit.log(actor, 'pengguna_dibuat', 'Users', user.id, user.nomor_akun + ' ' + nama + ' (' + role.kode + ')');
    return { user: user, member: member, tempPassword: tp.temp };
  },

  create: function (ctx, data) {
    var r = Users.createAccount(ctx, data);
    return {
      id: r.user.id,
      nomor_akun: r.user.nomor_akun,
      nama: r.member.nama,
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
    if (data.nim !== undefined) patch.nim = Util.cleanText(data.nim, 30);
    if (data.jabatan !== undefined) patch.jabatan = Util.cleanText(data.jabatan, 80);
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
    if (data.role_kode) Users.setMainRole(ctx, member.id, data.role_kode, patch.division_id !== undefined ? patch.division_id : member.division_id);
    Auth.invalidatePerms(member.id);
    Audit.log(ctx, 'pengguna_diubah', 'Users', user.id, user.nomor_akun + ': ' + Object.keys(patch).concat(data.role_kode ? ['peran'] : []).join(', '));
    return { updated: true };
  },

  /** Ganti peran utama (non-sementara) seorang anggota. */
  setMainRole: function (ctx, memberId, roleKode, divisionId) {
    var role = Perm.roleByKode(roleKode);
    if (!role) throw new AppError('BAD_REQUEST', 'Peran tidak ditemukan.');
    var roleById = {};
    Db.all('Roles').forEach(function (r) { roleById[r.id] = r; });
    var current = Db.where('RoleAssignments', function (a) {
      return a.member_id === memberId && roleById[a.role_id] && !roleById[a.role_id].sementara;
    });
    var wasAdmin = current.some(function (a) { return roleById[a.role_id].kode === 'admin'; });
    if (wasAdmin && roleKode !== 'admin') Users.ensureNotLastAdmin(memberId);
    current.forEach(function (a) { Db.softDelete('RoleAssignments', a.id, ctx.user.id); });
    Db.insert('RoleAssignments', { member_id: memberId, role_id: role.id, division_id: divisionId || '' }, ctx.user.id);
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
