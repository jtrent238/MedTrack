# MedTrack — Milestone 21: Searchable medication notes

This milestone adds a searchable overview of saved medication notes and shows
the last-updated timestamp for each note.

## What's included

- A notes overview showing each saved note's medication name and a short preview.
- Last-updated date and time, formatted in the browser's local timezone.
- Search across note text and medication names.
- An **Open note** action that opens the existing independent notes editor.
- A refresh control; the overview also refreshes after a note is saved.

## Setup

No database migration is required. This uses the `public.medication_notes`
table and `updated_at` trigger created in Milestone 20.

Deploy the updated `index.html`, `app.js`, and `styles.css` together. Keep your
existing Supabase URL and publishable/anon key configuration. Never put a
service-role key in browser code.

## Verification

1. Sign in and save notes for two medications.
2. Confirm both appear in **All medication notes**.
3. Search for a word in a note and for a medication name.
4. Confirm the update time changes after editing and saving a note.
5. Open a note from the overview and edit it.
6. Sign in as another account and confirm the first account's notes are not shown.

The overview loads up to the 500 most recently updated notes. Search filters
those loaded records in the browser; it is not an all-record server-side search.
The display time uses the visitor's local timezone.

## Checks and limitations

- `node --check app.js` passed during package creation.
- This has not been tested against your live Supabase project.
- The timestamp depends on the Milestone 20 `updated_at` trigger being installed.
- This remains a personal tracking tool, not medical advice or a validated
  clinical record system. Review privacy, security, and legal obligations before
  making the site publicly available.
