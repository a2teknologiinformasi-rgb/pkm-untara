/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Keuangan: ringkasan, iuran bertahap, pembayaran, pemasukan, pengeluaran (pengajuan -> verifikasi -> persetujuan -> pembayaran),
 * anggaran vs realisasi, rekonsiliasi kas.
 */
import { api, apiSWR } from '../api.js';
import { howto, flow } from '../guide.js';
import { esc, $, $$, toast, busy, openDialog, confirmDialog, errorText, badge, money, bars, tabs, dateTime } from '../ui.js';
import { crudPage, getRefs, refName, uploadFile, viewFile } from '../crud.js';

export async function keuangan(main, ctx) {
  const full = ctx.can('keuangan', ['K', 'L']);
  const manage = ctx.can('keuangan', ['K']);
  const list = full
    ? [{ id: 'ringkasan', label: 'Ringkasan' }, { id: 'pengeluaran', label: 'Pengeluaran' }, { id: 'iuran', label: 'Iuran' }, { id: 'bayar', label: 'Pembayaran iuran' }, { id: 'pemasukan', label: 'Pemasukan lain' }, { id: 'rab', label: 'RAB' }, { id: 'anggaran', label: 'Anggaran' }]
    : [{ id: 'saya', label: 'Iuran saya' }, { id: 'pengeluaran', label: 'Pengajuan saya' }];
  let active = sessionStorage.getItem('pkm.tabKeu');
  if (!list.some((t) => t.id === active)) active = list[0].id;
  main.innerHTML = `<div class="page-head"><div><h1>Keuangan</h1><p class="muted small">Saldo resmi hanya berkurang oleh pengeluaran yang sudah disetujui Ketua dan dibayar dengan bukti.</p></div></div>
    <div id="act"></div>
    ${howto('keuangan', 'Panduan keuangan: siapa mengerjakan apa', `
      <p class="small">Ada tiga jenis catatan uang. Yang <strong>mencatat langsung</strong> hanya Bendahara; panitia lain tidak perlu menginput pembayarannya sendiri.</p>
      ${flow([
        ['Iuran panitia (uang masuk dari anggota)', 'Anggota menyerahkan iuran ke Bendahara (tunai atau transfer). Bendahara membuka tab Iuran, menekan "Catat pembayaran", dan bukti bisa difoto. Status Belum bayar/Sebagian/Lunas dihitung otomatis. Anggota hanya melihat "Iuran saya".'],
        ['Pemasukan lain (donasi, sisa dana, dll.)', 'Bendahara mencatat langsung di tab Pemasukan lain beserta bukti.'],
        ['Pengeluaran (belanja)', 'Penanggung jawab divisi: tab Pengeluaran > Tambah (isi kebutuhan, nominal, foto nota) > "Kirim pengajuan".'],
        ['Verifikasi Bendahara', 'Bendahara memeriksa kelengkapan dan kesesuaian dengan anggaran, lalu menekan "Verifikasi".'],
        ['Persetujuan Ketua', 'Ketua menekan "Putuskan" lalu memilih Disetujui, Perlu revisi, atau Ditolak. Tombol ini hanya muncul untuk akun dengan role Ketua. Pengajuan yang menunggu Anda tampil di kartu "Perlu tindakan Anda" di atas.'],
        ['Pembayaran', 'Setelah disetujui, Bendahara membayar, menekan "Catat dibayar", dan melampirkan nota. Baru saat itu saldo resmi berkurang. Pengajuan yang belum disetujui tidak mengurangi saldo.']
      ])}`)}
    ${tabs(list, active)}<div id="tab"></div>`;
  // Kartu "Perlu tindakan Anda": pengajuan yang menunggu keputusan/verifikasi/pembayaran, dari cache dulu lalu diperbarui.
  const paintAction = (rows) => {
    if (!main.isConnected) return;
    const st = (s) => rows.filter((r) => r.status_pengajuan === s).length;
    const ketua = ctx.isKetua;
    const items = [];
    if (ketua) { const n = st('Diajukan') + st('Diverifikasi'); if (n) items.push(`<strong>${n}</strong> pengajuan menunggu keputusan Anda sebagai Ketua`); }
    if (manage) {
      if (st('Diajukan')) items.push(`<strong>${st('Diajukan')}</strong> pengajuan perlu diverifikasi Bendahara`);
      const bayar = rows.filter((r) => r.status_pengajuan === 'Disetujui' && r.status_pembayaran === 'Belum dibayar').length;
      if (bayar) items.push(`<strong>${bayar}</strong> pengajuan disetujui, menunggu dibayar dan diberi nota`);
    }
    const mine = rows.filter((r) => ['Draf', 'Perlu revisi'].includes(r.status_pengajuan) && r._canEdit).length;
    if (mine) items.push(`<strong>${mine}</strong> pengajuan Anda belum dikirim atau perlu revisi`);
    const box = $('#act', main);
    box.innerHTML = items.length
      ? `<div class="alert warn"><strong>Perlu tindakan Anda</strong><ul class="mb-0">${items.map((i) => `<li>${i}</li>`).join('')}</ul><button class="btn small mt-8" id="go-peng">Buka tab Pengeluaran</button></div>`
      : '';
    const go = $('#go-peng', main);
    if (go) go.addEventListener('click', () => { const t = $('[data-tab="pengeluaran"]', main); if (t) t.click(); });
  };
  apiSWR('crud.list', { entity: 'pengeluaran' }, { onUpdate: paintAction }).then(paintAction).catch(() => {});
  const show = async (id) => {
    sessionStorage.setItem('pkm.tabKeu', id);
    $$('.tab', main).forEach((t) => t.classList.toggle('active', t.dataset.tab === id));
    const old = $('#tab', main);
    const box = old.cloneNode(false);
    old.replaceWith(box);
    box.innerHTML = '<div class="skeleton"></div>';
    try { await TABS[id](box, ctx, manage); } catch (e) { box.innerHTML = `<div class="alert err">${esc(errorText(e))}</div>`; }
  };
  $$('.tab', main).forEach((t) => t.addEventListener('click', () => show(t.dataset.tab)));
  await show(active);
}

