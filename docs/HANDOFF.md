# Handoff

State of the project as of 2026-12-20, written so someone new (or a different tool) can continue.
Rules and commands are in `../AGENTS.md`. This file has no secrets and no real people's data, and
must stay that way: the repository is public.

## What this is

A check-in app for the 2027 conference (30 March 2027, SJSU Student Union Ballroom; the website
repo is the source for date and place). Staff sign in on their phones, scan a QR code or search by
name, and mark people checked in and badge given. Leads manage people, accounts and QR emails.

## What is built and live

All of it is merged to `main`, deployed on Vercel, and its migrations are applied to the live
Supabase project.

| Area | What it does | Who |
|---|---|---|
| Sign-up and sign-in | Email confirmation, then a lead approves the account and picks a role. Forgot-password emails a one-time link. | everyone / leads approve |
| Search and scan | Search by name or email; camera QR scan (jsQR). Check in and Give badge, each with undo. | approved staff |
| Counts | Home page: checked in and badges, by type. | approved staff |
| Add person | Walk-ins, invited speakers and panelists. Never changes an existing person; a matching name is reported as already there. | leads, registration |
| Import | Excel or CSV, columns guessed then confirmed, preview before saving. Re-importing is safe. | leads |
| Edit / Remove | Fix details or delete a person (tick box). Check-in marks and QR ID are never touched by an edit. | leads |
| QR emails | Test email to yourself, choose groups and a batch size, send. A database claim marks people sent so nobody is emailed twice. One-person send and resend on a person's page. | leads |
| Sponsors | Compares each sponsor's tier allowance with people listed under the same company. Warns only. | leads |
| Staff accounts | Approve or reject, change roles, choose which leads get approval emails. | leads |

## Decisions already made

- **Who gets a QR code:** attendees and poster presenters. Volunteers, leads and advisors are checked
  in by hand through search. Sponsors and invited guests get none for now. Speakers are undecided
  (the `speaker` type exists so they can be included on their own). QR emails are always started by a
  lead; nothing is sent automatically.
- **Sponsor complimentary registrations:** Silver 2, Gold 3, Platinum 4, Diamond 6. The app shows
  the comparison but does not enforce it.
- **Import matching:** same person when names match (ignoring case and spacing) and the emails do not
  disagree. Same email with a different name is a new person, because people can share an email.
  Blank cells never erase saved data; types are only added.
- **Address, city, major, SJSU ID and similar columns are never imported.**
- **Poster presenters:** anyone whose category contains "poster" becomes a poster presenter.
- The existing people were loaded from the volunteers, leads and advisors sheet through the live
  Import screen. The real registration export has not been seen yet.

## How the live system is set up

Names of settings only; the values are in the dashboards.

- **Vercel** (Hobby plan; its terms restrict commercial use): deploys `main` automatically. Production
  environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `SUPABASE_SECRET_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `APP_URL`.
  Changing a variable needs a redeploy. The app is at https://babdc-checkin.vercel.app.
- **Supabase** (free plan): database and sign-in. Site URL is the Vercel address. Email confirmation
  on, minimum password length 10. The "Confirm signup" and "Reset password" email templates are
  pasted from `supabase/templates/`. Sign-in emails go out through Resend's SMTP.
- **Resend:** sends from `checkin@babdc.org` (domain verified with SPF, DKIM and a DMARC record in
  Cloudflare). The free plan allows about 100 emails a day, **shared with the website**.
- **Cloudflare:** DNS for babdc.org. Email Routing forwards `checkin@babdc.org` to the club inbox, so
  replies to QR emails arrive there.
- **GitHub:** repository `sjsu-bmes/babdc-checkin`, branch protection on `main`. Required checks are
  named `no-secrets-or-data` and `test`; whether they are enforced as required is worth confirming.

### Applying database changes to the live project

1. Merge the pull request that adds the migration file.
2. `npx supabase db push --remote --dry-run` shows exactly what would run.
3. After a human approves: `npx supabase db push --remote --yes` (agents need `--yes`).
4. Run the dry run again; it should say the remote database is up to date.

Read-only look at live data: `npx supabase db query --remote --read-only "<sql>" -o json`. Treat
the output as private and do not paste real names or emails anywhere.

## Verified live, and not yet

Verified on the live site: sign-in, approval emails, QR test email, a real QR email to a made-up
attendee, scanning that code on a phone, check-in with undo, Edit and Remove.

**Not yet verified on the live site:** the password-reset email end to end (its template was pasted
into Supabase after the code shipped), the counts card, Add person by a registration account,
the Sponsors page, and approval emails to a second lead. Do these first.

## Open items

Waiting on the team:

1. **The real registration export** (from the conference's registration vendor). Import it and check
   that the columns are guessed right: name, email, company or school, ticket category. Adjust
   `lib/import.ts` (`guessMapping`) if its titles are not recognised.
2. **Speakers:** do they get QR codes? (Tick Speaker on the QR emails page if yes.)
3. **Email limit:** decide whether the free Resend plan (about 100 a day) is enough or upgrade before
   the QR emails go out.
4. **Final QR email wording**, and confirm the date and place in `lib/qr-email.ts` (`EVENT`).
5. **Supabase pausing:** free projects pause after about a week of no use. Data is kept and a paused
   project can be restored from the dashboard, but as far as we know only within roughly 90 days of
   pausing (verify in Supabase's docs). A pause in late December would put the restore deadline right
   around the event. Either keep it awake (a small scheduled request) or pay for one month before.

Nice to have, not started: a day-of runbook for the registration desk; a second device or offline
fallback if the venue Wi-Fi is bad; export of check-in numbers after the event.

## Gotchas

- Each account triggers only one approval email (claimed before sending), so repeating that test
  needs a reject and a fresh sign-up.
- After a deploy, a page that was already open can fail with "Failed to find Server Action". Refresh.
- Large QR sends take about a second per person and run inside one page request (max 60 seconds), so
  batches are capped at 100.
- Email to SJSU addresses was filtered until the DMARC record was added. If mail goes missing, check
  Resend's dashboard first (delivered or not) and spam folders.
- `qr_emailed_at` means "an email was sent", not "the person got it". A wrong address needs fixing
  with Edit, then **Email QR code again** on their page.
- Never edit an applied migration. Add a new one.
