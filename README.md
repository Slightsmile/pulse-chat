# Pulse Chat

A small, fully typed chat frontend for the **Chatbot App with API Integration** take-home task: a
public home page, a login screen, a protected dashboard and a protected chat page with a chat
widget — built with **React 19 + TypeScript + Vite** and hand-written CSS (no UI library).

> **Live demo:** <https://pulsechat-arizona.vercel.app/>
> (Vercel, redeployed automatically on every push to `main`). Log in with `candidate-slighsmile` /
> `password123`.
>
> **Repository:** <https://github.com/Slightsmile/pulse-chat>

## What is implemented

**Must have**

- **Public home page (`/`)** — renders features, stats and announcements from `GET /api/public/home`
  without logging in; skeleton loading state, retryable error banner, empty states and a clear
  **Log in** CTA (switches to *Go to Dashboard* / *Open chat* when signed in).
- **Login screen (`/login`)** — client-side validation, inline server errors (e.g. wrong
  password), disabled submit while pending, redirects back to the page you originally requested.
- **Token handling** — the token is stored in `localStorage` and attached as
  `Authorization: Bearer <token>` to every protected request by an Axios request interceptor.
- **Protected dashboard (`/dashboard`)** — user profile, numeric stats and recent activity from
  `GET /api/dashboard`, with skeleton loading and a retryable error state.
- **Route protection** — `/dashboard` and `/chat` are guarded layout routes; unauthenticated
  visitors are redirected to `/login` and returned to their intended destination after login.
  Logout clears the session and returns to the public home page. Navbar links between pages.
- **Chat page (`/chat`) + chat widget** — hydrates history from `GET /api/messages`, shows user
  and bot bubbles, auto-scrolls to the latest message, shows a typing indicator while waiting,
  disables the composer during a request, and shows an inline error with **Retry** on failed
  messages.
- **Global 401 handling** — a response interceptor clears the stored session and triggers one
  redirect to `/login` with a **“Session expired. Please log in again.”** notice (deduplicated
  when several protected requests fail at once; never triggered by a failed login).
- **Typed code** — `strict`, `noImplicitAny`, `noUncheckedIndexedAccess`, ESLint
  `@typescript-eslint/no-explicit-any: error`; dedicated interfaces for every request/response
  payload and the error envelope. Zero `any`.
- **Responsive layout** — Flexbox + CSS Grid, CSS Modules and custom properties; verified at
  375 px and wide desktop widths.

**Bonus**

- **Streaming replies (word by word)** — opt-in *Stream replies* toggle in the chat header uses
  `POST /api/chat/stream` via `fetch` + `ReadableStream` + a small SSE parser. Falls back to
  `POST /api/chat` only if the stream fails **before any token** arrives (e.g. simulated 500).
- **Chat history persists across refresh** — `GET /api/messages` hydrates the thread; streamed
  replies are also saved server-side.
- **Composer UX** — Send is disabled while empty/whitespace or while a reply is loading;
  `Enter` sends, `Shift+Enter` inserts a newline; focus returns to the input after sending.
