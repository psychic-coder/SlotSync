import { useCallback, useEffect, useState } from 'react';
import {
  getMyWaitlist,
  joinWaitlist as joinWaitlistRequest,
  leaveWaitlist as leaveWaitlistRequest,
} from '../api/waitlist';
import { toApiError, type ApiError } from '../api/client';
import type { BookingInput, WaitlistEntry } from '../types';

export const useWaitlist = () => {
  const [data, setData] = useState<WaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const entries = await getMyWaitlist();
      setData(entries);
      return entries;
    } catch (requestError) {
      setError(toApiError(requestError));
      throw requestError;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch().catch(() => undefined);
  }, [refetch]);

  const join = useCallback(
    async (input: BookingInput) => {
      try {
        const entry = await joinWaitlistRequest(input);
        await refetch().catch(() => undefined);
        return entry;
      } catch (requestError) {
        setError(toApiError(requestError));
        throw requestError;
      }
    },
    [refetch],
  );

  const leave = useCallback(
    async (id: string) => {
      try {
        const entry = await leaveWaitlistRequest(id);
        await refetch().catch(() => undefined);
        return entry;
      } catch (requestError) {
        setError(toApiError(requestError));
        throw requestError;
      }
    },
    [refetch],
  );

  return { data, loading, error, refetch, join, leave };
};
