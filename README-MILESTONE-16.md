# MedTrack — Milestone 16: Full history reports

This milestone adds a date-range report over saved medication check-off records and CSV export.

## What changed
- Start date, end date, and medication filters for the report.
- Queries `medication_logs` for the signed-in user only.
- Fetches results in 1,000-row pages so larger date ranges are not limited to the first page.
- Shows per-medication counts and exports matching records to CSV.
- CSV fields: date, medication name, dose, schedule, and medication ID.
- CSV cells are quoted and values that could be interpreted as spreadsheet formulas are neutralized.
- The existing monthly calendar and its filters remain unchanged.

## Use it
1. Replace your deployed site files with this milestone's project files.
2. Sign in to MedTrack.
3. Open Medication history, choose a start date, end date, and optional medication.
4. Select **Run report**. Select **Export CSV** after results load.

No new database migration or Edge Function is required. The report uses the existing `medication_logs` and `medications` tables.

## Test checklist
- Run a short range that contains check-offs and compare the displayed count with the calendar.
- Run a range with no records.
- Try a start date later than the end date.
- Filter to one medication.
- Export CSV and open it in a spreadsheet; verify dates and medication details.
- Test a range with more than 1,000 records if your test account has that much data.
- Confirm one account cannot see another account's records using separate disposable accounts.

## Important limitations
- The report includes only check-offs currently stored in `medication_logs`; it does not infer whether a dose was taken.
- Medication name, dose, and schedule are joined from the currently saved medication record. If a medication was edited or deleted, historical details may reflect the current name/dose or appear as “Medication”.
- This is a self-reported tracking tool, not medical advice or a clinically validated medical device.
- This milestone has not been tested against your live Supabase project. Confirm your existing RLS policies permit authenticated users to read only their own `medication_logs` rows and medication records before deployment.
