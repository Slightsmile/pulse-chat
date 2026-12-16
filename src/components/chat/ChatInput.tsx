import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import styles from './ChatInput.module.css';

interface ChatInputProps {
  /** Returns true when the message was accepted, so the input can clear itself. */
  onSend: (text: string) => boolean;
  disabled: boolean;
  initialValue?: string;
}

export default function ChatInput({ onSend, disabled, initialValue = '' }: ChatInputProps) {
  const [text, setText] = useState(initialValue);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const canSend = !disabled && text.trim().length > 0;

  function submit(): void {
    if (!canSend) {
      return;
    }
    if (onSend(text)) {
      setText('');
      inputRef.current?.focus();
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submit();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <label className="visually-hidden" htmlFor="chat-message">
        Message
      </label>
      <textarea
        id="chat-message"
        ref={inputRef}
        className={styles.input}
        rows={1}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder={disabled ? 'Waiting for Aria…' : 'Type a message…'}
        disabled={disabled}
        enterKeyHint="send"
      />
      <button type="submit" className={styles.sendButton} disabled={!canSend}>
        Send
      </button>
    </form>
  );
}
