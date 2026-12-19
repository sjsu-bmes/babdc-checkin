-- Leads who want an email when someone is waiting for approval.
alter table public.staff add column approval_notices boolean not null default false;

-- Accounts already announced, so each sends at most one email.
create table public.approval_notices_sent (
  user_id uuid primary key references auth.users (id) on delete cascade,
  sent_at timestamptz not null default now()
);
alter table public.approval_notices_sent enable row level security;
revoke all on public.approval_notices_sent from anon, authenticated;

create function public.set_approval_notices(target uuid, enabled boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.staff set approval_notices = enabled where user_id = target and role = 'lead';
  if not found then
    raise exception 'only leads can get these emails';
  end if;
end
$$;

-- For the server only: it returns lead addresses, which a person waiting must not see.
create function public.claim_approval_notice(target uuid)
returns table (recipient text, waiting text)
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from auth.users where id = target and email_confirmed_at is not null)
     or exists (select 1 from public.staff where user_id = target) then
    return;
  end if;
  insert into public.approval_notices_sent (user_id) values (target) on conflict do nothing;
  if not found then
    return;
  end if;
  return query
    select lead.email::text, newcomer.email::text
    from public.staff s
    join auth.users lead on lead.id = s.user_id
    join auth.users newcomer on newcomer.id = target
    where s.role = 'lead' and s.approval_notices;
end
$$;

-- Adds the setting to what leads see.
drop function public.list_accounts();
create function public.list_accounts()
returns table (user_id uuid, email text, confirmed boolean, role public.staff_role, approval_notices boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, u.email_confirmed_at is not null, s.role,
           coalesce(s.approval_notices, false), u.created_at
    from auth.users u
    left join public.staff s on s.user_id = u.id
    order by (s.role is not null), u.created_at;
end
$$;

revoke execute on function
  public.set_approval_notices(uuid, boolean), public.claim_approval_notice(uuid), public.list_accounts()
  from public, anon, authenticated;
grant execute on function public.set_approval_notices(uuid, boolean), public.list_accounts() to authenticated;
grant execute on function public.claim_approval_notice(uuid) to service_role;
