-- Staff access and attendees.
-- Signing up gives no access. A person can read attendees only once they have a row in public.staff.

create type public.staff_role as enum ('registration', 'lead', 'advisor');
create type public.attendee_type as enum ('attendee', 'poster_presenter', 'sponsor', 'volunteer');
create type public.sponsor_level as enum ('platinum', 'gold', 'silver');

create table public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.staff_role not null,
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz not null default now()
);

create table public.attendees (
  -- Random, and the only thing a QR code will contain.
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  email text,
  types public.attendee_type[] not null check (cardinality(types) > 0),
  sponsor_level public.sponsor_level,
  ticket_type text,
  organization text,
  checked_in_at timestamptz,
  checked_in_by uuid references auth.users (id) on delete set null,
  badge_picked_up_at timestamptz,
  badge_picked_up_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create function public.is_staff() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff where user_id = auth.uid()) $$;

create function public.is_lead() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.staff where user_id = auth.uid() and role = 'lead') $$;

alter table public.staff enable row level security;
alter table public.attendees enable row level security;

revoke all on public.staff, public.attendees from anon, authenticated;
grant select on public.staff, public.attendees to authenticated;
-- The server-side admin key, used only by trusted scripts.
grant all on public.staff, public.attendees to service_role;

create policy "read own staff row" on public.staff
  for select to authenticated using (user_id = (select auth.uid()));

create policy "staff read attendees" on public.attendees
  for select to authenticated using ((select public.is_staff()));

-- Runs as the caller, so the policy above applies. position() treats the text literally.
create function public.search_attendees(query text) returns setof public.attendees
language sql stable security invoker set search_path = ''
as $$
  select * from public.attendees
  where position(lower(trim(query)) in lower(name)) > 0
     or position(lower(trim(query)) in lower(coalesce(email, ''))) > 0
  order by name
  limit 50
$$;

-- Account management, leads only.
create function public.list_accounts()
returns table (user_id uuid, email text, confirmed boolean, role public.staff_role, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, u.email_confirmed_at is not null, s.role, u.created_at
    from auth.users u
    left join public.staff s on s.user_id = u.id
    order by (s.role is not null), u.created_at;
end
$$;

-- new_role null removes access. Leads cannot change their own, so one lead always remains.
create function public.set_staff_role(target uuid, new_role public.staff_role) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  -- One change at a time, so two leads cannot remove each other.
  lock table public.staff in exclusive mode;
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if target = auth.uid() then
    raise exception 'you cannot change your own access';
  end if;
  if new_role is null then
    delete from public.staff where user_id = target;
    return;
  end if;
  if not exists (select 1 from auth.users where id = target and email_confirmed_at is not null) then
    raise exception 'that account has not confirmed its email';
  end if;
  insert into public.staff (user_id, role, approved_by)
  values (target, new_role, auth.uid())
  on conflict (user_id) do update
    set role = excluded.role, approved_by = excluded.approved_by, approved_at = now();
end
$$;

-- Deletes an account that was never approved.
create function public.reject_account(target uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  lock table public.staff in exclusive mode;
  if exists (select 1 from public.staff where user_id = target) then
    raise exception 'remove their access first';
  end if;
  delete from auth.users where id = target;
end
$$;

revoke execute on function
  public.is_staff(), public.is_lead(), public.search_attendees(text), public.list_accounts(),
  public.set_staff_role(uuid, public.staff_role), public.reject_account(uuid)
  from public, anon;
grant execute on function
  public.is_staff(), public.is_lead(), public.search_attendees(text), public.list_accounts(),
  public.set_staff_role(uuid, public.staff_role), public.reject_account(uuid)
  to authenticated;
