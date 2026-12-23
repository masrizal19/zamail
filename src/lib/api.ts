const DEFAULT_API_BASE_URL = 'https://zamail.web.id/api';

function ensureHttpsUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_API_BASE_URL;
  if (trimmed.startsWith('http://')) {
    const isLocalhost = /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(trimmed);
    return isLocalhost ? trimmed : trimmed.replace(/^http:\/\//i, 'https://');
  }
  return trimmed;
}

export const API_BASE_URL = ensureHttpsUrl(
  import.meta.env.VITE_API_BASE_URL ?? DEFAULT_API_BASE_URL
);

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}
