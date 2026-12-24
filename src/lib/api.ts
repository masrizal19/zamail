import {
  ApiKeyRecord,
  AttachmentFileMeta,
  AuthUser,
  MailCategory,
  MailFolder,
  MailItem,
  ProfileSettings,
  PublicUserProfile,
} from '../types';

const DEFAULT_API_BASE_URL = 'https://api.zamail.web.id/api';

function normalizeApiBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_API_BASE_URL;
  if (/^https:\/\//i.test(trimmed)) return trimmed;
  if (/^http:\/\//i.test(trimmed)) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  return `https://${trimmed.replace(/^\/+/, '')}`;
}

export const API_BASE_URL = normalizeApiBaseUrl(
  import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL
);

export function apiUrl(path: string): string {
  const base = API_BASE_URL.replace(/\/+$/, '');
  const cleanPath = path.replace(/^\/+/, '');
  return `${base}/${cleanPath}`;
}

export function isZamailEmail(email: string): boolean {
  return /^[^\s@]+@zamail\.web\.id$/i.test(email.trim());
}

export function normalizeZamailEmail(raw: string): string {
  const value = raw.trim().toLowerCase();
  return value && !value.includes('@') ? `${value}@zamail.web.id` : value;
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
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  token?: string;
  apiKey?: string;
  body?: unknown;
  formData?: FormData;
  timeoutMs?: number;
  cache?: RequestCache;
  signal?: AbortSignal;
}

const AUTH_TIMEOUT_MS = 12000;

function isAbortError(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === 'object' &&
      'name' in err &&
      (err as {name?: string}).name === 'AbortError'
  );
}

async function requestJson<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };

  if (!options.formData) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  if (options.apiKey) {
    headers['X-API-Key'] = options.apiKey;
  }

  const controller = options.timeoutMs ? new AbortController() : null;
  const timeoutId =
    controller && options.timeoutMs
      ? window.setTimeout(() => controller.abort(), options.timeoutMs)
      : null;

  const onExternalAbort = () => controller?.abort();
  if (controller && options.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener('abort', onExternalAbort, {once: true});
    }
  }

  let response: Response;
  let text = '';
  try {
    response = await fetch(apiUrl(endpoint), {
      method: options.method ?? 'GET',
      headers,
      body: options.formData
        ? options.formData
        : options.body !== undefined
        ? JSON.stringify(options.body)
        : undefined,
      signal: controller ? controller.signal : options.signal,
      cache: options.cache,
    });
    text = await response.text();
  } catch (err) {
    if (isAbortError(err)) {
      if (options.signal?.aborted) {
        throw err;
      }
      const secs = Math.round((options.timeoutMs ?? AUTH_TIMEOUT_MS) / 1000);
      throw new ApiError(
        408,
        `Koneksi timeout setelah ${secs} detik. Periksa koneksi internet Anda lalu coba lagi.`
      );
    }
    throw new ApiError(
      0,
      `Gagal terhubung ke ${API_BASE_URL}. Pastikan endpoint backend PHP aktif dan mengizinkan CORS.`
    );
  } finally {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }
    if (controller && options.signal) {
      options.signal.removeEventListener('abort', onExternalAbort);
    }
  }

  let data: Record<string, unknown> = {};
  let parsedOk = !text;
  if (text) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        data = parsed as Record<string, unknown>;
        parsedOk = true;
      }
    } catch {
      parsedOk = false;
    }
  }

  if (!response.ok || data.ok === false || data.success === false) {
    const serverMsg =
      (typeof data.error === 'string' && data.error) ||
      (typeof data.message === 'string' && data.message) ||
      (!parsedOk
        ? `HTTP ${response.status}: Respons server tidak valid (bukan JSON).`
        : response.status === 401 || response.status === 403
        ? 'Token tidak valid atau sesi kedaluwarsa.'
        : `Permintaan gagal (HTTP ${response.status}).`);
    throw new ApiError(response.status, serverMsg);
  }

  if (!parsedOk) {
    throw new ApiError(
      response.status,
      `Endpoint ${apiUrl(endpoint)} tidak mengembalikan JSON API yang valid.`
    );
  }

  return data as T;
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

function normalizeCategory(val: unknown, folder?: string): MailCategory {
  const s = String(val ?? '').toLowerCase();
  if (s === 'otp' || s === 'upd' || s === 'fin' || s === 'sent') return s;
  if (s === 'update' || s === 'updates') return 'upd';
  if (s === 'finance' || s === 'keuangan') return 'fin';
  if (folder === 'sent') return 'sent';
  return 'otp';
}

function resolveAttachmentUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) {
    try {
      const origin = new URL(API_BASE_URL).origin;
      return `${origin}${trimmed}`;
    } catch {
      return undefined;
    }
  }
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return undefined;
  return apiUrl(trimmed);
}

function normalizeAttachment(raw: Record<string, unknown>): AttachmentFileMeta {
  const rawId = raw.id ?? raw.attachment_id;
  const id =
    rawId !== undefined && rawId !== null && String(rawId).trim() !== ''
      ? (rawId as number | string)
      : undefined;
  const url = resolveAttachmentUrl(
    raw.url ?? raw.download_url ?? raw.file_url ?? raw.path
  );
  const name = String(
    raw.name ?? raw.original_name ?? raw.file_name ?? raw.filename ?? 'file'
  );
  const type = String(
    raw.type ?? raw.mime_type ?? raw.mime ?? 'application/octet-stream'
  );
  const size = Number(raw.size ?? raw.file_size ?? 0);
  const k = String(
    raw.k ?? raw.key ?? (id !== undefined ? `srv-${id}` : url || name)
  );
  return {
    id,
    k,
    name,
    type,
    size: Number.isFinite(size) ? size : 0,
    url,
  };
}

