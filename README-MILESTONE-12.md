# MedTrack — Milestone 12: data export and policy starters

## What changed
- Adds **Download my data** to Account settings. It retrieves the signed-in user's medication records, check-off history, reminder schedules and profile using the current Supabase session, then downloads a JSON file.
- Adds `privacy-policy-template.html` and `terms-of-use-template.html` as clearly incomplete drafting templates.
- Keeps the prior milestones and deployment files.

## Try the export
1. Deploy the updated static site.
2. Sign in with a disposable test account.
3. Add a few synthetic medications, check-offs and a reminder schedule.
4. Open Account → Your data → Download my data.
5. Open the downloaded JSON locally and confirm the records match the test account.
6. Repeat with a second account and confirm its export contains only its own data.

The export is a point-in-time copy of records returned by the application. It does not include passwords, access tokens, service-role keys, Supabase internal logs, backups, or third-party email-provider records. If a query fails, the app reports an error instead of silently creating a partial export. RLS remains the primary authorization boundary; the browser-side user filters are defense in depth, not a replacement for RLS.

## Publish policy documents carefully
The two policy pages are **starter templates, not legal documents**. Replace all bracketed placeholders, audit actual data flows and vendors, specify retention/deletion and user-rights processes, and obtain qualified legal/privacy review. Do not publish them unchanged or claim compliance based on their presence.

## Validation
- Run `node --check app.js` (the app is an ES module; this checks syntax only).
- Run `python -m http.server 8000` and test the export in a browser with your Supabase config.
- Verify exports using disposable accounts A and B and inspect the downloaded files.
- Check the browser console and Supabase logs. Do not use real medication data during testing.

## Important limitations
- No live Supabase project was available for verification in this build.
- Export is initiated manually and requires successful read access to all four data sources.
- This milestone does not automate retention, erase backups, connect a user-facing account deletion control, or provide a legally reviewed privacy policy/terms.
- MedTrack remains an organizational prototype, not medical advice or a clinically validated medical device. Reminders may fail and check-offs are self-reported.
