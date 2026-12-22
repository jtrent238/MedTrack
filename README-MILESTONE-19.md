# MedTrack — Milestone 19: medication change reasons

This milestone adds an optional reason field when editing a medication and
stores that reason alongside the matching medication change timeline entry.

## Apply the database migration

In the Supabase SQL Editor, run `supabase/milestone19_change_reasons.sql`
**after** `milestone18_change_history.sql` and after the earlier migrations
required by your project. Review the SQL against your actual schema and policies
before applying it.

The migration adds:
- `medications.last_change_reason` — the latest optional reason submitted when
  editing that medication.
- `medication_change_history.change_reason` — a copy saved with each qualifying
  timeline event.

## Deploy the website

Deploy the updated `index.html` and `app.js` with the rest of your existing
Milestone 18 project. Keep your existing Supabase URL and publishable key
configuration. Never put a Supabase service-role key in browser code.

## Test

1. Sign in with a test account and open an existing medication for editing.
2. Change its dose or schedule and enter a short reason.
3. Save, then load the medication change timeline.
4. Confirm the timeline entry shows the old/new values and the reason.
5. Edit a medication without changing its name, dose, schedule, or usual time.
   No timeline event is expected for a reason-only edit.
6. Test with two separate accounts and confirm each sees only their own data.

## Important behavior and limitations

- The reason is optional and limited to 500 characters in the browser UI.
- A timeline entry is created only when one of the tracked fields (name, dose,
  schedule, usual time) changes. A reason-only change does not create an event.
- The medication row retains the latest submitted reason; the timeline stores
  the reason associated with each tracked change.
- Existing timeline rows are not backfilled.
- This package has passed local source checks only. The migration and workflow
  have not been tested against your live Supabase project.
- MedTrack is a personal tracking tool, not medical advice or a clinically
  validated medical device. Verify medication changes with a qualified
  healthcare professional.
