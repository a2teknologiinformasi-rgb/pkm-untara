#!/usr/bin/env node
/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Siapkan library pihak ketiga untuk browser (tanpa CDN, sesuai Content Security Policy):
 *  - pdf-lib (MIT)            -> frontend/assets/vendor/pdf-lib.esm.min.js
 *  - QRCode Kazuhiko Arase (MIT, melalui qrcode-terminal) -> frontend/assets/vendor/qrcode.js
 */
const fs = require('fs');
const path = require('path');
const out = path.join(__dirname, '..', 'frontend', 'assets', 'vendor');
fs.mkdirSync(out, { recursive: true });

const pdfSrc = process.env.PDF_LIB || '/opt/npm-tools/node_modules/pdf-lib/dist/pdf-lib.esm.min.js';
fs.copyFileSync(pdfSrc, path.join(out, 'pdf-lib.esm.min.js'));

const qrDir = process.env.QR_DIR || '/opt/node22/lib/node_modules/npm/node_modules/qrcode-terminal/vendor/QRCode';
const files = fs.readdirSync(qrDir).filter((f) => f.endsWith('.js'));
let bundle = `// QRCode for JavaScript — Copyright (c) 2009 Kazuhiko Arase — MIT License (http://www.d-project.com/)
// "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
// Dikemas sebagai ES module oleh scripts/build-vendor.js.
const __mods = {};
const __cache = {};
function require(p) {
  const k = p.replace('./', '').replace(/\\.js$/, '');
  if (__cache[k]) return __cache[k].exports;
  const module = { exports: {} };
  __cache[k] = module;
  __mods[k](module, module.exports);
  return module.exports;
}
`;
for (const f of files) {
  const name = f.replace(/\.js$/, '');
  bundle += `__mods[${JSON.stringify(name)}] = function (module, exports) {\n${fs.readFileSync(path.join(qrDir, f), 'utf8')}\n};\n`;
}
bundle += `
const QRCode = require('./index');
const ECL = require('./QRErrorCorrectLevel');
/** Matriks QR (array of array boolean). ecc: 'L'|'M'|'Q'|'H'. */
export function qrMatrix(text, ecc = 'M') {
  for (let type = 1; type <= 20; type++) {
    try {
      const qr = new QRCode(type, ECL[ecc]);
      qr.addData(text);
      qr.make();
      const n = qr.getModuleCount();
      const m = [];
      for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(qr.isDark(r, c)); m.push(row); }
      return m;
    } catch (e) { /* data terlalu panjang untuk tipe ini */ }
  }
  throw new Error('Teks terlalu panjang untuk QR.');
}
`;
fs.writeFileSync(path.join(out, 'qrcode.js'), bundle);
console.log('vendor: pdf-lib.esm.min.js, qrcode.js');
