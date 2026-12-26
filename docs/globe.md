# The globe (PROPOSAL, updated 26 Nov 26)

> **Status: agreed in principle; SQL drafted (`supabase/planner/P001_globe.sql`), waiting for approval.** Nothing built.

## Decisions (26 Nov 26)
- **Both views from the start:** plain and satellite.
- **All globe data lives in Supabase from day one**, including the built-in lists (countries, UNESCO, capitals, sports). No Google Sheets anywhere in this app.
- Country **shapes** stay a static file shipped with the app (big, never edited, not personal).

## The idea (owner, 14 Nov 26)
A crisp, clean globe that:
- colours in the countries I've visited
- puts flags and/or stickers on places I've been: cities, towns, UNESCO sites, sporting venues and so on
- shows data: where I've been, the % of things seen, wishlists
- could be the **first** thing the app does, with the planner added after.

## Recommendation: the globe is the Planner's home screen, built first
- **Same app, not a third one.** The globe uses the same data as the lifetime log and the wishlist (ideas with pins). A separate app would mean three apps on one database, more copied code, and another sign-in on iPhone.
- **Build it first.** It's the part with the fewest links to the Companion: it only **reads** the shared tables, so the Companion's progress can't block it.
- **Bottom nav (proposed):** Globe · Ideas · Trips · Stats.

## How it works

