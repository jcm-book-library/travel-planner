# Trips, visits and memories: the design (26 Dec 26)

> **Approved by the owner, 26 Dec 26.** Steps 1 (visits) and 2 (trips) are built; memories are not. Screens: the "trips" row of the mock-ups linked in `docs/handover.md`. All examples are made up.

## In plain words
- A **place** is somewhere I've been, once, however many times I went. This is what I've already added.
- A **visit** is one time I was there. A place can have many.
- A **trip** ties visits together in order. That order draws the route.
- A **memory** is a few lines of text on a trip or a visit, added whenever it comes back.

| Kept on | What | Needed? |
|---|---|---|
| Place | Name, kind, country, pin (as now), and **"about how many times"** | Name only |
| Visit | Which place, when, which trip, place in the route, who with, note | Place only |
| Trip | Name, when, what it was for, who with | Name only |
| Memory | The words, which trip or visit, and the day it was added | The words |

## The parts worth checking
1. **Rough dates.** A date is a day, a month, a year or "about" a year, and shows that way: `14 Mar 17`, `Mar 17`, `2017`, `About 1998`. No date at all is fine too.
2. **Repeat visits (owner's idea).** Tapping a place shows the latest visit, with **Previous visits** underneath for the rest, each with its own date, trip and people.
3. **"About 7 times."** Often the count comes before the dates. The place says "Been about 7 times", lists the ones I remember, and says how many are still to place. Adding a visit fills one in.
4. **People (owner's answer).** Names plus a number: "Maya, Tom and 11 others". Names used before are suggested, so one person isn't spelt two ways. Visits take their people from the trip unless I change them.
5. **A visit doesn't need a trip.** A weekend away can stand alone, and join a trip later.
6. **What opens on a trip (owner's order):** the route, the people, then the memories.

## What happens to what's already there
- Every place stays. Each year already typed on a place becomes a visit with that year.
- Country ticks and their years don't change, and still count.
- Making a trip starts from places already added: tap them in order. If a place already has a visit from around then, the trip uses it, so nothing is counted twice.
- Going back through a place on the same trip counts as being there once.

## Where it's stored
**Recommended: a past trip is a row in the shared `trips` table (status `archived`), with new planner-only tables beside it.**
- `trip_details` (what it was for, how exact the dates are, people), `log_visits` (one row per visit) and `memories`.
- One idea of a trip across both apps, so nothing needs moving when they merge, and a finished Companion trip can join the log.
- No change to any shared table. The shared `cities` and `visits` can't be used for this: they lock when a trip is archived, and memories arrive years later.

**The other way: keep past trips entirely in the Planner's own tables.** Simpler today, but there would be two kinds of trip to join up when the apps merge.

Either way every row is private to the owner, with the usual two-user check before any SQL is handed over. Sharing a trip with someone would not share its people, visits or memories until that is designed.

## Building order
1. **Built 26 Dec 26.** Visits: rough dates, previous visits, "about how many times".
2. **Built 26 Dec 26.** Trips: make one, the list by year, the trip page, the yellow dot and routes on the globe.
3. Memories.

The photo evenings can start after step 2.

## Later, not in this
- Photos, restaurants and hotels as places, life chapters (jobs, homes), bringing an old trip back ("ten years ago this week").
