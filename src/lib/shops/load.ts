// Build-time data of the shops block on the places city pages. A shops file for a city that does not exist or has
// no places page stops the build with a Russian message (shopRefErrors).
import { getCollection } from 'astro:content';
import { hasPage } from '../places/view';
import type { ShopData } from '../schemas';
import { hasShopFiles } from './dir';
import { shopRefErrors } from './view';

/** Shops by city id; a city without a shops file is not in the map. */
export async function loadShops(): Promise<Map<string, ShopData[]>> {
  // No shops yet: an empty collection would log a warning on every page that asks for it.
  if (!hasShopFiles()) return new Map();
  const [files, cities, places] = await Promise.all([getCollection('shops'), getCollection('cities'), getCollection('places')]);
  const refs = {
    cityIds: new Set(cities.map((c) => c.id)),
    pageCityIds: new Set(places.filter((p) => hasPage(p.data)).map((p) => p.data.cityId)),
  };
  const errors = files.flatMap((f) => shopRefErrors(f.id, f.data, refs));
  if (errors.length) throw new Error(`Магазины: ошибки в данных\n${errors.join('\n')}`);
  return new Map(files.filter((f) => f.data.shops.length > 0).map((f) => [f.data.city, f.data.shops]));
}
