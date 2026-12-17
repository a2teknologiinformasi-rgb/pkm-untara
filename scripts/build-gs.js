#!/usr/bin/env node
/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Gabungkan backend/src/*.js menjadi dist/Code.gs untuk disalin-tempel ke editor Apps Script
 * (cara tanpa clasp). Kode sumber tetap modular di backend/src.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const srcDir = path.join(root, 'backend', 'src');
const distDir = path.join(root, 'dist');
fs.mkdirSync(distDir, { recursive: true });

const files = fs.readdirSync(srcDir).filter((f) => f.endsWith('.js')).sort();
const version = (fs.readFileSync(path.join(srcDir, '00_Config.js'), 'utf8').match(/VERSION:\s*'([^']+)'/) || [])[1];
let out = `/**\n * PKM-UNTARA Management System — backend Apps Script, versi ${version}\n` +
  ` * Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.\n` +
  ` * Developed & Designed by Fatur Rizky Fahriansyah (System Designer, Developer & Project Creator).\n` +
  ` * No permission is granted to reproduce, redistribute, commercially exploit, or claim authorship of this project\n` +
  ` * without prior written permission from the copyright holder, except as otherwise permitted by applicable law.\n *\n` +
  ` * FILE HASIL BUILD dari backend/src (${files.length} modul). Jangan diedit langsung;\n` +
  ` * ubah file di backend/src lalu jalankan: node scripts/build-gs.js\n */\n\n`;
for (const f of files) {
  out += `// ===================================================================== ${f}\n`;
  out += fs.readFileSync(path.join(srcDir, f), 'utf8').trimEnd() + '\n\n';
}
fs.writeFileSync(path.join(distDir, 'Code.gs'), out);
fs.copyFileSync(path.join(root, 'backend', 'appsscript.json'), path.join(distDir, 'appsscript.json'));
console.log(`dist/Code.gs: ${files.length} modul, ${out.split('\n').length} baris`);
