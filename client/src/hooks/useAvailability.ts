import { useCallback, useEffect, useRef, useState } from 'react';
import { getAvailability } from '../api/resources';
import { toApiError, type ApiError } from '../api/client';
import type { Availability } from '../types';

export const useAvailability = (resourceId: string, date: string) => {
  const [data, setData] = useState<Availability | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const requestSequence = useRef(0);

  const refetch = useCallback(async () => {
    if (!resourceId || !date) {
      requestSequence.current += 1;
      setData(null);
      setError(null);
      setLoading(false);
      return null;
    }

    const requestId = ++requestSequence.current;
    setLoading(true);
    setError(null);
    try {
      const availability = await getAvailability(resourceId, date);
      if (requestSequence.current === requestId) setData(availability);
      return availability;
    } catch (requestError) {
      if (requestSequence.current === requestId) {
        setError(toApiError(requestError));
      }
      throw requestError;
    } finally {
      if (requestSequence.current === requestId) setLoading(false);
    }
  }, [date, resourceId]);

  useEffect(() => {
    void refetch().catch(() => undefined);
    return () => {
      requestSequence.current += 1;
    };
  }, [refetch]);

  return { data, loading, error, refetch };
};
