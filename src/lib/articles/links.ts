// URLs of articles and the links between translations. Pure (no `astro:content`), so unit tests can import it;
// the collection itself is read in ./load.ts.
//
// Draft safety: every function here ignores articles whose status is not 'published', so a draft is never
// linked, never offered as a translation and never put into hreflang.
import { localizedPath, sectionRoute } from '../../i18n/routes';
import { SLUG_RE } from '../schemas';
import { LANGS, type ArticleSection, type ArticleStatus, type Lang } from '../types';

/** What routing needs to know about one article. */
export interface ArticleRef {
  lang: Lang;
  /** URL slug in `lang` (= file name). */
  slug: string;
  section: ArticleSection;
  translationKey: string;
  status: ArticleStatus;
}

const isLang = (s: string): s is Lang => (LANGS as readonly string[]).includes(s);

/** Collection entry id `<lang>/<slug>` (from src/content/articles/<lang>/<slug>.mdoc) → language and slug. */
export function parseArticleId(id: string): { lang: Lang; slug: string } {
  const parts = id.split('/');
  const [lang, slug] = parts;
  if (parts.length !== 2 || !isLang(lang) || !SLUG_RE.test(slug)) {
    throw new Error(`article "${id}": expected <ru|kk>/<latin-slug>.mdoc`);
  }
  return { lang, slug };
}

/** Site-relative URL of an article. */
export function articlePath(a: Pick<ArticleRef, 'lang' | 'slug' | 'section'>): string {
  return localizedPath('article', a.lang, a.slug, a.section);
}

/** Route params of an article page: `[section]` is the section's URL segment in the article's language. */
export function articleParams(a: Pick<ArticleRef, 'lang' | 'slug' | 'section'>): { section: string; slug: string } {
  const [section, slug] = articlePath(a).split('/').filter(Boolean).slice(-2);
  return { section, slug };
}

/** Site-relative URL of a section index in `lang` (exists in both languages, even when empty). */
export function sectionIndexPath(section: ArticleSection, lang: Lang): string {
  return localizedPath(sectionRoute(section), lang);
}

const published = (articles: readonly ArticleRef[]) => articles.filter((a) => a.status === 'published');

/**
 * Link to the article `translationKey` in `lang`: its URL when it is published in that language, otherwise
 * the index of `section` in `lang`. Pages link to articles through this, so a link never points at a draft
 * or a missing translation.
 */
export function articleHref(
  articles: readonly ArticleRef[],
  lang: Lang,
  section: ArticleSection,
  translationKey: string,
): string {
  const hit = published(articles).find((a) => a.lang === lang && a.translationKey === translationKey);
  return hit ? articlePath(hit) : sectionIndexPath(section, lang);
}

/**
 * hreflang alternates and RU | KZ switch targets of a published article.
 * - `alternates`: this page and its published translation only (no hreflang to an index).
 * - `langSwitch`: the translation, or the other language's index of the same section.
 */
export function articleLinks(
  article: ArticleRef,
  articles: readonly ArticleRef[],
): { alternates: Partial<Record<Lang, string>>; langSwitch: Record<Lang, string> } {
  const alternates: Partial<Record<Lang, string>> = {};
  const langSwitch = {} as Record<Lang, string>;
  for (const lang of LANGS) {
    const translation =
      lang === article.lang
        ? article
        : published(articles).find((a) => a.lang === lang && a.translationKey === article.translationKey);
    if (translation) alternates[lang] = articlePath(translation);
    langSwitch[lang] = alternates[lang] ?? sectionIndexPath(article.section, lang);
  }
  return { alternates, langSwitch };
}

/** Throws when two articles (drafts included) share a language and a translationKey: the pairing would be ambiguous. */
export function assertUniqueArticles(articles: readonly ArticleRef[]): void {
  const seen = new Map<string, ArticleRef>();
  for (const a of articles) {
    const key = `${a.lang}:${a.translationKey}`;
    const other = seen.get(key);
    if (other) {
      throw new Error(
        `articles ${a.lang}/${other.slug} and ${a.lang}/${a.slug} share translationKey "${a.translationKey}"`,
      );
    }
    seen.set(key, a);
  }
}
