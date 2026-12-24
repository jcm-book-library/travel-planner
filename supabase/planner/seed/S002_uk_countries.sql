-- S002_uk_countries: England, Northern Ireland, Scotland and Wales as countries to tick.
-- Run after S001_countries.sql. Safe to run again; never touches anyone's ticks.
-- They count as the UK, once, in the UN 193 figure (part_of).

insert into list_items (list_id, item_key, name, country_code, lat, lng, kind, extra, sort) values
  ('countries', 'GB-ENG', 'England', 'GB', 52.61, -1.40, 'country', '{"un":false,"continent":"Europe","part_of":"GB"}', 251),
  ('countries', 'GB-NIR', 'Northern Ireland', 'GB', 54.66, -6.47, 'country', '{"un":false,"continent":"Europe","part_of":"GB"}', 252),
  ('countries', 'GB-SCT', 'Scotland', 'GB', 56.79, -4.05, 'country', '{"un":false,"continent":"Europe","part_of":"GB"}', 253),
  ('countries', 'GB-WLS', 'Wales', 'GB', 52.14, -3.64, 'country', '{"un":false,"continent":"Europe","part_of":"GB"}', 254)
on conflict (list_id, item_key) do update
  set name = excluded.name, country_code = excluded.country_code, lat = excluded.lat, lng = excluded.lng,
      kind = excluded.kind, extra = excluded.extra, sort = excluded.sort, deleted_at = null;
