// Single entry point to the dataset. No component reads the generated JSON directly.

import entitiesJson from './generated/entities.json';
import type { Entity, EntityId, LocaleData } from './types';
import type { Locale } from '@/i18n/locales';

export const ENTITIES: readonly Entity[] = entitiesJson as Entity[];

const byId = new Map<EntityId, Entity>(ENTITIES.map((e) => [e.id, e]));

export function getEntity(id: EntityId): Entity {
  const e = byId.get(id);
  if (!e) throw new Error(`Unknown entity: ${id}`);
  return e;
}

export function hasEntity(id: string): boolean {
  return byId.has(id);
}

const loaders: Record<Locale, () => Promise<LocaleData>> = {
  en: () => import('./generated/i18n/en.json').then((m) => m.default as LocaleData),
  'pt-BR': () => import('./generated/i18n/pt-BR.json').then((m) => m.default as LocaleData),
};

const cache = new Map<Locale, Promise<LocaleData>>();

/** Loads (once) the localized names for a locale. */
export function loadLocaleData(locale: Locale): Promise<LocaleData> {
  let p = cache.get(locale);
  if (!p) {
    p = loaders[locale]();
    cache.set(locale, p);
  }
  return p;
}

/** Public asset paths (they honor the site's `base`). */
export function flagUrl(id: EntityId): string {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}/flags/${id}.svg`;
}

export function silhouetteUrl(id: EntityId): string {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}/silhouettes/${id}.svg`;
}

/** Locator map: the default boundaries, or the entity's own claim. */
export type MapVariant = 'default' | 'claim';

/** Folder of the shared map data: world tiles (`tiles/`) and microstates (`osm.json`). */
export function mapsBaseUrl(): string {
  return `${import.meta.env.BASE_URL.replace(/\/$/, '')}/maps/`;
}

/** Map data of an entity: its view (`default`), or the outline of its own claim (`claim`). */
export function mapDataUrl(id: EntityId, variant: MapVariant): string {
  return `${mapsBaseUrl()}${id}${variant === 'claim' ? '.claim' : ''}.json`;
}