function parseArrayField(rawVal: unknown): unknown[] | null {
  if (Array.isArray(rawVal)) return rawVal;
  if (typeof rawVal === 'string' && rawVal.trim()) {
    try {
      const parsed = JSON.parse(rawVal);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return null;
    }
  }
  return null;
}

export function normalizeMailItem(raw: Record<string, unknown>): MailItem {
  const rawFolder = typeof raw.folder === 'string' ? raw.folder.toLowerCase() : undefined;
  const cat = normalizeCategory(raw.cat ?? raw.category, rawFolder);
  const amtRaw = raw.amt ?? raw.amount;
  const pRaw = raw.p ?? raw.progress;

  const filesRaw = parseArrayField(raw.attachments) ?? parseArrayField(raw.files);
  const linksRaw = parseArrayField(raw.links);
  const parsedLinks = linksRaw
    ? linksRaw.map((l) => String(l)).filter((l) => /^https?:\/\//i.test(l))
    : undefined;

  const files = filesRaw
    ? filesRaw
        .filter((f): f is Record<string, unknown> => Boolean(f && typeof f === 'object'))
        .map(normalizeAttachment)
        .filter((f) => Boolean(f.id !== undefined || f.url || f.k))
    : undefined;

  const isDel = toBool(raw.del ?? raw.is_deleted, rawFolder === 'trash');
  const isArc = toBool(raw.arc ?? raw.is_archived, rawFolder === 'archive');
  const isUnread =
    raw.unread !== undefined
      ? toBool(raw.unread, false)
      : raw.is_unread !== undefined
      ? toBool(raw.is_unread, false)
      : raw.is_read !== undefined
      ? !toBool(raw.is_read, true)
      : false;

  const deliveredRaw = raw.delivered_internal;

  return {
    id: Number(raw.id ?? 0),
    cat,
    app: String(raw.app ?? raw.app_name ?? raw.recipient ?? raw.sender ?? 'ZAMAIL'),
    title: String(raw.title ?? raw.subject ?? '(Tanpa subjek)'),
    body: String(raw.body ?? raw.message ?? raw.content ?? ''),
    t: toTimestamp(raw.t ?? raw.timestamp ?? raw.created_at),
    unread: isUnread,
    code:
      raw.code !== undefined && raw.code !== null
        ? String(raw.code)
        : raw.otp_code !== undefined && raw.otp_code !== null
        ? String(raw.otp_code)
        : undefined,
    p: pRaw !== undefined && pRaw !== null ? Number(pRaw) : undefined,
    amt: amtRaw !== undefined && amtRaw !== null ? Number(amtRaw) : undefined,
    star: toBool(raw.star ?? raw.is_starred, false),
    arc: isArc,
    del: isDel,
    spam: toBool(raw.spam ?? raw.is_spam, false),
    like: toBool(raw.like ?? raw.is_liked, false),
    folder:
      rawFolder === 'inbox' || rawFolder === 'sent' || rawFolder === 'trash' || rawFolder === 'archive'
        ? rawFolder
        : isDel
        ? 'trash'
        : isArc
        ? 'archive'
        : cat === 'sent'
        ? 'sent'
        : 'inbox',
    recipient: typeof raw.recipient === 'string' ? raw.recipient : undefined,
    delivered_internal:
      deliveredRaw !== undefined && deliveredRaw !== null ? toBool(deliveredRaw) : undefined,
    files: files && files.length > 0 ? files : undefined,
    attachments: files && files.length > 0 ? files : undefined,
    links: parsedLinks && parsedLinks.length > 0 ? parsedLinks : undefined,
  };
}

export interface AuthResponse {
  ok: boolean;
  token: string;
  user: AuthUser | null;
}

export async function loginUser(email: string, password: string): Promise<AuthResponse> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS);

  let response: Response;
  let text = '';
  try {
    response = await fetch(apiUrl('/auth.php'), {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({action: 'login', email, password}),
      signal: controller.signal,
    });
    text = await response.text();
  } catch (err) {
    if (isAbortError(err)) {
      throw new ApiError(
        408,
        'Koneksi login timeout (12 detik). Periksa koneksi atau coba lagi.'
      );
    }
    throw new ApiError(
      0,
      `Gagal terhubung ke ${API_BASE_URL}. Pastikan endpoint backend PHP aktif dan mengizinkan CORS.`
    );
  } finally {
    window.clearTimeout(timeoutId);
  }

  let res: Record<string, unknown> | null = null;
  if (text.trim()) {
    try {
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        res = parsed as Record<string, unknown>;
      }
    } catch {
      res = null;
    }
  }

  if (response.status !== 200) {
    const serverMsg =
      res && typeof res.error === 'string' && res.error.trim()
        ? res.error
        : res && typeof res.message === 'string' && res.message.trim()
        ? res.message
        : !res
        ? `HTTP ${response.status}: Respons server tidak valid (bukan JSON).`
        : response.status === 401 || response.status === 403
        ? 'Email atau kata sandi salah.'
        : `Gagal masuk (HTTP ${response.status}).`;
    throw new ApiError(response.status, serverMsg);
  }

  if (!res) {
    throw new ApiError(200, 'Respons server tidak valid (bukan JSON).');
  }

  const dataObj = (res.data && typeof res.data === 'object' && !Array.isArray(res.data)
    ? res.data
    : res) as Record<string, unknown>;

  const isOk = res.ok === true || dataObj.ok === true;
  if (!isOk) {
    const serverMsg =
      (typeof res.error === 'string' && res.error.trim() && res.error) ||
      (typeof res.message === 'string' && res.message.trim() && res.message) ||
      (typeof dataObj.error === 'string' && dataObj.error.trim() && dataObj.error) ||
      (typeof dataObj.message === 'string' && dataObj.message.trim() && dataObj.message) ||
      'Login gagal: respons server tidak valid.';
    throw new ApiError(200, serverMsg);
  }

  const rawToken = dataObj.token ?? dataObj.access_token;
  const token = typeof rawToken === 'string' ? rawToken.trim() : '';
  if (!token) {
    throw new ApiError(200, 'Server tidak mengembalikan token autentikasi.');
  }

  const rawUserObj =
    dataObj.user && typeof dataObj.user === 'object' && !Array.isArray(dataObj.user)
      ? (dataObj.user as Record<string, unknown>)
      : null;
  const rawUser = rawUserObj ? normalizeAuthUser(rawUserObj) : null;
  return {ok: true, token, user: rawUser};
}

