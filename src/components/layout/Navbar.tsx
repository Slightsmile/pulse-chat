import { startTransition } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import styles from './Navbar.module.css';

function navLinkClass({ isActive }: { isActive: boolean }): string {
  const base = styles['link'] ?? '';
  if (!isActive) {
    return base;
  }
  return `${base} ${styles['linkActive'] ?? ''}`.trim();
}

export default function Navbar() {
  const { isAuthenticated, username, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout(): void {
    // React Router v7 applies navigate() in a transition. Clearing the session and navigating
    // must commit together, otherwise ProtectedRoute sees "logged out" while still on
    // /dashboard and races to /login before the home navigation wins.
    startTransition(() => {
      logout();
      navigate('/', { replace: true });
    });
  }

  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <Link to="/" className={styles.brand} aria-label="Pulse Chat home">
          <span className={styles.logo} aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path
                d="M5 17h5l2.5-7 4.5 13 3-9 2 3h5"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span>Pulse Chat</span>
        </Link>

        <nav aria-label="Main" className={styles.nav}>
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          {isAuthenticated ? (
            <>
              <NavLink to="/dashboard" className={navLinkClass}>
                Dashboard
              </NavLink>
              <NavLink to="/chat" className={navLinkClass}>
                Chat
              </NavLink>
            </>
          ) : null}
        </nav>

        <div className={styles.actions}>
          {isAuthenticated ? (
            <>
              <span className={styles.user} title={username ?? undefined}>
                {username}
              </span>
              <button type="button" className={styles.logoutButton} onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <Link to="/login" className={styles.loginButton}>
              Log in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
