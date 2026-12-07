# MedTrack — Milestone 10: Production deployment preparation

This milestone adds static-host deployment configuration for Netlify and Vercel, plus a pre-launch checklist. It does not deploy the site or create a live URL; you must connect your own hosting account and repository.

## Important before publishing
MedTrack handles sensitive medication-related information. A public website URL does not make the application safe for public use. Complete a privacy/security/legal review before entering real user data. Use test accounts and synthetic data during deployment testing.

The browser-side Supabase publishable/anon key is designed to be visible. It is **not** an authorization boundary. Never put a Supabase `service_role` or secret key in `config.js`, HTML, JavaScript, or any static-host environment variable exposed to the browser. Supabase Row Level Security (RLS) must be enabled and tested on every user-data table and storage bucket. Verify that users cannot read or modify another user's records.

## Files added
- `netlify.toml` — publish directory and response headers.
- `_headers` — compatible static-host response headers for providers that support this file.
- `vercel.json` — static deployment response headers.
- This README — deployment steps and production readiness checks.

## Option A: Netlify (simple static deployment)
1. Put the project in a private Git repository (GitHub, GitLab, or Bitbucket).
2. Confirm `config.js` contains only the Supabase project URL and browser publishable/anon key.
3. In Netlify, choose **Add new site → Import an existing project** and connect the repository.
4. Set the base directory to the project root, leave the build command empty, and set the publish directory to `.`.
5. Deploy. Open the generated HTTPS URL and test sign-in and all workflows with synthetic data.
6. Add your custom domain in Netlify only after the test deployment passes.

## Option B: Vercel
1. Put the project in a private Git repository.
2. In Vercel, import the repository.
3. Choose **Other** as the framework preset. Leave the build command and output directory empty/default as appropriate for a static site; the project root is the output.
4. Deploy, then test the generated HTTPS URL with synthetic data.
5. Add a custom domain after the test deployment passes.

## Supabase production configuration
1. In Supabase Authentication URL configuration, set the Site URL to your deployed HTTPS origin.
2. Add the exact deployed origin and any intended custom domain to the Redirect URLs allowlist. Avoid broad wildcards.
3. Confirm email confirmation and password-reset redirects return to the correct HTTPS site.
4. Review RLS policies for `medications`, medication logs/check-offs, reminders, profiles, and any other tables used by this project.
5. Test with two separate accounts: account A must never be able to read, update, or delete account B's data. Test direct API requests, not only the UI.
6. Confirm Edge Function secrets (if used for reminder delivery) are configured server-side in Supabase, never in the browser.

## Production readiness checklist
- [ ] Privacy notice and terms reviewed by qualified counsel for your use case and jurisdiction.
- [ ] Data retention, deletion, account closure, and support processes documented.
- [ ] Supabase RLS and least-privilege access independently tested.
- [ ] Email reminder delivery, opt-out, failure handling, and time-zone behavior tested.
- [ ] Backups and recovery process tested.
- [ ] HTTPS and domain ownership verified.
- [ ] No real patient information in logs, analytics, screenshots, or test fixtures.
- [ ] Accessibility and mobile workflows tested on real devices.
- [ ] Incident response and security contact established.

## Local test
From the project folder:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## Scope and limitations
This milestone prepares hosting configuration but does not actually publish the site, configure your accounts, or certify compliance. Security headers are defense-in-depth and do not replace application security, RLS, a privacy assessment, or a professional review. Static hosting means all browser code and `config.js` are publicly inspectable.
