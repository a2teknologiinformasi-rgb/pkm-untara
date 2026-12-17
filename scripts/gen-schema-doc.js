#!/usr/bin/env node
/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/** Buat docs/DATABASE_SCHEMA.md dari backend/src/02_Schema.js (sumber tunggal). */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'backend/src/02_Schema.js'), 'utf8') + '\nthis.S = buildSchema();', ctx);
const S = ctx.S;
const names = Object.keys(S);
const main = names.filter((n) => !n.startsWith('_'));

let md = `# Skema Database Google Sheets\n\n`;
md += `Dibuat otomatis dari \`backend/src/02_Schema.js\` dengan \`node scripts/gen-schema-doc.js\`. Jangan diedit manual.\n\n`;
md += `Satu spreadsheet utama berisi **${main.length} sheet data** + 1 sheet uji (\`_PocLog\`, boleh dihapus setelah PoC). `;
md += `Spreadsheet dibuat oleh \`setup()\` di akun Google proyek dan **tidak dibagikan** ke siapa pun.\n\n`;
md += `## Aturan umum\n\n`;
md += `- Identitas baris = kolom \`id\` (UUID). Nomor baris spreadsheet tidak pernah dipakai sebagai identitas.\n`;
md += `- Kolom standar sheet bertanda *umum*: \`id\`, \`created_at\`, \`created_by\`, \`updated_at\`, \`updated_by\`, \`deleted_at\` (soft delete).\n`;
md += `- Sheet bertanda *per kegiatan* punya \`kegiatan_id\` agar sistem bisa dipakai ulang untuk PKM berikutnya.\n`;
md += `- Waktu disimpan sebagai teks ISO 8601 UTC (contoh \`2026-12-17T03:00:00.000Z\`) dan ditampilkan dalam WIB.\n`;
md += `- Semua sel berformat teks agar nomor HP dan tanggal tidak diubah otomatis oleh Sheets. Tipe dikonversi oleh \`Db\` sesuai skema.\n`;
md += `- Nilai teks yang diawali \`= + - @\` diberi awalan \`'\` untuk mencegah formula injection.\n`;
md += `- Nominal uang = bilangan bulat rupiah.\n`;
md += `- \`setup()\` aman dijalankan ulang: sheet yang kurang dibuat, kolom yang kurang ditambah di akhir, tidak ada yang dihapus atau digandakan.\n\n`;
md += `## Ringkasan\n\n| No | Sheet | Kelompok | Umum | Per kegiatan | Fungsi |\n| --- | --- | --- | --- | --- | --- |\n`;
names.forEach((n, i) => {
  const s = S[n];
  md += `| ${i + 1} | \`${n}\` | ${s.group} | ${s.common ? 'ya' : '-'} | ${s.scoped ? 'ya' : '-'} | ${s.desc} |\n`;
});
md += `\n## Kolom per sheet\n`;
names.forEach((n) => {
  const s = S[n];
  md += `\n### ${n}\n\n${s.desc}.\n\n| Kolom | Tipe |\n| --- | --- |\n`;
  s.columns.forEach((c) => { md += `| \`${c.name}\` | ${c.type} |\n`; });
});
md += `\n## Pemetaan nama tabel di prompt pembangunan\n\n`;
md += `| Nama di prompt | Di skema final (Dokumen Induk bagian 12) |\n| --- | --- |\n`;
[
  ['Users', 'Users'], ['Roles', 'Roles'], ['Permissions', 'Roles.permissions_json + RoleAssignments'],
  ['Activities', 'Events (kegiatan PKM)'], ['Committees', 'Members'], ['Divisions', 'Divisions'], ['Tasks', 'Tasks + TaskActivity'],
  ['Meetings', 'Agenda (jenis = rapat) + CommitteeAttendance'], ['Documents', 'Documents + DocumentRevisions'],
  ['Participants', 'Participants'], ['Rundown', 'Rundown'], ['Dues / DuesPayments', 'Dues / DuesPayments'],
  ['Income / Expenses / Budget', 'Income / Expenses (+ ExpenseApprovals) / Budget'], ['Inventory', 'Inventory'],
  ['ConsumptionItems / ConsumptionDistributions', 'sama'], ['Evaluations', 'EvaluationForms + EvaluationResponses'],
  ['Certificates', 'Certificates'], ['AuditLogs', 'AuditLogs'], ['Counters', 'Counters'], ['Settings', 'Settings']
].forEach(([a, b]) => { md += `| ${a} | ${b} |\n`; });
fs.writeFileSync(path.join(root, 'DATABASE_SCHEMA.md'), md);
console.log(`DATABASE_SCHEMA.md: ${names.length} sheet`);
