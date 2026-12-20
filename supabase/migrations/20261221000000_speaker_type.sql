-- Speakers get their own type, so a lead can include them in the QR emails (or not) without
-- also including the alumni panel and other guests. In its own migration: a new enum value
-- cannot be used in the transaction that adds it.
alter type public.attendee_type add value if not exists 'speaker';
