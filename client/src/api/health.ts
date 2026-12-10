import { apiClient } from './client';

export interface HealthResponse {
  success: true;
  data: {
    status: 'ok';
    db: 'connected' | 'disconnected';
  };
}

export const getHealth = async (): Promise<HealthResponse> => {
  const response = await apiClient.get<HealthResponse>('/health');
  return response.data;
};
