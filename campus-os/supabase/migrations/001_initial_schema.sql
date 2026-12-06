-- CAMPUS OS: Initial PostgreSQL Schema (Milestone 2)
-- Run this script in your Supabase Dashboard -> SQL Editor -> New Query.

-- Enable pgcrypto if not already enabled (for gen_random_uuid)
create extension if not exists "pgcrypto";

-- Shared trigger function to automatically keep updated_at current
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Subjects (Learning Tracker)
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text,
  color text not null default '#6366f1',
  created_at timestamptz not null default now()
);

-- 2. Topics (Belong to a Subject; deleted if Subject is deleted)
create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null,
  notes text,
  is_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_topics_subject_id on public.topics(subject_id);

drop trigger if exists trg_topics_updated_at on public.topics;
create trigger trg_topics_updated_at
  before update on public.topics
  for each row execute function public.set_updated_at();

-- 3. Projects (Project Manager)
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  status text not null default 'planning'
    check (status in ('planning', 'in_progress', 'completed', 'on_hold')),
  target_date date,
  links text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- 4. Milestones (Belong to a Project; deleted if Project is deleted)
create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  is_completed boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_milestones_project_id on public.milestones(project_id);

-- 5. Tasks (Task Manager; optionally linked to a Subject or Project)
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  status text not null default 'pending'
    check (status in ('pending', 'in_progress', 'completed')),
  category text not null default 'general'
    check (category in ('assignment', 'reminder', 'general')),
  due_date timestamptz,
  subject_id uuid references public.subjects(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_status on public.tasks(status);
create index if not exists idx_tasks_due_date on public.tasks(due_date);
create index if not exists idx_tasks_subject_id on public.tasks(subject_id);
create index if not exists idx_tasks_project_id on public.tasks(project_id);

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- Security Guardrail (until Milestone 8 adds Auth + user_id policies):
-- Enabling RLS with no public policies blocks direct client access via the
-- publishable/anon key, while our Next.js server routes use the secret key.
alter table public.subjects enable row level security;
alter table public.topics enable row level security;
alter table public.projects enable row level security;
alter table public.milestones enable row level security;
alter table public.tasks enable row level security;

-- Grant server-side service_role access to the schema and all 5 tables
grant usage on schema public to service_role;
grant all on table
  public.subjects,
  public.topics,
  public.projects,
  public.milestones,
  public.tasks
to service_role;
