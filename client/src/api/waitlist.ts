import { apiClient } from './client';
import type { BookingInput, WaitlistEntry } from '../types';

interface ApiResponse<T> {
  success: true;
  data: T;
}

export const getMyWaitlist = async (): Promise<WaitlistEntry[]> => {
  const response =
    await apiClient.get<ApiResponse<WaitlistEntry[]>>('/waitlist/me');
  return response.data.data;
};

export const joinWaitlist = async (
  input: BookingInput,
): Promise<WaitlistEntry> => {
  const response = await apiClient.post<ApiResponse<WaitlistEntry>>(
    '/waitlist',
    input,
  );
  return response.data.data;
};

export const leaveWaitlist = async (id: string): Promise<WaitlistEntry> => {
  const response = await apiClient.delete<ApiResponse<WaitlistEntry>>(
    `/waitlist/${id}`,
  );
  return response.data.data;
};
