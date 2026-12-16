import type { ChatEntry } from '../../types/chat.types';
import { cx } from '../../utils/cx';
import { formatTime } from '../../utils/format';
import styles from './MessageBubble.module.css';

interface MessageBubbleProps {
  message: ChatEntry;
  onRetry: (messageId: string) => void;
  /** Disables Retry while another reply is already in flight. */
  isRetryDisabled?: boolean;
}

export default function MessageBubble({
  message,
  onRetry,
  isRetryDisabled = false,
}: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const isFailed = message.delivery === 'failed';

  return (
    <div className={cx(styles.row, isUser && styles.userRow)}>
      <article
        className={cx(
          styles.bubble,
          isUser ? styles.userBubble : styles.botBubble,
          isFailed && styles.failedBubble,
        )}
        aria-label={isUser ? 'Your message' : 'Aria reply'}
      >
        <p className={styles.content}>{message.content}</p>
        <div className={styles.meta}>
          <time dateTime={message.timestamp}>{formatTime(message.timestamp)}</time>
          {message.delivery === 'sending' ? (
            <span className={styles.delivery}>· Sending…</span>
          ) : null}
        </div>
        {isFailed ? (
          <div className={styles.failure} role="alert">
            <p className={styles.failureText}>{message.error ?? 'Message failed to send.'}</p>
            <button
              type="button"
              className={styles.retryButton}
              onClick={() => onRetry(message.id)}
              disabled={isRetryDisabled}
            >
              Retry
            </button>
          </div>
        ) : null}
      </article>
    </div>
  );
}
