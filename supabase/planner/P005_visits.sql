-- P005_visits: each time I was somewhere, with a date that can be rough.
-- Run after P004_unable.sql. Safe to run again, until P006 has been run (it then stops by itself). No place or tick is changed or removed:
-- every year already typed on a place becomes a visit with that year.
--
--   log_visits              one row per time I was at a place in log_places
--   log_places.times_about  "been about 7 times", when the count comes before the dates
--   log_places.years        now worked out from the visits, so the countries' years stay right

-- P006 builds on this file and replaces parts of it, so running this one afterwards would undo them.
do $$
begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'log_visits' and column_name = 'trip_id') then
    raise exception 'P006_trips.sql has already been run, so this file is not needed. Nothing was changed.';
  end if;
end $$;

create table if not exists log_visits (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  place_id    uuid not null references log_places(id) on delete cascade,
  visited_on  date,                                 -- a month is stored as its 1st, a year as 1 Jan
  date_kind   text check (date_kind in ('day', 'month', 'year', 'about')),  -- how exact that is
  people      text[],                               -- names; null = not said, empty and no others = on my own
  others      int check (others between 1 and 9999),  -- "and 11 others"
  note        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users(id),
  deleted_at  timestamptz,
  check ((visited_on is null) = (date_kind is null))
);

alter table log_places add column if not exists times_about int check (times_about between 1 and 9999);

create index if not exists log_visits_updated_idx on log_visits (updated_at);
create index if not exists log_visits_owner on log_visits (owner_id) where deleted_at is null;
create index if not exists log_visits_place on log_visits (place_id) where deleted_at is null;

drop trigger if exists log_visits_audit on log_visits;
create trigger log_visits_audit before insert or update on log_visits
  for each row execute function set_audit();

-- Since 30 Oct 26 Supabase doesn't open new tables to the app by itself. Signed-in people only;
-- the policy below still limits each person to their own rows.
grant select, insert, update on log_visits to authenticated;

-- Private to me, and only on my own places.
alter table log_visits enable row level security;
drop policy if exists log_visits_owner on log_visits;
create policy log_visits_owner on log_visits for all
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid()
              and exists (select 1 from log_places p where p.id = place_id and p.owner_id = auth.uid()));

-- Years already typed become visits. This comes before the trigger below, and skips years that
-- already have a visit, so running it again adds nothing twice.
insert into log_visits (owner_id, place_id, visited_on, date_kind)
select p.owner_id, p.id, make_date(y, 1, 1), 'year'
  from log_places p cross join lateral (select distinct unnest(p.years) as y) t
 where p.deleted_at is null
   and not exists (select 1 from log_visits v
                    where v.place_id = p.id and v.deleted_at is null and extract(year from v.visited_on) = y);

create or replace function log_visits_years() returns trigger
language plpgsql set search_path = public as $$
begin
  update log_places p set years = t.years
    from (select coalesce(array_agg(distinct extract(year from visited_on)::int order by extract(year from visited_on)::int)
                          filter (where visited_on is not null), '{}') as years
            from log_visits where place_id = new.place_id and deleted_at is null) t
   where p.id = new.place_id and p.years is distinct from t.years;
  return null;
end $$;

drop trigger if exists log_visits_years on log_visits;
create trigger log_visits_years after insert or update on log_visits
  for each row execute function log_visits_years();
