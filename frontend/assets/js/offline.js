/*!
 * PKM-UNTARA Management System — Copyright (c) 2026 Fatur Rizky Fahriansyah. All rights reserved.
 * Proprietary software, see LICENSE. No reproduction, redistribution, commercial exploitation, or claim of
 * authorship without prior written permission, except as otherwise permitted by applicable law.
 */
/**
 * offline.js — Antrean registrasi peserta saat sinyal buruk.
 *
 * Setiap registrasi disimpan dulu di perangkat (localStorage) dengan client_request_id unik,
 * lalu dikirim ke server. Bila gagal karena jaringan, data tetap di antrean dan dikirim ulang
 * otomatis (setiap 15 detik dan saat sinyal kembali). Server menolak duplikat berdasarkan
 * client_request_id, sehingga pengiriman ulang tidak pernah membuat data ganda.
 */
import { api, uuid } from './api.js';

const KEY_QUEUE = 'pkm.regQueue';
const KEY_CACHE = 'pkm.pesertaCache';
const listeners = new Set();
let flushing = false;

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penuh */ } };

export const queue = () => read(KEY_QUEUE, []);
export const cachedParticipants = () => read(KEY_CACHE, []);
export const setCachedParticipants = (rows) => write(KEY_CACHE, rows);
export function onQueueChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const emit = () => listeners.forEach((fn) => { try { fn(queue()); } catch { /* abaikan */ } });

export function enqueue(item) {
  const entry = { ...item, client_request_id: uuid(), registered_at: new Date().toISOString(), status: 'antre' };
  const q = queue();
  q.push(entry);
  write(KEY_QUEUE, q);
  emit();
  return entry;
}

export function removeFromQueue(cid) {
  write(KEY_QUEUE, queue().filter((x) => x.client_request_id !== cid));
  emit();
}

/** Kirim antrean ke server. Mengembalikan hasil per item yang berhasil. */
export async function flush() {
  if (flushing) return [];
  const q = queue().filter((x) => x.status !== 'gagal');
  if (!q.length || !navigator.onLine) return [];
  flushing = true;
  const done = [];
  try {
    for (let i = 0; i < q.length; i += 50) {
      const chunk = q.slice(i, i + 50);
      const res = await api('participants.batch', {
        items: chunk.map((x) => ({ nama: x.nama, kelas: x.kelas, jurusan: x.jurusan, meja: x.meja, client_request_id: x.client_request_id, registered_at: x.registered_at }))
      }, { timeoutMs: 45000 });
      const all = queue();
      res.results.forEach((r) => {
        const idx = all.findIndex((x) => x.client_request_id === r.client_request_id);
        if (idx === -1) return;
        if (r.ok) {
          done.push({ ...r, local: all[idx] });
          all.splice(idx, 1);
          const cache = cachedParticipants();
          if (!cache.some((p) => p.id === r.participant.id)) { cache.unshift(r.participant); setCachedParticipants(cache); }
        } else {
          all[idx].status = 'gagal';
          all[idx].error = r.error;
        }
      });
      write(KEY_QUEUE, all);
    }
  } catch (e) {
    // Jaringan gagal: biarkan di antrean.
  } finally {
    flushing = false;
    emit();
  }
  return done;
}

let timer = null;
export function startAutoFlush() {
  if (timer) return;
  timer = setInterval(() => { flush(); }, 15000);
  window.addEventListener('online', () => flush());
}
