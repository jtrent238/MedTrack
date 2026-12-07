# MedTrack — Milestone 11: Security and privacy hardening

This milestone adds an RLS hardening migration and an authenticated account-deletion Edge Function. It does **not** certify MedTrack as production-ready or as a secure medical record.

## What is included

- `supabase/milestone11_security.sql`: enables RLS and replaces owner policies for `public.medications` and `public.medication_logs`. Reads, inserts, updates, and deletes are limited to rows whose `user_id` equals `auth.uid()`. Check-off inserts/updates also verify the referenced medication belongs to that user.
- `supabase/functions/delete-account/index.ts`: validates the caller's access token with Supabase Auth, deletes known application rows for that user, then deletes their Auth account. It uses the service-role key only in the server-side Edge Function environment.
- All previous project files and migrations are retained.

## Apply the database migration

1. Back up your Supabase project first.
2. Open Supabase Dashboard → SQL Editor.
3. Review `supabase/milestone11_security.sql`.
4. Run it against the project that contains the MedTrack tables.
5. Confirm the migration completes without errors.

The migration relies on the existing `public.medications` and `public.medication_logs` tables having `user_id` columns and `medication_logs.medication_id` referencing `medications.id`, consistent with the queries and inserts in this project's `app.js`. If your live schema differs, stop and adapt the migration before running it.

The existing Milestone 5 reminder and Milestone 7 profile policies are preserved. Review them in Supabase Dashboard → Database → Policies after applying the migration.

## Deploy account deletion

Deploy from the project root with the Supabase CLI:

```bash
supabase functions deploy delete-account
```

Set the required Edge Function secrets (never put the service-role key in `config.js` or browser JavaScript):

```bash
supabase secrets set SUPABASE_URL="https://YOUR_PROJECT_REF.supabase.co"
supabase secrets set SUPABASE_ANON_KEY="YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY"
supabase secrets set SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_SECRET"
```

Supabase normally provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions automatically. If your project has those defaults available, do not overwrite them; verify the deployed function has access to them. Keep the service-role key exclusively in Supabase's server-side secrets.

The function uses the authenticated user's bearer token and does not accept a user ID from the request body. Invoke it only after a clear, deliberate confirmation step in your application. Example browser call after the user confirms:

```js
const { data, error } = await supabase.functions.invoke("delete-account", {
  method: "POST"
});
if (error) throw error;
if (!data?.deleted) throw new Error("Account deletion was not confirmed.");
await supabase.auth.signOut();
```

**Important:** this endpoint deletes the user's MedTrack rows from `medication_logs`, `medication_reminders`, `medications`, and `profiles`, then deletes their Supabase Auth account. If you add more user-data tables later, add them to the deletion workflow before offering account deletion. Test with a disposable account first. Review backups, logs, email provider records, and retention obligations separately; deleting live database rows does not erase backups or third-party records.

## Security verification checklist

Use two disposable test accounts, A and B. Do not use real medication data.

- [ ] A can create, read, update, and delete A's medication rows.
- [ ] B cannot read or modify A's medication rows, even by changing IDs in browser requests.
- [ ] A cannot insert a check-off linked to B's medication.
- [ ] A can only read and manage A's medication logs and reminders.
- [ ] Unauthenticated requests cannot read or change private tables.
- [ ] Profile access is limited to the matching Auth user ID.
- [ ] Account deletion with no token returns 401.
- [ ] Account deletion with a valid test user's token removes only that user's application rows and Auth identity.
- [ ] Reminder function rejects requests without the cron secret.
- [ ] Service-role and Resend secrets are absent from browser files, Git history, and public deployment settings.

Do not mark the checklist complete without running these tests against the deployed Supabase project. Inspect Supabase Auth, RLS policies, Edge Function logs, and database constraints directly.

## Privacy and safety notes

- Store only information the app genuinely needs. Avoid collecting diagnoses, insurance details, or other unnecessary health information.
- Medication names and schedules are sensitive. Use HTTPS, restrict dashboard access, and define retention and incident-response procedures.
- Email reminders intentionally remain generic and may be delayed or fail. They are not a substitute for prescription labels or care-team instructions.
- Calendar check-offs are user-reported and do not prove a dose was taken.
- This project is an organizational prototype, not a medical device or medical advice. Do not use real users' medication data until a qualified security/privacy review and applicable legal review are complete.

## Local test

```bash
python -m http.server 8000
```

Open `http://localhost:8000`. The browser app still needs the correct Supabase project URL and publishable key in `config.js`.
