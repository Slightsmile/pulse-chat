import { useCallback, useEffect, useRef, useState } from 'react';
import { useChat } from '../../hooks/useChat';
import { takePendingDraft } from '../../utils/draftStorage';
import ErrorBanner from '../common/ErrorBanner';
import ChatInput from './ChatInput';
import MessageBubble from './MessageBubble';
import TypingIndicator from './TypingIndicator';
import styles from './ChatWidget.module.css';

export default function ChatWidget() {
  const { messages, historyStatus, historyError, retryHistory, isSending, send, retryMessage } =
    useChat();
  const [streamReplies, setStreamReplies] = useState(false);
  const [initialDraft] = useState(() => takePendingDraft());
  const logRef = useRef<HTMLDivElement>(null);

  const lastMessage = messages[messages.length - 1];
  const botIsStreaming = isSending && lastMessage?.role === 'bot';
  const showTypingIndicator = isSending && !botIsStreaming;

  // Auto-scroll to the latest message / typing indicator. Instant (not smooth) so rapid
  // streaming token updates cannot outrun the animation.
  useEffect(() => {
    const log = logRef.current;
    if (!log) {
      return;
    }
    log.scrollTop = log.scrollHeight;
  }, [messages, isSending]);

  // Re-pin to the bottom when the log box itself resizes (viewport / orientation change),
  // because reflow makes the messages taller without changing `messages`.
  useEffect(() => {
    const log = logRef.current;
    if (!log || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver(() => {
      log.scrollTop = log.scrollHeight;
    });
    observer.observe(log);
    return () => observer.disconnect();
  }, []);

  const handleSend = useCallback(
    (text: string): boolean => send(text, { stream: streamReplies }),
    [send, streamReplies],
  );

  const handleRetry = useCallback(
    (messageId: string): void => retryMessage(messageId, { stream: streamReplies }),
    [retryMessage, streamReplies],
  );

  return (
    <section className={styles.widget} aria-labelledby="chat-widget-heading">
      <header className={styles.header}>
        <div className={styles.identity}>
          <span className={styles.avatar} aria-hidden="true">
            A
          </span>
          <div>
            <h2 id="chat-widget-heading" className={styles.title}>
              Aria
            </h2>
            <p className={styles.status}>AI assistant</p>
          </div>
        </div>
        <label className={styles.streamToggle}>
          <input
            type="checkbox"
            checked={streamReplies}
            onChange={(event) => setStreamReplies(event.target.checked)}
          />
          <span>Stream replies</span>
        </label>
      </header>

      <div
        ref={logRef}
        className={styles.log}
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        aria-label="Chat messages"
        aria-busy={isSending}
      >
        {historyStatus === 'loading' ? (
          <p className={styles.placeholder} role="status">
            Loading your conversation…
          </p>
        ) : null}

        {historyStatus === 'error' ? (
          <ErrorBanner
            title="We couldn't load your chat history"
            message={historyError ?? 'Please try again.'}
            onRetry={retryHistory}
          />
        ) : null}

        {historyStatus === 'success' && messages.length === 0 && !isSending ? (
          <p className={styles.placeholder}>
            No messages yet. Say hello to start the conversation.
          </p>
        ) : null}

        {historyStatus === 'success' && messages.length > 0 ? (
          <ul className={styles.list}>
            {messages.map((message) => (
              <li key={message.id}>
                <MessageBubble
                  message={message}
                  onRetry={handleRetry}
                  isRetryDisabled={isSending}
                />
              </li>
            ))}
          </ul>
        ) : null}

        {showTypingIndicator ? <TypingIndicator /> : null}
      </div>

      <ChatInput
        onSend={handleSend}
        disabled={historyStatus !== 'success' || isSending}
        initialValue={initialDraft}
      />
    </section>
  );
}
