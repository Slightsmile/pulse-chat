import { client } from './client';
import type { LoginRequest, LoginResponse } from '../types/api.types';

/** POST /api/auth/login — exchanges credentials for a bearer token. */
export async function login(credentials: LoginRequest): Promise<LoginResponse> {
  const response = await client.post<LoginResponse>('/api/auth/login', credentials);
  return response.data;
}
