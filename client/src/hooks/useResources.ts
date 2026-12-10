import { useCallback, useEffect, useState } from 'react';
import {
  createResource as createResourceRequest,
  deactivateResource as deactivateResourceRequest,
  getResources,
  updateResource as updateResourceRequest,
} from '../api/resources';
import { toApiError, type ApiError } from '../api/client';
import type { Resource, ResourceInput } from '../types';

export const useResources = () => {
  const [data, setData] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const refetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const resources = await getResources();
      setData(resources);
      return resources;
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

  const create = useCallback(
    async (input: ResourceInput) => {
      try {
        const resource = await createResourceRequest(input);
        await refetch().catch(() => undefined);
        return resource;
      } catch (requestError) {
        setError(toApiError(requestError));
        throw requestError;
      }
    },
    [refetch],
  );

  const update = useCallback(
    async (
      id: string,
      input: Partial<ResourceInput> & { isActive?: boolean },
    ) => {
      try {
        const resource = await updateResourceRequest(id, input);
        await refetch().catch(() => undefined);
        return resource;
      } catch (requestError) {
        setError(toApiError(requestError));
        throw requestError;
      }
    },
    [refetch],
  );

  const deactivate = useCallback(
    async (id: string) => {
      try {
        const resource = await deactivateResourceRequest(id);
        await refetch().catch(() => undefined);
        return resource;
      } catch (requestError) {
        setError(toApiError(requestError));
        throw requestError;
      }
    },
    [refetch],
  );

  return { data, loading, error, refetch, create, update, deactivate };
};
