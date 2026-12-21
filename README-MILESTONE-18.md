# MedTrack — Milestone 18: Medication change timeline

## What's included
- A timeline section with a medication filter.
- A database trigger that records changes to medication name, dose, schedule, and usual time.
- Timeline rows retain old and new values and a timestamp.
- Audit rows are written in the same database transaction as the medication update.

## Install
1. Back up your Supabase project.
2. Review `supabase/milestone18_change_history.sql` against your schema.
3. Run the migration in the Supabase SQL Editor.
4. Deploy the updated website files from this ZIP.
5. Sign in, edit a medication, then open Medication change timeline and load the timeline.

## Schema assumptions
- `public.medications` has `id` (uuid), `user_id` (uuid), `name`, `dose`, `schedule`, and `usual_time`.
- `usual_time` can be cast to text (for example, a PostgreSQL `time` column).
- `auth.users.id` is the user identifier.
- Existing medication RLS restricts updates to the signed-in user's own rows.
- The trigger is SECURITY INVOKER. The migration grants authenticated users INSERT on the audit table with an own-user RLS check; no update/delete policy is created. Review this privilege model against your project before applying.

## Limits and privacy
- Only name, dose, schedule, and usual time are tracked; refill fields are not audited.
- Up to 500 recent events are displayed.
- Deleting a medication cascades to its change history; deleting a user also removes their history.
- Changes made before this migration cannot be reconstructed.
- This has not been tested against your live Supabase project. Validate migration, trigger behavior, RLS, and user isolation with disposable accounts before public deployment.
- The app records user-entered changes; it does not validate prescriptions or provide medical advice.
