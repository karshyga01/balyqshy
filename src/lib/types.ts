export type Lang = 'ru' | 'kk';
export const LANGS: readonly Lang[] = ['ru', 'kk'];

/** Calendar date 'YYYY-MM-DD'. */
export type ISODate = string;

/** One string per site language. */
export type L10n = Record<Lang, string>;

/** Region = oblast or city of republican significance. Data: src/data/regions/<id>.yaml */
export interface Region {
  /** = YAML file name without extension, e.g. 'karaganda', 'almaty-obl'. */
  id: string;
  slug: L10n;
  name: L10n;
  /** Locative phrase for headings: «в Карагандинской области» / «Қарағанды облысында». */
  nameIn: L10n;
  /** Fisheries basin ids, see BASIN_IDS in src/lib/schemas.ts. */
  basins: string[];
}

/** City with a bite forecast. Data: src/data/cities/<id>.yaml */
export interface City {
  id: string;
  slug: L10n;
  name: L10n;
  regionId: string;
  lat: number;
  lon: number;
  description: L10n;
  /** Water body ids, e.g. 'irtysh', 'kapshagai'. */
  nearbyWaters: string[];
}
