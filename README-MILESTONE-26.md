# MedTrack — Milestone 26: privacy and security dashboard

This milestone adds an account-level dashboard under Account settings. It reports Supabase Auth information and counts of rows visible to the signed-in user.

## What's included

- Email verification status, based on the Auth user object.
- Sign-in providers reported by Supabase Auth.
- MFA factor status when the installed Supabase JS client exposes `auth.mfa.listFactors()`.
- Last sign-in timestamp reported by Supabase Auth.
- Counts for medications, check-offs, reminders, notes, and attachment metadata.
- A refresh control and explicit partial-failure messaging.

## Setup

1. Extract this ZIP over a backup copy of the current website.
2. Deploy the updated `index.html`, `app.js`, and `styles.css`.
3. No database migration is added by this milestone.
4. Sign in and open Account settings. Select **Refresh checks** to reload the dashboard.

## Interpretation and limitations

- Counts are database row counts visible to the current signed-in account under the active Row Level Security policies. They are not counts of every object in Storage; attachment count reflects metadata rows only.
- The MFA indicator reports factors available through the Supabase Auth client. "Unavailable" does not mean MFA is disabled; the client, project configuration, or permissions may not expose factor information.
- Sign-in provider names and last sign-in time are values reported by Supabase Auth, not a complete session inventory.
- The dashboard cannot inspect active sessions on other devices, audit your database policies, verify your hosting headers/secrets, or certify that your deployment is secure.
- If a table count fails, the page shows a dash for that table and names the failed table(s) so you can review migrations and RLS.
- This is an informational dashboard, not a formal security audit or compliance certification.

## Verification checklist

- [ ] Sign in with a verified email account and confirm status.
- [ ] Sign in with an unverified test account, if your Auth settings permit one.
- [ ] Confirm provider labels match the account's Supabase Auth identities.
- [ ] Confirm MFA indicator matches enrolled test factors, or displays Unavailable where unsupported.
- [ ] Compare each count with the current user's records in Supabase.
- [ ] Test refresh after adding/removing a test record.
- [ ] Confirm a second test account cannot see the first account's records.

Static JavaScript and ZIP checks do not verify behavior against your live Supabase project. Use synthetic data until privacy, security, and operational reviews are complete. MedTrack is an organizational prototype, not medical advice or a clinically validated medical device.
