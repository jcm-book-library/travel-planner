-- P006_trips: past trips, with their stops in order.
-- Run after P005_visits.sql. Safe to run again. No place, tick or visit is changed or removed.
-- When it finishes, the result should say "Trips are ready".
--
--   trips (shared)        a past trip is a row with status 'archived'; this file doesn't change that table
--   trip_details          what it was for, how exact its date is, who was there
--   log_visits.trip_id    which trip a visit was on, and trip_sort its place in the route
--   save_trip, delete_trip  save a trip and its stops together, so one is never saved without the other
--
-- A visit on a trip with no date of its own happened when the trip did.

create table if not exists trip_details (
  trip_id     uuid primary key references trips(id) on delete cascade,
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date_kind   text check (date_kind in ('day', 'month', 'year', 'about')),  -- how exact trips.start_date is
  purpose     text,
  people      text[],                               -- as on log_visits: null = not said, empty and no others = on my own
  others      int check (others between 1 and 9999),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users(id),
  deleted_at  timestamptz
);
create index if not exists trip_details_updated_idx on trip_details (updated_at);
create index if not exists trip_details_owner on trip_details (owner_id);

drop trigger if exists trip_details_audit on trip_details;
create trigger trip_details_audit before insert or update on trip_details
  for each row execute function set_audit();

alter table log_visits add column if not exists trip_id uuid references trips(id) on delete set null;
alter table log_visits add column if not exists trip_sort int;
create index if not exists log_visits_trip on log_visits (trip_id) where deleted_at is null;

-- Supabase doesn't open new tables to the app by itself. Signed-in people only, and only their own rows.
grant select, insert, update on trip_details to authenticated;

alter table trip_details enable row level security;
drop policy if exists trip_details_owner on trip_details;
create policy trip_details_owner on trip_details for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid() and is_trip_owner(trip_id));

-- As in P005, plus: only on my own trips.
drop policy if exists log_visits_owner on log_visits;
create policy log_visits_owner on log_visits for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid()
              and exists (select 1 from log_places p where p.id = place_id and p.owner_id = auth.uid())
              and (trip_id is null or is_trip_owner(trip_id)));

-- As in P005, but a visit without a date takes its trip's year.
create or replace function log_visits_years() returns trigger
language plpgsql set search_path = public as $$
begin
  update log_places p set years = t.years
    from (select coalesce(array_agg(distinct d.y order by d.y) filter (where d.y is not null), '{}') as years
            from (select extract(year from coalesce(v.visited_on, tr.start_date))::int as y
                    from log_visits v
                    left join trips tr on tr.id = v.trip_id and tr.deleted_at is null
                   where v.place_id = new.place_id and v.deleted_at is null) d) t
   where p.id = new.place_id and p.years is distinct from t.years;
  return null;
end $$;

-- Takes visits off a trip. One with a date, people or a note of its own stays on its place;
-- one that was only ever a stop goes. `p_keep` are the stops to leave alone.
create or replace function clear_trip_stops(p_trip uuid, p_keep uuid[]) returns void
language sql set search_path = public as $$
  update log_visits
     set trip_id = null, trip_sort = null,
         deleted_at = case when visited_on is null and people is null and others is null and note is null then now() end
   where trip_id = p_trip and deleted_at is null and id <> all (p_keep);
$$;

-- p_stops: [{"id": visit id, "place_id": place id}, ...] in the order I went.
-- Runs as the person calling it, so the rules above still apply. Sending the same trip twice is harmless.
create or replace function save_trip(p_id uuid, p_name text, p_start date, p_kind text, p_purpose text,
                                     p_people text[], p_others int, p_stops jsonb) returns void
language plpgsql set search_path = public as $$
declare keep uuid[] := array(select (s->>'id')::uuid from jsonb_array_elements(p_stops) s);
begin
  if (p_start is null) <> (p_kind is null) then
    raise exception 'A date needs a kind, and a kind needs a date';
  end if;
  if not exists (select 1 from trips where id = p_id) then
    insert into trips (id, name, start_date, status) values (p_id, p_name, p_start, 'archived');
  end if;
  update trips set name = p_name, start_date = p_start
   where id = p_id and status = 'archived' and deleted_at is null;
  if not found then
    raise exception 'Not a past trip of mine';
  end if;

  insert into trip_details (trip_id, owner_id, date_kind, purpose, people, others)
  values (p_id, auth.uid(), p_kind, p_purpose, p_people, p_others)
  on conflict (trip_id) do update
    set date_kind = excluded.date_kind, purpose = excluded.purpose, people = excluded.people, others = excluded.others;

  perform clear_trip_stops(p_id, keep);

  -- Every stop is written even when nothing about it changed: that recounts its place's years.
  insert into log_visits (id, owner_id, place_id, trip_id, trip_sort)
  select (s.stop->>'id')::uuid, auth.uid(), (s.stop->>'place_id')::uuid, p_id, s.n
    from jsonb_array_elements(p_stops) with ordinality as s(stop, n)
  on conflict (id) do update set trip_id = excluded.trip_id, trip_sort = excluded.trip_sort, deleted_at = null;
end $$;

create or replace function delete_trip(p_id uuid) returns void
language plpgsql set search_path = public as $$
begin
  perform clear_trip_stops(p_id, '{}');
  update trips set deleted_at = now() where id = p_id and status = 'archived';
  if not found then
    raise exception 'Not a past trip of mine';
  end if;
end $$;

revoke execute on function clear_trip_stops(uuid, uuid[]),
  save_trip(uuid, text, date, text, text, text[], int, jsonb), delete_trip(uuid) from public;
grant execute on function clear_trip_stops(uuid, uuid[]),
  save_trip(uuid, text, date, text, text, text[], int, jsonb), delete_trip(uuid) to authenticated;

notify pgrst, 'reload schema';

-- Checks that the app can reach everything it needs.
select case
  when has_table_privilege('authenticated', 'trip_details', 'select')
   and has_table_privilege('authenticated', 'trip_details', 'insert')
   and has_table_privilege('authenticated', 'trip_details', 'update')
   and has_table_privilege('authenticated', 'log_visits', 'select')
   and has_table_privilege('authenticated', 'log_visits', 'insert')
   and has_table_privilege('authenticated', 'log_visits', 'update')
   and has_table_privilege('authenticated', 'trips', 'select')
   and has_table_privilege('authenticated', 'trips', 'insert')
   and has_table_privilege('authenticated', 'trips', 'update')
  then 'Trips are ready'
  else 'Not quite: send this to Claude'
end as result;
