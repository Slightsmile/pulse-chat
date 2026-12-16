/**
 * Wire types for the Chat Mock API.
 *
 * Verified against the live backend on 2026-12-16 (see PLAN_REVIEW.md). Every response shape
 * has a dedicated interface; there is no shared `string | number` catch-all.
 */

/* ------------------------------------------------------------------ */
/* Public home page                                                    */
/* ------------------------------------------------------------------ */

export interface HomeFeature {
  id: string;
  title: string;
  description: string;
  /** Icon key chosen by the API, e.g. "bolt" | "clock" | "lock" | "devices". */
  icon: string;
}

export interface HomeStat {
  label: string;
  /** Display string, e.g. "12,400+" or "1.8s". */
  value: string;
}

export interface Announcement {
  id: string;
  title: string;
  /** Calendar date in YYYY-MM-DD format. */
  date: string;
}

export interface HomeResponse {
  title: string;
  tagline: string;
  features: HomeFeature[];
  stats: HomeStat[];
  announcements: Announcement[];
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  token: string;
}

/** Auth session persisted in localStorage. */
export interface StoredSession {
  token: string;
  username: string;
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export interface DashboardUser {
  username: string;
  displayName: string;
  email: string;
  role: string;
}

export interface DashboardStat {
  label: string;
  /** Numeric value (unlike HomeStat, which is a display string). */
  value: number;
}

export interface ActivityItem {
  id: string;
  /** Activity kind, e.g. "login" | "chat" | "settings". */
  type: string;
  description: string;
  /** ISO-8601 UTC timestamp. */
  timestamp: string;
}

export interface DashboardResponse {
  user: DashboardUser;
  stats: DashboardStat[];
  recentActivity: ActivityItem[];
}

/* ------------------------------------------------------------------ */
/* Chat                                                                */
/* ------------------------------------------------------------------ */

export type ChatRole = 'user' | 'bot';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  /** ISO-8601 UTC timestamp. */
  timestamp: string;
}

export interface ChatRequest {
  message: string;
}

export interface ChatResponse {
  reply: string;
}

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

/** Standard error envelope returned by every failing endpoint. */
export interface ApiErrorBody {
  status: number;
  error: string;
  message: string;
  timestamp: string;
}

/* ------------------------------------------------------------------ */
/* SSE streaming (bonus)                                               */
/* ------------------------------------------------------------------ */

/** `event: token` payload — the live server emits `data:{"token":"..."}`. */
export interface StreamTokenPayload {
  token: string;
}

/** `event: done` payload. */
export interface StreamDonePayload {
  id: string;
}

/** Normalized stream event consumed by the chat layer. */
export type ChatStreamEvent = { type: 'token'; token: string } | { type: 'done'; id: string };
