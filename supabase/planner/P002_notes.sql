-- P002_notes: make `ideas` work as the Planner's notes (restaurants, things to do, places, links).
-- DRAFT, 27 Nov 26. Run after travel-app's 0001 + 0002 and P001_globe.sql.
-- `ideas` was created in travel-app's 0001_core.sql as "reserved for the planner"; from 27 Nov 26
-- the Planner owns its changes (see supabase/requests/for-travel-app.md).
--
-- A note needs only a title. Everything else is optional and can be added later:
-- a country, a rough pin (then it shows on the globe), tags, a link.

alter table ideas
  add column status        text not null default 'inbox'
                           check (status in ('inbox', 'keep', 'done', 'dropped')),
  add column starred       boolean not null default false,
  add column country_code  char(2) check (country_code ~ '^[A-Z]{2}$'),
  add column place_label   text,                       -- "Hội An, Vietnam" or "near the old town"
  add column log_place_id  uuid references log_places(id),  -- set when a note becomes a place I've been
  add constraint ideas_kind_check
    check (kind is null or kind in ('note', 'restaurant', 'activity', 'place', 'destination', 'link')),
  add constraint ideas_pin_check check ((lat is null) = (lng is null));

alter table ideas alter column kind set default 'note';

create index ideas_owner on ideas (owner_id) where deleted_at is null;
