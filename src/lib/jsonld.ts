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

/** Publisher of the site (home pages). `site`: the site root. */
export function organization(name: string, site: URL): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name,
    url: new URL('/', site).href,
    logo: new URL('/favicon.svg', site).href,
  };
}
