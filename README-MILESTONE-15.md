# MedTrack — Milestone 15: searchable medication history

## What's new
- Filter the current calendar month by one medication or all medications.
- Search matching history using medication name, dose, or schedule text.
- Calendar dots update to show only matching check-offs.
- The selected-day detail shows medication name plus saved dose/schedule details.
- A live summary reports how many matching check-offs are shown.
- Clear filters restores the full month view.

## How it works
This milestone uses the existing `medication_logs` query and current `medications` records. It adds no database migration and does not change how check-offs are stored. Filtering is applied to the records already loaded for the visible month.

## Test
1. Sign in to a test account with several medications and check-offs across different dates.
2. Open History and confirm the calendar and selected-day entries appear as before.
3. Choose one medication; verify dots and day details only reflect that medication.
4. Search a medication name, dose, or schedule and verify results narrow accordingly.
5. Combine the medication selector and search text.
6. Select a date with no matching check-offs; verify the empty message appears.
7. Clear filters and confirm all check-offs for the month return.
8. Change months and verify the filters remain active and the summary updates.

## Notes and limitations
- Only the currently displayed month is loaded for the calendar. This is not yet an all-time searchable history report or export.
- Search matches medication name, dose, and schedule; it does not search dates or notes.
- History entries are self-reported check-offs. They do not prove a dose was taken and are not medical advice.
- No live Supabase test has been performed. JavaScript syntax and ZIP integrity checks do not verify database access or real-user behavior.
