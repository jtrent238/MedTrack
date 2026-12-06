-- MedTrack Milestone 6: optional refill tracking fields.
-- Additive and safe to run once; existing medication data is preserved.
alter table public.medications
  add column if not exists quantity_remaining numeric(12,2)
    check (quantity_remaining is null or quantity_remaining >= 0),
  add column if not exists refill_threshold numeric(12,2)
    check (refill_threshold is null or refill_threshold >= 0),
  add column if not exists refill_by date;

create index if not exists medications_refill_by_idx
  on public.medications(user_id, refill_by)
  where refill_by is not null;
