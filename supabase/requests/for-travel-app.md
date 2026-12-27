# Change requests from travel-planner to travel-app (26 Oct 26, updated 14 Nov 26)

> **14 Nov 26 update:** travel-app's `0001_core.sql` (branch `claude/sleepy-mendel-ckj897`) was written before these requests. Still missing: `trips.status` has no `draft` (CR-04); `visits` has no `country_code` (CR-02); `cities` has `tz not null` (needs to be optional while draft). **Use the existing `cities` table instead of a new `trip_stops` (CR-06 becomes: add `country_code`, make `tz` optional).** `ideas` and user-owned `places` are already in 0001 using a live-link model (`shared_trip_id`); the owner will choose between that and copy-on-share before the Planner is built, so leave them as they are for now. If 0001 is already applied in Supabase, put these in `0002` instead of editing 0001.

> **27 Nov 26 update:** 0002 covered CR-02, CR-04 and CR-06 — thank you. Two notes for travel-app's CLAUDE.md: (1) the owner has changed track: the Planner is built first, and the Companion gets a shell before the Feb 27 trip and is built while travelling; (2) `ideas` is now owned by the Planner (it adds `P002_notes.sql`: status, starred, country, place label, kinds incl. `restaurant`). The live-link sharing (`shared_trip_id`) is kept, so no `idea_shares` table.

**For the travel-app session:** please fold these into the Companion's data model **before the owner approves it**, so no migration is needed close to the trip. The Planner never creates migrations for shared tables. Background: `travel-planner/docs/data-model.md`.

**How it fits:** both apps use the same tables. The Planner creates a trip as `draft` and builds it; "Hand over" sets it to `active`, and from then on the Companion owns it. The Companion should ignore `draft` trips, except perhaps showing them in a later trip switcher.

## CR-01: withdraw "places belong to a user OR a trip"
Places stay trip-only. The Planner keeps private ideas in its own `ideas` table.

## CR-02: visits
- `trip_id` required; `place_id` optional.
- Add `label` (text), `country_code` (char 2, ISO), optional `lat`/`lng`.
- Why: a visit without a saved place ("wandered the old town") still counts and maps. Past trips can be logged at city or country level. The Planner's lifetime log groups visits by country, city and year.

## CR-03: places
- `lat`/`lng` optional (an idea shared without a pin).
- Add optional `stop_id` → `trip_stops`.

## CR-04: trips
- `status`: `draft` | `active` | `archived` (instead of an archived flag). Archived stays read-only.
- `start_date`/`end_date` optional while `draft` (an early plan may have no dates).

## CR-05: notes for travel-app's CLAUDE.md
- The Phase 2 "wishlist on the map" moves to the Planner.
- Both apps live on `jcm-book-library.github.io`, so storage names must be unique per app: Dexie database name, service-worker scope `/travel-app/`, localStorage prefix.
- Read the Supabase URL and anon key from build settings (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).

## CR-06: new shared table `trip_stops`
The city level of a trip. The Planner draws these as corkboard pins with string between them; the Companion can use them for its day / city / region grouping.

| Column | Type | Notes |
|---|---|---|
| `id` | uuid | Made on the phone |
| `trip_id` | uuid | → `trips` |
| `position` | integer | Order along the route |
| `label` | text | "Riga" |
| `region` | text | Optional: "Baltics" |
| `country_code` | char(2) | |
| `lat`, `lng` | double | Rough point, optional |
| `time_zone` | text | IANA, optional while draft |
| `arrive_on`, `leave_on` | date | Optional; or `nights` (int) while draft |
| `notes` | text | |
| `created_at`, `updated_at`, `updated_by`, `deleted_at` | | Standard |

RLS: same as other trip tables (by `trip_members`).

If the Companion's own model already has a city or stay level, extend that instead of adding a second one, and tell the owner the name so the Planner matches it.

## CR-07: open the shared tables to signed-in people (27 Dec 26)
- The app's sign-in role couldn't write to `trips` in the live database, so past trips couldn't be saved. It could read but not insert or update. The owner has run this (27 Dec 26): `grant select, insert, update on trips to authenticated;`
- Please add that line to a migration, and do the same for **every** shared table (`trip_members`, `cities`, `days`, `places`, `items`, `visits` and the rest). Check them all in the live database: the Companion will probably hit the same wall on its first save.
- Privacy still comes from the RLS policies; a grant only lets the app ask.

## Also: keeping the free project awake
Free Supabase projects pause after 7 days with no activity. Proposed: a scheduled GitHub Action that makes one tiny read every 3 days. See the Planner's plan for options; the owner decides where it lives.
