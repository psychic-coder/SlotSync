import axios from 'axios';
import type { ApiErrorShape } from '../types';

export const AUTH_TOKEN_KEY = 'slotsync.token';

export class ApiError extends Error implements ApiErrorShape {
  code: string;
  details: unknown;

  constructor(error: ApiErrorShape) {
    super(error.message);
    this.name = 'ApiError';
    this.code = error.code;
    this.details = error.details;
  }
}

const normalizeError = (error: unknown): ApiError => {
  if (error instanceof ApiError) return error;

  if (!axios.isAxiosError(error)) {
    return new ApiError({
      code: 'REQUEST_FAILED',
      message: error instanceof Error ? error.message : 'The request failed',
      details: null,
    });
  }

  const responseData = error.response?.data as
    { error?: Partial<ApiErrorShape> } | undefined;
  const responseError = responseData?.error;

  return new ApiError({
    code: responseError?.code ?? (error.code || 'REQUEST_FAILED'),
    message: responseError?.message ?? error.message,
    details: responseError?.details ?? null,
  });
};

export const toApiError = normalizeError;

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api',
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(AUTH_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const status = axios.isAxiosError(error)
      ? error.response?.status
      : undefined;
    if (status === 401) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      window.dispatchEvent(new Event('slotsync:auth-expired'));

      if (!['/login', '/register'].includes(window.location.pathname)) {
        window.location.assign('/login');
      }
    }

    return Promise.reject(normalizeError(error));
  },
);