- **Tests** — 78 Vitest + React Testing Library tests across 8 suites (see [Tests](#tests)).
- **Accessibility** — labels on all inputs, `role="log"` + `aria-live="polite"` message log,
  live-region typing indicator, `role="alert"` errors, skip link, visible focus rings,
  reduced-motion support.

## Trying it (2 minutes)

The fastest path is the deployed site — no install required:

1. Open **<https://pulsechat-arizona.vercel.app/>**. The home page loads live content from
   `GET /api/public/home`; the **Log in** button is the CTA.
2. If you go to `/chat` or `/dashboard` while signed out you are redirected to `/login`.
3. Log in with:
   - **Username:** `candidate-slighsmile`
   - **Password:** `password123`
   (Any `candidate-<yourname>` suffix works and gives you a private history on the shared mock
   server; the password is always `password123`.)
4. After login you land on the page you originally asked for, or `/dashboard`.
   - `/dashboard` — user, stats and recent activity from `GET /api/dashboard`.
   - `/chat` — history from `GET /api/messages`; type and press **Enter** (Shift+Enter = newline).
     The bot replies in 1–3 s with a typing indicator first.
5. Things worth trying, because they exercise the error paths:
   - **Send several messages.** About 20% of chat requests return a 500 — the bubble shows an
     inline error with **Retry**; retrying does not duplicate your message.
   - **Send a 5th message.** The server returns a one-time 401: the session is cleared, you are
     sent to `/login` with a "Session expired" notice, and the unsent text is restored as a draft
     after you log back in.
   - **Tick "Stream replies"** in the chat header to see the word-by-word SSE bonus over
     `POST /api/chat/stream`.
   - **Refresh the page** — the session and conversation persist.
   - **Resize to a phone width** (375 px) — layout stays usable, no horizontal scrolling.
6. **Log out** from the navbar; it returns to the public home page and clears the stored session.

To run it locally instead, follow [Getting started](#getting-started) and use the same credentials.

## Tech stack

| Concern      | Choice                                                        |
| ------------ | ------------------------------------------------------------- |
| UI           | React 19, React Router 7                                      |
| Language     | TypeScript 5.9 (`strict`, `noUncheckedIndexedAccess`, no `any`) |
| Build        | Vite 8                                                        |
| HTTP         | Axios (interceptors) + native `fetch` for SSE streaming       |
| Styling      | CSS Modules + CSS custom properties, Flexbox & Grid           |
| Tests        | Vitest, React Testing Library, axios-mock-adapter             |
| Quality      | ESLint 10 (flat config, `--max-warnings=0`), Prettier         |

> Note: TypeScript is pinned to ~5.9 because `typescript-eslint` 8.x does not yet accept
> TypeScript 7, which is what `create-vite` now scaffolds by default.

## Getting started

Requires Node.js 20.19+ (developed on Node 24).

```bash
npm install
cp .env.example .env.local        # Windows: copy .env.example .env.local
npm run dev                       # http://localhost:5173
```

`.env.local`:

```bash
VITE_API_BASE_URL=https://mock-api-production-3d66e068.up.railway.app
```

The app fails fast with a clear message if `VITE_API_BASE_URL` is missing. `.env.production` is
committed with the same public API URL, so `npm run build` (and therefore every Vercel/Netlify
deploy) works without any dashboard configuration — override it with a host environment variable
if the API ever moves.

Log in with `candidate-slighsmile` / `password123` (or any `candidate-<yourname>` suffix to get a
private history on the shared mock server).

### Scripts

| Script                 | What it does                               |
| ---------------------- | ------------------------------------------ |
| `npm run dev`          | Vite dev server                            |
| `npm run build`        | `tsc -b` + production build to `dist/` (base `/`) |
| `npm run build:pages`  | Optional static-subpath build (`--base=/pulse-chat/` + `404.html`/`.nojekyll`); no host publishes it |
| `npm run preview`      | Serve the production build locally         |
| `npm run typecheck`    | `tsc -b`                                   |
| `npm run lint`         | ESLint, fails on any warning               |
| `npm run format:check` | Prettier check (`npm run format` writes)   |
| `npm test`             | Vitest single run (`npm run test:watch` for watch mode) |

## Project structure

```text
src/
├── api/
│   ├── client.ts             # Axios instance, Bearer request interceptor, error + 401 response interceptor
│   ├── apiError.ts           # Typed ApiError + backend error-envelope type guard
│   ├── tokenStore.ts         # localStorage session persistence (read/write/clear)
│   ├── sseParser.ts          # Incremental SSE parser (buffers partial chunks, trims optional space)
│   ├── auth.service.ts       # POST /api/auth/login
│   ├── public.service.ts     # GET  /api/public/home
│   ├── dashboard.service.ts  # GET  /api/dashboard
│   └── chat.service.ts       # GET /api/messages, POST /api/chat, POST /api/chat/stream (fetch SSE)
├── types/                    # Wire types (api.types.ts) and UI chat types (chat.types.ts)
├── context/
│   ├── auth.context.ts       # AuthContext + value type
│   ├── AuthProvider.tsx      # Session state, login/logout, registers the global 401 handler
│   ├── useAuth.ts            # Hook
│   └── loginRedirect.ts      # Safe parsing of router state used by /login
├── hooks/
│   ├── useAsyncData.ts       # Loading/error/success + AbortController cleanup + retry()
│   └── useChat.ts            # History hydration, optimistic send, streaming, per-message retry
├── components/
│   ├── layout/               # AppShell, Navbar, ProtectedRoute
│   ├── common/               # LoadingSkeleton, ErrorBanner, EmptyState
│   └── chat/                 # ChatWidget, MessageBubble, TypingIndicator, ChatInput
├── pages/                    # HomePage, LoginPage, DashboardPage, ChatPage, NotFoundPage
├── styles/                   # variables.css (design tokens), reset.css, global.css
├── utils/                    # formatting, cx(), id(), pending-draft storage
└── __tests__/                # Vitest suites
```

## Architecture notes

**Layering.** Components never call Axios/fetch directly; they use service functions from
`src/api/*`, which share one Axios instance. `useAsyncData` owns the loading/error/retry lifecycle
for page data; `useChat` owns the chat thread state machine.

**Auth flow.** `AuthProvider` initialises its session lazily from `localStorage`, so a refresh on a
protected page never flashes a login redirect. The request interceptor attaches the Bearer token
except for `/api/public/*` and `/api/auth/login`. A failed login stays on the form as an inline
error. Any other 401 clears the stored session and calls the handler registered by `AuthProvider`,
which navigates to `/login` carrying `{ from, reason: 'expired' }` and sets a `sessionExpired` flag
in context. The flag exists because React Router v7 applies `navigate()` in a transition, so the
guard route's own `<Navigate>` can land on `/login` first and overwrite location state; the context
flag makes the notice reliable. Concurrent 401s collapse into one redirect. The SSE transport
bypasses Axios, so `streamMessage()` checks `response.status === 401` and invokes the exact same
handler.

**Why the login page never triggers a logout.** `/api/auth/login` is on the unauthenticated
endpoint list, so a 401 there is a form error, not an expired session.

**Chat send flow.** Sending appends an optimistic user bubble (`delivery: 'sending'`) and shows the
typing indicator.

- Default mode calls `POST /api/chat`; on the simulated 500 the user bubble is marked `failed`
  with the server message and an inline **Retry** button that resends the same payload without
  duplicating the bubble.
- Streaming mode (`Stream replies` checked) calls `POST /api/chat/stream`, appending tokens to a
  bot bubble as they arrive. If the stream fails before any token it falls back once to
  `POST /api/chat`; after a partial reply it fails as a message error instead (no silent
  duplication). Streaming has a 30-second overall deadline, including connection and body reads;
  a timeout uses the same fallback or per-message Retry flow. A `done` event completes the reply
  without waiting for the server to close the connection.
- The one-time 5th-request 401 is not persisted server-side, so the unsent text is saved to
  `sessionStorage`; after re-login the chat remounts with that text prefilled in the composer.

### Intentional backend behaviours and how they are handled

| Backend behaviour | Handling |
| --- | --- |
| Home & dashboard take ~0.5 s (measured 0.7–1.6 s) | Skeleton loaders with `aria-busy`, then content |
| Chat replies take 1–3 s (measured up to ~3.15 s) | Typing indicator; client timeout is 15 s so real delays never trip it |
| ~20% of `/api/chat` calls return 500 JSON | Message marked failed with server `message` + inline Retry |
| 5th chat request returns 401 once, revoking the token | Interceptor clears session → `/login` with expired notice; draft restored after re-login |
| Errors are `{ status, error, message, timestamp }` | Normalized to a typed `ApiError`; network/cancel/non-JSON fallbacks handled |
| SSE sends `event:token` / `data:{...}` with **no space** (README shows a space) | Parser splits on the first `:` and trims one optional leading space; buffers across chunks and handles CRLF |
| `/api/messages` history | Hydrated on mount; failure shows a thread-level error banner with Retry and disables the composer |

## Tests

```bash
npm test
```

78 tests in 8 suites:

| Suite | Coverage |
| --- | --- |
| `client.test.ts` (12) | Protected Bearer headers, including memory-only sessions; no auth header on public/login; error normalization; concurrent 401 deduplication and clearing when storage fails; later sessions can expire again |
| `tokenStore.test.ts` (16) | One-time hydration, reload persistence, corrupt data, blocked storage/getter, full storage, and stale-token prevention after failed writes/removals |
| `routing.test.tsx` (7) | `/dashboard` and `/chat` redirect unauthenticated visitors to login; authenticated access; logged-in users bounced from `/login`; expired notice; 404 page |
| `pages.test.tsx` (6) | Home renders features/stats/announcements/CTA; error + Retry recovery; empty states; StrictMode cancellation is not shown as an error; dashboard renders user/stats/activity; dashboard error + Retry |
| `chat.test.tsx` (15) | History, optimistic send and typing, retry without duplicate bubbles, keyboard input, streaming and fallback, timeout recovery before/after tokens, navigation cancellation, 401 redirect and restored drafts |
| `chat.service.test.ts` (9) | Deadline during headers/body/error-body reads, partial tokens, completion without EOF, caller cancellation, cleanup, network errors, and memory-only Bearer header |
| `sseParser.test.ts` (6) | No-space and spaced SSE formats, events split across chunks, CRLF, comments/unknown/malformed events ignored, trailing event flush |
| `login.test.tsx` (7) | Login and return route, invalid credentials/input, persisted sessions, blocked-storage authenticated navigation and logout |

### Manual QA performed

Against the live Railway backend in a real browser (Chrome, Vite dev server):

- Home page loading → live content; Log in CTA → login → dashboard with live user/stats/activity.
- Chat history hydrated from the server; sent a message via keyboard `Enter`: optimistic bubble,
  “Aria is typing…”, disabled composer, bot reply after ~3 s; refreshed the page — session and the
  new messages persisted.
- Enabled *Stream replies*: confirmed the request went to `/api/chat/stream` (not the fallback) and
  the reply rendered in the bubble.
- Checked layouts at 375 px and desktop widths; found and fixed auto-scroll drift after viewport
  resize (now instant scroll + `ResizeObserver` re-pin).
- The 5th-request 401 and 20% 500 responses were reproduced directly against the live API during
  contract verification (curl/HTTP probes) and are covered by automated tests.
- **Updated build acceptance run (local Vite + live Railway API, 2026-12-17, `candidate-qa261217a`):**
  signed-out `/dashboard` redirected to login and returned there after login; malformed usernames
  were rejected locally, wrong credentials showed an inline error, dashboard survived refresh;
  chat history hydrated, Enter sent, Shift+Enter added a newline, whitespace did not send; a
  locally injected network failure showed the error and Retry, and the retry recovered against
  the real API without duplicating the bubble. A real simulated 500 was retried, the real
  fifth-request 401 cleared the session, showed the expiry notice, and after re-login restored
  the draft in the composer; sending it succeeded. Real streaming (`/api/chat/stream` 200, no
  fallback) completed, history survived refresh, and 375 px layout had no horizontal overflow
  with Send reachable by keyboard.
- **Controlled fault checks (local browser, real login session, injected conditions only):**
  `localStorage` read/write/remove throwing still allowed login → dashboard → messages through
  the in-memory token; logout cleared the app session with a stale token still present, and it
  did not return after login. A stalled stream (headers never resolving) timed out at 30 s,
  fell back to real `POST /api/chat`, rendered its reply and re-enabled the composer. A stream
  that emitted one token then stalled removed the partial reply at the timeout, showed
  “The reply took too long. Please retry.” with **Retry**, and kept the user bubble usable.
  These fault checks complement the mocked regression tests; they do not claim a real backend
  stall occurred.
- **Live Vercel build** (`https://pulsechat-arizona.vercel.app/`): verified against the real API in
  a browser after the deploy — home page content from `/api/public/home`; `/chat` deep link
  returned 200, redirected to login, then returned to `/chat` after signing in with history
  hydrated; a real send showed the typing indicator and a bot reply; `/dashboard` rendered user,
  stats and recent activity; logout returned to the public home with `pulse-chat.auth` removed.
  `/`, `/login`, `/chat` and `/dashboard` all return **200** (Vercel rewrites, not a 404 fallback).
  A first deployment went out without `VITE_API_BASE_URL`, which made the bundle throw at import
  and render a blank page; the URL now lives in the committed `.env.production` so a repo build
  cannot miss it.

## Deployment

### Live deployment (Vercel)

The live site is <https://pulsechat-arizona.vercel.app/>, served by Vercel from the GitHub
repository. Pushes to `main` deploy automatically (Vercel's Git integration), so the public site
always matches `HEAD` of `main` with no manual publish step.

- Build command `npm run build`, output directory `dist`; `VITE_API_BASE_URL` comes from the
  committed `.env.production` (Vite inlines it at build time), so no Vercel project env var is
  required — set one only to override the default.
- `vercel.json` rewrites every path to `/index.html`, so `/chat` and `/dashboard` return **200**
  with the app shell on direct navigation and refresh — no `404.html` workaround required.
- `BrowserRouter` takes its `basename` from `import.meta.env.BASE_URL`, which is `/` on Vercel.

Manual deploy (only needed to reproduce the setup on a new project):

```bash
npx vercel login
npx vercel --prod
```

### GitHub Pages (removed)

GitHub Pages has been **disabled** for this repository at the request of the maintainer: the Pages
site was unpublished and the `gh-pages` branch was deleted, so
`https://mohi-uddin.dev/pulse-chat/` no longer serves the app. Vercel is the only deployment.

The `npm run build:pages` script and `scripts/prepare-pages.mjs` remain in the repo as an optional
static-subpath build (Vite `--base=/pulse-chat/`, `404.html` + `.nojekyll`) if another
project-site host is ever needed, but nothing publishes them anymore.

### Netlify

`public/_redirects` (`/* /index.html 200`) is committed and copied into `dist/` by Vite. Build
command `npm run build`, publish directory `dist`, environment variable `VITE_API_BASE_URL` as
above.

Backend CORS allows any origin and permits `Authorization` / `Content-Type` headers, so all hosts
work without backend changes.

## Trade-offs and known limitations

- **Token in `localStorage`.** The mock API returns a bearer token to JavaScript, so an httpOnly
  cookie is not an option without a backend-for-frontend. `localStorage` is simple and survives
  refreshes, but is readable by any XSS on the origin. A shared in-memory session keeps protected
  requests working if storage is blocked or full, and prevents stale storage from restoring a
  cleared session during the current page lifetime. If persistence fails, refresh may require
  another login; blocked removal cannot guarantee logout survives a reload. A production app
  would prefer httpOnly cookies + CSRF protection or short-lived tokens with refresh rotation.
- **Streaming is opt-in, not the default.** The brief’s core path (`POST /api/chat` with typing
  indicator, 20% failures and per-message Retry) is the default so the failure recovery is visible;
  streaming is one checkbox away. A fallback after a stream fails before the first token consumes
  another request from the per-username chat counter.
- **Deployment is Vercel only.** `vercel.json` and `public/_redirects` mean Vercel and Netlify
  both work by importing the repo; the public API URL lives in the committed `.env.production`.
  GitHub Pages was unpublished and its `gh-pages` branch deleted on 2026-12-17 so there is a
  single canonical deployment (<https://pulsechat-arizona.vercel.app/>). The root
  `mohi-uddin.dev` portfolio Pages site is a separate repository and is unaffected.
- **Expired-session draft.** After the one-time 401 the user’s bubble disappears with the redirect
  (the server never stored it); the text is restored into the composer after re-login, but the
  user must press Send again. A richer version would keep the failed bubble in session state.
- **`sessionExpired` notice can linger in context** until the next successful login or logout; the
  notice is only rendered on `/login`.
- **No cross-tab synchronisation** of logout or chat state (storage events are not wired).
- **No E2E framework.** Interaction flows are covered by Vitest + Testing Library against mocked
  transports (including a real `ReadableStream` for SSE), with the live backend exercised manually
  and via HTTP probes.
- **Shared, in-memory backend.** History and the 401 counter are per username and reset when the
  server restarts; the `candidate-slighsmile` account history includes the Phase 0 probe messages
  and manual QA messages.
- **`npm run lint` includes tests and config files**; `noUncheckedIndexedAccess` makes CSS-module
  lookups `string | undefined`, handled via `cx()` / `?? ''` helpers.
- **Submission form.** The brief mentions submitting via a “designated Google Form” whose URL was
  not included with the task files; the repo link
  (<https://github.com/Slightsmile/pulse-chat>) and live link
  (<https://pulsechat-arizona.vercel.app/>) still need to be submitted there.

## Planning notes

The Phase 0 contract verification and the review of the original implementation plan (issues found
and how they were resolved: missing `/chat` route, SSE wire-format mismatch, 401 redirect state
race, missing env example, TypeScript/ESLint version conflict, missing gate scripts) are recorded
in the repository history and were folded into the implementation described above.
