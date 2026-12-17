/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * pwa.js — Service worker, pembaruan versi, panduan pemasangan, badge, dan notifikasi perangkat.
 *
 * Catatan jujur: notifikasi "push" saat aplikasi tertutup membutuhkan server push (VAPID) yang tidak
 * tersedia di Apps Script. Sistem ini memakai: (1) lonceng notifikasi di aplikasi, (2) badge ikon dan
 * notifikasi perangkat saat aplikasi terbuka/di latar, dan (3) ringkasan harian WhatsApp lewat MPWA.
 */
import { toast } from './ui.js';

let registration = null;
let wantReload = false;

export async function registerSW(swUrl) {
  if (!('serviceWorker' in navigator)) return null;
  try {
    registration = await navigator.serviceWorker.register(swUrl);
    registration.addEventListener('updatefound', () => {
      const nw = registration.installing;
      if (!nw) return;
      nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner(nw);
      });
    });
    // Muat ulang HANYA bila pengguna menekan "Muat ulang" pada banner versi baru.
    // (Kunjungan pertama juga memicu controllerchange; jangan memuat ulang agar isian form tidak hilang.)
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (wantReload && !reloaded) { reloaded = true; location.reload(); } });
    setInterval(() => registration.update().catch(() => {}), 30 * 60000);
    return registration;
  } catch (e) {
    return null;
  }
}

function showUpdateBanner(worker) {
  if (document.getElementById('update-banner')) return;
  const b = document.createElement('div');
  b.id = 'update-banner';
  b.className = 'banner update';
  b.innerHTML = 'Versi baru tersedia. <button class="btn small" type="button">Muat ulang</button>';
  b.querySelector('button').addEventListener('click', () => { wantReload = true; worker.postMessage('SKIP_WAITING'); });
  document.body.prepend(b);
}

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

export function isIOS() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent);
}

export function notificationSupport() {
  return 'Notification' in window && 'serviceWorker' in navigator;
}

export async function enableDeviceNotifications() {
  if (!notificationSupport()) {
    toast(isIOS() && !isStandalone() ? 'Di iPhone, pasang aplikasi ke Layar Utama dulu, lalu aktifkan dari sana.' : 'Perangkat ini tidak mendukung notifikasi.', 'err');
    return false;
  }
  const p = await Notification.requestPermission();
  if (p === 'granted') { toast('Notifikasi perangkat aktif.', 'ok'); return true; }
  toast('Izin notifikasi tidak diberikan.', 'err');
  return false;
}

/** Tampilkan notifikasi perangkat untuk item baru (hanya bila izin diberikan). */
export async function notifyDevice(items, appUrl) {
  if (!notificationSupport() || Notification.permission !== 'granted') return;
  const reg = registration || (await navigator.serviceWorker.getRegistration());
  if (!reg) return;
  for (const n of items.slice(0, 3)) {
    try {
      await reg.showNotification(n.judul, { body: n.isi, tag: n.id, icon: new URL('../assets/img/icon-192.png', location.href).href, data: { url: appUrl + '#/' + (n.link || 'beranda') } });
    } catch (e) { /* abaikan */ }
  }
}

export function setBadge(count) {
  try {
    if ('setAppBadge' in navigator) { if (count > 0) navigator.setAppBadge(count); else navigator.clearAppBadge(); }
  } catch (e) { /* tidak didukung */ }
}
