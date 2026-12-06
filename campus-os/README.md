# CAMPUS OS

A personal command-centre web application for managing college life, academic tasks, learning progress, personal projects, and AI-assisted study planning.

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **UI:** React 19, Tailwind CSS v4, shadcn/ui, Lucide Icons
- **Database & Auth:** Supabase (PostgreSQL, Row Level Security, Email/Password + Google OAuth)
- **Validation:** Zod
- **AI:** Google Gemini API (`@google/genai`, server-side only)
- **Deployment:** Vercel

## Core Modules

- **Dashboard (`/`):** Live KPI overview, upcoming deadlines, subject progress, and active projects.
- **Task Manager (`/tasks`):** Full-stack CRUD for assignments, reminders, and priorities.
- **Learning Tracker (`/learning`):** Organise subjects into topics with notes and progress bars.
- **Project Manager (`/projects`):** Track projects, target dates, resource links, and ordered milestones.
- **AI Assistant (`/assistant`):** Explain concepts, summarise notes, break assignments into tasks, and plan study time using your CAMPUS OS data.

## Architecture

```text
Browser / Mobile Client
  │  (Cookies on Web | Authorization: Bearer <token> on Android)
  ▼
Next.js Route Handlers (src/app/api/*)
  ├─ 1. Verify Auth (src/lib/supabase/server.ts)
  ├─ 2. Validate Input (src/lib/validators/*.ts)
  └─ 3. Execute Business Logic (src/services/*.service.ts)
        ├─► Supabase PostgreSQL (RLS enforced per user)
        └─► Google Gemini API (src/lib/gemini/client.ts)
```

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

3. **Run database migrations in Supabase SQL Editor:**
   Run in order:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_auth_rls.sql`

4. **Enable Auth Providers in Supabase:**
   - **Email:** Enabled by default under **Authentication → Providers → Email**.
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

## Vercel Deployment (When Ready)

1. Push the repository to GitHub.
2. Import the repository in Vercel and set **Root Directory** to `campus-os`.
3. Add all 4 environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) in Vercel **Project Settings → Environment Variables**.
4. Add your production callback URL (`https://<your-app>.vercel.app/auth/callback`) in Supabase **Authentication → URL Configuration**.
