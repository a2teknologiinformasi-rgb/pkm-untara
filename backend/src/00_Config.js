/*!
 * PKM-UNTARA Management System
 * Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * No permission is granted to reproduce, redistribute, commercially exploit, or claim authorship of this project
 * without prior written permission from the copyright holder, except as otherwise permitted by applicable law.
 */
/**
 * 00_Config.js — Konstanta aplikasi.
 * Nilai rahasia (API key MPWA, pepper) TIDAK ditulis di sini,
 * melainkan di Script Properties (Project Settings > Script properties).
 */

var APP = {
  NAME: 'PKM-UNTARA',
  LONG_NAME: 'PKM-UNTARA — Pengabdian Kepada Masyarakat, Universitas Tangerang Raya',
  VERSION: '1.4.4',
  DEVELOPER: 'Fatur Rizky Fahriansyah',
  COPYRIGHT: 'Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.',
  TZ: 'Asia/Jakarta'
};

/** Nama kunci di Script Properties. */
var PROP = {
  SPREADSHEET_ID: 'SPREADSHEET_ID',
  ROOT_FOLDER_ID: 'ROOT_FOLDER_ID',
  FOLDERS_JSON: 'FOLDERS_JSON',
  PEPPER: 'PEPPER',
  PBKDF2_ITER: 'PBKDF2_ITER',
  ADMIN_PHONE: 'ADMIN_PHONE',
  ADMIN_NAME: 'ADMIN_NAME',
  MPWA_BASE_URL: 'MPWA_BASE_URL',
  MPWA_SEND_PATH: 'MPWA_SEND_PATH',
  MPWA_API_KEY: 'MPWA_API_KEY',
  MPWA_SENDER: 'MPWA_SENDER',
  MPWA_BODY_FORMAT: 'MPWA_BODY_FORMAT',
  MPWA_PARAM_MAP: 'MPWA_PARAM_MAP'
};

/** Batas keamanan dan operasional (lihat Dokumen Induk bagian 6 dan 14). */
var LIMITS = {
  LOGIN_MAX_FAIL: 5,
  LOCK_MINUTES: 15,
  SESSION_DAYS: 30,
  TEMP_PW_HOURS: 72,
  PW_MIN_LEN: 8,
  OTP_TTL_MIN: 5,
  OTP_MAX_ATTEMPTS: 5,
  OTP_RESEND_SEC: 60,
  OTP_MAX_PER_HOUR: 3,
  RESET_TICKET_MIN: 10,
  UPLOAD_MAX_BYTES: 10 * 1024 * 1024,
  PUBLIC_RATE_PER_10MIN: 30,
  LOCK_WAIT_MS: 15000,
  SESSION_CACHE_SEC: 600,
  IDEMPOTENCY_CACHE_SEC: 600
};

/**
 * Iterasi PBKDF2 bawaan. Apps Script lambat menghitung HMAC: uji di Google sungguhan (v1.3.2) menunjukkan
 * 1.000 iterasi = 0,6 dtk dan 10.000 iterasi = 4,7 dtk per login. Sandi tetap dilindungi PEPPER rahasia di
 * Script Properties, salt unik, dan penguncian akun setelah salah berulang. Bisa diubah lewat Script Property PBKDF2_ITER.
 */
var DEFAULT_PBKDF2_ITER = 1000;
/** Jumlah iterasi akun lama yang tidak mencatat iterasinya (sebelum v1.4). */
var LEGACY_PBKDF2_ITER = 10000;

/** Jenis berkas yang boleh diunggah. */
var ALLOWED_UPLOAD_MIME = [
  'image/jpeg', 'image/png', 'image/webp', 'image/heic',
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  'application/msword'
];

/** Struktur folder Drive yang dibuat otomatis. */
var DRIVE_FOLDERS = {
  surat: 'Surat',
  keuangan: 'Keuangan',
  materi: 'Materi',
  dokumentasi: 'Dokumentasi',
  sertifikat: 'Sertifikat',
  laporan: 'Laporan',
  publik: 'Publik',
  backup: 'Backup',
  uji: 'Uji Sistem'
};

// Folder & spreadsheet dicari lewat ID di Script Properties; nama hanya dipakai saat pertama dibuat.
var ROOT_FOLDER_NAME = 'PKM-UNTARA - Sistem';
var SPREADSHEET_NAME = 'PKM-UNTARA - Database';
