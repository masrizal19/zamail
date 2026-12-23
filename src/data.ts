import {BoardCategory, MailItem, ViewKey} from './types';

export const STORAGE_KEY = 'zamail';
export const TTL = 300000; // 5 minutes in ms

export const ICON_PATHS: Record<ViewKey, [string, string]> = {
  arc: ['M3 4h18v4H3zM5 8v12h14V8M9 12h6', '#526c99'],
  inbox: ['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', '#8b3cf7'],
  otp: ['M5 11h14v10H5zM8 11V7a4 4 0 018 0v4', '#f39a2d'],
  upd: ['M20 11a8 8 0 10-2 6M20 5v6h-6', '#3b82f6'],
  fin: ['M4 20V10M10 20V4M16 20v-7M22 20H2', '#20b486'],
  star: ['M12 3l3 6 6 1-4.5 4.5 1 6.500L12 18l-5.500 3 1-6.500L3 10l6-1z', '#f39a2d'],
  sent: ['M21 3L3 11l7 3 3 7zM10 14l5-5', '#8b3cf7'],
  trash: ['M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13', '#6b6875'],
};

export const DETAIL_ICONS = {
  clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
  back: 'M19 12H5M11 6l-6 6 6 6',
  prev: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  arc: 'M3 4h18v4H3zM5 8v12h14V8M9 12h6',
  spam: 'M8 3h8l5 5v8l-5 5H8l-5-5V8zM12 8v5M12 16v.1',
  del: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  mail: 'M3 6h18v12H3zM3 7l9 7 9-7',
  move: 'M3 6h6l2 2h10v11H3zM9 14h7M13 11l3 3-3 3',
  print: 'M7 9V3h10v6M7 17H4V9h16v8h-3M7 14h10v7H7z',
  reply: 'M10 6l-6 6 6 6M4 12h9c5 0 7 3 7 7',
  fwd: 'M14 6l6 6-6 6M20 12h-9c-5 0-7 3-7 7',
  smile: 'M12 3a9 9 0 100 18 9 9 0 000-18zM8 14q4 4 8 0M9 9v1M15 9v1',
} as const;

export const VIEWS: Array<{key: ViewKey; label: string; mobileLabel?: string}> = [
  {key: 'inbox', label: 'Kotak Masuk', mobileLabel: 'Masuk'},
  {key: 'otp', label: 'OTP', mobileLabel: 'OTP'},
  {key: 'upd', label: 'Pembaruan', mobileLabel: 'Pembaruan'},
  {key: 'fin', label: 'Keuangan', mobileLabel: 'Keuangan'},
  {key: 'star', label: 'Berbintang'},
  {key: 'sent', label: 'Terkirim'},
  {key: 'arc', label: 'Arsip'},
  {key: 'trash', label: 'Sampah'},
];

export const CATEGORY_META: Record<BoardCategory, {name: string; bg: string; fg: string}> = {
  otp: {name: 'OTP', bg: '#e8e8ea', fg: '#333'},
  upd: {name: 'Pembaruan', bg: '#ebe0fc', fg: '#7b3bd8'},
  fin: {name: 'Keuangan', bg: '#def5ea', fg: '#179c6e'},
};

export function formatRupiah(n: number): string {
  return `${n < 0 ? '−' : '+'}Rp${Math.abs(n).toLocaleString('id-ID')}`;
}

export function formatTime(t: number): string {
  return new Date(t).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRemaining(t: number, now: number): string {
  const s = Math.max(0, Math.ceil((TTL - (now - t)) / 1000));
  if (!s) return 'Habis';
  const mins = Math.floor(s / 60);
  const secs = String(s % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export function otpProgressPct(t: number, now: number): number {
  return Math.max(0, Math.min(100, 100 - ((now - t) / TTL) * 100));
}

export function createSeedMail(): MailItem[] {
  const now = Date.now();
  return [
    {
      id: 1,
      cat: 'otp',
      app: 'Toko Saya',
      title: 'Kode verifikasi masuk',
      body: 'Gunakan kode ini untuk masuk. Jangan bagikan kepada siapa pun.',
      code: '482913',
      t: now - 40000,
      unread: true,
    },
    {
      id: 2,
      cat: 'otp',
      app: 'Kasir App',
      title: 'OTP reset kata sandi',
      body: 'Kode untuk mengatur ulang kata sandi Anda.',
      code: '107544',
      t: now - 120000,
      unread: true,
    },
    {
      id: 3,
      cat: 'upd',
      app: 'Toko Saya',
      title: 'Versi 2.4 telah dirilis',
      body: 'Perbaikan halaman pembayaran dan pencarian produk.',
      p: 100,
      t: now - 3 * 240000,
      unread: true,
    },
    {
      id: 4,
      cat: 'upd',
      app: 'Kasir App',
      title: 'Pemeliharaan server',
      body: 'Pemeliharaan database dijadwalkan malam ini.',
      p: 60,
      t: now - 4 * 240000,
      unread: true,
    },
    {
      id: 5,
      cat: 'fin',
      app: 'Toko Saya',
      title: 'Pembayaran diterima',
      body: 'Pembayaran pesanan #1024 berhasil.',
      amt: 1250000,
      t: now - 5 * 240000,
      unread: true,
    },
    {
      id: 6,
      cat: 'fin',
      app: 'Kasir App',
      title: 'Tagihan hosting dibayar',
      body: 'Biaya hosting bulan ini telah dibayar.',
      amt: -150000,
      t: now - 6 * 240000,
      unread: false,
    },
  ];
}

export function loadMail(): MailItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as MailItem[];
      }
    }
  } catch {
    // ignore storage errors
  }
  return createSeedMail();
}

export function saveMail(mail: MailItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(mail));
  } catch {
    // ignore storage errors
  }
}

export function isInView(m: MailItem, v: ViewKey): boolean {
  if (v === 'trash') return Boolean(m.del);
  if (v === 'arc') return Boolean(m.arc && !m.del);
  if (m.del || (m.arc && v !== 'star')) return false;
  if (v === 'sent') return m.cat === 'sent';
  if (v === 'star') return Boolean(m.star);
  if (v === 'inbox') return m.cat !== 'sent';
  return m.cat === v;
}
