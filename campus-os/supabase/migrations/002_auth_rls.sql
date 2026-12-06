-- CAMPUS OS: Multi-User Auth & Row Level Security (Milestone 8)
-- Run this script in Supabase Dashboard -> SQL Editor -> New Query.

-- 1. Add user_id ownership columns (defaults to auth.uid() on insert)
alter table public.subjects
  add column if not exists user_id uuid not null default auth.uid()
  references auth.users(id) on delete cascade;

alter table public.projects
  add column if not exists user_id uuid not null default auth.uid()
  references auth.users(id) on delete cascade;

alter table public.tasks
  add column if not exists user_id uuid not null default auth.uid()
  references auth.users(id) on delete cascade;

create index if not exists idx_subjects_user_id on public.subjects(user_id);
create index if not exists idx_projects_user_id on public.projects(user_id);
create index if not exists idx_tasks_user_id on public.tasks(user_id);

-- 2. Grant authenticated users table privileges (RLS policies still restrict rows)
grant usage on schema public to authenticated;
grant select, insert, update, delete on table
  public.subjects,
  public.topics,
  public.projects,
  public.milestones,
  public.tasks
to authenticated;

-- 3. Subjects RLS policies
drop policy if exists "subjects_select_own" on public.subjects;
create policy "subjects_select_own"
  on public.subjects for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "subjects_insert_own" on public.subjects;
create policy "subjects_insert_own"
  on public.subjects for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "subjects_update_own" on public.subjects;
create policy "subjects_update_own"
  on public.subjects for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "subjects_delete_own" on public.subjects;
create policy "subjects_delete_own"
  on public.subjects for delete
  to authenticated
  using (user_id = auth.uid());

-- 4. Topics RLS policies (ownership inherited from parent subject)
drop policy if exists "topics_select_own" on public.topics;
create policy "topics_select_own"
  on public.topics for select
  to authenticated
  using (
    exists (
      select 1 from public.subjects s
      where s.id = topics.subject_id and s.user_id = auth.uid()
    )
  );

drop policy if exists "topics_insert_own" on public.topics;
create policy "topics_insert_own"
  on public.topics for insert
  to authenticated
  with check (
    exists (
      select 1 from public.subjects s
      where s.id = topics.subject_id and s.user_id = auth.uid()
    )
  );

drop policy if exists "topics_update_own" on public.topics;
create policy "topics_update_own"
  on public.topics for update
  to authenticated
  using (
    exists (
      select 1 from public.subjects s
      where s.id = topics.subject_id and s.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.subjects s
      where s.id = topics.subject_id and s.user_id = auth.uid()
    )
  );

drop policy if exists "topics_delete_own" on public.topics;
create policy "topics_delete_own"
  on public.topics for delete
  to authenticated
  using (
    exists (
      select 1 from public.subjects s
      where s.id = topics.subject_id and s.user_id = auth.uid()
    )
  );

-- 5. Projects RLS policies
drop policy if exists "projects_select_own" on public.projects;
create policy "projects_select_own"
  on public.projects for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "projects_insert_own" on public.projects;
create policy "projects_insert_own"
  on public.projects for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "projects_update_own" on public.projects;
create policy "projects_update_own"
  on public.projects for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "projects_delete_own" on public.projects;
create policy "projects_delete_own"
  on public.projects for delete
  to authenticated
  using (user_id = auth.uid());

-- 6. Milestones RLS policies (ownership inherited from parent project)
drop policy if exists "milestones_select_own" on public.milestones;
create policy "milestones_select_own"
  on public.milestones for select
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = milestones.project_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "milestones_insert_own" on public.milestones;
create policy "milestones_insert_own"
  on public.milestones for insert
  to authenticated
  with check (
    exists (
      select 1 from public.projects p
      where p.id = milestones.project_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "milestones_update_own" on public.milestones;
create policy "milestones_update_own"
  on public.milestones for update
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = milestones.project_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projects p
      where p.id = milestones.project_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "milestones_delete_own" on public.milestones;
create policy "milestones_delete_own"
  on public.milestones for delete
  to authenticated
  using (
    exists (
      select 1 from public.projects p
      where p.id = milestones.project_id and p.user_id = auth.uid()
    )
  );

-- 7. Tasks RLS policies (also ensures linked subject_id/project_id belong to user)
drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own"
  on public.tasks for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own"
  on public.tasks for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and (
      subject_id is null
      or exists (
        select 1 from public.subjects s
        where s.id = tasks.subject_id and s.user_id = auth.uid()
      )
    )
    and (
      project_id is null
      or exists (
        select 1 from public.projects p
        where p.id = tasks.project_id and p.user_id = auth.uid()
      )
    )
  );

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own"
  on public.tasks for update
  to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and (
      subject_id is null
      or exists (
        select 1 from public.subjects s
        where s.id = tasks.subject_id and s.user_id = auth.uid()
      )
    )
    and (
      project_id is null
      or exists (
        select 1 from public.projects p
        where p.id = tasks.project_id and p.user_id = auth.uid()
      )
    )
  );

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own"
  on public.tasks for delete
  to authenticated
  using (user_id = auth.uid());
