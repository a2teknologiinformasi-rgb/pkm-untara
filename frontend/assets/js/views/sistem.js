/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Sistem: pengguna & peran Hari-H, pengaturan, audit log, akun saya (termasuk notifikasi perangkat).
 */
import { api, apiUrl, setApiUrl } from '../api.js';
import { esc, $, $$, toast, busy, openDialog, confirmDialog, errorText, dateTime, phoneDisplay, copyText, tabs, toLocalInput, showMsg, roleLabel, jabatanLabel, JABATAN_STANDAR } from '../ui.js';
import { getRefs } from '../crud.js';
import { enableDeviceNotifications, notificationSupport, isIOS, isStandalone } from '../pwa.js';

export async function pengguna(main, ctx) {
  const list = [{ id: 'akun', label: 'Akun panitia' }];
  if (ctx.can('pengguna', ['K', 'L'])) list.push({ id: 'duty', label: 'Tugas Hari-H' });
  let active = sessionStorage.getItem('pkm.tabUser') || 'akun';
  main.innerHTML = `${tabs(list, active)}<div id="tab"></div>`;
  const show = async (id) => {
    sessionStorage.setItem('pkm.tabUser', id);
    $$('.tab', main).forEach((t) => t.classList.toggle('active', t.dataset.tab === id));
    const old = $('#tab', main); const box = old.cloneNode(false); old.replaceWith(box);
    try { if (id === 'duty') await duty(box, ctx); else await akunPanitia(box, ctx); } catch (e) { box.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; }
  };
  $$('.tab', main).forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
  await show(active);
}

/** Peran sementara Hari-H (Petugas Registrasi, Konsumsi, Operator/MC) yang berakhir otomatis. */
async function duty(box, ctx) {
  const manage = ctx.can('pengguna', ['K']);
  const [rows, roles, refs] = await Promise.all([api('duty.list'), api('roles.list'), getRefs(true)]);
  const temp = roles.filter((r) => r.sementara);
  const ev = (await api('settings.public')).tanggal_kegiatan;
  const defFrom = ev ? ev + 'T05:00' : '';
  const defTo = ev ? ev + 'T18:00' : '';
  box.innerHTML = `<div class="page-head"><div><h1>Tugas Hari-H</h1><p class="muted small">Beri izin sementara kepada anggota mana pun. Izin otomatis berakhir pada waktu yang ditentukan.</p></div></div>
    ${manage ? `<form id="df" class="card"><div class="grid two">
      <div class="field"><label for="d-m">Anggota</label><select id="d-m" required><option value="">Pilih anggota</option>${refs.members.map((m) => `<option value="${esc(m.id)}">${esc(m.nama)}${m.divisi ? ' · ' + esc(m.divisi) : ''}</option>`).join('')}</select></div>
      <div class="field"><label for="d-r">Tugas</label><select id="d-r">${temp.map((r) => `<option value="${esc(r.kode)}">${esc(r.nama)}</option>`).join('')}</select></div>
      <div class="field"><label for="d-a">Berlaku mulai</label><input id="d-a" type="datetime-local" value="${esc(defFrom)}"></div>
      <div class="field"><label for="d-b">Berlaku sampai</label><input id="d-b" type="datetime-local" value="${esc(defTo)}" required></div></div>
      <button class="btn" type="submit">Berikan tugas</button></form>` : ''}
    <div class="card"><ul class="list">${rows.map((r) => `<li class="list-item" data-id="${esc(r.id)}"><div class="row"><span class="title">${esc(r.nama)}</span><span class="badge ${r.aktif ? 'ok' : ''}">${r.aktif ? 'Aktif' : 'Tidak aktif'}</span></div>
      <div class="meta">${esc(r.peran)} · ${esc(r.berlaku_dari ? dateTime(r.berlaku_dari) : 'sekarang')} – ${esc(dateTime(r.berlaku_sampai))}</div>
      ${manage ? '<div class="actions"><button class="btn ghost small" data-rm>Cabut</button></div>' : ''}</li>`).join('') || '<li class="empty">Belum ada penugasan Hari-H.</li>'}</ul></div>`;
  const f = $('#df', box);
  if (f) f.addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await api('duty.assign', { member_id: $('#d-m', box).value, role_kode: $('#d-r', box).value, berlaku_dari: $('#d-a', box).value, berlaku_sampai: $('#d-b', box).value }); toast('Tugas diberikan.', 'ok'); duty(box, ctx); }
    catch (err) { toast(errorText(err), 'err'); }
  });
  box.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-rm]');
    if (!b) return;
    try { await api('duty.remove', { id: b.closest('[data-id]').dataset.id }); toast('Dicabut.', 'ok'); duty(box, ctx); } catch (err) { toast(errorText(err), 'err'); }
  });
}

