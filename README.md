# CAMPUS OS

### Your college life. One command centre.

[![Live
Demo](https://img.shields.io/badge/Live%20Demo-Open%20CAMPUS%20OS-2563eb?style=for-the-badge)](https://campus-os-wheat-three.vercel.app)

CAMPUS OS is a personal productivity platform designed to bring the
moving parts of college life into one place. It brings together academic
tasks, learning progress, personal projects, and an AI assistant in a
single workspace.

**Live application:** https://campus-os-wheat-three.vercel.app

> The deployed application currently requires an account to access its
> main features.

------------------------------------------------------------------------

## Overview

College life often spreads information across notes, to-do lists,
calendars, documents, and project boards. CAMPUS OS aims to provide one
organised workspace for managing that activity.

The project is being developed as a full-stack application, with a web
client first and an Android client planned as a later phase. Both
clients are intended to use the same backend, database, authentication,
and AI services.

## Features

  -----------------------------------------------------------------------
  Module                              Purpose
  ----------------------------------- -----------------------------------
  **Dashboard**                       A central overview of today's work,
                                      upcoming deadlines, pending tasks,
                                      and progress

  **Task Manager**                    Create, organise, prioritise, and
                                      track academic and personal tasks

  **Learning Tracker**                Organise subjects and topics,
                                      record learning progress, and keep
                                      related notes or resources

  **Project Manager**                 Track projects, milestones,
                                      progress, notes, and useful links

  **AI Assistant**                    Get help explaining concepts,
                                      summarising material, breaking down
                                      assignments, and planning study
                                      work
  -----------------------------------------------------------------------

### AI assistant

The assistant is intended to support workflows such as:

-   **Explain:** make a difficult concept easier to understand.
-   **Summarise:** turn supplied learning material into concise notes.
-   **Break down assignments:** divide a larger assignment into
    manageable steps.
-   **Study planning:** help organise topics and study tasks.
-   **Use app context:** work with relevant tasks, subjects, and
    projects when that context is made available to the assistant.

AI requests are routed through the server so that the Gemini API key is
not exposed in the browser or mobile application.

## Technology

  Layer                    Technology
  ------------------------ -----------------------------------
  Web framework            Next.js 16 App Router
  UI library               React 19
  Language                 TypeScript
  Styling                  Tailwind CSS v4
  UI components            shadcn/ui with Base UI
  Icons                    Lucide
  Backend                  Next.js Route Handlers
  Database                 Supabase PostgreSQL
  Authentication           Supabase Auth
  Server-side validation   Zod
  AI integration           Google Gemini via `@google/genai`
  Deployment               Vercel
  Version control          Git and GitHub

## Architecture

The web application follows a Next.js full-stack architecture. The
browser handles the user interface, while server-side Route Handlers
validate requests and communicate with Supabase or Gemini.

``` text
                    ┌─────────────────────┐
                    │       User          │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │   Next.js / React   │
                    │    Web interface    │
                    └──────────┬──────────┘
                               │ HTTP requests
                               ▼
                    ┌─────────────────────┐
                    │ Next.js Route       │
                    │ Handlers (API)      │
                    └──────┬────────┬─────┘
                           │        │
                 ┌─────────▼───┐  ┌─▼────────────┐
                 │  Supabase  │  │ Gemini API   │
                 │ PostgreSQL │  │ (server-side)│
                 └────────────┘  └──────────────┘
```

The planned Android application will connect to the same backend rather
than maintaining a separate database or duplicating business logic.

## Repository structure

The repository keeps project-level documentation separate from the
Next.js application.

``` text
CampusOS/
├── README.md
├── LEARNING.md
├── rules.md
└── campus-os/
    ├── src/
    ├── public/
    ├── supabase/
    │   └── migrations/
    ├── package.json
    └── ...
```

The exact contents of `src/` may evolve as the application develops.

## Getting started

### Prerequisites

-   Node.js (use a currently supported LTS release)
-   npm
-   A Supabase project
-   A Google AI Studio API key for Gemini features

### 1. Clone the repository

``` bash
git clone https://github.com/debarpandam19-svg/CampusOS.git
cd CampusOS/campus-os
```

### 2. Install dependencies

``` bash
npm install
```

### 3. Configure environment variables

Create a local environment file from the example:

``` bash
cp .env.example .env.local
```

Add the values required by the project. Keep secret keys in
`.env.local`; never commit this file.

Typical configuration includes the Supabase project URL and keys, plus
the Gemini API key. Use the exact variable names documented in
`campus-os/.env.example`.

### 4. Set up the database

Run the SQL migration files in your Supabase project's SQL Editor, in
the order supplied by the repository:

1.  `supabase/migrations/001_initial_schema.sql`
2.  `supabase/migrations/002_auth_rls.sql`

These migrations establish the application schema and the configured
row-level security policies. Review the migration files before applying
them to an existing database.

### 5. Configure authentication

In the Supabase dashboard, configure the local development site URL and
the authentication callback URL:

``` text
Site URL:      http://localhost:3000
Redirect URL:  http://localhost:3000/auth/callback
```

Enable Google OAuth in Supabase only if you have configured its provider
credentials.

### 6. Run the development server

``` bash
npm run dev
```

Open http://localhost:3000 in your browser.

## Useful commands

Run these from the `campus-os/` directory.

  Command           What it does
  ----------------- ---------------------------------------------
  `npm install`     Installs dependencies listed by the project
  `npm run dev`     Starts the local development server
  `npm run lint`    Runs the project's lint checks
  `npm run build`   Creates a production build

## Deployment

The web application is deployed on Vercel.

**Live demo:** [Open CAMPUS
OS](https://campus-os-wheat-three.vercel.app)

When configuring the Vercel project, set the Root Directory to:

``` text
campus-os
```

Add the required environment variables in Vercel's project settings.
Configure the production authentication callback URL in Supabase to
match the deployed domain and callback route.

After deployment, verify the production build, authentication flow,
database access, and server-side AI requests. A successful deployment
does not by itself confirm that every integration is configured
correctly.

## Security

Security is part of the application architecture, not an afterthought.

-   Keep Gemini and other secret API keys on the server.
-   Do not expose Supabase service-role credentials in client-side code.
-   Validate incoming API data on the server.
-   Use Supabase Row Level Security to restrict records to their owners.
-   Treat requests from web and future mobile clients as untrusted until
    authenticated and authorised.
-   Keep local environment files and secrets out of Git.

## Roadmap

The project is being developed in stages:

-   [x] Establish the web application and deploy it.
-   [ ] Complete and verify the core task, learning, and project
    workflows.
-   [ ] Connect and verify persistent Supabase-backed data.
-   [ ] Complete the server-side Gemini assistant workflows.
-   [ ] Test authentication and user-level data isolation.
-   [ ] Improve error handling, accessibility, and responsive behaviour.
-   [ ] Build the Android client using React Native and Expo.
-   [ ] Integrate Jetpack Compose Material 3 components through Expo UI
    where supported.
-   [ ] Connect the Android client to the existing backend and database.

The roadmap reflects intended work; unchecked items should not be
interpreted as completed features.

## Project direction

CAMPUS OS is both a practical product and a learning project. Its
development focuses on understanding how a modern application works end
to end: user interfaces, APIs, databases, authentication, AI
integrations, testing, version control, and deployment.

The long-term goal is to maintain one coherent product across web and
Android, sharing backend services and user data.

## License

No license has been specified yet. Unless a license is added to this
repository, all rights remain with the copyright holder and reuse is not
automatically granted.