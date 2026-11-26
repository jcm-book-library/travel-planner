-- P001_globe: the globe's tables (planner-only). DRAFT, 26 Nov 26: do not run until the owner approves.
-- Run after travel-app's 0001_core.sql and 0002_planner_requests.sql (uses set_audit(), is_trip_member()).
--
--   lists        checklists: built-in (countries, UNESCO, capitals, sports) or my own
--   list_items   the things on a list, with a rough point for the map
--   log_places   anywhere I've been, trip or not (cities, towns, venues...)
--   marks        my tick on a list item: been or want
--   my_countries one row per country I've been to, with the years (a view)

-- ---------------------------------------------------------------- lists

create table lists (
  id           text primary key,                    -- 'countries', 'unesco', 'f1-circuits', or a uuid string for my own
  owner_id     uuid references auth.users(id) on delete cascade,  -- null = built-in, everyone signed in can read
  name         text not null,
  description  text,
  source       text,                                -- e.g. 'Wikidata (CC0)'
  as_of        date,                                -- when the built-in list was last refreshed
  sort         int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  updated_by   uuid references auth.users(id),
  deleted_at   timestamptz
);

create table list_items (
  id            uuid primary key default gen_random_uuid(),
  list_id       text not null references lists(id) on delete cascade,
  item_key      text not null,                      -- stable id inside the list: ISO code, Wikidata id ('Q2981')...
  name          text not null,
  country_code  char(2) check (country_code ~ '^[A-Z]{2}$'),
  lat           double precision,
  lng           double precision,
  kind          text check (kind in ('country', 'city', 'town', 'site', 'venue', 'nature', 'other')),
  extra         jsonb not null default '{}',        -- list-specific detail, e.g. {"inscribed": 1994, "category": "cultural"}
  sort          int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references auth.users(id),
  deleted_at    timestamptz,
  unique (list_id, item_key)
);

-- ----------------------------------------------------------- my places

create table log_places (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name          text not null,
  kind          text not null default 'city'
                check (kind in ('home', 'city', 'town', 'site', 'venue', 'nature', 'other')),
  country_code  char(2) check (country_code ~ '^[A-Z]{2}$'),
  lat           double precision,
  lng           double precision,
  years         int[] not null default '{}',
  list_item_id  uuid references list_items(id),     -- optional: this place is also a list item
  note          text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references auth.users(id),
  deleted_at    timestamptz,
  check ((lat is null) = (lng is null))
);

-- ---------------------------------------------------------------- marks

create table marks (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  list_item_id  uuid not null references list_items(id) on delete cascade,
  state         text not null check (state in ('been', 'want')),
  years         int[] not null default '{}',
  note          text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references auth.users(id),
  deleted_at    timestamptz
);
-- one live mark per person per item
create unique index marks_one_per_item on marks (owner_id, list_item_id) where deleted_at is null;

-- ------------------------------------------------------ audit + indexes

do $$
declare t text;
begin
  foreach t in array array['lists', 'list_items', 'log_places', 'marks'] loop
    execute format('create trigger %I before insert or update on %I
                    for each row execute function set_audit()', t || '_audit', t);
    execute format('create index %I on %I (updated_at)', t || '_updated_idx', t);
  end loop;
end $$;

create index list_items_list on list_items (list_id) where deleted_at is null;
create index log_places_owner on log_places (owner_id) where deleted_at is null;
create index marks_owner on marks (owner_id) where deleted_at is null;

-- ------------------------------------------------------------------ RLS
-- No DELETE policies: rows are soft-deleted by setting deleted_at.
-- Built-in lists (owner_id null) are loaded in the SQL editor, which bypasses RLS;
-- the app can read them but never change them.

alter table lists       enable row level security;
alter table list_items  enable row level security;
alter table log_places  enable row level security;
alter table marks       enable row level security;

create policy lists_select on lists for select
  using (auth.uid() is not null and (owner_id is null or owner_id = auth.uid()));
create policy lists_insert on lists for insert with check (owner_id = auth.uid());
create policy lists_update on lists for update
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy list_items_select on list_items for select
  using (exists (select 1 from lists l where l.id = list_id
                 and auth.uid() is not null and (l.owner_id is null or l.owner_id = auth.uid())));
create policy list_items_insert on list_items for insert
  with check (exists (select 1 from lists l where l.id = list_id and l.owner_id = auth.uid()));
create policy list_items_update on list_items for update
  using (exists (select 1 from lists l where l.id = list_id and l.owner_id = auth.uid()))
  with check (exists (select 1 from lists l where l.id = list_id and l.owner_id = auth.uid()));

create policy log_places_owner on log_places for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy marks_owner on marks for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ------------------------------------------------------- my_countries
-- A country counts as visited if I ticked it, logged a place in it, or a visit
-- or city on one of my (non-draft) trips is in it. security_invoker makes the
-- view obey the RLS of the tables underneath, so it only ever shows my rows.

create view my_countries with (security_invoker = true) as
with hits as (
  select li.item_key as country_code, m.years
    from marks m join list_items li on li.id = m.list_item_id
   where li.list_id = 'countries' and m.state = 'been'
     and m.owner_id = auth.uid() and m.deleted_at is null and li.deleted_at is null
  union all
  select country_code, years
    from log_places
   where owner_id = auth.uid() and country_code is not null and deleted_at is null
  union all
  select v.country_code, array[extract(year from coalesce(v.visited_at, t.start_date::timestamptz))::int]
    from visits v join trips t on t.id = v.trip_id
   where v.country_code is not null and v.deleted_at is null
     and t.status <> 'draft' and t.deleted_at is null and is_trip_member(t.id)
  union all
  select c.country_code, array[extract(year from t.start_date)::int]
    from cities c join trips t on t.id = c.trip_id
   where c.country_code is not null and c.deleted_at is null
     and t.status <> 'draft' and t.deleted_at is null and is_trip_member(t.id)
)
select h.country_code,
       coalesce(array_agg(distinct u.y order by u.y) filter (where u.y is not null), '{}') as years
  from hits h left join lateral unnest(h.years) as u(y) on true
 group by h.country_code;

-- ------------------------------------------------------ built-in lists
-- Rows only; the items are loaded from seed files (supabase/planner/seed/*.sql),
-- generated from public data in a Claude session.

insert into lists (id, name, description, source, sort) values
  ('countries',   'Countries',              'UN member states (193), plus other territories shown but not counted', 'Natural Earth + UN list', 1),
  ('unesco',      'UNESCO World Heritage',  'Inscribed World Heritage sites', 'Wikidata (CC0)', 2),
  ('capitals',    'Capital cities',         'Capitals of UN member states', 'Wikidata (CC0)', 3),
  ('grand-slams', 'Grand Slam venues',      'The four tennis majors', 'Wikidata (CC0)', 10),
  ('f1-circuits', 'F1 circuits',            'Circuits on the current Formula 1 calendar', 'Wikidata (CC0)', 11);
