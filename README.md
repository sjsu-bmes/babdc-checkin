# babdc-checkin

Check-in app for BABDC, a student-run conference at SJSU.

## Data rules

This repository is **public**.

- Never commit attendee data, exports, keys or staff email lists.
- Use only fake data in development.
- Keep real exports outside this folder. They are uploaded through the app, not added to the repo.
- Real staff accounts are approved inside the app, never listed in the code.

If something private is committed, deleting the file is not enough: it stays in the
history. Change any exposed key right away and tell a lead.

## Contributing

Work on a branch and open a pull request. The `Guardrails` check fails if a data
file, env file or secret is found. It runs after a push, so check before you push.
