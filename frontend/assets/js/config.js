/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * Konfigurasi frontend.
 * API_URL = URL Web App Apps Script (berakhiran /exec) setelah deploy.
 * Jika kosong, aplikasi meminta URL saat pertama dibuka (disimpan di perangkat).
 * URL Web App bukan rahasia; keamanan dijaga oleh token sesi dan pemeriksaan izin di server.
 */
export const CONFIG = {
  // URL Web App yang dipakai pkm-untara.web.id (diambil dari situs yang terpasang). Ganti hanya bila membuat deployment Apps Script BARU.
  API_URL: 'https://script.google.com/macros/s/AKfycby9wVHZTXrZDt91r8mXY8xgoN0u_ts11tSXoToEvsAkOdV9z5GpCFsnrzeeQfqwrss6pw/exec',
  APP_NAME: 'PKM-UNTARA',
  REQUEST_TIMEOUT_MS: 30000
};
