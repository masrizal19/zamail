import {AuthUser, BoardCategory, MailItem, ProfileSettings, ViewKey} from './types';

export const TOKEN_STORAGE_KEY = 'zamail_token';
export const USER_STORAGE_KEY = 'zamail_user';
export const API_KEY_STORAGE_KEY = 'zamail_api_key';
export const PROFILE_KEY_PREFIX = 'zamail_profile_';
export const SETTINGS_KEY_PREFIX = 'zamail_settings_';
const LEGACY_PROFILE_KEY = 'zamailProfil';
export const TTL = 300000; // 5 minutes in ms

export const DEFAULT_PROFILE: ProfileSettings = {
  nama: 'Akun saya',
  user: 'akunsaya',
  foto: '',
  privat: false,
  hideotp: false,
  notif: true,
  calm: false,
};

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

export function loadAuthToken(): string {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveAuthToken(token: string): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function loadAuthUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function saveAuthUser(user: AuthUser | null): void {
  try {
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function loadApiKey(): string {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveApiKey(apiKey: string): void {
  try {
    if (apiKey) {
      localStorage.setItem(API_KEY_STORAGE_KEY, apiKey);
    } else {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getProfileStorageKey(userId: string | number): string {
  return `${PROFILE_KEY_PREFIX}${String(userId).trim()}`;
}

export function getSettingsStorageKey(userId: string | number): string {
  return `${SETTINGS_KEY_PREFIX}${String(userId).trim()}`;
}

export function clearAllAccountStorage(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (
        k === TOKEN_STORAGE_KEY ||
        k === USER_STORAGE_KEY ||
        k === API_KEY_STORAGE_KEY ||
        k === LEGACY_PROFILE_KEY ||
        k === 'zamail_session' ||
        k.startsWith(PROFILE_KEY_PREFIX) ||
        k.startsWith(SETTINGS_KEY_PREFIX)
      ) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }
}

export function sanitizeHandle(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^@/, '')
    .replace(/[^a-z0-9._]/g, '');
  if (cleaned.length >= 3) return cleaned.slice(0, 20);
  if (cleaned.length > 0) return cleaned.padEnd(3, '0');
  return 'akunsaya';
}

export function isRemoteAvatarUrl(url: unknown): boolean {
  if (typeof url !== 'string') return false;
  return /^https?:\/\//i.test(url.trim());
}

export function buildProfileFromUser(user: AuthUser | null | undefined): ProfileSettings {
  if (!user) return {...DEFAULT_PROFILE};
  const emailPrefix =
    typeof user.email === 'string' && user.email.includes('@')
      ? user.email.split('@')[0].trim()
      : '';
  const nama =
    (typeof user.display_name === 'string' && user.display_name.trim()) ||
    (typeof user.name === 'string' && user.name.trim()) ||
    emailPrefix ||
    DEFAULT_PROFILE.nama;
  const rawHandle =
    (typeof user.username === 'string' && user.username.trim()) || emailPrefix;
  const handle = rawHandle ? sanitizeHandle(rawHandle) : DEFAULT_PROFILE.user;
  return {
    nama,
    user: handle,
    foto: isRemoteAvatarUrl(user.avatar_url) ? user.avatar_url!.trim() : '',
    privat: Boolean(user.is_private),
    hideotp: false,
    notif: true,
    calm: false,
  };
}

export function loadProfile(fallbackUser?: AuthUser | null): ProfileSettings {
  const base = buildProfileFromUser(fallbackUser);
  const userId = fallbackUser?.id;
  if (userId === undefined || userId === null || String(userId).trim() === '') {
    return base;
  }

  let storedProfile: Partial<ProfileSettings> = {};
  let storedSettings: Partial<ProfileSettings> = {};
  try {
    const rawP = localStorage.getItem(getProfileStorageKey(userId));
    if (rawP) {
      const parsed = JSON.parse(rawP);
      if (parsed && typeof parsed === 'object') {
        storedProfile = parsed as Partial<ProfileSettings>;
      }
    }
    const rawS = localStorage.getItem(getSettingsStorageKey(userId));
    if (rawS) {
      const parsed = JSON.parse(rawS);
      if (parsed && typeof parsed === 'object') {
        storedSettings = parsed as Partial<ProfileSettings>;
      }
    }
  } catch {
    storedProfile = {};
    storedSettings = {};
  }

  const storedFoto =
    typeof storedProfile.foto === 'string' && isRemoteAvatarUrl(storedProfile.foto)
      ? storedProfile.foto.trim()
      : '';

  return {
    nama:
      typeof storedProfile.nama === 'string' && storedProfile.nama.trim()
        ? storedProfile.nama
        : base.nama,
    user:
      typeof storedProfile.user === 'string' && /^[a-z0-9._]{3,20}$/.test(storedProfile.user)
        ? storedProfile.user
        : base.user,
    foto: storedFoto || base.foto,
    privat: typeof storedProfile.privat === 'boolean' ? storedProfile.privat : base.privat,
    hideotp:
      typeof storedSettings.hideotp === 'boolean' ? storedSettings.hideotp : base.hideotp,
    notif: typeof storedSettings.notif === 'boolean' ? storedSettings.notif : base.notif,
    calm: typeof storedSettings.calm === 'boolean' ? storedSettings.calm : base.calm,
  };
}

export function saveProfile(
  profile: ProfileSettings,
  userId?: string | number | null
): boolean {
  if (userId === undefined || userId === null || String(userId).trim() === '') {
    return false;
  }
  try {
    localStorage.removeItem(LEGACY_PROFILE_KEY);
    const safeFoto = isRemoteAvatarUrl(profile.foto) ? profile.foto.trim() : '';
    localStorage.setItem(
      getProfileStorageKey(userId),
      JSON.stringify({
        nama: profile.nama,
        user: profile.user,
        foto: safeFoto,
        privat: profile.privat,
      })
    );
    localStorage.setItem(
      getSettingsStorageKey(userId),
      JSON.stringify({
        hideotp: profile.hideotp,
        notif: profile.notif,
        calm: profile.calm,
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function getAvatarInitial(nama: string): string {
  const trimmed = nama.trim();
  if (!trimmed || trimmed === DEFAULT_PROFILE.nama) return 'Z';
  return Array.from(trimmed)[0].toUpperCase();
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