### Three kinds of data
| What | Where it lives | Examples |
|---|---|---|
| **Lists** (built-in or my own) | `lists` + `list_items` tables. Built-ins are readable by anyone signed in and loaded from seed files; my own lists are private | Countries, UNESCO World Heritage sites, capital cities, F1 circuits, "Stadiums I want to see" |
| **My places** (anywhere I've been, trip or not) | `log_places` table (planner-only) | "Hội An, 2014", a town on a road trip |
| **Ticks** (my progress against a list) | `marks` table (planner-only) | UNESCO site seen in 2019; Wimbledon on the wishlist |

Trip visits recorded in the Companion appear on the globe automatically.

### A country counts as visited when any of these is true
- I ticked it on the countries list
- one of my places is in it
- a visit on one of my trips is in it.

The years shown beside it come from all three.

### Wishlist on the globe
- Ticks marked `want`, plus ideas with a pin. Shown as outline pins; places I've been show as filled flags or stickers.

### Stats
- Countries: count and % of the chosen country list, per continent.
- Each list: % seen (e.g. UNESCO 34 / 1,2xx).
- Wishlist counts; years with the most new places.

## Planner-only tables

The tested SQL is `supabase/planner/P001_globe.sql`. Summary:

### `log_places`
| Column | Type | Notes |
|---|---|---|
| `id`, `owner_id` | uuid | Private to the owner (RLS) |
| `name` | text | "Riga" |
| `kind` | text | `city`, `town`, `site`, `venue`, `nature`, `other` → which sticker |
| `country_code` | char(2) | Filled from the pin |
| `lat`, `lng` | double | Rough pin |
| `years` | int[] | Years visited, e.g. `{2014, 2027}` |
| `list_ref` | text | Optional link to a list item, e.g. `unesco:852` |
| `note` | text | |
| standard audit columns | | `created_at`, `updated_at`, `updated_by`, `deleted_at` |

### `marks`
| Column | Type | Notes |
|---|---|---|
| `id`, `owner_id` | uuid | Private to the owner |
| `list_item_id` | uuid | → `list_items` |
| `state` | text | `been` or `want` |
| `years` | int[] | |
| `note` | text | |
| standard audit columns | | One live mark per owner + list + item |

This replaces the earlier idea of entering pre-app travel as archived "past trips": ticking and pinning is faster, and needs nothing from the Companion.

## Owner's asks from the mock-up round (14 Nov 26)
- **Two looks:** a plain globe to show where I've been, and a realistic (satellite) one to explore.
- **Zoom in comfortably:** small countries like Liechtenstein must show as real shapes, not dots.
- **Tap a continent to focus on it:** e.g. tap Asia and the view fits all of Asia.
- A clickable mock-up with made-up data was published as a claude.ai artifact (14 Nov 26). Defaults used: UN 193 for the %, countries + UNESCO + capitals + two sports lists, MapLibre globe, flags plus stickers.

### What the mock-up taught us
- **Country shapes:** coarse shapes (Natural Earth 1:50m) everywhere, detailed ones (1:10m) for Europe and micro-states, so borders line up when zoomed in. About 3.5 MB in the mock-up; the real app should cut that down (simplify, or vector tiles) before launch.
- **Satellite:** the mock-up uses one NASA Blue Marble image (public domain), which goes blurry past country level. The real app would stream satellite tiles when zoomed in. Free options exist but each has terms (attribution, non-commercial, usage caps); choose one before building and flag any cost.
- **Markers on a globe** must be hidden when they're on the far side; the app checks this itself.
- At world view, a tap zooms to that continent; closer in, a tap opens the country.

### `lists` and `list_items`
- `lists`: id (`countries`, `unesco` ...), name, source, `as_of`, and `owner_id` (empty = built-in).
- `list_items`: list, stable key (ISO code or Wikidata id), name, country, rough point, kind (for the sticker), extra details.
- Size: about 1,700 rows for all built-ins, well under 1 MB of the 500 MB free database.

### `my_countries` (a view)
One row per country I've been to, with years: from my ticks, my places, and visits and cities on my non-draft trips. Tested 26 Nov 26 on a local copy of the full schema (Companion 0001 + 0002 + P001): draft trips are excluded, a second tick on the same item is refused, and another user sees none of my rows or my own lists.

## Satellite tiles (both views from the start)
The mock-up's single image is too blurry up close, so the real app streams satellite tiles. Options (terms to be re-checked before building):
| Option | Cost | Catch |
|---|---|---|
| **EOX Sentinel-2 cloudless (recommended)** | Free, no key | Attribution required; recent years are non-commercial (CC BY-NC-SA), fine for personal use, **not** for a work version. About 10 m detail: streets blur, towns are clear |
| MapTiler Satellite | Free plan with a key | Monthly request cap; non-commercial on the free plan |
| Esri World Imagery | Free tier with an account and key | Sharpest; account and terms to manage |

The plain globe needs no tiles at all.

**Built 24 Dec 26 with EOX:** pictures from the 2025 set (CC BY-NC-SA 4.0, non-commercial) plus EOX's OpenStreetMap names overlay. Checked against the live service: no key, works from our web address.

## Globe technology (options)
| Option | Look | Trade-off |
|---|---|---|
| **A. MapLibre GL JS globe (recommended)** | Clean vector globe that zooms smoothly down to city level | One library for the globe **and** the corkboard. No map tiles needed for the zoomed-out globe (country shapes are bundled); tiles only when zoomed in. Free, open source |
| B. D3 orthographic globe | Very crisp, minimal, drag to spin | Lightest and prettiest flat style, but no zooming to towns; the corkboard would need a second library |
| C. three.js globe (globe.gl) | 3D, glowing, spinning | Most "wow", heaviest on the phone, weakest for zooming in and tapping small places |

## Data sources (all free)
- **Country shapes:** Natural Earth (public domain).
- **UNESCO sites:** UNESCO's own open list (CC BY-SA 4.0, credited in the app), made into SQL by `tools/build-unesco.mjs`.
- **Capitals, sports venues:** built once from Wikidata (CC0, free to reuse) in a Claude session and saved as JSON in the repo. The public lists are fine in a public repo; my ticks are not (they live in Supabase).
- **Flags:** an open-licence SVG flag set (e.g. `flag-icons`, MIT). Emoji flags don't show on every device.
- **Stickers:** our own simple icons. Don't use the official UNESCO emblem (its use is restricted).

## Things to decide
See the planning reply of 14 Nov 26: which country list counts for the %, which lists come first, the globe style, and whether to rename the app.
