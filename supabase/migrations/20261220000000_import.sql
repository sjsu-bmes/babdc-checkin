-- Importing attendees from a spreadsheet, leads only.
--
-- One call does a dry run (nothing is saved) or the real import, using the same code for both,
-- so the preview a lead sees is what the import then does.
--
-- Matching: a row is the same person as an existing attendee when the names match (ignoring
-- capitals and extra spaces) and the emails do not disagree (a blank email on either side is fine).
-- Matched people keep their ID, so QR codes never change, and their check-in and badge records
-- are never touched. A blank cell in the file never erases what is already saved. Types are only added.
-- A row with a different name is a new person, even if the email is already used: two people can
-- share one email (someone buying tickets for a colleague), and a wrong merge would be worse than a
-- duplicate the lead can see in the preview.

create function public.import_attendees(
  people jsonb,
  add_types public.attendee_type[],
  dry_run boolean default true
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  r record;
  hit public.attendees;
  nm text;
  em text;
  org text;
  tix text;
  lvl_text text;
  lvl public.sponsor_level;
  tset public.attendee_type[];
  row_types public.attendee_type[];
  person_id uuid;
  action text;
  note text;
  changes text[];
  other_name text;
  new_id uuid;
  seen uuid[] := '{}';
  outcomes jsonb[] := '{}';
  n_new int := 0;
  n_updated int := 0;
  n_same int := 0;
  n_dup int := 0;
  n_skipped int := 0;
  n_notes int := 0;
begin
  if not public.is_lead() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if people is null or jsonb_typeof(people) <> 'array' then
    raise exception 'people must be a list';
  end if;
  if jsonb_array_length(people) > 5000 then
    raise exception 'too many rows (the limit is 5000)';
  end if;
  if add_types is null or cardinality(add_types) = 0 then
    raise exception 'choose at least one type';
  end if;
  select array_agg(distinct t order by t) into tset from unnest(add_types) t;

  begin
    for r in
      select e.ord, x.*
      from jsonb_array_elements(people) with ordinality as e(v, ord),
           jsonb_to_record(e.v) as x("row" int, name text, email text, organization text, ticket_type text, sponsor_level text, types text[])
      order by e.ord
    loop
      nm := nullif(regexp_replace(trim(coalesce(r.name, '')), '\s+', ' ', 'g'), '');
      em := nullif(lower(trim(coalesce(r.email, ''))), '');
      org := nullif(regexp_replace(trim(coalesce(r.organization, '')), '\s+', ' ', 'g'), '');
      tix := nullif(regexp_replace(trim(coalesce(r.ticket_type, '')), '\s+', ' ', 'g'), '');
      lvl_text := nullif(lower(trim(coalesce(r.sponsor_level, ''))), '');
      note := null;
      changes := '{}';
      hit := null;
      person_id := null;
      -- A row can carry its own types (for example a poster category). Otherwise it gets the import's types.
      row_types := tset;
      if r.types is not null and cardinality(r.types) > 0 then
        select array_agg(distinct t::public.attendee_type order by t::public.attendee_type) into row_types from unnest(r.types) t;
      end if;

      lvl := null;
      if lvl_text in ('diamond', 'platinum', 'gold', 'silver') then
        lvl := lvl_text::public.sponsor_level;
      elsif lvl_text is not null then
        note := 'Sponsor level "' || left(trim(r.sponsor_level), 40) || '" is not diamond, platinum, gold or silver, so it was left out';
      end if;

      if nm is null then
        action := 'skipped'; note := 'No name';
      elsif char_length(nm) > 200 or char_length(coalesce(org, '')) > 200 or char_length(coalesce(tix, '')) > 200 then
        action := 'skipped'; note := 'A value is longer than 200 characters';
      elsif em is not null and (char_length(em) > 200 or em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then
        action := 'skipped'; note := 'The email does not look right';
      else
        select * into hit from public.attendees a
        where lower(a.name) = lower(nm)
          and (em is null or a.email is null or lower(a.email) = em)
        order by (lower(a.email) is not distinct from em) desc, a.created_at
        limit 1;

        if hit.id is null then
          action := 'new';
          if em is not null then
            select a.name into other_name from public.attendees a where lower(a.email) = em limit 1;
            if other_name is not null then
              note := 'This email is already used by ' || other_name || '; added as a separate person';
            end if;
          end if;
          insert into public.attendees (name, email, types, sponsor_level, ticket_type, organization)
          values (nm, em, row_types, lvl, tix, org)
          returning id into new_id;
          seen := seen || new_id;
          person_id := new_id;
        elsif hit.id = any (seen) then
          person_id := hit.id;
          action := 'duplicate';
          note := 'The same person appears earlier in this file';
        else
          seen := seen || hit.id;
          person_id := hit.id;
          if em is not null and lower(hit.email) is distinct from em then changes := array_append(changes, 'email'); end if;
          if org is not null and org is distinct from hit.organization then changes := array_append(changes, 'company'); end if;
          if tix is not null and tix is distinct from hit.ticket_type then changes := array_append(changes, 'ticket type'); end if;
          if lvl is not null and lvl is distinct from hit.sponsor_level then changes := array_append(changes, 'sponsor level'); end if;
          if not (row_types <@ hit.types) then changes := array_append(changes, 'type'); end if;
          if cardinality(changes) = 0 then
            action := 'unchanged';
          else
            action := 'updated';
            update public.attendees set
              email = coalesce(em, email),
              organization = coalesce(org, organization),
              ticket_type = coalesce(tix, ticket_type),
              sponsor_level = coalesce(lvl, sponsor_level),
              types = (select array_agg(distinct t order by t) from unnest(hit.types || row_types) t)
            where id = hit.id;
          end if;
        end if;
      end if;

      case action
        when 'new' then n_new := n_new + 1;
        when 'updated' then n_updated := n_updated + 1;
        when 'unchanged' then n_same := n_same + 1;
        when 'duplicate' then n_dup := n_dup + 1;
        else n_skipped := n_skipped + 1;
      end case;
      if note is not null and action not in ('skipped', 'duplicate') then n_notes := n_notes + 1; end if;

      outcomes := outcomes || jsonb_build_object(
        'row', coalesce(r."row", r.ord::int), 'id', person_id, 'name', nm, 'email', em,
        'action', action, 'changes', to_jsonb(changes), 'note', note);
    end loop;

    -- A dry run undoes everything above. Variables keep their values; only the saved rows are rolled back.
    if dry_run then
      raise exception 'dry run' using errcode = 'XDRY0';
    end if;
  exception when sqlstate 'XDRY0' then
    null;
  end;

  return jsonb_build_object(
    'dry_run', dry_run,
    'new', n_new, 'updated', n_updated, 'unchanged', n_same,
    'duplicates', n_dup, 'skipped', n_skipped, 'notes', n_notes,
    'rows', to_jsonb(outcomes));
end
$$;

revoke execute on function public.import_attendees(jsonb, public.attendee_type[], boolean)
  from public, anon, authenticated;
grant execute on function public.import_attendees(jsonb, public.attendee_type[], boolean) to authenticated;