function normalizeAuthUser(raw: Record<string, unknown>): AuthUser {
  const displayName =
    typeof raw.display_name === 'string' && raw.display_name.trim()
      ? raw.display_name.trim()
      : typeof raw.name === 'string' && raw.name.trim()
      ? raw.name.trim()
      : undefined;
  const username =
    typeof raw.username === 'string' && raw.username.trim()
      ? raw.username.trim().replace(/^@/, '').toLowerCase()
      : typeof raw.user === 'string' && raw.user.trim()
      ? raw.user.trim().replace(/^@/, '').toLowerCase()
      : undefined;
  const userId = raw.id as number | string | undefined;
  const hasAvatarFlag =
    raw.has_avatar !== undefined ? toBool(raw.has_avatar, false) : undefined;
  const avatarUpdatedAt =
    typeof raw.avatar_updated_at === 'string' || typeof raw.avatar_updated_at === 'number'
      ? raw.avatar_updated_at
      : undefined;
  const rawAvatarField =
    raw.avatar_url !== undefined
      ? raw.avatar_url
      : raw.avatar !== undefined
      ? raw.avatar
      : raw.foto !== undefined
      ? raw.foto
      : raw.photo_url;
  const resolvedAvatar = resolveAvatarUrl(rawAvatarField);
  let avatarUrl: string | undefined;
  if (hasAvatarFlag === false || rawAvatarField === null || rawAvatarField === '') {
    avatarUrl = '';
  } else if (resolvedAvatar) {
    avatarUrl = resolvedAvatar;
  } else if (
    userId !== undefined &&
    userId !== null &&
    String(userId).trim() !== '' &&
    (hasAvatarFlag === true || avatarUpdatedAt !== undefined)
  ) {
    avatarUrl = buildAvatarUrl(userId, avatarUpdatedAt ?? (raw.updated_at as string | number | undefined));
  }
  return {
    id: userId,
    display_name: displayName,
    name: displayName,
    username,
    email: typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : undefined,
    phone: typeof raw.phone === 'string' ? raw.phone.trim() : undefined,
    avatar_url: avatarUrl,
    has_avatar: hasAvatarFlag,
    avatar_updated_at: avatarUpdatedAt,
    is_private:
      raw.is_private !== undefined || raw.privat !== undefined
        ? toBool(raw.is_private ?? raw.privat, false)
        : undefined,
  };
}

export async function registerUser(
  displayName: string,
  email: string,
  password: string,
  phone?: string
): Promise<AuthResponse> {
  const res = await requestJson<Record<string, unknown>>('/auth.php', {
    method: 'POST',
    timeoutMs: AUTH_TIMEOUT_MS,
    body: {
      action: 'register',
      display_name: displayName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone?.trim() || '',
      password,
    },
  });
  const dataObj = (res.data && typeof res.data === 'object' && !Array.isArray(res.data)
    ? res.data
    : res) as Record<string, unknown>;
  const rawToken = dataObj.token ?? dataObj.access_token;
  const token = typeof rawToken === 'string' ? rawToken.trim() : '';
  if (!token) {
    throw new ApiError(401, 'Pendaftaran berhasil, silakan masuk dengan akun Anda.');
  }
  const rawUserObj =
    dataObj.user && typeof dataObj.user === 'object' && !Array.isArray(dataObj.user)
      ? (dataObj.user as Record<string, unknown>)
      : null;
  const rawUser = rawUserObj
    ? normalizeAuthUser(rawUserObj)
    : normalizeAuthUser({
        display_name: displayName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone?.trim() || '',
      });
  return {ok: res.ok === true || dataObj.ok === true || Boolean(token), token, user: rawUser};
}

export async function verifySession(token: string): Promise<AuthUser | null> {
  const res = await requestJson<Record<string, unknown>>('/auth.php?action=me', {
    method: 'GET',
    token,
    timeoutMs: AUTH_TIMEOUT_MS,
    cache: 'no-store',
  });
  const dataObj = (res.data && typeof res.data === 'object' && !Array.isArray(res.data)
    ? res.data
    : res) as Record<string, unknown>;
  if (dataObj.user && typeof dataObj.user === 'object' && !Array.isArray(dataObj.user)) {
    return normalizeAuthUser(dataObj.user as Record<string, unknown>);
  }
  if (dataObj.email || dataObj.display_name || dataObj.name || dataObj.id) {
    return normalizeAuthUser(dataObj);
  }
  return null;
}

