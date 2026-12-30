# MedTrack — Milestone 27: medication history retention

This milestone adds an optional self-service cleanup tool for older medication check-off records.

## What it does

- Lets the signed-in user choose a cutoff date.
- Previews the exact number of `medication_logs` rows dated before that date.
- Requires the exact confirmation phrase `DELETE HISTORY`.
- Deletes only matching `medication_logs` rows for the current user's authenticated ID.
- Refreshes the calendar, 30-day overview counts, and privacy dashboard after deletion.
- Invalidates the currently displayed history report so removed rows are not shown as current.

## What it does not delete

The cleanup leaves the medication list, medication notes, reminders, note attachments and their metadata, profiles, and medication change timeline untouched. It only removes check-off history. The existing SQL schema and RLS policies are used; no migration is added.

## Setup

1. Back up your current project.
2. Extract this ZIP over a copy of your website.
3. Deploy the updated `index.html`, `app.js`, and `styles.css`.
4. Sign in, open Account settings, and find **History retention**.
5. Choose a date before today and select **Preview records to delete**.
6. Review the count and scope. To proceed, type `DELETE HISTORY` exactly and select **Delete older check-off history**.

## Safety notes

- Deletion is permanent. Export your data before using this feature if you may need the history later.
- The cutoff is exclusive: records with `taken_on` earlier than the chosen date are removed; records on the cutoff date remain.
- The tool refuses a cutoff date of today or later to reduce the chance of deleting all records accidentally.
- The preview is a point-in-time count. If other devices add or remove history between preview and deletion, the actual deleted count can differ. The delete query repeats the same user and cutoff filters server-side.
- Row Level Security remains the security boundary. The query is scoped to `currentUser.id`, and the existing `medication_logs` RLS policies must remain enabled and correct.
- The UI does not delete old medication change audit records; those are separate from check-off history.

## Verification checklist

- [ ] Preview a cutoff with no matching records; deletion remains disabled.
- [ ] Preview a cutoff with matching test records; count is shown.
- [ ] Wrong confirmation phrase keeps deletion disabled.
- [ ] Exact confirmation enables deletion.
- [ ] After deletion, older check-offs disappear from the calendar and report query.
- [ ] Medication list, notes, reminders, and attachments remain.
- [ ] Sign in as another test account and confirm its rows are unaffected.

Static checks do not replace live Supabase testing. Use synthetic data until privacy, security, and operational reviews are complete. MedTrack is an organizational prototype, not medical advice or a clinically validated medical device.
