-- Invited guests (speakers, panelists) and advisors who are not importing a paid ticket.
-- Added in their own migration: a new enum value cannot be used in the transaction that adds it.
alter type public.attendee_type add value if not exists 'advisor';
alter type public.attendee_type add value if not exists 'guest';
-- A fourth sponsor tier, above platinum.
alter type public.sponsor_level add value if not exists 'diamond' before 'platinum';
