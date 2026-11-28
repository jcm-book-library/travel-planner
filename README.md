# Travel Planner

A personal, phone-first travel planner: notes (restaurants, things to do, places, links), a globe of where I've been, and draft trips. It is the partner to the Travel Companion, which is used live on a trip. Data lives in Supabase.

Live: https://jcm-book-library.github.io/travel-planner/

## Run it

```
npm ci
npm run dev      # local dev server
npm test         # unit tests
npm run e2e      # browser tests (builds the app first)
```

Without the build settings below the app still opens, with a "Not connected" banner.

## Build settings

Set these as environment variables (or in a local `.env`, see `.env.example`):

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (the anon/publishable key, which is public by design; never use the service-role key)

On GitHub they are repository variables, read by the Pages workflow.

## Privacy

This repo and site are public. Real places, trips, names and bookings go into Supabase only, never into the repo. Test data is made up.
