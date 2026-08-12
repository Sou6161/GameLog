// Central HTTP client for the GameLog Node/Postgres backend.
import AsyncStorage from '@react-native-async-storage/async-storage';

// Resolved at build time from the mode-specific env file:
//   dev  (npm run dev)      -> .env.development  (local/LAN backend)
//   prod (build / export)   -> .env.production   (deployed backend)
// The fallback is the DEPLOYED URL — a shipped build should never accidentally
// point at a developer's localhost.
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || 'https://gamelog-api-vhfs.onrender.com';

const TOKEN_KEY = '@gamelog_auth_token';

let cachedToken: string | null = null;

export async function getToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  try {
    cachedToken = await AsyncStorage.getItem(TOKEN_KEY);
  } catch {
    cachedToken = null;
  }
  return cachedToken;
}

export async function setToken(token: string | null): Promise<void> {
  cachedToken = token;
  try {
    if (token) {
      await AsyncStorage.setItem(TOKEN_KEY, token);
    } else {
      await AsyncStorage.removeItem(TOKEN_KEY);
    }
  } catch (err) {
    console.error('Failed to persist auth token:', err);
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean; // attach Bearer token if available
}

// Generous enough to survive a Render free-tier cold start (~20–40s), but not
// infinite — a hung request now fails with a clear message instead of freezing.
const REQUEST_TIMEOUT_MS = 45000;

export async function apiRequest<T = any>(
  path: string,
  { method = 'GET', body, auth = false }: RequestOptions = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (auth) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (err: any) {
    // Turn low-level failures into readable, actionable messages.
    if (err?.name === 'AbortError') {
      throw new ApiError('The server took too long to respond — it may be waking up. Please try again in a moment.', 0);
    }
    throw new ApiError('Cannot reach the server. Check your internet connection and try again.', 0);
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  const data = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const message = (data && (data.error || data.message)) || `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }

  return data as T;
}
