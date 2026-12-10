import { apiClient } from './client';
import type { Booking, BookingInput, BookingStatus } from '../types';

interface ApiResponse<T> {
  success: true;
  data: T;
}

export interface CancellationResult {
  cancelled: Booking;
  promoted: Booking | null;
}

export const getMyBookings = async (
  status?: BookingStatus,
): Promise<Booking[]> => {
  const response = await apiClient.get<ApiResponse<Booking[]>>('/bookings/me', {
    params: status ? { status } : undefined,
  });
  return response.data.data;
};

export const createBooking = async (input: BookingInput): Promise<Booking> => {
  const response = await apiClient.post<ApiResponse<Booking>>(
    '/bookings',
    input,
  );
  return response.data.data;
};

export const cancelBooking = async (
  id: string,
): Promise<CancellationResult> => {
  const response = await apiClient.delete<ApiResponse<CancellationResult>>(
    `/bookings/${id}`,
  );
  return response.data.data;
};
