# MedTrack — Milestone 17: Historical medication snapshots

This milestone preserves medication details as they were entered when a user marks a medication as taken.

## Changes
- New check-offs store `medication_name_snapshot`, `dose_snapshot`, and `schedule_snapshot`.
- History report CSV export prefers the saved snapshot fields.
- Existing rows remain valid; when snapshot fields are NULL, exports fall back to the current medication record.
- No historical backfill is performed because the old values cannot be reconstructed reliably.

## Apply the database migration
1. Back up your Supabase project.
2. Open the Supabase SQL Editor.
3. Review and run `supabase/milestone17_history_snapshots.sql`.
4. Deploy the updated site files from this ZIP.

No service-role key is needed in the browser. Keep all Supabase secret/service-role keys server-side.

## Test with a disposable account
1. Create a test medication with a distinctive name, dose, and schedule.
2. Mark it taken.
3. Edit the medication's name, dose, and schedule.
4. Run a history report for the check-off date and export CSV.
5. Confirm that the check-off shows the original saved values in the CSV.
6. Create a new check-off and verify the new values are stored.
7. Confirm older records without snapshots still appear using the fallback.

## Important limitations
- This records the app's medication details at check-off time; it does not verify ingestion or clinical adherence.
- Older logs are not backfilled and may show current medication details in exports.
- This change has not been tested against your live Supabase project. Confirm your table names, column permissions, RLS, and deployment behavior before public release.
- MedTrack is a self-tracking tool, not medical advice or a clinically validated medical device.
