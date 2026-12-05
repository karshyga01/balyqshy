import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { cityDataSchema, entryIdFromPath, regionDataSchema } from './lib/schemas';

// Entry id = file name. (The default glob id would use `data.slug`, which here is an
// object per language and would collapse every entry to "[object Object]".)
const generateId = ({ entry }: { entry: string }) => entryIdFromPath(entry);

const regions = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/data/regions', generateId }),
  schema: regionDataSchema,
});

const cities = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/data/cities', generateId }),
  schema: cityDataSchema,
});

export const collections = { regions, cities };
