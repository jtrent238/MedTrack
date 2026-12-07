-- MedTrack Milestone 11: row-level security hardening.
-- Run in Supabase Dashboard > SQL Editor while signed in as project owner.
-- Assumes medications and medication_logs have user_id UUID columns, as used by app.js.

begin;

-- Medication records: every operation is restricted to the signed-in owner.
alter table public.medications enable row level security;
revoke all on table public.medications from anon;
grant select, insert, update, delete on table public.medications to authenticated;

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

-- Check-off history: same ownership boundary.
alter table public.medication_logs enable row level security;
revoke all on table public.medication_logs from anon;
grant select, insert, update, delete on table public.medication_logs to authenticated;

drop policy if exists "medication_logs_select_own" on public.medication_logs;
create policy "medication_logs_select_own" on public.medication_logs
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "medication_logs_insert_own" on public.medication_logs;
create policy "medication_logs_insert_own" on public.medication_logs
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.medications m
      where m.id = medication_id and m.user_id = (select auth.uid())
    )
  );
drop policy if exists "medication_logs_update_own" on public.medication_logs;
create policy "medication_logs_update_own" on public.medication_logs
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.medications m
      where m.id = medication_id and m.user_id = (select auth.uid())
    )
  );
drop policy if exists "medication_logs_delete_own" on public.medication_logs;
create policy "medication_logs_delete_own" on public.medication_logs
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Profiles and reminders already have owner policies in Milestones 5 and 7.
-- This migration intentionally does not remove or weaken those policies.

commit;
