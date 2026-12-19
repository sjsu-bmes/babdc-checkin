-- Check-in and badge pickup. Approved staff only; attendees stay read-only otherwise.

-- Marks or undoes one step. Returns false if it was already in that state,
-- so two people scanning the same code cannot both record it.
create function public.set_attendance(target uuid, step text, done boolean) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if step = 'check_in' then
    update public.attendees
    set checked_in_at = case when done then now() end,
        checked_in_by = case when done then auth.uid() end
    where id = target and (checked_in_at is null) = done;
  elsif step = 'badge' then
    update public.attendees
    set badge_picked_up_at = case when done then now() end,
        badge_picked_up_by = case when done then auth.uid() end
    where id = target and (badge_picked_up_at is null) = done;
  else
    raise exception 'unknown step';
  end if;
  return found;
end
$$;

-- Who recorded each step, for approved staff.
create function public.attendance_by(target uuid)
returns table (checked_in_by text, badge_by text)
language sql stable security definer set search_path = ''
as $$
  select c.email::text, b.email::text
  from public.attendees a
  left join auth.users c on c.id = a.checked_in_by
  left join auth.users b on b.id = a.badge_picked_up_by
  where a.id = target and public.is_staff()
$$;

revoke execute on function public.set_attendance(uuid, text, boolean), public.attendance_by(uuid) from public, anon;
grant execute on function public.set_attendance(uuid, text, boolean), public.attendance_by(uuid) to authenticated;
