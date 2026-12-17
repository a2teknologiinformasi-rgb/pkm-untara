/**
 * app.js — Dashboard panitia (PWA, SPA berbasis hash).
 * Menu tampil sesuai hak akses; keputusan akses tetap di server.
 */
import { api, apiRaw, apiUrl, setApiUrl, getToken, setToken, clearToken, deviceLabel } from './api.js';
import { esc, $, $$, toast, busy, openDialog, confirmDialog, errorText, icon, dateTime, showMsg } from './ui.js';
import { registerSW, notifyDevice, setBadge } from './pwa.js';
import { renderUji } from './poc.js';
import { beranda } from './views/beranda.js';
import { tugas, agenda, struktur, dokumen, kontak } from './views/kepanitiaan.js';
import { keuangan } from './views/keuangan.js';
import { registrasi, peserta, konsumsi, rundown, inventaris } from './views/harih.js';
import { materi, dokumentasi, evaluasi } from './views/edukasi.js';
import { sertifikat, laporan } from './views/hasil.js';
import { game } from './views/game.js';
import { pengguna, audit, pengaturan, akun } from './views/sistem.js';

const state = { user: null, notif: { items: [], at: 0 } };
const root = document.getElementById('root');
const KEY_USER = 'pkm.user';
const saveUser = (u) => { try { localStorage.setItem(KEY_USER, JSON.stringify(u)); } catch { /* abaikan */ } };
const cachedUser = () => { try { return JSON.parse(localStorage.getItem(KEY_USER)); } catch { return null; } };

export function can(user, modul, levels) {
  const p = (user && user.perms) || {};
  if (p['*'] && p['*'].includes('K')) return true;
  return (p[modul] || []).some((l) => levels.includes(l));
}
const any = (u, m) => can(u, m, ['K', 'D', 'S', 'A', 'L']);

const ICON_MAP = { beranda: 'home', tugas: 'test', agenda: 'log', struktur: 'users', pengguna: 'users', dokumen: 'log', kontak: 'user', keuangan: 'settings',
  rundown: 'log', inventaris: 'settings', registrasi: 'users', peserta: 'users', konsumsi: 'home', materi: 'log', dokumentasi: 'home', evaluasi: 'test',
  sertifikat: 'log', laporan: 'log', game: 'test', pengaturan: 'settings', audit: 'log', uji: 'test', akun: 'user' };

const NAV = [
  { group: 'Utama', items: [{ id: 'beranda', label: 'Beranda', show: () => true, view: beranda }] },
  { group: 'Kepanitiaan', items: [
    { id: 'tugas', label: 'Tugas', show: (u) => any(u, 'tugas'), view: tugas },
    { id: 'agenda', label: 'Agenda & rapat', show: (u) => any(u, 'agenda'), view: agenda },
    { id: 'struktur', label: 'Struktur & divisi', show: (u) => any(u, 'struktur'), view: struktur },
    { id: 'pengguna', label: 'Pengguna', show: (u) => can(u, 'pengguna', ['K', 'L']), view: pengguna }] },
  { group: 'Administrasi', items: [
    { id: 'dokumen', label: 'Surat & perizinan', show: (u) => any(u, 'dokumen'), view: dokumen },
    { id: 'kontak', label: 'Kontak mitra', show: (u) => any(u, 'dokumen'), view: kontak },
    { id: 'keuangan', label: 'Keuangan', show: (u) => any(u, 'keuangan'), view: keuangan }] },
  { group: 'Operasional', items: [
    { id: 'rundown', label: 'Rundown', show: (u) => any(u, 'rundown'), view: rundown },
    { id: 'inventaris', label: 'Perlengkapan', show: (u) => any(u, 'operasional'), view: inventaris },
    { id: 'konsumsi', label: 'Konsumsi', show: (u) => any(u, 'konsumsi'), view: konsumsi }] },
  { group: 'Hari-H', items: [
    { id: 'registrasi', label: 'Registrasi peserta', show: (u) => can(u, 'peserta', ['K']), view: registrasi },
    { id: 'peserta', label: 'Peserta & rekap', show: (u) => can(u, 'peserta', ['K', 'L']), view: peserta }] },
  { group: 'Edukasi', items: [
    { id: 'materi', label: 'Materi & kuis', show: (u) => any(u, 'materi'), view: materi },
    { id: 'game', label: 'Game & undian', show: (u) => can(u, 'materi', ['K']) || can(u, 'rundown', ['K']) || can(u, 'evaluasi', ['K']), view: game },
    { id: 'dokumentasi', label: 'Dokumentasi', show: (u) => any(u, 'materi'), view: dokumentasi },
    { id: 'evaluasi', label: 'Evaluasi', show: () => true, view: evaluasi }] },
  { group: 'Hasil', items: [
    { id: 'sertifikat', label: 'Sertifikat', show: (u) => can(u, 'sertifikat', ['K', 'L']), view: sertifikat },
    { id: 'laporan', label: 'Laporan & arsip', show: () => true, view: laporan }] },
  { group: 'Sistem', items: [
    { id: 'pengaturan', label: 'Pengaturan', show: (u) => can(u, 'pengaturan', ['K', 'L']), view: pengaturan },
    { id: 'audit', label: 'Audit log', show: (u) => can(u, 'audit', ['K', 'L']), view: audit },
    { id: 'uji', label: 'Uji sistem', show: (u) => can(u, 'uji', ['K', 'L']), view: (m, c) => renderUji(m, c.user, can) },
    { id: 'akun', label: 'Akun saya', show: () => true, view: akun }] }
];
const ALL = NAV.flatMap((g) => g.items);

