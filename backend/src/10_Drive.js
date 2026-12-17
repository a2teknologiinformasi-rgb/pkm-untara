/**
 * 10_Drive.js — Struktur folder Google Drive dan unggah berkas.
 * Semua folder dan berkas bersifat privat milik akun proyek.
 * Akses berkas selalu lewat API setelah izin diperiksa.
 */

var Drive = {
  folderIds: function () {
    var raw = Util.getProp(PROP.FOLDERS_JSON, '');
    return raw ? JSON.parse(raw) : {};
  },

  tryFolder: function (id) {
    if (!id) return null;
    try {
      var f = DriveApp.getFolderById(id);
      return f.isTrashed && f.isTrashed() ? null : f;
    } catch (e) { return null; }
  },

  findOrCreateChild: function (parent, name) {
    var it = parent.getFoldersByName(name);
    return it.hasNext() ? it.next() : parent.createFolder(name);
  },

  /** Buat folder akar + subfolder bila belum ada. Aman dijalankan berulang. */
  ensureFolders: function () {
    var props = Util.props();
    var root = Drive.tryFolder(props.getProperty(PROP.ROOT_FOLDER_ID));
    var created = [];
    if (!root) {
      var it = DriveApp.getFoldersByName(ROOT_FOLDER_NAME);
      root = it.hasNext() ? it.next() : DriveApp.createFolder(ROOT_FOLDER_NAME);
      props.setProperty(PROP.ROOT_FOLDER_ID, root.getId());
      created.push(ROOT_FOLDER_NAME);
    }
    var ids = Drive.folderIds();
    Object.keys(DRIVE_FOLDERS).forEach(function (key) {
      var f = Drive.tryFolder(ids[key]);
      if (!f) {
        f = Drive.findOrCreateChild(root, DRIVE_FOLDERS[key]);
        ids[key] = f.getId();
        created.push(DRIVE_FOLDERS[key]);
      }
    });
    props.setProperty(PROP.FOLDERS_JSON, JSON.stringify(ids));
    return { rootId: root.getId(), folders: ids, created: created };
  },

  folder: function (key) {
    var ids = Drive.folderIds();
    var f = Drive.tryFolder(ids[key]);
    if (!f) throw new AppError('NOT_CONFIGURED', 'Folder Drive "' + key + '" belum ada. Jalankan setup().');
    return f;
  },

  /**
   * Unggah berkas dari base64.
   * @param {string} folderKey kunci di DRIVE_FOLDERS
   * @param {{name:string, mimeType:string, base64:string}} file
   */
  upload: function (folderKey, file) {
    if (!file || !file.base64) throw new AppError('BAD_REQUEST', 'Berkas kosong.');
    var mime = String(file.mimeType || '').toLowerCase();
    if (ALLOWED_UPLOAD_MIME.indexOf(mime) === -1) {
      throw new AppError('BAD_REQUEST', 'Jenis berkas tidak diizinkan. Gunakan JPG, PNG, PDF, DOCX, atau PPTX.');
    }
    var bytes = Utilities.base64Decode(String(file.base64).replace(/^data:[^,]+,/, ''));
    if (bytes.length > LIMITS.UPLOAD_MAX_BYTES) {
      throw new AppError('BAD_REQUEST', 'Ukuran berkas melebihi ' + Math.round(LIMITS.UPLOAD_MAX_BYTES / 1048576) + ' MB.');
    }
    var safeName = Util.cleanText(file.name, 120).replace(/[\\/:*?"<>|]/g, '_') || ('berkas-' + Date.now());
    var blob = Utilities.newBlob(bytes, mime, safeName);
    var created = Drive.folder(folderKey).createFile(blob);
    return { id: created.getId(), name: created.getName(), size: bytes.length, mimeType: mime };
  }
};
