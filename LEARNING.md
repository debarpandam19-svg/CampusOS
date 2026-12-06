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
- [x] **Milestone 3:** Task Manager (Full-Stack CRUD)
- [x] **Milestone 4:** Learning Tracker (Subjects & Topics)
- [x] **Milestone 5:** Project Manager (Projects & Milestones)
- [x] **Milestone 6:** Live Dashboard
- [ ] **Milestone 7:** Gemini AI Assistant *(Next)*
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

---

## Milestone 3: Task Manager (Full-Stack CRUD) ✅

### What Was Done
1. **Added `shadcn/ui` Form & Dialog Primitives (`campus-os/src/components/ui/`):**
   - Installed `input.tsx`, `textarea.tsx`, `select.tsx`, `checkbox.tsx`, `label.tsx`, and `dialog.tsx`.
2. **Created Input Validation & API Response Helpers:**
   - `campus-os/src/lib/validators/tasks.ts` — Zod schemas (`createTaskSchema`, `updateTaskSchema`, `listTasksQuerySchema`, `uuidSchema`) validating titles, descriptions, enums (`priority`, `status`, `category`), optional UUIDs, and ISO dates.
   - `campus-os/src/lib/api-response.ts` — Reusable helpers (`parseJsonBody`, `validationErrorResponse`, `serverErrorResponse`) so all API routes return consistent JSON errors (`400`, `500`).
3. **Created Service Layer (`campus-os/src/services/tasks.service.ts`):**
   - `listTasks()`, `getTaskById()`, `createTask()`, `updateTask()`, and `deleteTask()` talking to Supabase PostgreSQL—kept strictly separate from UI and HTTP handling.
4. **Created Route Handlers:**
   - `campus-os/src/app/api/tasks/route.ts` — `GET` (with optional `status`/`priority`/`category` filters) and `POST` (`201 Created`).
   - `campus-os/src/app/api/tasks/[id]/route.ts` — `GET`, `PATCH`, and `DELETE` by UUID (with `400` for invalid UUIDs/bodies and `404` when not found).
5. **Built Task Manager UI:**
   - `campus-os/src/components/tasks/task-form-dialog.tsx` — Client component (`"use client"`) modal form for creating and editing tasks (`POST` / `PATCH`).
   - `campus-os/src/components/tasks/task-manager.tsx` — Client component with Pending/In Progress/Completed summary cards, status/priority/search filters, completion toggle checkbox, inline two-step delete confirmation, and error banners.
   - `campus-os/src/app/tasks/page.tsx` — Server Component using Next.js 16 `<Suspense>` + `await connection()` to load initial tasks from `listTasks()` on every request without stale static caching.

### Key Concepts Learned
- **Three-Layer Backend Separation:** Route Handler (`app/api/.../route.ts`) handles HTTP & Zod validation → Service (`src/services/`) runs database queries → Supabase Client (`src/lib/supabase/server.ts`) talks to PostgreSQL.
- **Next.js 16 `cacheComponents` + `connection()`:** Because `cacheComponents: true` is enabled in `next.config.ts`, uncached database reads in Server Components belong inside `<Suspense>` and call `await connection()` instead of `export const dynamic = "force-dynamic"`.
- **React 19 `react-hooks/set-state-in-effect`:** Instead of resetting dialog form state inside `useEffect`, mounting the form body conditionally with a `key` (`editingTask?.id ?? "new"`) initializes `useState` cleanly on open.

### Verification Run
- `npm run lint` and `npm run build` passed with zero errors.
- Live end-to-end test against `next start` + Supabase passed all 8 checks: `GET /api/health` (`200`), invalid `POST /api/tasks` (`400`), valid `POST` (`201`), `GET /api/tasks` (`200`), SSR `GET /tasks` (`200` rendering created task), `PATCH` (`200`), `DELETE` (`200`), and `GET` after delete (`404`).

### How to Test Manually
1. Start the dev server: `cd campus-os && npm run dev`.
2. Open `http://localhost:3000/tasks`.
3. Click **New Task**, add a title/priority/due date, and save. Open **DevTools → Network** to observe `POST /api/tasks` returning `201`.
4. Refresh the page (`F5`) to confirm the task persists from Supabase, toggle its checkbox (`PATCH`), edit it (`PATCH`), and delete it (`DELETE`).