async function akunPanitia(main, ctx) {
  const canManage = ctx.can('pengguna', ['K']);
  const canJabatan = !canManage && ctx.can('struktur', ['K']);
  main.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
  let [users, roles, divs] = await Promise.all([api('users.list'), api('roles.list'), getRefs(true).then((r) => r.divisions)]);
  const mainRoles = roles.filter((r) => !r.sementara);
  main.innerHTML = `
    <div class="page-head"><div><h1>Pengguna</h1><p class="muted small">Akun dibuat oleh Admin sistem; tidak ada pendaftaran publik. <strong>Role sistem</strong> menentukan hak akses aplikasi, <strong>jabatan</strong> mencatat kedudukan di kepanitiaan. Keduanya terpisah.</p></div>
      ${canManage ? '<button class="btn" id="add">Tambah anggota</button>' : ''}</div>
    <div class="toolbar">
      <input type="search" id="q" placeholder="Cari nama, nomor, akun" aria-label="Cari pengguna">
      <select id="fs" aria-label="Saring status"><option value="">Semua status</option><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option><option value="wajib">Wajib ganti sandi</option></select>
      <select id="fd" aria-label="Saring divisi"><option value="">Semua divisi</option>${divs.map((d) => `<option value="${esc(d.id)}">${esc(d.nama)}</option>`).join('')}</select>
    </div>
    <div class="card"><p class="small muted mb-0" id="count"></p><ul class="list" id="list"></ul></div>`;

  const render = () => {
    const q = $('#q').value.trim().toLowerCase();
    const fs = $('#fs').value;
    const fd = $('#fd').value;
    const rows = users.filter((u) => {
      if (fs === 'aktif' && u.status !== 'aktif') return false;
      if (fs === 'nonaktif' && u.status !== 'nonaktif') return false;
      if (fs === 'wajib' && !u.must_change_pw) return false;
      if (fd && u.division_id !== fd) return false;
      if (q && !`${u.nama} ${u.phone} ${phoneDisplay(u.phone)} ${u.nomor_akun} ${u.jabatan} ${u.nim}`.toLowerCase().includes(q)) return false;
      return true;
    });
    $('#count').textContent = `${rows.length} dari ${users.length} akun`;
    $('#list').innerHTML = rows.length ? rows.map((u) => `
      <li class="list-item">
        <div class="row"><div><div class="title">${esc(u.nama)}</div>
          <div class="meta">${esc(u.nomor_akun)} · ${esc(phoneDisplay(u.phone))}</div>
          <div class="meta">NIM: <strong>${esc(u.nim || 'belum diisi')}</strong></div>
          <div class="meta">Jabatan: <strong>${esc(jabatanLabel(u.jabatan) || 'belum diisi')}</strong> · ${esc(u.divisi || 'Tanpa divisi')}</div></div></div>
        <div class="badges"><span class="small muted">Role sistem:</span>
          ${u.roles.filter((r) => !r.sementara).map((r) => `<span class="badge ${r.kode === 'admin' ? 'warn' : 'info'}">${esc(roleLabel(r))}</span>`).join('') || '<span class="badge err">Belum ada</span>'}
          ${u.roles.filter((r) => r.sementara).map((r) => `<span class="badge">${esc(r.nama)}</span>`).join('')}
          ${u.status === 'nonaktif' ? '<span class="badge err">Nonaktif</span>' : '<span class="badge ok">Aktif</span>'}
          ${u.must_change_pw ? '<span class="badge warn">Belum ganti sandi awal</span>' : ''}
          ${u.terkunci ? '<span class="badge err">Terkunci sementara</span>' : ''}
        </div>
        <div class="meta mt-8">Terakhir masuk: ${esc(dateTime(u.last_login_at))}</div>
        ${canManage ? `<div class="actions">
          <button class="btn secondary small" data-edit="${esc(u.id)}">Ubah</button>
          <button class="btn secondary small" data-reset="${esc(u.id)}">Reset sandi</button>
          ${u.id === ctx.user.id ? '' : `<button class="btn secondary small" data-status="${esc(u.id)}">${u.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}</button>`}
        </div>` : ''}
        ${canJabatan ? `<div class="actions"><button class="btn secondary small" data-jab="${esc(u.id)}">Ubah jabatan</button></div>` : ''}
      </li>`).join('') : '<li class="empty">Tidak ada akun yang cocok.</li>';
  };
  const reload = async () => { users = await api('users.list'); render(); };
  ['q', 'fs', 'fd'].forEach((id) => $('#' + id).addEventListener('input', render));
  render();
  if (canJabatan) {
    $('#list').addEventListener('click', (e) => {
      const b = e.target.closest('[data-jab]');
      if (!b) return;
      const u = users.find((x) => x.id === b.dataset.jab);
      const d = openDialog(`<h2>Ubah jabatan</h2><p class="small muted">${esc(u.nama)}. Jabatan kepanitiaan tidak mengubah role sistem/hak akses.</p><div id="jmsg"></div>
        <form id="jf"><div class="field"><label for="j-jab">Jabatan kepanitiaan</label><input id="j-jab" list="jab-list" maxlength="80" value="${esc(u.jabatan || '')}">
        <datalist id="jab-list">${JABATAN_STANDAR.map((j) => `<option value="${esc(j)}">`).join('')}</datalist></div>
        <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn" type="submit">Simpan</button></div></form>`);
      $('#jf', d).addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const done = busy(ev.submitter, 'Menyimpan…');
        try { await api('members.setJabatan', { member_id: u.member_id, jabatan: $('#j-jab', d).value }); toast('Jabatan disimpan.', 'ok'); d.close(); await reload(); }
        catch (err) { showMsg($('#jmsg', d), errorText(err)); done(); }
      });
    });
  }
  if (!canManage) return;

  $('#add').addEventListener('click', () => userForm(null));
  $('#list').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const u = users.find((x) => x.id === (b.dataset.edit || b.dataset.reset || b.dataset.status));
    if (!u) return;
    if (b.dataset.edit) return userForm(u);
    if (b.dataset.reset) {
      if (!(await confirmDialog('Reset kata sandi?', `${u.nama} akan mendapat kata sandi awal baru dan dikeluarkan dari semua perangkat.`, 'Reset kata sandi'))) return;
      const done = busy(b);
      try { const r = await api('users.resetPassword', { id: u.id }); showTempPassword({ ...r, nama: u.nama, phone: u.phone }, 'Kata sandi awal baru'); await reload(); }
      catch (err) { toast(errorText(err), 'err'); done(); }
      return;
    }
    if (b.dataset.status) {
      const next = u.status === 'aktif' ? 'nonaktif' : 'aktif';
      if (next === 'nonaktif' && !(await confirmDialog('Nonaktifkan akun?', `${u.nama} tidak bisa masuk dan semua sesinya dicabut. Data tetap tersimpan.`, 'Nonaktifkan', true))) return;
      const done = busy(b);
      try { await api('users.setStatus', { id: u.id, status: next }); toast(next === 'aktif' ? 'Akun diaktifkan.' : 'Akun dinonaktifkan.', 'ok'); await reload(); }
      catch (err) { toast(errorText(err), 'err'); done(); }
    }
  });

  function userForm(u) {
    const has = new Set(u ? u.roles.filter((r) => !r.sementara).map((r) => r.kode) : ['anggota']);
    const self = u && u.id === ctx.user.id;
    const d = openDialog(`
      <h2>${u ? 'Ubah akun' : 'Tambah anggota'}</h2>
      <div id="dmsg"></div>
      <form id="uf">
        <div class="field"><label for="u-nama">Nama lengkap</label><input id="u-nama" maxlength="120" required value="${esc(u ? u.nama : '')}"></div>
        <div class="field"><label for="u-phone">Nomor WhatsApp (untuk login)</label><input id="u-phone" type="tel" inputmode="tel" required placeholder="08xxxxxxxxxx" value="${esc(u ? phoneDisplay(u.phone) : '')}"></div>
        <div class="field"><label for="u-nim">NIM</label><input id="u-nim" maxlength="30" required autocomplete="off" inputmode="text" value="${esc(u ? u.nim : '')}"><div class="hint">Wajib. Tercetak di sertifikat panitia. Hanya huruf, angka, titik, garis (5-30 karakter).</div></div>
        <div class="field"><label for="u-div">Divisi</label><select id="u-div"><option value="">Tanpa divisi</option>
          ${divs.map((x) => `<option value="${esc(x.id)}" ${u && u.division_id === x.id ? 'selected' : ''}>${esc(x.nama)}</option>`).join('')}</select></div>
        <div class="field"><label for="u-jab">Jabatan kepanitiaan</label><input id="u-jab" list="u-jab-list" maxlength="80" placeholder="Contoh: Ketua, Sekretaris, Koordinator Divisi" value="${esc(u ? u.jabatan : '')}">
          <datalist id="u-jab-list">${JABATAN_STANDAR.map((j) => `<option value="${esc(j)}">`).join('')}</datalist>
          <div class="hint">Kedudukan di struktur kegiatan. Tidak memberi hak akses apa pun.</div></div>
        <fieldset class="field role-set"><legend>Role sistem (hak akses aplikasi), boleh lebih dari satu</legend>
          ${mainRoles.map((r) => `<label class="check role-opt"><input type="checkbox" name="u-role" value="${esc(r.kode)}" ${has.has(r.kode) ? 'checked' : ''} ${self && r.kode === 'admin' && has.has('admin') ? 'disabled' : ''}>
            <span><strong>${esc(roleLabel(r))}</strong><small>${esc(r.deskripsi || '')}</small></span></label>`).join('')}
          ${self && has.has('admin') ? '<div class="hint">Role Admin pada akun Anda sendiri tidak bisa dicabut dari sini (mencegah terkunci dari sistem).</div>' : ''}
          <div class="hint">Jabatan Ketua tidak otomatis menjadi Admin, dan Admin tidak otomatis menjadi Ketua.</div></fieldset>
        <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn" type="submit">${u ? 'Simpan' : 'Buat akun'}</button></div>
      </form>`);
    $('#uf', d).addEventListener('submit', async (e) => {
      e.preventDefault();
      const role_kodes = $$('input[name="u-role"]', d).filter((x) => x.checked).map((x) => x.value);
      if (!role_kodes.length) return showMsg($('#dmsg', d), 'Pilih minimal satu role sistem.');
      const payload = { nama: $('#u-nama', d).value, phone: $('#u-phone', d).value, nim: $('#u-nim', d).value, division_id: $('#u-div', d).value, jabatan: $('#u-jab', d).value, role_kodes };
      const done = busy(e.submitter, 'Menyimpan…');
      try {
        if (u) { await api('users.update', { id: u.id, ...payload }); toast('Perubahan disimpan.', 'ok'); d.close(); }
        else { const r = await api('users.create', payload); d.close(); showTempPassword({ ...r, nama: payload.nama }, 'Akun dibuat'); }
        await reload();
      } catch (err) { showMsg($('#dmsg', d), errorText(err)); done(); }
    });
  }
}

