import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/apiError';
import { readLoginRedirectState, resolvePostLoginPath } from '../context/loginRedirect';
import { useAuth } from '../context/useAuth';
import styles from './LoginPage.module.css';

const USERNAME_PATTERN = /^[A-Za-z0-9_-]{1,30}$/;

interface FieldErrors {
  username?: string;
  password?: string;
}

export default function LoginPage() {
  const { isAuthenticated, login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirect = readLoginRedirectState(location.state);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const showExpiredNotice = redirect.reason === 'expired' || sessionExpired;

  if (isAuthenticated) {
    return <Navigate to={resolvePostLoginPath(redirect)} replace />;
  }

  function validate(): FieldErrors {
    const errors: FieldErrors = {};
    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      errors.username = 'Enter your username.';
    } else if (!USERNAME_PATTERN.test(trimmedUsername)) {
      errors.username =
        'Use letters, digits, _ or - (max 30 characters), for example candidate-jane.';
    }
    if (!password) {
      errors.password = 'Enter your password.';
    }
    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const errors = validate();
    setFieldErrors(errors);
    if (errors.username || errors.password) {
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await login({ username: username.trim(), password });
      navigate(resolvePostLoginPath(redirect), { replace: true });
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        setSubmitError(
          error.status === 401 ? 'Invalid username or password. Please try again.' : error.message,
        );
      } else {
        setSubmitError('Something went wrong while signing in. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className={styles.page} aria-labelledby="login-heading">
      <div className={styles.card}>
        <p className={styles.eyebrow}>Welcome back</p>
        <h1 id="login-heading" className={styles.heading}>
          Log in to Pulse Chat
        </h1>
        <p className={styles.subtitle}>
          Use your candidate account to reach your dashboard and chat history.
        </p>

        {showExpiredNotice ? (
          <p className={styles.notice} role="status">
            Session expired. Please log in again.
          </p>
        ) : null}

        {submitError ? (
          <div className={styles.errorBox} role="alert">
            <p>{submitError}</p>
          </div>
        ) : null}

        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="username">
              Username
            </label>
            <input
              id="username"
              name="username"
              className={styles.input}
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="candidate-yourname"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              autoFocus
              required
              aria-invalid={fieldErrors.username ? true : undefined}
              aria-describedby={fieldErrors.username ? 'username-error' : 'username-hint'}
            />
            {fieldErrors.username ? (
              <p id="username-error" className={styles.fieldError} role="alert">
                {fieldErrors.username}
              </p>
            ) : (
              <p id="username-hint" className={styles.hint}>
                Looks like candidate-yourname.
              </p>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="password">
              Password
            </label>
            <input
              id="password"
              name="password"
              className={styles.input}
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="current-password"
              required
              aria-invalid={fieldErrors.password ? true : undefined}
              aria-describedby={fieldErrors.password ? 'password-error' : undefined}
            />
            {fieldErrors.password ? (
              <p id="password-error" className={styles.fieldError} role="alert">
                {fieldErrors.password}
              </p>
            ) : null}
          </div>

          <button className={styles.submitButton} type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Logging in…' : 'Log in'}
          </button>
        </form>

        <p className={styles.backLink}>
          <Link to="/">← Back to home</Link>
        </p>
      </div>
    </section>
  );
}