export async function logoutUser(token: string): Promise<void> {
  await requestJson('/auth.php', {
    method: 'POST',
    token,
    timeoutMs: 8000,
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

export interface ItemPatchPayload {
  id: number;
  subject?: string;
  body?: string;
  category?: MailCategory;
  folder?: MailFolder;
  is_unread?: boolean;
  is_read?: boolean;
  is_starred?: boolean;
  is_archived?: boolean;
  is_spam?: boolean;
  is_liked?: boolean;
  is_deleted?: boolean;
  code?: string;
  progress?: number;
  amount?: number;
}

export async function patchItem(token: string, payload: ItemPatchPayload): Promise<MailItem | null> {
  const res = await requestJson<Record<string, unknown>>('/items.php', {
    method: 'PATCH',
    token,
    body: payload,
  });
  const rawItem: Record<string, unknown> | null =
    res.item && typeof res.item === 'object'
      ? (res.item as Record<string, unknown>)
      : res.data && typeof res.data === 'object'
      ? (res.data as Record<string, unknown>)
      : null;
  return rawItem && rawItem.id !== undefined ? normalizeMailItem(rawItem) : null;
}

export async function deleteItemPermanently(token: string, id: number): Promise<void> {
  await requestJson(`/items.php?id=${encodeURIComponent(String(id))}`, {
    method: 'DELETE',
    token,
  });
}

export interface SaveMessageInput {
  recipient: string;
  subject: string;
  body: string;
  links: string[];
  files: Array<{
    id?: number | string;
    k?: string;
    name: string;
    type: string;
    size: number;
    blob?: Blob;
    url?: string;
  }>;
  cat?: MailCategory;
}

export interface SaveMessageResult {
  item: MailItem | null;
  delivered_internal: boolean;
  message?: string;
  attachments: AttachmentFileMeta[];
}

export async function uploadAttachment(
  token: string,
  file: {name: string; type: string; size: number; blob: Blob}
): Promise<AttachmentFileMeta> {
  const fd = new FormData();
  fd.append('file', file.blob, file.name);
  const res = await requestJson<Record<string, unknown>>('/attachment.php', {
    method: 'POST',
    token,
    timeoutMs: 30000,
    cache: 'no-store',
    formData: fd,
  });

  const dataObj = asObj(res.data) ?? res;
  const attObj =
    asObj(dataObj.attachment) ??
    asObj(res.attachment) ??
    asObj(dataObj.file) ??
    asObj(res.file) ??
    dataObj;

  const normalized = normalizeAttachment({
    ...attObj,
    id:
      attObj.id ??
      attObj.attachment_id ??
      dataObj.attachment_id ??
      dataObj.id ??
      res.attachment_id ??
      res.id,
    name: attObj.name ?? attObj.original_name ?? attObj.file_name ?? file.name,
    type: attObj.type ?? attObj.mime_type ?? attObj.mime ?? file.type,
    size: attObj.size ?? attObj.file_size ?? file.size,
  });

  if (normalized.id === undefined && !normalized.url) {
    throw new ApiError(500, `Gagal mengunggah lampiran "${file.name}".`);
  }

  return normalized;
}

export async function saveMessage(
  token: string,
  input: SaveMessageInput
): Promise<SaveMessageResult> {
  const attachmentIds: Array<number | string> = [];
  const uploadedAttachments: AttachmentFileMeta[] = [];

  for (const file of input.files) {
    if (file.blob) {
      const uploaded = await uploadAttachment(token, {
        name: file.name,
        type: file.type,
        size: file.size,
        blob: file.blob,
      });
      uploadedAttachments.push(uploaded);
      if (uploaded.id !== undefined) {
        attachmentIds.push(uploaded.id);
      }
    } else if (file.id !== undefined && String(file.id).trim() !== '') {
      attachmentIds.push(file.id);
      uploadedAttachments.push({
        id: file.id,
        k: file.k || `srv-${file.id}`,
        name: file.name,
        type: file.type,
        size: file.size,
        url: file.url,
      });
    }
  }

  const res = await requestJson<Record<string, unknown>>('/save.php', {
    method: 'POST',
    token,
    cache: 'no-store',
    body: {
      recipient: input.recipient,
      subject: input.subject,
      body: input.body,
      cat: input.cat ?? 'sent',
      links: input.links,
      attachment_ids: attachmentIds,
    },
  });

  const dataObj = asObj(res.data);
  const rawItem: Record<string, unknown> | null =
    asObj(res.item) ??
    asObj(dataObj?.item) ??
    (dataObj && dataObj.id !== undefined ? dataObj : null);

  const deliveredInternal =
    res.delivered_internal !== undefined
      ? toBool(res.delivered_internal)
      : dataObj?.delivered_internal !== undefined
      ? toBool(dataObj.delivered_internal)
      : rawItem?.delivered_internal !== undefined
      ? toBool(rawItem.delivered_internal)
      : false;

  const message =
    (typeof dataObj?.message === 'string' && dataObj.message.trim()) ||
    (typeof res.message === 'string' && res.message.trim()) ||
    undefined;

  return {
    item: rawItem && rawItem.id !== undefined ? normalizeMailItem(rawItem) : null,
    delivered_internal: deliveredInternal,
    message,
    attachments: uploadedAttachments,
  };
}

export async function markAllItemsRead(token: string): Promise<void> {
  await requestJson('/items.php', {
    method: 'PATCH',
    token,
    body: {action: 'mark_all_read'},
  });
}

const serverBlobUrlCache = new Map<string, string>();

export function clearAttachmentCache(): void {
  for (const url of serverBlobUrlCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore revoke errors
    }
  }
  serverBlobUrlCache.clear();
}

export async function fetchAttachmentBlobUrl(
  token: string,
  attachmentId: number | string
): Promise<string> {
  const cacheKey = `${attachmentId}`;
  const cached = serverBlobUrlCache.get(cacheKey);
  if (cached) return cached;

  const response = await fetch(
    apiUrl(`/attachment.php?id=${encodeURIComponent(String(attachmentId))}`),
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!response.ok) {
    throw new ApiError(response.status, `Gagal memuat lampiran (HTTP ${response.status}).`);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  serverBlobUrlCache.set(cacheKey, objectUrl);
  return objectUrl;
}

export interface ShareResponse {
  share_url: string;
}

export async function createShareLink(
  token: string,
  messageId: number,
  ttlHours = 24
): Promise<ShareResponse> {
  const res = await requestJson<Record<string, unknown>>('/share.php', {
    method: 'POST',
    token,
    body: {
      message_id: messageId,
      ttl_hours: ttlHours,
    },
  });
  const dataObj = (res.data && typeof res.data === 'object' ? res.data : res) as Record<
    string,
    unknown
  >;
  const shareUrl = String(dataObj.share_url ?? dataObj.url ?? '');
  if (!shareUrl) {
    throw new ApiError(500, 'Server tidak mengembalikan share_url.');
  }
  const resolvedShareUrl = shareUrl.startsWith('/')
    ? `${window.location.origin}${shareUrl}`
    : normalizeApiBaseUrl(shareUrl);
  return {share_url: resolvedShareUrl};
}

function normalizeApiKeyRecord(raw: Record<string, unknown>): ApiKeyRecord {
  return {
    id: (raw.id ?? raw.key_id ?? '') as number | string,
    name: String(raw.name ?? raw.app_name ?? raw.label ?? 'Aplikasi Eksternal'),
    key:
      typeof raw.api_key === 'string'
        ? raw.api_key
        : typeof raw.key === 'string'
        ? raw.key
        : undefined,
    prefix:
      typeof raw.prefix === 'string'
        ? raw.prefix
        : typeof raw.key_prefix === 'string'
        ? raw.key_prefix
        : undefined,
    is_active: toBool(raw.is_active ?? raw.active, true),
    created_at: typeof raw.created_at === 'string' ? raw.created_at : undefined,
  };
}

export interface SettingsResult {
  keys: ApiKeyRecord[];
  createdKey?: string;
}

export async function fetchApiKeys(token: string): Promise<SettingsResult> {
  const res = await requestJson<Record<string, unknown>>('/settings.php', {
    method: 'GET',
    token,
  });
  const rawList = Array.isArray(res.api_keys)
    ? res.api_keys
    : Array.isArray(res.keys)
    ? res.keys
    : res.data && typeof res.data === 'object' && Array.isArray((res.data as Record<string, unknown>).api_keys)
    ? ((res.data as Record<string, unknown>).api_keys as unknown[])
    : res.data && typeof res.data === 'object' && Array.isArray((res.data as Record<string, unknown>).keys)
    ? ((res.data as Record<string, unknown>).keys as unknown[])
    : Array.isArray(res.data)
    ? res.data
    : [];

  const keys = rawList
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map(normalizeApiKeyRecord);

  // Fallback for single-key shape
  if (keys.length === 0) {
    const singleKey = String(res.api_key ?? res.apiKey ?? '');
    if (singleKey) {
      keys.push({
        id: 'default',
        name: 'Default Key',
        key: singleKey,
        is_active: true,
      });
    }
  }

  return {keys};
}

export async function createApiKey(token: string, appName: string): Promise<SettingsResult> {
  const res = await requestJson<Record<string, unknown>>('/settings.php', {
    method: 'POST',
    token,
    body: {action: 'create', name: appName, app_name: appName},
  });
  const dataObj = (res.data && typeof res.data === 'object' ? res.data : res) as Record<
    string,
    unknown
  >;
  const createdKey =
    typeof dataObj.api_key === 'string'
      ? dataObj.api_key
      : typeof dataObj.key === 'string'
      ? dataObj.key
      : typeof res.api_key === 'string'
      ? res.api_key
      : undefined;

  const refreshed = await fetchApiKeys(token).catch(() => ({keys: [] as ApiKeyRecord[]}));
  return {keys: refreshed.keys, createdKey};
}

export async function toggleApiKeyActive(
  token: string,
  id: number | string,
  isActive: boolean
): Promise<void> {
  await requestJson('/settings.php', {
    method: 'PATCH',
    token,
    body: {id, is_active: isActive},
  });
}

export async function deleteApiKey(token: string, id: number | string): Promise<void> {
  await requestJson(`/settings.php?id=${encodeURIComponent(String(id))}`, {
    method: 'DELETE',
    token,
  });
}

export function buildAvatarUrl(
  userId: string | number,
  updatedAt?: string | number
): string {
  const stamp =
    updatedAt !== undefined && updatedAt !== null && String(updatedAt).trim() !== ''
      ? String(updatedAt).trim()
      : String(Date.now());
  return `${apiUrl('/avatar.php')}?user_id=${encodeURIComponent(
    String(userId).trim()
  )}&t=${encodeURIComponent(stamp)}`;
}

function resolveAvatarUrl(raw: unknown): string | undefined {
  if (raw === null) return '';
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^(data:|blob:)/i.test(trimmed)) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) {
    try {
      const origin = new URL(API_BASE_URL).origin;
      return `${origin}${trimmed}`;
    } catch {
      return undefined;
    }
  }
  return apiUrl(trimmed);
}

function extractProfileFieldsFromObj(
  raw: Record<string, unknown>,
  out: Partial<ProfileSettings>,
  fallbackUserId?: string | number
): void {
  const namaRaw = raw.display_name ?? raw.nama ?? raw.name;
  if (typeof namaRaw === 'string' && namaRaw.trim()) {
    out.nama = namaRaw.trim();
  }
  const userRaw = raw.username ?? raw.user ?? raw.handle;
  if (typeof userRaw === 'string') {
    const clean = userRaw.trim().replace(/^@/, '').toLowerCase();
    if (/^[a-z0-9._]{3,20}$/.test(clean)) {
      out.user = clean;
    }
  }
  const avatarRaw =
    raw.avatar_url !== undefined
      ? raw.avatar_url
      : raw.avatar !== undefined
      ? raw.avatar
      : raw.foto !== undefined
      ? raw.foto
      : raw.photo_url;
  const hasAvatarFlag =
    raw.has_avatar !== undefined ? toBool(raw.has_avatar, false) : undefined;
  const avatarUpdatedAt =
    typeof raw.avatar_updated_at === 'string' || typeof raw.avatar_updated_at === 'number'
      ? raw.avatar_updated_at
      : typeof raw.updated_at === 'string' || typeof raw.updated_at === 'number'
      ? raw.updated_at
      : undefined;
  const resolvedAvatar = resolveAvatarUrl(avatarRaw);
  const candidateUserId = raw.id ?? raw.user_id ?? fallbackUserId;

  if (hasAvatarFlag === false || avatarRaw === null || avatarRaw === '') {
    out.foto = '';
  } else if (resolvedAvatar) {
    out.foto = resolvedAvatar;
  } else if (
    (hasAvatarFlag === true ||
      (raw.avatar_updated_at !== undefined && raw.avatar_updated_at !== null && raw.avatar_updated_at !== '')) &&
    candidateUserId !== undefined &&
    candidateUserId !== null &&
    String(candidateUserId).trim() !== ''
  ) {
    out.foto = buildAvatarUrl(candidateUserId as string | number, avatarUpdatedAt);
  }

  if (raw.is_private !== undefined || raw.privat !== undefined) {
    out.privat = toBool(raw.is_private ?? raw.privat, false);
  }
  if (raw.hide_otp !== undefined || raw.hideotp !== undefined) {
    out.hideotp = toBool(raw.hide_otp ?? raw.hideotp, false);
  }
  if (raw.notif_enabled !== undefined || raw.notif !== undefined) {
    out.notif = toBool(raw.notif_enabled ?? raw.notif, true);
  }
  if (raw.reduce_motion !== undefined || raw.calm !== undefined) {
    out.calm = toBool(raw.reduce_motion ?? raw.calm, false);
  }
}

function asObj(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function normalizeRemoteProfile(res: Record<string, unknown>): Partial<ProfileSettings> | null {
  const dataObj = asObj(res.data) ?? res;
  const out: Partial<ProfileSettings> = {};

  // Layer low-to-high priority: root -> data -> user -> settings -> profile
  const userObj = asObj(dataObj.user) ?? asObj(res.user);
  const settingsObj = asObj(dataObj.settings) ?? asObj(res.settings);
  const profileObj = asObj(dataObj.profile) ?? asObj(res.profile);

  const fallbackUserId = (userObj?.id ??
    profileObj?.id ??
    profileObj?.user_id ??
    settingsObj?.user_id ??
    dataObj.user_id ??
    dataObj.id ??
    res.user_id ??
    res.id) as string | number | undefined;

  if (res !== dataObj) extractProfileFieldsFromObj(res, out, fallbackUserId);
  extractProfileFieldsFromObj(dataObj, out, fallbackUserId);
  if (userObj) extractProfileFieldsFromObj(userObj, out, fallbackUserId);
  if (settingsObj) extractProfileFieldsFromObj(settingsObj, out, fallbackUserId);
  if (profileObj) extractProfileFieldsFromObj(profileObj, out, fallbackUserId);

  return Object.keys(out).length > 0 ? out : null;
}

export interface SyncSnapshot {
  user: AuthUser | null;
  profile: Partial<ProfileSettings> | null;
}

export async function fetchSyncSnapshot(token: string): Promise<SyncSnapshot> {
  try {
    const res = await requestJson<Record<string, unknown>>('/sync.php', {
      method: 'GET',
      token,
      timeoutMs: AUTH_TIMEOUT_MS,
      cache: 'no-store',
    });
    const dataObj = asObj(res.data) ?? res;
    const rawUser =
      asObj(dataObj.user) ??
      asObj(res.user) ??
      asObj(dataObj.current_user) ??
      asObj(res.current_user) ??
      asObj(dataObj.profile) ??
      asObj(res.profile);
    const user =
      rawUser && (rawUser.id !== undefined || rawUser.email || rawUser.display_name || rawUser.name)
        ? normalizeAuthUser(rawUser)
        : null;
    const profile = normalizeRemoteProfile(res);
    return {user, profile};
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
      throw err;
    }
    // Fallback to auth.php?action=me + settings.php
    const [user, profile] = await Promise.all([
      verifySession(token).catch((meErr) => {
        if (meErr instanceof ApiError && (meErr.status === 401 || meErr.status === 403)) {
          throw meErr;
        }
        return null;
      }),
      fetchProfileSettings(token).catch((setErr) => {
        if (setErr instanceof ApiError && (setErr.status === 401 || setErr.status === 403)) {
          throw setErr;
        }
        return null;
      }),
    ]);
    return {user, profile};
  }
}

export async function fetchProfileSettings(
  token: string
): Promise<Partial<ProfileSettings> | null> {
  const res = await requestJson<Record<string, unknown>>('/settings.php', {
    method: 'GET',
    token,
    timeoutMs: AUTH_TIMEOUT_MS,
    cache: 'no-store',
  });
  return normalizeRemoteProfile(res);
}

export async function saveProfileSettings(
  token: string,
  patch: Partial<ProfileSettings>
): Promise<Partial<ProfileSettings> | null> {
  const body: Record<string, unknown> = {action: 'update_profile'};
  if (patch.nama !== undefined) {
    body.display_name = patch.nama;
    body.nama = patch.nama;
  }
  if (patch.user !== undefined) {
    body.username = patch.user;
    body.user = patch.user;
  }
  if (patch.foto !== undefined && /^https?:\/\//i.test(patch.foto.trim())) {
    body.avatar_url = patch.foto.trim();
  }
  if (patch.privat !== undefined) {
    body.is_private = patch.privat;
    body.privat = patch.privat;
  }
  if (patch.hideotp !== undefined) {
    body.hide_otp = patch.hideotp;
    body.hideotp = patch.hideotp;
  }
  if (patch.notif !== undefined) {
    body.notif_enabled = patch.notif;
    body.notif = patch.notif;
  }
  if (patch.calm !== undefined) {
    body.reduce_motion = patch.calm;
    body.calm = patch.calm;
  }

  try {
    const res = await requestJson<Record<string, unknown>>('/settings.php', {
      method: 'PATCH',
      token,
      timeoutMs: AUTH_TIMEOUT_MS,
      cache: 'no-store',
      body,
    });
    return normalizeRemoteProfile(res);
  } catch (err) {
    if (err instanceof ApiError && err.status === 405) {
      const res = await requestJson<Record<string, unknown>>('/settings.php', {
        method: 'POST',
        token,
        timeoutMs: AUTH_TIMEOUT_MS,
        cache: 'no-store',
        body,
      });
      return normalizeRemoteProfile(res);
    }
    throw err;
  }
}

export interface AvatarUploadResult {
  avatarUrl: string;
  profile: Partial<ProfileSettings> | null;
}

export async function uploadProfileAvatar(
  token: string,
  blob: Blob | null,
  dataUrl: string,
  userId?: string | number | null
): Promise<AvatarUploadResult> {
  let res: Record<string, unknown> | null = null;
  let lastErr: unknown = null;

  if (blob) {
    try {
      const fd = new FormData();
      fd.append('avatar', blob, 'avatar.jpg');
      res = await requestJson<Record<string, unknown>>('/avatar.php', {
        method: 'POST',
        token,
        timeoutMs: AUTH_TIMEOUT_MS,
        cache: 'no-store',
        formData: fd,
      });
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        throw err;
      }
      lastErr = err;
    }
  }

  if (!res) {
    try {
      res = await requestJson<Record<string, unknown>>('/avatar.php', {
        method: 'POST',
        token,
        timeoutMs: AUTH_TIMEOUT_MS,
        cache: 'no-store',
        body: {avatar_base64: dataUrl},
      });
    } catch (err) {
      throw err ?? lastErr ?? new ApiError(500, 'Gagal mengunggah foto profil.');
    }
  }

  const profile = normalizeRemoteProfile(res);
  const dataObj = asObj(res.data) ?? res;
  const userObj = asObj(dataObj.user) ?? asObj(res.user);
  const profileObj = asObj(dataObj.profile) ?? asObj(res.profile);
  const resolvedId = (profileObj?.id ??
    userObj?.id ??
    dataObj.user_id ??
    res.user_id ??
    userId) as string | number | undefined;
  const updatedAt = (profileObj?.avatar_updated_at ??
    userObj?.avatar_updated_at ??
    dataObj.avatar_updated_at ??
    res.avatar_updated_at ??
    dataObj.updated_at ??
    res.updated_at ??
    Date.now()) as string | number;

  let avatarUrl = profile?.foto || '';
  if (!avatarUrl && resolvedId !== undefined && resolvedId !== null && String(resolvedId).trim() !== '') {
    avatarUrl = buildAvatarUrl(resolvedId, updatedAt);
  }
  return {
    avatarUrl,
    profile: profile ? {...profile, foto: avatarUrl || profile.foto} : avatarUrl ? {foto: avatarUrl} : null,
  };
}