export async function audit(main, ctx) {
  main.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
  const logs = await api('audit.list');
  main.innerHTML = `
    <div class="page-head"><div><h1>Audit log</h1><p class="muted small">100 aktivitas terbaru. Kata sandi, OTP, dan token tidak pernah dicatat.</p></div></div>
    <div class="toolbar"><input type="search" id="q" placeholder="Cari aksi, nama, keterangan" aria-label="Cari audit"></div>
    <div class="card"><ul class="list" id="list"></ul></div>`;
  const render = () => {
    const q = $('#q').value.trim().toLowerCase();
    const rows = logs.filter((l) => !q || `${l.aksi} ${l.nama_user} ${l.ringkasan}`.toLowerCase().includes(q));
    $('#list').innerHTML = rows.length ? rows.map((l) => `<li class="list-item">
      <div class="row"><span class="title">${esc(l.aksi.replace(/_/g, ' '))}</span><span class="meta">${esc(dateTime(l.waktu))}</span></div>
      <div class="meta">${esc(l.nama_user || 'Sistem')}${l.ringkasan ? ' · ' + esc(l.ringkasan) : ''}</div></li>`).join('')
      : '<li class="empty">Belum ada aktivitas.</li>';
  };
  $('#q').addEventListener('input', render);
  render();
}

