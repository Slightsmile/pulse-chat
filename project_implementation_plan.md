# Implementation Plan: Chatbot App with API Integration

## 1. Architectural Blueprint & Tech Stack

To build a clean, production-grade application that satisfies every requirement and bonus criterion without relying on heavy third-party UI libraries, we will use a modern **React + TypeScript** stack:

* **Build Tool & Core:** Vite + React 19 + TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`, zero `any`).
* **Routing:** `react-router-dom` (v7) with layout routes and a declarative `<ProtectedRoute />` wrapper.
* **HTTP & Interceptors:** `axios` with a dedicated instance, a request interceptor (injecting `Authorization: Bearer <token>`), and a response interceptor (normalizing `{ status, error, message, timestamp }` errors and globally catching `401` responses to purge auth state and redirect to `/login`).
* **State Management:** React Context (`AuthContext`) for global session/token state synced with `localStorage`, paired with custom hooks (`useAsyncData`, `useChat`) for isolated async lifecycle management (`idle` | `loading` | `success` | `error`).
* **Styling:** Custom CSS Modules + CSS Custom Properties (`variables.css`) using Flexbox and CSS Grid—ensuring mobile-first responsiveness and clean theming without letting a UI library do the work.
* **Testing:** Vitest + React Testing Library for fast, deterministic unit and integration tests.

### Directory Structure (Feature-Layered Architecture)

```text
src/
├── api/                     # Axios client, interceptors, and typed service modules
│   ├── client.ts            # Axios instance + Bearer & 401 interceptors
│   ├── auth.service.ts      # POST /api/auth/login
│   ├── public.service.ts    # GET /api/public/home
│   ├── dashboard.service.ts # GET /api/dashboard
│   └── chat.service.ts      # GET /api/messages, POST /api/chat, POST /api/chat/stream
├── types/                   # Strict TypeScript interfaces for all API payloads & errors
│   └── api.types.ts
├── context/                 # Global AuthContext & token persistence
│   └── AuthContext.tsx
├── hooks/                   # Reusable data-fetching & chat state hooks
│   ├── useAsyncData.ts
│   └── useChat.ts
├── components/              # Reusable UI primitives & domain widgets
│   ├── layout/              # Navbar, AppShell, ProtectedRoute
│   ├── common/              # LoadingSkeleton, ErrorBanner (with Retry), EmptyState
│   └── chat/                # ChatWidget, MessageBubble, TypingIndicator, ChatInput
├── pages/                   # Route-level views
│   ├── HomePage.tsx
│   ├── LoginPage.tsx
│   ├── DashboardPage.tsx
│   └── NotFoundPage.tsx
├── styles/                  # CSS variables, reset, global utilities
└── __tests__/               # Unit & integration tests (interceptors, guards, chat)
```

---

## 2. Backend Contract & Edge-Case Matrix

**Base URL:** `https://mock-api-production-3d66e068.up.railway.app`  
**Credentials:** `candidate-<yourname>` / `password123`

| Endpoint | Method | Auth | Simulated Behavior | Architectural Handling |
| :--- | :--- | :--- | :--- | :--- |
| `/api/public/home` | `GET` | None | ~0.5s latency | `useAsyncData` + skeleton loader + `ErrorBanner` with Retry button |
| `/api/auth/login` | `POST` | None | Returns `{ token }` | Bypass global 401 redirect on bad credentials; show inline form error |
| `/api/dashboard` | `GET` | Bearer | ~0.5s latency | Protected route + `useAsyncData` + skeleton loader + Retry button |
| `/api/messages` | `GET` | Bearer | History list | Hydrate chat thread on mount for persistence across page refresh |
| `/api/chat` | `POST` | Bearer | 1–3s latency; ~20% `500` error; 5th request `401` | Typing indicator, optimistic message with per-message Retry on `500`, global `401` logout/redirect |
| `/api/chat/stream` | `POST` | Bearer | SSE word-by-word stream | `fetch` + `ReadableStream` with manual `401` interceptor parity and fallback to `/api/chat` |

---

## 3. Phased Execution Plan

### Phase 0: API Contract Verification & Project Scaffolding
* **Objective:** Inspect live API payloads before writing application code, initialize the repository, and enforce strict TypeScript and linting guardrails.
* **Tasks:**
  1. Test all endpoints against `https://mock-api-production-3d66e068.up.railway.app` (using Postman or `curl` with `candidate-<yourname>` / `password123`) to verify exact JSON response shapes for `/api/public/home`, `/api/auth/login`, `/api/dashboard`, `/api/messages`, `/api/chat`, and `/api/chat/stream`.
  2. Initialize Vite React-TS project in a new public GitHub repository.
  3. Configure `tsconfig.json` (`strict: true`, `noImplicitAny: true`, `noUncheckedIndexedAccess: true`), ESLint rules (`@typescript-eslint/no-explicit-any: "error"`), and Prettier.
  4. Set up base CSS custom properties (colors, spacing, typography, breakpoints) and folder structure.
