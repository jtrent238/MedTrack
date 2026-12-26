# MedTrack — Milestone 22: Note categories and pinned notes

This milestone adds categories and pinning to each medication note.

## What's included

- Choose one category: General, Questions, Side effects, Appointments, or Refills.
- Pin important notes.
- Filter the notes overview by category.
- Pinned notes appear first, then the newest notes.
- Existing notes are assigned the `General` category and remain unpinned.

## Apply the Supabase migration

1. Back up your Supabase project.
2. Open the Supabase SQL Editor.
3. Run `supabase/milestone22_note_categories_pins.sql` after the Milestone 20 notes migration.
4. Deploy the updated `index.html`, `app.js`, and `styles.css`.

The migration adds `category` and `is_pinned` columns to
`public.medication_notes`, with a category check constraint and an index for
user-scoped pinned/recent note ordering. Existing row-level security policies
continue to apply.

## Verify

- Edit a note, choose a category, pin it, and save.
- Confirm its category and pinned label appear in the overview.
- Confirm pinned notes appear before unpinned notes.
- Filter by each category and search note text.
- Confirm a second account cannot view or edit the first account's notes.

## Limitations

- The overview still loads at most the 500 most recently updated notes.
- This package has not been tested against your live Supabase project.
- Review the migration against your schema and existing policies before applying.
- MedTrack is a personal tracking tool, not medical advice or a validated
  clinical record system. Do not rely on it for medication decisions.