export async function deleteProfileAvatar(
  token: string
): Promise<Partial<ProfileSettings> | null> {
  const res = await requestJson<Record<string, unknown>>('/avatar.php', {
    method: 'DELETE',
    token,
    timeoutMs: AUTH_TIMEOUT_MS,
    cache: 'no-store',
  });
  return normalizeRemoteProfile(res);
}

export async function fetchPublicProfile(
  token: string,
  input: string
): Promise<PublicUserProfile> {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new ApiError(400, 'Masukkan @username atau email pengguna.');
  }
  const params = new URLSearchParams();
  params.set('handle', trimmed.replace(/^@/, '').toLowerCase());

  const res = await requestJson<Record<string, unknown>>(
    `/profile.php?${params.toString()}`,
    {
      method: 'GET',
      token: token || undefined,
      timeoutMs: AUTH_TIMEOUT_MS,
      cache: 'no-store',
    }
  );

  const dataObj =
    res.data && typeof res.data === 'object' && !Array.isArray(res.data)
      ? (res.data as Record<string, unknown>)
      : res;
  const raw =
    dataObj.profile && typeof dataObj.profile === 'object' && !Array.isArray(dataObj.profile)
      ? (dataObj.profile as Record<string, unknown>)
      : dataObj.user && typeof dataObj.user === 'object' && !Array.isArray(dataObj.user)
      ? (dataObj.user as Record<string, unknown>)
      : dataObj;

  const isPrivate = toBool(raw.is_private ?? raw.privat ?? dataObj.is_private, false);
  const displayNameRaw = raw.display_name ?? raw.nama ?? raw.name;
  const displayName =
    typeof displayNameRaw === 'string' && displayNameRaw.trim()
      ? displayNameRaw.trim()
      : isPrivate
      ? 'Profil privat'
      : trimmed.replace(/^@/, '');

  const rawId = raw.id ?? raw.user_id ?? dataObj.id;
  const hasAvatarFlag =
    raw.has_avatar !== undefined ? toBool(raw.has_avatar, false) : undefined;
  const avatarUpdatedAt =
    typeof raw.avatar_updated_at === 'string' || typeof raw.avatar_updated_at === 'number'
      ? raw.avatar_updated_at
      : typeof raw.updated_at === 'string' || typeof raw.updated_at === 'number'
      ? raw.updated_at
      : undefined;
  let avatarUrl = resolveAvatarUrl(
    raw.avatar_url ?? raw.avatar ?? raw.foto ?? raw.photo_url
  );
  if (
    !avatarUrl &&
    hasAvatarFlag !== false &&
    rawId !== undefined &&
    rawId !== null &&
    String(rawId).trim() !== '' &&
    (hasAvatarFlag === true || raw.avatar_updated_at !== undefined)
  ) {
    avatarUrl = buildAvatarUrl(rawId as string | number, avatarUpdatedAt);
  }

  if (isPrivate) {
    return {
      id: rawId !== undefined && rawId !== null ? (rawId as number | string) : undefined,
      display_name: displayName,
      avatar_url: avatarUrl || undefined,
      is_private: true,
    };
  }

  const usernameRaw = raw.username ?? raw.user ?? raw.handle;
  const emailRaw = raw.email;
  const bioRaw = raw.bio ?? raw.about;
  const joinedRaw = raw.created_at ?? raw.joined_at;

  return {
    id: rawId !== undefined && rawId !== null ? (rawId as number | string) : undefined,
    display_name: displayName,
    username:
      typeof usernameRaw === 'string' && usernameRaw.trim()
        ? usernameRaw.trim().replace(/^@/, '')
        : undefined,
    email: typeof emailRaw === 'string' && emailRaw.trim() ? emailRaw.trim() : undefined,
    avatar_url: avatarUrl || undefined,
    is_private: false,
    bio: typeof bioRaw === 'string' && bioRaw.trim() ? bioRaw.trim() : undefined,
    joined_at: typeof joinedRaw === 'string' && joinedRaw.trim() ? joinedRaw.trim() : undefined,
  };
}

