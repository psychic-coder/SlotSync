import { useCallback, useEffect, useState } from 'react';
import {
  cancelBooking as cancelBookingRequest,
  createBooking as createBookingRequest,
  getMyBookings,
} from '../api/bookings';
import { toApiError, type ApiError } from '../api/client';
import type { Booking, BookingInput, BookingStatus } from '../types';
import type { CancellationResult } from '../api/bookings';

export const useBookings = (status?: BookingStatus) => {
  const [data, setData] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const bookings = await getMyBookings(status);
      setData(bookings);
      return bookings;
    } catch (requestError) {
      setError(toApiError(requestError));
      throw requestError;
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    void refetch().catch(() => undefined);
  }, [refetch]);

  const create = useCallback(
    async (input: BookingInput) => {
      try {
        const booking = await createBookingRequest(input);
        await refetch().catch(() => undefined);
        return booking;
      } catch (requestError) {
        setError(toApiError(requestError));
        throw requestError;
      }
    },
    [refetch],
  );

  const cancel = useCallback(
    async (id: string): Promise<CancellationResult> => {
      try {
        const result = await cancelBookingRequest(id);
        await refetch().catch(() => undefined);
        return result;
      } catch (requestError) {
        setError(toApiError(requestError));
        throw requestError;
      }
    },
    [refetch],
  );

  return { data, loading, error, refetch, create, cancel };
};
