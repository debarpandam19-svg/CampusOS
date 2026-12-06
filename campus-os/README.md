# CAMPUS OS

A personal command-centre web application for managing college life, academic tasks, learning progress, personal projects, and context-aware AI study planning.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack, TypeScript)
- **UI:** React 19, Tailwind CSS v4, `shadcn/ui`, Lucide Icons
- **Database & Auth:** Supabase (PostgreSQL, Row Level Security, `@supabase/ssr`, Email/Password + Google OAuth)
- **Validation:** Zod
- **AI:** Google Gemini API (`@google/genai`, `gemini-3.5-flash-lite`, server-side only)
- **Deployment:** Vercel

## Core Modules

- **Dashboard (`/`):** Live KPI cards, Mon–Sun weekly deadline schedule, task status donut chart, upcoming focus feed, and subject/project progress snapshots.
- **Task Manager (`/tasks`):** Full-stack CRUD for assignments, reminders, and priorities with search (`?q=` supported from the top header bar), status/priority filters, and optional Subject/Project linking.
- **Learning Tracker (`/learning`):** Organise subjects into topics with study notes, completion toggles, and progress bars, plus 1-click **Ask AI** shortcuts.
- **Project Manager (`/projects`):** Track academic and personal projects, target dates, validated `http(s)://` links, ordered milestones, and **Ask AI** shortcuts.
- **AI Assistant (`/assistant`):** Four modes (**Explain Concept**, **Summarize Notes**, **Break Down Assignment**, **Study Plan**) featuring:
  - Inline `@` mentions & searchable context picker for your live Tasks, Subjects, and Projects
  - Drag-and-drop / file attachment support for `.pdf`, `.png`, `.jpg`, `.webp`, `.txt`, `.md`, `.csv`, `.json`, and code files (up to 3 files / 3 MB total)
  - Grounded **Context used** source badges and **Save Selected as Tasks** (auto-linked to Subjects/Projects)

## Architecture

```text
Browser / Mobile Client
  │  (Cookies on Web | Authorization: Bearer <token> on Android)
  ▼
Next.js Proxy (src/proxy.ts)        ──► Refreshes SSR cookies & guards page routes
  ▼
Next.js Route Handlers (src/app/api/*)
  ├─ 1. Verify Auth (src/lib/supabase/server.ts)
  ├─ 2. Validate Input (src/lib/validators/*.ts)
  └─ 3. Execute Business Logic (src/services/*.service.ts)
        ├─► Supabase PostgreSQL (RLS enforced per auth.uid())
        └─► Google Gemini API (src/lib/gemini/client.ts)
```

## API Endpoints

All `/api/*` routes (except `/api/health`) require either a valid Supabase session cookie or an `Authorization: Bearer <access_token>` header:

- `GET /api/health` — Live database connectivity check
- `GET /api/dashboard` — Aggregated dashboard overview
- `GET, POST /api/tasks` · `GET, PATCH, DELETE /api/tasks/[id]` — Task CRUD
- `GET, POST /api/subjects` · `PATCH, DELETE /api/subjects/[id]` — Subject CRUD
- `GET, POST /api/topics` · `PATCH, DELETE /api/topics/[id]` — Topic CRUD
- `GET, POST /api/projects` · `PATCH, DELETE /api/projects/[id]` — Project CRUD
- `GET, POST /api/milestones` · `PATCH, DELETE /api/milestones/[id]` — Milestone CRUD
- `POST /api/ai` — Context-aware Gemini AI assistant
- `GET /auth/callback` — OAuth & email confirmation PKCE code exchange

## Local Setup

1. **Install dependencies:**
   ```bash
   cd campus-os
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env.local` and fill in your credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL="https://<your-project-ref>.supabase.co"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="sb_publishable_..."
   SUPABASE_SERVICE_ROLE_KEY="sb_secret_..."
   GEMINI_API_KEY="your_google_ai_studio_key"
   ```
   > **Note:** `NEXT_PUBLIC_SUPABASE_URL` must be your base Project URL (`https://<project-ref>.supabase.co`) without `/rest/v1/`.

3. **Run database migrations in Supabase SQL Editor:**
   Run in order:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_auth_rls.sql`

4. **Enable Auth Providers in Supabase:**
   - **Email:** Enabled under **Authentication → Providers → Email**.
   - **Google OAuth:** Enable **Google** under **Authentication → Providers** and add `http://localhost:3000/auth/callback` (and your Vercel URL `https://<your-app>.vercel.app/auth/callback`) to **Authentication → URL Configuration → Redirect URLs**.

5. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Verification Commands

```bash
npm run lint
npm run build
```

## Vercel Deployment

1. Push the repository to GitHub (`main` branch).
2. Import the repository in Vercel and set **Root Directory** to `campus-os`.
3. Add all 4 environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) in Vercel **Project Settings → Environment Variables**.
4. Deploy and copy your production URL (`https://<your-app>.vercel.app`).
5. In Supabase **Authentication → URL Configuration**, set **Site URL** to `https://<your-app>.vercel.app` and add `https://<your-app>.vercel.app/auth/callback` to **Redirect URLs**.
