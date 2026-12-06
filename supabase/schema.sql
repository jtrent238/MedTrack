-- MedTrack public-account starter schema.
-- Run in Supabase SQL Editor. Every table exposed to the browser has RLS enabled.

create table if not exists public.medications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  dose text check (dose is null or char_length(dose) <= 100),
  schedule text check (schedule is null or char_length(schedule) <= 120),
  usual_time time,
  created_at timestamptz not null default now()
);

create index if not exists medications_user_id_idx
  on public.medications(user_id);

create table if not exists public.medication_logs (
  id uuid primary key default gen_random_uuid(),
  medication_id uuid not null references public.medications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  taken_on date not null,
  created_at timestamptz not null default now(),
  constraint medication_logs_one_per_day unique (medication_id, taken_on)
);

create index if not exists medication_logs_user_date_idx
  on public.medication_logs(user_id, taken_on);

alter table public.medications enable row level security;
alter table public.medication_logs enable row level security;

revoke all on table public.medications from anon, authenticated;
revoke all on table public.medication_logs from anon, authenticated;
grant select, insert, update, delete on table public.medications to authenticated;
grant select, insert, update, delete on table public.medication_logs to authenticated;

-- Medication rows: only the owner can read, create, update, or delete.
drop policy if exists "medications_select_own" on public.medications;
create policy "medications_select_own" on public.medications
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "medications_insert_own" on public.medications;
create policy "medications_insert_own" on public.medications
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "medications_update_own" on public.medications;
create policy "medications_update_own" on public.medications
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "medications_delete_own" on public.medications;
create policy "medications_delete_own" on public.medications
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Check-off rows: only the owner can access them, and the referenced
-- medication must also belong to that same signed-in user.
drop policy if exists "logs_select_own" on public.medication_logs;
create policy "logs_select_own" on public.medication_logs
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "logs_insert_own" on public.medication_logs;
create policy "logs_insert_own" on public.medication_logs
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.medications m
      where m.id = medication_id and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "logs_update_own" on public.medication_logs;
create policy "logs_update_own" on public.medication_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.medications m
      where m.id = medication_id and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "logs_delete_own" on public.medication_logs;
create policy "logs_delete_own" on public.medication_logs
  for delete to authenticated using ((select auth.uid()) = user_id);
