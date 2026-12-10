import { apiClient } from './client';
import type { Availability, Resource, ResourceInput } from '../types';

interface ApiResponse<T> {
  success: true;
  data: T;
}

export const getResources = async (): Promise<Resource[]> => {
  const response = await apiClient.get<ApiResponse<Resource[]>>('/resources');
  return response.data.data;
};

export const getResource = async (id: string): Promise<Resource> => {
  const response = await apiClient.get<ApiResponse<Resource>>(
    `/resources/${id}`,
  );
  return response.data.data;
};

export const getAvailability = async (
  id: string,
  date: string,
): Promise<Availability> => {
  const response = await apiClient.get<ApiResponse<Availability>>(
    `/resources/${id}/availability`,
    { params: { date } },
  );
  return response.data.data;
};

export const createResource = async (
  input: ResourceInput,
): Promise<Resource> => {
  const response = await apiClient.post<ApiResponse<Resource>>(
    '/resources',
    input,
  );
  return response.data.data;
};

export const updateResource = async (
  id: string,
  input: Partial<ResourceInput> & { isActive?: boolean },
): Promise<Resource> => {
  const response = await apiClient.patch<ApiResponse<Resource>>(
    `/resources/${id}`,
    input,
  );
  return response.data.data;
};

export const deactivateResource = async (id: string): Promise<Resource> => {
  const response = await apiClient.delete<ApiResponse<Resource>>(
    `/resources/${id}`,
  );
  return response.data.data;
};
