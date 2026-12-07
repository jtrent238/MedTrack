# MedTrack — Milestone 9: Mobile-first redesign

## What changed
- Added sticky, horizontally scrollable navigation for Overview, Add, Today, History, Refills, Reminders, and Account.
- Added stable section anchors so the navigation jumps to the matching area.
- Improved small-screen spacing and layout for forms, medication rows, statistics, and history controls.
- Increased common touch targets to at least 44px.
- Added visible keyboard-focus indicators.
- Added reduced-motion support and safe-area spacing for phones.
- No JavaScript behavior, Supabase configuration, or database schema was intentionally changed.

## Install
1. Back up your existing MedTrack folder.
2. Extract this ZIP into that folder, replacing the project files when prompted.
3. **Preserve your own `config.js`** if it contains your working Supabase project URL and publishable key. Never use a Supabase service-role key in browser code.
4. Start the local server from the project folder:

   ```bash
   python -m http.server 8000
   ```

5. Visit http://localhost:8000.

## Test
- Sign in and confirm the navigation appears after authentication.
- Test each navigation link.
- Test medication add/edit/check-off, history, refills, reminders, and account settings.
- Check a narrow phone viewport and a desktop viewport.
- Use Tab and Shift+Tab to verify visible keyboard focus.
- Confirm your existing Supabase sign-in and data access still work.

## Safety and privacy
MedTrack is an organizational prototype, not a medical device or medical advice. Follow prescription labels and care-team instructions. Reminders can be delayed or fail, and self-reported check-offs do not prove a dose was taken. Refill tracking relies on information entered by the user and does not contact pharmacies. Use test data until privacy, security, legal, and operational reviews are complete.