export async function pengaturan(main, ctx) {
  const canEdit = ctx.can('pengaturan', ['K']); // Admin: pemeliharaan & pengaturan sistem
  main.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
  const s = await api('settings.get');
  const anyEdit = s.fields.some((f) => f.bisaUbah);
  const field = (f) => {
    const id = 's-' + f.key;
    const ro = f.bisaUbah ? '' : 'disabled';
    let input;
    if (f.key === 'tanggal_kegiatan') input = `<input id="${id}" type="date" value="${esc(f.value)}" ${ro}>`;
    else if (/tujuan|daftar_/.test(f.key)) input = `<textarea id="${id}" ${ro}>${esc(f.value)}</textarea>`;
    else input = `<input id="${id}" value="${esc(f.value)}" ${ro}>`;
    return `<div class="field"><label for="${id}">${esc(f.label)}</label>${input}</div>`;
  };
  const m = s.mpwa;
  main.innerHTML = `
    <div class="page-head"><div><h1>Pengaturan</h1><p class="muted small">Identitas kegiatan diubah oleh <strong>Ketua</strong> (izin kegiatan). Pengaturan sistem diubah oleh <strong>Admin</strong>. Isian yang bukan kewenangan Anda tampil terkunci.</p></div></div>
    <form id="sf">
      <div class="card"><h2>Identitas & data kegiatan</h2><p class="small muted">Kewenangan Ketua. Isian bertanda publik tampil di situs publik.</p>
        ${s.fields.filter((f) => f.grup === 'kegiatan').map(field).join('')}</div>
      <div class="card"><h2>Pengaturan sistem</h2><p class="small muted">Kewenangan Admin sistem.</p>
        ${s.fields.filter((f) => f.grup === 'sistem').map(field).join('')}</div>
      ${anyEdit ? '<div class="btn-row"><button class="btn" type="submit">Simpan pengaturan</button></div>' : ''}
    </form>
    <div class="card mt-16"><h2>WhatsApp (MPWA)</h2>
      <p>${m.configured ? '<span class="badge ok">Terkonfigurasi</span>' : '<span class="badge warn">BELUM TERHUBUNG</span>'}</p>
      <dl class="kv">
        <dt>Alamat</dt><dd class="mono">${esc((m.baseUrl || '–') + (m.path || ''))}</dd>
        <dt>Pengirim</dt><dd>${esc(m.sender || '–')}</dd>
        <dt>Format</dt><dd>${esc(m.format)}</dd>
        ${m.missing.length ? `<dt>Belum diisi</dt><dd class="mono">${esc(m.missing.join(', '))}</dd>` : ''}
      </dl>
      <p class="small muted mt-8 mb-0">Kredensial MPWA diisi di Script Properties Apps Script, bukan lewat aplikasi, agar API key tidak pernah sampai ke browser. Uji pengiriman di menu Uji Sistem.</p>
    </div>
    ${canEdit ? `<div class="card"><h2>Pemeliharaan</h2>
      <p class="small muted">Backup otomatis berjalan setiap hari pukul 01.00 WIB (14 salinan terakhir disimpan di folder Backup). Ringkasan WhatsApp otomatis pukul 07.00 WIB bila diaktifkan.</p>
      <div class="btn-row mb-0"><button class="btn secondary" type="button" id="bk-now">Backup sekarang</button>
        <button class="btn secondary" type="button" id="dg-now">Kirim ringkasan WhatsApp sekarang</button></div>
      <p class="small muted mt-8 mb-0" id="mt-out"></p></div>
    <div class="card"><h2>Data uji coba</h2>
      <p class="small muted">Dipakai setelah latihan registrasi, game, atau sertifikat, supaya nomor peserta dan nomor sertifikat mulai dari 1 lagi di hari-H. Nomor tidak kembali sendiri walau barisnya dihapus di Google Sheets, karena penghitungnya disimpan terpisah. Akun, panitia, tugas, keuangan, bank soal, materi, dan pengaturan tidak ikut terhapus. Terkunci mulai tanggal pelaksanaan.</p>
      <div class="btn-row mb-0"><button class="btn secondary" type="button" id="reset-open">Reset data uji…</button>
        <button class="btn ghost" type="button" id="cache-refresh">Muat ulang data dari Sheets</button></div>
      <p class="small muted mt-8 mb-0">"Muat ulang" dipakai bila Anda mengedit Google Sheets langsung dan aplikasi masih menampilkan data lama (aplikasi menyimpan salinan sampai 10 menit).</p></div>` : ''}
    <div class="card"><h2>Informasi teknis</h2>
      <dl class="kv"><dt>Versi</dt><dd>${esc(s.version)}</dd><dt>Iterasi hash</dt><dd>${esc(s.pbkdf2Iterations)}</dd><dt>URL API</dt><dd class="mono">${esc(apiUrl())}</dd></dl>
      <p class="mt-16 mb-0"><button class="btn secondary small" id="chg-api" type="button">Ganti URL API di perangkat ini</button></p>
    </div>`;
  $('#chg-api').addEventListener('click', async () => {
    if (!(await confirmDialog('Ganti URL API?', 'Anda akan keluar dan diminta memasukkan URL Web App baru di perangkat ini.', 'Ganti URL'))) return;
    setApiUrl(''); ctx.forceLogout();
  });
  if (!canEdit) return;
  $('#bk-now').addEventListener('click', async (e) => {
    const done = busy(e.target, 'Membuat backup…');
    try { const r = await api('jobs.backupNow', {}, { timeoutMs: 120000 }); $('#mt-out').textContent = `Backup dibuat: ${r.name}.`; toast('Backup dibuat.', 'ok'); }
    catch (err) { toast(errorText(err), 'err'); }
    done();
  });
  $('#dg-now').addEventListener('click', async (e) => {
    if (!(await confirmDialog('Kirim ringkasan sekarang?', 'Setiap panitia aktif yang memiliki hal penting (tugas terlambat, rapat hari ini, keputusan keuangan) menerima satu pesan WhatsApp dari nomor MPWA. Panitia tanpa hal penting tidak dikirimi pesan.', 'Kirim'))) return;
    const done = busy(e.target, 'Mengirim…');
    try {
      const r = await api('jobs.digestNow', {}, { timeoutMs: 330000 });
      $('#mt-out').textContent = r.skipped ? 'Tidak dikirim: ' + r.skipped : `Terkirim ${r.terkirim}, gagal ${r.gagal} (dihitung dari jawaban MPWA).`;
    } catch (err) { toast(errorText(err), 'err'); }
    done();
  });
  if (canEdit) {
    $('#cache-refresh').addEventListener('click', async (e) => {
      const done = busy(e.target, 'Memuat…');
      try { await api('cache.refresh'); toast('Data dimuat ulang dari Sheets.', 'ok'); } catch (err) { toast(errorText(err), 'err'); }
      done();
    });
    $('#reset-open').addEventListener('click', async () => {
      let info;
      try { info = await api('reset.info'); } catch (err) { return toast(errorText(err), 'err'); }
      if (info.terkunci) return toast(info.alasan_kunci, 'err');
      const d = openDialog(`<h2>Reset data uji</h2>
        <div class="alert warn small">Penghapusan PERMANEN dan tidak bisa dibatalkan dari aplikasi. Backup Google Sheets dibuat otomatis sebelum menghapus.</div>
        <form id="rs"><p class="small">Pilih data uji yang dihapus:</p>
          ${info.groups.map((g) => `<label class="check"><input type="checkbox" name="g" value="${esc(g.kode)}" ${g.baris || g.counters.length ? 'checked' : ''}> ${esc(g.label)} <span class="muted small">(${g.baris} baris${g.counters.length ? ', nomor terakhir ' + g.counters.map((c) => esc((c.kategori ? c.kategori + ' ' : '') + c.nomor_terakhir)).join(', ') : ''})</span></label>`).join('')}
          <p class="small muted">Memilih peserta otomatis menghapus sertifikat juga, karena sertifikat menunjuk peserta.</p>
          <div class="field"><label for="rs-k">Ketik <strong>${esc(info.phrase)}</strong> untuk melanjutkan</label><input id="rs-k" autocomplete="off" autocapitalize="characters" required></div>
          <div class="btn-row"><button class="btn danger" type="submit">Hapus data uji</button><button class="btn ghost" type="button" data-close>Batal</button></div></form>`);
      $('[data-close]', d).addEventListener('click', () => d.close());
      $('#rs', d).addEventListener('submit', async (e) => {
        e.preventDefault();
        const kelompok = $$('input[name=g]:checked', d).map((x) => x.value);
        if (!kelompok.length) return toast('Pilih minimal satu data.', 'err');
        const done = busy(e.submitter, 'Menghapus…');
        try {
          const r = await api('reset.run', { kelompok, konfirmasi: $('#rs-k', d).value }, { timeoutMs: 120000 });
          d.close();
          $('#mt-out').textContent = 'Selesai: ' + r.hasil.map((h) => `${h.label}: ${h.dihapus} baris dihapus`).join('; ') + (r.backup ? `. Backup: ${r.backup}.` : '.');
          toast('Data uji dihapus. Nomor mulai dari 1 lagi.', 'ok');
        } catch (err) { toast(errorText(err), 'err'); done(); }
      });
    });
  }
  $('#sf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = {};
    s.fields.forEach((f) => { if (!f.bisaUbah) return; const v = $('#s-' + f.key).value; if (v !== f.value) values[f.key] = v; });
    if (!Object.keys(values).length) return toast('Tidak ada perubahan.');
    const done = busy(e.submitter, 'Menyimpan…');
    try {
      const r = await api('settings.update', { values });
      s.fields.forEach((f) => { if (f.key in values) f.value = values[f.key]; });
      toast(`${r.changed.length} pengaturan disimpan.`, 'ok');
    } catch (err) { toast(errorText(err), 'err'); }
    finally { done(); }
  });
}


