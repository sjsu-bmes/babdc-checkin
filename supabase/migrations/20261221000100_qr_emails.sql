-- Emailing QR codes, started by a lead. The database remembers who has been sent one, so pressing
-- the button twice, or two leads at once, never emails the same person twice.

alter table public.attendees
  add column qr_emailed_at timestamptz,
  add column qr_emailed_by uuid references auth.users (id) on delete set null;

-- How many people are in each group, how many have an email, and how many were already sent one.
-- A person with two types is counted in both groups.
create function public.qr_email_counts()
returns table (kind public.attendee_type, total bigint, with_email bigint, sent bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select t, count(*), count(a.email), count(a.qr_emailed_at)
    from public.attendees a, unnest(a.types) t
    group by t
    order by t;
end
$$;

-- How many different people would be emailed for these groups.
create function public.qr_email_waiting(send_types public.attendee_type[]) returns bigint
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return (select count(*) from public.attendees p
          where p.types && send_types and p.email is not null and p.qr_emailed_at is null);
end
$$;

-- Picks the next people to email and marks them as sent in the same step. Anyone who then fails to
-- send is put back with release_qr_email. Locked rows are skipped, so two leads pressing at once
-- get different people.
create function public.claim_qr_emails(send_types public.attendee_type[], batch integer)
returns table (id uuid, name text, email text)
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if send_types is null or cardinality(send_types) = 0 then
    raise exception 'choose who to email';
  end if;
  if batch is null or batch < 1 or batch > 200 then
    raise exception 'the batch size must be between 1 and 200';
  end if;
  return query
    update public.attendees a
    set qr_emailed_at = now(), qr_emailed_by = auth.uid()
    where a.id in (
      select p.id from public.attendees p
      where p.types && send_types and p.email is not null and p.qr_emailed_at is null
      order by p.created_at, p.id
      limit batch
      for update skip locked
    )
    returning a.id, a.name, a.email;
end
$$;

create function public.release_qr_email(target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.attendees set qr_emailed_at = null, qr_emailed_by = null where id = target;
end
$$;

-- For one person sent by hand (including a resend) once the email has gone out.
create function public.mark_qr_emailed(target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.attendees set qr_emailed_at = now(), qr_emailed_by = auth.uid() where id = target;
end
$$;

revoke execute on function
  public.qr_email_counts(), public.qr_email_waiting(public.attendee_type[]),
  public.claim_qr_emails(public.attendee_type[], integer),
  public.release_qr_email(uuid), public.mark_qr_emailed(uuid)
  from public, anon, authenticated;
grant execute on function
  public.qr_email_counts(), public.qr_email_waiting(public.attendee_type[]),
  public.claim_qr_emails(public.attendee_type[], integer),
  public.release_qr_email(uuid), public.mark_qr_emailed(uuid)
  to authenticated;
