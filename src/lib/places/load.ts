// Build-time data of the places pages (/mesta/, /kk/orindar/). Broken references stop the build with a Russian
// message (placeRefErrors), so a page never links to a fish or water body that does not exist.
import { getCollection } from 'astro:content';
import type { City, Fish, Place, PlacesFile, Region, Waterbody } from '../types';
import { hasPage, placeRefErrors } from './view';

export interface PlaceCity {
  city: City;
  region: Region;
  intro: PlacesFile['intro'];
  places: Place[];
}

export interface PlacesData {
  /** Cities with at least one place (each has a page), sorted by name in the language asked for. */
  cities: PlaceCity[];
  fish: Map<string, Fish>;
  waterbodies: Map<string, Waterbody>;
}

/** Every city with places, its region, and the fish and water bodies the places refer to. */
export async function loadPlaces(lang: 'ru' | 'kk'): Promise<PlacesData> {
  const [files, cities, regions, fishes, waters] = await Promise.all([
    getCollection('places'),
    getCollection('cities'),
    getCollection('regions'),
    getCollection('fish'),
    getCollection('waterbodies'),
  ]);
  const cityById = new Map(cities.map((c) => [c.id, { id: c.id, ...c.data } as City]));
  const regionById = new Map(regions.map((r) => [r.id, { id: r.id, ...r.data } as Region]));
  const fish = new Map(fishes.map((f) => [f.id, { id: f.id, ...f.data } as Fish]));
  const waterbodies = new Map(waters.map((w) => [w.id, { id: w.id, ...w.data } as Waterbody]));

  const refs = {
    cityIds: new Set(cityById.keys()),
    fishIds: new Set(fish.keys()),
    waterbodyIds: new Set(waterbodies.keys()),
    protectedFishIds: new Set([...fish.values()].filter((f) => f.protected).map((f) => f.id)),
    cities: cityById,
  };
  const errors = files.flatMap((f) => placeRefErrors(f.id, f.data, refs));
  if (errors.length) throw new Error(`Места: ошибки в данных\n${errors.join('\n')}`);

  const out: PlaceCity[] = files
    .filter((f) => hasPage(f.data))
    .map((f) => {
      const city = cityById.get(f.data.cityId)!;
      const region = regionById.get(city.regionId);
      if (!region) throw new Error(`Места: у города «${city.id}» нет области «${city.regionId}»`);
      return { city, region, intro: f.data.intro, places: f.data.places };
    })
    .sort((a, b) => a.city.name[lang].localeCompare(b.city.name[lang], lang));
  return { cities: out, fish, waterbodies };
}
