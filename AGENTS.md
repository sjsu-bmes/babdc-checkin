# Working on babdc-checkin

Check-in app for BABDC (Bay Area Biomedical Device Conference), a student-run conference at SJSU.
This file is for any coding agent or person picking the work up, whatever tool they use. Read it,
then `docs/HANDOFF.md` for what is built, what is live, what was decided and what is left.

## Rules (not negotiable)

1. **This repository is public.** Never commit attendee data, exports, spreadsheets, keys, tokens or
   staff email lists. Use only fake data in development. Real exports stay outside this folder and go
   in through the app's Import screen.
2. **Only approved staff may see attendee information.** The database enforces it (row level
   security and lead-only functions in `supabase/migrations`), not just the screens. Keep it that way:
   any new data access needs a rule in the database and a test that tries to get around it.
3. **Work on a branch and open a pull request.** A human merges. Do not push to `main`.
4. **Ask a human before** applying a migration to the live database, sending real emails to real
   people, deleting or changing real data, or changing live settings (Vercel, Supabase, Resend,
   Cloudflare). Say what it will do first.
5. **Never ask anyone to paste a password, key or token into a chat**, and never print secrets or the
   contents of `.env*` files. Do not copy real names or emails from screenshots or files into the repo,
   issues, pull requests or logs.
6. If something private is committed, deleting it is not enough (it stays in history). Tell a lead
   at once so the key can be changed.

## Commands

```bash
npm install
npm run db:start      # local Supabase in Docker (needs Docker Desktop running)
npm run env:local     # writes .env.local pointing at the local stack
npm run seed          # 200 fake attendees and 4 fake staff accounts
npm run dev           # http://localhost:3000   (test inbox: http://127.0.0.1:54324)
npm run typecheck && npm test && npm run build   # run all three before opening a pull request
npx supabase migration up        # apply new migration files to the local database
npx supabase db push --remote --dry-run   # what would run on the LIVE database (read-only)
```

Tests call the local database directly, the way someone bypassing the app would, so the local stack
must be running and seeded. They clean up after themselves. Local test accounts and their password
are in `scripts/fake-accounts.mjs` and exist only in the local database.

## Map

- `app/` Next.js App Router pages and server actions. `proxy.ts` refreshes the sign-in session.
- `lib/` helpers: `viewer.ts` (who is signed in, their role), `supabase.ts`, `import.ts` and
  `import-file.ts` (spreadsheet reading and column guessing), `qr-email.ts` (the QR email and its
  wording, including the event date and place), `notify.ts` (approval emails).
- `supabase/migrations/` the database: tables, row level security, all the lead-only functions.
  `supabase/templates/` the sign-up and password-reset emails. `supabase/config.jsonc` local config.
- `tests/` database-level tests plus a few unit tests. `scripts/` seed data and local setup.
- `.github/workflows/` two checks on every pull request: `Guardrails` (no data files, no secrets)
  and `CI` (typecheck, build, local database, tests).

## Conventions

- Roles: `registration`, `advisor`, `lead` (table `staff`). Leads do everything; registration and
  advisors read attendees and check people in; registration (and leads) may add walk-ins.
- Every privileged action is a `security definer` Postgres function that begins with an `is_lead()`
  (or similar) check, with `execute` revoked from `public, anon, authenticated` and granted back to
  `authenticated`. Copy an existing migration when adding one.
- Migrations are new, date-ordered files; never edit one that has been applied live. Adding an enum
  value goes in its own migration file (it cannot be used in the transaction that adds it).
- A QR code contains only the person's random ID (`attendees.id`). Never put names or emails in it.
- Server actions return a short message on failure; do not leak database error text to the page.
- Plain, short wording in the interface. The people using it are students and volunteers.
- Edits to `supabase/config.jsonc` (such as email templates) need `npx supabase stop` and `start`
  locally, and the same change made by hand in the Supabase dashboard for the live project.

## Live system

Vercel (the app), Supabase (database and sign-in), Resend (email), Cloudflare (DNS for babdc.org).
Details, settings and gotchas are in `docs/HANDOFF.md`. Real settings and keys live only in those
dashboards, never in the repository.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
