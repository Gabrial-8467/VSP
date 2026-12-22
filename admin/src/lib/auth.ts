const ACCESS_TOKEN_KEY = 'cine_admin_access_token';
const REFRESH_TOKEN_KEY = 'cine_admin_refresh_token';
const USER_KEY = 'cine_admin_user';

export const ALLOWED_ADMIN_ROLES = new Set([
  'ADMIN',
  'CONTENT_MANAGER',
  'SUPER_ADMIN',
]);

export interface StoredUser {
  id: string;
  email: string;
  role: string;
}

export function isAllowedAdminRole(role?: string | null): boolean {
  return Boolean(role && ALLOWED_ADMIN_ROLES.has(role.toUpperCase()));
}

export function getAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function getStoredUser(): StoredUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredUser;
  } catch {
    return null;
  }
}

export function setAuthSession(
  accessToken: string,
  refreshToken: string,
  user: StoredUser
): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}
