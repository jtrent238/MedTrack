# MedTrack — Milestone 13: In-app account deletion

Adds a separate account-deletion section to Account settings. The signed-in email/password user must re-enter their password and type `DELETE` exactly before the browser invokes the existing Supabase Edge Function `delete-account`.

## Deploy and configure

1. Review the existing SQL migrations against your actual Supabase schema and apply the required migrations.
2. Confirm `supabase/functions/delete-account/index.ts` exists.
3. Configure these Edge Function secrets server-side:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Deploy from the project directory:

   ```bash
   supabase functions deploy delete-account
   ```

5. Keep `SUPABASE_SERVICE_ROLE_KEY` out of browser `config.js`; browser code must use only the project URL and public anon/publishable key.
6. Test with disposable accounts before using real accounts.

## Test checklist

- Sign in with a disposable email/password account.
- Try a wrong password; deletion should stop before the function call.
- Enter the correct password but not exact `DELETE`; deletion should stop.
- Export the test account data first.
- Enter the correct password and `DELETE`; the UI reports success only after the function returns `{ "deleted": true }`.
- Verify the Auth user and that user's app rows are deleted.
- Verify a second disposable account and its records remain intact.
- Inspect Edge Function logs and database state for errors.

## Limitations and safety notes

- This UI supports email/password reauthentication only. OAuth and other sign-in methods need a different reauthentication flow.
- The existing Edge Function deletes records sequentially, not transactionally. If a later deletion or Auth-user deletion fails, earlier rows may already be gone. A failed request does not prove that no data changed; inspect logs and database state before retrying.
- The existing function uses wildcard CORS (`*`). Before public launch, replace it with an explicit allowlist of deployed MedTrack origins. A valid bearer token is still required, but wildcard CORS is broader than necessary.
- Confirm all user-owned tables, storage objects, integrations, third-party copies, and backup-retention requirements are covered by your deletion and retention process.
- No live Supabase test has been performed. ZIP integrity and JavaScript syntax checks do not prove the SQL, secrets, deployment, or deletion workflow works in production.
- MedTrack is an organizational prototype, not medical advice or a clinically validated medical device. Medication check-offs are self-reported.