const TABS = {
  async ringkasan(box, ctx, manage) {
    const s = await api('finance.summary');
    box.innerHTML = `
      <div class="stat-grid">
        <div class="stat"><div class="num">${esc(money(s.saldoResmi))}</div><div class="lbl">Saldo resmi</div></div>
        <div class="stat"><div class="num">${esc(money(s.pemasukan.total))}</div><div class="lbl">Total pemasukan</div></div>
        <div class="stat"><div class="num">${esc(money(s.pengeluaranDibayar))}</div><div class="lbl">Pengeluaran dibayar</div></div>
        <div class="stat"><div class="num">${esc(money(s.iuran.tunggakan))}</div><div class="lbl">Tunggakan iuran</div></div>
      </div>
      <div class="grid two">
        <section class="card"><h2>Komitmen & proses</h2><dl class="kv">
          <dt>Disetujui belum dibayar</dt><dd>${esc(money(s.komitmen))}</dd>
          <dt>Saldo setelah komitmen</dt><dd>${esc(money(s.saldoSetelahKomitmen))}</dd>
          <dt>Menunggu persetujuan</dt><dd>${s.menungguPersetujuan.jumlah} pengajuan (${esc(money(s.menungguPersetujuan.nominal))})</dd>
          <dt>Iuran</dt><dd>${s.iuran.lunas} lunas · ${s.iuran.sebagian} sebagian · ${s.iuran.belum} belum bayar (dari ${s.iuran.wajib})</dd>
          <dt>Iuran diterima</dt><dd>${esc(money(s.iuran.diterima))} dari ${esc(money(s.iuran.totalKewajiban))}</dd></dl></section>
        <section class="card"><h2>Saldo per akun kas</h2>${bars(s.akunKas.map((a) => ({ label: a.akun, value: Math.max(a.saldo, 0) })), { format: money })}
          ${manage ? `<form id="rk" class="mt-16"><h3>Rekonsiliasi</h3><div class="grid two"><div class="field"><label for="rk-a">Akun</label><select id="rk-a">${s.akunKas.map((a) => `<option>${esc(a.akun)}</option>`).join('')}</select></div>
            <div class="field"><label for="rk-v">Saldo fisik/rekening (Rp)</label><input id="rk-v" type="number" inputmode="numeric" required></div></div>
            <button class="btn secondary" type="submit">Bandingkan</button><div id="rk-r" class="mt-8"></div></form>` : ''}</section>
      </div>
      <section class="card"><h2>Anggaran vs realisasi</h2>
        ${s.anggaran.perKategori.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Kategori</th><th>Rencana</th><th>Realisasi</th><th>Selisih</th></tr></thead><tbody>
        ${s.anggaran.perKategori.map((k) => `<tr><td>${esc(k.kategori)}</td><td>${esc(money(k.rencana))}</td><td>${esc(money(k.realisasi))}</td><td>${k.selisih < 0 ? badge('Lebih ' + money(-k.selisih)) : esc(money(k.selisih))}</td></tr>`).join('')}</tbody></table></div>
        <div class="mt-16">${bars(s.anggaran.perKategori.map((k) => ({ label: k.kategori, value: k.realisasi, note: k.rencana ? Math.round(k.realisasi * 100 / k.rencana) + '%' : '' })), { format: money })}</div>` : '<p class="muted">Anggaran belum diisi (tab Anggaran).</p>'}
      </section>
      <section class="card"><h2>Arus kas per minggu</h2>${s.arusMingguan.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Minggu mulai</th><th>Masuk</th><th>Keluar</th></tr></thead><tbody>
        ${s.arusMingguan.map((w) => `<tr><td>${esc(w.minggu)}</td><td>${esc(money(w.masuk))}</td><td>${esc(money(w.keluar))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Belum ada transaksi.</p>'}
        <p class="small muted mt-8 mb-0">Ekspor laporan keuangan PDF/Excel ada di menu Laporan & arsip.</p></section>`;
    const rk = $('#rk', box);
    if (rk) rk.addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const r = await api('finance.reconcile', { akun_kas: $('#rk-a', box).value, saldo_fisik: $('#rk-v', box).value });
        $('#rk-r', box).innerHTML = `<div class="alert ${r.selisih === 0 ? 'ok' : 'warn'}">Sistem ${esc(money(r.sistem))}, fisik ${esc(money(r.fisik))}, selisih ${esc(money(r.selisih))}. Tercatat di audit log.</div>`;
      } catch (err) { toast(errorText(err), 'err'); }
    });
  },

  async saya(box) {
    const d = await api('finance.myDues');
    box.innerHTML = d ? `<section class="card"><h2>Iuran saya</h2><dl class="kv"><dt>Kewajiban</dt><dd>${esc(money(d.kewajiban))}</dd><dt>Sudah dibayar</dt><dd>${esc(money(d.dibayar))}</dd>
      <dt>Sisa</dt><dd>${esc(money(d.sisa))}</dd><dt>Status</dt><dd>${badge(d.status)}</dd>${d.jatuh_tempo ? `<dt>Jatuh tempo</dt><dd>${esc(d.jatuh_tempo)}</dd>` : ''}</dl>
      <p class="small muted mt-8 mb-0">Pembayaran dicatat oleh Bendahara. Hubungi Bendahara jika ada selisih.</p></section>` : '<div class="card"><p class="mb-0">Kewajiban iuran Anda belum dicatat Bendahara.</p></div>';
  },

  async iuran(box, ctx, manage) {
    await crudPage(box, {
      entity: 'iuran', noHead: false, title: 'Kewajiban iuran', folder: 'keuangan',
      desc: 'Status dihitung otomatis dari pembayaran: Belum Bayar, Sebagian, Lunas. Pembayaran bertahap didukung.',
      titleField: 'member_id',
      sub: (r) => `<div class="meta">Dibayar ${esc(money(r._dibayar))} · sisa ${esc(money(r._sisa))}</div><div class="badges">${badge(r._status)}${r._lebih ? badge('Lebih ' + money(r._lebih)) : ''}</div>`,
      actions: manage ? [{ label: 'Catat pembayaran', show: (r) => r._sisa > 0, run: (row, reload) => payDues(row, reload) }] : [],
      toolbar: () => (manage ? [{ label: 'Isi untuk semua anggota', run: (reload) => bulkDues(reload) }] : [])
    });
  },

  async bayar(box) {
    await crudPage(box, { entity: 'bayar_iuran', title: 'Pembayaran iuran', folder: 'keuangan', filters: ['metode'],
      sub: (r) => `<div class="meta">${esc(r._anggota || '')}${r.bukti_file_id ? ' · ada bukti' : ''}</div>`,
      actions: [{ label: 'Lihat bukti', show: (r) => !!r.bukti_file_id, run: (row) => viewFile(row.bukti_file_id) }] });
  },

  async pemasukan(box) {
    await crudPage(box, { entity: 'pemasukan', title: 'Pemasukan lain', folder: 'keuangan', filters: ['akun_kas'],
      actions: [{ label: 'Lihat bukti', show: (r) => !!r.bukti_file_id, run: (row) => viewFile(row.bukti_file_id) }] });
  },

  async rab(box, ctx, manage) {
    const jumlah = (r) => (Number(r.volume) || 0) * (Number(r.harga_satuan) || 0);
    const ringkas = (el, rows) => {
      const per = {}; let total = 0;
      rows.slice().sort((x, y) => String(x.kategori).localeCompare(String(y.kategori))).forEach((r) => { per[r.kategori] = (per[r.kategori] || 0) + jumlah(r); total += jumlah(r); });
      el.innerHTML = rows.length ? `<div class="card"><h2>Ringkasan RAB</h2><div class="table-wrap"><table class="data"><tbody>
        ${Object.keys(per).map((k) => `<tr><td>${esc(k)}</td><td class="nw">${esc(money(per[k]))}</td></tr>`).join('')}
        <tr><td><strong>Total RAB</strong></td><td class="nw"><strong>${esc(money(total))}</strong></td></tr></tbody></table></div>
        <p class="small muted mb-0">Tekan "Sinkronkan ke Anggaran" setelah mengubah RAB supaya perbandingan rencana dan realisasi di Ringkasan ikut berubah. Dana tak terduga tidak dihitung ulang otomatis.</p></div>`
        : '<div class="alert info">RAB masih kosong. Tekan "Isi dari proposal" untuk mengisi 14 butir dari proposal (total sesuai proposal), lalu sesuaikan harganya.</div>';
    };
    await crudPage(box, {
      entity: 'rab', title: 'RAB (rincian anggaran biaya)', titleField: 'nama', filters: ['kategori'],
      desc: 'Rincian tiap barang: volume x harga satuan. Harga masih estimasi dari proposal, perbarui dengan harga dan nota sebenarnya.',
      sub: (r) => `<div class="meta">${esc(r.spesifikasi || '')}</div><div class="meta"><strong>${esc(money(jumlah(r)))}</strong> (${esc(String(r.volume))} ${esc(r.satuan || '')} x ${esc(money(r.harga_satuan))})</div>`,
      table: { doc: 'Rencana Anggaran Biaya (RAB)', ttd: { peran: 'bendahara' }, default: 'tabel', group: (r) => r.kategori, cols: [
        { h: 'No', cls: 'c', v: (r, no) => String(no) },
        { h: 'Kebutuhan', v: (r) => r.nama },
        { h: 'Spesifikasi', v: (r) => r.spesifikasi || '-' },
        { h: 'Vol.', cls: 'c', v: (r) => String(r.volume) },
        { h: 'Satuan', v: (r) => r.satuan || '' },
        { h: 'Harga satuan', cls: 'nw', v: (r) => money(r.harga_satuan) },
        { h: 'Jumlah', cls: 'nw', v: (r) => money(jumlah(r)) }
      ] },
      before: async (el, rows) => ringkas(el, rows),
      onReload: (rows) => { const el = box.querySelector('#before'); if (el) ringkas(el, rows); },
      toolbar: () => (manage ? [
        { label: 'Isi dari proposal', run: async (reload) => { if (!await confirmDialog('Isi RAB dari proposal?', 'Hanya bisa bila RAB masih kosong. Harga adalah estimasi proposal.')) return; try { await api('rab.import'); toast('RAB terisi dari proposal.', 'ok'); await reload(); } catch (e) { toast(errorText(e), 'err'); } } },
        { label: 'Sinkronkan ke Anggaran', run: async () => { try { const r = await api('rab.sync'); toast('Anggaran diperbarui: ' + r.dibuat + ' dibuat, ' + r.diubah + ' diubah. Total ' + money(r.total), 'ok'); } catch (e) { toast(errorText(e), 'err'); } } }
      ] : [])
    });
  },

  async anggaran(box) {
    await crudPage(box, { entity: 'anggaran', title: 'Anggaran per kategori', desc: 'Realisasi dihitung dari pengeluaran yang sudah dibayar.' });
  },

  async pengeluaran(box, ctx, manage) {
    const isKetua = ctx.isKetua; // persetujuan pengeluaran = kewenangan Ketua, bukan Admin sistem
    await crudPage(box, {
      entity: 'pengeluaran', title: 'Pengeluaran', folder: 'keuangan', filters: ['status_pengajuan', 'status_pembayaran', 'budget_id'],
      desc: 'Alur: Draf → Diajukan → Diverifikasi Bendahara → Disetujui Ketua → Dibayar (wajib nota/kuitansi). Saldo hanya berkurang setelah Dibayar.',
      titleField: 'penerima',
      table: { doc: 'Daftar Pengeluaran Kegiatan', ttd: { peran: 'bendahara' }, cols: [
        { h: 'No', cls: 'c', v: (r, no) => String(no) },
        { h: 'Penerima', v: (r) => r.penerima },
        { h: 'Keperluan', v: (r) => r.deskripsi || '-' },
        { h: 'Nominal', cls: 'nw', v: (r) => money(r.nominal) },
        { h: 'Pengajuan', v: (r) => r.status_pengajuan || '-' },
        { h: 'Pembayaran', v: (r) => r.status_pembayaran || '-' }
      ] },
      sub: (r) => `<div class="meta">${esc(r.deskripsi || '')}</div>`,
      actions: [
        { label: 'Kirim pengajuan', show: (r) => ['Draf', 'Perlu revisi'].includes(r.status_pengajuan) && r._canEdit, run: async (row, reload) => { await api('finance.submit', { id: row.id }); toast('Pengajuan dikirim.', 'ok'); reload(); } },
        { label: 'Verifikasi', show: (r) => manage && r.status_pengajuan === 'Diajukan', run: async (row, reload) => { await api('finance.verify', { id: row.id }); toast('Diverifikasi.', 'ok'); reload(); } },
        { label: 'Putuskan', show: (r) => isKetua && ['Diajukan', 'Diverifikasi'].includes(r.status_pengajuan), run: (row, reload) => decide(row, reload) },
        { label: 'Catat dibayar', show: (r) => manage && r.status_pengajuan === 'Disetujui' && r.status_pembayaran === 'Belum dibayar', run: (row, reload) => pay(row, reload) },
        { label: 'Bukti', show: (r) => (r.bukti_file_ids || []).length > 0, run: (row) => openFiles(row.bukti_file_ids) },
        { label: 'Riwayat', run: (row) => history(row) }
      ]
    });
  }
};