export async function akun(main, ctx) {
  const u = ctx.user;
  main.innerHTML = '<div class="skeleton"></div>';
  const sessions = await api('auth.sessions');
  main.innerHTML = `
    <div class="page-head"><div><h1>Akun saya</h1></div></div>
    <div class="card"><dl class="kv">
      <dt>Nama</dt><dd><strong>${esc(u.nama)}</strong></dd>
      <dt>Role sistem</dt><dd>${(u.roles || []).length ? `<strong>${esc(roleLabel(u.roles[0]))}</strong>` : '–'}</dd>
      ${(u.roles || []).length > 1 ? `<dt>Role tambahan</dt><dd>${esc(u.roles.slice(1).map(roleLabel).join(', '))}</dd>` : ''}
      <dt>Jabatan</dt><dd>${esc(jabatanLabel(u.jabatan) || 'Belum diisi')}</dd>
      <dt>Nomor akun</dt><dd>${esc(u.nomor_akun)}</dd>
      <dt>Nomor login</dt><dd>${esc(phoneDisplay(u.phone))}</dd>
    </dl>
    <p class="small muted mt-8 mb-0">Role sistem menentukan hak akses aplikasi; jabatan mencatat kedudukan di kepanitiaan. Nama, role, dan jabatan diubah oleh Admin di menu Pengguna.</p>
    <div class="btn-row mt-16"><a class="btn secondary" href="#/ganti-sandi">Ganti kata sandi</a><button class="btn secondary" id="lo">Keluar</button></div></div>
    <div class="card"><h2>Perangkat yang sedang masuk</h2>
      <ul class="list">${sessions.map((s) => `<li class="list-item"><div class="row"><span>${esc(s.device_label || 'Perangkat')}</span>${s.current ? '<span class="badge ok">Perangkat ini</span>' : ''}</div>
        <div class="meta">Masuk ${esc(dateTime(s.created_at))}</div></li>`).join('')}</ul>
      <button class="btn secondary small mt-8" id="lo-all">Keluar dari semua perangkat</button></div>
    <div class="card"><h2>Aplikasi & notifikasi</h2>
      <p class="small">${isStandalone() ? 'Aplikasi sudah terpasang di Layar Utama.' : isIOS() ? 'Pasang di iPhone: buka di Safari → tombol Bagikan → <strong>Tambah ke Layar Utama</strong>.' : 'Pasang lewat menu browser → <strong>Instal aplikasi / Tambahkan ke layar utama</strong>.'}</p>
      <p class="small">Notifikasi: lonceng di atas memeriksa tugas, rapat, dan persetujuan setiap 5 menit saat aplikasi dibuka. Notifikasi perangkat muncul saat aplikasi terbuka di latar. Pengingat saat aplikasi tertutup dikirim lewat ringkasan harian WhatsApp (bila diaktifkan Admin).</p>
      <p class="small">Status izin notifikasi perangkat: <strong>${notificationSupport() ? esc(Notification.permission) : 'tidak didukung di mode ini'}</strong></p>
      <button class="btn secondary" id="notif-on">Aktifkan notifikasi perangkat</button></div>`;
  $('#notif-on').addEventListener('click', () => enableDeviceNotifications().then(() => akun(main, ctx)));
  $('#lo').addEventListener('click', ctx.logout);
  $('#lo-all').addEventListener('click', async () => {
    if (!(await confirmDialog('Keluar dari semua perangkat?', 'Semua sesi termasuk perangkat ini akan dicabut.', 'Keluar semua', true))) return;
    try { await api('auth.logoutAll'); } catch (err) { toast(errorText(err), 'err'); return; }
    ctx.forceLogout();
  });
}

