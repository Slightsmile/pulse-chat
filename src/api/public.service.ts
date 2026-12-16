import { client } from './client';
import type { HomeResponse } from '../types/api.types';

/** GET /api/public/home — public landing content (no auth required). */
export async function fetchHomeContent(signal?: AbortSignal): Promise<HomeResponse> {
  const response = await client.get<HomeResponse>('/api/public/home', { signal });
  return response.data;
}
