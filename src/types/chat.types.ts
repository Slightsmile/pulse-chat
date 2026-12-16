import type { ChatMessage } from './api.types';

/** Delivery state of a message in the local thread (server messages are always `sent`). */
export type MessageDelivery = 'sent' | 'sending' | 'failed';

export interface ChatEntry extends ChatMessage {
  delivery: MessageDelivery;
  /** Error text shown under a failed message, with a Retry action. */
  error?: string;
}

export type HistoryStatus = 'loading' | 'success' | 'error';
