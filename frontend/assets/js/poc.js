/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * poc.js — Halaman "Uji Sistem": membuktikan arsitektur di perangkat dan server sungguhan.
 * Setiap uji melaporkan LULUS / GAGAL / PERLU CEK beserta waktu dan detail.
 * Hasil bisa disalin untuk dicatat di PROJECT_STATUS.md.
 */
import { api, apiRaw, apiUrl, uuid } from './api.js';
import { esc, $, toast, copyText, compressImage, blobToBase64, errorText } from './ui.js';

const PASS = 'pass', FAIL = 'fail', WARN = 'warn';

function smallTestImage() {
  const c = document.createElement('canvas');
  c.width = 320; c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#e7effc'; g.fillRect(0, 0, 320, 200);
  g.fillStyle = '#0f2a4a'; g.font = '20px sans-serif';
  g.fillText('Uji unggah PKM-UNTARA', 24, 90);
  g.fillText(new Date().toISOString(), 24, 124);
  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}

function buildTests(user, can) {
  const isAdmin = can(user, 'pengaturan', ['K']);
  return [
    {
      id: 't1', title: 'Frontend terhubung ke backend',
      run: async () => {
        const times = [];
        let last;
        for (let i = 0; i < 3; i++) { last = await apiRaw('poc.ping', {}, { token: null }); times.push(last.clientMs); }
        const avg = Math.round(times.reduce((a, b) => a + b, 0) / times.length);
        const c = last.data.configured;
        return { status: PASS, detail: `Rata-rata ${avg} ms (3 kali). Server v${last.data.version}. Konfigurasi: sheet ${c.spreadsheet ? 'ya' : 'tidak'}, drive ${c.drive ? 'ya' : 'tidak'}, mpwa ${c.mpwa ? 'ya' : 'belum'}.` };
      }
    },
    {
      id: 't2', title: 'Backend menulis dan membaca Google Sheets',
      run: async () => {
        const r = await apiRaw('poc.sheetRoundtrip');
        return r.data.match
          ? { status: PASS, detail: `Ditulis ${r.data.written}, dibaca ${r.data.readBack}. Server ${r.data.ms} ms, total ${r.clientMs} ms.` }
          : { status: FAIL, detail: `Nilai tidak cocok: ditulis ${r.data.written}, dibaca ${r.data.readBack}.` };
      }
    },
    {
      id: 't3', title: 'Sistem mengenali pengguna yang login',
      run: async () => {
        const r = await api('poc.whoami');
        const okId = r.nomor_akun === user.nomor_akun;
        return { status: okId ? PASS : FAIL, detail: `${r.nama} (${r.nomor_akun}), peran: ${r.roles.map((x) => x.kode).join(', ') || '–'}.` };
      }
    },
    {
      id: 't4', title: 'Hak akses diterapkan di server',
      run: async () => {
        let noToken = '';
        try { await apiRaw('poc.whoami', {}, { token: 'token-palsu-untuk-uji-hak-akses-0000' }); noToken = 'DITERIMA (salah)'; }
        catch (e) { noToken = e.code === 'UNAUTHENTICATED' ? 'ditolak' : 'error lain: ' + e.code; }
        let adminOnly = '';
        try { await api('poc.adminOnly'); adminOnly = 'diizinkan'; }
        catch (e) { adminOnly = e.code === 'FORBIDDEN' ? 'ditolak' : 'error lain: ' + e.code; }
        const expectAdmin = isAdmin ? 'diizinkan' : 'ditolak';
        const ok = noToken === 'ditolak' && adminOnly === expectAdmin;
        return {
          status: ok ? PASS : FAIL,
          detail: `Token palsu: ${noToken}. Aksi khusus Admin untuk akun ini: ${adminOnly} (seharusnya ${expectAdmin}).` +
            (isAdmin ? ' Ulangi uji ini dengan akun Anggota untuk memastikan penolakan.' : '')
        };
      }
    },
    {
      id: 't5', title: 'Unggah berkas ke Google Drive',
      needsFile: true,
      run: async () => {
        const input = $('#t5-file');
        const file = input && input.files && input.files[0];
        let blob, name, mime, note;
        if (file && file.type.startsWith('image/')) {
          const c = await compressImage(file);
          blob = c.blob; name = (file.name || 'foto').replace(/\.\w+$/, '') + '.jpg'; mime = 'image/jpeg';
          note = `Foto ${Math.round(file.size / 1024)} KB dikompres menjadi ${Math.round(blob.size / 1024)} KB (${c.width}×${c.height}).`;
        } else if (file) {
          blob = file; name = file.name; mime = file.type || 'application/octet-stream';
          note = `Berkas ${Math.round(file.size / 1024)} KB.`;
        } else {
          blob = await smallTestImage(); name = 'uji-otomatis.png'; mime = 'image/png';
          note = 'Gambar uji otomatis (pilih foto untuk menguji kamera/galeri iPhone).';
        }
        const r = await apiRaw('poc.upload', { file: { name, mimeType: mime, base64: await blobToBase64(blob) } });
        return { status: PASS, detail: `${note} Tersimpan di Drive (${r.data.size} byte), ${r.clientMs} ms.` };
      }
    },
    {
      id: 't6', title: 'Menangani 10 permintaan bersamaan',
      run: async () => {
        const t0 = performance.now();
        const results = await Promise.allSettled(Array.from({ length: 10 }, () => apiRaw('poc.counter', {}, { requestId: uuid(), timeoutMs: 60000 })));
        const ms = Math.round(performance.now() - t0);
        const vals = results.filter((x) => x.status === 'fulfilled').map((x) => x.value.data.value).sort((a, b) => a - b);
        const errs = results.filter((x) => x.status === 'rejected').map((x) => x.reason.code || x.reason.message);
        const unique = new Set(vals).size === vals.length;
        const consecutive = vals.length < 2 || vals[vals.length - 1] - vals[0] === vals.length - 1;
        const status = errs.length === 0 && unique && consecutive ? PASS : (unique ? WARN : FAIL);
        return { status, detail: `${vals.length}/10 berhasil dalam ${ms} ms, nomor ${vals.join(', ') || '–'}; unik: ${unique ? 'ya' : 'TIDAK'}, berurutan: ${consecutive ? 'ya' : 'tidak'}${errs.length ? '; gagal: ' + errs.join(', ') : ''}.` };
      }
    },
    {
      id: 't7', title: 'Tampilan di iPhone',
      run: async () => {
        const ua = navigator.userAgent;
        const iphone = /iPhone/.test(ua);
        const width = window.innerWidth;
        const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
        const inputs = Array.from(document.querySelectorAll('input, select, textarea'));
        const smallFont = inputs.filter((i) => parseFloat(getComputedStyle(i).fontSize) < 16).length;
        const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
        const ok = smallFont === 0 && !overflow;
        return {
          status: ok ? WARN : FAIL,
          detail: `${iphone ? 'iPhone' : 'Bukan iPhone'}, lebar ${width}px, DPR ${window.devicePixelRatio}, ${standalone ? 'mode aplikasi (Home Screen)' : 'di browser'}. ` +
            `Input < 16px: ${smallFont}. Geser horizontal: ${overflow ? 'ADA' : 'tidak'}. Cek otomatis ${ok ? 'lulus' : 'gagal'}; tetap perlu konfirmasi visual Anda.`
        };
      }
    },
    {
      id: 't8', title: 'MPWA mengirim pesan WhatsApp',
      adminOnly: true,
      run: async () => {
        if (!isAdmin) return { status: WARN, detail: 'Hanya Admin yang bisa menjalankan uji ini.' };
        const r = await api('poc.mpwaTest');
        if (!r.status.configured) return { status: FAIL, detail: `BELUM TERHUBUNG. Isi Script Properties: ${r.status.missing.join(', ')}.` };
        return r.ok
          ? { status: WARN, detail: `Penyedia menjawab sukses (${r.summary}) ke ${r.to}. Konfirmasi: apakah pesan uji masuk di WhatsApp Anda?` }
          : { status: FAIL, detail: `${r.summary}. Cocokkan MPWA_SEND_PATH, format, dan nama parameter dengan API Docs MPWA.` };
      }
    },
    {
      id: 't9', title: 'Kecepatan hash kata sandi (menentukan iterasi)',
      adminOnly: true,
      run: async () => {
        if (!isAdmin) return { status: WARN, detail: 'Hanya Admin yang bisa menjalankan uji ini.' };
        const r = await api('poc.hashBench', {}, { timeoutMs: 90000 });
        const list = r.results.map((x) => `${x.iterations.toLocaleString('id-ID')} iterasi = ${x.ms} ms`).join('; ');
        const advice = r.recommended !== r.current ? ` Sarankan ubah Script Property PBKDF2_ITER menjadi ${r.recommended}.` : ' Pengaturan sekarang sudah sesuai.';
        return { status: PASS, detail: `${list}. Saat ini ${r.current}.${advice}` };
      }
    },
    {
      id: 't10', title: 'Aplikasi PWA siap offline (service worker & cache)',
      run: async () => {
        if (!('serviceWorker' in navigator)) return { status: FAIL, detail: 'Browser tidak mendukung service worker.' };
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg || !reg.active) return { status: FAIL, detail: 'Service worker belum aktif. Muat ulang halaman sekali, lalu ulangi uji.' };
        const keys = await caches.keys();
        let n = 0;
        for (const k of keys) n += (await (await caches.open(k)).keys()).length;
        const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
        const notif = 'Notification' in window ? Notification.permission : 'tidak didukung';
        const detail = `Service worker aktif, ${n} berkas tersimpan untuk offline (${keys.join(', ')}). Mode: ${standalone ? 'aplikasi Layar Utama' : 'browser'}. Izin notifikasi: ${notif}.`;
        if (n < 20) return { status: FAIL, detail: detail + ' Cache belum lengkap; muat ulang saat online.' };
        return { status: standalone ? PASS : WARN, detail: standalone ? detail : detail + ' Pasang ke Layar Utama lalu jalankan uji ini dari ikon aplikasi.' };
      }
    }
  ];
}

