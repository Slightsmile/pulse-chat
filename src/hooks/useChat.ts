import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/apiError';
import { fetchMessages, sendMessage, streamMessage } from '../api/chat.service';
import type { ChatEntry, HistoryStatus } from '../types/chat.types';
import { savePendingDraft } from '../utils/draftStorage';
import { createId } from '../utils/id';

export interface SendOptions {
  /** Use POST /api/chat/stream (with fallback to POST /api/chat) when true. */
  stream: boolean;
}

export interface UseChatResult {
  messages: ChatEntry[];
  historyStatus: HistoryStatus;
  historyError: string | null;
  retryHistory: () => void;
  isSending: boolean;
  send: (text: string, options: SendOptions) => boolean;
  retryMessage: (messageId: string, options: SendOptions) => void;
}

function toMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}

/**
 * Owns the chat thread: hydrates history from GET /api/messages, appends optimistic user
 * messages, streams or awaits the bot reply, and supports per-message retry on failure.
 */
export function useChat(): UseChatResult {
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [historyStatus, setHistoryStatus] = useState<HistoryStatus>('loading');
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const isSendingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setHistoryStatus('loading');
    setHistoryError(null);

    fetchMessages(controller.signal).then(
      (history) => {
        if (!active) {
          return;
        }
        setMessages(history.map((message) => ({ ...message, delivery: 'sent' as const })));
        setHistoryStatus('success');
      },
      (error: unknown) => {
        if (!active || controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.isCanceled) {
          return;
        }
        setHistoryStatus('error');
        setHistoryError(toMessage(error));
      },
    );

    return () => {
      active = false;
      controller.abort();
    };
  }, [historyAttempt]);

  // Abort an in-flight reply when the widget unmounts (e.g. navigating away or logging out).
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const deliver = useCallback(async (entry: ChatEntry, options: SendOptions): Promise<void> => {
    if (isSendingRef.current) {
      return;
    }
    isSendingRef.current = true;
    setIsSending(true);

    const controller = new AbortController();
    abortRef.current = controller;

    setMessages((current) =>
      current.map((message) =>
        message.id === entry.id
          ? { ...message, delivery: 'sending' as const, error: undefined }
          : message,
      ),
    );

    const botId = `stream-${createId()}`;
    let receivedToken = false;
    let streamedText = '';

    const handleToken = (token: string): void => {
      receivedToken = true;
      streamedText += token;
      setMessages((current) => {
        const exists = current.some((message) => message.id === botId);
        if (!exists) {
          return [
            ...current,
            {
              id: botId,
              role: 'bot',
              content: streamedText,
              timestamp: new Date().toISOString(),
              delivery: 'sent',
            },
          ];
        }
        return current.map((message) =>
          message.id === botId ? { ...message, content: streamedText } : message,
        );
      });
    };

    try {
      if (options.stream) {
        let streamId: string;
        try {
          const result = await streamMessage(
            { message: entry.content },
            { onToken: handleToken },
            controller.signal,
          );
          streamId = result.id;
        } catch (streamError: unknown) {
          const canFallback =
            !receivedToken &&
            !(
              streamError instanceof ApiError &&
              (streamError.isCanceled || streamError.status === 400 || streamError.status === 401)
            );
          if (!canFallback) {
            throw streamError;
          }
          // The stream failed before any token (e.g. simulated 500): fall back to POST /api/chat.
          const fallback = await sendMessage({ message: entry.content }, controller.signal);
          setMessages((current) => [
            ...current.map((message) =>
              message.id === entry.id
                ? { ...message, delivery: 'sent' as const, error: undefined }
                : message,
            ),
            {
              id: botId,
              role: 'bot',
              content: fallback.reply,
              timestamp: new Date().toISOString(),
              delivery: 'sent',
            },
          ]);
          return;
        }

        setMessages((current) =>
          current.map((message) => {
            if (message.id === entry.id) {
              return { ...message, delivery: 'sent' as const, error: undefined };
            }
            if (message.id === botId) {
              return { ...message, id: streamId, content: streamedText };
            }
            return message;
          }),
        );
        return;
      }

      const response = await sendMessage({ message: entry.content }, controller.signal);
      setMessages((current) => [
        ...current.map((message) =>
          message.id === entry.id
            ? { ...message, delivery: 'sent' as const, error: undefined }
            : message,
        ),
        {
          id: botId,
          role: 'bot',
          content: response.reply,
          timestamp: new Date().toISOString(),
          delivery: 'sent',
        },
      ]);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.isCanceled) {
        setMessages((current) =>
          current.map((message) =>
            message.id === entry.id
              ? {
                  ...message,
                  delivery: 'failed' as const,
                  error: 'The reply was interrupted. Please retry.',
                }
              : message,
          ),
        );
        return;
      }

      // The 5th-request 401 is never persisted server-side, so keep the text for after re-login.
      if (error instanceof ApiError && error.status === 401) {
        savePendingDraft(entry.content);
      }

      const errorMessage = toMessage(error);
      setMessages((current) =>
        current
          .filter((message) => message.id !== botId)
          .map((message) =>
            message.id === entry.id
              ? { ...message, delivery: 'failed' as const, error: errorMessage }
              : message,
          ),
      );
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      isSendingRef.current = false;
      setIsSending(false);
    }
  }, []);

  const send = useCallback(
    (rawText: string, options: SendOptions): boolean => {
      const text = rawText.trim();
      if (!text || isSendingRef.current || historyStatus !== 'success') {
        return false;
      }
      const entry: ChatEntry = {
        id: createId(),
        role: 'user',
        content: text,
        timestamp: new Date().toISOString(),
        delivery: 'sending',
      };
      setMessages((current) => [...current, entry]);
      void deliver(entry, options);
      return true;
    },
    [deliver, historyStatus],
  );

  const retryMessage = useCallback(
    (messageId: string, options: SendOptions): void => {
      if (isSendingRef.current) {
        return;
      }
      const entry = messages.find((message) => message.id === messageId);
      if (!entry || entry.role !== 'user' || entry.delivery !== 'failed') {
        return;
      }
      void deliver(entry, options);
    },
    [deliver, messages],
  );

  const retryHistory = useCallback((): void => {
    setHistoryAttempt((current) => current + 1);
  }, []);

  return {
    messages,
    historyStatus,
    historyError,
    retryHistory,
    isSending,
    send,
    retryMessage,
  };
}
