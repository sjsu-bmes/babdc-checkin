-- Team leads get their own type. In its own migration: a new enum value cannot be used in the
-- transaction that adds it.
alter type public.attendee_type add value if not exists 'lead';