const go = (page) => { if (location.hash !== '#/' + page) location.hash = '#/' + page; else route(); };

function ctxFor() {
  const u = state.user;
  return {
    user: u,
    isAdmin: can(u, '__admin__', []) || !!(u.perms['*'] && u.perms['*'].includes('K')),
    can: (m, l) => can(u, m, l),
    logout,
    forceLogout: () => { clearToken(); state.user = null; localStorage.removeItem(KEY_USER); go('masuk'); },
    refreshNotifications: () => pollNotifications(true)
  };
}

window.addEventListener('hashchange', route);
window.addEventListener('pkm:logout', (e) => { state.user = null; localStorage.removeItem(KEY_USER); toast(e.detail || 'Sesi berakhir.', 'err'); go('masuk'); });
window.addEventListener('pkm:mustchange', () => { if (state.user) state.user.must_change_pw = true; route(); });
window.addEventListener('online', () => updateNetBanner());
window.addEventListener('offline', () => updateNetBanner());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && state.user) pollNotifications(); });

// ====================================================================== router
async function route() {
  const page = (location.hash.replace(/^#\/?/, '') || '').split(/[/?]/)[0];
  if (!apiUrl()) return viewApiSetup();
  if (!getToken()) {
    state.user = null;
    if (page === 'lupa') return viewForgot();
    if (page !== 'masuk') return go('masuk');
    return viewLogin();
  }
  if (!state.user) {
    root.innerHTML = '<div class="loading-line"></div>';
    try { state.user = await api('auth.me'); saveUser(state.user); }
    catch (e) {
      if (!getToken()) return go('masuk');
      const cu = cachedUser();
      if (e.code === 'NETWORK' && cu) { state.user = cu; toast('Offline: memakai data akun terakhir.'); }
      else {
        root.innerHTML = `<div class="auth-wrap"><div class="auth-card"><h1>Tidak dapat memuat</h1><div class="alert err">${esc(errorText(e))}</div><button class="btn block" id="retry">Coba lagi</button></div></div>`;
        $('#retry').addEventListener('click', route);
        return;
      }
    }
  }
  if (state.user.must_change_pw) return viewChangePassword(true);
  if (!page || page === 'masuk' || page === 'lupa') return go('beranda');
  if (page === 'ganti-sandi') return viewChangePassword(false);
  const item = ALL.find((n) => n.id === page);
  if (!item || !item.show(state.user)) return go('beranda');
  const main = renderShell(page);
  try { await item.view(main, ctxFor()); }
  catch (e) { main.innerHTML = `<div class="alert err">${esc(errorText(e))}</div><button class="btn secondary" id="again">Coba lagi</button>`; const b = $('#again'); if (b) b.addEventListener('click', route); }
  pollNotifications();
}

// ====================================================================== shell
function renderShell(active) {
  const u = state.user;
  const groups = NAV.map((g) => ({ group: g.group, items: g.items.filter((n) => n.show(u)) })).filter((g) => g.items.length);
  const visible = groups.flatMap((g) => g.items);
  const prefer = ['beranda', 'tugas', can(u, 'peserta', ['K']) ? 'registrasi' : 'agenda'];
  const primary = prefer.map((id) => visible.find((n) => n.id === id)).filter(Boolean);
  const link = (n) => `<a href="#/${n.id}" class="${n.id === active ? 'active' : ''}" ${n.id === active ? 'aria-current="page"' : ''}>${icon(ICON_MAP[n.id] || 'log')}<span>${esc(n.label)}</span></a>`;
  root.innerHTML = `
    <div id="net-banner"></div>
    <header class="topbar">
      <a class="brand" href="#/beranda"><span class="brand-mark">3A2</span><span>PKM 3A2</span></a>
      <span class="spacer"></span>
      <button class="bell" id="bell" type="button" aria-label="Notifikasi">${icon('bell')}<span class="count hidden" id="bell-n">0</span></button>
      <span class="user-chip">${esc(u.nama)}</span>
    </header>
    <div class="layout">
      <aside class="sidebar"><nav aria-label="Menu utama">${groups.map((g) => `<div class="nav-group">${esc(g.group)}</div>${g.items.map(link).join('')}`).join('')}</nav></aside>
      <main class="content" id="main" tabindex="-1"></main>
    </div>
    <nav class="bottom-nav" aria-label="Navigasi">${primary.map(link).join('')}
      <button type="button" id="open-menu" aria-haspopup="dialog">${icon('menu')}<span>Menu</span></button></nav>`;
  $('#open-menu').addEventListener('click', () => openDrawer(groups, active));
  $('#bell').addEventListener('click', openNotifications);
  updateNetBanner();
  renderBell();
  return $('#main');
}

function openDrawer(groups, active) {
  const back = document.createElement('div');
  back.className = 'drawer-backdrop';
  const dr = document.createElement('div');
  dr.className = 'drawer';
  dr.setAttribute('role', 'dialog');
  dr.setAttribute('aria-label', 'Menu');
  dr.innerHTML = `<div class="drawer-head"><strong>Menu</strong><button type="button" class="btn ghost small" id="drawer-close">Tutup</button></div>` + groups.map((g) => `<div class="nav-group">${esc(g.group)}</div>` + g.items.map((n) => `<a href="#/${n.id}" class="${n.id === active ? 'active' : ''}">${icon(ICON_MAP[n.id] || 'log')}${esc(n.label)}</a>`).join('')).join('') +
    `<button type="button" class="danger" id="drawer-logout">${icon('logout')}Keluar</button>`;
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const close = () => { back.remove(); dr.remove(); document.removeEventListener('keydown', onKey); };
  document.addEventListener('keydown', onKey);
  back.addEventListener('click', close);
  dr.addEventListener('click', (e) => { if (e.target.closest('a')) close(); });
  document.body.append(back, dr);
  $('#drawer-logout').addEventListener('click', () => { close(); logout(); });
  $('#drawer-close').addEventListener('click', close);
}

function updateNetBanner() {
  const b = $('#net-banner');
  if (b) b.innerHTML = navigator.onLine ? '' : '<div class="banner offline">Offline. Registrasi peserta tetap bisa disimpan di HP dan dikirim saat sinyal kembali.</div>';
}

async function logout() {
  try { await api('auth.logout'); } catch { /* tetap keluar di perangkat */ }
  clearToken(); state.user = null; localStorage.removeItem(KEY_USER); go('masuk');
}

// ====================================================================== notifikasi
const readIds = () => { try { return new Set(JSON.parse(localStorage.getItem('pkm.notifRead') || '[]')); } catch { return new Set(); } };
const saveRead = (s) => localStorage.setItem('pkm.notifRead', JSON.stringify([...s].slice(-300)));

function renderBell() {
  const n = $('#bell-n');
  if (!n) return;
  const read = readIds();
  const unread = state.notif.items.filter((i) => !read.has(i.id)).length;
  n.textContent = unread;
  n.classList.toggle('hidden', !unread);
  setBadge(unread);
}

async function pollNotifications(force = false) {
  if (!state.user || !navigator.onLine) return;
  if (!force && Date.now() - state.notif.at < 5 * 60000) return renderBell();
  try {
    const r = await api('notifications.list');
    const before = new Set(state.notif.items.map((i) => i.id));
    state.notif = { items: r.items, at: Date.now() };
    const read = readIds();
    const fresh = r.items.filter((i) => !before.has(i.id) && !read.has(i.id));
    if (fresh.length && document.visibilityState === 'hidden') notifyDevice(fresh, location.href.split('#')[0]);
    renderBell();
  } catch { /* diam */ }
}
setInterval(() => { if (state.user) pollNotifications(); }, 60000);

function openNotifications() {
  const read = readIds();
  const items = state.notif.items;
  const d = openDialog(`<h2>Notifikasi</h2>
    <ul class="list">${items.map((n) => `<li class="notif-item ${read.has(n.id) ? '' : 'unread'}"><div class="title">${esc(n.judul)}</div><div class="small">${esc(n.isi)}</div>
      <a class="small" href="#/${esc(n.link || 'beranda')}" data-close>Buka</a></li>`).join('') || '<li class="empty">Tidak ada notifikasi.</li>'}</ul>
    <div class="dialog-actions"><button class="btn secondary" id="nr">Muat ulang</button><button class="btn" data-close>Tandai dibaca</button></div>`, {
    onClose: () => { const s = readIds(); items.forEach((i) => s.add(i.id)); saveRead(s); renderBell(); }
  });
  $('#nr', d).addEventListener('click', async () => { await pollNotifications(true); d.close(); openNotifications(); });
}

// ====================================================================== halaman publik aplikasi
function authCard(inner) {
  root.innerHTML = `<div class="auth-wrap"><div class="auth-card">
    <div class="brand"><span class="brand-mark">3A2</span><span>Sistem Manajemen PKM 3A2</span></div>${inner}</div></div>`;
}

function pwField(id, label, autocomplete, hint = '') {
  return `<div class="field"><label for="${id}">${esc(label)}</label>
    <div class="pw-wrap"><input id="${id}" type="password" autocomplete="${autocomplete}" required>
    <button type="button" class="btn ghost small pw-toggle" data-toggle="${id}">Lihat</button></div>
    ${hint ? `<div class="hint">${esc(hint)}</div>` : ''}</div>`;
}

function bindPwToggles(scope = root) {
  $$('[data-toggle]', scope).forEach((b) => b.addEventListener('click', () => {
    const inp = document.getElementById(b.dataset.toggle);
    const show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    b.textContent = show ? 'Sembunyi' : 'Lihat';
  }));
}


function viewApiSetup() {
  authCard(`
    <h1>Hubungkan ke server</h1>
    <p class="muted small">Tempel URL Web App Apps Script (berakhiran <span class="mono">/exec</span>) dari langkah deploy. URL disimpan di perangkat ini saja.</p>
    <div id="msg"></div>
    <form id="f">
      <div class="field"><label for="url">URL API</label>
        <input id="url" type="url" inputmode="url" placeholder="https://script.google.com/macros/s/…/exec" required></div>
      <button class="btn block" type="submit">Cek koneksi dan simpan</button>
    </form>`);
  $('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = $('#url').value.trim();
    if (!/^https:\/\//.test(url) && !/^\/|^http:\/\/localhost/.test(url)) return showMsg($('#msg'), 'URL harus diawali https://');
    const done = busy(e.submitter);
    try {
      const r = await apiRaw('poc.ping', {}, { url, token: null });
      setApiUrl(url);
      toast(`Terhubung ke ${r.data.app} v${r.data.version} (${r.clientMs} ms)`, 'ok');
      go('masuk');
    } catch (err) {
      showMsg($('#msg'), 'Gagal terhubung: ' + errorText(err));
    } finally { done(); }
  });
}

function viewLogin() {
  authCard(`
    <h1>Masuk panitia</h1>
    <p class="muted small">Gunakan nomor WhatsApp yang didaftarkan Ketua/Admin.</p>
    <div id="msg"></div>
    <form id="f" novalidate>
      <div class="field"><label for="phone">Nomor WhatsApp</label>
        <input id="phone" type="tel" inputmode="tel" autocomplete="username" placeholder="08xxxxxxxxxx" required></div>
      ${pwField('pw', 'Kata sandi', 'current-password')}
      <button class="btn block" type="submit">Masuk</button>
    </form>
    <p class="center mt-16"><a href="#/lupa">Lupa kata sandi?</a></p>
    <p class="center small muted">Belum punya akun? Akun dibuat oleh Ketua/Admin.<br><a href="../">Kembali ke situs publik</a></p>`);
  bindPwToggles();
  $('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    const phone = $('#phone').value.trim();
    const password = $('#pw').value;
    if (!phone || !password) return showMsg($('#msg'), 'Isi nomor WhatsApp dan kata sandi.');
    const done = busy(e.submitter, 'Memeriksa…');
    try {
      const r = await api('auth.login', { phone, password, deviceLabel: deviceLabel() }, { token: null });
      setToken(r.token);
      state.user = r.user;
      saveUser(r.user);
      go('beranda');
    } catch (err) {
      showMsg($('#msg'), errorText(err));
      done();
    }
  });
}

function viewForgot() {
  let phone = '';
  let ticket = '';
  let cooldown = 0;
  let timer = null;
  const steps = (n) => `<div class="steps" aria-hidden="true">${[1, 2, 3].map((i) => `<span class="${i <= n ? 'on' : ''}"></span>`).join('')}</div>`;

  const step1 = () => {
    authCard(`${steps(1)}<h1>Lupa kata sandi</h1>
      <p class="muted small">Masukkan nomor WhatsApp akun Anda. Kode OTP 6 angka akan dikirim lewat WhatsApp.</p>
      <div id="msg"></div>
      <form id="f"><div class="field"><label for="phone">Nomor WhatsApp</label>
        <input id="phone" type="tel" inputmode="tel" autocomplete="username" placeholder="08xxxxxxxxxx" required></div>
        <button class="btn block" type="submit">Kirim kode OTP</button></form>
      <p class="center mt-16"><a href="#/masuk">Kembali ke halaman masuk</a></p>`);
    $('#f').addEventListener('submit', async (e) => {
      e.preventDefault();
      phone = $('#phone').value.trim();
      const done = busy(e.submitter, 'Mengirim…');
      try {
        const r = await api('auth.requestOtp', { phone }, { token: null });
        step2(r.message);
      } catch (err) { showMsg($('#msg'), errorText(err)); done(); }
    });
  };

  const step2 = (info) => {
    authCard(`${steps(2)}<h1>Masukkan kode OTP</h1>
      <div class="alert info small">${esc(info)}</div>
      <div id="msg"></div>
      <form id="f"><div class="field"><label for="code">Kode OTP</label>
        <input id="code" class="otp-input" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required></div>
        <button class="btn block" type="submit">Lanjut</button></form>
      <p class="center mt-16"><button class="btn ghost" id="resend" type="button"></button></p>
      <p class="center small"><a href="#/masuk">Batal</a></p>`);
    const resend = $('#resend');
    const tick = () => {
      resend.disabled = cooldown > 0;
      resend.textContent = cooldown > 0 ? `Kirim ulang dalam ${cooldown} detik` : 'Kirim ulang kode';
      if (cooldown > 0) cooldown--; else { clearInterval(timer); timer = null; }
    };
    cooldown = 60; clearInterval(timer); timer = setInterval(tick, 1000); tick();
    resend.addEventListener('click', async () => {
      try { await api('auth.requestOtp', { phone }, { token: null }); toast('Permintaan kode dikirim ulang.'); cooldown = 60; if (!timer) timer = setInterval(tick, 1000); tick(); }
      catch (err) { showMsg($('#msg'), errorText(err)); }
    });
    $('#f').addEventListener('submit', async (e) => {
      e.preventDefault();
      const done = busy(e.submitter, 'Memeriksa…');
      try {
        const r = await api('auth.verifyOtp', { phone, code: $('#code').value.trim() }, { token: null });
        ticket = r.ticket; clearInterval(timer); step3();
      } catch (err) { showMsg($('#msg'), errorText(err)); done(); }
    });
  };

  const step3 = () => {
    authCard(`${steps(3)}<h1>Buat kata sandi baru</h1>
      <p class="muted small">Minimal 8 karakter. Jangan memakai nomor telepon. Semua perangkat lain akan dikeluarkan.</p>
      <div id="msg"></div>
      <form id="f">${pwField('pw1', 'Kata sandi baru', 'new-password')}${pwField('pw2', 'Ulangi kata sandi baru', 'new-password')}
        <button class="btn block" type="submit">Simpan kata sandi</button></form>`);
    bindPwToggles();
    $('#f').addEventListener('submit', async (e) => {
      e.preventDefault();
      if ($('#pw1').value !== $('#pw2').value) return showMsg($('#msg'), 'Kedua kata sandi tidak sama.');
      const done = busy(e.submitter, 'Menyimpan…');
      try {
        await api('auth.resetPassword', { ticket, newPassword: $('#pw1').value }, { token: null });
        toast('Kata sandi diperbarui. Silakan masuk.', 'ok');
        go('masuk');
      } catch (err) { showMsg($('#msg'), errorText(err)); done(); }
    });
  };
  step1();
}

function viewChangePassword(forced) {
  const body = `
    <h1>${forced ? 'Buat kata sandi pribadi' : 'Ganti kata sandi'}</h1>
    <p class="muted small">${forced ? 'Anda masuk dengan kata sandi awal dari Admin. Buat kata sandi pribadi sebelum melanjutkan.' : 'Perangkat lain akan dikeluarkan setelah kata sandi diganti.'}</p>
    <div id="msg"></div>
    <form id="f">
      ${pwField('old', forced ? 'Kata sandi awal' : 'Kata sandi saat ini', 'current-password')}
      ${pwField('pw1', 'Kata sandi baru', 'new-password', 'Minimal 8 karakter, tidak memakai nomor telepon.')}
      ${pwField('pw2', 'Ulangi kata sandi baru', 'new-password')}
      <button class="btn block" type="submit">Simpan</button>
    </form>
    ${forced ? '<p class="center mt-16"><button class="btn ghost" id="lo" type="button">Keluar</button></p>' : ''}`;
  if (forced) authCard(body);
  else { const main = renderShell('akun'); main.innerHTML = `<div class="card">${body}</div>`; }
  bindPwToggles();
  if (forced) $('#lo').addEventListener('click', logout);
  $('#f').addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('#pw1').value !== $('#pw2').value) return showMsg($('#msg'), 'Kedua kata sandi baru tidak sama.');
    const done = busy(e.submitter, 'Menyimpan…');
    try {
      const r = await api('auth.changePassword', { oldPassword: $('#old').value, newPassword: $('#pw1').value });
      state.user.must_change_pw = false;
      toast('Kata sandi disimpan.' + (r.otherSessionsRevoked ? ` ${r.otherSessionsRevoked} perangkat lain dikeluarkan.` : ''), 'ok');
      go(forced ? 'beranda' : 'akun');
    } catch (err) { showMsg($('#msg'), errorText(err)); done(); }
  });
}


registerSW('../sw.js');
route();
