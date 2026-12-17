# MedTrack — Milestone 14: transactional account-data cleanup

## Changes
- Adds `supabase/milestone14_transactional_deletion.sql`, a PostgreSQL function that deletes the known app rows in one transaction.
- Updates `supabase/functions/delete-account/index.ts` to validate the caller's JWT, call the cleanup RPC, then delete the Auth user.
- Replaces wildcard CORS with an exact `MEDTRACK_ALLOWED_ORIGIN` setting.
- Reports whether failure occurred during app-data cleanup or the separate Auth deletion step.
- Keeps the existing account-deletion UI and data export.

## Deploy
1. Back up the project and review the migration against your actual Supabase schema.
2. Confirm these columns exist: `medication_logs.user_id`, `medication_reminders.user_id`, `medications.user_id`, and `profiles.id`.
3. Add every other user-owned table/storage object to the cleanup process. Respect foreign-key dependencies.
4. Apply `supabase/milestone14_transactional_deletion.sql`.
5. Configure these Edge Function secrets server-side:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `MEDTRACK_ALLOWED_ORIGIN` — exact site origin, e.g. `https://your-site.example`, without a path or trailing slash.
6. Deploy with:

   ```bash
   supabase functions deploy delete-account
   ```

7. Keep the service-role key out of browser config.

## Test with disposable accounts
- A request from a non-allowlisted origin is rejected.
- Missing/expired bearer tokens are rejected.
- Successful deletion removes only the test user's rows and Auth account.
- Another test user's records remain untouched.
- In a non-production project, force a SQL failure and verify the app-table cleanup rolls back.
- Exercise Auth Admin deletion failure: the response should say `stage: auth_deletion` and `app_data_deleted: true`; the Auth user may still exist even though app data is gone.
- Inspect Edge Function logs and database state after failures.

## Limitations
- App-table cleanup is transactional across the four listed tables. Supabase Auth Admin deletion is a separate service operation and cannot join that PostgreSQL transaction. If Auth deletion fails, app data has already been removed while the Auth user may remain; this requires administrative recovery.
- The SQL function is `SECURITY DEFINER`; it uses an empty fixed `search_path` and grants execution only to `service_role`. Review carefully before applying.
- This migration covers only the four known tables. It does not delete provider backups, storage objects, analytics, email logs, or third-party copies.
- No live Supabase test has been performed. Local ZIP/syntax checks do not verify the live schema, permissions, secrets, or deletion flow.
- MedTrack is an organizational prototype, not medical advice or a clinically validated medical device. Medication check-offs are self-reported.
