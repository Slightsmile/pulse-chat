import styles from './TypingIndicator.module.css';

export default function TypingIndicator() {
  return (
    <div className={styles.row} role="status" aria-live="polite">
      <div className={styles.bubble} aria-hidden="true">
        <span className={styles.dot} />
        <span className={styles.dot} />
        <span className={styles.dot} />
      </div>
      <span className="visually-hidden">Aria is typing…</span>
    </div>
  );
}
