# Notes: screen spec (milestone 2)

Table: `ideas` (travel-app 0001 + `supabase/planner/P002_notes.sql`). Only `title` is required.

## The Notes tab
- **Quick add bar** fixed just above the bottom nav: a text field "Add a note…" and a **+** button. Enter or **+** saves a note with just the title (kind `note`, status `inbox`). The field clears and stays focused, so several notes can be added in a row.
- **Kind chips** under the field (optional, before saving): Note, Restaurant, Activity, Place, Link. Tapping one sets the kind for the next note.
- **Pasted link:** if the title is a URL, save it as kind `link` with `url` set and title = the address without `https://` (editable later).
- **List**, newest first, grouped: Starred, then Inbox, then Keep. Done and Dropped hidden behind a "Show done and dropped" toggle.
  - Each row: kind icon, title (2 lines max), a muted line with place label / country / tags, and a star button (44px).
  - Tap a row to open the editor.
- **Filters** (a row of chips above the list, scrolls sideways inside its own row): All, Restaurants, Activities, Places, Links, and a country picker. A search field filters by title, notes, place and tags (on the phone, no server search).
- **Empty state:** "No notes yet. Add a restaurant, something to do, or a link." with the quick add bar visible.

## The editor (full-screen sheet)
- Fields: Title; Kind (chips); Notes (multi-line); Link; Place (free text, e.g. "near the old town, Hội An"); Country (searchable list of countries with flags, stores ISO code); Tags (type and press Enter; chips with ×; suggestions from tags already used); Status (Inbox, Keep, Done, Dropped); Star.
- **Pin** row: "Add a pin" (disabled with "Comes with the globe" until milestone 3).
- Saves on **Done** (top right and bottom). **Delete** sets `deleted_at` (asks "Delete this note?" in the sheet, not a browser pop-up).
- Shows "Added 19 Oct 26" at the bottom.

## Offline
- Quick add works offline: the note gets its id on the phone and waits in `localStorage` key `tp_outbox`. A small chip "2 waiting to send" shows above the list; it sends automatically when back online (insert is safe to repeat because the id is fixed; treat "duplicate key" as already sent).
- Everything else needs a connection; the offline banner says so, and edit buttons are disabled.

## Data access
- Read: `select * from ideas where deleted_at is null order by created_at desc` (RLS already limits to my notes and notes shared to my trips; show only `owner_id = me` on this tab).
- Write: insert with a phone-made uuid; update by id; `updated_at`/`updated_by` are set by the database.
- Keep a copy of the last list in memory for instant back-navigation; refetch on tab focus.

## Tests
- Unit: URL detection, outbox (queue, send, duplicate treated as sent), filter and search logic, tag parsing.
- e2e (mocked Supabase): quick add 3 notes in a row, edit one to a restaurant with a country and tags, star it, filter to Restaurants, offline add shows "waiting to send", no sideways scroll at 390px and 1280px, light and dark.
