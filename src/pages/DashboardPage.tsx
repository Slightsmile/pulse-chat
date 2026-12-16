import { Link } from 'react-router-dom';
import type { ActivityItem } from '../types/api.types';
import { fetchDashboard } from '../api/dashboard.service';
import EmptyState from '../components/common/EmptyState';
import ErrorBanner from '../components/common/ErrorBanner';
import LoadingSkeleton from '../components/common/LoadingSkeleton';
import { useAsyncData } from '../hooks/useAsyncData';
import { formatDateTime } from '../utils/format';
import styles from './DashboardPage.module.css';

const numberFormatter = new Intl.NumberFormat('en-US');

function initialsOf(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return '?';
  }
  return trimmed.slice(0, 1).toUpperCase();
}

function activityLabel(item: ActivityItem): string {
  return item.type.replace(/[_-]+/g, ' ');
}

export default function DashboardPage() {
  const { status, data, error, retry } = useAsyncData(fetchDashboard);

  return (
    <div className={styles.page}>
      <div className="container">
        <header className={styles.pageHead}>
          <div>
            <p className={styles.eyebrow}>Dashboard</p>
            <h1 className={styles.title}>
              {status === 'success' && data
                ? `Welcome back, ${data.user.displayName}`
                : 'Dashboard'}
            </h1>
          </div>
          <Link to="/chat" className={styles.chatLink}>
            Open chat
          </Link>
        </header>

        {status === 'loading' ? (
          <LoadingSkeleton label="Loading your dashboard…" blocks={3} />
        ) : null}

        {status === 'error' ? (
          <ErrorBanner
            title="We couldn't load your dashboard"
            message={error ?? 'Please try again.'}
            onRetry={retry}
          />
        ) : null}

        {status === 'success' && data ? (
          <div className={styles.content}>
            <section className={styles.profileCard} aria-labelledby="profile-heading">
              <div className={styles.avatar} aria-hidden="true">
                {initialsOf(data.user.displayName)}
              </div>
              <div className={styles.profileInfo}>
                <h2 id="profile-heading" className={styles.profileName}>
                  {data.user.displayName}
                </h2>
                <p className={styles.profileMeta}>
                  <span>@{data.user.username}</span>
                  <span aria-hidden="true">·</span>
                  <span>{data.user.email}</span>
                </p>
              </div>
              <span className={styles.roleBadge}>{data.user.role}</span>
            </section>

            <section className={styles.section} aria-labelledby="dashboard-stats-heading">
              <h2 id="dashboard-stats-heading" className={styles.sectionTitle}>
                Your stats
              </h2>
              {data.stats.length > 0 ? (
                <ul className={styles.statsGrid}>
                  {data.stats.map((stat) => (
                    <li key={stat.label} className={styles.statCard}>
                      <span className={styles.statValue}>{numberFormatter.format(stat.value)}</span>
                      <span className={styles.statLabel}>{stat.label}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState title="No stats yet" description="Your activity will show up here." />
              )}
            </section>

            <section className={styles.section} aria-labelledby="activity-heading">
              <h2 id="activity-heading" className={styles.sectionTitle}>
                Recent activity
              </h2>
              {data.recentActivity.length > 0 ? (
                <ul className={styles.activityList}>
                  {data.recentActivity.map((item) => (
                    <li key={item.id} className={styles.activityItem}>
                      <span className={styles.activityType}>{activityLabel(item)}</span>
                      <div className={styles.activityBody}>
                        <p className={styles.activityDescription}>{item.description}</p>
                        <time className={styles.activityTime} dateTime={item.timestamp}>
                          {formatDateTime(item.timestamp)}
                        </time>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="No recent activity"
                  description="Start a chat and your activity will appear here."
                />
              )}
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
