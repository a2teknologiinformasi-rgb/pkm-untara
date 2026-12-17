/**
 * 25_Files.js — Unggah, ambil, dan publikasi berkas Google Drive.
 *
 * - Semua berkas internal privat milik akun proyek. Panitia mengambil berkas lewat API (files.get)
 *   hanya untuk berkas yang berada di dalam folder sistem. ID berkas hanya diketahui dari data
 *   yang memang boleh dilihat pengguna.
 * - Publikasi: berkas DISALIN ke folder Publik lalu salinannya dibagikan "siapa saja yang memiliki link".
 *   Berkas asli tetap privat.
 */

var UPLOAD_FOLDERS = ['surat', 'keuangan', 'materi', 'dokumentasi', 'sertifikat', 'laporan', 'uji'];

var Files = {
  upload: function (ctx, data) {
    var folder = String(data.folder || '');
    if (UPLOAD_FOLDERS.indexOf(folder) === -1) throw new AppError('BAD_REQUEST', 'Folder tujuan tidak dikenal.');
    if (folder === 'keuangan' && !Perm.has(ctx.perms, 'keuangan', ['K', 'A'])) throw new AppError('FORBIDDEN', 'Tidak boleh mengunggah ke folder keuangan.');
    var info = Drive.upload(folder, data.file || {});
    Audit.log(ctx, 'unggah_berkas', 'Drive', info.id, folder + '/' + info.name + ' (' + Math.round(info.size / 1024) + ' KB)');
    return info;
  },

  /** Pastikan berkas berada di dalam salah satu folder sistem. */
  insideSystem: function (file) {
    var ids = {};
    var folders = Drive.folderIds();
    Object.keys(folders).forEach(function (k) { ids[folders[k]] = true; });
    var root = Util.getProp(PROP.ROOT_FOLDER_ID);
    if (root) ids[root] = true;
    var parents = file.getParents();
    while (parents.hasNext()) { if (ids[parents.next().getId()]) return true; }
    return false;
  },

  get: function (ctx, data) {
    var id = Util.cleanText(data.id, 100);
    var file;
    try { file = DriveApp.getFileById(id); } catch (e) { throw new AppError('NOT_FOUND', 'Berkas tidak ditemukan.'); }
    if (!Files.insideSystem(file)) throw new AppError('FORBIDDEN', 'Berkas di luar folder sistem.');
    var size = file.getSize();
    if (size > 8 * 1024 * 1024) throw new AppError('BAD_REQUEST', 'Berkas terlalu besar untuk ditampilkan (maks 8 MB).');
    var blob = file.getBlob();
    return { id: id, name: file.getName(), mimeType: blob.getContentType(), size: size, base64: Utilities.base64Encode(blob.getBytes()) };
  },

  /** Salin ke folder Publik dan bagikan salinannya. Mengembalikan ID salinan publik. */
  publish: function (fileId) {
    var src;
    try { src = DriveApp.getFileById(fileId); } catch (e) { throw new AppError('NOT_FOUND', 'Berkas untuk dipublikasikan tidak ditemukan.'); }
    if (!Files.insideSystem(src)) throw new AppError('FORBIDDEN', 'Berkas di luar folder sistem.');
    var copy = src.makeCopy(src.getName(), Drive.folder('publik'));
    copy.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return copy.getId();
  }
};
