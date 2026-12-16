import { client } from './client';
import type { DashboardResponse } from '../types/api.types';

/** GET /api/dashboard — logged-in user, stats and recent activity (Bearer required). */
export async function fetchDashboard(signal?: AbortSignal): Promise<DashboardResponse> {
  const response = await client.get<DashboardResponse>('/api/dashboard', { signal });
  return response.data;
}