/** Tampilkan kata sandi awal sekali saja. */
function showTempPassword(r, title) {
  const phone = r.phone || '';
  const text = `Halo ${r.nama}, akun PKM-UNTARA (Pengabdian Kepada Masyarakat, Universitas Tangerang Raya) Anda sudah dibuat.\n` +
    `Nomor login: ${phoneDisplay(phone)}\nKata sandi awal: ${r.tempPassword}\n` +
    `Berlaku ${r.tempPasswordExpiresHours} jam dan wajib diganti saat pertama masuk.\nAlamat: ${location.origin}${location.pathname}`;
  const d = openDialog(`
    <h2>${esc(title)}</h2>
    <dl class="kv"><dt>Nama</dt><dd>${esc(r.nama)}</dd><dt>Nomor akun</dt><dd>${esc(r.nomor_akun)}</dd><dt>Nomor login</dt><dd>${esc(phoneDisplay(phone))}</dd></dl>
    <p class="mt-16 mb-0 small"><strong>Kata sandi awal</strong></p>
    <div class="secret-box">${esc(r.tempPassword)}</div>
    <div class="alert warn mt-8 small">Hanya tampil sekali. Berlaku ${esc(r.tempPasswordExpiresHours)} jam dan wajib diganti saat masuk pertama. Serahkan langsung ke pemilik akun.</div>
    <div class="dialog-actions">
      <button class="btn secondary" id="cp">Salin pesan</button>
      ${phone ? `<a class="btn secondary" id="wa" target="_blank" rel="noopener" href="https://wa.me/${esc(phone)}?text=${encodeURIComponent(text)}">Kirim lewat WhatsApp Anda</a>` : ''}
      <button class="btn" data-close>Selesai</button>
    </div>`);
  $('#cp', d).addEventListener('click', async () => toast((await copyText(text)) ? 'Pesan disalin.' : 'Gagal menyalin.', 'ok'));
}

