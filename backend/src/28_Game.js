/**
 * 28_Game.js — Game kuis interaktif dengan papan peringkat (gaya Kahoot / Quizizz).
 *
 * Mode:
 *  - live    : pembawa acara mengendalikan soal di layar proyektor; semua peserta menjawab bersamaan
 *              dari HP. Poin lebih besar untuk jawaban benar yang lebih cepat, ditambah bonus beruntun.
 *  - mandiri : peserta mengerjakan sesuai kecepatan masing-masing; peringkat diperbarui terus.
 *
 * Peserta bergabung dari situs publik dengan PIN 6 angka + nomor peserta hasil registrasi
 * (atau nama bebas bila pembawa acara memilihnya). Tanpa akun.
 *
 * Kinerja: selama permainan status, pemain, dan jawaban disimpan di CacheService (cepat, jawaban
 * tidak perlu antre kunci). Status sesi juga dicadangkan di Script Properties. Saat permainan
 * diakhiri, hasil disimpan permanen ke Sheets (GameSessions, GamePlayers, GameAnswers).
 */

var GAME_TTL = 21600; // 6 jam (batas maksimum CacheService)
var GAME_MAX_PLAYERS = 300;
var GAME_STATE_RATE = 1500; // permintaan per perangkat per 10 menit untuk game.state / game.answer