async function payDues(row, reload) {
  const d = openDialog(`<h2>Catat pembayaran iuran</h2><p class="muted small">Sisa kewajiban ${esc(money(row._sisa))}.</p>
    <form id="pd"><div class="field"><label for="pd-n">Nominal (Rp)</label><input id="pd-n" type="number" inputmode="numeric" min="1" value="${row._sisa}" required></div>
    <div class="field"><label for="pd-t">Tanggal</label><input id="pd-t" type="date" value="${new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10)}" required></div>
    <div class="field"><label for="pd-m">Metode</label><select id="pd-m"><option>Tunai</option><option>Transfer</option><option>E-wallet</option></select></div>
    <div class="field"><label for="pd-a">Masuk ke akun kas</label><select id="pd-a"><option>Tunai</option><option>Rekening Bendahara</option><option>E-wallet</option></select></div>
    <div class="field"><label>Bukti (opsional)</label><input type="file" id="pd-f" accept="image/*,application/pdf"></div>
    <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn" type="submit">Simpan</button></div></form>`);
  $('#pd', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    const done = busy(e.submitter, 'Menyimpan…');
    try {
      const f = $('#pd-f', d).files[0];
      const bukti = f ? await uploadFile(f, 'keuangan') : '';
      await api('crud.save', { entity: 'bayar_iuran', record: { dues_id: row.id, nominal: $('#pd-n', d).value, tanggal: $('#pd-t', d).value, metode: $('#pd-m', d).value, akun_kas: $('#pd-a', d).value, bukti_file_id: bukti } });
      toast('Pembayaran dicatat.', 'ok'); d.close(); reload();
    } catch (err) { toast(errorText(err), 'err'); done(); }
  });
}

