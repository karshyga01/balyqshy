// Build-time article data. Only published articles ever leave this module (drafts are read just to check
// that translationKeys are unique), so no page, link or hreflang can be made from a draft.
import { getCollection, type CollectionEntry } from 'astro:content';
import type { ArticleSection, Lang } from '../types';
import { assertUniqueArticles, parseArticleId, type ArticleRef } from './links';

export interface Article extends ArticleRef {
  status: 'published';
  /** The collection entry: frontmatter in `entry.data`, body via `render(entry)`. */
  entry: CollectionEntry<'articles'>;
}

/** Every published article, newest first (then by title). */
export async function loadPublishedArticles(): Promise<Article[]> {
  const entries = await getCollection('articles');
  const refs = entries.map((entry) => ({
    ...parseArticleId(entry.id),
    section: entry.data.section,
    translationKey: entry.data.translationKey,
    status: entry.data.status,
    entry,
  }));
  assertUniqueArticles(refs);
  return refs
    .filter((a): a is Article => a.status === 'published')
    .sort(
      (a, b) =>
        b.entry.data.updatedAt.localeCompare(a.entry.data.updatedAt) ||
        a.entry.data.title.localeCompare(b.entry.data.title, a.lang),
    );
}

/** Published articles of one section in one language, newest first. */
export async function loadSection(section: ArticleSection, lang: Lang): Promise<Article[]> {
  return (await loadPublishedArticles()).filter((a) => a.section === section && a.lang === lang);
}
