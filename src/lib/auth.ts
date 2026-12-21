import { apiRequest } from './api';

const TOKEN_KEY = 'freshmarket_token';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: 'customer' | 'staff' | 'admin';
  membership_level_id: number | null;
}

export interface AuthPayload {
  user: AuthUser;
  permissions: string[];
  token?: string;
}

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(TOKEN_KEY);
}

export function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchMe(): Promise<AuthPayload | null> {
  const token = getToken();
  if (!token) return null;
  try {
    const res = await apiRequest<AuthPayload>('/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.data || null;
  } catch {
    clearToken();
    return null;
  }
}

export async function logoutSession(): Promise<void> {
  const token = getToken();
  try {
    if (token) {
      await apiRequest('/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  } finally {
    clearToken();
  }
}
