import { apiClient } from './client';
import type { AuthResult, AuthUser } from '../types';

interface ApiResponse<T> {
  success: true;
  data: T;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput extends LoginInput {
  name: string;
}

export const login = async (input: LoginInput): Promise<AuthResult> => {
  const response = await apiClient.post<ApiResponse<AuthResult>>(
    '/auth/login',
    input,
  );
  return response.data.data;
};

export const register = async (input: RegisterInput): Promise<AuthResult> => {
  const response = await apiClient.post<ApiResponse<AuthResult>>(
    '/auth/register',
    input,
  );
  return response.data.data;
};

export const getMe = async (): Promise<AuthUser> => {
  const response =
    await apiClient.get<ApiResponse<{ user: AuthUser }>>('/auth/me');
  return response.data.data.user;
};