---

## Milestone 4: Learning Tracker (Subjects & Topics) ✅

### What Was Done
1. **Added `shadcn/ui` Progress Component:** Installed `campus-os/src/components/ui/progress.tsx`.
2. **Created Validation & Service Layer:**
   - `campus-os/src/lib/validators/common.ts` — Shared `uuidSchema` and `optionalNullableText` Zod helpers.
   - `campus-os/src/lib/validators/learning.ts` — Zod schemas for `subjects` (`name`, optional `code`, 6-digit hex `color`) and `topics` (`subject_id`, `title`, optional `notes`, `is_completed`).
   - `campus-os/src/services/learning.service.ts` — `listSubjectsWithTopics()` (fetches subjects and topics in parallel via `Promise.all`, computes `totalTopics`, `completedTopics`, and `progressPercent`), plus CRUD functions for `subjects` and `topics` (converting PostgreSQL `23503` FK errors into `404` `RelatedRecordNotFoundError`).
3. **Created Route Handlers:**
   - `campus-os/src/app/api/subjects/route.ts` (`GET`, `POST`) and `campus-os/src/app/api/subjects/[id]/route.ts` (`PATCH`, `DELETE`).
   - `campus-os/src/app/api/topics/route.ts` (`GET` optional `?subject_id=...`, `POST`) and `campus-os/src/app/api/topics/[id]/route.ts` (`PATCH`, `DELETE`).
4. **Built Learning Tracker UI:**
   - `campus-os/src/components/learning/subject-form-dialog.tsx` (`"use client"`) — Create/Edit subject modal with color swatches.
   - `campus-os/src/components/learning/topic-form-dialog.tsx` (`"use client"`) — Create/Edit topic modal with study notes and completion toggle.
   - `campus-os/src/components/learning/learning-tracker.tsx` (`"use client"`) — Overall progress summary card, collapsible subject cards with progress bars, topic checklists, and inline two-step delete confirmations.
   - `campus-os/src/app/learning/page.tsx` (Server Component) — Uses `<Suspense>` + `await connection()` + `listSubjectsWithTopics()`.

### Key Concepts Learned
- **Relational Grouping & Derived Metrics:** Fetching `subjects` and `topics` in parallel with `Promise.all` and grouping topics in a `Map<subject_id, Topic[]>` avoids N+1 database queries.
- **Database Cascade Verification:** Deleting a parent `subject` automatically deletes its child `topics` in PostgreSQL via `ON DELETE CASCADE`.
- **Foreign Key Error Handling:** Handling PostgreSQL error code `23503` explicitly returns a clear `404 Subject not found` instead of a generic `500`.

### Verification Run
- `npm run lint` and `npm run build` passed with zero errors.
- Live end-to-end test against `next start` + Supabase passed all 8 checks: invalid subject `POST` (`400`), valid subject `POST` (`201`), topic `POST` (`201`), topic `PATCH` (`200`), `GET /api/subjects` (`progressPercent: 100`), SSR `GET /learning` (`200` rendering subject & topic), subject `DELETE` (`200`), and cascaded topic verification (`404`).

### How to Test Manually
1. Start the dev server: `cd campus-os && npm run dev`.
2. Open `http://localhost:3000/learning`.
3. Click **New Subject**, add a subject (e.g., `Operating Systems`, `CS301`), then click **Add Topic** to add topics with notes.
4. Toggle topic completion checkboxes and confirm both the subject progress bar and the **Overall Progress** bar update and persist after refreshing (`F5`).

---

## Milestone 5: Project Manager (Projects & Milestones) ✅

### What Was Done
1. **Created Validation & Service Layer:**
   - `campus-os/src/lib/validators/projects.ts` — Zod schemas for `projects` (`title`, `description`, `status`, `target_date` in `YYYY-MM-DD`, `links` array restricted to `http://` or `https://`) and `milestones` (`project_id`, `title`, `is_completed`, `sort_order`).
   - `campus-os/src/services/projects.service.ts` — `listProjectsWithMilestones()` (parallel `projects` + ordered `milestones` fetch with progress computation), plus CRUD for `projects` and `milestones` (handling `23503` FK error as `404 ProjectNotFoundError`).
