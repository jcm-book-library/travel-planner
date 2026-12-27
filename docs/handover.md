# Handover (24 Dec 26, after the globe)

Start a new session by reading `CLAUDE.md`, then `docs/plan.md`, then this file.

## Where things stand
- **Live:** https://jcm-book-library.github.io/travel-planner/ (built by `.github/workflows/pages.yml` from `main`).
- **Milestones 1 (shell), 2 (notes) and 3 (globe):** merged.
- **City search:** merged.
- **Globe colours, sidebar list, Insights tab:** merged, and `P003_next_trip.sql` has been run. The owner has filled in their countries and many cities, and likes it.
- **Trips (step 2 of `docs/trips.md`):** built on branch `claude/pensive-fermi-52m28l`, not merged. `P006_trips.sql` has been run; without it the Trips tab says so and everything else works. **Next:** memories (step 3), once the owner has tried trips. The photo evenings can start now.
- **Main page, flat map, unable, shrinking pins:** merged 25 Dec 26, `P004_unable.sql` has been run, and the owner is happy with it on the iPhone.
- **Focus on a tapped country, UNESCO sites:** merged 26 Dec 26, `S003_unesco.sql` has been run.
- **Visits, and a smaller country card:** merged 26 Dec 26. The laptop then said "Couldn't load your places" because P005 did not open `log_visits` to the app. The owner ran the missing grant and it works; P005 now includes it.
- **New tables need a `grant`:** since 30 Oct 26 Supabase doesn't open new tables to the app by itself. Every new planner table needs `grant select, insert, update on <table> to authenticated;`, and local test databases must not grant by default, or they hide it.
- **Access to `trips`:** the live app could read `trips` but not write to it. `P006_trips.sql` and the missing grant have both been run (27 Dec 26: "Trips are ready. Was missing: insert, update"). The other shared tables probably need the same (CR-07). When testing SQL, open only what the live app is known to use.
- **Trips design:** `docs/trips.md`, seen and approved by the owner (26 Dec 26). The owner has a much-visited city to try it with in the live app; keep its name out of this public repo.
- **Mock-ups** of the main page and trips: https://claude.ai/artifact/THTXxsenbNiWG2TJTzK5U7 (private to the owner, made-up data). All built except memories.
- **People:** settled, a few names plus a number for the rest.
- **On hold:** the other lists (capitals, sports) and stats, until the direction discussion (`docs/plan.md`).
- **Database:** travel-app `0001`, `0002`, then `P001`, `P002` have been run. `supabase/planner/seed/S001_countries.sql` has been run too, and ticking a country works on the owner's iPhone (24 Dec 26). Tested on a throwaway Postgres with a two-user check.
- **Sign-in:** email + password; sign-ups are off. GitHub variables `VITE_SUPABASE_URL` (no `/rest/v1/`) and `VITE_SUPABASE_ANON_KEY`.

## The globe: how it's put together (`src/features/globe/`)
- `GlobeMap.tsx`: the MapLibre globe, used by the Globe tab and by `PinPicker.tsx`. Plain and satellite share one style.
- `world.topo.json`: country shapes, made by `tools/build-world.mjs` from Natural Earth. The same script writes the countries SQL. Overseas territories count separately; areas without a code follow the UN's view.
- `world.ts`: finds the country under a tap without a look-up. `lib/geocode.ts`: one Nominatim look-up when "Use this pin" is tapped.
- `useGlobeData.ts`: loads ticks, places, `my_countries` and pinned notes. Without a database it runs in memory, which is what the e2e tests use.
- At whole-globe view a tap goes to the continent; closer in it opens the country, place or note.
- The map library loads only with the Globe tab or a pin.

- The UK is four shapes and four ticks (`GB-SCT` and so on). Places and notes still store `GB`; the pin says which part (`splitUk` in `logic.ts`). An old UK tick stays in My list as "which part?" until removed.
- `supabase/planner/seed/S002_uk_countries.sql` has been run (24 Dec 26).

- **Flat map** (`flat.ts`): the map library only draws Mercator, so points are moved to where Equal Earth puts them. Anything read back from the map goes through `fromFlat`.
- `GlobeMap` starts a new map for each view and colour scheme; reusing one crashed when switching.
- `changeMark` in `logic.ts` works out what a tick becomes. `next_trip` and `unable` sit beside been/want; state `none` means only a flag is set.
- **Visits:** `log_visits`, one row per time at a place. `log_places.years` is worked out from them by a trigger, so `my_countries` didn't change; the app never writes years once P005 has been run. Rough dates are `visited_on` + `date_kind`, read and shown by `parseWhen` and `formatWhen` in `lib/dates.ts`.
- **Trips** (`src/features/trips/`): a past trip is an archived row in the shared `trips` plus `trip_details`; its stops are `log_visits` with `trip_id` and `trip_sort`. Saved and deleted only through `save_trip` and `delete_trip`, so a trip and its stops never part. A stop without its own date or people takes the trip's (`whenOf`, `peopleOf`).
- **No double counting:** a new stop takes over a visit already written down for that place and time (`matchStops`). Taking a stop off, or deleting the trip, keeps visits with something of their own and drops the rest (`releaseStops`, `clear_trip_stops`; keep the two the same).
- **P005 must not be run after P006:** it stops itself if tried.
- **Framing:** `frame` in `GlobeMap.tsx` puts a country in the space the card leaves (above it on a phone, the whole map on a laptop, where the card sits in the corner). It measures the card on the page, so its size can change freely.
- **UNESCO sites:** `useSites.ts` loads the list once (two pages, as Supabase gives 1,000 rows at most). Ticks are `marks`, like countries, and don't tick the country. `extra.countries` says which countries a site is listed under. To refresh the list each year (new sites are added around July), follow the steps at the top of `tools/build-unesco.mjs` and have the owner run the new SQL.
- **iPhone status bar:** iOS blurs what sits just below it, so page tops use `--safe-top` (`tokens.css`), not the safe area itself.
- **Who's been where:** `useBeen.ts` works out been, want, next and the counts for the Globe and Insights.
- **Adding a city:** `AddPlace.tsx` searches `cities.json` on the phone (about 46,500 places of 5,000 people or more, from GeoNames, made by `tools/build-cities.mjs`). "Search everywhere" makes one Nominatim call per tap, never while typing. No database change was needed.

## Not yet checked
- Notes against the real database (country ticks, cities and next trip work).
- On the iPhone: pinch and drag on the globe, the pin picker, offline notes, the quick-add bar with the keyboard open.
- Only the satellite look shows town names (EOX overlay); plain shows country names only.

## Ideas and small fixes
In `docs/plan.md`: The Plan, Shiny Things and Refinement.

## Forgot password
Don't delete and re-create the user (notes would be lost). In the SQL editor:
`update auth.users set encrypted_password = crypt('NEW PASSWORD', gen_salt('bf')) where email = 'EMAIL';`
