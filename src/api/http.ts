import { API_BASE_URL, API_TIMEOUT_MS } from '../config/api';
import { clearSession, loadSession, notifySessionExpired, updateSession } from './session';

/**
 * HTTP client for the SS Europa API — same endpoints, same rules as the student website.
 * Responses come wrapped as { success, message, data }; this returns `data`.
 * A 401 is answered by one silent token refresh; if the server refuses it, the student is signed out.
 */

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Messages for failures before the server answers (filled in by the language provider). */
const messages = {
  network: 'Cannot reach the server. Check your internet connection and try again.',
  timeout: 'The server is taking too long to answer. Check your connection and try again.',
  forbidden: "You don't have access to this.",
  generic: 'Something went wrong ({status}).',
};
export function setApiMessages(m: Partial<typeof messages>) {
  Object.assign(messages, m);
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Send the signed-in student's token (default true). */
  auth?: boolean;
  signal?: AbortSignal;
};

export const absoluteUrl = (path: string) => `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;

async function rawFetch(path: string, init: RequestInit, signal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    return await fetch(absoluteUrl(path), { ...init, signal: controller.signal });
  } catch (e) {
    if (signal?.aborted) throw e;
    const timedOut = e instanceof Error && e.name === 'AbortError';
    throw new ApiError(timedOut ? messages.timeout : messages.network, 0);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function readPayload(res: Response): Promise<unknown> {
  const text = await res.text();
  if (!text) return null;
  if ((res.headers.get('content-type') ?? '').includes('json')) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

function errorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object') {
    const p = payload as { message?: string; title?: string; detail?: string; errors?: Record<string, string[]> | string[] };
    if (p.errors) {
      const first = (Array.isArray(p.errors) ? p.errors : Object.values(p.errors).flat())[0];
      if (typeof first === 'string' && first) return first;
    }
    if (p.message) return p.message;
    if (p.detail) return p.detail;
    if (p.title) return p.title;
  }
  if (typeof payload === 'string' && payload.trim() && payload.length < 300 && !payload.trimStart().startsWith('<')) return payload.trim();
  if (status === 403) return messages.forbidden;
  return messages.generic.replace('{status}', String(status));
}

// One refresh at a time, shared by every request that hit 401 together.
let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const session = await loadSession();
  if (!session?.refreshToken) return false;
  let res: Response;
  try {
    res = await rawFetch('/api/v1/auth/refresh', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    });
  } catch {
    return false; // offline: keep the session, the request fails with a network message
  }
  if (res.ok) {
    // /api/v1/auth/refresh answers with the tokens themselves; accept the { success, data } envelope too.
    const payload = (await readPayload(res)) as { accessToken?: string; refreshToken?: string; data?: { accessToken?: string; refreshToken?: string } } | null;
    const data = payload?.accessToken ? payload : payload?.data;
    if (data?.accessToken && data.refreshToken) {
      await updateSession({ accessToken: data.accessToken, refreshToken: data.refreshToken });
      return true;
    }
  }
  if (res.status >= 400 && res.status < 500 && res.status !== 429) {
    // The server ended this session (signed out, password changed, account removed).
    await clearSession();
    notifySessionExpired();
  }
  return false;
}

export async function request<T>(path: string, options: Options = {}, retried = false): Promise<T> {
  const { method = 'GET', body, auth = true, signal } = options;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const session = auth ? await loadSession() : null;
  if (session?.accessToken) headers.Authorization = `Bearer ${session.accessToken}`;

  const res = await rawFetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }, signal);

  if (res.status === 401 && auth && session && !retried) {
    refreshing ??= refreshTokens().finally(() => {
      refreshing = null;
    });
    if (await refreshing) return request<T>(path, options, true);
  }

  const payload = await readPayload(res);
  if (res.status === 401 && auth && session && retried) {
    // Still refused with a fresh token: the account was signed out on the server.
    await clearSession();
    notifySessionExpired();
  }
  if (!res.ok) throw new ApiError(errorMessage(payload, res.status), res.status);
  if (payload && typeof payload === 'object' && 'success' in payload) return (payload as unknown as { data: T }).data;
  return payload as T;
}

export const get = <T>(path: string, signal?: AbortSignal) => request<T>(path, { signal });
export const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body });
export const put = <T>(path: string, body: unknown) => request<T>(path, { method: 'PUT', body });
export const del = <T>(path: string) => request<T>(path, { method: 'DELETE' });
