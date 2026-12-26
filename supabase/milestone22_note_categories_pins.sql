-- MedTrack Milestone 22: categories and pinned notes.
-- Apply after milestone20_medication_notes.sql.
alter table public.medication_notes
  add column if not exists category text not null default 'General',
  add column if not exists is_pinned boolean not null default false;

alter table public.medication_notes
  drop constraint if exists medication_notes_category_allowed;

alter table public.medication_notes
  add constraint medication_notes_category_allowed
  check (category in ('General','Questions','Side effects','Appointments','Refills'));

create index if not exists medication_notes_pinned_updated_idx
  on public.medication_notes(user_id, is_pinned desc, updated_at desc);
