# Handover (24 Dec 26, after the globe)

Start a new session by reading `CLAUDE.md`, then `docs/direction.md`, then this file.

## Where things stand
- **Live:** https://jcm-book-library.github.io/travel-planner/ (built by `.github/workflows/pages.yml` from `main`).
- **Milestones 1 (shell) and 2 (notes):** merged and live.
- **Milestone 3 (globe):** built on branch `claude/pensive-fermi-52m28l`, not merged.
- **On hold:** lists, stats and trips, until the direction discussion (`docs/direction.md`).
- **Database:** travel-app `0001`, `0002`, then `P001`, `P002` have been run. **`supabase/planner/seed/S001_countries.sql` has not**: country ticks need it. Tested on a throwaway Postgres with a two-user check.
- **Sign-in:** email + password; sign-ups are off. GitHub variables `VITE_SUPABASE_URL` (no `/rest/v1/`) and `VITE_SUPABASE_ANON_KEY`.

## The globe: how it's put together (`src/features/globe/`)
- `GlobeMap.tsx`: the MapLibre globe, used by the Globe tab and by `PinPicker.tsx`. Plain and satellite share one style.
- `world.topo.json`: country shapes, made by `tools/build-world.mjs` from Natural Earth. The same script writes the countries SQL. Overseas territories count separately; areas without a code follow the UN's view.
- `world.ts`: finds the country under a tap without a look-up. `lib/geocode.ts`: one Nominatim look-up when "Use this pin" is tapped.
- `useGlobeData.ts`: loads ticks, places, `my_countries` and pinned notes. Without a database it runs in memory, which is what the e2e tests use.
- At whole-globe view a tap goes to the continent; closer in it opens the country, place or note.
- The map library loads only with the Globe tab or a pin.

## Not yet checked
- Nothing in notes or the globe has been tried against the real database from a session.
- On the iPhone: pinch and drag on the globe, the pin picker, offline notes, the quick-add bar with the keyboard open.
- Only the satellite look shows town names (EOX overlay); plain shows country names only.

## Small open choices
- Tag and status filter chips for notes: ask the owner.
- Free-tier watch: a keep-awake job so Supabase doesn't pause after 7 days unused.

## Forgot password
Don't delete and re-create the user (notes would be lost). In the SQL editor:
`update auth.users set encrypted_password = crypt('NEW PASSWORD', gen_salt('bf')) where email = 'EMAIL';`