* **Edge Cases Covered:**
  * Preventing mismatched assumptions about backend response keys before coding.
  * Blocking accidental `any` types at compile and lint time.
* **Git Milestone:** `chore: scaffold vite react-ts project with strict linting and base styles`

---

### Phase 1: Core Type Definitions, Axios Client & Interceptors
* **Objective:** Build the isolated API service layer and centralized HTTP error/auth handling.
* **Tasks:**
  1. Define exact TypeScript interfaces in `src/types/api.types.ts` for all responses and the standard backend error contract (`{ status, error, message, timestamp }`).
  2. Create `src/api/client.ts` configuring `baseURL` via `import.meta.env.VITE_API_BASE_URL`.
  3. Implement **Request Interceptor**: automatically reads the stored token and attaches `Authorization: Bearer <token>` on outgoing requests.
  4. Implement **Response Interceptor**:
     * Normalizes backend `{ status, error, message, timestamp }` payloads into a typed `ApiError` class.
     * Detects `status === 401` on any protected endpoint (explicitly excluding `/api/auth/login`), clears stored auth state, and triggers a global unauthorized callback to redirect to `/login` with a *"Session expired. Please log in again."* notice.
  5. Implement typed service modules (`auth.service.ts`, `public.service.ts`, `dashboard.service.ts`, `chat.service.ts`).
* **Edge Cases Covered:**
  * Distinguishing a `401` from invalid login credentials vs. a `401` from an expired token on the 5th chat request.
  * Network offline or timeout errors where no JSON error body is returned.
* **Git Milestone:** `feat(api): add typed service layer, axios client, and 401 auth interceptor`

---

### Phase 2: Authentication State, Routing & Navigation Shell
* **Objective:** Implement route protection, session persistence, and responsive layout navigation.
* **Tasks:**
  1. Build `AuthContext.tsx` managing `token`, `username`, `isAuthenticated`, `login()`, and `logout()`, synced with `localStorage`.
  2. Create `<ProtectedRoute />` wrapper: redirects unauthenticated visitors to `/login` while preserving the intended destination (`state={{ from: location }}`), and redirects already-logged-in users away from `/login` to `/dashboard`.
  3. Build responsive `<Navbar />` using Flexbox:
     * **Public state:** Brand logo, Home link, "Log in" CTA button.
     * **Authenticated state:** Home, Dashboard, active user badge (`candidate-<name>`), and "Log out" button.
  4. Build `<LoginPage />` with format guidance (`candidate-<yourname>`), client-side validation, loading state on submit, and inline error display.
* **Edge Cases Covered:**
  * Page refresh while logged in (rehydrating token cleanly without a flash of login redirect).
  * Handling the 5th chat request `401` redirect seamlessly so the user sees why they were logged out and returns to their workspace upon re-authenticating.
  * Catch-all `*` route for 404s.
* **Git Milestone:** `feat(auth): implement auth context, protected routes, login view, and responsive navbar`

---

### Phase 3: Public Home Page & Protected Dashboard
* **Objective:** Deliver data-driven views with full loading, empty, and retryable error states.
* **Tasks:**
  1. Create a generic `useAsyncData<T>(fetcher)` hook supporting `AbortController` cleanup on unmount and an explicit `retry()` trigger.
  2. Build reusable `<LoadingSkeleton />` and `<ErrorBanner message="..." onRetry={...} />` components.
  3. Implement `<HomePage />` (`/`):
     * Fetches `/api/public/home` without auth headers.
     * Renders **Features**, **Stats**, and **Announcements** using responsive CSS Grid cards.
     * Includes a prominent "Log in" CTA (or "Go to Dashboard" if already authenticated).
  4. Implement `<DashboardPage />` (`/dashboard`):
     * Fetches `/api/dashboard` (approx. 0.5s latency).
     * Renders user profile summary, key stats grid, and recent activity feed.
     * Provides full loading skeletons and a Retry button if the request fails.
* **Edge Cases Covered:**
  * Component unmount mid-request (preventing memory leaks or stale state updates via `AbortController`).
  * Empty arrays in `announcements` or `recentActivity` (rendering clean empty states rather than blank containers).