var Game = {
  cache: function () { return CacheService.getScriptCache(); },
  key: function (sid, part) { return 'g:' + sid + ':' + part; },
  get: function (sid, part) {
    var v = Game.cache().get(Game.key(sid, part));
    if (v) return JSON.parse(v);
    if (part === 'st' || part === 'qs') { // cadangan bila cache terhapus
      var p = PropertiesService.getScriptProperties().getProperty('GAME_' + part + '_' + sid);
      if (p) { Game.cache().put(Game.key(sid, part), p, GAME_TTL); return JSON.parse(p); }
    }
    return null;
  },
  put: function (sid, part, val) {
    var s = JSON.stringify(val);
    Game.cache().put(Game.key(sid, part), s, GAME_TTL);
    if (part === 'st' || part === 'qs') {
      try { PropertiesService.getScriptProperties().setProperty('GAME_' + part + '_' + sid, s.length < 9000 ? s : JSON.stringify({ terlalu_besar: true })); } catch (e) { /* cadangan opsional */ }
    }
  },
  dropBackup: function (sid) {
    var p = PropertiesService.getScriptProperties();
    p.deleteProperty('GAME_st_' + sid); p.deleteProperty('GAME_qs_' + sid);
  },

  canHost: function (ctx) {
    if (!ctx || !(Perm.has(ctx.perms, 'materi', ['K']) || Perm.has(ctx.perms, 'rundown', ['K']) || Perm.has(ctx.perms, 'evaluasi', ['K']))) {
      throw new AppError('FORBIDDEN', 'Hanya divisi Materi/Acara, operator acara, atau Admin yang bisa memandu game.');
    }
  },

  /** Poin: benar = 500–1000 tergantung kecepatan, + bonus beruntun 50 per jawaban benar berturut-turut (maks 250). */
  points: function (benar, ms, durasiMs, streak) {
    if (!benar) return 0;
    var speed = Math.max(0, Math.min(1, ms / durasiMs));
    return Math.round(1000 * (1 - speed / 2)) + Math.min(Math.max(streak - 1, 0), 5) * 50;
  },

  shuffle: function (arr) {
    for (var i = arr.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = arr[i]; arr[i] = arr[j]; arr[j] = t; }
    return arr;
  },

  newPin: function () {
    for (var i = 0; i < 20; i++) {
      var pin = String(100000 + Math.floor(Math.random() * 900000));
      if (!Game.cache().get('gp:' + pin)) return pin;
    }
    throw new AppError('CONFLICT', 'Gagal membuat PIN. Coba lagi.');
  },

  sidFromPin: function (pin) {
    pin = String(pin || '').replace(/\D/g, '');
    if (pin.length !== 6) throw new AppError('BAD_REQUEST', 'PIN game terdiri dari 6 angka.');
    var sid = Game.cache().get('gp:' + pin);
    if (!sid) {
      var row = Db.where('GameSessions', function (r) { return r.pin === pin && r.status !== 'selesai' && !r.deleted_at; })[0];
      if (row) sid = row.id;
    }
    if (!sid) throw new AppError('NOT_FOUND', 'PIN tidak ditemukan atau game sudah selesai.');
    return sid;
  },

  state: function (sid) {
    var st = Game.get(sid, 'st');
    if (!st) throw new AppError('NOT_FOUND', 'Game tidak ditemukan atau sudah kedaluwarsa.');
    return st;
  },
  players: function (sid) { return Game.get(sid, 'pl') || []; },
  publicPlayer: function (p) { return { id: p.id, nama: p.nama, kelas: p.kelas || '', nomor: p.nomor || '' }; },

  /** Papan peringkat lengkap: [{id,nama,kelas,nomor,skor,benar}] terurut. */
  board: function (sid, st) {
    var pl = Game.players(sid);
    var scores;
    if (st.mode === 'mandiri') {
      var keys = pl.map(function (p) { return Game.key(sid, 'ps:' + p.id); });
      var got = keys.length ? Game.cache().getAll(keys) : {};
      scores = {};
      pl.forEach(function (p) { var v = got[Game.key(sid, 'ps:' + p.id)]; if (v) { var x = JSON.parse(v); scores[p.id] = { s: x.s, b: x.b, i: x.i }; } });
    } else {
      scores = Game.get(sid, 'sc') || {};
    }
    return pl.map(function (p) {
      var s = scores[p.id] || { s: 0, b: 0, i: 0 };
      return { id: p.id, nama: p.nama, kelas: p.kelas || '', nomor: p.nomor || '', skor: s.s || 0, benar: s.b || 0, dijawab: s.i || 0, urut: p.urut };
    }).sort(function (a, b) { return b.skor - a.skor || b.benar - a.benar || a.urut - b.urut; });
  },
  saveBoard: function (sid, board) {
    Game.put(sid, 'bd', board.map(function (r) { return [r.id, r.skor, r.benar]; }));
  },
  rankOf: function (sid, playerId) {
    var bd = Game.get(sid, 'bd') || [];
    for (var i = 0; i < bd.length; i++) if (bd[i][0] === playerId) return { peringkat: i + 1, dari: bd.length };
    return { peringkat: null, dari: bd.length };
  },
  topFromSnapshot: function (sid, n) {
    var bd = Game.get(sid, 'bd') || [];
    var pl = Game.players(sid);
    var byId = {};
    pl.forEach(function (p) { byId[p.id] = p; });
    return bd.slice(0, n).map(function (r, i) { var p = byId[r[0]] || {}; return { peringkat: i + 1, nama: p.nama || '-', kelas: p.kelas || '', skor: r[1], benar: r[2] }; });
  },

  bump: function (sid, st) { st.v = (st.v || 0) + 1; Game.put(sid, 'st', st); return st; },

  // ------------------------------------------------------------------ pembawa acara
  create: function (ctx, d) {
    Game.canHost(ctx);
    var bank = Util.cleanText(d.bank, 80);
    var mode = d.mode === 'mandiri' ? 'mandiri' : 'live';
    var durasi = Math.max(5, Math.min(120, parseInt(d.durasi, 10) || 20));
    var maks = Math.max(1, Math.min(50, parseInt(d.maks, 10) || 10));
    var identitas = d.identitas === 'nomor' ? 'nomor' : 'bebas'; // bawaan: cukup nama panggilan (lebih cepat dan seru)
    var semua = bank === '*';
    var rows = Crud.activeRows({ sheet: 'Questions' }).filter(function (q) { return semua || q.bank === bank; });
    if (!rows.length) throw new AppError('BAD_REQUEST', semua ? 'Belum ada soal di bank soal mana pun.' : 'Bank soal "' + bank + '" belum berisi soal.');
    if (d.acak !== false) Game.shuffle(rows);
    var qs = rows.slice(0, maks).map(function (q) {
      return { id: q.id, pertanyaan: q.pertanyaan, opsi: q.opsi_json || [], kunci: Number(q.kunci), pembahasan: q.pembahasan || '' };
    });
    var pin = Game.newPin();
    var judul = Util.cleanText(d.judul, 100) || ('Game ' + (semua ? 'semua bank soal' : bank));
    var row = Db.insert('GameSessions', {
      pin: pin, judul: judul, bank: semua ? 'Semua bank' : bank, mode: mode, identitas: identitas, status: 'lobby', jumlah_soal: qs.length,
      durasi: durasi, host_member_id: ctx.user.member_id || '', mulai_at: '', selesai_at: '', jumlah_pemain: 0, juara_json: []
    }, ctx.user.id);
    var st = { id: row.id, pin: pin, judul: judul, mode: mode, identitas: identitas, status: 'lobby', idx: -1, total: qs.length,
      durasi: durasi, startedAt: 0, endsAt: 0, revealed: -1, v: 1, nextUrut: 1 };
    Game.put(row.id, 'qs', qs);
    Game.put(row.id, 'pl', []);
    Game.put(row.id, 'sc', {});
    Game.put(row.id, 'bd', []);
    Game.put(row.id, 'st', st);
    Game.cache().put('gp:' + pin, row.id, GAME_TTL);
    Audit.log(ctx, 'game_dibuat', 'GameSessions', row.id, judul + ' (' + mode + ', ' + qs.length + ' soal)');
    var view = Game.hostView(ctx, { sid: row.id });
    // Soal berjenis Latihan tampil di situs publik (Kuis & permainan) BESERTA kuncinya.
    var publik = rows.slice(0, maks).filter(function (q) { return q.jenis === 'Latihan'; }).length;
    if (publik) view.peringatan = publik + ' dari ' + qs.length + ' soal berjenis Latihan, sehingga soal dan kuncinya bisa dilihat siapa saja di halaman Kuis & permainan. Untuk game berhadiah, pakai bank soal berjenis Pre-test/Post-test.';
    return view;
  },

  hostView: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    var qs = Game.get(sid, 'qs') || [];
    var pl = Game.players(sid);
    var out = { st: st, now: Date.now(), pemain: pl.map(Game.publicPlayer), jumlahPemain: pl.length };
    if (st.mode === 'live' && st.idx >= 0 && st.idx < qs.length) {
      out.soal = qs[st.idx];
      var keys = pl.map(function (p) { return Game.key(sid, 'a:' + st.idx + ':' + p.id); });
      var got = keys.length ? Game.cache().getAll(keys) : {};
      out.jumlahJawab = Object.keys(got).length;
      if (st.status === 'hasil') out.hasil = Game.get(sid, 'rv:' + st.idx);
    }
    var board = Game.board(sid, st);
    if (st.mode === 'mandiri' && st.status === 'berjalan') Game.saveBoard(sid, board);
    out.papan = board.slice(0, 20);
    if (st.mode === 'mandiri') out.selesaiSemua = pl.length > 0 && board.every(function (r) { return r.dijawab >= st.total; });
    return out;
  },

  start: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    if (st.status !== 'lobby') return Game.hostView(ctx, d);
    if (!Game.players(sid).length) throw new AppError('BAD_REQUEST', 'Belum ada pemain yang bergabung.');
    // Tanpa menulis ke Sheets (lambat, antre kunci). Waktu mulai dicatat di cache dan disimpan permanen saat game diakhiri.
    st.mulaiIso = Util.nowIso();
    Game.put(sid, 'st', st);
    if (st.mode === 'mandiri') {
      st.status = 'berjalan';
      st.startedAt = Date.now();
      Game.bump(sid, st);
      return Game.hostView(ctx, d);
    }
    return Game.next(ctx, d);
  },

  next: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    if (st.mode !== 'live') throw new AppError('BAD_REQUEST', 'Mode mandiri tidak memakai tombol soal berikutnya.');
    if (st.status === 'soal') throw new AppError('CONFLICT', 'Tampilkan jawaban soal ini terlebih dahulu.');
    if (st.status === 'selesai') return Game.hostView(ctx, d);
    if (st.idx + 1 >= st.total) return withLock(function () { return Game.finish(ctx, d); }); // menyimpan permanen: perlu kunci
    st.idx += 1;
    st.status = 'soal';
    st.startedAt = Date.now();
    st.endsAt = st.startedAt + st.durasi * 1000;
    Game.bump(sid, st);
    return Game.hostView(ctx, d);
  },

  reveal: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    if (st.mode !== 'live' || st.status !== 'soal') return Game.hostView(ctx, d);
    var qs = Game.get(sid, 'qs');
    var q = qs[st.idx];
    var pl = Game.players(sid);
    var sc = Game.get(sid, 'sc') || {};
    var keys = pl.map(function (p) { return Game.key(sid, 'a:' + st.idx + ':' + p.id); });
    var got = keys.length ? Game.cache().getAll(keys) : {};
    var dist = q.opsi.map(function () { return 0; });
    var benarN = 0;
    var poinMap = {};
    pl.forEach(function (p) {
      var s = sc[p.id] || { s: 0, b: 0, k: 0, i: 0 };
      var raw = got[Game.key(sid, 'a:' + st.idx + ':' + p.id)];
      if (raw) {
        var a = JSON.parse(raw);
        var ok = Number(a.p) === q.kunci;
        if (a.p >= 1 && a.p <= dist.length) dist[a.p - 1]++;
        s.k = ok ? s.k + 1 : 0;
        var poin = Game.points(ok, a.ms, st.durasi * 1000, s.k);
        s.s += poin; s.b += ok ? 1 : 0; s.i += 1;
        s.last = { p: a.p, benar: ok, poin: poin };
        poinMap[p.id] = poin;
        if (ok) benarN++;
      } else {
        s.k = 0;
        s.last = { p: 0, benar: false, poin: 0 };
      }
      sc[p.id] = s;
    });
    Game.put(sid, 'sc', sc);
    Game.put(sid, 'rv:' + st.idx, { kunci: q.kunci, distribusi: dist, jumlahJawab: Object.keys(got).length, benar: benarN, pembahasan: q.pembahasan, poin: poinMap });
    Game.saveBoard(sid, Game.board(sid, st));
    st.status = 'hasil';
    st.revealed = st.idx;
    Game.bump(sid, st);
    return Game.hostView(ctx, d);
  },

  kick: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var pl = Game.players(sid).filter(function (p) {
      if (p.id === d.playerId) { Game.cache().remove(Game.key(sid, 'pn:' + p.kunci)); Game.cache().remove(Game.key(sid, 'pp:' + p.id)); return false; }
      return true;
    });
    Game.put(sid, 'pl', pl);
    Audit.log(ctx, 'game_keluarkan_pemain', 'GameSessions', sid, '');
    return Game.hostView(ctx, d);
  },

  finish: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    if (st.saved) return Game.hostView(ctx, d);
    if (st.mode === 'live' && st.status === 'soal') { Game.reveal(ctx, d); st = Game.state(sid); }
    var qs = Game.get(sid, 'qs') || [];
    var pl = Game.players(sid);
    var board = Game.board(sid, st);
    Game.saveBoard(sid, board);
    var rankById = {};
    board.forEach(function (r, i) { rankById[r.id] = i + 1; });
    var pRows = board.map(function (r) {
      var p = pl.filter(function (x) { return x.id === r.id; })[0] || {};
      return { session_id: sid, player_ref: r.id, nama: p.nama || '', kelas: p.kelas || '', nomor_peserta: p.nomor || '',
        participant_id: p.participant_id || '', skor: r.skor, benar: r.benar, peringkat: rankById[r.id] };
    });
    var aRows = [];
    if (st.mode === 'live') {
      for (var i = 0; i <= Math.min(st.idx, qs.length - 1); i++) {
        var rvp = (Game.get(sid, 'rv:' + i) || {}).poin || {};
        var keys = pl.map(function (p) { return Game.key(sid, 'a:' + i + ':' + p.id); });
        var got = keys.length ? Game.cache().getAll(keys) : {};
        pl.forEach(function (p) {
          var raw = got[Game.key(sid, 'a:' + i + ':' + p.id)];
          if (!raw) return;
          var a = JSON.parse(raw);
          aRows.push({ session_id: sid, player_ref: p.id, soal_id: qs[i].id, urutan: i + 1, jawaban: a.p, benar: Number(a.p) === qs[i].kunci, poin: rvp[p.id] || 0, ms: a.ms });
        });
      }
    } else {
      pl.forEach(function (p) {
        var ps = Game.get(sid, 'ps:' + p.id);
        (ps && ps.ans || []).forEach(function (a) {
          aRows.push({ session_id: sid, player_ref: p.id, soal_id: a.q, urutan: a.i + 1, jawaban: a.p, benar: a.b, poin: a.poin, ms: a.ms });
        });
      });
    }
    if (pRows.length) Db.insertMany('GamePlayers', pRows, ctx.user.id);
    if (aRows.length) Db.insertMany('GameAnswers', aRows, ctx.user.id);
    Db.update('GameSessions', sid, {
      status: 'selesai', mulai_at: st.mulaiIso || '', selesai_at: Util.nowIso(), jumlah_pemain: pl.length,
      juara_json: board.slice(0, 3).map(function (r) { return { nama: r.nama, kelas: r.kelas, skor: r.skor }; })
    }, ctx.user.id);
    st.status = 'selesai';
    st.saved = true;
    Game.bump(sid, st);
    Game.dropBackup(sid);
    Audit.log(ctx, 'game_selesai', 'GameSessions', sid, pl.length + ' pemain');
    return Game.hostView(ctx, d);
  },

  list: function (ctx) {
    Game.canHost(ctx);
    return Db.where('GameSessions', function (r) { return !r.deleted_at && r.kegiatan_id === Db.activeEventId(); })
      .sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); })
      .map(function (r) { return { id: r.id, pin: r.pin, judul: r.judul, bank: r.bank, mode: r.mode, status: r.status, jumlah_soal: r.jumlah_soal, jumlah_pemain: r.jumlah_pemain, juara: r.juara_json || [], created_at: r.created_at }; });
  },

  results: function (ctx, d) {
    Game.canHost(ctx);
    var sid = String(d.sid || '');
    var s = Db.byId('GameSessions', sid);
    if (!s) throw new AppError('NOT_FOUND', 'Game tidak ditemukan.');
    var players = Db.where('GamePlayers', function (r) { return r.session_id === sid; }).sort(function (a, b) { return a.peringkat - b.peringkat; });
    var answers = Db.where('GameAnswers', function (r) { return r.session_id === sid; });
    var qmap = {};
    Crud.activeRows({ sheet: 'Questions' }).forEach(function (q) { qmap[q.id] = q.pertanyaan; });
    var perSoal = {};
    answers.forEach(function (a) {
      var k = a.urutan;
      perSoal[k] = perSoal[k] || { urutan: k, pertanyaan: qmap[a.soal_id] || '(soal dihapus)', dijawab: 0, benar: 0 };
      perSoal[k].dijawab++; if (a.benar) perSoal[k].benar++;
    });
    return {
      sesi: { id: s.id, judul: s.judul, bank: s.bank, mode: s.mode, status: s.status, mulai_at: s.mulai_at, selesai_at: s.selesai_at },
      pemain: players.map(function (p) { return { peringkat: p.peringkat, nama: p.nama, kelas: p.kelas, nomor: p.nomor_peserta, skor: p.skor, benar: p.benar }; }),
      perSoal: Object.keys(perSoal).map(function (k) { return perSoal[k]; }).sort(function (a, b) { return a.urutan - b.urutan; })
    };
  },

  /**
   * Bandingkan dua game (pre-test dan post-test) per peserta. Peserta dicocokkan lewat participant_id,
   * atau nomor peserta bila participant_id kosong. Hanya peserta yang ikut KEDUANYA masuk perbandingan.
   */
  compare: function (ctx, d) {
    Game.canHost(ctx);
    var preId = String(d.pre || ''), postId = String(d.post || '');
    if (!preId || !postId || preId === postId) throw new AppError('BAD_REQUEST', 'Pilih dua game yang berbeda: pre-test dan post-test.');
    var pre = Db.byId('GameSessions', preId), post = Db.byId('GameSessions', postId);
    if (!pre || !post) throw new AppError('NOT_FOUND', 'Game tidak ditemukan.');
    var key = function (p) { return p.participant_id || (p.nomor_peserta ? 'no:' + p.nomor_peserta : ''); };
    var load = function (sid) {
      var m = {}; var tanpa = 0;
      Db.where('GamePlayers', function (r) { return r.session_id === sid; }).forEach(function (p) { var k = key(p); if (k) m[k] = p; else tanpa++; });
      return { map: m, tanpa: tanpa };
    };
    var A = load(preId), B = load(postId);
    var nPre = Number(pre.jumlah_soal) || 0, nPost = Number(post.jumlah_soal) || 0;
    var rows = [];
    Object.keys(A.map).forEach(function (k) {
      var a = A.map[k], b = B.map[k];
      if (!b) return;
      var pa = nPre ? Math.round(Number(a.benar || 0) / nPre * 100) : 0;
      var pb = nPost ? Math.round(Number(b.benar || 0) / nPost * 100) : 0;
      rows.push({ nomor: a.nomor_peserta || b.nomor_peserta || '', nama: a.nama || b.nama, kelas: a.kelas || b.kelas || '',
        pre_benar: Number(a.benar || 0), post_benar: Number(b.benar || 0), pre_nilai: pa, post_nilai: pb, selisih: pb - pa });
    });
    rows.sort(function (x, y) { return String(x.nomor).localeCompare(String(y.nomor)); });
    var avg = function (f) { return rows.length ? Math.round(rows.reduce(function (t, r) { return t + r[f]; }, 0) / rows.length * 10) / 10 : 0; };
    return {
      pre: { id: pre.id, judul: pre.judul, jumlah_soal: nPre, pemain: Object.keys(A.map).length + A.tanpa },
      post: { id: post.id, judul: post.judul, jumlah_soal: nPost, pemain: Object.keys(B.map).length + B.tanpa },
      ringkas: {
        pasangan: rows.length, rata_pre: avg('pre_nilai'), rata_post: avg('post_nilai'), rata_selisih: avg('selisih'),
        naik: rows.filter(function (r) { return r.selisih > 0; }).length,
        sama: rows.filter(function (r) { return r.selisih === 0; }).length,
        turun: rows.filter(function (r) { return r.selisih < 0; }).length,
        hanya_pre: Object.keys(A.map).filter(function (k) { return !B.map[k]; }).length,
        hanya_post: Object.keys(B.map).filter(function (k) { return !A.map[k]; }).length,
        tanpa_nomor: A.tanpa + B.tanpa
      },
      baris: rows
    };
  },

  /** Nama peserta hadir untuk Roda undian. */
  wheelNames: function (ctx) {
    Game.canHost(ctx);
    return Db.where('Participants', function (p) { return !p.deleted_at && p.status !== 'batal' && p.kegiatan_id === Db.activeEventId(); })
      .map(function (p) { return { nomor: p.nomor_peserta, nama: p.nama, kelas: p.kelas, jurusan: p.jurusan }; });
  },

  // ------------------------------------------------------------------ pemain (publik)
  join: function (d) {
    var sid = Game.sidFromPin(d.pin);
    var st = Game.state(sid);
    if (st.status === 'selesai') throw new AppError('CONFLICT', 'Game sudah selesai.');
    var pl = Game.players(sid);
    var device = String(d.device || '').substring(0, 64);
    var who;
    if (st.identitas === 'nomor') {
      var nomor = String(d.nomor || '').toUpperCase().replace(/\s+/g, '');
      if (!nomor) throw new AppError('BAD_REQUEST', 'Isi nomor peserta (contoh A-012).');
      if (/^[A-Z]+\d+$/.test(nomor)) nomor = nomor.replace(/^([A-Z]+)(\d+)$/, function (m, a, b) { return a + '-' + ('000' + b).slice(-3); });
      var part = Db.where('Participants', function (p) { return p.nomor_peserta === nomor && !p.deleted_at && p.status !== 'batal' && p.kegiatan_id === Db.activeEventId(); })[0];
      if (!part) throw new AppError('NOT_FOUND', 'Nomor peserta ' + nomor + ' tidak ditemukan. Nomor ada di kartu/layar registrasi; tanyakan ke petugas.');
      who = { kunci: nomor, nama: part.nama, kelas: [part.kelas, part.jurusan].filter(String).join(' '), nomor: nomor, participant_id: part.id };
    } else {
      var nama = Util.cleanText(d.nama, 24);
      if (nama.length < 2) throw new AppError('BAD_REQUEST', 'Isi nama panggilan (2–24 huruf).');
      who = { kunci: 'n:' + nama.toLowerCase() + ':' + device, nama: nama, kelas: '', nomor: '', participant_id: '' };
    }
    var existingId = Game.cache().get(Game.key(sid, 'pn:' + who.kunci));
    if (existingId) {
      var ex = pl.filter(function (p) { return p.id === existingId; })[0];
      if (ex && (ex.device === device || (d.token && d.token === ex.token))) {
        return { sid: sid, playerId: ex.id, token: ex.token, nama: ex.nama, mode: st.mode, judul: st.judul };
      }
      if (ex) throw new AppError('CONFLICT', 'Nomor ini sudah dipakai bermain di perangkat lain. Minta bantuan pembawa acara bila keliru.');
    }
    // Bagian kritis singkat: hanya baca-ubah-tulis daftar pemain di cache (puluhan milidetik).
    // Pencarian peserta di atas sudah selesai SEBELUM kunci diambil, jadi 50 pemain yang masuk bersamaan tidak saling menunggu lama.
    var p = Game.withPlayersLock(function () {
      var cur = Game.players(sid);
      var again = Game.cache().get(Game.key(sid, 'pn:' + who.kunci));
      if (again) {
        var ex2 = cur.filter(function (x) { return x.id === again; })[0];
        if (ex2 && (ex2.device === device || (d.token && d.token === ex2.token))) return ex2;
        if (ex2) throw new AppError('CONFLICT', 'Nomor ini sudah dipakai bermain di perangkat lain. Minta bantuan pembawa acara bila keliru.');
      }
      if (st.identitas === 'bebas' && cur.some(function (x) { return x.nama.toLowerCase() === who.nama.toLowerCase(); })) {
        who.nama = who.nama + ' ' + (cur.length + 1);
      }
      if (cur.length >= GAME_MAX_PLAYERS) throw new AppError('CONFLICT', 'Pemain sudah penuh (' + GAME_MAX_PLAYERS + ').');
      var urut = 1;
      cur.forEach(function (x) { if ((x.urut || 0) >= urut) urut = x.urut + 1; });
      var np = { id: Util.uuid().substring(0, 12), token: Util.randomToken(), device: device, urut: urut,
        nama: who.nama, kelas: who.kelas, nomor: who.nomor, participant_id: who.participant_id, kunci: who.kunci };
      cur.push(np);
      Game.put(sid, 'pl', cur);
      Game.cache().put(Game.key(sid, 'pn:' + who.kunci), np.id, GAME_TTL);
      Game.cache().put(Game.key(sid, 'pp:' + np.id), JSON.stringify(np), GAME_TTL);
      if (st.mode === 'mandiri') Game.put(sid, 'ps:' + np.id, { i: 0, s: 0, b: 0, k: 0, servedAt: 0, ans: [] });
      return np;
    });
    return { sid: sid, playerId: p.id, token: p.token, nama: p.nama, mode: st.mode, judul: st.judul };
  },

  /** Kunci singkat untuk mengubah daftar pemain (bukan kunci panjang milik penulisan Sheets). */
  withPlayersLock: function (fn) {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) throw new AppError('RATE_LIMITED', 'Banyak pemain masuk bersamaan. Coba lagi sebentar.');
    try { return fn(); } finally { lock.releaseLock(); }
  },

  auth: function (d) {
    var sid = String(d.sid || '');
    var st = Game.state(sid);
    var pid = String(d.playerId || '');
    var raw = pid ? Game.cache().get(Game.key(sid, 'pp:' + pid)) : null;
    var p = raw ? JSON.parse(raw) : Game.players(sid).filter(function (x) { return x.id === d.playerId; })[0];
    if (!p || !d.token || !Util.safeEqual(String(d.token), p.token)) throw new AppError('UNAUTHENTICATED', 'Sesi game tidak dikenal. Gabung lagi dengan PIN.');
    return { sid: sid, st: st, p: p };
  },

  playerState: function (d) {
    var a = Game.auth(d);
    var sid = a.sid, st = a.st, p = a.p;
    var out = { status: st.status, mode: st.mode, judul: st.judul, idx: st.idx, total: st.total, durasi: st.durasi, now: Date.now(), v: st.v, nama: p.nama };
    if (st.status === 'lobby') { out.jumlahPemain = Game.players(sid).length; return out; }
    if (st.mode === 'mandiri') return Game.mandiriState(sid, st, p, out);
    var qs;
    if (st.status === 'soal') {
      qs = Game.get(sid, 'qs');
      out.soal = { pertanyaan: qs[st.idx].pertanyaan, opsi: qs[st.idx].opsi };
      out.endsAt = st.endsAt;
      out.sudahJawab = !!Game.cache().get(Game.key(sid, 'a:' + st.idx + ':' + p.id));
    }
    if (st.status === 'hasil' || st.status === 'selesai') {
      var sc = (Game.get(sid, 'sc') || {})[p.id] || { s: 0, b: 0, k: 0 };
      var rk = Game.rankOf(sid, p.id);
      out.skor = sc.s; out.benarTotal = sc.b; out.beruntun = sc.k;
      out.peringkat = rk.peringkat; out.dari = rk.dari;
      out.top = Game.topFromSnapshot(sid, st.status === 'selesai' ? 10 : 5);
      if (st.status === 'hasil') {
        var rv = Game.get(sid, 'rv:' + st.idx) || {};
        qs = Game.get(sid, 'qs');
        out.soal = { pertanyaan: qs[st.idx].pertanyaan, opsi: qs[st.idx].opsi };
        out.kunci = rv.kunci; out.pembahasan = rv.pembahasan;
        out.terakhir = sc.last || { p: 0, benar: false, poin: 0 };
      }
    }
    return out;
  },

  mandiriState: function (sid, st, p, out) {
    var ps = Game.get(sid, 'ps:' + p.id) || { i: 0, s: 0, b: 0, k: 0, servedAt: 0, ans: [] };
    out.skor = ps.s; out.benarTotal = ps.b; out.dijawab = ps.i;
    var rk = Game.rankOf(sid, p.id);
    out.peringkat = rk.peringkat; out.dari = rk.dari;
    if (st.status === 'berjalan' && ps.i < st.total) {
      var qs = Game.get(sid, 'qs');
      if (!ps.servedAt) { ps.servedAt = Date.now(); Game.put(sid, 'ps:' + p.id, ps); }
      out.soal = { pertanyaan: qs[ps.i].pertanyaan, opsi: qs[ps.i].opsi };
      out.idx = ps.i;
      out.endsAt = ps.servedAt + st.durasi * 1000;
    }
    if (st.status === 'selesai' || ps.i >= st.total) out.top = Game.topFromSnapshot(sid, 10);
    return out;
  },

  answer: function (d) {
    var a = Game.auth(d);
    var sid = a.sid, st = a.st, p = a.p;
    var pilihan = parseInt(d.pilihan, 10);
    var now = Date.now();
    if (st.mode === 'mandiri') {
      if (st.status !== 'berjalan') throw new AppError('CONFLICT', 'Game belum dimulai atau sudah selesai.');
      var ps = Game.get(sid, 'ps:' + p.id);
      if (!ps || ps.i >= st.total) throw new AppError('CONFLICT', 'Semua soal sudah dijawab.');
      if (parseInt(d.idx, 10) !== ps.i) throw new AppError('CONFLICT', 'Soal sudah dijawab.');
      var qs = Game.get(sid, 'qs');
      var q = qs[ps.i];
      // Waktu jawab: ukuran dari HP (cms) dibatasi waktu nyata sejak server mengirim hasil soal sebelumnya,
      // sehingga tidak bisa lebih lama dari kenyataan dan tidak mungkin di bawah 0,4 dtk.
      var base = ps.servedAt || ps.pendingFrom || 0;
      var elapsed = base ? now - base : st.durasi * 1000;
      var cms = Number(d.cms);
      var ms = isFinite(cms) && d.cms !== undefined && d.cms !== null && d.cms !== '' ? Math.max(400, Math.min(cms, elapsed)) : elapsed;
      var telat = ms > st.durasi * 1000 + 1500;
      var ok = !telat && pilihan === q.kunci;
      ps.k = ok ? ps.k + 1 : 0;
      var poin = Game.points(ok, ms, st.durasi * 1000, ps.k);
      ps.ans.push({ i: ps.i, q: q.id, p: telat ? 0 : pilihan, b: ok, poin: poin, ms: Math.min(ms, st.durasi * 1000) });
      ps.s += poin; ps.b += ok ? 1 : 0; ps.i += 1; ps.servedAt = 0; ps.pendingFrom = now;
      Game.put(sid, 'ps:' + p.id, ps);
      var nq = ps.i < st.total ? qs[ps.i] : null;
      // Soal berikutnya ikut dikirim agar HP tidak perlu meminta lagi (satu perjalanan ke server lebih singkat).
      return { benar: ok, telat: telat, kunci: q.kunci, pembahasan: q.pembahasan, poin: poin, skor: ps.s, beruntun: ps.k, sisa: st.total - ps.i,
        berikut: nq ? { idx: ps.i, pertanyaan: nq.pertanyaan, opsi: nq.opsi } : null };
    }
    if (st.status !== 'soal' || parseInt(d.idx, 10) !== st.idx) throw new AppError('CONFLICT', 'Waktu menjawab soal ini sudah habis.');
    if (now > st.endsAt + 1500) throw new AppError('CONFLICT', 'Waktu habis.');
    var key = Game.key(sid, 'a:' + st.idx + ':' + p.id);
    if (Game.cache().get(key)) return { diterima: true, sudah: true };
    var qn = (Game.get(sid, 'qs') || [])[st.idx];
    if (!qn || !(pilihan >= 1 && pilihan <= qn.opsi.length)) throw new AppError('BAD_REQUEST', 'Pilihan tidak valid.');
    Game.cache().put(key, JSON.stringify({ p: pilihan, ms: Math.max(0, Math.min(now - st.startedAt, st.durasi * 1000)) }), GAME_TTL);
    return { diterima: true };
  }
};

