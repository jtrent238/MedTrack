-- MedTrack Milestone 17: preserve medication details at check-off time.
-- Review your existing schema before applying. Existing rows remain NULL and
-- are displayed using current medication details as a backward-compatible fallback.

alter table public.medication_logs
  add column if not exists medication_name_snapshot text,
  add column if not exists dose_snapshot text,
  add column if not exists schedule_snapshot text;

comment on column public.medication_logs.medication_name_snapshot is
  'Medication name copied from the user-owned medication record when the check-off was created.';
comment on column public.medication_logs.dose_snapshot is
  'Dose copied from the medication record when the check-off was created.';
comment on column public.medication_logs.schedule_snapshot is
  'Schedule copied from the medication record when the check-off was created.';

-- No backfill is attempted: current medication details cannot reliably prove
-- what the user had entered at the time of older check-offs.