* **Git Milestone:** `feat(pages): build public home page and protected dashboard with retryable states`

---

### Phase 4: Chat Widget, Failure Recovery & Bonus Features
* **Objective:** Build a resilient, accessible chat experience engineered specifically for the backend's 1–3s latency, 20% `500` failure rate, 5th-request `401` expiry, and optional SSE streaming.
* **Tasks:**
  1. **History Hydration (`GET /api/messages`):** Load existing chat history on mount so messages persist across page refreshes.
  2. **Optimistic UI & Failure Recovery (`POST /api/chat`):**
     * Immediately append the user's message to the thread upon submission.
     * Show an animated `<TypingIndicator />` during the 1–3 second server delay.
     * When the ~20% `500 Internal Server Error` occurs, mark that specific message as `failed`, display an inline error notice, and attach a **Retry** button right on the failed message that resends the exact payload without duplicating the user bubble.
  3. **Bonus — SSE Streaming (`POST /api/chat/stream`):**
     * Support word-by-word streaming using `fetch` + `ReadableStream` (`TextDecoder`) with `Authorization: Bearer <token>`, gracefully falling back to standard `POST /api/chat` if needed.
  4. **UX & Accessibility Polish:**
     * Auto-scroll to the latest message via a `useEffect` + bottom sentinel `ref` whenever messages or the typing indicator update.
     * Disable Send button while empty (`!input.trim()`) or while a request is in flight.
     * `Enter` to send (`Shift + Enter` for newline), proper `<label>` / `aria-live="polite"` on the message log, and focus return to input after sending.
* **Edge Cases Covered:**
  * **Double-submit prevention:** Blocking rapid `Enter` presses while awaiting a 1–3s reply.
  * **5th Request `401`:** If streaming via `fetch` (which bypasses Axios), explicitly check `response.status === 401` and invoke the exact same global unauthorized handler as the Axios interceptor.
  * **Message Ordering & Keys:** Using client-generated UUIDs (`crypto.randomUUID()`) for optimistic messages so React keys remain stable across retries.
* **Git Milestone:** `feat(chat): implement chat widget with typing indicator, message retry, persistence, and streaming`

---

### Phase 5: Automated Testing & Edge-Case Hardening
* **Objective:** Verify critical failure paths automatically and audit responsiveness and accessibility.
* **Tasks:**
  1. Write unit/integration tests in `src/__tests__/`:
     * **API & Interceptor Test:** Verifies `Bearer` token attachment, `{ status, error, message, timestamp }` error normalization, and automatic `401` logout/redirect trigger.
     * **Route Guard Test:** Verifies unauthenticated users accessing `/dashboard` are redirected to `/login`, and authenticated users can access protected routes.
     * **Chat Component Test:** Simulates a `500` failure on `/api/chat`, verifies the error message and **Retry** button render, clicks Retry, and confirms the bot reply appears.
  2. Run `npm run typecheck`, `npm run lint`, and `npm test` to confirm zero warnings or errors.
  3. Manual QA pass across mobile (`375px`) and desktop (`1440px`) viewports in Chrome.
* **Git Milestone:** `test: add unit and integration tests for interceptors, route guards, and chat retry flow`

---

### Phase 6: Deployment & Documentation
* **Objective:** Ship a live, publicly accessible build and write a thorough, honest `README.md`.
* **Tasks:**
  1. Deploy to **Vercel** or **Netlify** (configuring SPA rewrite rules so direct navigation or browser refresh on `/dashboard` or `/login` never returns a host 404).
  2. Verify the live production URL in an incognito Chrome window across the full flow:
     * Home → Login → Dashboard → 5 Chat messages (confirming `500` retry + 5th-message `401` re-login) → Logout.
  3. Write `README.md` covering setup instructions, architecture overview, how intentional backend behaviors (latency, 20% `500`s, 5th-request `401`) were handled, and engineering trade-offs.
* **Git Milestone:** `docs: add comprehensive README with architecture notes and live deployment link`

---

## 4. Pre-Submission Checklist

- [ ] Public GitHub repository created with clean, atomic commit history per phase.
- [ ] Zero `any` types across the entire codebase (`tsc --noEmit` passes cleanly).
- [ ] Live deployment URL opens cleanly in Chrome and supports direct route refreshes.
- [ ] All intentional backend behaviors (`0.5s` & `1–3s` delays, `500` errors, 5th-request `401`) verified end-to-end.
- [ ] `README.md` includes local setup, architectural decisions, and trade-offs.
- [ ] GitHub repo link, live link, and README verified before submitting via the designated Google Form.