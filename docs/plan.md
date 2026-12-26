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
- **It has grown into a life travel journey,** from childhood family trips to now. Not the original plan, but it feels right.
- Background: about 12 apps came out of a rush of ideas and many went unused. Merging them and digging into the how and why left 4 that are used regularly. Same approach here.

### Decided
- **One app.** The Planner and the Travel Companion merge, even if trip planning waits for later.
- The globe is the centrepiece.
- Look: clean, polished, minimalist and modern. Darker mode with lighter, close-to-highlighter colours for buttons and border lines: green, yellow, blue, purple, pink.

### Trips on the globe (Owner, not built)
- Link the places from one trip together, in a colour of their own, and be able to show all my trips in one go.
- **The design is in `docs/trips.md`,** approved 26 Dec 26.
- **Repeat visits (Owner, 26 Dec 26):** a place shows the latest visit, with "previous visits" underneath for all the others over the years.
- **People (Owner, 25 Dec 26):** a few main people by name, plus a number for the rest ("and 11 others"). Many from group trips aren't in touch any more.
- **What opens when a trip is tapped (Owner):** the route first, then the people, and the memories come from seeing those.
- **Memories take time** (Owner): often it only becomes a memory later, so it's rarely noted on the spot. (Suggested: a trip is complete without any; each memory can be added years later and says when it was.)
- Seen on the real map: the pins already trace the routes of past trips, so a trip needs its places in order.

### Colours (Owner, built 24 Dec 26)
- Whole country filled: **green** been, **blue** want to go, **purple** next trip. Satellite greys the rest.
- Been and going back: stays green with a purple dot (Suggested).
- **Red** unable to go: a red border, so it can sit on somewhere already visited. It fills red when its dot is picked. Marked by hand.
- Next trip is ticked by hand for now; later it could come from a planned trip.

### Tapping a country (Owner, built 26 Dec 26)
- The country gets the room (Owner): it's framed in the clear space, with a small card below on the phone and in the bottom corner on the laptop. Years and places are a tap away.
- It zooms to the country, outlines it and dims everything else, with the same card below. Closing the card brings the rest back.
- Its UNESCO sites all show as rings while it's in focus. Where several are on top of each other, a tap lists them (Owner).

### UNESCO sites (Owner, built 26 Dec 26)
- They rank above restaurants, stadiums and other sights: they're what the owner goes out of their way to see when planning a trip.
- The whole list is on the map behind its own pink dot, to go through a country at a time. Seen ones always show.
- (Suggested, for trips: when planning one, show the UNESCO sites along the route that haven't been seen yet.)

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
- From the first real memory told: one trip covered several countries; the people were a group (how many, what they were like), not a list of names; there was a reason for the trip (work); and the best line was a story about telling people afterwards.
- **Start from a photo:** pick one, the app reads its date and place and fills them in, and the photo itself isn't stored. Needs a test on the owner's iPhone first, as location may be removed when a photo is picked.
- Older trips have no photo data, so "about 1995, with family" must be a complete entry.
- A memory is free text first. People, animals and so on are optional tags on it, so Insights can count them without a long form to fill in.

### Scotland, Wales, England and Northern Ireland (Owner, built 24 Dec 26)
- Each is its own country to tick and colour: they feel really different, and London isn't Scotland. All four count in the main number; the UN 193 % counts the UK once.
- Hong Kong and Macau are destinations of their own, counted as territories.
- The Vatican, Palestine, Kosovo and Taiwan count as countries in the main number, not territories.

### Order for filling it in (Owner)
1. Tick the countries first, so the map feels alive. The app does this now.
2. Then towns, sites and the rest.

### How a memory gets entered (Owner)
Place first, which links to the reason for the trip, which then brings up who I was with.

**Cities and towns:** type the name (built 24 Dec 26); dropping a pin is the back-up. Then sites and the rest.

**Must-see places** (Owner, not built): the things I want to do in a country are a list, not dots plotted all over the map. The country gets one pin in a default spot, and a place becomes its own dot only after I've visited.

### Still to work through
1. **February trip:** the Companion was meant to have a basic version for it. What must work by then, and in which app?
2. **Insights:** which stories are worth telling? Start from a few real memories and see what they have in common.
3. **Old memories:** the owner would love to spend a few weeks, about an hour a night, going through phone photos (back to about 2012) for where and who with, then the older family trips. What must the app hold before that starts, so nothing is entered twice?
4. **Saved places:** what is in Google Maps and Apple Maps now, and what is worth keeping?
5. **Sharing:** with whom, and do they only look or add their own? Everything is private to the owner today.
6. **Bookings:** private details; today's rules keep them out of the Planner.

## Shiny Things
- **Photos** (Owner): the food, and a selfie with whoever I went with. To solve: storage (the free Supabase plan has 1 GB) and privacy.
- **Places with their own identity** (parked by the owner, 24 Dec 26: too big a rabbit hole for now): regions such as Catalonia or Hawaii that feel like somewhere of their own.

- **Insights: places with a past** (Owner): places I've been that wish to be separate (Catalonia), that used to be somewhere else (USSR, Yugoslavia), or that belonged to old empires (Holy Roman Empire). Fun, not pushing any boundaries.
- **"Unable to go" filled in by Smartraveller** (Owner): it has a free public feed (https://www.smartraveller.gov.au/destinations-export), but the site didn't answer from a cloud session (25 Dec 26), so countries are marked by hand for now. (Suggested: open the feed in a browser and load the file into the app now and then.)

## Refinement
**Globe, still to do (Owner):**
- Pins shrink to dots when zoomed out, and stadiums only show close in: **built 25 Dec 26.** Restaurants join them once they're a kind of place.
- **Main page: built 25 Dec 26.** Coloured dots along the bottom on the phone, all the labels at once on the laptop; Globe | Map in the heading; cities and towns counted; pictures instead of words; one "+ Add" for countries, cities and places.
- The **trips / routes** dot (yellow) comes with trips.
- The flat map is plain look only: the satellite pictures can't be reshaped to fit it.

**Others:**
- **Layout, iPhone Safari** (Owner, 24 Dec 26): in a browser tab the bottom menu covers most of the Globe buttons. Fine from the home screen, so low priority.
- Pin look-ups can give a name broader than the town, such as a municipality.
- Tag and status filter chips for notes.
- A keep-awake job so Supabase doesn't pause after 7 days unused.