(function registerGameActions() {
  var A = {
    'game.create':  { write: true, fn: function (c, d) { return Game.create(c, d); } },
    'game.host':    { fn: function (c, d) { return Game.hostView(c, d); } },
    'game.start':   { fn: function (c, d) { return Game.start(c, d); } },
    'game.next':    { fn: function (c, d) { return Game.next(c, d); } },
    'game.reveal':  { fn: function (c, d) { return Game.reveal(c, d); } },
    'game.kick':    { write: true, fn: function (c, d) { return Game.kick(c, d); } },
    'game.finish':  { write: true, fn: function (c, d) { return Game.finish(c, d); } },
    'game.list':    { fn: function (c) { return Game.list(c); } },
    'game.compare': { fn: function (c, d) { return Game.compare(c, d); } },
    'game.results': { fn: function (c, d) { return Game.results(c, d); } },
    'game.wheelNames': { fn: function (c) { return Game.wheelNames(c); } },
    // publik (tanpa login)
    'game.join':    { auth: false, rate: true, rateGlobal: 900, fn: function (c, d) { return Game.join(d); } },
    'game.state':   { auth: false, rate: true, rateMax: GAME_STATE_RATE, fn: function (c, d) { return Game.playerState(d); } },
    'game.answer':  { auth: false, rate: true, rateMax: GAME_STATE_RATE, fn: function (c, d) { return Game.answer(d); } }
  };
  Object.keys(A).forEach(function (k) { ACTIONS[k] = A[k]; });
})();
