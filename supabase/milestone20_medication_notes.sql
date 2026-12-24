-- MedTrack Milestone 20: private notes stored independently per medication.
-- Apply after the earlier MedTrack migrations. Review table/column names against
-- your live schema before applying to a production project.

create table if not exists public.medication_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  medication_id uuid not null references public.medications(id) on delete cascade,
  notes text not null default '',
  updated_at timestamptz not null default now(),
  constraint medication_notes_one_per_medication unique (medication_id),
  constraint medication_notes_length check (char_length(notes) <= 5000)
);

create index if not exists medication_notes_user_id_idx
  on public.medication_notes(user_id);

alter table public.medication_notes enable row level security;

revoke all on table public.medication_notes from anon;
grant select, insert, update, delete on table public.medication_notes to authenticated;

drop policy if exists "Users can read their own medication notes" on public.medication_notes;
create policy "Users can read their own medication notes"
  on public.medication_notes for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create notes for their own medications" on public.medication_notes;
create policy "Users can create notes for their own medications"
  on public.medication_notes for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.medications m
      where m.id = medication_id and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can update their own medication notes" on public.medication_notes;
create policy "Users can update their own medication notes"
  on public.medication_notes for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.medications m
      where m.id = medication_id and m.user_id = (select auth.uid())
    )
  );

drop policy if exists "Users can delete their own medication notes" on public.medication_notes;
create policy "Users can delete their own medication notes"
  on public.medication_notes for delete to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.set_medication_notes_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists medication_notes_set_updated_at on public.medication_notes;
create trigger medication_notes_set_updated_at
before update on public.medication_notes
for each row execute function public.set_medication_notes_updated_at();
