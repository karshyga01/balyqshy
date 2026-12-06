// schema.org JSON-LD objects shared by pages (passed to Base.astro `jsonLd`).

export interface Crumb {
  name: string;
  /** Site-relative path. */
  path: string;
}

export function breadcrumbList(crumbs: Crumb[], site: URL): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: new URL(c.path, site).href,
    })),
  };
}

export function faqPage(items: { question: string; answer: string }[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((q) => ({
      '@type': 'Question',
      name: q.question,
      acceptedAnswer: { '@type': 'Answer', text: q.answer },
    })),
  };
}

/** The site itself (home pages). `url`: absolute URL of the home page in `inLanguage`. */
export function webSite(name: string, url: string, inLanguage: string): object {
  return { '@context': 'https://schema.org', '@type': 'WebSite', name, url, inLanguage };
}

/** Publisher of the site (home pages). `site`: the site root. Logo: 512 px PNG (src/pages/logo.png.ts). */
export function organization(name: string, site: URL): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name,
    url: new URL('/', site).href,
    logo: new URL('/logo.png', site).href,
  };
}

export interface ArticleLd {
  headline: string;
  description: string;
  /** YYYY-MM-DD. */
  dateModified: string;
  /** Page language: 'ru' | 'kk'. */
  inLanguage: string;
  /** Site-relative path of the article. */
  path: string;
}

/** An article or guide page. `publisher`: the site name; `site`: the site root. */
export function article(a: ArticleLd, publisher: string, site: URL): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.headline,
    description: a.description,
    dateModified: a.dateModified,
    inLanguage: a.inLanguage,
    mainEntityOfPage: new URL(a.path, site).href,
    publisher: { '@type': 'Organization', name: publisher, url: new URL('/', site).href },
  };
}
