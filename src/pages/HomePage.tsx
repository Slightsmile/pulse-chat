import { Link } from 'react-router-dom';
import { fetchHomeContent } from '../api/public.service';
import EmptyState from '../components/common/EmptyState';
import ErrorBanner from '../components/common/ErrorBanner';
import LoadingSkeleton from '../components/common/LoadingSkeleton';
import { useAuth } from '../context/useAuth';
import { useAsyncData } from '../hooks/useAsyncData';
import { formatCalendarDate } from '../utils/format';
import styles from './HomePage.module.css';

function FeatureIcon({ icon }: { icon: string }) {
  switch (icon) {
    case 'bolt':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />
        </svg>
      );
    case 'clock':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      );
    case 'lock':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
      );
    case 'devices':
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="13" height="10" rx="1.5" />
          <rect x="17" y="9" width="4" height="9" rx="1" />
          <path d="M8 19h4" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v8M8 12h8" />
        </svg>
      );
  }
}

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  const { status, data, error, retry } = useAsyncData(fetchHomeContent);

  return (
    <div className={styles.page}>
      <div className="container">
        {status === 'loading' ? (
          <LoadingSkeleton label="Loading home page content…" blocks={4} />
        ) : null}

        {status === 'error' ? (
          <ErrorBanner
            title="We couldn't load the home page"
            message={error ?? 'Please try again.'}
            onRetry={retry}
          />
        ) : null}

        {status === 'success' && data ? (
          <div className={styles.content}>
            <header className={styles.hero}>
              <p className={styles.eyebrow}>Pulse Chat</p>
              <h1 className={styles.title}>{data.title}</h1>
              <p className={styles.tagline}>{data.tagline}</p>
              <div className={styles.ctaRow}>
                {isAuthenticated ? (
                  <>
                    <Link to="/dashboard" className={styles.primaryCta}>
                      Go to Dashboard
                    </Link>
                    <Link to="/chat" className={styles.secondaryCta}>
                      Open chat
                    </Link>
                  </>
                ) : (
                  <Link to="/login" className={styles.primaryCta}>
                    Log in
                  </Link>
                )}
              </div>
            </header>

            <section className={styles.section} aria-labelledby="features-heading">
              <h2 id="features-heading" className={styles.sectionTitle}>
                What you get
              </h2>
              {data.features.length > 0 ? (
                <ul className={styles.featureGrid}>
                  {data.features.map((feature) => (
                    <li key={feature.id} className={styles.featureCard}>
                      <span className={styles.icon}>
                        <FeatureIcon icon={feature.icon} />
                      </span>
                      <h3 className={styles.featureTitle}>{feature.title}</h3>
                      <p className={styles.featureText}>{feature.description}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No features to show yet" description="Check back soon." />
              )}
            </section>

            <section className={styles.section} aria-labelledby="stats-heading">
              <h2 id="stats-heading" className={styles.sectionTitle}>
                Pulse in numbers
              </h2>
              {data.stats.length > 0 ? (
                <ul className={styles.statsGrid}>
                  {data.stats.map((stat) => (
                    <li key={stat.label} className={styles.statCard}>
                      <span className={styles.statValue}>{stat.value}</span>
                      <span className={styles.statLabel}>{stat.label}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No stats available yet" />
              )}
            </section>

            <section className={styles.section} aria-labelledby="announcements-heading">
              <h2 id="announcements-heading" className={styles.sectionTitle}>
                Announcements
              </h2>
              {data.announcements.length > 0 ? (
                <ul className={styles.announcementList}>
                  {data.announcements.map((announcement) => (
                    <li key={announcement.id} className={styles.announcementItem}>
                      <span className={styles.announcementTitle}>{announcement.title}</span>
                      <time className={styles.announcementDate} dateTime={announcement.date}>
                        {formatCalendarDate(announcement.date)}
                      </time>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No announcements right now" />
              )}
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
