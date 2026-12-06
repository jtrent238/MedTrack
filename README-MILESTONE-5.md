# MedTrack Milestone 5 — Reminder foundation

This update adds user-managed reminder schedules and a server-side email reminder pipeline.

## Included
- Add, edit, enable, disable, and delete daily reminders tied to an existing medication.
- Store each reminder's local time and IANA timezone.
- Supabase Edge Function `send-reminders` processes due reminders.
- Generic reminder emails via Resend. Email body intentionally does not include medication names or doses.
- SQL tables, RLS policies, indexes, and a cron schedule.

## Important
This is a prototype reminder system, not a dependable medication-safety system. Email can be delayed, filtered, or fail. It does not confirm that a dose was taken and must never replace prescription instructions, alarms, or care-team guidance. Do not rely on it for time-critical medication. Use synthetic data until the service has been security/privacy reviewed.

## 1. Update your website files
Replace your existing `index.html`, `styles.css`, and `app.js` with the files in this package. Keep your existing Supabase URL and publishable key in `config.js`.

## 2. Apply the database migration
In Supabase Dashboard → SQL Editor, run `supabase/milestone5_reminders.sql`.

This adds `medication_reminders` with owner-only RLS. It does not drop or recreate your existing medication tables.

## 3. Deploy the Edge Function
Install Supabase CLI and sign in:
```bash
npm install -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy send-reminders --no-verify-jwt
```

Set function secrets:
```bash
supabase secrets set RESEND_API_KEY=re_your_key
supabase secrets set REMINDER_CRON_SECRET=make-a-long-random-secret
supabase secrets set REMINDER_FROM_EMAIL="MedTrack <reminders@your-verified-domain.com>"
```
Create a Resend account and verify the sending domain at https://resend.com/. Do not put these secrets in `config.js` or frontend JavaScript.

## 4. Schedule the function
The SQL migration enables `pg_cron` and `pg_net` (if available) and creates a `vault` secret named `medtrack_reminder_cron_secret` only if you insert it yourself.

For a safe setup, add the same long random secret to Supabase Vault:
```sql
select vault.create_secret(
  'YOUR_SAME_LONG_RANDOM_SECRET',
  'medtrack_reminder_cron_secret',
  'Shared secret used by the MedTrack reminder cron job'
);
```
Then run the scheduling SQL at the bottom of `supabase/milestone5_reminders.sql` after replacing `YOUR_PROJECT_REF` with your project ref. The job calls the Edge Function once per minute. If your Supabase project does not expose Vault/pg_cron/pg_net or the SQL fails, do not improvise a public unauthenticated endpoint; use Supabase Dashboard Cron / Scheduled Functions or ask for help adapting the setup.

## 5. Configure email authentication
In Supabase Auth → URL Configuration, confirm your deployed site's exact URL is an allowed redirect URL. Set up your Resend sender domain and check its sending limits.

## 6. Test with fake data
- Sign in using a test account.
- Add a test medication and a reminder a few minutes ahead.
- Confirm the reminder appears in the dashboard.
- Wait for the email and check spam.
- Disable the reminder and confirm it stops.
- Test with a second account and verify it cannot view the first account's reminder.
- Check Supabase Edge Function logs and cron run history if no email arrives.

## Security and deployment checklist
- RLS is enabled for reminder records.
- The frontend uses only the publishable key.
- Resend API key and cron shared secret stay in Supabase secrets/Vault.
- Function uses a fixed, generic email body (no drug name, dose, or schedule details).
- Rate limiting, retries, delivery monitoring, account deletion/export, consent, and applicable legal/privacy review are still needed before public production use.
