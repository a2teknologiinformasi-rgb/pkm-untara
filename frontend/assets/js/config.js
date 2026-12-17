/**
 * Konfigurasi frontend.
 * API_URL = URL Web App Apps Script (berakhiran /exec) setelah deploy.
 * Jika kosong, aplikasi meminta URL saat pertama dibuka (disimpan di perangkat).
 * URL Web App bukan rahasia; keamanan dijaga oleh token sesi dan pemeriksaan izin di server.
 */
export const CONFIG = {
  API_URL: 'https://script.google.com/macros/s/AKfycby9wVHZTXrZDt91r8mXY8xgoN0u_ts11tSXoToEvsAkOdV9z5GpCFsnrzeeQfqwrss6pw/exec',
  APP_NAME: 'Sistem Manajemen PKM 3A2',
  REQUEST_TIMEOUT_MS: 30000
};
