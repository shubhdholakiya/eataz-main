# Eataz QR-first POS - Developer Quickstart

## Purpose & North Star
Eataz delivers a QR-first point of sale that lets a new restaurant operator go from signup to their first paid order in under two minutes. Every workflow - from onboarding, menu creation, table QR issuance, to splitting and paying a live check - is optimized to hit that under 120 second north star so demos feel magical and operators can self-activate without hand-holding.

## Frontend Stack
- Vite + React 18 + TypeScript for a fast, typed SPA foundation
- Tailwind CSS with shadcn/ui for composable, themeable primitives
- TanStack Query for data fetching, caching, and optimistic UI updates
- React Router for client-side routing and nested layouts

## Backend Stack
- Node.js with Express and TypeScript for the API surface
- Drizzle ORM backed by PostgreSQL for relational data modeling and migrations
- Zod for runtime validation and shared schema typing
- Socket.IO (planned) for real-time order, kitchen, and table updates

## Environment Variables
Set these in `.env` (or the hosting provider equivalent):
- `VITE_API_BASE_URL` - Base URL that the frontend uses to reach the API gateway
- `VITE_SUPABASE_URL` - Supabase project URL
- `VITE_SUPABASE_ANON_KEY` - Supabase anonymous key (placeholder)
- `STRIPE_TEST_KEY` - Test-mode Stripe secret for payments (placeholder)

## Run Scripts
- `npm run dev` - Launches the Vite client on http://localhost:5173
- `npm run server` - Starts the Express API locally on http://localhost:5000
- `npm run lint` - ESLint across the monorepo
- `npm run test` - Jest test suite (API smoke, utilities, etc.)
- `npm run typecheck` - TypeScript project check with no emit

## Route Map
/dashboard, /orders, /kds, /pos, /menu, /tables, /reports, /settings, /pricing-calculator

Deep links: `/r/:subdomain/table/:qrCodeSlug` for QR navigation.

## Definition of Done (0->1)
A 0->1 slice ships when a new operator can: self-register, configure a branded menu, generate table QRs, place and pay a live test order (Stripe test card), and record a proof-of-life screen capture that flows from signup to paid receipt without manual database edits. Every step must be reproducible with default seed data, clear rollback notes, and updated runbook links.

Dev helper: call `POST /api/onboarding/attach-tenant` with `{ "mode": "autoprovision" }` to spin up a default tenant for the signed-in Supabase user (available only when the API runs in development).

### First Real Login Checklist
1. `npm run server` (API on http://localhost:5000) and `npm run dev` (Vite on http://localhost:5173).
2. Visit `/auth/signup`, create an account, and submit the form.
3. The app should auto-provision; if not, run:
   `curl -X POST -b cookie.txt -c cookie.txt http://localhost:5000/api/onboarding/attach-tenant -H "Content-Type: application/json" -d '{"mode":"autoprovision"}'`
4. Verify the local database state:
   `curl http://localhost:5000/api/dev/db-check`
