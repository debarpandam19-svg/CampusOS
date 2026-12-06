# CAMPUS OS — Learning Log & Checkpoint Tracker

**Purpose:** This file tracks our progress across milestones (what is done, how it was done, and what remains) and serves as a practical reference so you can reproduce every step independently.

**Architecture & Decisions:**
- **Web Stack:** Next.js `16.5.0` (App Router) + React `19.3.1` + TypeScript + Tailwind CSS `4.3.3` + `shadcn/ui` + Supabase PostgreSQL + Gemini API (`@google/genai`) + Vercel.
- **Theme:** System theme toggle only for now.
- **Build Sequence:** Milestones 1 → 8 (DB-first per module), followed by the Android client (`React Native + Expo + @expo/ui/jetpack-compose`) only after the web app is stable and deployed.
- **Agent Rules:** See [rules.md](./rules.md) for mandatory coding, security, workflow, and branched-chat rules.

---

## Checkpoint List

- [x] **Milestone 1:** Project Setup & App Shell
- [x] **Milestone 2:** Supabase Connection & Database Schema
- [ ] **Milestone 3:** Task Manager (Full-Stack CRUD) *(Next)*
- [ ] **Milestone 4:** Learning Tracker (Subjects & Topics)
- [ ] **Milestone 5:** Project Manager (Projects & Milestones)
- [ ] **Milestone 6:** Live Dashboard
- [ ] **Milestone 7:** Gemini AI Assistant
- [ ] **Milestone 8:** Auth, Row Level Security (RLS), Polish & Vercel Deployment
- [ ] **Android Phase (A1–A6):** React Native + Expo + Jetpack Compose client *(Deferred until web app is stable & deployed)*

---

## Milestone 1: Project Setup & App Shell ✅

### What Was Done
1. **Scaffolded Next.js App (`campus-os/`):** Created a Next.js App Router project with TypeScript, Tailwind CSS v4, and ESLint (`npm run lint`, `npm run build`, `npm run dev`).
2. **Initialized `shadcn/ui`:** Added `components.json`, `src/lib/utils.ts`, and base UI components (`badge`, `button`, `card`, `separator`, `sheet`) along with `lucide-react` icons.
3. **Built Responsive App Shell:**
   - `campus-os/src/components/layout/nav-items.ts` — Central list of navigation routes (`/`, `/tasks`, `/learning`, `/projects`, `/assistant`), icons, and descriptions.
   - `campus-os/src/components/layout/app-shell.tsx` — Client component (`"use client"`) providing a fixed desktop sidebar and a mobile slide-out `Sheet` drawer, highlighting the active route via `usePathname()`.
   - `campus-os/src/app/layout.tsx` — Root server layout wrapping all pages inside `<AppShell>`.
4. **Created Placeholder Pages & Health API:**
   - `campus-os/src/app/page.tsx` (Dashboard), `tasks/page.tsx`, `learning/page.tsx`, `projects/page.tsx`, `assistant/page.tsx`.
   - `campus-os/src/app/api/health/route.ts` — Backend `GET /api/health` Route Handler.
5. **Created `.env.example`:** Template documenting `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `GEMINI_API_KEY`.
6. **Git Repository:** Initialized at `/home/debarpandam/Desktop/CampusOS` (`main` branch, initial commit `5c371ca`).

### Key Concepts Learned
- **Server vs. Client Components:** `page.tsx` and `layout.tsx` run on the server by default; `app-shell.tsx` uses `"use client"` because it needs React state (`useState`) and browser URL hooks (`usePathname`).
- **App Router File Conventions:** `page.tsx` creates a UI page; `route.ts` inside `src/app/api/` creates a backend HTTP endpoint.
- **Environment Variable Template:** `.env.example` is safe to commit; `.env.local` holds actual secrets and is ignored by Git.

### How to Run & Verify
```bash
cd campus-os
npm run dev
```
- Open `http://localhost:3000` and test sidebar + mobile drawer navigation.

