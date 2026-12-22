-- MedTrack Milestone 19: optional reasons attached to medication-change events.
-- Apply after milestone18_change_history.sql. Review your schema before running.

alter table public.medications
  add column if not exists last_change_reason text;

alter table public.medication_change_history
  add column if not exists change_reason text;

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
      old_schedule, new_schedule, old_usual_time, new_usual_time,
      change_reason
    ) values (
      new.user_id, new.id, now(),
      old.name, new.name, old.dose, new.dose,
      old.schedule, new.schedule,
      old.usual_time::text, new.usual_time::text,
      nullif(btrim(new.last_change_reason), '')
    );
  end if;
  return new;
end;
$$;
