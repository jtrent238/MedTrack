# MedTrack Milestone 6 — History, stats, and refills

## Included
- Monthly calendar showing days with recorded medication check-offs.
- Click a date to see the medication names checked off on that date.
- Last-30-day totals: number of check-offs and number of days with at least one check-off.
- Optional quantity remaining, refill threshold, and refill-by date fields.
- Refill review statuses based only on the data entered by the user.
- Preserves Supabase authentication, existing medication records, and Milestone 5 reminders.

## Apply the database update
In Supabase Dashboard → SQL Editor, run `supabase/milestone6_refills.sql`.
This only adds nullable columns and an index to the existing `medications` table. It does not delete data.

## Update the website
Replace `index.html`, `styles.css`, and `app.js` with these package versions.
Keep your existing `config.js` credentials. Do not overwrite it with placeholder values.

Run locally:
```bash
python -m http.server 8000
```
Then open http://localhost:8000.

## Test with synthetic data
1. Sign in.
2. Add a test medication and optional refill details.
3. Mark it taken today.
4. Confirm today's summary updates.
5. Select the current date in the calendar and verify the check-off appears.
6. Edit the medication and change its quantity or refill date.
7. Confirm the refill tracker status reflects the entered values.
8. Sign into another test account and verify its records are separate.

## How to interpret the stats
The calendar shows self-reported check-offs only. The 30-day counters count recorded log rows and distinct dates with at least one log. They are not an adherence percentage: the app does not know the prescribed frequency or whether a missed check-off means a missed dose.

Refill statuses are simple prompts based on quantity <= threshold or a refill-by date within seven days / already reached. They do not calculate days' supply, know the prescribed dose, contact a pharmacy, or place a refill order.

## Safety and privacy
This remains a prototype, not a medical device or a production-ready healthcare service. Use test data until security, privacy, legal, accessibility, and operational reviews are complete. Do not rely on the app's reminders or refill status for time-critical care. Confirm all medication instructions with the prescription label and care team.
