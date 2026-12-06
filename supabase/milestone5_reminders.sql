-- MedTrack Milestone 5: per-user daily email reminder schedules.
-- Additive migration: does not modify existing medication or medication_logs tables.

create table if not exists public.medication_reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  medication_id uuid not null references public.medications(id) on delete cascade,
  reminder_time time not null,
  timezone text not null default 'America/New_York',
  enabled boolean not null default true,
  last_sent_on date,
  created_at timestamptz not null default now(),
  constraint medication_reminders_timezone_not_empty check (char_length(timezone) between 1 and 80),
  constraint medication_reminders_one_per_medication_time unique (medication_id, reminder_time)
);

create index if not exists medication_reminders_due_idx
  on public.medication_reminders(enabled, reminder_time)
  where enabled = true;
create index if not exists medication_reminders_user_idx
  on public.medication_reminders(user_id);

alter table public.medication_reminders enable row level security;
revoke all on table public.medication_reminders from anon, authenticated;
grant select, insert, update, delete on table public.medication_reminders to authenticated;

drop policy if exists "reminders_select_own" on public.medication_reminders;
create policy "reminders_select_own" on public.medication_reminders
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "reminders_insert_own" on public.medication_reminders;
create policy "reminders_insert_own" on public.medication_reminders
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.medications m
      where m.id = medication_id and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "reminders_update_own" on public.medication_reminders;
create policy "reminders_update_own" on public.medication_reminders
  for update to authenticated using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.medications m
      where m.id = medication_id and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "reminders_delete_own" on public.medication_reminders;
create policy "reminders_delete_own" on public.medication_reminders
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Optional Supabase-managed cron setup. Requires pg_cron, pg_net, Vault,
-- and a Vault secret named medtrack_reminder_cron_secret.
-- Replace YOUR_PROJECT_REF before running this section.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

select cron.unschedule(jobid)
from cron.job
where jobname = 'medtrack-send-reminders';

select cron.schedule(
  'medtrack-send-reminders',
  '* * * * *',
  $$
  select net.http_post(
    url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-medtrack-cron-secret',
      (select decrypted_secret
       from vault.decrypted_secrets
       where name = 'medtrack_reminder_cron_secret'
       limit 1)
    ),
    body := jsonb_build_object('source', 'supabase-cron')
  );
  $$
);
