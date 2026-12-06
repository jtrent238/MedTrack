# MedTrack — Milestone 7: Account settings

This milestone adds:
- A private `profiles` table with a display name and preferred time zone.
- Row Level Security (RLS) so each signed-in user can access only their own profile.
- A settings panel to load and save those preferences.
- A password-reset email action through Supabase Auth, plus a password update field to use after opening the secure reset link.
- A visible signed-in email address. Email changes are intentionally not implemented in this prototype.

## 1. Apply the database migration

In Supabase Dashboard, open **SQL Editor**, create a query, paste and run:

`supabase/milestone7_profiles.sql`

The migration creates the profile table, enables RLS, and adds self-only select/insert/update policies. It does not alter medication or reminder data.

## 2. Update your website files

Replace `index.html`, `styles.css`, and `app.js` with the versions in this package.

Keep your existing `config.js` exactly as it is. It contains your Supabase project URL and publishable/anon key. Do not put a Supabase service-role key in browser code.

Keep the existing `supabase` folder files from earlier milestones; this package includes them for continuity.

## 3. Run locally

From the folder containing `index.html`:

```bash
python -m http.server 8000
```

Open `http://localhost:8000`, sign in, then use **Account settings** to save a display name and time zone. Test the password-reset button with an account whose inbox you can access.

## 4. Verify

- Sign in as User A, save a display name and time zone, refresh, and confirm they remain.
- Sign out and sign in as User B; User A's profile must not appear.
- In Supabase Table Editor, confirm `profiles` has RLS enabled.
- Request a password reset, open the email link, return to the site, enter a new password in Account settings, and select **Update password**.

## Security and scope notes

- The browser uses the Supabase publishable/anon key. Never expose a service-role key.
- RLS is essential: do not disable it to make profile reads work.
- The profile intentionally avoids collecting date of birth, address, diagnoses, or other unnecessary personal/health details.
- The password-reset email is sent by Supabase Auth and depends on your project's email and redirect URL configuration.
- This remains a prototype. Before public production use, review Supabase Auth settings, redirect allowlists, email deliverability, privacy disclosures, retention/deletion workflows, and applicable legal/security requirements.
