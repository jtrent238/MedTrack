# MedTrack — Milestone 24: complete account export

This milestone upgrades the account export from JSON to a ZIP archive that includes medication records and private note attachments.

## Included in the ZIP

- `manifest.json`: account/profile data, medications, check-offs, reminder schedules, medication notes, and attachment metadata.
- `attachments/`: the original private attachment files, downloaded through the signed-in Supabase client (no public URLs).
- A browser-generated ZIP archive; no third-party ZIP library or new database migration is required.

## Apply

1. Keep your existing Supabase Milestone 23 migration and private Storage bucket configuration.
2. Deploy the updated `app.js` and `index.html` (and the rest of the project files as usual).
3. Sign in, open Account settings, and select **Download my data (.zip)**.
4. Extract the ZIP and inspect `manifest.json` and the `attachments/` folder.

## Limits and behavior

- Up to 200 attachments and 50 MB total attachment data per export.
- Attachment bytes are fetched using the authenticated user's private Storage permissions. If a file or record cannot be read, the export stops and displays an error rather than silently omitting it.
- The archive uses ZIP's uncompressed (store) format to avoid a third-party dependency.
- This is a browser-side export. Large exports need sufficient device memory; keep the tab open until the download begins.
- Export files contain sensitive personal information. Save them only in a private, secure location and delete temporary copies when no longer needed.

## Verify

1. Create a test medication, note, and at least one allowed attachment in a test account.
2. Download the ZIP, extract it, and confirm `manifest.json` contains the expected records.
3. Confirm the attachment file opens and matches the original.
4. Test an account with no attachments; the export should still contain a valid ZIP and manifest.
5. Confirm a second account cannot export another user's files.
6. Test the 200-file and 50 MB limits using test data.

## Important limitations and safety

- ZIP integrity and JavaScript syntax are checked in this package, but the export has not been exercised against your live Supabase project or every browser. Test with non-sensitive sample data first.
- RLS and private Storage policies from earlier milestones remain essential; the browser-side user filters are not a substitute for them.
- Do not treat this export as a verified medical record or as medical advice. MedTrack is a personal tracking tool, not a clinically validated system.
