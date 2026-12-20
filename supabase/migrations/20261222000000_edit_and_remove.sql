-- Leads can fix a person's details or remove them. Everything else stays read-only for the app.

-- Unlike the import, an edit may blank a field: clearing the email box really removes the email.
create function public.update_attendee(
  target uuid, new_name text, new_email text, new_organization text, new_ticket_type text,
  new_types public.attendee_type[], new_level public.sponsor_level
) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if new_name is null or length(trim(new_name)) = 0 then
    raise exception 'enter a name';
  end if;
  if new_types is null or cardinality(new_types) = 0 then
    raise exception 'choose at least one type';
  end if;
  update public.attendees set
    name = trim(new_name),
    email = nullif(trim(coalesce(new_email, '')), ''),
    organization = nullif(trim(coalesce(new_organization, '')), ''),
    ticket_type = nullif(trim(coalesce(new_ticket_type, '')), ''),
    types = new_types,
    sponsor_level = case when 'sponsor' = any (new_types) then new_level else null end
  where id = target;
  if not found then
    raise exception 'no such person';
  end if;
end
$$;

create function public.delete_attendee(target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  delete from public.attendees where id = target;
  if not found then
    raise exception 'no such person';
  end if;
end
$$;

revoke execute on function
  public.update_attendee(uuid, text, text, text, text, public.attendee_type[], public.sponsor_level),
  public.delete_attendee(uuid)
  from public, anon, authenticated;
grant execute on function
  public.update_attendee(uuid, text, text, text, text, public.attendee_type[], public.sponsor_level),
  public.delete_attendee(uuid)
  to authenticated;
