# Travel Planner: notes for Claude

> **BUILDING (owner said "go, notes first" on 28 Nov 26).** The data model (`docs/data-model.md`, `docs/globe.md`, `supabase/planner/P001`, `P002`) and scaffolding are approved. Lines marked **(proposed)** are still open.

**No Google Sheets.** All data lives in Supabase; HOUSE-RULES section 1 (Sheet safety) doesn't apply here.

**Read the house rules first:** [HOUSE-RULES.md](https://github.com/jcm-book-library/control-room/blob/main/HOUSE-RULES.md) (plain text: https://raw.githubusercontent.com/jcm-book-library/control-room/main/HOUSE-RULES.md). Then read the Companion's notes: [travel-app/CLAUDE.md](https://github.com/jcm-book-library/travel-app/blob/main/CLAUDE.md). Where this file is more specific, it wins. The charter is `project.json`.

## What this is
- A personal, phone-first app to collect travel ideas, shape them into draft trips, and keep a lifetime log of where I've been.
- Partner to the **Travel Companion** (`travel-app`), which is used live on a trip. Same Supabase project, same sign-in.
- **Flow:** idea → draft trip, built in the Planner → "Hand over" makes it active in the Companion (changes on the road happen there) → archived trip, with its visits kept as my log.
- **No import step:** both apps use the same trip tables. Hand-over only changes `trips.status` from `draft` to `active`.
- **Split:** the Companion records visits day by day on a trip; the Planner shows the lifetime view across all trips.
- **Out of scope:** bookings, money tracking, photos.

## Direction (owner, 24 Dec 26): read this first
> **The Planner and the Companion become one app.** Decided in principle; how and when is **not** worked out. Don't start merging, and don't build more lists, stats or trip *planning*, until the owner has been through the why/what/how discussion (`docs/plan.md`). Past trips were designed and approved separately (`docs/trips.md`, 26 Dec 26). `docs/plan.md` has three lists (The Plan, Shiny Things, Refinement): new ideas go there, not straight into the app. Where the older sections below assume two apps or rule out bookings, this wins.

## Priorities (changed 27 Nov 26)
- **The Planner comes first.** The owner wants it running soon, mainly to **record things**: notes (restaurants, things to do, places, links) and where they've been.
- The Companion (`travel-app`) gets a basic shell before the Feb 27 trip and is then built day by day while travelling.
- The shared database still follows travel-app's migrations 0001 and 0002 (already written); run them first.

## Owner's answers (26 Oct 26)
- Trips are built in the Planner; all ideas start here.
- Owner's phone is an **iPhone** (home-screen apps can't receive shares, so capture is paste-a-link).
- Mostly online; **adding an idea offline** should work.
- Map is a **corkboard**: rough pins on cities ("throw a dart") with string between them. No exact coordinates.
- Lifetime log: map first, then countries, then cities, years beside each.
- Past travel will be logged as archived "past trips".

## Stack (approved 28 Nov 26: same as the Companion, minus the offline database)
- Vite + React + TypeScript, `vite-plugin-pwa` for install and an offline app shell.
- Supabase JS for sign-in and data. **No Dexie in v1:** the Planner is online-only and says so when offline, except **adding an idea**, which waits in a small queue (`tp_outbox`) and sends when back online (proposed).
- Same map library and tile provider as the Companion. Pins are dropped by tapping the map; one reverse look-up per pin fills the label and country (e.g. Nominatim, within its usage policy: no search-as-you-type).
- Lifetime map shades countries from a free world-borders file (Natural Earth, public domain), bundled with the app.
- Tests: Vitest for logic, Playwright at 390px and 1280px.
- Packages pinned to exact versions. GitHub Pages built by a GitHub Action from `main`, published at `/travel-planner/`.

## Shared code with the Companion
- Copied, not linked, in v1: `lib/supabase.ts`, the sign-in, `styles/tokens.css`, date and time helpers, shared-table types. Each copied file starts with a comment naming its source in `travel-app`.
- Fix shared bugs in `travel-app` first, then copy across.

