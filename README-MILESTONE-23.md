# MedTrack — Milestone 23: private medication-note attachments

This milestone adds private file attachments to each medication's notes.

## Included

- Upload, list, download, and delete attachments from the medication-notes editor.
- Private Supabase Storage bucket; no public URLs are created.
- Per-user Storage object policies and database row-level security.
- Allowed file types: PDF, PNG, JPEG, and plain text.
- Maximum file size: 5 MB per file.
- Removing a medication first attempts to remove its stored attachments. If Storage cleanup fails, the medication deletion is stopped.

## Apply the Supabase migration

1. Back up the Supabase project.
2. Open the Supabase SQL Editor.
3. Run `supabase/milestone23_note_attachments.sql` after the Milestone 20 and 22 migrations.
4. Deploy the updated `index.html`, `app.js`, and `styles.css`.

The SQL creates or configures the **private** `medication-note-attachments` bucket, the metadata table, and RLS policies. It assumes the existing `public.medications` table has `id` and `user_id`, and that the Supabase Storage schema is available to the SQL Editor.

## Verify

- Sign in and open Notes for a medication.
- Upload a small PDF, PNG/JPEG, or TXT file.
- Download it and compare it with the original.
- Delete the attachment and confirm it disappears.
- Try a file over 5 MB and an unsupported type; both should be rejected.
- Sign in as a second test account and confirm it cannot list, download, or delete the first account's files.
- Remove a medication with an attachment and confirm Storage cleanup succeeds before the medication is removed.

## Important limitations and safety

- This package has not been tested against your live Supabase project. Review the SQL and existing Storage policies before applying it.
- Browser-side file checks improve usability but are not a substitute for server-side content inspection. Do not upload executable files or files containing information you do not want stored.
- The bucket is private, but authorized users can download their own files. Do not share account credentials.
- File cleanup is initiated by the browser when a medication is removed. If the browser closes mid-operation, orphaned Storage objects may require manual cleanup.
- Attachments are not included in the JSON data export yet.
- MedTrack is a personal tracking tool, not medical advice or a validated clinical record system. Do not rely on it for medication decisions.
