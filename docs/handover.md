# Handover (24 Dec 26)

Start a new session by reading `CLAUDE.md`, then this file.

## Where things stand
- **Live:** https://jcm-book-library.github.io/travel-planner/ (built by `.github/workflows/pages.yml` from `main`; Pages source is GitHub Actions).
- **Database:** the owner's Supabase project is set up. travel-app `0001`, `0002`, then `P001_globe.sql`, `P002_notes.sql` have been run. Sign-ups are off; the owner's user was added by hand.
- **Sign-in:** email + password (`signInWithPassword`). Code-by-email was dropped because Supabase locks the email template behind custom SMTP. Works on laptop and iPhone.
- **GitHub variables:** `VITE_SUPABASE_URL` (no `/rest/v1/` on the end) and `VITE_SUPABASE_ANON_KEY`.
- **Milestone 1 (shell):** done and merged.
- **Milestone 2 (notes):** built, in the pull request that carries this file. Needs merging, then a real-phone check.

## Milestone 2: what's in it
- Data layer (`src/features/notes/`): `types.ts`, `capture.ts` (quick add, pasted address becomes a link note, tags), `notesApi.ts` (reads only my own notes; soft delete), `outbox.ts` (`tp_outbox` offline queue; duplicate key counts as sent), `filter.ts`.
- Screens: `NotesPage.tsx`, `QuickAdd.tsx`, `NoteRow.tsx`, `NoteEditor.tsx`, `CountryPicker.tsx`, `Sheet.tsx`, `KindIcon.tsx`, `useOutbox.ts`, `notes.css`.
- `src/lib/countries.ts`: ISO codes and names (retired codes removed), `flagEmoji`.
- Tests: 26 unit, 20 e2e (390 and 1280 px, light and dark, offline queue). Without env vars the page runs in an in-memory mode, which is what e2e uses.

## Not yet checked
- Nothing has run against the real database: try add, edit, star, delete, filters on the live site.
- Offline on the iPhone: aeroplane mode, add a note, see "1 waiting to send", reconnect, it sends.
- The fixed quick-add bar with the iPhone keyboard open.
- No screen-level test for the outbox sending on reconnect (unit-tested only).

## Small open choices (from the build)
- Filters are kind and country; tags and status are covered by search and the "Show done and dropped" toggle. CLAUDE.md also lists tag and status filters: ask the owner if they want chips.
- Quick-add kind goes back to Note after each save.
- A note still waiting to send can't be edited or starred until it has sent.

## Next
1. Owner merges the notes PR and uses it for a few days; fix what they find.
2. **Milestone 3, Globe** (`docs/globe.md`): MapLibre globe, plain + EOX Sentinel-2 satellite, countries coloured from `my_countries`, tick countries, drop pins (`log_places`, one Nominatim look-up per pin), notes with pins shown, "Add a pin" in the note editor. The mock-up's lessons are in `docs/globe.md`.
3. Milestone 4 lists and stats, milestone 5 trips (see CLAUDE.md phase plan).
4. Free-tier watch: a keep-awake job so Supabase doesn't pause after 7 days unused.

## Forgot password
Don't delete and re-create the user (notes would be lost). In the SQL editor:
`update auth.users set encrypted_password = crypt('NEW PASSWORD', gen_salt('bf')) where email = 'EMAIL';`
