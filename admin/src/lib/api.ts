import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import {
  clearAuthSession,
  getAccessToken,
  getRefreshToken,
  getStoredUser,
  setAuthSession,
} from './auth';

const baseURL = import.meta.env.VITE_API_URL || '/api/v1';

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  try {
    const res = await axios.post(`${baseURL}/auth/refresh`, { refreshToken });
    const data = res.data?.data ?? res.data;
    const newAccess = data?.accessToken as string | undefined;
    const newRefresh = (data?.refreshToken as string | undefined) ?? refreshToken;
    const user = getStoredUser();

    if (newAccess && user) {
      setAuthSession(newAccess, newRefresh, user);
      return newAccess;
    }
    return null;
  } catch {
    return null;
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as
      | (InternalAxiosRequestConfig & { _retry?: boolean })
      | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      originalRequest._retry = true;
      refreshPromise ??= refreshAccessToken().finally(() => {
        refreshPromise = null;
      });
      const newToken = await refreshPromise;
      if (newToken) {
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        return api(originalRequest);
      }
      clearAuthSession();
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export function getApiErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const status = err.response?.status;
    if (status && status >= 500) {
      return 'Something went wrong on the server. Please try again.';
    }
    if (status === 404) {
      return 'The requested resource was not found.';
    }

    const data = err.response?.data as
      | {
          error?: {
            message?: string;
            details?: Array<{ path?: string; message?: string }>;
          };
          message?: string;
        }
      | undefined;

    const details = data?.error?.details;
    if (Array.isArray(details) && details.length > 0) {
      return details
        .map((d) => (d.path ? `${d.path}: ${d.message}` : d.message))
        .filter(Boolean)
        .join(', ');
    }

    const msg = data?.error?.message || data?.message;
    if (msg === 'Request validation failed') {
      return 'Please check all required fields and enter valid values.';
    }

    return msg || 'Request failed. Please try again.';
  }
  if (err instanceof Error) return err.message;
  return 'An unexpected error occurred';
}
