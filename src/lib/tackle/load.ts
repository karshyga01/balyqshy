// Build-time data of the tackle pages (/snasti/, /kk/quraldar/) and of the «Что купить» box of the guides.
// A set that names a guide that does not exist stops the build with a Russian message (tackleRefErrors).
import { getCollection } from 'astro:content';
import { articlePath, parseArticleId } from '../articles/links';
import type { Lang, TackleSet } from '../types';
import { hasTackleFiles } from './dir';
import { hasPage, tackleRefErrors } from './view';

export interface GuideLink {
  title: string;
  href: string;
  /** Language of the linked guide: the KZ page links the RU guide when it has no published translation. */
  lang: Lang;
}

export interface TackleEntry {
  /** File name = page slug in both languages. */
  id: string;
  set: TackleSet;
  /** Published guides of the set in the page language (RU guide when there is no translation). */
  guides: GuideLink[];
  /** translationKeys of the set's guides: an article page shows the «Что купить» box when its key is here. */
  guideKeys: string[];
}

/** Every set with at least one item, sorted by title in `lang`. */
export async function loadTackle(lang: Lang): Promise<TackleEntry[]> {
  // No set yet: an empty collection would log a warning on every page that asks for it.
  if (!hasTackleFiles()) return [];
  const [files, articles] = await Promise.all([getCollection('tackle'), getCollection('articles')]);
  const all = articles.map((a) => ({ ...parseArticleId(a.id), data: a.data }));
  const ruGuides = new Map(all.filter((a) => a.lang === 'ru' && a.data.section === 'gaidy').map((a) => [a.slug, a]));

  const errors = files.flatMap((f) => tackleRefErrors(f.id, f.data, { guideSlugs: new Set(ruGuides.keys()) }));
  if (errors.length) throw new Error(`Снасти: ошибки в данных\n${errors.join('\n')}`);

  return files
    .filter((f) => hasPage(f.data))
    .map((f) => {
      const guides: GuideLink[] = [];
      const guideKeys: string[] = [];
      for (const slug of f.data.guides) {
        const ru = ruGuides.get(slug)!;
        guideKeys.push(ru.data.translationKey);
        if (ru.data.status !== 'published') continue;
        const own =
          lang === 'ru'
            ? ru
            : all.find((a) => a.lang === lang && a.data.status === 'published' && a.data.translationKey === ru.data.translationKey);
        const g = own ?? ru;
        guides.push({ title: g.data.title, href: articlePath({ lang: g.lang, slug: g.slug, section: 'gaidy' }), lang: g.lang });
      }
      return { id: f.id, set: f.data as TackleSet, guides, guideKeys };
    })
    .sort((a, b) => a.set.title[lang].localeCompare(b.set.title[lang], lang));
}