---

## Milestone 2: Supabase Connection & Database Schema ✅

### What Was Done (Agent)
1. **Created [rules.md](./rules.md):** Project rules covering roadmap, simplicity, security, validation, debugging protocol, and branched-chat continuity.
2. **Installed Dependencies (`campus-os/package.json`):**
   - `@supabase/supabase-js` (`^2.120.0`) — Official Supabase client to query PostgreSQL from Next.js server routes.
   - `zod` (`^4.6.7`) — Runtime schema validation for API request payloads and inputs.
3. **Created SQL Migration (`campus-os/supabase/migrations/001_initial_schema.sql`):**
   - Defined 5 relational tables: `subjects`, `topics` (FK → `subjects`, `on delete cascade`), `projects`, `milestones` (FK → `projects`, `on delete cascade`), and `tasks` (optional FKs → `subjects` and `projects`, `on delete set null`).
   - Added indexes on foreign keys and `tasks(status)` / `tasks(due_date)`, plus a `set_updated_at()` trigger for automatic `updated_at` timestamps.
   - Enabled Row Level Security (RLS) on all 5 tables with no public `anon` policies yet, blocking direct unauthenticated access while server-side routes use `SUPABASE_SERVICE_ROLE_KEY`.
4. **Created TypeScript Types (`campus-os/src/types/database.ts`):** Interfaces matching all 5 database tables (`Subject`, `Topic`, `Project`, `Milestone`, `Task`).
5. **Created Server-Only Supabase Client (`campus-os/src/lib/supabase/server.ts`):**
   - `createServerSupabaseClient()` enforces server-only execution (`typeof window !== "undefined"` check), validates `NEXT_PUBLIC_SUPABASE_URL` (must be base origin `https://<ref>.supabase.co`, without `/rest/v1/`) and `SUPABASE_SERVICE_ROLE_KEY`.
6. **Updated Health Endpoint (`campus-os/src/app/api/health/route.ts`):**
   - Queries `subjects` via `.select("id").limit(1)` to verify live Supabase connectivity and reports `200` (`connected`), `503` (`schema_not_applied` / `error`), or `500` (`disconnected`).
7. **Verified Build & Diagnostics:**
   - `npm run lint` and `npm run build` passed.
   - `.env.local` check caught that `NEXT_PUBLIC_SUPABASE_URL` currently has `/rest/v1/` appended (which causes `PGRST125`) and confirmed that once queried against the base origin, Supabase authenticates cleanly and returns `PGRST205` (tables not created yet).

### Key Concepts Learned
- **Base Project URL vs. REST Endpoint:** `@supabase/supabase-js` expects the base Project URL (`https://<project-ref>.supabase.co`) and automatically appends `/rest/v1/...`. Passing `/rest/v1/` causes double-path `404` (`PGRST125`) errors.
- **Why Enable RLS Early:** Enabling RLS without public policies blocks anyone using the public `anon`/publishable key from reading/writing your DB directly, while your server-side secret key works safely until Milestone 8 adds user accounts.
- **Foreign Keys (`ON DELETE CASCADE` vs `ON DELETE SET NULL`):** Deleting a subject deletes its topics (`CASCADE`), whereas deleting a subject keeps related tasks and just clears their `subject_id` (`SET NULL`).

### Verification & Issue Resolved
1. Fixed `NEXT_PUBLIC_SUPABASE_URL` in `campus-os/.env.local` to use the base origin (`https://<project-ref>.supabase.co` without `/rest/v1/`).
2. Ran `001_initial_schema.sql` in Supabase SQL Editor to create all 5 tables.
3. Hit PostgreSQL `42501` (`permission denied for table subjects`) on first `/api/health` check because `service_role` lacked table privileges; resolved by granting `usage on schema public` and `all on table ... to service_role` (also added to `001_initial_schema.sql`).
4. Verified `GET /api/health` returns `200 OK` with `{"status":"ok","service":"campus-os","database":"connected"}`.
