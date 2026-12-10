// The {% video %} tag of article bodies (spec 2026-12-10): a YouTube video as a card — a lazy thumbnail, the
// title, the author and «Смотреть на YouTube». No player and no script: a tap opens YouTube in a new tab, so the
// page stays as fast as without the video. One definition for the site (markdoc.config.mjs), the admin
// (src/keystatic/components.ts) and the tests.
//
// Writers put it on its own line, between blank lines:
//   {% video id="dQw4w9WgXcQ" title="Как связать узел клинч" author="Канал автора" /%}
// id is the 11 characters after «v=» in https://www.youtube.com/watch?v=…

/** A YouTube video id: 11 latin letters, digits, «-» or «_». */
export const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/** At most this many videos in one article: the article stays a text, not a playlist. */
export const MAX_VIDEOS_PER_ARTICLE = 3;

/** Size of YouTube's hqdefault.jpg thumbnail. */
export const VIDEO_THUMB = { width: 480, height: 360 } as const;

export type VideoProps = {
  id: string;
  title: string;
  author: string;
};

/** The video page and its thumbnail. */
export function videoUrls(id: string): { watch: string; thumb: string } {
  return { watch: `https://www.youtube.com/watch?v=${id}`, thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` };
}

/** Text of the card's link: «Смотреть на YouTube» / «YouTube-та көру». */
export const VIDEO_CTA = { ru: 'Смотреть на YouTube', kk: 'YouTube-та көру' } as const;

/** Language of the page a card is rendered on, from its path (/kk/… is Kazakh). */
export function videoLang(pathname: string): 'ru' | 'kk' {
  return pathname === '/kk' || pathname.startsWith('/kk/') ? 'kk' : 'ru';
}

/** Problems of one video's attributes (empty = fine). Russian: the owner adds videos in the admin. */
export function videoProblems(attrs: Partial<Record<keyof VideoProps, unknown>>): string[] {
  const problems: string[] = [];
  if (typeof attrs.id !== 'string' || !VIDEO_ID_RE.test(attrs.id)) {
    problems.push(
      `video: код видео — 11 знаков после «v=» в ссылке youtube.com/watch?v=…, сейчас ${JSON.stringify(attrs.id)}`,
    );
  }
  if (typeof attrs.title !== 'string' || attrs.title.trim() === '') problems.push('video: нужно название видео');
  if (typeof attrs.author !== 'string' || attrs.author.trim() === '') problems.push('video: нужен автор (канал) видео');
  return problems;
}

/** Problem of an article with too many videos, or undefined. */
export function videoCountProblem(count: number): string | undefined {
  return count > MAX_VIDEOS_PER_ARTICLE
    ? `в статье ${count} видео — можно не больше ${MAX_VIDEOS_PER_ARTICLE}: оставьте самые полезные`
    : undefined;
}
