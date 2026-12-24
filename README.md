# MedTrack

MedTrack is a browser-based medication organization prototype built with plain HTML, CSS, JavaScript, and Supabase.

## Features

- Create and edit medications, doses, schedules, usual times, and refill details.
- Search medications and filter today's list by pending or marked check-offs.
- Mark medications taken for the day and undo a check-off.
- Review medication history in a calendar with medication and text filters.
- Generate date-range history reports and export matching check-offs to CSV.
- Preserve medication name, dose, and schedule snapshots at check-off time.
- Review a medication change timeline for names, doses, schedules, and usual times.
- Track remaining quantities and refill dates.
- Manage optional reminder schedules.
- Export account data, update profile preferences and passwords, and delete an account.
- Use account isolation backed by Supabase Row Level Security.

## Screenshots

<img width="1906" height="870" alt="Medication dashboard" src="https://github.com/user-attachments/assets/5ed6d682-ba2b-460e-92ed-3818fe39c907" />
<img width="1920" height="1020" alt="Medication management" src="https://github.com/user-attachments/assets/bbee53c0-0237-4b09-8555-7a43945cd672" />
<img width="1920" height="1020" alt="Medication history" src="https://github.com/user-attachments/assets/9593bb28-0f08-4d67-afac-02a711fc2527" />
<img width="1920" height="1020" alt="Medication settings" src="https://github.com/user-attachments/assets/6416e56d-bd9d-4ad5-abf6-a0e3158480ab" />

## Local setup

No build step or package installation is required.

1. Create a Supabase project.
2. Apply the SQL files in `supabase/` in milestone order:
   - `schema.sql`
   - `milestone5_reminders.sql`
   - `milestone6_refills.sql`
   - `milestone7_profiles.sql`
   - `milestone11_security.sql`
   - `milestone14_transactional_deletion.sql`
   - `milestone17_history_snapshots.sql`
   - `milestone18_change_history.sql`

   Milestone 16 (full history reports) does not require a new migration.
3. Set `supabaseUrl` and `supabasePublishableKey` in `config.js`.
4. Use the browser publishable key only. Never put a service-role or secret key in `config.js`.
5. Start the local site:

   ```bash
   python -m http.server 8000
   ```

6. Open `http://localhost:8000` and test with synthetic data.

## Supabase configuration

Configure Supabase Authentication redirects for the deployed HTTPS origin and any development URL used with password reset or sign-up confirmation.

Before using real data, verify that:

- Row Level Security is enabled on every user-owned table.
- Users can read and write only their own records.
- Authentication redirect allowlists contain only intended origins.
- Edge Function secrets remain server-side.
- Profile, reminder, refill, history, export, and account-deletion flows are tested with separate accounts.

Deployment guidance is available in [README-MILESTONE-10.md](README-MILESTONE-10.md).

## Milestone notes

- [Milestone 5: Reminders](README-MILESTONE-5.md)
- [Milestone 6: Refills](README-MILESTONE-6.md)
- [Milestone 7: Profiles](README-MILESTONE-7.md)
- [Milestone 8](README-MILESTONE-8.md)
- [Milestone 9](README-MILESTONE-9.md)
- [Milestone 10: Deployment](README-MILESTONE-10.md)
- [Milestone 11: Security](README-MILESTONE-11.md)
- [Milestone 12](README-MILESTONE-12.md)
- [Milestone 13](README-MILESTONE-13.md)
- [Milestone 14: Account deletion](README-MILESTONE-14.md)
- [Milestone 15: Searchable history](README-MILESTONE-15.md)
- [Milestone 16: Full history reports](README-MILESTONE-16.md)
- [Milestone 17: Historical medication snapshots](README-MILESTONE-17.md)
- [Milestone 18: Medication change timeline](README-MILESTONE-18.md)

## Privacy and safety

MedTrack is an organizational prototype, not a medical device or source of treatment advice. Check-offs are self-reported and do not prove a dose was taken. Refill estimates depend on user-entered quantities and dates. Reminder delivery can be delayed or fail.

Use test accounts and synthetic medication data until privacy, legal, accessibility, data-retention, and security reviews are complete. Custom policy and terms templates are included in `privacy-policy-template.html` and `terms-of-use-template.html`.
