// Rows from supabase/planner/P001_globe.sql, cut down to what the globe uses.

import type { RoughDate } from '../../lib/dates'

export const PLACE_KINDS = ['city', 'town', 'site', 'venue', 'nature', 'home', 'other'] as const
export type PlaceKind = (typeof PLACE_KINDS)[number]

export const PLACE_KIND_LABELS: Record<PlaceKind, string> = {
  city: 'City',
  town: 'Town',
  site: 'Sight',
  venue: 'Venue',
  nature: 'Nature',
  home: 'Home',
  other: 'Other',
}

/** Somewhere I've been (table `log_places`). */
export interface LogPlace {
  id: string
  name: string
  kind: PlaceKind
  country_code: string | null
  lat: number | null
  lng: number | null
  /** Worked out from the visits. */
  years: number[]
  note: string | null
  /** "Been about 7 times", when that's more than the visits I've written down. */
  times_about: number | null
}

/** One time I was at a place (table `log_visits`). */
export interface Visit extends RoughDate {
  id: string
  place_id: string
  /** Null when not said; empty with no others means on my own. */
  people: string[] | null
  others: number | null
  note: string | null
  /** The trip it was on, and its place in the route. Both null before P006_trips.sql has been run. */
  trip_id: string | null
  trip_sort: number | null
}

/** A past trip: a row of `trips` with its `trip_details`. `visited_on` is when it started. */
export interface Trip extends RoughDate {
  id: string
  name: string
  purpose: string | null
  people: string[] | null
  others: number | null
}

/** One entry on the built-in countries list (table `list_items`). */
export interface CountryItem {
  id: string
  item_key: string // ISO code
  extra: { un?: boolean; continent?: string; part_of?: string }
}

/** A UNESCO World Heritage site (table `list_items`). */
export interface Site {
  id: string
  item_key: string // UNESCO's own number
  name: string
  lat: number
  lng: number
  extra: { countries: string[]; inscribed: number; category: 'cultural' | 'natural' | 'mixed'; danger?: boolean }
}

/** My tick on a list item (table `marks`). */
export interface Mark {
  id: string
  list_item_id: string
  state: 'been' | 'want' | 'none'
  years: number[]
  /** Beside the state, so I can go back somewhere I've been. */
  next_trip?: boolean
  /** Off limits for now, whether or not I've been. */
  unable?: boolean
}

export type MarkChange = Pick<Mark, 'state' | 'years' | 'next_trip' | 'unable'>

/** A row of the `my_countries` view. */
export interface BeenCountry {
  country_code: string
  years: number[]
}

export interface Point {
  lat: number
  lng: number
}

/** What dropping a pin tells us. Label and country are blank when not known. */
export interface Pin extends Point {
  label: string
  country_code: string | null
}
