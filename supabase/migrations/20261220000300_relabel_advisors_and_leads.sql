-- The volunteer list was imported with everyone as a volunteer and the team in the ticket type
-- ("Advisor", "Registration (Lead)"). This gives advisors and team leads their own type.
-- Only people who are exactly a volunteer are changed, so nothing else is touched.
update public.attendees
set types = array['advisor']::public.attendee_type[]
where types = array['volunteer']::public.attendee_type[]
  and ticket_type = 'Advisor';

update public.attendees
set types = array['lead']::public.attendee_type[]
where types = array['volunteer']::public.attendee_type[]
  and ticket_type ilike '%(lead)';
