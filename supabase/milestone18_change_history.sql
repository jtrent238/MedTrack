-- MedTrack Milestone 18: medication change history.
-- Review schema and existing RLS policies before applying.

create table if not exists public.medication_change_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  medication_id uuid not null references public.medications(id) on delete cascade,
  changed_at timestamptz not null default now(),
  old_name text,
  new_name text,
  old_dose text,
  new_dose text,
  old_schedule text,
  new_schedule text,
  old_usual_time text,
  new_usual_time text
);

alter table public.medication_change_history enable row level security;
revoke all on public.medication_change_history from anon;
grant select, insert on public.medication_change_history to authenticated;

drop policy if exists "Users can read own medication change history"
  on public.medication_change_history;
create policy "Users can read own medication change history"
  on public.medication_change_history
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert own medication change history"
  on public.medication_change_history;
create policy "Users can insert own medication change history"
  on public.medication_change_history
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create or replace function public.record_medication_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if (old.name, old.dose, old.schedule, old.usual_time)
     is distinct from
     (new.name, new.dose, new.schedule, new.usual_time) then
    insert into public.medication_change_history (
      user_id, medication_id, changed_at,
      old_name, new_name, old_dose, new_dose,
      old_schedule, new_schedule, old_usual_time, new_usual_time
    ) values (
      new.user_id, new.id, now(),
      old.name, new.name, old.dose, new.dose,
      old.schedule, new.schedule,
      old.usual_time::text, new.usual_time::text
    );
  end if;
  return new;
end;
$$;

drop trigger if exists medication_change_history_trigger on public.medications;
create trigger medication_change_history_trigger
after update on public.medications
for each row execute function public.record_medication_change();
