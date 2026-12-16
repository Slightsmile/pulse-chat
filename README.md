# Pulse Chat

Frontend for the **Chatbot App with API Integration** take-home task — React + TypeScript + Vite.

> **Status: Phase 0 complete (scaffold).** The typed API service layer, auth flow, routes,
> dashboard, chat widget, tests and live deployment arrive in the following phases.
> A full README (setup, architecture, trade-offs, deployment link) will replace this stub
> in Phase 6.

## Stack

- Vite + React 19 + TypeScript (strict, `noUncheckedIndexedAccess`, zero `any`)
- React Router, Axios, custom CSS (CSS Modules + custom properties, Flexbox/Grid)
- ESLint + Prettier, Vitest + React Testing Library

## Local setup

```bash
npm install
cp .env.example .env.local   # Windows: copy .env.example .env.local
npm run dev
```

| Script                 | Purpose                                   |
| ---------------------- | ----------------------------------------- |
| `npm run dev`          | Start the Vite dev server                 |
| `npm run build`        | Type-check and build for production       |
| `npm run typecheck`    | `tsc -b` only                             |
| `npm run lint`         | ESLint (fails on warnings, bans `any`)    |
| `npm run format:check` | Prettier check                            |
| `npm test`             | Vitest run                                |

## Environment

| Variable             | Example                                              |
| -------------------- | ---------------------------------------------------- |
| `VITE_API_BASE_URL`  | `https://mock-api-production-3d66e068.up.railway.app` |
