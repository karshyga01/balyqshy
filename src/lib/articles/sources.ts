// Sources of an article. Pure, unit-tested.
import type { ArticleSource } from '../types';

/**
 * The document a rules disclaimer names («Официальный источник — {doc}»): the first source flagged
 * `official: true`; if none is flagged, the first source. Undefined only for an article without sources.
 */
export function officialSource(sources: readonly ArticleSource[] | undefined): ArticleSource | undefined {
  return sources?.find((s) => s.official) ?? sources?.[0];
}
