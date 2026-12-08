// Guides by fish (links from /ryby/<fish>/) and by topic (groups of the /gaidy/ index). Pure, so unit tests
// can import it. Like ./links.ts, nothing here returns a draft.
import { GUIDE_TOPICS, type ArticleSection, type ArticleStatus, type GuideTopic, type Lang } from '../types';

interface GuideFields {
  lang: Lang;
  section: ArticleSection;
  status: ArticleStatus;
  /** Frontmatter `fish`. */
  fish?: readonly string[];
}

/** Published guides in `lang` whose frontmatter `fish` names `fishId`, in the given order. */
export function guidesAboutFish<T extends GuideFields>(articles: readonly T[], fishId: string, lang: Lang): T[] {
  return articles.filter(
    (a) => a.status === 'published' && a.section === 'gaidy' && a.lang === lang && (a.fish ?? []).includes(fishId),
  );
}

export interface TopicGroup<T> {
  /** null: guides without a topic («Другие гайды»), or the whole list when no guide has a topic. */
  topic: GuideTopic | null;
  items: T[];
}

/**
 * Guides of an index grouped by topic, in GUIDE_TOPICS order, then the ones without a topic; each group keeps
 * the given order and empty groups are left out. When no guide has a topic the result is a single group
 * (topic null): the index stays a flat list.
 */
export function groupByTopic<T>(items: readonly T[], topicOf: (item: T) => GuideTopic | undefined): TopicGroup<T>[] {
  const groups: TopicGroup<T>[] = [...GUIDE_TOPICS, null].map((topic) => ({
    topic,
    items: items.filter((i) => (topicOf(i) ?? null) === topic),
  }));
  return groups.filter((g) => g.items.length > 0);
}
