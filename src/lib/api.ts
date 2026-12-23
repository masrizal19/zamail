import {AuthUser, MailCategory, MailItem} from '../types';

const DEFAULT_API_BASE_URL = 'https://www.zamail.web.id/api';

function ensureHttpsUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_API_BASE_URL;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (/^http:\/\//i.test(trimmed)) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  return `https://${trimmed.replace(/^\/+/, '')}`;
}

export const API_BASE_URL = ensureHttpsUrl(
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
);

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return ensureHttpsUrl(`${API_BASE_URL}${normalizedPath}`);
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  token?: string;
  apiKey?: string;
  body?: unknown;
}

async function requestJson<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.apiKey) {
    headers['X-API-Key'] = options.apiKey;
  }

  const response = await fetch(apiUrl(endpoint), {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await response.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object') {
        data = parsed as Record<string, unknown>;
      }
    } catch {
      if (!response.ok) {
        throw new ApiError(response.status, `HTTP ${response.status}: Respons server tidak valid.`);
      }
    }
  }

  if (!response.ok || data.ok === false || data.success === false) {
    const serverMsg =
      (typeof data.error === 'string' && data.error) ||
      (typeof data.message === 'string' && data.message) ||
      (response.status === 401 || response.status === 403
        ? 'Token tidak valid atau sesi kedaluwarsa.'
        : `Permintaan gagal (HTTP ${response.status}).`);
    throw new ApiError(response.status, serverMsg);
  }

  return (text ? JSON.parse(text) : {}) as T;
}

function toTimestamp(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val < 1e12 ? val * 1000 : val;
  }
  if (typeof val === 'string' && val.trim()) {
    const num = Number(val);
    if (Number.isFinite(num)) {
      return num < 1e12 ? num * 1000 : num;
    }
    const parsed = Date.parse(val);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return Date.now();
}

function toBool(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') return val === '1' || val.toLowerCase() === 'true';
  return fallback;
}

function normalizeCategory(val: unknown): MailCategory {
  const s = String(val ?? 'otp').toLowerCase();
  if (s === 'otp' || s === 'upd' || s === 'fin' || s === 'sent') return s;
  if (s === 'update' || s === 'updates') return 'upd';
  if (s === 'finance' || s === 'keuangan') return 'fin';
  return 'otp';
}

