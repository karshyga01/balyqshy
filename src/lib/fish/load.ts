// Build-time data of the fish pages.
import { getCollection } from 'astro:content';
import type { City, Fish, Waterbody } from '../types';

/** Every fish, sorted by Russian name. */
export async function loadFishes(): Promise<Fish[]> {
  const entries = await getCollection('fish');
  return entries.map(({ id, data }) => ({ id, ...data })).sort((a, b) => a.name.ru.localeCompare(b.name.ru, 'ru'));
}

/** Water bodies (id → entry) and forecast cities, for the «где водится» block. */
export async function loadFishPlaces(): Promise<{ waterbodies: Map<string, Waterbody>; cities: City[] }> {
  const [waters, cities] = await Promise.all([getCollection('waterbodies'), getCollection('cities')]);
  return {
    waterbodies: new Map(waters.map((w) => [w.id, { id: w.id, ...w.data }])),
    cities: cities.map((c) => ({ id: c.id, ...c.data })),
  };
}
