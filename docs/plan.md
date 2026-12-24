# The plan

Three lists, the same way as the owner's other apps:
- **The Plan:** everything mapped out, even things far off.
- **Shiny Things:** good ideas that can't be done yet, or need a lot of work.
- **Refinement:** thoughts about the working app, saved up and done together every week or month instead of one at a time.

> **For Claude:** when the owner throws out an idea, put it in one of these lists; don't build it on the spot. The owner's words are marked "Owner". Anything marked "Suggested" is not agreed.

## The Plan

### Why (Owner, 24 Dec 26)
- A visual record of where I've been, to reminisce over or to look up something I've done.
- **Marking the time and place matters most.** Something can feel like a month ago and be 18 months, or feel like 20 years ago and be 8. You lose track of where you are over time.
- Background: about 12 apps came out of a rush of ideas and many went unused. Merging them and digging into the how and why left 4 that are used regularly. Same approach here.

### Decided
- **One app.** The Planner and the Travel Companion merge, even if trip planning waits for later.
- The globe is the centrepiece.
- Look: clean, polished, minimalist and modern. Darker mode with lighter, close-to-highlighter colours for buttons and border lines: green, yellow, blue, purple, pink.

### Memories (Owner)
- What gets logged: **countries**, **towns and cities**, **restaurants**, **sites** (UNESCO, stadiums and so on).
- Each of those has a page to itself, used as a way to tell stories. (Open: separate pages, or filters inside Where and When?)
- **Where / When**, two headings to toggle between:
  - **Where:** spin the globe, tap a country, zoom around and tap places.
  - **When:** a date list to scroll, for "what was the trip I did in 2019?"
- **Repeat visits count.** The same hotel four times shows as four visits, with a counter and each date.
- **Odd details are the gold:** where I worked at the time, people I met, people I travelled with, odd things we did, animals I saw.
- Tapping a place shows the date I went and who I went with (photos: see Shiny Things). That goes for anywhere, not only restaurants.
- An **Insights** page, like the owner's other apps: storytelling with data, not just standard graphs. The model is the sports app: one vividly remembered match (the conditions, the tiny crowd, one particular kick) led to stats built around memories.

### Later (Owner)
- One-stop travel app: enter bookings (hotels, flights, trains, restaurants, meet-ups), get an itinerary to use while travelling, and have fun planning.
- Bring in places saved in Google Maps and Apple Maps.
- Sharing with close family and friends, from countries down to where to eat.

### What this means for the data (Suggested)
- Places hold **years only** today. "When did I go" needs a real date that can be rough: a day, a month or just a year.
- One place, many visits: each visit has its own date, who with, and a note.
- Restaurants and hotels aren't kinds of place I've been today (a restaurant can only be a note).
- "When" needs visits grouped into past trips, so 2019 opens as a trip and not a pile of dots.
- Life chapters with rough start and end dates (a job, a home) that visits fall into on their own, so "where I worked at the time" is entered once.
- A memory is free text first. People, animals and so on are optional tags on it, so Insights can count them without a long form to fill in.

### Still to work through
1. **February trip:** the Companion was meant to have a basic version for it. What must work by then, and in which app?
2. **Insights:** which stories are worth telling? Start from a few real memories and see what they have in common.
3. **Old memories:** how much of the past to enter, and how to make that quick?
4. **Saved places:** what is in Google Maps and Apple Maps now, and what is worth keeping?
5. **Sharing:** with whom, and do they only look or add their own? Everything is private to the owner today.
6. **Bookings:** private details; today's rules keep them out of the Planner.
7. **Look:** which colour means what?

## Shiny Things
- **Photos** (Owner): the food, and a selfie with whoever I went with. To solve: storage (the free Supabase plan has 1 GB) and privacy.

## Refinement
- **Layout, iPhone Safari** (Owner, 24 Dec 26): on the Globe tab the bottom menu covers most of the "Add a place" and "My list" buttons. Seen in a browser tab with Safari's bottom bar showing; check the home-screen app too.
- Pin look-ups can give a name broader than the town, such as a municipality.
- Tag and status filter chips for notes.
- A keep-awake job so Supabase doesn't pause after 7 days unused.
