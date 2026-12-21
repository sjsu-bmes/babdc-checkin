# babdc-checkin

Check-in app for BABDC, a student-run conference at SJSU.

Picking this up, with any tool? Read [AGENTS.md](AGENTS.md) for the rules and commands, then
[docs/HANDOFF.md](docs/HANDOFF.md) for what is built, what is live and what is left.

## Data rules

This repository is **public**.

- Never commit attendee data, exports, keys or staff email lists.
- Use only fake data in development.
- Keep real exports outside this folder. They are uploaded through the app, not added to the repo.
- Real staff accounts are approved inside the app, never listed in the code.

If something private is committed, deleting the file is not enough: it stays in the
history. Change any exposed key right away and tell a lead.

## Run it on your computer

You need Node 22 or newer and Docker Desktop, running.

```bash
npm install
npm run db:start    # local database; the first run downloads Docker images
npm run env:local   # writes .env.local
npm run seed        # fake attendees and test accounts
npm run dev         # http://localhost:3000
```

Test accounts are in `scripts/fake-accounts.mjs` and exist only in the local database.
Sign-up confirmation emails are caught locally at http://127.0.0.1:54324.
`npm test` checks who can read and change data. `npm run db:reset` empties the database.

## Who can see what

| Account | Attendee details | Approve or remove people |
|---|---|---|
| Signed out or not yet approved | No | No |
| Advisor | Yes | No |
| Registration | Yes, and can add walk-ins | No |
| Lead | Yes, and can add, edit, remove, import and email QR codes | Yes |

The database enforces this (`supabase/migrations`), not only the screens.

## Importing attendees

Leads open **Import**, choose an Excel (.xlsx) or CSV file and match its columns (the screen
guesses them from the titles). The file is read in the browser; only the rows you confirm go to the
server, and nothing is saved until you press Import. A preview shows who is new, who changes and
which rows are skipped.

- People get a random ID the first time. Importing the same or an updated file again never
  creates a second ID or touches check-in and badge records.
- A row is the same person when the names match and the emails do not disagree. A different
  name is a new person, even with the same email, because people can share an email.
- A blank cell never erases saved details. Types (attendee, poster presenter, sponsor, volunteer)
  are only added.
- The logic is `import_attendees` in `supabase/migrations`; the preview and the import run the same code.
- Poster categories: with a category column matched, anyone whose category mentions "poster"
  becomes a poster presenter. A second company/school column is used when the company is empty.
- Address, city, major, SJSU ID and similar columns are never imported.
- One person at a time (walk-ins, invited speakers, panelists): **Add person** in the header (leads and
  the registration team). Types include guest, speaker, advisor and lead.
- Keep real spreadsheets outside this folder. `.gitignore` and the Guardrails check block them.

## Counts, walk-ins and sponsors

- The home page shows how many people are checked in and have their badge, with a breakdown by type.
- **Add person** (leads and the registration team) adds someone at the door or an invited guest. It
  never changes an existing person: a matching name is reported as already in the list. Editing and
  removing stay lead-only.
- **Manage > Sponsors** (leads) compares each sponsor's complimentary registrations (Diamond 6,
  Platinum 4, Gold 3, Silver 2) with the people listed under the same company name. It only warns.

## Forgotten passwords

The sign-in page has a **Forgot your password?** link. It emails a one-time link that signs the
person in to a page where they choose a new password (at least 10 characters). The answer is the same
whether or not the email has an account, so the page cannot be used to find out who is on staff. A
reset does not approve anyone: a lead still has to approve new accounts.

## Fixing and removing people

Leads see an **Edit** link on every person's page. It changes the name, email, company, role, type
and sponsor level (blank boxes really clear the field), and has a **Remove person** button, behind a
tick box, for duplicates and mistakes. Removing deletes the person and their check-in record, so
their QR code stops working. Check-in marks and the QR ID are never changed by an edit.

## Emailing QR codes

Leads open **QR emails**. Send yourself a test, choose the groups (attendees and poster
presenters are ticked by default), choose how many to send now, tick the confirmation and press
Send. Each email holds one person's QR code and nothing else. The database marks people as sent as
they are picked, so nobody is emailed twice, even with two leads pressing at once; anyone whose
email fails is put back and retried next time. A lead can also email or resend one person from
their page. The table shows how many people in each group have an email, so you can see who cannot be emailed.

Resend's free plan allows about 100 emails a day (shared with the website), so large lists go out
in batches. A batch is sent one email at a time and takes about a second per person.

## Approval emails

A lead turns them on per lead under Staff accounts. The server needs `SUPABASE_SECRET_KEY`,
`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` and `APP_URL` (see `.env.example`).
Without them no email is sent. Locally, `npm run env:local` points them at the test inbox.

## Setting up a hosted Supabase project (done for the live site; kept for rebuilding it)

- Keep email confirmation on, and set the minimum password length to 10.
- Set the site URL to the app's address.
- Copy `supabase/templates/confirmation.html` into the "Confirm signup" email template.
- Copy `supabase/templates/recovery.html` into the "Reset password" email template (subject:
  "Reset your BABDC check-in password"). Without it, reset links go to the wrong place.
- Add an email sender; the built-in one is heavily limited.
- Make the first lead once, in the SQL editor, after they sign up and confirm their email.
  Do not commit the address:

```sql
insert into public.staff (user_id, role)
select id, 'lead' from auth.users
where email = 'YOUR_EMAIL' and email_confirmed_at is not null;
```

## Contributing

Work on a branch and open a pull request. The `Guardrails` check fails if a data
file, env file or secret is found. It runs after a push, so check before you push.