async function bulkDues(reload) {
  const refs = await getRefs(true);
  const existing = await api('crud.list', { entity: 'iuran' });
  const have = new Set(existing.map((x) => x.member_id));
  const todo = refs.members.filter((m) => !have.has(m.id));
  if (!todo.length) return toast('Semua anggota aktif sudah punya data iuran.');
  const d = openDialog(`<h2>Isi kewajiban iuran</h2><p class="muted small">${todo.length} anggota belum punya data iuran. Semua dibuat sekaligus.</p>
    <form id="bd"><div class="field"><label for="bd-n">Nominal per anggota (Rp)</label><input id="bd-n" type="number" inputmode="numeric" min="0" value="50000" required><div class="hint">Usulan Rp50.000 sesuai proposal (29 panitia). Ubah bila berbeda.</div></div>
    <div class="field"><label for="bd-j">Jatuh tempo (opsional)</label><input id="bd-j" type="date"></div>
    <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn" type="submit">Simpan untuk ${todo.length} anggota</button></div></form>`);
  $('#bd', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    const done = busy(e.submitter, 'Menyimpan…');
    try {
      const r = await api('finance.bulkDues', { nominal: $('#bd-n', d).value, jatuh_tempo: $('#bd-j', d).value }, { timeoutMs: 60000 });
      toast(`${r.dibuat} data iuran dibuat.`, 'ok'); d.close(); reload();
    } catch (err) { toast(errorText(err), 'err'); done(); }
  });
}

