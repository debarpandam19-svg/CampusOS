# CAMPUS OS — Project Rules & Guardrails

**Purpose:** This file defines how the AI coding agent must work on CAMPUS OS. Any new or branched chat must read `rules.md` and `LEARNING.md` first before taking any action, so work continues seamlessly with zero lost context.

---

## 1. Project Goal & Roadmap
- **Phase 1 (Current — Web App, Milestones 1–8):** Build a polished, secure, responsive web command-centre using Next.js App Router, Tailwind CSS, shadcn/ui, Supabase PostgreSQL, and Gemini API, ready for Vercel deployment.
- **Phase 2 (Future — Android App, Milestones A1–A6):** Build the Android companion client using React Native + Expo + TypeScript + Expo Router + `@expo/ui/jetpack-compose` (Material 3) *only after* the web app is stable, deployed, and explicitly approved by the user.
- **Architecture Rule:** Keep business logic (`src/services/`), input validation (`src/lib/validators/`), database access (`src/lib/supabase/`), and AI calls (`src/lib/gemini/`) strictly separated from UI components (`src/components/`, `src/app/**/page.tsx`) so the Next.js `/api/*` backend can be reused directly by Android later. Always build mobile-first responsive layouts.

---

## 2. Stack & Simplicity Rules
- **Agreed Web Stack:** Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Supabase (PostgreSQL + Auth/RLS), Next.js Route Handlers, Google Gemini (`@google/genai`), Git/GitHub, Vercel.
- **Theme:** System toggle only for now.
- **No Unnecessary Complexity:** Do not introduce extra frameworks, overlapping UI libraries, separate Express servers, or premature abstractions without explaining why and getting approval first.
- **Modular Files:** Keep files focused with one clear responsibility per file.
- **Preserve Working Code:** Do not rewrite already-working components or files unnecessarily.

---

## 3. Coding, Security & Validation Standards
- **Secrets Stay Server-Side:** Never hardcode API keys, database credentials, or secrets in code, and never expose `SUPABASE_SERVICE_ROLE_KEY` or `GEMINI_API_KEY` to client components (`"use client"`). Always use `campus-os/.env.local` and verify `.env*` remains in `.gitignore`.
- **Validate All Inputs:** Validate and sanitize request payloads and form inputs with `zod` on the backend (and cleanly in the UI) before touching the database.
- **Honest Error Handling (No Fake Fixes):** Never silently ignore invalid input, swallow errors, fake passing checks, or claim something works without actually running and verifying it.
- **Free-Tier Awareness:** Design Gemini integration around free-tier limits; handle quota, rate-limit, timeout, and invalid response errors explicitly.

---

## 4. Workflow Rules (Mandatory)
- **Plan Before Coding:** Before creating or editing files for any new milestone or feature, present a concise plain-English plan (3–5 bullet points) and wait for user approval—unless the user explicitly instructs you to proceed right away. Ask clarifying questions instead of assuming.
- **Small, Testable Milestones:** Build one milestone at a time (currently Milestones 2 → 8 in order). Do not generate the entire application at once.
- **Teaching While Building:** Focus explanations on architecture, data flow (client vs. server), important functions, and practical debugging—without overwhelming line-by-line lectures.
- **Real Verification:** After every code change, run `npm run lint`, `npm run build`, and test the actual endpoint/page/feature to confirm it works without errors.
- **Debugging Protocol:** When something breaks: (1) Observe, (2) Reproduce, (3) Diagnose from actual logs/network/code, (4) Explain root cause, (5) Propose smallest fix, (6) Implement after approval, (7) Re-verify.
- **End-of-Task Summary:** End every completed task with a clear summary of what changed, which files were created/modified, client vs. server execution, and exact manual steps to test it.

---

## 5. Continuity & Branched-Chat Protocol
When starting or branching into a new chat:
1. **Read First:** Read `rules.md` and `LEARNING.md` before inspecting other files or making any edits.
2. **Check Current State:** Check the **Checkpoint List** in `LEARNING.md` and inspect `git status` / relevant files to confirm what is already implemented.
3. **Resume Cleanly:** Pick up directly from the next unchecked step in `LEARNING.md` without restarting the project discussion or repeating settled decisions.
4. **Keep `LEARNING.md` Current:** After every completed step or milestone, update `LEARNING.md` with what was done, files touched, key concepts learned, and how to test/reproduce it.
