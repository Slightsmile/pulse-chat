import styles from './ErrorBanner.module.css';

interface ErrorBannerProps {
  title?: string;
  message: string;
  onRetry: () => void;
  retryLabel?: string;
  /** Disables the retry button while a retry is already in flight. */
  isRetrying?: boolean;
}

export default function ErrorBanner({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Retry',
  isRetrying = false,
}: ErrorBannerProps) {
  return (
    <div className={styles.banner} role="alert">
      <div className={styles.content}>
        <p className={styles.title}>{title}</p>
        <p className={styles.message}>{message}</p>
      </div>
      <button type="button" className={styles.retryButton} onClick={onRetry} disabled={isRetrying}>
        {isRetrying ? 'Retrying…' : retryLabel}
      </button>
    </div>
  );
}
