# CAMPUS OS

A personal command-centre web application for managing college life, academic tasks, learning progress, personal projects, and context-aware AI study planning.

> The Next.js application lives inside [`campus-os/`](./campus-os). See [`campus-os/README.md`](./campus-os/README.md) for full API & setup details, [`LEARNING.md`](./LEARNING.md) for the milestone build log, and [`rules.md`](./rules.md) for project engineering guardrails.

---

## Key Features

* **Dashboard (`/`):** Live academic pulse KPIs, Mon–Sun weekly deadline calendar, task status donut chart, upcoming focus feed, and course/project progress snapshots.
* **Task Manager (`/tasks`):** Full-stack CRUD for assignments, reminders, and priorities with search, status/priority filters, and optional linking to Subjects & Projects.
* **Learning Tracker (`/learning`):** Organise courses into topics with study notes, completion checkboxes, and per-subject + overall syllabus progress bars.
* **Project Manager (`/projects`):** Track academic and personal projects with statuses, target dates, validated `http(s)://` links, and ordered milestones.
* **Context-Aware AI Assistant (`/assistant`):** Server-side Google Gemini integration (`@google/genai`) with four modes (**Explain**, **Summarize**, **Break Down Assignment**, **Study Plan**), inline `@` mentions for live Tasks/Subjects/Projects, drag-and-drop file attachments (`.pdf`, `.png`, `.jpg`, `.webp`, `.txt`, `.md`, `.csv`, `.json`, code files), grounded source badges, and one-click **Save Selected as Tasks** (auto-linked to Subjects/Projects).
* **Multi-User Auth & RLS:** Email/Password and Google OAuth via Supabase Auth, enforced with Next.js 16 Proxy (`src/proxy.ts`) + PostgreSQL Row Level Security (`user_id = auth.uid()`), plus `Authorization: Bearer <token>` support for the future Phase 2 Android client.

---

## Tech Stack

* **Frontend & Backend:** Next.js 16 (App Router, Turbopack, Route Handlers, Proxy), React 19, TypeScript
* **Styling & UI:** Tailwind CSS v4, `shadcn/ui` (`@base-ui/react`), Lucide Icons
* **Database & Auth:** Supabase (PostgreSQL, Row Level Security, `@supabase/ssr`)
* **Validation:** Zod
* **AI:** Google Gemini (`@google/genai`, `gemini-3.5-flash-lite`, server-side only)
* **Hosting:** Vercel

---

## Repository Structure

```text
CampusOS/
├── LEARNING.md                 # Milestone tracker & engineering notes
├── rules.md                    # Architecture, security, and workflow guardrails
├── README.md                   # Repository overview
└── campus-os/                  # Next.js 16 App Router application (Vercel Root Directory)
    ├── src/
    │   ├── proxy.ts            # Session cookie refresh & server-side auth redirects
    │   ├── app/                # Pages (/, /tasks, /learning, /projects, /assistant, /login) & /api/*
    │   ├── components/         # Feature UI & shadcn/ui primitives
    │   ├── lib/                # Supabase clients, Gemini client, Zod validators, helpers
    │   ├── services/           # Business logic & database/AI orchestration
    │   └── types/              # Database TypeScript interfaces
    └── supabase/migrations/    # 001_initial_schema.sql & 002_auth_rls.sql
```

---

## Quick Start

```bash
cd campus-os
npm install
cp .env.example .env.local   # Add your Supabase & Gemini credentials
```

1. Run `campus-os/supabase/migrations/001_initial_schema.sql` and `002_auth_rls.sql` (in order) in the **Supabase SQL Editor**.
2. Configure **Site URL** (`http://localhost:3000`) and **Redirect URLs** (`http://localhost:3000/auth/callback`) in **Supabase → Authentication → URL Configuration** (and enable Google OAuth if desired).
3. Start the dev server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Verification & Deployment

```bash
cd campus-os
npm run lint
npm run build
```

When deploying to **Vercel**, set the project **Root Directory** to `campus-os`, configure all 4 variables from `.env.example`, and add `https://<your-app>.vercel.app/auth/callback` to Supabase Redirect URLs.
