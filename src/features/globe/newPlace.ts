import type { Found } from './cities'
import type { LogPlace, Pin } from './types'

const newPlace = (from: Partial<LogPlace>): LogPlace => ({
  id: crypto.randomUUID(),
  name: '',
  kind: 'city',
  country_code: null,
  lat: null,
  lng: null,
  years: [],
  note: null,
  times_about: null,
  ...from,
})
export const fromPin = ({ label, ...pin }: Pin) => newPlace({ ...pin, name: label })
export const fromSearch = ({ name, kind, country_code, lat, lng }: Found) => newPlace({ name, kind, country_code, lat, lng })