function normalizeSearchProfileEntry(raw: Record<string, unknown>): PublicUserProfile | null {
  const isPrivate = toBool(raw.is_private ?? raw.privat, false);
  const rawId = raw.id ?? raw.user_id;
  const id =
    rawId !== undefined && rawId !== null && String(rawId).trim() !== ''
      ? (rawId as number | string)
      : undefined;

  const usernameRaw = raw.username ?? raw.user ?? raw.handle;
  const username =
    typeof usernameRaw === 'string' && usernameRaw.trim()
      ? usernameRaw.trim().replace(/^@/, '').toLowerCase()
      : undefined;

  const emailRaw = raw.email;
  const email =
    typeof emailRaw === 'string' && emailRaw.trim()
      ? emailRaw.trim().toLowerCase()
      : undefined;

  const displayNameRaw = raw.display_name ?? raw.nama ?? raw.name;
  const displayName =
    typeof displayNameRaw === 'string' && displayNameRaw.trim()
      ? displayNameRaw.trim()
      : isPrivate
      ? 'Pengguna Privat'
      : username || email || 'Akun ZAMAIL';

  const hasAvatarFlag =
    raw.has_avatar !== undefined ? toBool(raw.has_avatar, false) : undefined;
  const avatarUpdatedAt =
    typeof raw.avatar_updated_at === 'string' || typeof raw.avatar_updated_at === 'number'
      ? raw.avatar_updated_at
      : typeof raw.updated_at === 'string' || typeof raw.updated_at === 'number'
      ? raw.updated_at
      : undefined;
  let avatarUrl = resolveAvatarUrl(
    raw.avatar_url ?? raw.avatar ?? raw.foto ?? raw.photo_url
  );
  if (
    !avatarUrl &&
    hasAvatarFlag !== false &&
    id !== undefined &&
    (hasAvatarFlag === true || raw.avatar_updated_at !== undefined)
  ) {
    avatarUrl = buildAvatarUrl(id, avatarUpdatedAt);
  }

  return {
    id,
    display_name: displayName,
    username,
    email,
    avatar_url: avatarUrl || undefined,
    is_private: isPrivate,
  };
}

