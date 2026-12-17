/**
 * Sistem: pengguna & peran Hari-H, pengaturan, audit log, akun saya (termasuk notifikasi perangkat).
 */
import { api, apiUrl, setApiUrl } from '../api.js';
import { esc, $, $$, toast, busy, openDialog, confirmDialog, errorText, dateTime, phoneDisplay, copyText, tabs, toLocalInput, showMsg } from '../ui.js';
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
  main.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
  let [users, roles, divs] = await Promise.all([api('users.list'), api('roles.list'), getRefs(true).then((r) => r.divisions)]);
  const mainRoles = roles.filter((r) => !r.sementara);
  main.innerHTML = `
    <div class="page-head"><div><h1>Pengguna</h1><p class="muted small">Akun panitia dibuat oleh Ketua/Admin. Tidak ada pendaftaran publik.</p></div>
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
      if (q && !`${u.nama} ${u.phone} ${phoneDisplay(u.phone)} ${u.nomor_akun} ${u.jabatan}`.toLowerCase().includes(q)) return false;
      return true;
    });
    $('#count').textContent = `${rows.length} dari ${users.length} akun`;
    $('#list').innerHTML = rows.length ? rows.map((u) => `
      <li class="list-item">
        <div class="row"><div><div class="title">${esc(u.nama)}</div>
          <div class="meta">${esc(u.nomor_akun)} · ${esc(phoneDisplay(u.phone))}</div>
          <div class="meta">${esc(u.divisi || 'Tanpa divisi')}${u.jabatan ? ' · ' + esc(u.jabatan) : ''}</div></div></div>
        <div class="badges">
          ${u.roles.map((r) => `<span class="badge info">${esc(r.nama)}</span>`).join('')}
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
      </li>`).join('') : '<li class="empty">Tidak ada akun yang cocok.</li>';
  };
  const reload = async () => { users = await api('users.list'); render(); };
  ['q', 'fs', 'fd'].forEach((id) => $('#' + id).addEventListener('input', render));
  render();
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
    const roleKode = u && u.roles.length ? (u.roles.find((r) => mainRoles.some((m) => m.kode === r.kode)) || {}).kode : 'anggota';
    const d = openDialog(`
      <h2>${u ? 'Ubah akun' : 'Tambah anggota'}</h2>
      <div id="dmsg"></div>
      <form id="uf">
        <div class="field"><label for="u-nama">Nama lengkap</label><input id="u-nama" maxlength="120" required value="${esc(u ? u.nama : '')}"></div>
        <div class="field"><label for="u-phone">Nomor WhatsApp (untuk login)</label><input id="u-phone" type="tel" inputmode="tel" required placeholder="08xxxxxxxxxx" value="${esc(u ? phoneDisplay(u.phone) : '')}"></div>
        <div class="field"><label for="u-nim">NIM (opsional)</label><input id="u-nim" maxlength="30" value="${esc(u ? u.nim : '')}"></div>
        <div class="field"><label for="u-div">Divisi</label><select id="u-div"><option value="">Tanpa divisi</option>
          ${divs.map((x) => `<option value="${esc(x.id)}" ${u && u.division_id === x.id ? 'selected' : ''}>${esc(x.nama)}</option>`).join('')}</select></div>
        <div class="field"><label for="u-jab">Jabatan</label><input id="u-jab" maxlength="80" placeholder="Contoh: Koordinator Acara" value="${esc(u ? u.jabatan : '')}"></div>
        <div class="field"><label for="u-role">Peran (menentukan hak akses)</label><select id="u-role">
          ${mainRoles.map((r) => `<option value="${esc(r.kode)}" ${r.kode === roleKode ? 'selected' : ''}>${esc(r.nama)}</option>`).join('')}</select>
          <div class="hint" id="role-hint"></div></div>
        <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn" type="submit">${u ? 'Simpan' : 'Buat akun'}</button></div>
      </form>`);
    const hint = () => { const r = mainRoles.find((x) => x.kode === $('#u-role', d).value); $('#role-hint', d).textContent = r ? r.deskripsi : ''; };
    $('#u-role', d).addEventListener('change', hint); hint();
    $('#uf', d).addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = { nama: $('#u-nama', d).value, phone: $('#u-phone', d).value, nim: $('#u-nim', d).value, division_id: $('#u-div', d).value, jabatan: $('#u-jab', d).value, role_kode: $('#u-role', d).value };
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
  const canEdit = ctx.can('pengaturan', ['K']);
  main.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div>';
  const s = await api('settings.get');
  const field = (f) => {
    const id = 's-' + f.key;
    const ro = canEdit ? '' : 'disabled';
    let input;
    if (f.key === 'tanggal_kegiatan') input = `<input id="${id}" type="date" value="${esc(f.value)}" ${ro}>`;
    else if (/tujuan|daftar_/.test(f.key)) input = `<textarea id="${id}" ${ro}>${esc(f.value)}</textarea>`;
    else input = `<input id="${id}" value="${esc(f.value)}" ${ro}>`;
    return `<div class="field"><label for="${id}">${esc(f.label)}</label>${input}</div>`;
  };
  const m = s.mpwa;
  main.innerHTML = `
    <div class="page-head"><div><h1>Pengaturan</h1><p class="muted small">Identitas dan informasi kegiatan tidak dikunci di kode. Semua diubah di sini.</p></div></div>
    <form id="sf">
      <div class="card"><h2>Identitas dan kegiatan</h2><p class="small muted">Bagian ini tampil di situs publik.</p>
        ${s.fields.filter((f) => f.publik).map(field).join('')}</div>
      <div class="card"><h2>Pengaturan internal</h2>
        ${s.fields.filter((f) => !f.publik).map(field).join('')}</div>
      ${canEdit ? '<div class="btn-row"><button class="btn" type="submit">Simpan pengaturan</button></div>' : ''}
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
      <p class="small muted mt-8 mb-0" id="mt-out"></p></div>` : ''}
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
  $('#sf').addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = {};
    s.fields.forEach((f) => { const v = $('#s-' + f.key).value; if (v !== f.value) values[f.key] = v; });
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
      <dt>Nama</dt><dd>${esc(u.nama)}</dd>
      <dt>Nomor akun</dt><dd>${esc(u.nomor_akun)}</dd>
      <dt>Nomor login</dt><dd>${esc(phoneDisplay(u.phone))}</dd>
      <dt>Peran</dt><dd>${esc((u.roles || []).map((r) => r.nama).join(', ') || '–')}</dd>
    </dl>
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
  const text = `Halo ${r.nama}, akun Sistem Manajemen PKM 3A2 Anda sudah dibuat.\n` +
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

