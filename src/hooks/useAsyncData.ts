import { useCallback, useEffect, useRef, useState } from 'react';
import { isApiError } from '../api/apiError';

export type AsyncStatus = 'loading' | 'success' | 'error';

export interface UseAsyncDataResult<T> {
  status: AsyncStatus;
  data: T | null;
  /** Human-readable error message when `status === 'error'`. */
  error: string | null;
  /** Re-runs the request (clears the error and shows the loading state again). */
  retry: () => void;
}

function toMessage(error: unknown): string {
  if (isApiError(error)) {
    return error.message;
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return 'Something went wrong. Please try again.';
}

/**
 * Runs an async request on mount and on every `retry()`, aborting it on unmount or re-run.
 * Cancellation (React StrictMode double-mount, navigation away) never surfaces as an error.
 */
export function useAsyncData<T>(
  fetcher: (signal: AbortSignal) => Promise<T>,
): UseAsyncDataResult<T> {
  const [state, setState] = useState<{ status: AsyncStatus; data: T | null; error: string | null }>(
    { status: 'loading', data: null, error: null },
  );
  const [attempt, setAttempt] = useState(0);
  const fetcherRef = useRef(fetcher);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setState({ status: 'loading', data: null, error: null });

    fetcherRef.current(controller.signal).then(
      (data) => {
        if (active) {
          setState({ status: 'success', data, error: null });
        }
      },
      (error: unknown) => {
        if (!active || controller.signal.aborted) {
          return;
        }
        if (isApiError(error) && error.isCanceled) {
          return;
        }
        setState({ status: 'error', data: null, error: toMessage(error) });
      },
    );

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  const retry = useCallback((): void => {
    setAttempt((current) => current + 1);
  }, []);

  return { status: state.status, data: state.data, error: state.error, retry };
}