async function decide(row, reload) {
  const d = openDialog(`<h2>Keputusan pengeluaran</h2><dl class="kv"><dt>Penerima</dt><dd>${esc(row.penerima)}</dd><dt>Nominal</dt><dd>${esc(money(row.nominal))}</dd><dt>Kebutuhan</dt><dd>${esc(row.deskripsi)}</dd></dl>
    <form id="dc" class="mt-16"><div class="field"><label for="dc-k">Keputusan</label><select id="dc-k"><option>Disetujui</option><option>Perlu revisi</option><option>Ditolak</option></select></div>
    <div class="field"><label for="dc-c">Catatan (wajib bila ditolak/revisi)</label><textarea id="dc-c"></textarea></div>
    <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn" type="submit">Simpan keputusan</button></div></form>`);
  $('#dc', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    try { await api('finance.decide', { id: row.id, keputusan: $('#dc-k', d).value, catatan: $('#dc-c', d).value }); toast('Keputusan disimpan.', 'ok'); d.close(); reload(); }
    catch (err) { toast(errorText(err), 'err'); }
  });
}

async function pay(row, reload) {
  const d = openDialog(`<h2>Catat pembayaran</h2><p>${esc(row.penerima)} · ${esc(money(row.nominal))}</p>
    <form id="py"><div class="field"><label for="py-a">Dibayar dari akun kas</label><select id="py-a">${['Tunai', 'Rekening Bendahara', 'E-wallet'].map((a) => `<option ${a === row.akun_kas ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
    <div class="field"><label for="py-f">Nota/kuitansi/bukti transfer ${(row.bukti_file_ids || []).length ? '(opsional, sudah ada ' + row.bukti_file_ids.length + ')' : '(wajib)'}</label><input type="file" id="py-f" accept="image/*,application/pdf"></div>
    <div class="dialog-actions"><button type="button" class="btn secondary" data-close>Batal</button><button class="btn" type="submit">Tandai dibayar</button></div></form>`);
  $('#py', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    const done = busy(e.submitter, 'Menyimpan…');
    try {
      const f = $('#py-f', d).files[0];
      const bukti = f ? await uploadFile(f, 'keuangan') : '';
      await api('finance.pay', { id: row.id, akun_kas: $('#py-a', d).value, bukti_file_id: bukti });
      toast('Pengeluaran dibayar.', 'ok'); d.close(); reload();
    } catch (err) { toast(errorText(err), 'err'); done(); }
  });
}

function openFiles(ids) {
  if (ids.length === 1) return viewFile(ids[0]);
  const d = openDialog(`<h2>Bukti transaksi</h2>${ids.map((id, i) => `<button class="btn secondary small" data-view="${esc(id)}">Bukti ${i + 1}</button>`).join(' ')}<div class="dialog-actions"><button class="btn" data-close>Tutup</button></div>`);
  d.addEventListener('click', (e) => { const v = e.target.closest('[data-view]'); if (v) viewFile(v.dataset.view); });
}

async function history(row) {
  const h = await api('finance.history', { id: row.id });
  openDialog(`<h2>Riwayat pengajuan</h2><ul class="list">${h.length ? h.map((x) => `<li class="list-item"><div class="row">${badge(x.keputusan)}<span class="meta">${esc(dateTime(x.waktu))}</span></div>
    <div class="small">${esc(x.oleh)}${x.catatan ? ': ' + esc(x.catatan) : ''}</div></li>`).join('') : '<li class="empty">Belum diajukan.</li>'}</ul><div class="dialog-actions"><button class="btn" data-close>Tutup</button></div>`);
}