## Shared database rules
- **travel-app owns all migrations for shared tables** (`trips`, `trip_members`, `places`, `visits`, itinerary tables). Never create or change them from here. Write a change request in `supabase/requests/` and the owner applies it via travel-app.
- **Planner-only tables:** the globe tables (`lists`, `list_items`, `log_places`, `log_visits`, `trip_details`, `marks`, view `my_countries`), `idea_shares` and any future planner-only tables. Their SQL lives in `supabase/planner/` as numbered files (`P001_globe.sql`, ...), run in the Supabase SQL editor **after** travel-app's migrations. (`ideas` was created by travel-app's `0001_core.sql` but is reserved for the Planner; from 27 Nov 26 the Planner owns its changes, e.g. `P002_notes.sql`.)
- Test SQL on a throwaway local Postgres with travel-app's migrations applied first, including a two-user RLS check, before asking the owner to run it. Every new table needs its own `grant ... to authenticated` (Supabase stopped opening new tables by itself on 30 Oct 26); don't let the test database grant by default.
- The Planner may write to shared tables only for: **draft** trips (and their `trip_stops` and `places`), hand-over (`draft` → `active`), and **archived past trips** and their visits (backfill, through `save_trip`). Once a trip is active, the Companion owns it.
- Same rules as the Companion: RLS on every table, uuid ids made on the phone, `created_at`, `updated_at`, `updated_by`, `deleted_at` on every row, soft deletes, last write wins.
- **Notes (`ideas`) are private** unless shared to a trip with `shared_trip_id`; then members of that trip can read them (travel-app's 0001 design, accepted 27 Nov 26 instead of copy-on-share). Kinds: note, restaurant, activity, place, destination, link. Only a title is required; a pin can be added later and then the note shows on the globe.
- The Supabase URL and anon key come from build settings (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), so a private copy can point at a different project. The service-role key never goes in the repo or the app.
- **Free tier watch:** 500 MB database, projects pause after 7 days unused. Flag anything that could need a paid plan.

## Same web address as the Companion
- Both apps live on `jcm-book-library.github.io`, so they share browser storage with each other and every other house app.
- Keep names unique: localStorage keys prefixed `tp_`, service worker scoped to `/travel-planner/`, any IndexedDB named `travel-planner`.
- On Android the sign-in is shared between the two apps. On iPhone each home-screen app has its own storage, so expect to sign in once per app.

## Rules for the code
- **Mobile-first, one-handed:** main actions in the bottom third, touch targets at least 44px, no sideways scrolling.
- **Readable in light and dark mode** (house look, Proton Seasons tokens).
- **Quick capture beats perfect data:** adding an idea needs only a title; everything else is optional.
- **Display:** Australian English, dates `19 Oct 26`, 24-hour times, °C, km.

## Privacy (the repo and site are public)
- No real places I've been, trip plans, names, bookings or photos in the repo. Real data goes into Supabase only.
- Test and seed data is made up.
- **No work data** in this repo or this Supabase project. If the app is tested for work, use a private copy with its own backend.

## Folder structure (proposed)
```
travel-planner/
  CLAUDE.md  README.md  project.json
  index.html  package.json  vite.config.ts  .env.example
  public/                 manifest.webmanifest, icons/
  src/
    main.tsx
    app/                  routes, layout, bottom nav (Globe, Notes, Trips, Insights)
    features/
      auth/               email + password sign-in (owner's choice, 24 Dec 26: Supabase locks the code email behind custom SMTP)
      notes/              notes (table `ideas`): list, filters, editor, quick add, offline outbox
      globe/              globe (plain + satellite), country ticks, my places
      stats/              lists and % progress
      trips/              draft trips, corkboard (stops + string), hand-over
    lib/                  supabase.ts, types.ts, dates.ts, geo.ts
    components/           shared UI
    styles/tokens.css     house look tokens (copied from travel-app)
  supabase/
    planner/              P001_globe.sql, P002_notes.sql, ... (planner-only tables); seed/ S001_countries.sql, ... (built-in lists)
    requests/             for-travel-app.md: change requests for travel-app
    seed.sql              made-up demo ideas
  docs/data-model.md
  tests/  unit/  e2e/
  .github/workflows/pages.yml
```

## Phase plan (proposed)
**Order agreed 28 Nov 26 (notes first):**
1. **Shell:** installable PWA, bottom nav (Globe, Notes, Trips, Stats), email + password sign-in (accounts added by the owner only), GitHub Pages deploy. **Done.**
2. **Notes:** quick add (title only; works offline via `tp_outbox`), list with filters (kind, country, tag, status), edit, star.
3. **Globe:** plain + satellite (EOX), countries coloured from `my_countries`, tick countries, drop pins for places I've been (`log_places`), notes with pins shown.
4. **Lists and stats:** built-in lists seeded from public data (countries, UNESCO, capitals, Grand Slams, F1), ticks, % per list.
5. **Trips:** corkboard draft trips (cities + string), hand-over to the Companion.

The globe is the home tab (step 3 built 24 Dec 26). **Steps 4 and 5 are on hold** until the direction discussion.

**Phase 2 (only once the above is in use):** detailed day-by-day planning in the Planner (timed items, using the Companion's item rules), free strings between any pins, link previews, iOS Shortcut "Save to Planner".

## Working with the owner
- Action items first, short steps, say exactly what to click.
- 2–3 options with trade-offs and a recommendation. Push back.
- Small steps; commit and push each working milestone to the session branch; `main` only through a PR the owner merges.
- Model use per HOUSE-RULES section 3: lead session for data model, RLS and shared-table decisions; Sonnet subagents for screens from a spec and Playwright tests; Haiku for sweeps and checks.
