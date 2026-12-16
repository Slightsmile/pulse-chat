import { client } from './client';
import type { ChatMessage, ChatRequest, ChatResponse } from '../types/api.types';

/** GET /api/messages — chat history for the logged-in user (Bearer required). */
export async function fetchMessages(signal?: AbortSignal): Promise<ChatMessage[]> {
  const response = await client.get<ChatMessage[]>('/api/messages', { signal });
  return response.data;
}

/** POST /api/chat — sends one message; ~20% simulated 500s and a one-time 401 on the 5th call. */
export async function sendMessage(
  payload: ChatRequest,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  const response = await client.post<ChatResponse>('/api/chat', payload, { signal });
  return response.data;
}
