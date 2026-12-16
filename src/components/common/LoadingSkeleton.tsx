import styles from './LoadingSkeleton.module.css';

interface LoadingSkeletonProps {
  /** Announced to assistive technology while content loads. */
  label?: string;
  /** Number of placeholder cards in the grid. */
  blocks?: number;
}

export default function LoadingSkeleton({ label = 'Loading…', blocks = 3 }: LoadingSkeletonProps) {
  return (
    <div className={styles.wrapper} role="status" aria-live="polite" aria-busy="true">
      <span className="visually-hidden">{label}</span>
      <div className={styles.hero} aria-hidden="true" />
      <div className={styles.grid} aria-hidden="true">
        {Array.from({ length: blocks }, (_, index) => (
          <div key={index} className={styles.card} />
        ))}
      </div>
    </div>
  );
}
