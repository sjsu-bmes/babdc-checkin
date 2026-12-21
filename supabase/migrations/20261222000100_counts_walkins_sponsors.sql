-- Check-in counts for the desk, walk-ins added by the registration team, and a sponsor allowance report.

-- Everyone, and each type. A person with two types is counted in both rows. Any approved staff.
create function public.attendance_counts()
returns table (kind text, total bigint, checked_in bigint, badges bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select 'all'::text, count(*), count(a.checked_in_at), count(a.badge_picked_up_at) from public.attendees a
    union all
    select (t::text), count(*), count(a.checked_in_at), count(a.badge_picked_up_at)
    from public.attendees a, unnest(a.types) t
    group by t;
end
$$;

-- Adds one person at the door. Leads and the registration team only (not advisors). It never
-- changes an existing person: someone already in the list with the same name, and the same email or
-- no email on one side, is returned as already there.
create function public.add_walk_in(
  new_name text, new_email text, new_organization text, new_ticket_type text,
  new_types public.attendee_type[], new_level public.sponsor_level
) returns table (id uuid, existed boolean)
language plpgsql security definer set search_path = ''
as $$
declare
  clean_name text := trim(coalesce(new_name, ''));
  clean_email text := nullif(trim(coalesce(new_email, '')), '');
  found_id uuid;
  made_id uuid;
begin
  if not exists (select 1 from public.staff s where s.user_id = auth.uid() and s.role in ('lead', 'registration')) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if clean_name = '' then
    raise exception 'enter a name';
  end if;
  if new_types is null or cardinality(new_types) = 0 then
    raise exception 'choose at least one type';
  end if;

  select a.id into found_id from public.attendees a
  where lower(regexp_replace(trim(a.name), '\s+', ' ', 'g')) = lower(regexp_replace(clean_name, '\s+', ' ', 'g'))
    and (clean_email is null or a.email is null or lower(a.email) = lower(clean_email))
  limit 1;
  if found_id is not null then
    return query select found_id, true;
    return;
  end if;

  insert into public.attendees as a (name, email, organization, ticket_type, types, sponsor_level)
  values (
    clean_name, clean_email,
    nullif(trim(coalesce(new_organization, '')), ''),
    nullif(trim(coalesce(new_ticket_type, '')), ''),
    new_types,
    case when 'sponsor' = any (new_types) then new_level end
  )
  returning a.id into made_id;
  return query select made_id, false;
end
$$;

-- Each sponsoring company, its tier's complimentary registrations (Diamond 6, Platinum 4, Gold 3,
-- Silver 2) and how many other people are listed under the same company name. Paid registrations from
-- the same company are counted too, so a high number is a prompt to check, not proof of a problem.
create function public.sponsor_allowances()
returns table (company text, level public.sponsor_level, allowance integer, contacts bigint, registered bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    with norm as (
      select a.*, lower(regexp_replace(trim(a.organization), '\s+', ' ', 'g')) as key
      from public.attendees a where a.organization is not null and trim(a.organization) <> ''
    ),
    sponsors as (
      select n.key, min(n.organization) as company, min(n.sponsor_level) as level, count(*) as contacts
      from norm n where 'sponsor' = any (n.types) and n.sponsor_level is not null
      group by n.key
    )
    select s.company, s.level,
      case s.level when 'diamond' then 6 when 'platinum' then 4 when 'gold' then 3 else 2 end,
      s.contacts,
      (select count(*) from norm n where n.key = s.key and not ('sponsor' = any (n.types)))
    from sponsors s
    order by s.level, s.company;
end
$$;

revoke execute on function
  public.attendance_counts(),
  public.add_walk_in(text, text, text, text, public.attendee_type[], public.sponsor_level),
  public.sponsor_allowances()
  from public, anon, authenticated;
grant execute on function
  public.attendance_counts(),
  public.add_walk_in(text, text, text, text, public.attendee_type[], public.sponsor_level),
  public.sponsor_allowances()
  to authenticated;
