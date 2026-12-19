const RAW_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return RAW_BASE ? `${RAW_BASE}${normalized}` : normalized;
}

export interface FreeQuotaInfo {
  used: number;
  limit: number;
  remaining: number;
  resetDate: string;
}

export function userHeaders(uid?: string, includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {};
  if (includeJson) headers['Content-Type'] = 'application/json';
  if (uid && /^[a-zA-Z0-9_-]{4,128}$/.test(uid)) {
    headers['X-Nyaya-User'] = uid;
  }
  return headers;
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('https://') || url.startsWith('http://');
}
