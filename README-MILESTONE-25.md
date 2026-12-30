# MedTrack — Milestone 25: private Storage cleanup on account deletion

This milestone extends permanent account deletion to remove the actual objects in the private `medication-note-attachments` bucket, not just their database metadata.

## Apply in order

1. Back up the Supabase project and test with a disposable account first.
2. Run `supabase/milestone25_storage_cleanup.sql` in the Supabase SQL Editor. It replaces the existing `delete_medtrack_user_data(uuid)` function and preserves its `service_role`-only execute grant.
3. Deploy the updated Edge Function:
   ```bash
   supabase functions deploy delete-account
   ```
4. Confirm these Edge Function secrets are configured:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `MEDTRACK_ALLOWED_ORIGIN` (exact website origin, such as `https://example.com`, without a trailing slash)
5. Test account deletion using a disposable account containing multiple medication attachments.

## What happens

- The Edge Function validates the caller's bearer token and obtains the user ID from Supabase Auth; it does not trust a user ID from the request body.
- Using the service-role client on the server only, it lists that user's folder in the private bucket and removes files from each medication subfolder.
- It then calls the SQL cleanup function. Attachment metadata is deleted in the same PostgreSQL transaction as logs, reminders, medications, and profile data.
- Finally, it deletes the Supabase Auth user.
- The function returns the number of Storage objects removed when deletion succeeds.

## Important failure behavior

Supabase Storage and PostgreSQL/Auth do not share one transaction. If Storage removal fails, the function stops before deleting app data or the Auth account. If Storage succeeds but SQL cleanup fails, files are already gone but the account remains; review logs and retry after fixing the database issue. If Auth deletion fails, app data and files are already gone but the Auth account may remain. The function reports the failure stage.

The listing routine handles pagination and has a safety ceiling of 10,000 entries per folder. This implementation assumes Milestone 23's path format: `user_id/medication_id/file`. If your deployed bucket contains a different layout, reconcile it before deployment.

## Test checklist

- [ ] Disposable user with no attachments can delete their account.
- [ ] Disposable user with one attachment can delete their account.
- [ ] Disposable user with multiple attachments across multiple medications can delete their account.
- [ ] Verify no objects remain under that user's UUID folder in `medication-note-attachments`.
- [ ] Verify `medication_note_attachments`, `medication_logs`, `medication_reminders`, `medications`, and `profiles` rows are removed.
- [ ] Verify the Auth user is deleted after successful cleanup.
- [ ] Verify a different user's files and records remain untouched.
- [ ] Simulate a Storage failure in a test environment and verify the function stops before database/Auth deletion.

## Security and scope

The service-role key remains exclusively in the Edge Function environment and must never be placed in browser code. The function only operates on the authenticated caller's UUID. Do not expose service-role credentials in logs or client-side configuration.

MedTrack is a personal tracking prototype, not a clinically validated medical device or medical advice. Test with synthetic data until the complete deployment, privacy, security, and operational review is finished. This package's static checks do not replace testing against your live Supabase project.