2. **Created Route Handlers:**
   - `campus-os/src/app/api/projects/route.ts` (`GET`, `POST`) and `campus-os/src/app/api/projects/[id]/route.ts` (`PATCH`, `DELETE`).
   - `campus-os/src/app/api/milestones/route.ts` (`GET`, `POST`) and `campus-os/src/app/api/milestones/[id]/route.ts` (`PATCH`, `DELETE`).
3. **Built Project Manager UI:**
   - `campus-os/src/components/projects/project-form-dialog.tsx` (`"use client"`) — Create/Edit project modal with status, target date, and multi-line URL links.
   - `campus-os/src/components/projects/milestone-form-dialog.tsx` (`"use client"`) — Create/Edit milestone modal with sort order and completion toggle.
   - `campus-os/src/components/projects/project-manager.tsx` (`"use client"`) — Status summary cards, status/search filters, collapsible project cards with clickable external links, progress bars, and milestone checklists.
   - `campus-os/src/app/projects/page.tsx` (Server Component) — Uses `<Suspense>` + `await connection()` + `listProjectsWithMilestones()`.

### Key Concepts Learned
- **URL Protocol Validation (XSS Prevention):** Restricting user-entered URLs in Zod to `http://` and `https://` prevents `javascript:` links from ever being saved or rendered as clickable `<a>` tags, paired with `rel="noopener noreferrer"` on external links.
- **Ordered Relational Data:** Milestones are sorted by `sort_order` ascending (then `created_at`) in both SQL queries and client-side state updates.

### Verification Run
- `npm run lint` and `npm run build` passed with zero errors.
- Live end-to-end test against `next start` + Supabase passed all 8 checks: unsafe `javascript:` link rejected (`400`), valid project `POST` (`201`), milestone `POST` (`201`), milestone `PATCH` (`200`), `GET /api/projects` (`progressPercent: 100`), SSR `GET /projects` (`200`), project `DELETE` (`200`), and cascaded milestone verification (`404`).

### How to Test Manually
1. Start the dev server: `cd campus-os && npm run dev`.
2. Open `http://localhost:3000/projects`.
3. Create a project with a target date and GitHub/resource URL, add milestones, toggle milestone checkboxes, and refresh (`F5`) to confirm persistence.

---

## Milestone 6: Live Dashboard ✅

### What Was Done
1. **Created Dashboard Service (`campus-os/src/services/dashboard.service.ts`):**
   - `getDashboardOverview()` reuses `listTasks()`, `listSubjectsWithTopics()`, and `listProjectsWithMilestones()` in parallel (`Promise.all`) to compute open/overdue/due-soon counts, top 5 upcoming tasks sorted by due date & priority, overall learning percentage + subject snapshots, and active projects + milestone progress.
2. **Created Dashboard API (`campus-os/src/app/api/dashboard/route.ts`):**
   - Exposes `GET /api/dashboard` returning `{ dashboard }` so both web and the future Android app can read the same aggregated summary.
3. **Built Live Dashboard UI:**
   - `campus-os/src/components/dashboard/dashboard-view.tsx` — Quick navigation actions, 4 live KPI cards, Upcoming Deadlines & Focus list, Subject Progress bars, and Active Projects progress bars.
   - `campus-os/src/app/page.tsx` — Server Component using `<Suspense>` + `await connection()` + `getDashboardOverview()` so `/` always reflects live database state.

### Key Concepts Learned
- **Service Composition:** Reusing existing domain services (`tasks.service`, `learning.service`, `projects.service`) avoids duplicating Supabase query logic and keeps business rules consistent across screens.
- **Shared Aggregation Endpoint:** Having `GET /api/dashboard` backed by the same `getDashboardOverview()` used by Server Components keeps SSR and mobile API clients in sync.

### Verification Run
- `npm run lint` and `npm run build` passed with zero errors.
- Live test against `next start` + Supabase verified `GET /api/dashboard` (`200`), confirmed creating a task immediately updates `tasks.pending` and `tasks.upcoming`, and verified SSR `GET /` (`200`) renders the live task before cleanup.

### How to Test Manually
1. Start the dev server: `cd campus-os && npm run dev`.
2. Open `http://localhost:3000/`.
3. Add a task in `/tasks`, a subject/topic in `/learning`, or a project/milestone in `/projects`, then navigate back to `/` and verify all counts and progress bars update live.