export function normalizeMailItem(raw: Record<string, unknown>): MailItem {
  const cat = normalizeCategory(raw.cat ?? raw.category);
  const amtRaw = raw.amt ?? raw.amount;
  const pRaw = raw.p ?? raw.progress;

  const filesRaw = raw.files ?? raw.attachments;
  const linksRaw = raw.links;
  const files = Array.isArray(filesRaw)
    ? filesRaw
        .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
        .map((f) => ({
          k: String(f.k ?? f.key ?? ''),
          name: String(f.name ?? 'file'),
          type: String(f.type ?? 'application/octet-stream'),
          size: Number(f.size ?? 0),
        }))
        .filter((f) => Boolean(f.k))
    : undefined;
  const links = Array.isArray(linksRaw)
    ? linksRaw.map((l) => String(l)).filter((l) => /^https?:\/\//i.test(l))
    : undefined;

  return {
    id: Number(raw.id ?? 0),
    cat,
    app: String(raw.app ?? raw.app_name ?? raw.sender ?? 'ZAMAIL'),
    title: String(raw.title ?? raw.subject ?? '(Tanpa subjek)'),
    body: String(raw.body ?? raw.message ?? raw.content ?? ''),
    t: toTimestamp(raw.t ?? raw.timestamp ?? raw.created_at),
    unread: toBool(raw.unread ?? raw.is_unread, false),
    code:
      raw.code !== undefined && raw.code !== null
        ? String(raw.code)
        : raw.otp_code !== undefined && raw.otp_code !== null
        ? String(raw.otp_code)
        : undefined,
    p: pRaw !== undefined && pRaw !== null ? Number(pRaw) : undefined,
    amt: amtRaw !== undefined && amtRaw !== null ? Number(amtRaw) : undefined,
    star: toBool(raw.star ?? raw.is_starred, false),
    arc: toBool(raw.arc ?? raw.is_archived, false),
    del: toBool(raw.del ?? raw.is_deleted, false),
    spam: toBool(raw.spam ?? raw.is_spam, false),
    like: toBool(raw.like ?? raw.is_liked, false),
    files: files && files.length > 0 ? files : undefined,
    links: links && links.length > 0 ? links : undefined,
  };
}

export interface AuthResponse {
  token: string;
  user: AuthUser | null;
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  const res = await requestJson<Record<string, unknown>>('/auth.php', {
    method: 'POST',
    body: {action: 'login', email, password},
  });
  const dataObj = (res.data && typeof res.data === 'object' ? res.data : res) as Record<
    string,
    unknown
  >;
  const token = String(dataObj.token ?? dataObj.access_token ?? '');
  if (!token) {
    throw new ApiError(401, 'Server tidak mengembalikan token autentikasi.');
  }
  const rawUser = (dataObj.user && typeof dataObj.user === 'object'
    ? dataObj.user
    : null) as AuthUser | null;
  return {token, user: rawUser};
}

export async function registerUser(
  name: string,
  email: string,
  password: string
): Promise<AuthResponse> {
  const res = await requestJson<Record<string, unknown>>('/auth.php', {
    method: 'POST',
    body: {action: 'register', name, email, password},
  });
  const dataObj = (res.data && typeof res.data === 'object' ? res.data : res) as Record<
    string,
    unknown
  >;
  const token = String(dataObj.token ?? dataObj.access_token ?? '');
  if (!token) {
    throw new ApiError(401, 'Pendaftaran berhasil, silakan masuk dengan akun Anda.');
  }
  const rawUser = (dataObj.user && typeof dataObj.user === 'object'
    ? dataObj.user
    : null) as AuthUser | null;
  return {token, user: rawUser};
}

export async function verifySession(token: string): Promise<AuthUser | null> {
  const res = await requestJson<Record<string, unknown>>('/auth.php?action=me', {
    method: 'GET',
    token,
  });
  const dataObj = (res.data && typeof res.data === 'object' ? res.data : res) as Record<
    string,
    unknown
  >;
  if (dataObj.user && typeof dataObj.user === 'object') {
    return dataObj.user as AuthUser;
  }
  if (dataObj.email || dataObj.name || dataObj.id) {
    return {
      id: dataObj.id as number | string | undefined,
      name: dataObj.name as string | undefined,
      email: dataObj.email as string | undefined,
    };
  }
  return null;
}

export async function logoutUser(token: string): Promise<void> {
  await requestJson('/auth.php', {
    method: 'POST',
    token,
    body: {action: 'logout'},
  });
}

export async function fetchItems(token: string): Promise<MailItem[]> {
  const res = await requestJson<unknown>('/items.php', {
    method: 'GET',
    token,
  });
  const list = Array.isArray(res)
    ? res
    : res && typeof res === 'object' && Array.isArray((res as Record<string, unknown>).items)
    ? ((res as Record<string, unknown>).items as unknown[])
    : res && typeof res === 'object' && Array.isArray((res as Record<string, unknown>).data)
    ? ((res as Record<string, unknown>).data as unknown[])
    : [];

  return list
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map(normalizeMailItem);
}

export interface SavePayload {
  action: 'create' | 'update' | 'delete' | 'mark_all_read';
  id?: number;
  item?: Partial<MailItem>;
}

export async function saveItem(token: string, payload: SavePayload): Promise<MailItem | null> {
  const res = await requestJson<Record<string, unknown>>('/save.php', {
    method: 'POST',
    token,
    body: {
      action: payload.action,
      id: payload.id,
      ...(payload.item ?? {}),
      item: payload.item,
    },
  });
  const rawItem: Record<string, unknown> | null =
    res.item && typeof res.item === 'object'
      ? (res.item as Record<string, unknown>)
      : res.data && typeof res.data === 'object'
      ? (res.data as Record<string, unknown>)
      : null;
  return rawItem && rawItem.id !== undefined ? normalizeMailItem(rawItem) : null;
}

export interface SettingsData {
  apiKey: string;
}

export async function fetchSettings(token: string): Promise<SettingsData> {
  const res = await requestJson<Record<string, unknown>>('/settings.php', {
    method: 'GET',
    token,
  });
  const dataObj = (res.data && typeof res.data === 'object' ? res.data : res) as Record<
    string,
    unknown
  >;
  return {
    apiKey: String(dataObj.api_key ?? dataObj.apiKey ?? ''),
  };
}

export async function saveSettings(
  token: string,
  payload: {action: 'save' | 'regenerate'; api_key?: string}
): Promise<SettingsData> {
  const res = await requestJson<Record<string, unknown>>('/settings.php', {
    method: 'POST',
    token,
    body: payload,
  });
  const dataObj = (res.data && typeof res.data === 'object' ? res.data : res) as Record<
    string,
    unknown
  >;
  return {
    apiKey: String(dataObj.api_key ?? dataObj.apiKey ?? payload.api_key ?? ''),
  };
}

export async function testIngest(
  apiKey: string,
  payload: {
    cat: 'otp' | 'upd' | 'fin';
    app: string;
    title: string;
    body: string;
    code?: string;
    p?: number;
    amt?: number;
  }
): Promise<void> {
  await requestJson('/ingest.php', {
    method: 'POST',
    apiKey,
    body: payload,
  });
}