export function renderUji(main, user, can) {
  const tests = buildTests(user, can);
  const results = {};
  main.innerHTML = `
    <div class="page-head"><div><h1>Uji Sistem</h1>
      <p class="muted small">Membuktikan arsitektur berjalan di server dan perangkat sungguhan. Jalankan dari iPhone dan laptop, lalu salin hasilnya.</p></div>
      <div class="btn-row"><button class="btn" id="run-all">Jalankan semua</button><button class="btn secondary" id="copy">Salin hasil</button></div></div>
    <div class="alert info small">Server: <span class="mono">${esc(apiUrl())}</span></div>
    <div class="card"><div id="tests">${tests.map((t, i) => `
      <div class="test-item" id="${t.id}">
        <span class="test-no">${i + 1}</span>
        <div><div class="title">${esc(t.title)}${t.adminOnly ? ' <span class="badge">Admin</span>' : ''}</div>
          ${t.needsFile ? `<div class="field mt-8 mb-0"><label for="t5-file" class="small">Pilih foto/PDF (opsional)</label><input type="file" id="t5-file" accept="image/*,application/pdf"></div>` : ''}
          <div class="detail" id="${t.id}-d">Belum dijalankan.</div></div>
        <button class="btn secondary small" data-run="${t.id}">Jalankan</button>
      </div>`).join('')}</div></div>`;

  const setResult = (t, r, ms) => {
    results[t.id] = { ...r, ms };
    const el = $('#' + t.id);
    el.classList.remove(PASS, FAIL, WARN);
    el.classList.add(r.status);
    const label = r.status === PASS ? 'LULUS' : r.status === FAIL ? 'GAGAL' : 'PERLU CEK';
    const d = $('#' + t.id + '-d');
    d.className = 'detail' + (r.status === FAIL ? ' err' : '');
    d.textContent = `${label} · ${ms} ms · ${r.detail}`;
  };

  const runOne = async (t) => {
    const btn = main.querySelector(`[data-run="${t.id}"]`);
    btn.disabled = true;
    $('#' + t.id + '-d').textContent = 'Menjalankan…';
    const t0 = performance.now();
    try { setResult(t, await t.run(), Math.round(performance.now() - t0)); }
    catch (e) { setResult(t, { status: FAIL, detail: `${e.code || 'ERROR'}: ${errorText(e)}` }, Math.round(performance.now() - t0)); }
    finally { btn.disabled = false; }
  };

  main.addEventListener('click', (e) => {
    const b = e.target.closest('[data-run]');
    if (b) runOne(tests.find((t) => t.id === b.dataset.run));
  });
  $('#run-all').addEventListener('click', async (e) => {
    e.target.disabled = true;
    for (const t of tests) await runOne(t);
    e.target.disabled = false;
    toast('Semua uji selesai. Tekan "Salin hasil".', 'ok');
  });
  $('#copy').addEventListener('click', async () => {
    const lines = tests.map((t, i) => {
      const r = results[t.id];
      if (!r) return `${i + 1}. ${t.title}: BELUM DIJALANKAN`;
      const label = r.status === PASS ? 'LULUS' : r.status === FAIL ? 'GAGAL' : 'PERLU CEK';
      return `${i + 1}. ${t.title}: ${label} (${r.ms} ms) — ${r.detail}`;
    });
    const text = `Hasil Uji Sistem PKM-UNTARA\nWaktu: ${new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB\nPerangkat: ${navigator.userAgent}\nAkun: ${user.nomor_akun}\n\n${lines.join('\n')}`;
    toast((await copyText(text)) ? 'Hasil disalin. Tempel ke chat atau PROJECT_STATUS.md.' : 'Gagal menyalin.', 'ok');
  });
}
