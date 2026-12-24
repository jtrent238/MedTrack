# MedTrack — Milestone 20: Independent medication notes

This milestone adds a private notes area for each medication. Notes are stored in
a separate `public.medication_notes` table, not in `public.medications`, so
saving notes does not update medication details or create medication-change
timeline entries.

## Apply the migration

1. Back up your Supabase project.
2. Open the Supabase SQL Editor.
3. Run `supabase/milestone20_medication_notes.sql` after the previous migrations.
4. Confirm that `public.medications` has `id` and `user_id` columns and that
   `id` is the medication primary key.
5. Test with two separate user accounts: each should only be able to read and
   change their own medication notes.

The migration expects `public.medications.user_id` to identify the owner and
uses a cascading foreign key so deleting a medication deletes its notes.

## Use the feature

1. Sign in and open **Medications**.
2. Select **Notes** on a medication.
3. Add or edit up to 5,000 characters and select **Save notes**.
4. Select **Cancel** to close the editor without saving.

The editor loads the existing note for the selected medication. Notes are saved
through the authenticated Supabase client and protected by row-level security.

## Verify

- `node --check app.js`
- Create a medication and save notes.
- Reload the page and confirm the notes persist.
- Edit medication name/dose and confirm notes remain attached to the medication.
- Confirm notes changes do not add entries to the medication change timeline.
- Sign in as another user and confirm the first user's notes are inaccessible.
- Remove a medication and confirm its note is removed by the foreign-key cascade.

## Important limitations

- This package has not been tested against your live Supabase project.
- Review the migration against your actual schema and existing RLS/grants before
  applying it.
- This is a personal tracking feature, not a clinical record or medical advice.
  Do not enter information you are not comfortable storing in your Supabase
  project. Review your hosting, Supabase, privacy, security, and legal obligations
  before making the site publicly available.
