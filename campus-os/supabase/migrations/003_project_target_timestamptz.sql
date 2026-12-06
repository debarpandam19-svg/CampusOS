-- CAMPUS OS: Support date + time on Project target deadlines
-- Run this script in your Supabase Dashboard -> SQL Editor -> New Query.

alter table public.projects
  alter column target_date type timestamptz
  using (
    case
      when target_date is null then null
      else (target_date::text || ' 23:59:00')::timestamp at time zone 'UTC'
    end
  );

create index if not exists idx_projects_target_date on public.projects(target_date);
