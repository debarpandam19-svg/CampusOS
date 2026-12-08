-- CAMPUS OS: User Preferences & Settings (Option A)
-- Run this script in Supabase Dashboard -> SQL Editor -> New Query.

create table if not exists public.user_preferences (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text,
  color_mode text not null default 'system'
    check (color_mode in ('light', 'dark', 'system')),
  theme_id text not null default 'emerald'
    check (theme_id in ('emerald', 'ocean', 'lavender', 'amber', 'graphite')),
  week_starts_on text not null default 'monday'
    check (week_starts_on in ('monday', 'sunday')),
  time_format text not null default 'system'
    check (time_format in ('system', '12h', '24h')),
  default_ai_mode text not null default 'explain'
    check (default_ai_mode in ('explain', 'summarize', 'breakdown', 'study_plan')),
  ai_include_overview boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

alter table public.user_preferences enable row level security;

grant all on table public.user_preferences to service_role;
grant select, insert, update, delete on table public.user_preferences to authenticated;

drop policy if exists "user_preferences_select_own" on public.user_preferences;
create policy "user_preferences_select_own"
  on public.user_preferences for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "user_preferences_insert_own" on public.user_preferences;
create policy "user_preferences_insert_own"
  on public.user_preferences for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "user_preferences_update_own" on public.user_preferences;
create policy "user_preferences_update_own"
  on public.user_preferences for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "user_preferences_delete_own" on public.user_preferences;
create policy "user_preferences_delete_own"
  on public.user_preferences for delete
  to authenticated
  using (user_id = auth.uid());