export async function searchProfiles(
  token: string,
  query: string,
  limit = 8,
  signal?: AbortSignal
): Promise<PublicUserProfile[]> {
  const trimmed = query.trim();
  if (!trimmed || !token) return [];

  const params = new URLSearchParams();
  params.set('q', trimmed);
  params.set('limit', String(limit));

  const res = await requestJson<Record<string, unknown>>(
    `/profile.php?${params.toString()}`,
    {
      method: 'GET',
      token,
      timeoutMs: 8000,
      cache: 'no-store',
      signal,
    }
  );

  const dataObj = asObj(res.data);
  const candidates = [
    res.profiles,
    res.results,
    res.users,
    res.items,
    res.data,
    dataObj?.profiles,
    dataObj?.results,
    dataObj?.users,
    dataObj?.items,
  ];
  const rawList = candidates.find((c): c is unknown[] => Array.isArray(c));

  let records: Record<string, unknown>[] = [];
  if (rawList) {
    records = rawList.filter((item): item is Record<string, unknown> => asObj(item) !== null);
  } else {
    const single = asObj(dataObj?.profile) ?? asObj(res.profile) ?? asObj(dataObj?.user) ?? asObj(res.user);
    if (single) records = [single];
  }

  return records
    .map(normalizeSearchProfileEntry)
    .filter((entry): entry is PublicUserProfile => entry !== null)
    .slice(0, limit);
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
