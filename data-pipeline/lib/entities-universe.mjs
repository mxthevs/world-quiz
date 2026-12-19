import { countries } from 'countries-list';

/** Alpha-2 codes in countries-list that are not part of ISO 3166-1. */
const NOT_ISO = new Set(['AC', 'TA']);

/** Entity universe: 249 ISO 3166-1 codes + XK. */
export const CODES = Object.keys(countries)
  .filter((c) => !NOT_ISO.has(c))
  .sort();

if (CODES.length !== 250) {
  throw new Error(`Expected an entity universe of 250, found ${CODES.length}`);
}
